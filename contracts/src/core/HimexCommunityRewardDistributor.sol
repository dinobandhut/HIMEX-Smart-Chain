// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title HimexCommunityRewardDistributor
 * @notice Standalone, zero-import on-chain reward distributor for the 3B HMX
 *         Community Infrastructure Pool (Pool 2 of HimexEmissionVault300Y_3Pool at 0x0000...8101).
 *
 *         Supported Infrastructure Roles (equal rules for ALL operators, including owner):
 *         - 0: PublicRPC     (Public JSON-RPC Server)
 *         - 1: Explorer      (Block Explorer & Indexer Server)
 *         - 2: FullNode      (Community Full Node)
 *         - 3: BackupArchive (Backup & Archive Node)
 *
 *         Security Safeguards:
 *         - Zero owner withdraw/drain/rescue/selfdestruct functions (funds only leave via claim()).
 *         - Pull-pattern payouts with strict Checks-Effects-Interactions + nonReentrant guard.
 *         - Equal score cap (MAX_SCORE_BPS = 10,000) for every operator (owner and normal users).
 *         - Two-step ownership transfer (transferOwnership + acceptOwnership) for Governance handoff.
 *         - Accepts Pool 2 releases from Vault via fundCommunityPool() or plain receive().
 */
contract HimexCommunityRewardDistributor {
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

    uint256[] private _nodeIds;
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
    event ScorerUpdated(address indexed oldScorer, address indexed newScorer);
    event OwnershipTransferStarted(address indexed currentOwner, address indexed pendingOwner);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    modifier onlyOwner() {
        require(msg.sender == owner, "CommunityDist: caller is not owner");
        _;
    }

    modifier onlyScorerOrOwner() {
        require(msg.sender == owner || msg.sender == scorer, "CommunityDist: caller cannot score");
        _;
    }

    modifier nonReentrant() {
        require(_locked == 0, "CommunityDist: reentrant call");
        _locked = 1;
        _;
        _locked = 0;
    }

    constructor(address initialOwner, address initialScorer) payable {
        require(initialOwner != address(0), "CommunityDist: zero owner");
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
        require(msg.value > 0, "CommunityDist: zero deposit");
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
        require(_nodeIds.length < MAX_NODES, "CommunityDist: max nodes reached");
        uint256 labelLen = bytes(label).length;
        uint256 endpointLen = bytes(endpoint).length;
        require(labelLen > 0 && labelLen <= MAX_LABEL_LEN, "CommunityDist: invalid label");
        require(endpointLen >= 8 && endpointLen <= MAX_ENDPOINT_LEN, "CommunityDist: invalid endpoint");

        bytes32 epHash = keccak256(bytes(endpoint));
        require(!_endpointUsed[epHash], "CommunityDist: endpoint already registered");

        nodeId = nextNodeId++;
        _endpointUsed[epHash] = true;
        _nodeIds.push(nodeId);
        _operatorNodeIds[msg.sender].push(nodeId);

        _nodes[nodeId] = InfraNode({
            id: nodeId,
            operator: msg.sender,
            role: role,
            label: label,
            endpoint: endpoint,
            scoreBps: 0,
            active: true,
            totalEarnedWei: 0,
            createdAt: block.timestamp,
            updatedAt: block.timestamp
        });

        emit NodeRegistered(nodeId, msg.sender, role, label, endpoint);
    }

    function updateNodeEndpoint(uint256 nodeId, string calldata newEndpoint) external {
        InfraNode storage node = _nodes[nodeId];
        require(node.id != 0, "CommunityDist: node not found");
        require(msg.sender == node.operator, "CommunityDist: not node operator");
        uint256 endpointLen = bytes(newEndpoint).length;
        require(endpointLen >= 8 && endpointLen <= MAX_ENDPOINT_LEN, "CommunityDist: invalid endpoint");

        bytes32 oldHash = keccak256(bytes(node.endpoint));
        bytes32 newHash = keccak256(bytes(newEndpoint));
        require(oldHash != newHash, "CommunityDist: same endpoint");
        require(!_endpointUsed[newHash], "CommunityDist: endpoint already registered");

        string memory oldEndpoint = node.endpoint;
        _endpointUsed[oldHash] = false;
        _endpointUsed[newHash] = true;
        node.endpoint = newEndpoint;
        node.updatedAt = block.timestamp;

        emit NodeEndpointUpdated(nodeId, oldEndpoint, newEndpoint);
    }

    function setNodeActive(uint256 nodeId, bool active) external {
        InfraNode storage node = _nodes[nodeId];
        require(node.id != 0, "CommunityDist: node not found");
        require(
            msg.sender == node.operator || msg.sender == owner || msg.sender == scorer,
            "CommunityDist: unauthorized"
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
        require(nodeIds.length == scoresBps.length, "CommunityDist: length mismatch");
        require(nodeIds.length > 0 && nodeIds.length <= MAX_NODES, "CommunityDist: invalid batch size");
        for (uint256 i = 0; i < nodeIds.length; i++) {
            _setNodeScore(nodeIds[i], scoresBps[i]);
        }
    }

    /// @notice Permissionlessly distributes all unallocated HMX balance across active scored nodes
    ///         proportionally by scoreBps (identical formula for owner and normal operators).
    function distributeAvailable() external nonReentrant returns (uint256 distributedAmount) {
        uint256 bal = address(this).balance;
        require(bal > totalClaimableWei, "CommunityDist: nothing to distribute");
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
        require(eligibleCount > 0 && totalScore > 0, "CommunityDist: no eligible scored nodes");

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

    /// @notice Pull-pattern claim for any operator (owner or normal user).
    function claim() external nonReentrant returns (uint256 amount) {
        amount = claimableWei[msg.sender];
        require(amount > 0, "CommunityDist: nothing claimable");

        // Checks-Effects-Interactions: update state before external transfer
        claimableWei[msg.sender] = 0;
        totalClaimableWei -= amount;
        totalClaimedWei += amount;
        totalClaimedByOperatorWei[msg.sender] += amount;

        emit RewardsClaimed(msg.sender, amount);
        (bool ok, ) = payable(msg.sender).call{value: amount}("");
        require(ok, "CommunityDist: transfer failed");
    }

    function unallocatedBalanceWei() public view returns (uint256) {
        uint256 bal = address(this).balance;
        return bal > totalClaimableWei ? bal - totalClaimableWei : 0;
    }

    function nodeCount() external view returns (uint256) {
        return _nodeIds.length;
    }

    function getNode(uint256 nodeId) external view returns (InfraNode memory) {
        require(_nodes[nodeId].id != 0, "CommunityDist: node not found");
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
        require(newScorer != address(0), "CommunityDist: zero scorer");
        address prev = scorer;
        scorer = newScorer;
        emit ScorerUpdated(prev, newScorer);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0) && newOwner != address(this), "CommunityDist: invalid owner");
        require(newOwner != owner, "CommunityDist: same owner");
        pendingOwner = newOwner;
        emit OwnershipTransferStarted(owner, newOwner);
    }

    function acceptOwnership() external {
        require(msg.sender == pendingOwner, "CommunityDist: not pending owner");
        address prev = owner;
        owner = pendingOwner;
        pendingOwner = address(0);
        emit OwnershipTransferred(prev, owner);
    }

    function _setNodeScore(uint256 nodeId, uint256 scoreBps) internal {
        InfraNode storage node = _nodes[nodeId];
        require(node.id != 0, "CommunityDist: node not found");
        require(scoreBps <= MAX_SCORE_BPS, "CommunityDist: score > 10000");
        uint256 prev = node.scoreBps;
        node.scoreBps = scoreBps;
        node.updatedAt = block.timestamp;
        emit NodeScoreUpdated(nodeId, prev, scoreBps);
    }
}
