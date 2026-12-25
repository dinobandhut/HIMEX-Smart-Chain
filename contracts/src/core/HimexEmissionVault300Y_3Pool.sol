// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title HimexEmissionVault300Y_3Pool
 * @notice Immutable 300-year, 12-second-block, -10%/3-year emission vault
 *         for HIMEX Smart Chain (HMX, Chain ID 810161) — Exact 10B 3-Pool Split.
 *
 *         Total Fixed Supply: 10,000,000,000 HMX (zero minting outside cap)
 *         - Pool 0: Validator              : 4,000,000,000 HMX (40%) — 50.73701482 HMX/block (P0)
 *         - Pool 1: Mining                 : 3,000,000,000 HMX (30%) — 38.05276112 HMX/block (P0)
 *         - Pool 2: Community RPC/Explorer : 3,000,000,000 HMX (30%) — 38.05276112 HMX/block (P0)
 *
 *         Decay Math: R(n) = R0 * 0.90^n (n = 0..99, 100 periods = 300 years, 7,884,000 blocks/period)
 *         Tx Requirement Scaling: 1 + floor(elapsedSeconds / 10 days)
 *           Day 0-9 = 1 | Day 10 = 2 | Year 1 = 37 | Year 10 = 366 | Year 100 = 3,651 | Year 300 = 10,951
 *
 *         Security:
 *         - No owner withdraw/drain function: funds ONLY release on the 300Y curve to bound contracts.
 *         - Community pool MUST bind to an external community reward distributor contract (not owner EOA).
 *         - Target changes require a 7-day timelock and reject EOA wallets.
 *         - Permissionless release(): anyone can trigger vested releases.
 */
