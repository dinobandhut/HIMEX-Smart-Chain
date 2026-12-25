#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { keccak256, AbiCoder } from 'ethers';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../..');
const genesisPath = path.join(rootDir, 'network/execution/genesis.json');
const configPath = path.join(rootDir, 'network/consensus/config.yaml');
const artifactPath = path.join(rootDir, 'src/contracts/himexEmissionVault300Y3PoolArtifact.ts');

const WEI_PER_HMX = 10n ** 18n;
const EXPECTED_TOTAL_HMX = 10_000_000_000n;
const EXPECTED_TOTAL_WEI = EXPECTED_TOTAL_HMX * WEI_PER_HMX;
const EXPECTED_VALIDATOR_CAP_WEI = 4_000_000_000n * WEI_PER_HMX;
const EXPECTED_MINING_WEI = 3_000_000_000n * WEI_PER_HMX;
const EXPECTED_COMMUNITY_WEI = 3_000_000_000n * WEI_PER_HMX;
const MAX_GENESIS_VALIDATOR_EXEC_WEI = 10_000_000n * WEI_PER_HMX;
const EXPECTED_CHAIN_ID = 810161;

const EIP4788_ADDR = '0x000f3df6d732807ef1319fb7b8bb8522d0beac02';
const VAULT_ADDR = (process.env.HIMEX_GENESIS_VAULT_ADDR || '0x0000000000000000000000000000000000008101').toLowerCase();
const OWNER_ADDR = (process.env.HIMEX_OWNER_ADDRESS || '0x3f48248ffe235a5205d1d781fb6c852c71fc1556').toLowerCase();
const GENESIS_VAL_ADDR = (process.env.HIMEX_GENESIS_VALIDATOR_ADDR || '').toLowerCase();

const genesis = JSON.parse(fs.readFileSync(genesisPath, 'utf8'));
const configYaml = fs.readFileSync(configPath, 'utf8');
const artifactSrc = fs.readFileSync(artifactPath, 'utf8');
const bytecodeMatch = artifactSrc.match(/HIMEX_EMISSION_VAULT_300Y_3POOL_DEPLOYED_BYTECODE\s*=\s*"(0x[0-9a-fA-F]+)"/);
if (!bytecodeMatch) {
  throw new Error('Could not load HIMEX_EMISSION_VAULT_300Y_3POOL_DEPLOYED_BYTECODE');
}
const expectedVaultBytecode = bytecodeMatch[1].toLowerCase();

// 1. Verify Chain ID & Cancun Post-Merge Config
if (genesis.config?.chainId !== EXPECTED_CHAIN_ID) {
  throw new Error(`Invalid chainId in genesis.json: expected ${EXPECTED_CHAIN_ID}, got ${genesis.config?.chainId}`);
}
if (genesis.config?.terminalTotalDifficulty !== 0 || genesis.config?.terminalTotalDifficultyPassed !== true) {
  throw new Error('genesis.json must enable terminalTotalDifficulty=0 and terminalTotalDifficultyPassed=true');
}
if (genesis.config?.shanghaiTime !== 0 || genesis.config?.cancunTime !== 0) {
  throw new Error('genesis.json must enable shanghaiTime=0 and cancunTime=0 at genesis');
}

// 2. Verify Consensus Config Alignment
if (!configYaml.includes(`DEPOSIT_CHAIN_ID: ${EXPECTED_CHAIN_ID}`)) {
  throw new Error(`config.yaml missing DEPOSIT_CHAIN_ID: ${EXPECTED_CHAIN_ID}`);
}
if (!configYaml.includes(`DEPOSIT_NETWORK_ID: ${EXPECTED_CHAIN_ID}`)) {
  throw new Error(`config.yaml missing DEPOSIT_NETWORK_ID: ${EXPECTED_CHAIN_ID}`);
}

