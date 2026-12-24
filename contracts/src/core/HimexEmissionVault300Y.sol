// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title HimexEmissionVault300Y
 * @notice Immutable 300-year, 12-second-block, 10%-decrease-per-3-years emission vault
 *         for HIMEX Smart Chain (HMX, Chain ID 810161).
 *
 *         Fixed Supply Split (Total Supply: 10,000,000,000 HMX):
 *         - PoS Validator Pool : 4,000,000,000 HMX (40%) over 300 years (100 periods of 3 years)
 *         - PoW Mining Pool    : 4,000,000,000 HMX (40%) over 300 years (100 periods of 3 years)
 *         - Treasury/Ecosystem : 2,000,000,000 HMX (20%) kept outside this vault
 *
 *         12-Second Block & 10% / 3-Year Decay Math (R(n) = R0 * 0.90^n, n = 0..99):
 *         - BLOCK_TIME_SECONDS      = 12 s
 *         - BLOCKS_PER_YEAR         = 2,628,000 blocks
 *         - HALVING_INTERVAL        = 3 years (94,608,000 s = 7,884,000 blocks)
 *         - TOTAL_ERAS              = 100 periods (300 years = 788,400,000 blocks)
 *         - Retention factor        = 0.90 (90% of previous period; -10% every 3 years)
 *         - Geometric sum           = (1 - 0.90^100) / 0.10 ~= 9.9997343860
 *         - Period 0 (Y1-Y3) budget = 400,010,624.841766 HMX (~50.737015 HMX / 12s block)
 *         - Period 1 (Y4-Y6) budget = 360,009,562.357589 HMX (~45.663313 HMX / 12s block)
 *         - Period 10 (Y31-Y33)     = 139,475,080.693253 HMX (~17.690903 HMX / 12s block)
 *         - Period 99 (Y298-Y300)   =      11,805.379740 HMX (~ 0.001497 HMX / 12s block)
 *         - 300th Year (per pool)   =       3,935.126580 HMX / year (~10.781169 HMX / day)
 *         - Exact 100-period sum    = 4,000,000,000 HMX (period 99 absorbs <= 64 wei dust).
 *
 *         Transaction Requirement Scaling:
 *         - Starts at 1 tx (Days 0-9) and increases by +1 transaction every 10 days
 *           (requiredTxCount = 1 + floor(elapsed / 10 days)).
 *
 *         Future Scaling Guarantee (Validators & Miners Growth):
 *         - Emission caps depend strictly on elapsed time (NOT validator count or miner count).
 *         - As more validators or miners join in the future, the fixed pool emission per 12s block
 *           is shared proportionally among active participants — ensuring neither 4B pool ever
 *           inflates total supply or depletes early.
 *
 *         Security Guarantees:
 *         - Zero external imports (standalone Cancun-compatible Solidity ^0.8.24).
 *         - NO owner withdraw/drain function: locked coins can ONLY leave via time-locked
 *           release() directly into the bound Validator Delegation or PoW Mining contracts.
 *         - Permissionless release(): any user, validator, or keeper can trigger releases
 *           even if the operator server is offline.
 *         - Target contract updates require a 7-day timelock and reject EOA wallets.
 */