contract HimexEmissionVault300Y_3Pool {
    enum Pool {
        Validator,           // 4B HMX (40%)
        Mining,              // 3B HMX (30%)
        CommunityInfra       // 3B HMX (30%) — External RPC, Explorer, Full & Archive nodes only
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
    uint256 public constant RAY = 1e27;
    uint256 public constant RATIO_RAY = 900_000_000_000_000_000_000_000_000;
    uint256 public constant ONE_MINUS_R100_RAY = 999_973_438_601_112_412_523_066_122;

    uint256 public constant VALIDATOR_CAP_WEI = 4_000_000_000 ether;
    uint256 public constant MINING_CAP_WEI = 3_000_000_000 ether;
    uint256 public constant COMMUNITY_CAP_WEI = 3_000_000_000 ether;
    uint256 public constant TOTAL_CAP_WEI = 10_000_000_000 ether;

    uint256 public constant VALIDATOR_ERA0_BUDGET_WEI = 400_010_624_841_765_695_246_904_246;
    uint256 public constant POOL_3B_ERA0_BUDGET_WEI = 300_007_968_631_324_271_435_178_184;

    uint256 public constant LOCK_DURATION = 300 * 365 days;
    uint256 public constant HALVING_INTERVAL = 3 * 365 days;
    uint256 public constant HALVING_INTERVAL_BLOCKS = HALVING_INTERVAL / BLOCK_TIME_SECONDS;
    uint256 public constant TX_REQ_INTERVAL = 10 days;
    uint256 public constant TARGET_CHANGE_TIMELOCK = 7 days;

    address public owner;
    address public pendingOwner;
    uint256 private _locked;
    mapping(Pool => PoolState) private _pools;

    event PoolFunded(Pool indexed pool, address indexed sender, uint256 amountWei, uint256 totalFundedWei, uint256 startTime);
    event PoolReleased(Pool indexed pool, address indexed caller, address indexed target, uint256 amountWei, uint256 totalReleasedWei);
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
            require(validatorTarget.code.length > 0, "Vault3Pool: validator target must be contract");
            _pools[Pool.Validator].target = validatorTarget;
        }
        if (miningTarget != address(0)) {
            require(miningTarget.code.length > 0, "Vault3Pool: mining target must be contract");
            _pools[Pool.Mining].target = miningTarget;
        }
        if (communityTarget != address(0)) {
            require(communityTarget.code.length > 0, "Vault3Pool: community target must be contract");
            _pools[Pool.CommunityInfra].target = communityTarget;
        }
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
        require(msg.value > 0, "Vault3Pool: zero deposit");
        PoolState storage p = _pools[pool];
        uint256 cap = poolCap(pool);
        require(p.fundedWei + msg.value <= cap, "Vault3Pool: exceeds pool cap");
        if (p.startTime == 0) {
            p.startTime = block.timestamp;
        }
        p.fundedWei += msg.value;
        emit PoolFunded(pool, msg.sender, msg.value, p.fundedWei, p.startTime);
    }

    function fundValidatorPool() external payable {
        fundPool(Pool.Validator);
    }

    function fundMiningPool() external payable {
        fundPool(Pool.Mining);
    }

    function fundCommunityPool() external payable {
        fundPool(Pool.CommunityInfra);
    }

    function _powRay(uint256 base, uint256 exp) internal pure returns (uint256 result) {
        result = RAY;
        uint256 b = base;
        uint256 e = exp;
        while (e > 0) {
            if (e & 1 == 1) {
                result = (result * b) / RAY;
            }
            b = (b * b) / RAY;
            e >>= 1;
        }
    }

    function requiredTxPerBlock(uint256 startTime) public view returns (uint256) {
        if (startTime == 0 || block.timestamp <= startTime) return 1;
        return 1 + ((block.timestamp - startTime) / TX_REQ_INTERVAL);
    }

    function vestedOf(Pool pool) public view returns (uint256) {
        PoolState storage p = _pools[pool];
        if (p.fundedWei == 0 || p.startTime == 0 || block.timestamp <= p.startTime) {
            return 0;
        }
        uint256 elapsed = block.timestamp - p.startTime;
        if (elapsed >= LOCK_DURATION) {
            return p.fundedWei;
        }
        uint256 cap = poolCap(pool);
        uint256 era0 = poolEra0Budget(pool);
        uint256 era = elapsed / HALVING_INTERVAL;
        if (era >= TOTAL_ERAS) {
            return p.fundedWei;
        }

        uint256 rPowEra = _powRay(RATIO_RAY, era);
        uint256 completedBudget = (cap * (RAY - rPowEra)) / ONE_MINUS_R100_RAY;
        uint256 eraBudget = (era0 * rPowEra) / RAY;
        uint256 elapsedInEra = elapsed % HALVING_INTERVAL;
        uint256 currentEraVested = (eraBudget * elapsedInEra) / HALVING_INTERVAL;
        uint256 totalScheduled = completedBudget + currentEraVested;
        if (totalScheduled > cap) totalScheduled = cap;
        return totalScheduled < p.fundedWei ? totalScheduled : p.fundedWei;
    }

    function releasableOf(Pool pool) public view returns (uint256) {
        PoolState storage p = _pools[pool];
        uint256 vested = vestedOf(pool);
        return vested > p.releasedWei ? vested - p.releasedWei : 0;
    }

    function release(Pool pool) public nonReentrant returns (uint256 amount) {
        PoolState storage p = _pools[pool];
        require(p.target != address(0), "Vault3Pool: target not bound");
        amount = releasableOf(pool);
        require(amount > 0, "Vault3Pool: nothing releasable");
        p.releasedWei += amount;
        (bool ok, ) = p.target.call{value: amount}("");
        require(ok, "Vault3Pool: transfer failed");
        emit PoolReleased(pool, msg.sender, p.target, amount, p.releasedWei);
    }

    function releaseAll() external returns (uint256 totalReleased) {
        if (_pools[Pool.Validator].target != address(0) && releasableOf(Pool.Validator) > 0) {
            totalReleased += release(Pool.Validator);
        }
        if (_pools[Pool.Mining].target != address(0) && releasableOf(Pool.Mining) > 0) {
            totalReleased += release(Pool.Mining);
        }
        if (_pools[Pool.CommunityInfra].target != address(0) && releasableOf(Pool.CommunityInfra) > 0) {
            totalReleased += release(Pool.CommunityInfra);
        }
    }

    function bindInitialTarget(Pool pool, address payable target) external onlyOwner {
        PoolState storage p = _pools[pool];
        require(p.target == address(0), "Vault3Pool: target already bound");
        require(target != address(0) && target.code.length > 0, "Vault3Pool: must be contract");
        p.target = target;
        emit TargetChangeExecuted(pool, address(0), target);
    }

    function scheduleTargetChange(Pool pool, address payable newTarget) external onlyOwner {
        require(newTarget != address(0) && newTarget.code.length > 0, "Vault3Pool: must be contract");
        PoolState storage p = _pools[pool];
        p.pendingTarget = newTarget;
        p.pendingTargetEta = block.timestamp + TARGET_CHANGE_TIMELOCK;
        emit TargetChangeScheduled(pool, newTarget, p.pendingTargetEta);
    }

    function executeTargetChange(Pool pool) external {
        PoolState storage p = _pools[pool];
        require(p.pendingTarget != address(0), "Vault3Pool: no pending target");
        require(block.timestamp >= p.pendingTargetEta, "Vault3Pool: timelock active");
        address oldTarget = p.target;
        address payable nextTarget = payable(p.pendingTarget);
        p.target = nextTarget;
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

    function _currentEraAndReward(Pool pool, uint256 poolStart)
        private
        view
        returns (uint256 era, uint256 blockRewardWei)
    {
        uint256 era0Budget = poolEra0Budget(pool);
        if (poolStart > 0 && block.timestamp > poolStart) {
            era = (block.timestamp - poolStart) / HALVING_INTERVAL;
            if (era >= TOTAL_ERAS) era = TOTAL_ERAS - 1;
            uint256 eraBudget = (era0Budget * _powRay(RATIO_RAY, era)) / RAY;
            blockRewardWei = eraBudget / HALVING_INTERVAL_BLOCKS;
        } else {
            era = 0;
            blockRewardWei = era0Budget / HALVING_INTERVAL_BLOCKS;
        }
    }

    function getPoolStatus(Pool pool)
        external
        view
        returns (
            address target,
            uint256 capWei,
            uint256 fundedWei,
            uint256 releasedWei,
            uint256 vestedWei,
            uint256 releasableWei,
            uint256 remainingLockedWei,
            uint256 startTime,
            uint256 era,
            uint256 currentEraBlockRewardWei,
            uint256 txReqPerBlock
        )
    {
        PoolState storage p = _pools[pool];
        target = p.target;
        capWei = poolCap(pool);
        fundedWei = p.fundedWei;
        releasedWei = p.releasedWei;
        vestedWei = vestedOf(pool);
        releasableWei = vestedWei > p.releasedWei ? vestedWei - p.releasedWei : 0;
        remainingLockedWei = p.fundedWei > p.releasedWei ? p.fundedWei - p.releasedWei : 0;
        startTime = p.startTime;
        (era, currentEraBlockRewardWei) = _currentEraAndReward(pool, p.startTime);
        txReqPerBlock = requiredTxPerBlock(p.startTime);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "Vault3Pool: zero owner");
        pendingOwner = newOwner;
        emit OwnershipTransferStarted(owner, newOwner);
    }

    function acceptOwnership() external {
        require(msg.sender == pendingOwner, "Vault3Pool: not pending owner");
        emit OwnershipTransferred(owner, pendingOwner);
        owner = pendingOwner;
        pendingOwner = address(0);
    }
}
