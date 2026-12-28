// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title HimexCommunityRewardDistributorV2
 * @notice Upgraded, zero-import on-chain reward distributor for the 3B HMX
 *         Community Infrastructure Pool (Pool 2 of HimexEmissionVault300Y_3Pool at 0x0000...8101).
 *
 *         What's New in V2 (Automated 24-Hour Push Payouts):
 *         - Permissionless payoutAll(), payoutRange(start, maxCount), payoutOperator(op),
 *           and one-shot distributeAndPayout() so any 24h keeper can push earned HMX directly
 *           into EVERY eligible operator's wallet with zero manual claim clicks.
 *         - Safe gas-bounded push (PAYOUT_GAS_LIMIT = 50_000) with non-blocking fallback:
 *           if one recipient contract reverts on receive, its balance stays safely in
 *           claimableWei[operator] (emitting PayoutDeferred) and every other operator still gets paid.
 *         - Pull-pattern claim() preserved as an emergency fallback for smart-contract recipients.
 *
 *         Supported Infrastructure Roles (equal rules for ALL operators, including owner):
 *         - 0: PublicRPC     (Public JSON-RPC Server)
 *         - 1: Explorer      (Block Explorer & Indexer Server)
 *         - 2: FullNode      (Community Full Node)
 *         - 3: BackupArchive (Backup & Archive Node)
 *
 *         Security Safeguards:
 *         - Zero owner withdraw/drain/rescue/selfdestruct/delegatecall.
 *         - Strict Checks-Effects-Interactions + nonReentrant guard on all payouts and claims.
 *         - Equal score cap (MAX_SCORE_BPS = 10,000) for every operator (owner and normal users).
 *         - Two-step ownership transfer (transferOwnership + acceptOwnership) for Governance handoff.
 *         - Accepts Pool 2 releases from Vault via fundCommunityPool() or plain receive().
 */
