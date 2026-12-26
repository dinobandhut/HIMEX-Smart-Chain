#!/usr/bin/env bash
set -euo pipefail

# =============================================================================
# HIMEX Smart Chain — Deterministic 3-Pool 10B Execution & Consensus Genesis Builder
# Exact Fixed Supply: 10,000,000,000 HMX (zero minting outside cap, zero 2B dump reserve)
#   - Pool 0: Validator              = 4,000,000,000 HMX
#             (3,999,999,872 HMX Vault locked + 128 HMX Beacon stake; 0 HMX owner premine)
#   - Pool 1: Mining                 = 3,000,000,000 HMX (Vault locked, 300Y decay)
#   - Pool 2: Community RPC/Explorer = 3,000,000,000 HMX (Vault locked, 300Y decay)
# =============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/../.." && pwd)"

if [[ -f "${ROOT_DIR}/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "${ROOT_DIR}/.env"
  set +a
fi

GENESIS_GEN_IMAGE="${GENESIS_GEN_IMAGE:-ethpandaops/ethereum-genesis-generator:master}"
EXEC_DIR="${ROOT_DIR}/network/execution"
CONSENSUS_DIR="${ROOT_DIR}/network/consensus"
DATA_DIR="${ROOT_DIR}/data"
JWT_FILE="${DATA_DIR}/jwt/jwtsecret"

export GENESIS_VALIDATOR_COUNT="${GENESIS_VALIDATOR_COUNT:-4}"
export VALIDATOR_STAKE_TATA="${VALIDATOR_STAKE_TATA:-32}"
# 0 = all 3,999,999,872 HMX locked directly in the Validator Pool (0 HMX to owner wallet)
export GENESIS_VALIDATOR_ALLOC_HMX="${GENESIS_VALIDATOR_ALLOC_HMX:-0}"
export GENESIS_TIMESTAMP="${GENESIS_TIMESTAMP:-$(date +%s)}"

export HIMEX_OWNER_ADDRESS="${HIMEX_OWNER_ADDRESS:-0x3f48248ffe235a5205d1d781fb6c852c71fc1556}"
export HIMEX_GENESIS_VALIDATOR_ADDR="${HIMEX_GENESIS_VALIDATOR_ADDR:-}"
export HIMEX_GENESIS_VAULT_ADDR="${HIMEX_GENESIS_VAULT_ADDR:-0x0000000000000000000000000000000000008101}"

if [[ ! "${HIMEX_OWNER_ADDRESS}" =~ ^0x[0-9a-fA-F]{40}$ ]]; then
  echo "ERROR: Invalid HIMEX_OWNER_ADDRESS: ${HIMEX_OWNER_ADDRESS}" >&2
  exit 1
fi
if [[ -n "${HIMEX_GENESIS_VALIDATOR_ADDR}" && ! "${HIMEX_GENESIS_VALIDATOR_ADDR}" =~ ^0x[0-9a-fA-F]{40}$ ]]; then
  echo "ERROR: Invalid HIMEX_GENESIS_VALIDATOR_ADDR: ${HIMEX_GENESIS_VALIDATOR_ADDR}" >&2
  exit 1
fi
if [[ ! "${HIMEX_GENESIS_VAULT_ADDR}" =~ ^0x[0-9a-fA-F]{40}$ ]]; then
  echo "ERROR: Invalid HIMEX_GENESIS_VAULT_ADDR: ${HIMEX_GENESIS_VAULT_ADDR}" >&2
  exit 1
fi

mkdir -p "${DATA_DIR}/jwt" "${DATA_DIR}/geth" "${DATA_DIR}/lighthouse-bn" "${DATA_DIR}/lighthouse-vc"
chmod 700 "${DATA_DIR}/jwt"

if [[ ! -f "${JWT_FILE}" ]]; then
  umask 077
  openssl rand -hex 32 | tr -d '\n' > "${JWT_FILE}"
  echo "Generated 256-bit Engine API JWT secret at ${JWT_FILE}"
fi
chmod 600 "${JWT_FILE}"

MNEMONIC_YAML="${DATA_DIR}/validator_keys/.genesis_mnemonic.yaml"
if [[ -f "${CONSENSUS_DIR}/genesis.ssz" && ! -f "${MNEMONIC_YAML}" && "${FORCE_REGENERATE:-0}" != "1" ]]; then
  echo "Genesis already exists (${CONSENSUS_DIR}/genesis.ssz). Preserving existing genesis.json & config.yaml."
  echo "Validating mathematical supply & security invariants..."
  node "${SCRIPT_DIR}/verify-genesis-supply.mjs"
  exit 0
fi

echo "Building ${EXEC_DIR}/genesis.json with hardened 3-Pool 10B Genesis Vault (0 HMX owner premine)..."
node --input-type=module -e '
import fs from "node:fs";
import path from "node:path";
import { keccak256, AbiCoder } from "ethers";

const genesisPath = process.argv[1];
const rootDir = process.argv[2];
const genesis = JSON.parse(fs.readFileSync(genesisPath, "utf8"));

const WEI = 10n ** 18n;
const TOTAL_SUPPLY = 10_000_000_000n * WEI;
const VALIDATOR_CAP = 4_000_000_000n * WEI;
const MINING_POOL = 3_000_000_000n * WEI;
const COMMUNITY_POOL = 3_000_000_000n * WEI;

const valCount = BigInt(process.env.GENESIS_VALIDATOR_COUNT || "4");
const valStake = BigInt(process.env.VALIDATOR_STAKE_TATA || "32");
const beaconStake = valCount * valStake * WEI;

const genesisValAllocHmx = BigInt(process.env.GENESIS_VALIDATOR_ALLOC_HMX ?? "0");
if (genesisValAllocHmx < 0n || genesisValAllocHmx > 10_000_000n) {
  throw new Error("GENESIS_VALIDATOR_ALLOC_HMX must be between 0 and 10,000,000 HMX for safety");
}
const genesisValAllocWei = genesisValAllocHmx * WEI;

const validatorVaultLocked = VALIDATOR_CAP - beaconStake - genesisValAllocWei;
if (validatorVaultLocked <= 0n) {
  throw new Error("Beacon stake + Genesis validator allocation exceeds 4B Validator pool cap");
}
const vaultTotal = validatorVaultLocked + MINING_POOL + COMMUNITY_POOL;
if (vaultTotal + beaconStake + genesisValAllocWei !== TOTAL_SUPPLY) {
  throw new Error("Exact 10B supply invariant failed");
}

const ts = BigInt(process.env.GENESIS_TIMESTAMP || Math.floor(Date.now() / 1000));
genesis.timestamp = "0x" + ts.toString(16);

const vaultAddr = (process.env.HIMEX_GENESIS_VAULT_ADDR || "0x0000000000000000000000000000000000008101").toLowerCase();
const ownerAddr = (process.env.HIMEX_OWNER_ADDRESS || "0x3f48248ffe235a5205d1d781fb6c852c71fc1556").toLowerCase();
const genesisValAddr = (process.env.HIMEX_GENESIS_VALIDATOR_ADDR || "").toLowerCase();
if (genesisValAllocWei > 0n) {
  if (!genesisValAddr) {
    throw new Error("HIMEX_GENESIS_VALIDATOR_ADDR must be explicitly set when GENESIS_VALIDATOR_ALLOC_HMX > 0");
  }
  if (genesisValAddr === ownerAddr) {
    throw new Error("HIMEX_GENESIS_VALIDATOR_ADDR cannot be the owner wallet (owner genesis premine must remain 0 HMX)");
  }
}

// Always load the verified hardened 3-Pool deployed bytecode from artifact (never reuse stale bytecode)
const artifactPath = path.join(rootDir, "src/contracts/himexEmissionVault300Y3PoolArtifact.ts");
const artifactSrc = fs.readFileSync(artifactPath, "utf8");
const match = artifactSrc.match(/HIMEX_EMISSION_VAULT_300Y_3POOL_DEPLOYED_BYTECODE\s*=\s*"(0x[0-9a-fA-F]+)"/);
if (!match) {
  throw new Error("Could not find HIMEX_EMISSION_VAULT_300Y_3POOL_DEPLOYED_BYTECODE");
}
const vaultBytecode = match[1];

const coder = AbiCoder.defaultAbiCoder();
const pad32Hex = (n) => "0x" + n.toString(16).padStart(64, "0");
const addr32Hex = (a) => "0x" + a.toLowerCase().replace(/^0x/, "").padStart(64, "0");
const slotAdd = (baseHex, offset) => pad32Hex(BigInt(baseHex) + BigInt(offset));

// Verified solc 0.8.38 storageLayout for HimexEmissionVault300Y_3Pool:
// slot 0 = owner, slot 1 = pendingOwner, slot 2 = _locked, slot 3 = _pools mapping
// PoolState offsets: +0 target, +1 fundedWei, +2 releasedWei, +3 startTime, +4 pendingTarget, +5 pendingTargetEta
const valBase = keccak256(coder.encode(["uint256", "uint256"], [0n, 3n]));
const minBase = keccak256(coder.encode(["uint256", "uint256"], [1n, 3n]));
const comBase = keccak256(coder.encode(["uint256", "uint256"], [2n, 3n]));

const storage = {
  [pad32Hex(0n)]: addr32Hex(ownerAddr),
  [slotAdd(valBase, 1)]: pad32Hex(validatorVaultLocked),
  [slotAdd(valBase, 3)]: pad32Hex(ts),
  [slotAdd(minBase, 1)]: pad32Hex(MINING_POOL),
  [slotAdd(minBase, 3)]: pad32Hex(ts),
  [slotAdd(comBase, 1)]: pad32Hex(COMMUNITY_POOL),
  [slotAdd(comBase, 3)]: pad32Hex(ts),
};

const eip4788Addr = "0x000F3df6D732807Ef1319fB7B8bB8522d0Beac02";
const eip4788 = genesis.alloc[eip4788Addr];
if (!eip4788?.code || !eip4788.code.startsWith("0x3373")) {
  throw new Error("Missing EIP-4788 beacon roots contract in genesis.json");
}

genesis.alloc = {
  [eip4788Addr]: eip4788,
  [vaultAddr]: {
    balance: "0x" + vaultTotal.toString(16),
    code: vaultBytecode,
    storage,
  },
};
if (genesisValAllocWei > 0n) {
  genesis.alloc[genesisValAddr] = {
    balance: "0x" + genesisValAllocWei.toString(16),
  };
}

fs.writeFileSync(genesisPath, JSON.stringify(genesis, null, 2) + "\n");
console.log(
  "Upgraded genesis.json timestamp=" + genesis.timestamp +
  " vault=" + vaultAddr + " (3B Community + 3B Mining + " + (validatorVaultLocked / WEI).toString() + " HMX Validator)" +
  " genesisValidator=" + (genesisValAddr || "vault-only") + " (" + (genesisValAllocWei / WEI).toString() + " HMX)" +
  " ownerPremine=0 HMX" +
  " beaconStake=" + (beaconStake / WEI).toString() + " HMX"
);
' "${EXEC_DIR}/genesis.json" "${ROOT_DIR}"

sed -i.bak -E "s/^MIN_GENESIS_TIME:.*/MIN_GENESIS_TIME: ${GENESIS_TIMESTAMP}/" "${CONSENSUS_DIR}/config.yaml"
sed -i.bak -E "s/^MIN_GENESIS_ACTIVE_VALIDATOR_COUNT:.*/MIN_GENESIS_ACTIVE_VALIDATOR_COUNT: ${GENESIS_VALIDATOR_COUNT}/" "${CONSENSUS_DIR}/config.yaml"
rm -f "${CONSENSUS_DIR}/config.yaml.bak"

echo "Validating mathematical supply, bytecode & storage security invariants..."
node "${SCRIPT_DIR}/verify-genesis-supply.mjs"

if [[ -f "${MNEMONIC_YAML}" ]] && command -v docker >/dev/null 2>&1; then
  echo "Generating Lighthouse genesis.ssz (0x01 auto-withdrawal credentials) using ${GENESIS_GEN_IMAGE}..."
  WD_LINE="$(grep -E '^\s*wd_address:' "${MNEMONIC_YAML}" | head -n 1 || true)"
  if [[ -n "${WD_LINE}" ]]; then
    echo "Genesis mnemonic withdrawal config: ${WD_LINE} (prefix 0x01)"
  fi
  docker run --rm \
    -u "$(id -u):$(id -g)" \
    -v "${EXEC_DIR}:/exec:ro" \
    -v "${CONSENSUS_DIR}:/consensus" \
    -v "${MNEMONIC_YAML}:/tmp/mnemonics.yaml:ro" \
    --entrypoint /bin/sh \
    "${GENESIS_GEN_IMAGE}" \
    -c '
      if command -v eth-genesis-state-generator >/dev/null 2>&1; then
        exec eth-genesis-state-generator beaconchain \
          --config /consensus/config.yaml \
          --eth1-config /exec/genesis.json \
          --mnemonics /tmp/mnemonics.yaml \
          --state-output /consensus/genesis.ssz
      elif command -v eth-beacon-genesis >/dev/null 2>&1; then
        exec eth-beacon-genesis beaconchain \
          --config /consensus/config.yaml \
          --eth1-config /exec/genesis.json \
          --mnemonics /tmp/mnemonics.yaml \
          --state-output /consensus/genesis.ssz
      elif command -v eth2-testnet-genesis >/dev/null 2>&1; then
        WD_ADDR=$(grep -E "wd_address:" /tmp/mnemonics.yaml | head -n 1 | sed -E "s/.*wd_address:[[:space:]]*\"?([^\"[:space:]]+)\"?.*/\1/")
        if [ -n "${WD_ADDR}" ]; then
          exec eth2-testnet-genesis deneb \
            --config /consensus/config.yaml \
            --eth1-config /exec/genesis.json \
            --preset-phase0 mainnet \
            --preset-altair mainnet \
            --preset-bellatrix mainnet \
            --preset-capella mainnet \
            --preset-deneb mainnet \
            --mnemonics /tmp/mnemonics.yaml \
            --eth1-withdrawal-address "${WD_ADDR}" \
            --tranches-dir /tmp/tranches \
            --state-output /consensus/genesis.ssz
        else
          exec eth2-testnet-genesis deneb \
            --config /consensus/config.yaml \
            --eth1-config /exec/genesis.json \
            --preset-phase0 mainnet \
            --preset-altair mainnet \
            --preset-bellatrix mainnet \
            --preset-capella mainnet \
            --preset-deneb mainnet \
            --mnemonics /tmp/mnemonics.yaml \
            --tranches-dir /tmp/tranches \
            --state-output /consensus/genesis.ssz
        fi
      else
        echo "ERROR: No consensus genesis generator binary found in container" >&2
        exit 1
      fi
    '

  rm -f "${MNEMONIC_YAML}"
  echo "Generated ${CONSENSUS_DIR}/genesis.ssz with 0x01 execution withdrawals and wiped ephemeral mnemonic yaml."
else
  echo "NOTICE: ${MNEMONIC_YAML} not found (or Docker unavailable)."
  echo "Run ./network/scripts/generate-validator-keys.sh first, then re-run generate-genesis.sh."
fi
