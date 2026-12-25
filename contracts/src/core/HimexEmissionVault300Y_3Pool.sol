// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title HimexEmissionVault300Y_3Pool
 * @notice Security-hardened, immutable 300-year, 12-second-block, -10%/3-year emission vault
 *         for HIMEX Smart Chain (HMX, Chain ID 810161) — Exact 10B 3-Pool Genesis Upgrade.
 *
 *         Exact Fixed Supply: 10,000,000,000 HMX (zero minting outside cap)
 *         - Pool 0: Validator              : 4,000,000,000 HMX (40%) — 50.73701482 HMX/block (P0)
 *           (At genesis: 3,999,999,772 HMX locked in vault + 128 HMX Beacon stake + 100 HMX deploy gas)
 *         - Pool 1: Mining                 : 3,000,000,000 HMX (30%) — 38.05276112 HMX/block (P0)
 *         - Pool 2: Community RPC/Explorer : 3,000,000,000 HMX (30%) — 38.05276112 HMX/block (P0)
 *
 *         Decay Math: R(n) = R0 * 0.90^n (n = 0..99, 100 periods = 300 years, 7,884,000 blocks/period)
 *         Tx Requirement Scaling: 1 + floor(elapsedSeconds / 10 days)
 *           Day 0-9 = 1 | Day 10 = 2 | Year 1 = 37 | Year 10 = 366 | Year 100 = 3,651 | Year 300 = 10,951
 *
 *         Hardened Security Safeguards:
 *         - Zero owner withdraw/drain/rescue/selfdestruct functions.
 *         - Strict Checks-Effects-Interactions + nonReentrant guard on all release paths.
 *         - Blocks EOA wallets, zero address, vault self-address, owner, and pendingOwner as pool targets.
 *         - Re-checks contract bytecode existence in BOTH scheduleTargetChange and executeTargetChange.
 *         - 7-day timelock on all target changes; owner-only execution prevents surprise front-running.
 *         - One-time bindInitialTarget only works while target is unset (address(0)).
 *         - Rejects plain ETH/HMX transfers via receive() and fallback() so funds never get stranded.
 *         - Half-up RAY exponentiation + exact Era 99 dust absorption (100% cap accuracy, zero drift).
 *         - Clamps releasable amount to address(this).balance so accounting can never brick on mismatch.
 *         - Two-step ownership transfer (transferOwnership + acceptOwnership) with non-zero check.
 */
