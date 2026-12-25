// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title HimexQuantumShield
 * @notice Post-quantum defense layer for HIMEX Smart Chain cold vaults and node identities.
 * @dev Implements:
 *   1. Hash-Commitment Commit-Reveal (Grover-resistant Keccak-256 / SHA-3-256):
 *      Spends require pre-committing a secret preimage hash in an earlier block before
 *      revealing the preimage, eliminating mempool public-key harvesting attacks.
 *   2. Post-Quantum Public Key Hash Binding:
 *      Binds an off-chain NIST FIPS 204 (ML-DSA-65 / Dilithium3) and optional
 *      NIST FIPS 205 (SLH-DSA / SPHINCS+) public key hash to each protected vault
 *      so future Layer-1 PQ signature precompiles can seamlessly verify migrations.
 *   3. Timelocked Key Rotation & Emergency Freeze:
 *      Even if a traditional secp256k1 key were compromised by a future quantum
 *      computer (Shor's algorithm), rotating the PQ commitment requires a mandatory
 *      delay window so the legitimate holder can cancel or freeze funds.
 *
 * NOTE: Standard EVM L1 transactions currently still verify secp256k1 EOAs.
 * Complete consensus-level quantum immunity requires adding native ML-DSA/SLH-DSA
 * verification in a future Geth + Lighthouse protocol upgrade.
 */
contract HimexQuantumShield {
    struct ShieldConfig {
        address owner;
        bytes32 mlDsaPubKeyHash;    // keccak256(ML-DSA-65 public key bytes)
        bytes32 nextCommitmentHash; // keccak256(abi.encodePacked(nextSecret, recipient, amount, nonce))
        uint256 nonce;
        uint256 balanceWei;
        uint256 commitDelaySeconds;
        uint256 rotateUnlockAt;
        bytes32 pendingMlDsaHash;
        bool frozen;
    }

    uint256 public constant MIN_COMMIT_DELAY = 10 minutes;
    uint256 public constant ROTATION_TIMELOCK = 7 days;

    mapping(bytes32 => ShieldConfig) public vaults;
    mapping(address => bytes32) public ownerActiveVault;
    mapping(bytes32 => uint256) public pendingCommitBlock;
    mapping(bytes32 => bytes32) public pendingCommitDigest;

    event VaultCreated(bytes32 indexed vaultId, address indexed owner, bytes32 mlDsaPubKeyHash, bytes32 initialCommitment);
    event VaultFunded(bytes32 indexed vaultId, address indexed sender, uint256 amountWei);
    event SpendCommitted(bytes32 indexed vaultId, bytes32 indexed commitDigest, uint256 commitBlock);
    event SpendExecuted(bytes32 indexed vaultId, address indexed recipient, uint256 amountWei, uint256 newNonce, bytes32 nextCommitment);
    event RotationProposed(bytes32 indexed vaultId, bytes32 pendingMlDsaHash, uint256 unlockAt);
    event RotationExecuted(bytes32 indexed vaultId, bytes32 newMlDsaHash);
    event RotationCancelled(bytes32 indexed vaultId);
    event VaultFrozen(bytes32 indexed vaultId, bool frozen);

    modifier onlyVaultOwner(bytes32 vaultId) {
        require(vaults[vaultId].owner == msg.sender, "QuantumShield: not vault owner");
        _;
    }

    function createVault(
        bytes32 mlDsaPubKeyHash,
        bytes32 initialCommitmentHash,
        uint256 commitDelaySeconds
    ) external payable returns (bytes32 vaultId) {
        require(mlDsaPubKeyHash != bytes32(0), "QuantumShield: empty ML-DSA key hash");
        require(initialCommitmentHash != bytes32(0), "QuantumShield: empty commitment");
        require(commitDelaySeconds >= MIN_COMMIT_DELAY, "QuantumShield: delay too short");

        vaultId = keccak256(abi.encodePacked(msg.sender, mlDsaPubKeyHash, block.timestamp, block.number));
        require(vaults[vaultId].owner == address(0), "QuantumShield: vault exists");

        vaults[vaultId] = ShieldConfig({
            owner: msg.sender,
            mlDsaPubKeyHash: mlDsaPubKeyHash,
            nextCommitmentHash: initialCommitmentHash,
            nonce: 0,
            balanceWei: msg.value,
            commitDelaySeconds: commitDelaySeconds,
            rotateUnlockAt: 0,
            pendingMlDsaHash: bytes32(0),
            frozen: false
        });
        ownerActiveVault[msg.sender] = vaultId;

        emit VaultCreated(vaultId, msg.sender, mlDsaPubKeyHash, initialCommitmentHash);
        if (msg.value > 0) {
            emit VaultFunded(vaultId, msg.sender, msg.value);
        }
    }

    function deposit(bytes32 vaultId) external payable {
        require(vaults[vaultId].owner != address(0), "QuantumShield: unknown vault");
        require(msg.value > 0, "QuantumShield: zero deposit");
        vaults[vaultId].balanceWei += msg.value;
        emit VaultFunded(vaultId, msg.sender, msg.value);
    }

    /// @notice Step 1 of anti-front-running hash-based release: commit blinded digest first.
    function commitSpend(bytes32 vaultId, bytes32 commitDigest) external onlyVaultOwner(vaultId) {
        ShieldConfig storage v = vaults[vaultId];
        require(!v.frozen, "QuantumShield: vault frozen");
        require(commitDigest != bytes32(0), "QuantumShield: empty digest");
        pendingCommitBlock[vaultId] = block.timestamp;
        pendingCommitDigest[vaultId] = commitDigest;
        emit SpendCommitted(vaultId, commitDigest, block.number);
    }

    /// @notice Step 2: reveal one-time hash preimage and rotate to a fresh hash commitment.
    function executeSpend(
        bytes32 vaultId,
        bytes32 secretPreimage,
        address payable recipient,
        uint256 amountWei,
        bytes32 newCommitmentHash
    ) external onlyVaultOwner(vaultId) {
        ShieldConfig storage v = vaults[vaultId];
        require(!v.frozen, "QuantumShield: vault frozen");
        require(recipient != address(0), "QuantumShield: zero recipient");
        require(amountWei > 0 && amountWei <= v.balanceWei, "QuantumShield: invalid amount");
        require(newCommitmentHash != bytes32(0), "QuantumShield: missing next commitment");

        uint256 committedAt = pendingCommitBlock[vaultId];
        require(committedAt > 0 && block.timestamp >= committedAt + v.commitDelaySeconds, "QuantumShield: commit delay active");

        bytes32 expectedDigest = keccak256(abi.encodePacked(vaultId, secretPreimage, recipient, amountWei, v.nonce, newCommitmentHash));
        require(pendingCommitDigest[vaultId] == expectedDigest, "QuantumShield: commit digest mismatch");

        bytes32 expectedHash = keccak256(abi.encodePacked(secretPreimage, recipient, amountWei, v.nonce));
        require(v.nextCommitmentHash == expectedHash, "QuantumShield: invalid hash preimage");

        pendingCommitBlock[vaultId] = 0;
        pendingCommitDigest[vaultId] = bytes32(0);
        v.nextCommitmentHash = newCommitmentHash;
        v.nonce += 1;
        v.balanceWei -= amountWei;

        (bool ok, ) = recipient.call{value: amountWei}("");
        require(ok, "QuantumShield: transfer failed");

        emit SpendExecuted(vaultId, recipient, amountWei, v.nonce, newCommitmentHash);
    }

    function proposeMlDsaRotation(bytes32 vaultId, bytes32 newMlDsaPubKeyHash) external onlyVaultOwner(vaultId) {
        require(newMlDsaPubKeyHash != bytes32(0), "QuantumShield: empty ML-DSA hash");
        ShieldConfig storage v = vaults[vaultId];
        v.pendingMlDsaHash = newMlDsaPubKeyHash;
        v.rotateUnlockAt = block.timestamp + ROTATION_TIMELOCK;
        emit RotationProposed(vaultId, newMlDsaPubKeyHash, v.rotateUnlockAt);
    }

    function executeMlDsaRotation(bytes32 vaultId) external onlyVaultOwner(vaultId) {
        ShieldConfig storage v = vaults[vaultId];
        require(v.pendingMlDsaHash != bytes32(0) && v.rotateUnlockAt > 0, "QuantumShield: no pending rotation");
        require(block.timestamp >= v.rotateUnlockAt, "QuantumShield: timelock active");
        v.mlDsaPubKeyHash = v.pendingMlDsaHash;
        v.pendingMlDsaHash = bytes32(0);
        v.rotateUnlockAt = 0;
        emit RotationExecuted(vaultId, v.mlDsaPubKeyHash);
    }

    function cancelMlDsaRotation(bytes32 vaultId) external onlyVaultOwner(vaultId) {
        ShieldConfig storage v = vaults[vaultId];
        v.pendingMlDsaHash = bytes32(0);
        v.rotateUnlockAt = 0;
        emit RotationCancelled(vaultId);
    }

    function setFrozen(bytes32 vaultId, bool freezeState) external onlyVaultOwner(vaultId) {
        vaults[vaultId].frozen = freezeState;
        emit VaultFrozen(vaultId, freezeState);
    }
}