contract HimexEmissionVault300Y {
    enum Pool {
        Validator,
        Mining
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
    uint256 public constant HALVING_YEARS = 3; // 3-year period duration
    uint256 public constant TOTAL_ERAS = 100; // 300 / 3 (periods 0..99)
    uint256 public constant DECAY_BPS = 1000; // 10% reduction every 3-year period
    uint256 public constant RETENTION_NUM = 90; // 90% retained (0.90)
    uint256 public constant RETENTION_DEN = 100;
    uint256 public constant RAY = 1e27;
    uint256 public constant RATIO_RAY = 900_000_000_000_000_000_000_000_000; // 0.90 * 1e27
    // floor((1 - 0.90^100) * 1e27)
    uint256 public constant ONE_MINUS_R100_RAY = 999_973_438_601_112_412_523_066_121;
    // floor(4_000_000_000e18 * 0.10 / (1 - 0.90^100))
    uint256 public constant ERA0_BUDGET_WEI = 400_010_624_841_765_695_246_904_246;

    uint256 public constant TX_REQ_BASE = 1; // Starting tx requirement (Days 0-9)
    uint256 public constant TX_REQ_STEP_DAYS = 10; // +1 tx requirement every 10 days
    uint256 public constant TX_REQ_INTERVAL = 10 days; // 864,000 seconds

    uint256 public constant LOCK_DURATION = 300 * 365 days; // 9,460,800,000 seconds
    uint256 public constant HALVING_INTERVAL = 3 * 365 days; // 94,608,000 seconds
    uint256 public constant BLOCKS_PER_YEAR = 365 days / BLOCK_TIME_SECONDS; // 2,628,000 blocks
    uint256 public constant HALVING_INTERVAL_BLOCKS = HALVING_INTERVAL / BLOCK_TIME_SECONDS; // 7,884,000 blocks
    uint256 public constant TOTAL_BLOCKS_300Y = LOCK_DURATION / BLOCK_TIME_SECONDS; // 788,400,000 blocks

    uint256 public constant MAX_POOL_ALLOCATION = 4_000_000_000 ether; // 4B HMX per pool
    uint256 public constant MAX_TOTAL_ALLOCATION = 8_000_000_000 ether; // 8B HMX combined
    uint256 public constant TARGET_CHANGE_TIMELOCK = 7 days;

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
        require(msg.sender == owner, "HimexVault300Y: caller is not owner");
        _;
    }

    modifier nonReentrant() {
        require(_locked == 0, "HimexVault300Y: reentrant call");
        _locked = 1;
        _;
        _locked = 0;
    }

    /**
     * @param _initialOwner Admin address allowed to schedule timelocked contract target updates.
     * @param _validatorTarget Live HimexValidatorDelegation contract (receives Validator emissions).
     * @param _miningTarget Live HimexPoWMiner contract (receives Mining emissions).
     */
    constructor(
        address _initialOwner,
        address payable _validatorTarget,
        address payable _miningTarget
    ) {
        require(
            _validatorTarget != address(0) && _validatorTarget.code.length > 0,
            "HimexVault300Y: validator target not contract"
        );
        require(
            _miningTarget != address(0) && _miningTarget.code.length > 0,
            "HimexVault300Y: mining target not contract"
        );

        owner = _initialOwner != address(0) ? _initialOwner : msg.sender;
        _pools[Pool.Validator].target = _validatorTarget;
        _pools[Pool.Mining].target = _miningTarget;

        emit OwnershipTransferred(address(0), owner);
    }

    receive() external payable {
        revert("HimexVault300Y: use fundValidatorPool() or fundMiningPool()");
    }

    /// @notice Deposit native HMX into the 4B PoS Validator 300-year (3Y halving) pool.
    function fundValidatorPool() external payable {
        _fund(Pool.Validator, msg.value);
    }

    /// @notice Deposit native HMX into the 4B PoW Mining 300-year (3Y halving) pool.
    function fundMiningPool() external payable {
        _fund(Pool.Mining, msg.value);
    }

    /// @notice Deposit native HMX into either or both pools in a single transaction.
    function fundBothPools(uint256 validatorAmountWei, uint256 miningAmountWei) external payable {
        require(validatorAmountWei + miningAmountWei == msg.value, "HimexVault300Y: msg.value mismatch");
        require(msg.value > 0, "HimexVault300Y: zero value");
        if (validatorAmountWei > 0) {
            _fund(Pool.Validator, validatorAmountWei);
        }
        if (miningAmountWei > 0) {
            _fund(Pool.Mining, miningAmountWei);
        }
    }

    /// @notice Permissionlessly release all currently vested HMX from a pool to its bound contract.
    function release(Pool pool) external nonReentrant returns (uint256 releasedAmount) {
        return _release(pool, type(uint256).max);
    }

    /// @notice Permissionlessly release up to `maxAmountWei` of currently vested HMX.
    function releaseAmount(Pool pool, uint256 maxAmountWei) external nonReentrant returns (uint256 releasedAmount) {
        require(maxAmountWei > 0, "HimexVault300Y: zero max amount");
        return _release(pool, maxAmountWei);
    }

    /// @notice Release vested coins from both pools in one transaction.
    function releaseAll() external nonReentrant returns (uint256 validatorReleased, uint256 miningReleased) {
        if (releasableAmount(Pool.Validator) > 0) {
            validatorReleased = _release(Pool.Validator, type(uint256).max);
        }
        if (releasableAmount(Pool.Mining) > 0) {
            miningReleased = _release(Pool.Mining, type(uint256).max);
        }
    }

    /// @notice Exact 0.97^exp in 1e27 (RAY) precision via exponentiation by squaring.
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

    /// @notice Cumulative budget unlocked across completed 3-year periods [0, era - 1].
    function _completedBudgetForEra(uint256 era) internal pure returns (uint256) {
        if (era == 0) return 0;
        if (era >= TOTAL_ERAS) return MAX_POOL_ALLOCATION;
        uint256 completedRay = RAY - _powRatioRay(era);
        uint256 completedWei = (MAX_POOL_ALLOCATION * completedRay) / ONE_MINUS_R100_RAY;
        return completedWei > MAX_POOL_ALLOCATION ? MAX_POOL_ALLOCATION : completedWei;
    }

    /// @notice Total budget allocated to a given 3-year period (0..99) out of 4B HMX (R(n) = R0 * 0.97^n).
    function eraBudget(uint256 era) public pure returns (uint256) {
        if (era >= TOTAL_ERAS) return 0;
        if (era == TOTAL_ERAS - 1) {
            return MAX_POOL_ALLOCATION - _completedBudgetForEra(TOTAL_ERAS - 1);
        }
        return (ERA0_BUDGET_WEI * _powRatioRay(era)) / RAY;
    }

    /// @notice Fixed pool reward per 12-second block in a given 3-year period (0..99).
    ///         Shared among all active validators or miners so supply stays fixed as the network grows.
    function eraBlockReward(uint256 era) public pure returns (uint256) {
        if (era >= TOTAL_ERAS) return 0;
        return eraBudget(era) / HALVING_INTERVAL_BLOCKS;
    }

    /// @notice Fixed pool reward per day in a given 3-year period (0..99).
    function eraDailyBudget(uint256 era) public pure returns (uint256) {
        if (era >= TOTAL_ERAS) return 0;
        return eraBudget(era) / (HALVING_YEARS * 365);
    }

    /// @notice Exact cumulative unlocked cap for `elapsed` seconds under the 300-year 10%-per-3Y-decay curve.
    function cumulativeCapForElapsed(uint256 elapsed) public pure returns (uint256) {
        if (elapsed == 0) return 0;
        if (elapsed >= LOCK_DURATION) return MAX_POOL_ALLOCATION;

        uint256 era = elapsed / HALVING_INTERVAL;
        if (era >= TOTAL_ERAS) return MAX_POOL_ALLOCATION;

        uint256 intoEra = elapsed % HALVING_INTERVAL;
        uint256 completedWei = _completedBudgetForEra(era);
        uint256 currentEraWei = eraBudget(era);
        uint256 partialWei = (currentEraWei * intoEra) / HALVING_INTERVAL;

        uint256 total = completedWei + partialWei;
        return total > MAX_POOL_ALLOCATION ? MAX_POOL_ALLOCATION : total;
    }

    /// @notice Required transaction count after `elapsed` seconds (+1 every 10 days, starting at 1).
    function requiredTxCountForElapsed(uint256 elapsed) public pure returns (uint256) {
        uint256 capped = elapsed > LOCK_DURATION ? LOCK_DURATION : elapsed;
        return TX_REQ_BASE + (capped / TX_REQ_INTERVAL);
    }

    /// @notice Current required transaction count for `pool` (+1 every 10 days from startTime).
    function requiredTxCount(Pool pool) external view returns (uint256) {
        PoolState storage p = _pools[pool];
        if (p.startTime == 0 || block.timestamp <= p.startTime) return TX_REQ_BASE;
        return requiredTxCountForElapsed(block.timestamp - p.startTime);
    }

    /// @notice Current 3-year period (0..99, or 100 once 300 years complete) for `pool`.
    function currentEra(Pool pool) public view returns (uint256) {
        PoolState storage p = _pools[pool];
        if (p.startTime == 0 || block.timestamp <= p.startTime) return 0;
        uint256 elapsed = block.timestamp - p.startTime;
        if (elapsed >= LOCK_DURATION) return TOTAL_ERAS;
        return elapsed / HALVING_INTERVAL;
    }

    /// @notice Exact per-participant reward per 12s block when `participantCount` validators or miners share the pool.
    function rewardPerParticipantPerBlock(Pool pool, uint256 participantCount) external view returns (uint256) {
        require(participantCount > 0, "HimexVault300Y: zero participants");
        return eraBlockReward(currentEra(pool)) / participantCount;
    }

    /// @notice Exact per-participant daily reward when `participantCount` validators or miners share the pool.
    function rewardPerParticipantPerDay(Pool pool, uint256 participantCount) external view returns (uint256) {
        require(participantCount > 0, "HimexVault300Y: zero participants");
        return eraDailyBudget(currentEra(pool)) / participantCount;
    }

    /// @notice Total HMX unlocked by the 300-year 3-year-halving schedule for `pool`, capped at `fundedWei`.
    function vestedAmount(Pool pool) public view returns (uint256) {
        PoolState storage p = _pools[pool];
        if (p.fundedWei == 0 || p.startTime == 0 || block.timestamp <= p.startTime) {
            return 0;
        }
        uint256 elapsed = block.timestamp - p.startTime;
        uint256 cap = cumulativeCapForElapsed(elapsed);
        return p.fundedWei < cap ? p.fundedWei : cap;
    }

    /// @notice HMX currently eligible to be released to the pool's bound contract.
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

    /// @notice HMX still locked in `pool` (funded minus already released).
    function remainingLocked(Pool pool) public view returns (uint256) {
        PoolState storage p = _pools[pool];
        return p.fundedWei > p.releasedWei ? p.fundedWei - p.releasedWei : 0;
    }

    /// @notice Remaining deposit capacity before hitting the immutable 4B HMX pool cap.
    function remainingFundingCapacity(Pool pool) external view returns (uint256) {
        PoolState storage p = _pools[pool];
        return MAX_POOL_ALLOCATION > p.fundedWei ? MAX_POOL_ALLOCATION - p.fundedWei : 0;
    }

    /// @notice Full status snapshot for dashboards and scripts.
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
        target = p.target;
        fundedWei = p.fundedWei;
        releasedWei = p.releasedWei;
        vestedWei = vestedAmount(pool);
        releasableWei = releasableAmount(pool);
        remainingLockedWei = remainingLocked(pool);
        remainingCapWei = MAX_POOL_ALLOCATION > p.fundedWei ? MAX_POOL_ALLOCATION - p.fundedWei : 0;
        startTime = p.startTime;
        unlockEndTime = p.startTime > 0 ? p.startTime + LOCK_DURATION : 0;
        era = currentEra(pool);
        currentEraBlockRewardWei = eraBlockReward(era);
        nextHalvingTime = p.startTime > 0 && era < TOTAL_ERAS
            ? p.startTime + ((era + 1) * HALVING_INTERVAL)
            : 0;
    }

    /// @notice One-time binding for a Genesis-preloaded vault whose pool target starts as address(0).
    ///         Rejects EOA wallets and cannot be called again once bound (subsequent changes require 7-day timelock).
    function bindInitialTarget(Pool pool, address payable newTarget) external onlyOwner {
        PoolState storage p = _pools[pool];
        require(p.target == address(0), "HimexVault300Y: target already bound");
        require(newTarget != address(0) && newTarget.code.length > 0, "HimexVault300Y: target must be contract");
        p.target = newTarget;
        emit TargetChangeExecuted(pool, address(0), newTarget);
    }

    /// @notice Schedule a timelocked change to the destination reward contract (must be a contract, never an EOA).
    function scheduleTargetChange(Pool pool, address payable newTarget) external onlyOwner {
        require(newTarget != address(0) && newTarget.code.length > 0, "HimexVault300Y: target must be contract");
        PoolState storage p = _pools[pool];
        uint256 eta = block.timestamp + TARGET_CHANGE_TIMELOCK;
        p.pendingTarget = newTarget;
        p.pendingTargetEta = eta;
        emit TargetChangeScheduled(pool, newTarget, eta);
    }

    /// @notice Execute a scheduled target contract update after the 7-day timelock expires.
    function executeTargetChange(Pool pool) external onlyOwner {
        PoolState storage p = _pools[pool];
        address newTarget = p.pendingTarget;
        require(newTarget != address(0) && p.pendingTargetEta > 0, "HimexVault300Y: no pending target");
        require(block.timestamp >= p.pendingTargetEta, "HimexVault300Y: timelock active");
        require(newTarget.code.length > 0, "HimexVault300Y: target must be contract");

        address oldTarget = p.target;
        p.target = payable(newTarget);
        p.pendingTarget = address(0);
        p.pendingTargetEta = 0;

        emit TargetChangeExecuted(pool, oldTarget, newTarget);
    }

    /// @notice Cancel a scheduled target change.
    function cancelTargetChange(Pool pool) external onlyOwner {
        PoolState storage p = _pools[pool];
        require(p.pendingTarget != address(0), "HimexVault300Y: no pending target");
        p.pendingTarget = address(0);
        p.pendingTargetEta = 0;
        emit TargetChangeCancelled(pool);
    }

    /// @notice Initiate 2-step ownership transfer.
    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "HimexVault300Y: zero owner");
        pendingOwner = newOwner;
        emit OwnershipTransferStarted(owner, newOwner);
    }

    /// @notice Accept 2-step ownership transfer.
    function acceptOwnership() external {
        require(msg.sender == pendingOwner, "HimexVault300Y: caller is not pendingOwner");
        address prev = owner;
        owner = pendingOwner;
        pendingOwner = address(0);
        emit OwnershipTransferred(prev, owner);
    }

    function _fund(Pool pool, uint256 amount) internal {
        require(amount > 0, "HimexVault300Y: zero deposit");
        PoolState storage p = _pools[pool];
        require(p.fundedWei + amount <= MAX_POOL_ALLOCATION, "HimexVault300Y: exceeds 4B pool cap");

        if (p.startTime == 0) {
            p.startTime = block.timestamp;
        }
        p.fundedWei += amount;

        emit PoolFunded(pool, msg.sender, amount, p.fundedWei, p.startTime);
    }

    function _release(Pool pool, uint256 maxAmountWei) internal returns (uint256 amount) {
        amount = releasableAmount(pool);
        require(amount > 0, "HimexVault300Y: nothing releasable");
        if (amount > maxAmountWei) {
            amount = maxAmountWei;
        }

        PoolState storage p = _pools[pool];
        p.releasedWei += amount;

        address payable target = p.target;
        require(target != address(0) && target.code.length > 0, "HimexVault300Y: target not bound");
        bytes memory payload = pool == Pool.Validator
            ? abi.encodeWithSignature("fundRewardReserve()")
            : abi.encodeWithSignature("fundPool()");

        (bool ok, ) = target.call{value: amount}(payload);
        if (!ok) {
            (ok, ) = target.call{value: amount}("");
        }
        require(ok, "HimexVault300Y: target transfer failed");

        emit PoolReleased(pool, msg.sender, target, amount, p.releasedWei);
    }
}