// 3. Verify Strict Alloc Allowlist (no hidden premine accounts allowed)
let executionAllocWei = 0n;
const allocMap = new Map();
for (const [address, entry] of Object.entries(genesis.alloc || {})) {
  if (!/^0x[0-9a-fA-F]{40}$/.test(address)) {
    throw new Error(`Invalid address in genesis alloc: ${address}`);
  }
  const lower = address.toLowerCase();
  if (lower !== EIP4788_ADDR && lower !== VAULT_ADDR && (!GENESIS_VAL_ADDR || lower !== GENESIS_VAL_ADDR)) {
    throw new Error(`Unauthorized extra genesis alloc address detected: ${address}`);
  }
  const bal = BigInt(entry.balance || '0x0');
  executionAllocWei += bal;
  allocMap.set(lower, entry);
}

// 4. Verify EIP-4788 Beacon Roots Contract
const eip4788 = allocMap.get(EIP4788_ADDR);
if (!eip4788?.code || !eip4788.code.startsWith('0x3373')) {
  throw new Error('Missing EIP-4788 beacon roots system contract bytecode in genesis.json');
}

// 5. Verify Exact 10,000,000,000 HMX Combined Supply
const valCount = BigInt(process.env.GENESIS_VALIDATOR_COUNT || '4');
const valStakeTata = BigInt(process.env.VALIDATOR_STAKE_TATA || '32');
const beaconStakeWei = valCount * valStakeTata * WEI_PER_HMX;
const combinedSupplyWei = executionAllocWei + beaconStakeWei;

if (combinedSupplyWei !== EXPECTED_TOTAL_WEI) {
  throw new Error(
    `Total supply mismatch! Execution (${executionAllocWei}) + Beacon (${beaconStakeWei}) = ${combinedSupplyWei}, expected ${EXPECTED_TOTAL_WEI}`
  );
}

// 6. Verify Zero Owner Wallet Premine & Hard Cap on optional separate Genesis Validator alloc
const ownerEntry = allocMap.get(OWNER_ADDR);
if (ownerEntry && BigInt(ownerEntry.balance || '0x0') > 0n) {
  throw new Error('Owner wallet must have 0 HMX at genesis — coins are locked strictly inside the Validator Pool');
}
const genesisValEntry = GENESIS_VAL_ADDR ? allocMap.get(GENESIS_VAL_ADDR) : null;
const genesisValBalanceWei = genesisValEntry ? BigInt(genesisValEntry.balance || '0x0') : 0n;
if (genesisValBalanceWei > MAX_GENESIS_VALIDATOR_EXEC_WEI) {
  throw new Error(
    `Genesis validator balance (${genesisValBalanceWei / WEI_PER_HMX} HMX) exceeds hard cap (${MAX_GENESIS_VALIDATOR_EXEC_WEI / WEI_PER_HMX} HMX)`
  );
}

// 7. Verify Hardened 3-Pool Vault Bytecode & Storage Slots Byte-for-Byte
const vaultEntry = allocMap.get(VAULT_ADDR);
if (!vaultEntry) {
  throw new Error(`Missing Genesis Vault entry at ${VAULT_ADDR}`);
}
if ((vaultEntry.code || '').toLowerCase() !== expectedVaultBytecode) {
  throw new Error('Genesis Vault bytecode does NOT match compiled HimexEmissionVault300Y_3Pool artifact');
}

const coder = AbiCoder.defaultAbiCoder();
const pad32 = (n) => '0x' + n.toString(16).padStart(64, '0');
const slotAdd = (base, offset) => pad32(BigInt(base) + BigInt(offset));
const readSlot = (slotHex) => BigInt(vaultEntry.storage?.[slotHex] || '0x0');
const readSlotAddr = (slotHex) => '0x' + (vaultEntry.storage?.[slotHex] || '0x0').toLowerCase().replace(/^0x/, '').padStart(64, '0').slice(24);

const storedOwner = readSlotAddr(pad32(0n));
if (storedOwner !== OWNER_ADDR) {
  throw new Error(`Vault slot 0 owner mismatch: got ${storedOwner}, expected ${OWNER_ADDR}`);
}
if (readSlot(pad32(1n)) !== 0n || readSlot(pad32(2n)) !== 0n) {
  throw new Error('Vault pendingOwner (slot 1) and _locked (slot 2) must initialize to 0');
}

