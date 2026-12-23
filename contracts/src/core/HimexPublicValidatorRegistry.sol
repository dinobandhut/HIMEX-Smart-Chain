// SPDX-License-Identifier: Apache-2.0
pragma solidity ^0.8.24;

/// @title HimexPublicValidatorRegistry
/// @notice Permissionless public validator registration contract for HIMEX Smart Chain (Chain ID 810161).
///         Any wallet can register as a community validator by staking at least $5,500 USDT worth of
///         native HMX coin (computed on-chain from `requiredBondUsdt8` and `hmxPriceUsd8`).
///         Zero external imports so it compiles cleanly in Foundry, Hardhat, and Remix IDE.
contract HimexPublicValidatorRegistry {
    struct PublicValidator {
        uint256 id;
        string name;
        address operator;
        string blsPubkey;
        uint256 commissionBps;
        uint256 stakedWei;
        uint256 exitUnlockAt;
        bool active;
        bool exited;
        uint256 createdAt;
        uint256 updatedAt;
    }

    uint256 public constant MAX_COMMISSION_BPS = 5000; // 50.00%
    uint256 public constant MAX_UNBONDING_SECONDS = 30 days;

    address public owner;
    address public priceOracle;
    bool public paused;
    uint256 private _locked = 1;

    // 8-decimal USD values (e.g. $5,500.00 = 5500_00000000, $1.45 = 145_000_000)
    uint256 public requiredBondUsdt8;
    uint256 public hmxPriceUsd8;
    uint256 public unbondingSeconds;

    uint256 public nextValidatorId = 1;
    uint256 public totalStakedWei;

    uint256[] private _validatorIds;
    mapping(uint256 => PublicValidator) public validators;

    event ValidatorRegistered(
        uint256 indexed id,
        string name,
        address indexed operator,
        uint256 commissionBps,
        uint256 stakedWei,
        uint256 requiredWeiAtEntry
    );
    event ValidatorUpdated(
        uint256 indexed id,
        string name,
        string blsPubkey,
        uint256 commissionBps
    );
    event ValidatorStakeAdded(uint256 indexed id, address indexed sender, uint256 amountWei, uint256 newStakedWei);
    event ValidatorExitRequested(uint256 indexed id, address indexed operator, uint256 unlockAt);
    event ValidatorExitClaimed(uint256 indexed id, address indexed recipient, uint256 refundedWei);
    event RequiredBondUpdated(uint256 previousBondUsdt8, uint256 newBondUsdt8);
    event HmxPriceUpdated(uint256 previousPriceUsd8, uint256 newPriceUsd8);
    event PriceOracleUpdated(address indexed newOracle);
    event UnbondingPeriodUpdated(uint256 newUnbondingSeconds);
    event PausedUpdated(bool paused);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    modifier onlyOwner() {
        require(msg.sender == owner, "HimexPublicValidator: not owner");
        _;
    }

    modifier onlyOwnerOrOracle() {
        require(msg.sender == owner || msg.sender == priceOracle, "HimexPublicValidator: not authorized");
        _;
    }

    modifier whenNotPaused() {
        require(!paused, "HimexPublicValidator: registrations paused");
        _;
    }

    modifier nonReentrant() {
        require(_locked == 1, "HimexPublicValidator: reentrant call");
        _locked = 2;
        _;
        _locked = 1;
    }

    /// @param _initialOwner Admin wallet allowed to adjust bond/price/unbonding settings.
    /// @param _initialHmxPriceUsd8 Initial HMX price in 8-decimal USD (e.g. $1.45 = 145_000_000).
    /// @param _requiredBondUsdt8 Required stake in 8-decimal USDT (e.g. $5,500 = 5500_00000000).
    /// @param _unbondingSeconds Delay before an exited validator can claim its bonded HMX.
    constructor(
        address _initialOwner,
        uint256 _initialHmxPriceUsd8,
        uint256 _requiredBondUsdt8,
        uint256 _unbondingSeconds
    ) {
        require(_initialHmxPriceUsd8 > 0, "HimexPublicValidator: zero price");
        require(_requiredBondUsdt8 > 0, "HimexPublicValidator: zero bond");
        require(_unbondingSeconds <= MAX_UNBONDING_SECONDS, "HimexPublicValidator: unbonding > 30d");

        owner = _initialOwner != address(0) ? _initialOwner : msg.sender;
        priceOracle = owner;
        hmxPriceUsd8 = _initialHmxPriceUsd8;
        requiredBondUsdt8 = _requiredBondUsdt8;
        unbondingSeconds = _unbondingSeconds;
    }

    /// @notice Exact minimum native HMX stake (in Wei) required to equal `requiredBondUsdt8` at `hmxPriceUsd8`.
    ///         Rounds up by 1 wei when non-exact so the bond is never below the USDT target.
    function requiredStakeWei() public view returns (uint256) {
        return ((requiredBondUsdt8 * 1e18) + (hmxPriceUsd8 - 1)) / hmxPriceUsd8;
    }

    /// @notice Current USDT value (8 decimals) of a given HMX Wei amount.
    function valueInUsdt8(uint256 weiAmount) external view returns (uint256) {
        return (weiAmount * hmxPriceUsd8) / 1e18;
    }

    /// @notice Any wallet can register as a validator by staking >= requiredStakeWei() native HMX.
    function registerValidator(
        string calldata name,
        string calldata blsPubkey,
        uint256 commissionBps
    ) external payable whenNotPaused returns (uint256 validatorId) {
        require(bytes(name).length > 0 && bytes(name).length <= 64, "HimexPublicValidator: invalid name");
        require(commissionBps <= MAX_COMMISSION_BPS, "HimexPublicValidator: commission > 50%");

        uint256 minWei = requiredStakeWei();
        require(msg.value >= minWei, "HimexPublicValidator: stake below $5,500 USDT equivalent");

        validatorId = nextValidatorId++;
        validators[validatorId] = PublicValidator({
            id: validatorId,
            name: name,
            operator: msg.sender,
            blsPubkey: blsPubkey,
            commissionBps: commissionBps,
            stakedWei: msg.value,
            exitUnlockAt: 0,
            active: true,
            exited: false,
            createdAt: block.timestamp,
            updatedAt: block.timestamp
        });
        _validatorIds.push(validatorId);
        totalStakedWei += msg.value;

        emit ValidatorRegistered(validatorId, name, msg.sender, commissionBps, msg.value, minWei);
    }

    /// @notice Operator can update display metadata and commission while validator is active.
    function editMyValidator(
        uint256 validatorId,
        string calldata name,
        string calldata blsPubkey,
        uint256 commissionBps
    ) external {
        PublicValidator storage v = validators[validatorId];
        require(v.id != 0 && !v.exited, "HimexPublicValidator: validator not found");
        require(msg.sender == v.operator || msg.sender == owner, "HimexPublicValidator: not operator");
        require(bytes(name).length > 0 && bytes(name).length <= 64, "HimexPublicValidator: invalid name");
        require(commissionBps <= MAX_COMMISSION_BPS, "HimexPublicValidator: commission > 50%");

        v.name = name;
        v.blsPubkey = blsPubkey;
        v.commissionBps = commissionBps;
        v.updatedAt = block.timestamp;

        emit ValidatorUpdated(validatorId, name, blsPubkey, commissionBps);
    }

    /// @notice Anyone can top up additional native HMX bond onto an active validator.
    function topUpValidatorStake(uint256 validatorId) external payable whenNotPaused {
        require(msg.value > 0, "HimexPublicValidator: zero stake");
        PublicValidator storage v = validators[validatorId];
        require(v.id != 0 && v.active && !v.exited, "HimexPublicValidator: validator inactive");

        v.stakedWei += msg.value;
        v.updatedAt = block.timestamp;
        totalStakedWei += msg.value;

        emit ValidatorStakeAdded(validatorId, msg.sender, msg.value, v.stakedWei);
    }

    /// @notice Operator initiates validator exit and starts the unbonding countdown.
    function requestExit(uint256 validatorId) external {
        PublicValidator storage v = validators[validatorId];
        require(v.id != 0 && !v.exited, "HimexPublicValidator: validator not found");
        require(v.active, "HimexPublicValidator: exit already requested");
        require(msg.sender == v.operator, "HimexPublicValidator: not operator");

        v.active = false;
        v.exitUnlockAt = block.timestamp + unbondingSeconds;
        v.updatedAt = block.timestamp;

        emit ValidatorExitRequested(validatorId, msg.sender, v.exitUnlockAt);
    }

    /// @notice Operator claims their full native HMX bond once unbonding period completes.
    function claimExit(uint256 validatorId, address payable refundTo) external nonReentrant {
        PublicValidator storage v = validators[validatorId];
        require(v.id != 0 && !v.exited, "HimexPublicValidator: validator not found");
        require(!v.active && v.exitUnlockAt > 0, "HimexPublicValidator: request exit first");
        require(msg.sender == v.operator, "HimexPublicValidator: not operator");
        require(block.timestamp >= v.exitUnlockAt, "HimexPublicValidator: unbonding active");

        uint256 refund = v.stakedWei;
        address payable recipient = refundTo != address(0) ? refundTo : payable(v.operator);

        v.stakedWei = 0;
        v.exited = true;
        v.updatedAt = block.timestamp;
        totalStakedWei -= refund;

        emit ValidatorExitClaimed(validatorId, recipient, refund);

        if (refund > 0) {
            (bool ok, ) = recipient.call{value: refund}("");
            require(ok, "HimexPublicValidator: refund transfer failed");
        }
    }

    function getAllValidators() external view returns (PublicValidator[] memory list) {
        uint256 total = _validatorIds.length;
        uint256 count = 0;
        for (uint256 i = 0; i < total; i++) {
            if (!validators[_validatorIds[i]].exited) {
                count++;
            }
        }
        list = new PublicValidator[](count);
        uint256 idx = 0;
        for (uint256 i = 0; i < total; i++) {
            PublicValidator storage v = validators[_validatorIds[i]];
            if (!v.exited) {
                list[idx++] = v;
            }
        }
    }

    function updateHmxPriceUsd8(uint256 _newPriceUsd8) external onlyOwnerOrOracle {
        require(_newPriceUsd8 > 0, "HimexPublicValidator: zero price");
        uint256 prev = hmxPriceUsd8;
        hmxPriceUsd8 = _newPriceUsd8;
        emit HmxPriceUpdated(prev, _newPriceUsd8);
    }

    function updateRequiredBondUsdt8(uint256 _newBondUsdt8) external onlyOwner {
        require(_newBondUsdt8 > 0, "HimexPublicValidator: zero bond");
        uint256 prev = requiredBondUsdt8;
        requiredBondUsdt8 = _newBondUsdt8;
        emit RequiredBondUpdated(prev, _newBondUsdt8);
    }

    function setPriceOracle(address _newOracle) external onlyOwner {
        require(_newOracle != address(0), "HimexPublicValidator: zero oracle");
        priceOracle = _newOracle;
        emit PriceOracleUpdated(_newOracle);
    }

    function setUnbondingSeconds(uint256 _newUnbondingSeconds) external onlyOwner {
        require(_newUnbondingSeconds <= MAX_UNBONDING_SECONDS, "HimexPublicValidator: unbonding > 30d");
        unbondingSeconds = _newUnbondingSeconds;
        emit UnbondingPeriodUpdated(_newUnbondingSeconds);
    }

    function setPaused(bool _paused) external onlyOwner {
        paused = _paused;
        emit PausedUpdated(_paused);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "HimexPublicValidator: zero owner");
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }
}