contract HimexEmissionVault300Y_3Pool {
    enum Pool {
        Validator,      // 0: 4B HMX (40%)
        Mining,         // 1: 3B HMX (30%)
        CommunityInfra  // 2: 3B HMX (30%) — External RPC, Explorer, Full & Archive nodes only
    }

    struct PoolState {
        address payable target;
        uint256 fundedWei;
        uint256 releasedWei;
        uint256 startTime;
        address pendingTarget;
        uint256 pendingTargetEta;
    }

    uint256 public constant BLOCK_TIME_SECONDS = 12;
    uint256 public constant YEARS_COUNT = 300;
    uint256 public constant HALVING_YEARS = 3;
    uint256 public constant TOTAL_ERAS = 100;
    uint256 public constant DECAY_BPS = 1000;
    uint256 public constant RETENTION_NUM = 90;
    uint256 public constant RETENTION_DEN = 100;
    uint256 public constant RAY = 1e27;
    uint256 public constant RATIO_RAY = 900_000_000_000_000_000_000_000_000;
    // Exact RAY - _powRay(RATIO_RAY, 100) with half-up rounding
    uint256 public constant ONE_MINUS_R100_RAY = 999_973_438_601_112_412_523_066_122;

    uint256 public constant VALIDATOR_CAP_WEI = 4_000_000_000 ether;
    uint256 public constant MINING_CAP_WEI = 3_000_000_000 ether;
    uint256 public constant COMMUNITY_CAP_WEI = 3_000_000_000 ether;
    uint256 public constant TOTAL_CAP_WEI = 10_000_000_000 ether;

    uint256 public constant VALIDATOR_ERA0_BUDGET_WEI = 400_010_624_841_765_695_246_904_246;
    uint256 public constant POOL_3B_ERA0_BUDGET_WEI = 300_007_968_631_324_271_435_178_184;

    uint256 public constant LOCK_DURATION = 300 * 365 days;
    uint256 public constant HALVING_INTERVAL = 3 * 365 days;
    uint256 public constant BLOCKS_PER_YEAR = 365 days / BLOCK_TIME_SECONDS;
    uint256 public constant HALVING_INTERVAL_BLOCKS = HALVING_INTERVAL / BLOCK_TIME_SECONDS;
    uint256 public constant TOTAL_BLOCKS_300Y = LOCK_DURATION / BLOCK_TIME_SECONDS;
    uint256 public constant TX_REQ_BASE = 1;
    uint256 public constant TX_REQ_STEP_DAYS = 10;
    uint256 public constant TX_REQ_INTERVAL = 10 days;
    uint256 public constant TARGET_CHANGE_TIMELOCK = 7 days;

    // Storage layout (EXACT slots verified via solc storageLayout):
    // slot 0: owner
    // slot 1: pendingOwner
    // slot 2: _locked
    // slot 3: _pools mapping (PoolState: +0 target, +1 fundedWei, +2 releasedWei, +3 startTime, +4 pendingTarget, +5 pendingTargetEta)
    address public owner;
    address public pendingOwner;
    uint256 private _locked;
    mapping(Pool => PoolState) private _pools;

    event PoolFunded(
        Pool indexed pool,
        address indexed sender,
        uint256 amountWei,
        uint256 totalFundedWei,
        uint256 startTime
    );
    event PoolReleased(
        Pool indexed pool,
        address indexed caller,
        address indexed target,
        uint256 amountWei,
        uint256 totalReleasedWei
    );
    event TargetChangeScheduled(Pool indexed pool, address indexed newTarget, uint256 executeAfter);
    event TargetChangeExecuted(Pool indexed pool, address indexed oldTarget, address indexed newTarget);
    event TargetChangeCancelled(Pool indexed pool);
    event OwnershipTransferStarted(address indexed currentOwner, address indexed pendingOwner);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    modifier onlyOwner() {
        require(msg.sender == owner, "Vault3Pool: caller is not owner");
        _;
    }

    modifier nonReentrant() {
        require(_locked == 0, "Vault3Pool: reentrant");
        _locked = 1;
        _;
        _locked = 0;
    }

    constructor(
        address initialOwner,
        address payable validatorTarget,
        address payable miningTarget,
        address payable communityTarget
    ) {
        require(initialOwner != address(0), "Vault3Pool: zero owner");
        owner = initialOwner;
        if (validatorTarget != address(0)) {
            _validateTarget(validatorTarget, initialOwner);
            _pools[Pool.Validator].target = validatorTarget;
            emit TargetChangeExecuted(Pool.Validator, address(0), validatorTarget);
        }
        if (miningTarget != address(0)) {
            _validateTarget(miningTarget, initialOwner);
            _pools[Pool.Mining].target = miningTarget;
            emit TargetChangeExecuted(Pool.Mining, address(0), miningTarget);
        }
        if (communityTarget != address(0)) {
            _validateTarget(communityTarget, initialOwner);
            _pools[Pool.CommunityInfra].target = communityTarget;
            emit TargetChangeExecuted(Pool.CommunityInfra, address(0), communityTarget);
        }
        emit OwnershipTransferred(address(0), initialOwner);
    }

    receive() external payable {
        revert("Vault3Pool: use fundPool()");
    }

    fallback() external payable {
        revert("Vault3Pool: unknown selector");
    }

    function poolCap(Pool pool) public pure returns (uint256) {
        if (pool == Pool.Validator) return VALIDATOR_CAP_WEI;
        if (pool == Pool.Mining) return MINING_CAP_WEI;
        return COMMUNITY_CAP_WEI;
    }

    function poolEra0Budget(Pool pool) public pure returns (uint256) {
        if (pool == Pool.Validator) return VALIDATOR_ERA0_BUDGET_WEI;
        return POOL_3B_ERA0_BUDGET_WEI;
    }

    function fundPool(Pool pool) public payable {
        _fund(pool, msg.value);
    }

    function fundValidatorPool() external payable {
        _fund(Pool.Validator, msg.value);
    }

    function fundMiningPool() external payable {
        _fund(Pool.Mining, msg.value);
    }

    function fundCommunityPool() external payable {
        _fund(Pool.CommunityInfra, msg.value);
    }

    function fundAllPools(
        uint256 validatorAmountWei,
        uint256 miningAmountWei,
        uint256 communityAmountWei
    ) external payable {
        uint256 sum = validatorAmountWei + miningAmountWei + communityAmountWei;
        require(sum > 0 && sum == msg.value, "Vault3Pool: msg.value mismatch");
        if (validatorAmountWei > 0) _fund(Pool.Validator, validatorAmountWei);
        if (miningAmountWei > 0) _fund(Pool.Mining, miningAmountWei);
        if (communityAmountWei > 0) _fund(Pool.CommunityInfra, communityAmountWei);
    }

    function _powRatioRay(uint256 exp) internal pure returns (uint256 result) {
        result = RAY;
        uint256 base = RATIO_RAY;
        while (exp > 0) {
            if (exp & 1 == 1) {
                result = (result * base + RAY / 2) / RAY;
            }
            exp >>= 1;
            if (exp > 0) {
                base = (base * base + RAY / 2) / RAY;
            }
        }
    }

    function _completedBudgetForEra(Pool pool, uint256 era) internal pure returns (uint256) {
        uint256 cap = poolCap(pool);
        if (era == 0) return 0;
        if (era >= TOTAL_ERAS) return cap;
        uint256 completedRay = RAY - _powRatioRay(era);
        uint256 completedWei = (cap * completedRay) / ONE_MINUS_R100_RAY;
        return completedWei > cap ? cap : completedWei;
    }

    function eraBudget(Pool pool, uint256 era) public pure returns (uint256) {
        if (era >= TOTAL_ERAS) return 0;
        uint256 cap = poolCap(pool);
        if (era == TOTAL_ERAS - 1) {
            uint256 prev = _completedBudgetForEra(pool, TOTAL_ERAS - 1);
            return cap > prev ? cap - prev : 0;
        }
        return (poolEra0Budget(pool) * _powRatioRay(era)) / RAY;
    }

    function eraBlockReward(Pool pool, uint256 era) public pure returns (uint256) {
        if (era >= TOTAL_ERAS) return 0;
        return eraBudget(pool, era) / HALVING_INTERVAL_BLOCKS;
    }

    function eraDailyBudget(Pool pool, uint256 era) public pure returns (uint256) {
        if (era >= TOTAL_ERAS) return 0;
        return eraBudget(pool, era) / (HALVING_YEARS * 365);
    }

    function cumulativeCapForElapsed(Pool pool, uint256 elapsed) public pure returns (uint256) {
        uint256 cap = poolCap(pool);
        if (elapsed == 0) return 0;
        if (elapsed >= LOCK_DURATION) return cap;

        uint256 era = elapsed / HALVING_INTERVAL;
        if (era >= TOTAL_ERAS) return cap;

        uint256 completedWei = _completedBudgetForEra(pool, era);
        uint256 currentEraWei = eraBudget(pool, era);
        uint256 partialWei = (currentEraWei * (elapsed % HALVING_INTERVAL)) / HALVING_INTERVAL;
        uint256 total = completedWei + partialWei;
        return total > cap ? cap : total;
    }

    function requiredTxCountForElapsed(uint256 elapsed) public pure returns (uint256) {
        uint256 capped = elapsed > LOCK_DURATION ? LOCK_DURATION : elapsed;
        return TX_REQ_BASE + (capped / TX_REQ_INTERVAL);
    }

    function requiredTxCount(Pool pool) public view returns (uint256) {
        PoolState storage p = _pools[pool];
        if (p.startTime == 0 || block.timestamp <= p.startTime) return TX_REQ_BASE;
        return requiredTxCountForElapsed(block.timestamp - p.startTime);
    }

    function requiredTxPerBlock(uint256 startTime) public view returns (uint256) {
        if (startTime == 0 || block.timestamp <= startTime) return TX_REQ_BASE;
        return requiredTxCountForElapsed(block.timestamp - startTime);
    }

    function currentEra(Pool pool) public view returns (uint256) {
        PoolState storage p = _pools[pool];
        if (p.startTime == 0 || block.timestamp <= p.startTime) return 0;
        uint256 elapsed = block.timestamp - p.startTime;
        if (elapsed >= LOCK_DURATION) return TOTAL_ERAS;
        return elapsed / HALVING_INTERVAL;
    }

    function rewardPerParticipantPerBlock(Pool pool, uint256 participantCount) external view returns (uint256) {
        require(participantCount > 0, "Vault3Pool: zero participants");
        return eraBlockReward(pool, currentEra(pool)) / participantCount;
    }

    function rewardPerParticipantPerDay(Pool pool, uint256 participantCount) external view returns (uint256) {
        require(participantCount > 0, "Vault3Pool: zero participants");
        return eraDailyBudget(pool, currentEra(pool)) / participantCount;
    }

    function vestedAmount(Pool pool) public view returns (uint256) {
        PoolState storage p = _pools[pool];
        if (p.fundedWei == 0 || p.startTime == 0 || block.timestamp <= p.startTime) {
            return 0;
        }
        uint256 cap = cumulativeCapForElapsed(pool, block.timestamp - p.startTime);
        return p.fundedWei < cap ? p.fundedWei : cap;
    }

    function vestedOf(Pool pool) external view returns (uint256) {
        return vestedAmount(pool);
    }

    function releasableAmount(Pool pool) public view returns (uint256) {
        PoolState storage p = _pools[pool];
        uint256 vested = vestedAmount(pool);
        if (vested <= p.releasedWei) {
            return 0;
        }
        uint256 amount = vested - p.releasedWei;
        uint256 vaultBal = address(this).balance;
        return amount > vaultBal ? vaultBal : amount;
    }

    function releasableOf(Pool pool) external view returns (uint256) {
        return releasableAmount(pool);
    }

    function remainingLocked(Pool pool) public view returns (uint256) {
        PoolState storage p = _pools[pool];
        return p.fundedWei > p.releasedWei ? p.fundedWei - p.releasedWei : 0;
    }

    function remainingFundingCapacity(Pool pool) external view returns (uint256) {
        PoolState storage p = _pools[pool];
        uint256 cap = poolCap(pool);
        return cap > p.fundedWei ? cap - p.fundedWei : 0;
    }

    function release(Pool pool) external nonReentrant returns (uint256 amount) {
        return _release(pool, type(uint256).max);
    }

    function releaseAmount(Pool pool, uint256 maxAmountWei) external nonReentrant returns (uint256 amount) {
        require(maxAmountWei > 0, "Vault3Pool: zero max amount");
        return _release(pool, maxAmountWei);
    }

    function releaseAll()
        external
        nonReentrant
        returns (uint256 validatorReleased, uint256 miningReleased, uint256 communityReleased)
    {
        if (_pools[Pool.Validator].target != address(0) && releasableAmount(Pool.Validator) > 0) {
            validatorReleased = _release(Pool.Validator, type(uint256).max);
        }
        if (_pools[Pool.Mining].target != address(0) && releasableAmount(Pool.Mining) > 0) {
            miningReleased = _release(Pool.Mining, type(uint256).max);
        }
        if (_pools[Pool.CommunityInfra].target != address(0) && releasableAmount(Pool.CommunityInfra) > 0) {
            communityReleased = _release(Pool.CommunityInfra, type(uint256).max);
        }
    }

    /// @notice One-time binding for a Genesis-preloaded vault whose pool target starts at address(0).
    function bindInitialTarget(Pool pool, address payable target) external onlyOwner {
        PoolState storage p = _pools[pool];
        require(p.target == address(0), "Vault3Pool: target already bound");
        _validateTarget(target, owner);
        p.target = target;
        emit TargetChangeExecuted(pool, address(0), target);
    }

    /// @notice Schedule a timelocked change (7 days) to a contract target. Blocks EOAs, self, and owner.
    function scheduleTargetChange(Pool pool, address payable newTarget) external onlyOwner {
        PoolState storage p = _pools[pool];
        _validateTarget(newTarget, owner);
        require(newTarget != p.target, "Vault3Pool: same target");
        uint256 eta = block.timestamp + TARGET_CHANGE_TIMELOCK;
        p.pendingTarget = newTarget;
        p.pendingTargetEta = eta;
        emit TargetChangeScheduled(pool, newTarget, eta);
    }

    /// @notice Execute a scheduled target change after the 7-day timelock expires.
    function executeTargetChange(Pool pool) external onlyOwner {
        PoolState storage p = _pools[pool];
        address nextTarget = p.pendingTarget;
        require(nextTarget != address(0) && p.pendingTargetEta > 0, "Vault3Pool: no pending target");
        require(block.timestamp >= p.pendingTargetEta, "Vault3Pool: timelock active");
        _validateTarget(nextTarget, owner);

        address oldTarget = p.target;
        p.target = payable(nextTarget);
        p.pendingTarget = address(0);
        p.pendingTargetEta = 0;
        emit TargetChangeExecuted(pool, oldTarget, nextTarget);
    }

    function cancelTargetChange(Pool pool) external onlyOwner {
        PoolState storage p = _pools[pool];
        require(p.pendingTarget != address(0), "Vault3Pool: no pending target");
        p.pendingTarget = address(0);
        p.pendingTargetEta = 0;
        emit TargetChangeCancelled(pool);
    }

    function getPoolStatus(Pool pool)
        external
        view
        returns (
            address target,
            uint256 fundedWei,
            uint256 releasedWei,
            uint256 vestedWei,
            uint256 releasableWei,
            uint256 remainingLockedWei,
            uint256 remainingCapWei,
            uint256 startTime,
            uint256 unlockEndTime,
            uint256 era,
            uint256 currentEraBlockRewardWei,
            uint256 nextHalvingTime
        )
    {
        PoolState storage p = _pools[pool];
        uint256 cap = poolCap(pool);
        target = p.target;
        fundedWei = p.fundedWei;
        releasedWei = p.releasedWei;
        vestedWei = vestedAmount(pool);
        releasableWei = releasableAmount(pool);
        remainingLockedWei = remainingLocked(pool);
        remainingCapWei = cap > p.fundedWei ? cap - p.fundedWei : 0;
        startTime = p.startTime;
        unlockEndTime = p.startTime > 0 ? p.startTime + LOCK_DURATION : 0;
        era = currentEra(pool);
        currentEraBlockRewardWei = eraBlockReward(pool, era);
        nextHalvingTime = p.startTime > 0 && era < TOTAL_ERAS
            ? p.startTime + ((era + 1) * HALVING_INTERVAL)
            : 0;
    }

    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0) && newOwner != address(this), "Vault3Pool: invalid owner");
        require(newOwner != owner, "Vault3Pool: same owner");
        pendingOwner = newOwner;
        emit OwnershipTransferStarted(owner, newOwner);
    }

    function acceptOwnership() external {
        require(msg.sender == pendingOwner, "Vault3Pool: not pending owner");
        address prev = owner;
        owner = pendingOwner;
        pendingOwner = address(0);
        emit OwnershipTransferred(prev, owner);
    }

    function _validateTarget(address target, address currentOwner) internal view {
        require(target != address(0), "Vault3Pool: zero target");
        require(target != address(this), "Vault3Pool: self target");
        require(target != currentOwner && target != pendingOwner, "Vault3Pool: owner target forbidden");
        require(target.code.length > 0, "Vault3Pool: target must be contract");
    }

    function _fund(Pool pool, uint256 amount) internal {
        require(amount > 0, "Vault3Pool: zero deposit");
        PoolState storage p = _pools[pool];
        uint256 cap = poolCap(pool);
        require(p.fundedWei + amount <= cap, "Vault3Pool: exceeds pool cap");
        if (p.startTime == 0) {
            p.startTime = block.timestamp;
        }
        p.fundedWei += amount;
        emit PoolFunded(pool, msg.sender, amount, p.fundedWei, p.startTime);
    }

    function _release(Pool pool, uint256 maxAmountWei) internal returns (uint256 amount) {
        amount = releasableAmount(pool);
        require(amount > 0, "Vault3Pool: nothing releasable");
        if (amount > maxAmountWei) {
            amount = maxAmountWei;
        }

        PoolState storage p = _pools[pool];
        address payable target = p.target;
        require(target != address(0) && target.code.length > 0, "Vault3Pool: target not bound");

        // Checks-Effects-Interactions: update state BEFORE external call
        p.releasedWei += amount;

        bytes memory payload;
        if (pool == Pool.Validator) {
            payload = abi.encodeWithSignature("fundRewardReserve()");
        } else if (pool == Pool.Mining) {
            payload = abi.encodeWithSignature("fundPool()");
        } else {
            payload = abi.encodeWithSignature("fundCommunityPool()");
        }

        (bool ok, ) = target.call{value: amount}(payload);
        if (!ok) {
            (ok, ) = target.call{value: amount}("");
        }
        require(ok, "Vault3Pool: target transfer failed");

        emit PoolReleased(pool, msg.sender, target, amount, p.releasedWei);
    }
}