const genesisTs = BigInt(genesis.timestamp);
const valBase = keccak256(coder.encode(['uint256', 'uint256'], [0n, 3n]));
const minBase = keccak256(coder.encode(['uint256', 'uint256'], [1n, 3n]));
const comBase = keccak256(coder.encode(['uint256', 'uint256'], [2n, 3n]));

const valFunded = readSlot(slotAdd(valBase, 1));
const minFunded = readSlot(slotAdd(minBase, 1));
const comFunded = readSlot(slotAdd(comBase, 1));

if (valFunded + beaconStakeWei + genesisValBalanceWei !== EXPECTED_VALIDATOR_CAP_WEI) {
  throw new Error(`Validator 4B invariant failed: vault(${valFunded}) + beacon(${beaconStakeWei}) + genesisVal(${genesisValBalanceWei}) != 4B`);
}
if (minFunded !== EXPECTED_MINING_WEI) {
  throw new Error(`Mining pool mismatch: expected 3B wei, got ${minFunded}`);
}
if (comFunded !== EXPECTED_COMMUNITY_WEI) {
  throw new Error(`Community pool mismatch: expected 3B wei, got ${comFunded}`);
}

const vaultBalanceWei = BigInt(vaultEntry.balance || '0x0');
if (valFunded + minFunded + comFunded !== vaultBalanceWei) {
  throw new Error(`Vault balance mismatch: pools sum != vault balance (${vaultBalanceWei})`);
}

for (const [label, base] of [
  ['Validator', valBase],
  ['Mining', minBase],
  ['CommunityInfra', comBase],
]) {
  if (readSlot(slotAdd(base, 0)) !== 0n) throw new Error(`${label} target must initialize to 0`);
  if (readSlot(slotAdd(base, 2)) !== 0n) throw new Error(`${label} releasedWei must initialize to 0`);
  if (readSlot(slotAdd(base, 3)) !== genesisTs) throw new Error(`${label} startTime must equal genesis.timestamp`);
  if (readSlot(slotAdd(base, 4)) !== 0n) throw new Error(`${label} pendingTarget must initialize to 0`);
  if (readSlot(slotAdd(base, 5)) !== 0n) throw new Error(`${label} pendingTargetEta must initialize to 0`);
}

console.log(
  JSON.stringify(
    {
      status: 'OK',
      blockchain: 'HIMEX Smart Chain',
      symbol: 'HMX',
      chainId: EXPECTED_CHAIN_ID,
      genesisVersion: '3-pool-10b-hardened',
      genesisVaultAddress: VAULT_ADDR,
      genesisVaultCodeHash: keccak256(vaultEntry.code),
      genesisVaultLockedHMX: (vaultBalanceWei / WEI_PER_HMX).toString(),
      genesisVaultEmbedded: true,
      validatorVaultHMX: (valFunded / WEI_PER_HMX).toString(),
      miningPoolHMX: (minFunded / WEI_PER_HMX).toString(),
      communityPoolHMX: (comFunded / WEI_PER_HMX).toString(),
      ownerGenesisBalanceHMX: '0',
      genesisValidatorAddress: GENESIS_VAL_ADDR || null,
      genesisValidatorAllocHMX: (genesisValBalanceWei / WEI_PER_HMX).toString(),
      executionAllocHMX: (executionAllocWei / WEI_PER_HMX).toString(),
      beaconGenesisValidators: valCount.toString(),
      beaconStakeHMX: (beaconStakeWei / WEI_PER_HMX).toString(),
      validatorTotalAllocationHMX: ((valFunded + beaconStakeWei + genesisValBalanceWei) / WEI_PER_HMX).toString(),
      totalSupplyHMX: (combinedSupplyWei / WEI_PER_HMX).toString(),
      totalSupplyWei: combinedSupplyWei.toString(),
      securityChecks: {
        strictAllocAllowlist: 'PASS',
        exactBytecodeMatch: 'PASS',
        storageLayoutVerified: 'PASS',
        zeroOwnerWalletPremine: 'PASS',
        zeroInitialReleased: 'PASS',
        cancunEip4788Ready: 'PASS',
      },
    },
    null,
    2
  )
);
