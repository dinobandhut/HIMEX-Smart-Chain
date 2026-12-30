// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title HimexValidatorPoolDistributor
 * @notice Standalone, zero-import on-chain reward distributor for the 4B HMX
 *         Validator Pool (Pool 0 of HimexEmissionVault300Y_3Pool at 0x0000...8101).
 *
 *         Purpose:
 *         - Receives Pool 0 releases (50.7370 HMX / 12s block in Era #0, ~365,306.51 HMX/day)
 *           via exact selector fundRewardReserve() or plain receive().
 *         - Splits rewards proportionally across ALL active validators (genesis validators
 *           #0-#3 AND future external validators under identical rules and weight cap).
 *           Example: 4 equal validators -> 12.6843 HMX/block (91,326.63 HMX/day each).
 *                    100 equal validators -> 0.5074 HMX/block (3,653.07 HMX/day each).
 *
 *         Automated 24-Hour Push Payouts:
 *         - Permissionless distributeAvailable(), distributeAndPayout(), payoutAll(),
 *           payoutRange(start, maxCount), and payoutValidator(wallet) so any 24h keeper
 *           can deliver earned HMX straight to every validator's payout wallet.
 *         - Safe gas-bounded push (PAYOUT_GAS_LIMIT = 50,000) with non-blocking fallback:
 *           if one recipient contract rejects HMX, its share stays in claimableWei[wallet]
 *           (emitting PayoutDeferred) and every other validator still gets paid.
 *         - Pull-pattern claim() preserved as an emergency fallback.
 *
 *         Security Safeguards:
 *         - Zero owner withdraw/drain/rescue/selfdestruct/delegatecall functions.
 *         - Strict Checks-Effects-Interactions + nonReentrant guard on all transfers.
 *         - Equal weight cap (MAX_WEIGHT_BPS = 10,000) for every validator.
 *         - Unique pubkeyHash deduplication prevents double-counting a validator.
 *         - Two-step ownership transfer (transferOwnership + acceptOwnership) for Governance.
 */
contract HimexValidatorPoolDistributor {
    struct ValidatorEntry {
        uint256 id;
        uint256 validatorIndex;
        address payoutWallet;
        bytes32 pubkeyHash;
        string label;
        uint256 weightBps;
        bool active;
        uint256 totalEarnedWei;
        uint256 createdAt;
        uint256 updatedAt;
    }

    uint256 public constant MAX_WEIGHT_BPS = 10_000; // Equal cap for every validator
    uint256 public constant DEFAULT_WEIGHT_BPS = 10_000;
    uint256 public constant MAX_VALIDATORS = 1_000;
    uint256 public constant MAX_LABEL_LEN = 80;
    uint256 public constant PAYOUT_GAS_LIMIT = 50_000;

    address public owner;
    address public pendingOwner;
    address public manager;
    uint256 private _locked;

    uint256 public nextEntryId = 1;
    uint256 public totalFundedWei;
    uint256 public totalDistributedWei;
    uint256 public totalClaimedWei;
    uint256 public totalClaimableWei;
    uint256 public distributionRounds;
    uint256 public lastDistributedAt;
    uint256 public lastPayoutAt;

    uint256[] private _entryIds;
    address[] private _payoutWallets;
    mapping(address => bool) private _walletIndexed;
    mapping(uint256 => ValidatorEntry) private _entries;
    mapping(bytes32 => bool) private _pubkeyHashUsed;
    mapping(address => uint256) public claimableWei;
    mapping(address => uint256) public totalClaimedByWalletWei;

    event ValidatorPoolFunded(address indexed sender, uint256 amountWei, uint256 totalFundedWei);
    event ValidatorAdded(
        uint256 indexed entryId,
        uint256 indexed validatorIndex,
        address indexed payoutWallet,
        bytes32 pubkeyHash,
        string label,
        uint256 weightBps
    );
    event ValidatorUpdated(
        uint256 indexed entryId,
        address indexed payoutWallet,
        uint256 weightBps,
        bool active
    );
    event RewardsDistributed(uint256 indexed round, uint256 amountWei, uint256 activeValidators, uint256 totalWeightBps);
    event RewardsClaimed(address indexed payoutWallet, uint256 amountWei);
    event AutoPayoutSent(address indexed payoutWallet, uint256 amountWei, address indexed caller);
    event PayoutDeferred(address indexed payoutWallet, uint256 amountWei);
    event BatchPayoutCompleted(uint256 paidCount, uint256 deferredCount, uint256 paidWei);
    event ManagerUpdated(address indexed oldManager, address indexed newManager);
    event OwnershipTransferStarted(address indexed currentOwner, address indexed pendingOwner);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    modifier onlyOwner() {
        require(msg.sender == owner, "ValPoolDist: caller is not owner");
        _;
    }

    modifier onlyManagerOrOwner() {
        require(msg.sender == owner || msg.sender == manager, "ValPoolDist: caller cannot manage");
        _;
    }

    modifier nonReentrant() {
        require(_locked == 0, "ValPoolDist: reentrant call");
        _locked = 1;
        _;
        _locked = 0;
    }

    constructor(address initialOwner, address initialManager) payable {
        require(initialOwner != address(0), "ValPoolDist: zero owner");
        owner = initialOwner;
        manager = initialManager != address(0) ? initialManager : initialOwner;
        emit OwnershipTransferred(address(0), initialOwner);
        emit ManagerUpdated(address(0), manager);
        if (msg.value > 0) {
            totalFundedWei += msg.value;
            emit ValidatorPoolFunded(msg.sender, msg.value, totalFundedWei);
        }
    }

    receive() external payable {
        if (msg.value > 0) {
            totalFundedWei += msg.value;
            emit ValidatorPoolFunded(msg.sender, msg.value, totalFundedWei);
        }
    }

    /// @notice Exact selector called by HimexEmissionVault300Y_3Pool Pool 0 (Validator).
    function fundRewardReserve() external payable {
        require(msg.value > 0, "ValPoolDist: zero deposit");
        totalFundedWei += msg.value;
        emit ValidatorPoolFunded(msg.sender, msg.value, totalFundedWei);
    }

    /// @notice Register a validator under equal rules (unique pubkeyHash required).
    function addValidator(
        uint256 validatorIndex,
        address payoutWallet,
        bytes32 pubkeyHash,
        string calldata label,
        uint256 weightBps
    ) external onlyManagerOrOwner returns (uint256 entryId) {
        return _addValidator(validatorIndex, payoutWallet, pubkeyHash, label, weightBps);
    }

    function batchAddValidators(
        uint256[] calldata validatorIndices,
        address[] calldata payoutWallets,
        bytes32[] calldata pubkeyHashes,
        string[] calldata labels,
        uint256[] calldata weightsBps
    ) external onlyManagerOrOwner {
        uint256 len = validatorIndices.length;
        require(len > 0 && len <= 100, "ValPoolDist: invalid batch size");
        require(
            payoutWallets.length == len &&
                pubkeyHashes.length == len &&
                labels.length == len &&
                weightsBps.length == len,
            "ValPoolDist: length mismatch"
        );
        for (uint256 i = 0; i < len; i++) {
            _addValidator(validatorIndices[i], payoutWallets[i], pubkeyHashes[i], labels[i], weightsBps[i]);
        }
    }

    function updateValidator(
        uint256 entryId,
        address payoutWallet,
        uint256 weightBps,
        bool active
    ) external onlyManagerOrOwner {
        ValidatorEntry storage v = _entries[entryId];
        require(v.id != 0, "ValPoolDist: validator not found");
        require(payoutWallet != address(0), "ValPoolDist: zero payout wallet");
        require(weightBps <= MAX_WEIGHT_BPS, "ValPoolDist: weight > 10000");

        if (!_walletIndexed[payoutWallet]) {
            _walletIndexed[payoutWallet] = true;
            _payoutWallets.push(payoutWallet);
        }

        v.payoutWallet = payoutWallet;
        v.weightBps = weightBps;
        v.active = active;
        v.updatedAt = block.timestamp;
        emit ValidatorUpdated(entryId, payoutWallet, weightBps, active);
    }

    /// @notice Permissionlessly distributes all unallocated HMX across active validators.
    function distributeAvailable() external nonReentrant returns (uint256 distributedAmount) {
        return _distributeAvailable();
    }

    /// @notice One-shot permissionless distribute + push payout to all active validator wallets.
    function distributeAndPayout()
        external
        nonReentrant
        returns (uint256 distributedWei, uint256 paidCount, uint256 paidWei)
    {
        if (unallocatedBalanceWei() > 0) {
            distributedWei = _distributeAvailable();
        }
        (paidCount, , paidWei) = _payoutRange(0, _payoutWallets.length);
    }

    /// @notice Permissionlessly pushes earned HMX straight to all validator payout wallets.
    function payoutAll() external nonReentrant returns (uint256 paidCount, uint256 paidWei) {
        (paidCount, , paidWei) = _payoutRange(0, _payoutWallets.length);
    }

    /// @notice Bounded-gas paginated payout helper for large validator sets.
    function payoutRange(
        uint256 start,
        uint256 maxCount
    ) external nonReentrant returns (uint256 paidCount, uint256 deferredCount, uint256 paidWei) {
        require(start < _payoutWallets.length, "ValPoolDist: start out of bounds");
        require(maxCount > 0, "ValPoolDist: zero maxCount");
        return _payoutRange(start, maxCount);
    }

    /// @notice Permissionlessly pushes one wallet's pending validator rewards to that wallet.
    function payoutValidator(address payoutWallet) external nonReentrant returns (uint256 amount) {
        require(payoutWallet != address(0), "ValPoolDist: zero wallet");
        amount = claimableWei[payoutWallet];
        require(amount > 0, "ValPoolDist: nothing claimable");
        bool paid = _tryPushWallet(payoutWallet, amount);
        require(paid, "ValPoolDist: transfer deferred (use claim)");
        lastPayoutAt = block.timestamp;
        emit AutoPayoutSent(payoutWallet, amount, msg.sender);
    }

    /// @notice Pull-pattern claim fallback for any validator payout wallet.
    function claim() external nonReentrant returns (uint256 amount) {
        amount = claimableWei[msg.sender];
        require(amount > 0, "ValPoolDist: nothing claimable");

        claimableWei[msg.sender] = 0;
        totalClaimableWei -= amount;
        totalClaimedWei += amount;
        totalClaimedByWalletWei[msg.sender] += amount;

        emit RewardsClaimed(msg.sender, amount);
        (bool ok, ) = payable(msg.sender).call{value: amount}("");
        require(ok, "ValPoolDist: transfer failed");
    }

    function unallocatedBalanceWei() public view returns (uint256) {
        uint256 bal = address(this).balance;
        return bal > totalClaimableWei ? bal - totalClaimableWei : 0;
    }

    function validatorCount() external view returns (uint256) {
        return _entryIds.length;
    }

    function getAllValidators() external view returns (ValidatorEntry[] memory list) {
        uint256 len = _entryIds.length;
        list = new ValidatorEntry[](len);
        for (uint256 i = 0; i < len; i++) {
            list[i] = _entries[_entryIds[i]];
        }
    }

    function getPayoutWallets() external view returns (address[] memory) {
        return _payoutWallets;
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
            uint256 totalValidators,
            uint256 activeWeightedValidators,
            uint256 totalActiveWeightBps,
            uint256 rounds
        )
    {
        balanceWei = address(this).balance;
        unallocatedWei = unallocatedBalanceWei();
        claimableTotalWei = totalClaimableWei;
        fundedTotalWei = totalFundedWei;
        distributedTotalWei = totalDistributedWei;
        claimedTotalWei = totalClaimedWei;
        totalValidators = _entryIds.length;
        for (uint256 i = 0; i < totalValidators; i++) {
            ValidatorEntry storage v = _entries[_entryIds[i]];
            if (v.active && v.weightBps > 0) {
                activeWeightedValidators += 1;
                totalActiveWeightBps += v.weightBps;
            }
        }
        rounds = distributionRounds;
    }

    function setManager(address newManager) external onlyOwner {
        require(newManager != address(0), "ValPoolDist: zero manager");
        address prev = manager;
        manager = newManager;
        emit ManagerUpdated(prev, newManager);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0) && newOwner != address(this), "ValPoolDist: invalid owner");
        require(newOwner != owner, "ValPoolDist: same owner");
        pendingOwner = newOwner;
        emit OwnershipTransferStarted(owner, newOwner);
    }

    function acceptOwnership() external {
        require(msg.sender == pendingOwner, "ValPoolDist: not pending owner");
        address prev = owner;
        owner = pendingOwner;
        pendingOwner = address(0);
        emit OwnershipTransferred(prev, owner);
    }

    function _addValidator(
        uint256 validatorIndex,
        address payoutWallet,
        bytes32 pubkeyHash,
        string calldata label,
        uint256 weightBps
    ) internal returns (uint256 entryId) {
        require(_entryIds.length < MAX_VALIDATORS, "ValPoolDist: max validators reached");
        require(payoutWallet != address(0), "ValPoolDist: zero payout wallet");
        require(pubkeyHash != bytes32(0), "ValPoolDist: zero pubkeyHash");
        require(!_pubkeyHashUsed[pubkeyHash], "ValPoolDist: duplicate pubkeyHash");
        uint256 labelLen = bytes(label).length;
        require(labelLen > 0 && labelLen <= MAX_LABEL_LEN, "ValPoolDist: invalid label");
        require(weightBps > 0 && weightBps <= MAX_WEIGHT_BPS, "ValPoolDist: invalid weight");

        entryId = nextEntryId++;
        _pubkeyHashUsed[pubkeyHash] = true;
        _entryIds.push(entryId);

        if (!_walletIndexed[payoutWallet]) {
            _walletIndexed[payoutWallet] = true;
            _payoutWallets.push(payoutWallet);
        }

        _entries[entryId] = ValidatorEntry({
            id: entryId,
            validatorIndex: validatorIndex,
            payoutWallet: payoutWallet,
            pubkeyHash: pubkeyHash,
            label: label,
            weightBps: weightBps,
            active: true,
            totalEarnedWei: 0,
            createdAt: block.timestamp,
            updatedAt: block.timestamp
        });

        emit ValidatorAdded(entryId, validatorIndex, payoutWallet, pubkeyHash, label, weightBps);
    }

    function _distributeAvailable() internal returns (uint256 distributedAmount) {
        uint256 bal = address(this).balance;
        require(bal > totalClaimableWei, "ValPoolDist: nothing to distribute");
        uint256 unallocated = bal - totalClaimableWei;

        uint256 totalWeight = 0;
        uint256 eligibleCount = 0;
        uint256 len = _entryIds.length;
        for (uint256 i = 0; i < len; i++) {
            ValidatorEntry storage v = _entries[_entryIds[i]];
            if (v.active && v.weightBps > 0) {
                totalWeight += v.weightBps;
                eligibleCount += 1;
            }
        }
        require(eligibleCount > 0 && totalWeight > 0, "ValPoolDist: no active validators");

        uint256 accounted = 0;
        uint256 seenEligible = 0;
        for (uint256 i = 0; i < len; i++) {
            ValidatorEntry storage v = _entries[_entryIds[i]];
            if (!v.active || v.weightBps == 0) {
                continue;
            }
            seenEligible += 1;
            uint256 share;
            if (seenEligible == eligibleCount) {
                share = unallocated - accounted;
            } else {
                share = (unallocated * v.weightBps) / totalWeight;
            }
            if (share > 0) {
                accounted += share;
                v.totalEarnedWei += share;
                v.updatedAt = block.timestamp;
                claimableWei[v.payoutWallet] += share;
            }
        }

        totalClaimableWei += accounted;
        totalDistributedWei += accounted;
        distributionRounds += 1;
        lastDistributedAt = block.timestamp;

        emit RewardsDistributed(distributionRounds, accounted, eligibleCount, totalWeight);
        return accounted;
    }

    function _payoutRange(
        uint256 start,
        uint256 maxCount
    ) internal returns (uint256 paidCount, uint256 deferredCount, uint256 paidWei) {
        uint256 len = _payoutWallets.length;
        if (start >= len || maxCount == 0) {
            return (0, 0, 0);
        }
        uint256 end = start + maxCount;
        if (end > len) {
            end = len;
        }

        for (uint256 i = start; i < end; i++) {
            address wallet = _payoutWallets[i];
            uint256 amount = claimableWei[wallet];
            if (amount == 0) {
                continue;
            }
            if (_tryPushWallet(wallet, amount)) {
                paidCount += 1;
                paidWei += amount;
                emit AutoPayoutSent(wallet, amount, msg.sender);
            } else {
                deferredCount += 1;
                emit PayoutDeferred(wallet, amount);
            }
        }

        if (paidCount > 0) {
            lastPayoutAt = block.timestamp;
        }
        if (paidCount > 0 || deferredCount > 0) {
            emit BatchPayoutCompleted(paidCount, deferredCount, paidWei);
        }
    }

    function _tryPushWallet(address wallet, uint256 amount) internal returns (bool ok) {
        claimableWei[wallet] = 0;
        totalClaimableWei -= amount;
        totalClaimedWei += amount;
        totalClaimedByWalletWei[wallet] += amount;

        (ok, ) = payable(wallet).call{value: amount, gas: PAYOUT_GAS_LIMIT}("");
        if (!ok) {
            claimableWei[wallet] = amount;
            totalClaimableWei += amount;
            totalClaimedWei -= amount;
            totalClaimedByWalletWei[wallet] -= amount;
        }
    }
}