contract HimexCommunityRewardDistributorV2 {
    enum NodeRole {
        PublicRPC,
        Explorer,
        FullNode,
        BackupArchive
    }

    struct InfraNode {
        uint256 id;
        address operator;
        NodeRole role;
        string label;
        string endpoint;
        uint256 scoreBps;
        bool active;
        uint256 totalEarnedWei;
        uint256 createdAt;
        uint256 updatedAt;
    }

    uint256 public constant MAX_SCORE_BPS = 10_000; // 100.00 max score per node
    uint256 public constant MAX_NODES = 500;
    uint256 public constant MAX_LABEL_LEN = 80;
    uint256 public constant MAX_ENDPOINT_LEN = 240;
    uint256 public constant PAYOUT_GAS_LIMIT = 50_000;

    address public owner;
    address public pendingOwner;
    address public scorer;
    uint256 private _locked;

    uint256 public nextNodeId = 1;
    uint256 public totalFundedWei;
    uint256 public totalDistributedWei;
    uint256 public totalClaimedWei;
    uint256 public totalClaimableWei;
    uint256 public distributionRounds;
    uint256 public lastDistributedAt;
    uint256 public lastPayoutAt;

    uint256[] private _nodeIds;
    address[] private _operators;
    mapping(address => bool) private _operatorIndexed;
    mapping(uint256 => InfraNode) private _nodes;
    mapping(bytes32 => bool) private _endpointUsed;
    mapping(address => uint256[]) private _operatorNodeIds;
    mapping(address => uint256) public claimableWei;
    mapping(address => uint256) public totalClaimedByOperatorWei;

    event CommunityPoolFunded(address indexed sender, uint256 amountWei, uint256 totalFundedWei);
    event NodeRegistered(
        uint256 indexed nodeId,
        address indexed operator,
        NodeRole indexed role,
        string label,
        string endpoint
    );
    event NodeEndpointUpdated(uint256 indexed nodeId, string oldEndpoint, string newEndpoint);
    event NodeActiveChanged(uint256 indexed nodeId, bool active);
    event NodeScoreUpdated(uint256 indexed nodeId, uint256 oldScoreBps, uint256 newScoreBps);
    event RewardsDistributed(uint256 indexed round, uint256 amountWei, uint256 activeNodes, uint256 totalScoreBps);
    event RewardsClaimed(address indexed operator, uint256 amountWei);
    event AutoPayoutSent(address indexed operator, uint256 amountWei, address indexed caller);
    event PayoutDeferred(address indexed operator, uint256 amountWei);
    event BatchPayoutCompleted(uint256 paidCount, uint256 deferredCount, uint256 paidWei);
    event ScorerUpdated(address indexed oldScorer, address indexed newScorer);
    event OwnershipTransferStarted(address indexed currentOwner, address indexed pendingOwner);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    modifier onlyOwner() {
        require(msg.sender == owner, "CommunityDistV2: caller is not owner");
        _;
    }

    modifier onlyScorerOrOwner() {
        require(msg.sender == owner || msg.sender == scorer, "CommunityDistV2: caller cannot score");
        _;
    }

    modifier nonReentrant() {
        require(_locked == 0, "CommunityDistV2: reentrant call");
        _locked = 1;
        _;
        _locked = 0;
    }

    constructor(address initialOwner, address initialScorer) payable {
        require(initialOwner != address(0), "CommunityDistV2: zero owner");
        owner = initialOwner;
        scorer = initialScorer != address(0) ? initialScorer : initialOwner;
        emit OwnershipTransferred(address(0), initialOwner);
        emit ScorerUpdated(address(0), scorer);
        if (msg.value > 0) {
            totalFundedWei += msg.value;
            emit CommunityPoolFunded(msg.sender, msg.value, totalFundedWei);
        }
    }

    receive() external payable {
        if (msg.value > 0) {
            totalFundedWei += msg.value;
            emit CommunityPoolFunded(msg.sender, msg.value, totalFundedWei);
        }
    }

    /// @notice Exact selector called by HimexEmissionVault300Y_3Pool Pool 2 (CommunityInfra).
    function fundCommunityPool() external payable {
        require(msg.value > 0, "CommunityDistV2: zero deposit");
        totalFundedWei += msg.value;
        emit CommunityPoolFunded(msg.sender, msg.value, totalFundedWei);
    }

    /// @notice Register a public RPC, Explorer, Full Node, or Backup/Archive server.
    ///         Open equally to ALL wallets (including the chain owner).
    function registerNode(
        NodeRole role,
        string calldata label,
        string calldata endpoint
    ) external returns (uint256 nodeId) {
        return _registerNodeFor(msg.sender, role, label, endpoint);
    }

    /// @notice Allows owner/scorer to migrate existing V1 node registrations during upgrade
    ///         without changing scoring rules or granting owner any special privileges.
    function registerNodeFor(
        address operator,
        NodeRole role,
        string calldata label,
        string calldata endpoint
    ) external onlyScorerOrOwner returns (uint256 nodeId) {
        require(operator != address(0), "CommunityDistV2: zero operator");
        return _registerNodeFor(operator, role, label, endpoint);
    }

    function updateNodeEndpoint(uint256 nodeId, string calldata newEndpoint) external {
        InfraNode storage node = _nodes[nodeId];
        require(node.id != 0, "CommunityDistV2: node not found");
        require(msg.sender == node.operator, "CommunityDistV2: not node operator");
        uint256 endpointLen = bytes(newEndpoint).length;
        require(endpointLen >= 8 && endpointLen <= MAX_ENDPOINT_LEN, "CommunityDistV2: invalid endpoint");

        bytes32 oldHash = keccak256(bytes(node.endpoint));
        bytes32 newHash = keccak256(bytes(newEndpoint));
        require(oldHash != newHash, "CommunityDistV2: same endpoint");
        require(!_endpointUsed[newHash], "CommunityDistV2: endpoint already registered");

        string memory oldEndpoint = node.endpoint;
        _endpointUsed[oldHash] = false;
        _endpointUsed[newHash] = true;
        node.endpoint = newEndpoint;
        node.updatedAt = block.timestamp;

        emit NodeEndpointUpdated(nodeId, oldEndpoint, newEndpoint);
    }

    function setNodeActive(uint256 nodeId, bool active) external {
        InfraNode storage node = _nodes[nodeId];
        require(node.id != 0, "CommunityDistV2: node not found");
        require(
            msg.sender == node.operator || msg.sender == owner || msg.sender == scorer,
            "CommunityDistV2: unauthorized"
        );
        node.active = active;
        node.updatedAt = block.timestamp;
        emit NodeActiveChanged(nodeId, active);
    }

    function updateNodeScore(uint256 nodeId, uint256 scoreBps) external onlyScorerOrOwner {
        _setNodeScore(nodeId, scoreBps);
    }

    function batchUpdateScores(
        uint256[] calldata nodeIds,
        uint256[] calldata scoresBps
    ) external onlyScorerOrOwner {
        require(nodeIds.length == scoresBps.length, "CommunityDistV2: length mismatch");
        require(nodeIds.length > 0 && nodeIds.length <= MAX_NODES, "CommunityDistV2: invalid batch size");
        for (uint256 i = 0; i < nodeIds.length; i++) {
            _setNodeScore(nodeIds[i], scoresBps[i]);
        }
    }

    /// @notice Permissionlessly distributes all unallocated HMX across active scored nodes.
    function distributeAvailable() external nonReentrant returns (uint256 distributedAmount) {
        return _distributeAvailable();
    }

    /// @notice One-shot permissionless distribute + push payout to all eligible operator wallets.
    function distributeAndPayout()
        external
        nonReentrant
        returns (uint256 distributedWei, uint256 paidCount, uint256 paidWei)
    {
        if (unallocatedBalanceWei() > 0) {
            distributedWei = _distributeAvailable();
        }
        (paidCount, , paidWei) = _payoutRange(0, _operators.length);
    }

    /// @notice Permissionlessly pushes earned HMX straight to all eligible operator wallets.
    ///         Any recipient that rejects native HMX is safely deferred to claimableWei[]
    ///         without blocking payouts to everyone else.
    function payoutAll() external nonReentrant returns (uint256 paidCount, uint256 paidWei) {
        (paidCount, , paidWei) = _payoutRange(0, _operators.length);
    }

    /// @notice Bounded-gas paginated payout helper for large operator sets.
    function payoutRange(
        uint256 start,
        uint256 maxCount
    ) external nonReentrant returns (uint256 paidCount, uint256 deferredCount, uint256 paidWei) {
        require(start < _operators.length, "CommunityDistV2: start out of bounds");
        require(maxCount > 0, "CommunityDistV2: zero maxCount");
        return _payoutRange(start, maxCount);
    }

    /// @notice Permissionlessly pushes a single operator's pending earned HMX to their own wallet.
    function payoutOperator(address operator) external nonReentrant returns (uint256 amount) {
        require(operator != address(0), "CommunityDistV2: zero operator");
        amount = claimableWei[operator];
        require(amount > 0, "CommunityDistV2: nothing claimable");

        bool paid = _tryPushOperator(operator, amount);
        require(paid, "CommunityDistV2: transfer deferred (use claim)");
        lastPayoutAt = block.timestamp;
        emit AutoPayoutSent(operator, amount, msg.sender);
    }

    /// @notice Pull-pattern claim fallback (identical safety to V1).
    function claim() external nonReentrant returns (uint256 amount) {
        amount = claimableWei[msg.sender];
        require(amount > 0, "CommunityDistV2: nothing claimable");

        // Checks-Effects-Interactions: update state before external transfer
        claimableWei[msg.sender] = 0;
        totalClaimableWei -= amount;
        totalClaimedWei += amount;
        totalClaimedByOperatorWei[msg.sender] += amount;

        emit RewardsClaimed(msg.sender, amount);
        (bool ok, ) = payable(msg.sender).call{value: amount}("");
        require(ok, "CommunityDistV2: transfer failed");
    }

    function unallocatedBalanceWei() public view returns (uint256) {
        uint256 bal = address(this).balance;
        return bal > totalClaimableWei ? bal - totalClaimableWei : 0;
    }

    function nodeCount() external view returns (uint256) {
        return _nodeIds.length;
    }

    function operatorCount() external view returns (uint256) {
        return _operators.length;
    }

    function getOperators() external view returns (address[] memory) {
        return _operators;
    }

    function getNode(uint256 nodeId) external view returns (InfraNode memory) {
        require(_nodes[nodeId].id != 0, "CommunityDistV2: node not found");
        return _nodes[nodeId];
    }

    function getAllNodes() external view returns (InfraNode[] memory list) {
        uint256 len = _nodeIds.length;
        list = new InfraNode[](len);
        for (uint256 i = 0; i < len; i++) {
            list[i] = _nodes[_nodeIds[i]];
        }
    }

    function getOperatorNodeIds(address operator) external view returns (uint256[] memory) {
        return _operatorNodeIds[operator];
    }

    function supportsAutoPayoutV2() external pure returns (bool) {
        return true;
    }

    function getSummary()
        external
        view
        returns (
            uint256 balanceWei,
            uint256 unallocatedWei,
            uint256 claimableTotalWei,
            uint256 fundedTotalWei,
            uint256 distributedTotalWei,
            uint256 claimedTotalWei,
            uint256 totalNodes,
            uint256 activeScoredNodes,
            uint256 totalActiveScoreBps,
            uint256 rounds
        )
    {
        balanceWei = address(this).balance;
        unallocatedWei = unallocatedBalanceWei();
        claimableTotalWei = totalClaimableWei;
        fundedTotalWei = totalFundedWei;
        distributedTotalWei = totalDistributedWei;
        claimedTotalWei = totalClaimedWei;
        totalNodes = _nodeIds.length;
        for (uint256 i = 0; i < totalNodes; i++) {
            InfraNode storage n = _nodes[_nodeIds[i]];
            if (n.active && n.scoreBps > 0) {
                activeScoredNodes += 1;
                totalActiveScoreBps += n.scoreBps;
            }
        }
        rounds = distributionRounds;
    }

    function setScorer(address newScorer) external onlyOwner {
        require(newScorer != address(0), "CommunityDistV2: zero scorer");
        address prev = scorer;
        scorer = newScorer;
        emit ScorerUpdated(prev, newScorer);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0) && newOwner != address(this), "CommunityDistV2: invalid owner");
        require(newOwner != owner, "CommunityDistV2: same owner");
        pendingOwner = newOwner;
        emit OwnershipTransferStarted(owner, newOwner);
    }

    function acceptOwnership() external {
        require(msg.sender == pendingOwner, "CommunityDistV2: not pending owner");
        address prev = owner;
        owner = pendingOwner;
        pendingOwner = address(0);
        emit OwnershipTransferred(prev, owner);
    }

    function _registerNodeFor(
        address operator,
        NodeRole role,
        string calldata label,
        string calldata endpoint
    ) internal returns (uint256 nodeId) {
        require(_nodeIds.length < MAX_NODES, "CommunityDistV2: max nodes reached");
        uint256 labelLen = bytes(label).length;
        uint256 endpointLen = bytes(endpoint).length;
        require(labelLen > 0 && labelLen <= MAX_LABEL_LEN, "CommunityDistV2: invalid label");
        require(endpointLen >= 8 && endpointLen <= MAX_ENDPOINT_LEN, "CommunityDistV2: invalid endpoint");

        bytes32 epHash = keccak256(bytes(endpoint));
        require(!_endpointUsed[epHash], "CommunityDistV2: endpoint already registered");

        nodeId = nextNodeId++;
        _endpointUsed[epHash] = true;
        _nodeIds.push(nodeId);
        _operatorNodeIds[operator].push(nodeId);

        if (!_operatorIndexed[operator]) {
            _operatorIndexed[operator] = true;
            _operators.push(operator);
        }

        _nodes[nodeId] = InfraNode({
            id: nodeId,
            operator: operator,
            role: role,
            label: label,
            endpoint: endpoint,
            scoreBps: 0,
            active: true,
            totalEarnedWei: 0,
            createdAt: block.timestamp,
            updatedAt: block.timestamp
        });

        emit NodeRegistered(nodeId, operator, role, label, endpoint);
    }

    function _distributeAvailable() internal returns (uint256 distributedAmount) {
        uint256 bal = address(this).balance;
        require(bal > totalClaimableWei, "CommunityDistV2: nothing to distribute");
        uint256 unallocated = bal - totalClaimableWei;

        uint256 totalScore = 0;
        uint256 eligibleCount = 0;
        uint256 len = _nodeIds.length;
        for (uint256 i = 0; i < len; i++) {
            InfraNode storage n = _nodes[_nodeIds[i]];
            if (n.active && n.scoreBps > 0) {
                totalScore += n.scoreBps;
                eligibleCount += 1;
            }
        }
        require(eligibleCount > 0 && totalScore > 0, "CommunityDistV2: no eligible scored nodes");

        uint256 accounted = 0;
        uint256 seenEligible = 0;
        for (uint256 i = 0; i < len; i++) {
            InfraNode storage n = _nodes[_nodeIds[i]];
            if (!n.active || n.scoreBps == 0) {
                continue;
            }
            seenEligible += 1;
            uint256 share;
            if (seenEligible == eligibleCount) {
                share = unallocated - accounted;
            } else {
                share = (unallocated * n.scoreBps) / totalScore;
            }
            if (share > 0) {
                accounted += share;
                n.totalEarnedWei += share;
                n.updatedAt = block.timestamp;
                claimableWei[n.operator] += share;
            }
        }

        totalClaimableWei += accounted;
        totalDistributedWei += accounted;
        distributionRounds += 1;
        lastDistributedAt = block.timestamp;

        emit RewardsDistributed(distributionRounds, accounted, eligibleCount, totalScore);
        return accounted;
    }

    function _payoutRange(
        uint256 start,
        uint256 maxCount
    ) internal returns (uint256 paidCount, uint256 deferredCount, uint256 paidWei) {
        uint256 len = _operators.length;
        if (start >= len || maxCount == 0) {
            return (0, 0, 0);
        }
        uint256 end = start + maxCount;
        if (end > len) {
            end = len;
        }

        for (uint256 i = start; i < end; i++) {
            address op = _operators[i];
            uint256 amount = claimableWei[op];
            if (amount == 0) {
                continue;
            }
            if (_tryPushOperator(op, amount)) {
                paidCount += 1;
                paidWei += amount;
                emit AutoPayoutSent(op, amount, msg.sender);
            } else {
                deferredCount += 1;
                emit PayoutDeferred(op, amount);
            }
        }

        if (paidCount > 0) {
            lastPayoutAt = block.timestamp;
        }
        if (paidCount > 0 || deferredCount > 0) {
            emit BatchPayoutCompleted(paidCount, deferredCount, paidWei);
        }
    }

    function _tryPushOperator(address operator, uint256 amount) internal returns (bool ok) {
        // Checks-Effects-Interactions: deduct before external call
        claimableWei[operator] = 0;
        totalClaimableWei -= amount;
        totalClaimedWei += amount;
        totalClaimedByOperatorWei[operator] += amount;

        (ok, ) = payable(operator).call{value: amount, gas: PAYOUT_GAS_LIMIT}("");
        if (!ok) {
            // Non-blocking fallback: restore claimable state so other operators still get paid
            claimableWei[operator] = amount;
            totalClaimableWei += amount;
            totalClaimedWei -= amount;
            totalClaimedByOperatorWei[operator] -= amount;
        }
    }

    function _setNodeScore(uint256 nodeId, uint256 scoreBps) internal {
        InfraNode storage node = _nodes[nodeId];
        require(node.id != 0, "CommunityDistV2: node not found");
        require(scoreBps <= MAX_SCORE_BPS, "CommunityDistV2: score > 10000");
        uint256 prev = node.scoreBps;
        node.scoreBps = scoreBps;
        node.updatedAt = block.timestamp;
        emit NodeScoreUpdated(nodeId, prev, scoreBps);
    }
}
