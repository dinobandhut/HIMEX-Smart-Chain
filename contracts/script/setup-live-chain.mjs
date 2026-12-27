#!/usr/bin/env node
/**
 * HIMEX Smart Chain (Chain ID 810161) — Live 3-Pool 10B Setup & Audit Script
 *
 * Actions (run from repo root):
 *   # 1. Read-only live health check (no private key needed):
 *   node contracts/script/setup-live-chain.mjs
 *
 *   # 2. Bind Pool 0 (Validator -> Delegation) & Pool 1 (Mining -> PoWMiner) and release vested HMX:
 *   ACTION=bind-and-release node contracts/script/setup-live-chain.mjs
 *
 *   # 3. Deploy standalone HimexGovernanceTimelock.sol:
 *   ACTION=deploy-governance node contracts/script/setup-live-chain.mjs
 *
 *   # 4. Permissionlessly release currently vested HMX from bound pools:
 *   ACTION=release-all node contracts/script/setup-live-chain.mjs
 *
 * Security:
 *   - Never stores or logs private keys.
 *   - Prompts interactively (or reads DEPLOYER_PRIVATE_KEY from env for the single invocation).
 *   - Refuses to bind Pool 0 to HimexValidatorManager (which has no receive()/fallback()).
 *   - Verifies bytecode existence and exact chain ID 810161 before sending transactions.
 */

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { ethers } from 'ethers';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../..');

const EXPECTED_CHAIN_ID = 810161n;
const RPC_URL = (process.env.RPC_URL || 'https://rpchimex.duckdns.org/rpc').trim();
const ACTION = (process.env.ACTION || 'status').trim().toLowerCase();

const LIVE_ADDRESSES = {
  owner: (process.env.OWNER_ADDRESS || '0x3f48248ffe235a5205d1d781fb6c852c71fc1556').trim(),
  vault300y: (process.env.VAULT_ADDRESS || '0x0000000000000000000000000000000000008101').trim(),
  depositContract: '0x9b70c419c325Bb9291046bbC0A077B31dE9924c8',
  miner: (process.env.MINING_TARGET || '0x27Dd813390dAB67723298F267105c8e78eABe7ed').trim(),
  delegation: (process.env.VALIDATOR_TARGET || '0xD12d504A354B19EF4ED51F1af7B3D4cba9B13438').trim(),
  quantumShield: '0x8861844904062e3c25db9a0bdaedd91c039bf7c8',
  validatorManager: '0x4db6c8d78328af3a391131b54428d36d7138de7b',
  whmx: '0x3f6208bf4649cd73fec075c6e8d2de0085f93a5e',
  publicValidatorRegistry: '0xB4b1191FBbD4184D86053a171848CA401e892C60',
};

const COMMUNITY_TARGET = (process.env.COMMUNITY_TARGET || '').trim();
const GOVERNANCE_ADDRESS = (process.env.GOVERNANCE_ADDRESS || '').trim();

const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';

const VAULT_ABI = [
  'function owner() view returns (address)',
  'function pendingOwner() view returns (address)',
  'function getPoolStatus(uint8 pool) view returns (tuple(address target, uint256 fundedWei, uint256 releasedWei, uint256 vestedWei, uint256 releasableWei, uint256 remainingLockedWei, uint256 remainingCapWei, uint256 startTime, uint256 unlockEndTime, uint256 era, uint256 currentEraBlockRewardWei, uint256 nextHalvingTime))',
  'function bindInitialTarget(uint8 pool, address payable target) external',
  'function release(uint8 pool) external returns (uint256 amount)',
  'function releaseAll() external returns (uint256 validatorReleased, uint256 miningReleased, uint256 communityReleased)',
];

const MINER_ABI = [
  'function owner() view returns (address)',
  'function paused() view returns (bool)',
  'function initialReward() view returns (uint256)',
  'function halvingInterval() view returns (uint256)',
  'function epochCount() view returns (uint256)',
];

const DELEGATION_ABI = [
  'function owner() view returns (address)',
  'function rewardReserveWei() view returns (uint256)',
];

const PUBLIC_REG_ABI = [
  'function owner() view returns (address)',
  'function paused() view returns (bool)',
  'function requiredBondUsdt8() view returns (uint256)',
  'function hmxPriceUsd8() view returns (uint256)',
  'function requiredStakeWei() view returns (uint256)',
  'function unbondingSeconds() view returns (uint256)',
  'function totalStakedWei() view returns (uint256)',
];

const POOL_NAMES = [
  'Pool 0 (Validator 4B)',
  'Pool 1 (Mining 3B)',
  'Pool 2 (Community 3B)',
];

function fmtHmx(wei, decimals = 4) {
  return Number(ethers.formatEther(wei)).toLocaleString('en-US', {
    minimumFractionDigits: Math.min(decimals, 2),
    maximumFractionDigits: decimals,
  });
}

async function promptPrivateKey(provider) {
  let pk = (process.env.DEPLOYER_PRIVATE_KEY || '').trim();
  if (!pk) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    try {
      pk = (await rl.question('Enter owner/deployer private key (never saved): ')).trim();
    } finally {
      rl.close();
    }
  }
  if (!pk) throw new Error('Private key is required for this action.');
  if (!pk.startsWith('0x')) pk = `0x${pk}`;
  if (!/^0x[0-9a-fA-F]{64}$/.test(pk)) {
    throw new Error('Invalid private key format (expected 64 hex chars).');
  }
  return new ethers.Wallet(pk, provider);
}

async function getGasOverrides(provider) {
  const fee = await provider.getFeeData();
  if (fee.maxFeePerGas && fee.maxPriorityFeePerGas) {
    return {
      maxFeePerGas: fee.maxFeePerGas,
      maxPriorityFeePerGas: fee.maxPriorityFeePerGas,
    };
  }
  return { gasPrice: fee.gasPrice ?? 1_000_000_000n };
}

async function printStatus(provider) {
  const [block, fee] = await Promise.all([
    provider.getBlock('latest'),
    provider.getFeeData(),
  ]);

  console.log('\n=== HIMEX Smart Chain Live Audit ===');
  console.log('RPC URL       :', RPC_URL);
  console.log('Latest Block  :', block ? `#${block.number} (${new Date(block.timestamp * 1000).toISOString()})` : 'N/A');
  console.log('Base Fee Wei  :', block?.baseFeePerGas?.toString() ?? 'N/A');
  console.log('Gas Price Wei :', fee.gasPrice?.toString() ?? 'N/A');

  console.log('\n--- Contracts & Balances ---');
  for (const [label, addr] of Object.entries(LIVE_ADDRESSES)) {
    const [bal, code] = await Promise.all([
      provider.getBalance(addr),
      provider.getCode(addr),
    ]);
    const bytes = code === '0x' ? 0 : (code.length - 2) / 2;
    const status = label === 'owner' ? 'EOA' : bytes > 0 ? `LIVE (${bytes} bytes)` : 'MISSING!';
    console.log(`${label.padEnd(24)} ${addr} | ${status.padEnd(18)} | ${fmtHmx(bal, 4)} HMX`);
  }

  if (GOVERNANCE_ADDRESS && ethers.isAddress(GOVERNANCE_ADDRESS)) {
    const [bal, code] = await Promise.all([
      provider.getBalance(GOVERNANCE_ADDRESS),
      provider.getCode(GOVERNANCE_ADDRESS),
    ]);
    const bytes = code === '0x' ? 0 : (code.length - 2) / 2;
    console.log(`${'governanceTimelock'.padEnd(24)} ${GOVERNANCE_ADDRESS} | ${(bytes > 0 ? `LIVE (${bytes} bytes)` : 'MISSING!').padEnd(18)} | ${fmtHmx(bal, 4)} HMX`);
  }

  const vault = new ethers.Contract(LIVE_ADDRESSES.vault300y, VAULT_ABI, provider);
  const [vaultOwner, pendingOwner] = await Promise.all([
    vault.owner(),
    vault.pendingOwner(),
  ]);
  console.log('\n--- Genesis 300Y 3-Pool Vault (0x0000...8101) ---');
  console.log('Owner         :', vaultOwner);
  if (pendingOwner !== ZERO_ADDRESS) console.log('Pending Owner :', pendingOwner);

  const poolStatuses = [];
  for (let i = 0; i < 3; i += 1) {
    const s = await vault.getPoolStatus(i);
    poolStatuses.push(s);
    console.log(`\n${POOL_NAMES[i]}`);
    console.log('  Target      :', s.target === ZERO_ADDRESS ? 'UNBOUND (needs bindInitialTarget)' : s.target);
    console.log('  Funded      :', `${fmtHmx(s.fundedWei, 2)} HMX`);
    console.log('  Released    :', `${fmtHmx(s.releasedWei, 2)} HMX`);
    console.log('  Releasable  :', `${fmtHmx(s.releasableWei, 2)} HMX`);
    console.log('  Era / Rate  :', `Era #${s.era} | ${fmtHmx(s.currentEraBlockRewardWei, 6)} HMX / 12s block`);
  }

  const miner = new ethers.Contract(LIVE_ADDRESSES.miner, MINER_ABI, provider);
  const [mOwner, mPaused, mInitial, mHalving, mEpochs] = await Promise.all([
    miner.owner(),
    miner.paused(),
    miner.initialReward(),
    miner.halvingInterval(),
    miner.epochCount(),
  ]);
  console.log('\n--- HimexPoWMiner ---');
  console.log(`  Owner: ${mOwner} | Paused: ${mPaused} | Initial: ${fmtHmx(mInitial, 6)} HMX | Halving: ${mHalving} blocks | Epochs: ${mEpochs}`);

  const del = new ethers.Contract(LIVE_ADDRESSES.delegation, DELEGATION_ABI, provider);
  const [dOwner, dReserve] = await Promise.all([
    del.owner(),
    del.rewardReserveWei(),
  ]);
  console.log('\n--- HimexValidatorDelegation ---');
  console.log(`  Owner: ${dOwner} | Reward Reserve: ${fmtHmx(dReserve, 4)} HMX`);

  const reg = new ethers.Contract(LIVE_ADDRESSES.publicValidatorRegistry, PUBLIC_REG_ABI, provider);
  const [rOwner, rPaused, rBondUsd8, rPriceUsd8, rStakeWei, rUnbondSec, rTotalStaked] = await Promise.all([
    reg.owner(),
    reg.paused(),
    reg.requiredBondUsdt8(),
    reg.hmxPriceUsd8(),
    reg.requiredStakeWei(),
    reg.unbondingSeconds(),
    reg.totalStakedWei(),
  ]);
  console.log('\n--- HimexPublicValidatorRegistry ---');
  console.log(`  Owner: ${rOwner} | Paused: ${rPaused} | Bond: $${Number(rBondUsd8) / 1e8} @ $${Number(rPriceUsd8) / 1e8} = ${fmtHmx(rStakeWei, 0)} HMX | Unbonding: ${Number(rUnbondSec) / 86400}d | Total Staked: ${fmtHmx(rTotalStaked, 2)} HMX`);

  return { vaultOwner, poolStatuses };
}

async function assertContractHasCode(provider, address, label) {
  if (!ethers.isAddress(address)) throw new Error(`Invalid ${label} address: ${address}`);
  const code = await provider.getCode(address);
  if (!code || code === '0x') {
    throw new Error(`${label} (${address}) has no deployed bytecode on Chain 810161.`);
  }
}

async function bindAndRelease(provider) {
  if (LIVE_ADDRESSES.delegation.toLowerCase() === LIVE_ADDRESSES.validatorManager.toLowerCase()) {
    throw new Error('Refusing to bind Pool 0 to HimexValidatorManager (it has no receive()/fallback()). Use HimexValidatorDelegation.');
  }

  await assertContractHasCode(provider, LIVE_ADDRESSES.vault300y, 'Vault300Y');
  await assertContractHasCode(provider, LIVE_ADDRESSES.delegation, 'HimexValidatorDelegation');
  await assertContractHasCode(provider, LIVE_ADDRESSES.miner, 'HimexPoWMiner');

  if (COMMUNITY_TARGET) {
    await assertContractHasCode(provider, COMMUNITY_TARGET, 'CommunityTarget');
  }

  const wallet = await promptPrivateKey(provider);
  const vault = new ethers.Contract(LIVE_ADDRESSES.vault300y, VAULT_ABI, wallet);
  const vaultOwner = await vault.owner();

  if (wallet.address.toLowerCase() !== vaultOwner.toLowerCase()) {
    throw new Error(`Wallet ${wallet.address} is NOT Vault owner (${vaultOwner}).`);
  }

  const walletBal = await provider.getBalance(wallet.address);
  console.log(`\nSigner: ${wallet.address} (${fmtHmx(walletBal, 4)} HMX)`);
  if (walletBal < ethers.parseEther('0.005')) {
    throw new Error(`Owner balance too low for gas (${fmtHmx(walletBal, 6)} HMX). Wait for next Beacon 0x01 withdrawal.`);
  }

  const bindings = [
    { pool: 0, name: POOL_NAMES[0], target: LIVE_ADDRESSES.delegation },
    { pool: 1, name: POOL_NAMES[1], target: LIVE_ADDRESSES.miner },
  ];
  if (COMMUNITY_TARGET) {
    bindings.push({ pool: 2, name: POOL_NAMES[2], target: COMMUNITY_TARGET });
  }

  const gasOverrides = await getGasOverrides(provider);

  for (const item of bindings) {
    const status = await vault.getPoolStatus(item.pool);
    if (status.target === ZERO_ADDRESS) {
      console.log(`Binding ${item.name} -> ${item.target} ...`);
      const tx = await vault.bindInitialTarget(item.pool, item.target, gasOverrides);
      console.log(`  tx: ${tx.hash}`);
      await tx.wait();
      console.log(`  bound OK`);
    } else {
      console.log(`${item.name} already bound -> ${status.target}`);
    }
  }

  for (const item of bindings) {
    const status = await vault.getPoolStatus(item.pool);
    if (status.target !== ZERO_ADDRESS && status.releasableWei > 0n) {
      console.log(`Releasing ${fmtHmx(status.releasableWei, 2)} HMX from ${item.name} -> ${status.target} ...`);
      const tx = await vault.release(item.pool, gasOverrides);
      console.log(`  tx: ${tx.hash}`);
      await tx.wait();
      console.log(`  released OK`);
    } else {
      console.log(`${item.name}: nothing releasable right now.`);
    }
  }

  await printStatus(provider);
}

async function releaseAll(provider) {
  const wallet = await promptPrivateKey(provider);
  const vault = new ethers.Contract(LIVE_ADDRESSES.vault300y, VAULT_ABI, wallet);
  const gasOverrides = await getGasOverrides(provider);
  console.log(`Calling releaseAll() from ${wallet.address} ...`);
  const tx = await vault.releaseAll(gasOverrides);
  console.log(`  tx: ${tx.hash}`);
  await tx.wait();
  await printStatus(provider);
}

async function deployGovernance(provider) {
  const { default: solc } = await import('solc');
  const solPath = path.join(REPO_ROOT, 'contracts/src/core/HimexGovernanceTimelock.sol');
  const source = fs.readFileSync(solPath, 'utf8');
  const input = {
    language: 'Solidity',
    sources: { 'HimexGovernanceTimelock.sol': { content: source } },
    settings: {
      evmVersion: 'cancun',
      optimizer: { enabled: true, runs: 200 },
      outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } },
    },
  };
  const output = JSON.parse(solc.compile(JSON.stringify(input)));
  const errors = (output.errors || []).filter((e) => e.severity === 'error');
  if (errors.length > 0) {
    throw new Error(`Solidity compile failed:\n${errors.map((e) => e.formattedMessage).join('\n')}`);
  }
  const artifact = output.contracts['HimexGovernanceTimelock.sol'].HimexGovernanceTimelock;
  const abi = artifact.abi;
  const bytecode = `0x${artifact.evm.bytecode.object}`;

  const wallet = await promptPrivateKey(provider);
  const membersRaw = (process.env.GOVERNANCE_MEMBERS || wallet.address).trim();
  const members = membersRaw.split(',').map((s) => s.trim()).filter(Boolean);
  for (const m of members) {
    if (!ethers.isAddress(m)) throw new Error(`Invalid governance member address: ${m}`);
  }
  const quorum = BigInt(process.env.GOVERNANCE_QUORUM || String(Math.min(1, members.length)));
  const votingPeriod = BigInt(process.env.GOVERNANCE_VOTING_SECONDS || String(3 * 24 * 3600));
  const timelockDelay = BigInt(process.env.GOVERNANCE_TIMELOCK_SECONDS || String(2 * 24 * 3600));
  const gasOverrides = await getGasOverrides(provider);

  console.log('\nDeploying HimexGovernanceTimelock ...');
  console.log('  Members        :', members.join(', '));
  console.log('  Quorum         :', quorum.toString());
  console.log('  Voting Period  :', `${votingPeriod}s`);
  console.log('  Timelock Delay :', `${timelockDelay}s`);

  const factory = new ethers.ContractFactory(abi, bytecode, wallet);
  const contract = await factory.deploy(members, quorum, votingPeriod, timelockDelay, gasOverrides);
  console.log('  tx             :', contract.deploymentTransaction()?.hash);
  await contract.waitForDeployment();
  const deployed = await contract.getAddress();
  console.log('\nDEPLOYED HimexGovernanceTimelock:', deployed);
  console.log('Next (optional): transfer Vault/Distributor/Registry ownership to this Governance contract.');
}

async function deployCommunityDistributor(provider) {
  const { default: solc } = await import('solc');
  const solPath = path.join(REPO_ROOT, 'contracts/src/core/HimexCommunityRewardDistributor.sol');
  const source = fs.readFileSync(solPath, 'utf8');
  const input = {
    language: 'Solidity',
    sources: { 'HimexCommunityRewardDistributor.sol': { content: source } },
    settings: {
      evmVersion: 'cancun',
      optimizer: { enabled: true, runs: 200 },
      outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } },
    },
  };
  const output = JSON.parse(solc.compile(JSON.stringify(input)));
  const errors = (output.errors || []).filter((e) => e.severity === 'error');
  if (errors.length > 0) {
    throw new Error(`Solidity compile failed:\n${errors.map((e) => e.formattedMessage).join('\n')}`);
  }
  const artifact = output.contracts['HimexCommunityRewardDistributor.sol'].HimexCommunityRewardDistributor;
  const abi = artifact.abi;
  const bytecode = `0x${artifact.evm.bytecode.object}`;

  const wallet = await promptPrivateKey(provider);
  const initialScorer = (process.env.SCORER_ADDRESS || wallet.address).trim();
  if (!ethers.isAddress(initialScorer)) throw new Error(`Invalid SCORER_ADDRESS: ${initialScorer}`);
  const gasOverrides = await getGasOverrides(provider);

  console.log('\nDeploying HimexCommunityRewardDistributor ...');
  console.log('  Initial Owner  :', wallet.address);
  console.log('  Initial Scorer :', initialScorer);

  const factory = new ethers.ContractFactory(abi, bytecode, wallet);
  const contract = await factory.deploy(wallet.address, initialScorer, gasOverrides);
  console.log('  tx             :', contract.deploymentTransaction()?.hash);
  await contract.waitForDeployment();
  const deployed = await contract.getAddress();
  console.log('\nDEPLOYED HimexCommunityRewardDistributor:', deployed);
  console.log(`Bind Pool 2 & release now:\n  ACTION=bind-and-release COMMUNITY_TARGET=${deployed} node contracts/script/setup-live-chain.mjs`);
}

async function setupCommunityAll(provider) {
  const { default: solc } = await import('solc');
  const solPath = path.join(REPO_ROOT, 'contracts/src/core/HimexCommunityRewardDistributor.sol');
  const source = fs.readFileSync(solPath, 'utf8');
  const input = {
    language: 'Solidity',
    sources: { 'HimexCommunityRewardDistributor.sol': { content: source } },
    settings: {
      evmVersion: 'cancun',
      optimizer: { enabled: true, runs: 200 },
      outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } },
    },
  };
  const output = JSON.parse(solc.compile(JSON.stringify(input)));
  const errors = (output.errors || []).filter((e) => e.severity === 'error');
  if (errors.length > 0) {
    throw new Error(`Solidity compile failed:\n${errors.map((e) => e.formattedMessage).join('\n')}`);
  }
  const artifact = output.contracts['HimexCommunityRewardDistributor.sol'].HimexCommunityRewardDistributor;
  const abi = artifact.abi;
  const bytecode = `0x${artifact.evm.bytecode.object}`;

  const wallet = await promptPrivateKey(provider);
  const vault = new ethers.Contract(LIVE_ADDRESSES.vault300y, VAULT_ABI, wallet);
  const vaultOwner = await vault.owner();
  if (wallet.address.toLowerCase() !== vaultOwner.toLowerCase()) {
    throw new Error(`Wallet ${wallet.address} is NOT Vault owner (${vaultOwner}).`);
  }

  const gasOverrides = await getGasOverrides(provider);
  let distributorAddr = COMMUNITY_TARGET;

  if (!distributorAddr) {
    console.log('\n1/5 Deploying HimexCommunityRewardDistributor ...');
    const factory = new ethers.ContractFactory(abi, bytecode, wallet);
    const deployed = await factory.deploy(wallet.address, wallet.address, gasOverrides);
    console.log('  tx:', deployed.deploymentTransaction()?.hash);
    await deployed.waitForDeployment();
    distributorAddr = await deployed.getAddress();
    console.log('  DEPLOYED:', distributorAddr);
  } else {
    await assertContractHasCode(provider, distributorAddr, 'HimexCommunityRewardDistributor');
    console.log('\n1/5 Using existing HimexCommunityRewardDistributor:', distributorAddr);
  }

  console.log('\n2/5 Binding Vault Pool 2 (Community 3B) ...');
  const pool2 = await vault.getPoolStatus(2);
  if (pool2.target === ZERO_ADDRESS) {
    const tx = await vault.bindInitialTarget(2, distributorAddr, gasOverrides);
    console.log('  tx:', tx.hash);
    await tx.wait();
    console.log('  Pool 2 bound OK');
  } else {
    console.log('  Pool 2 already bound ->', pool2.target);
    if (pool2.target.toLowerCase() !== distributorAddr.toLowerCase()) {
      distributorAddr = pool2.target;
    }
  }

  console.log('\n3/5 Releasing vested Pool 2 HMX ...');
  const pool2Now = await vault.getPoolStatus(2);
  if (pool2Now.releasableWei > 0n) {
    const tx = await vault.release(2, gasOverrides);
    console.log('  tx:', tx.hash);
    await tx.wait();
    console.log(`  Released ~${fmtHmx(pool2Now.releasableWei, 2)} HMX OK`);
  } else {
    console.log('  Nothing new to release right now.');
  }

  console.log('\n4/5 Registering verified live owner endpoints (RPC, Explorer, Full Node) ...');
  const dist = new ethers.Contract(distributorAddr, abi, wallet);
  const existingNodes = await dist.getAllNodes();
  const existingEps = new Set(existingNodes.map((n) => String(n[4]).toLowerCase()));
  const liveRoles = [
    { role: 0, label: 'HIMEX Public RPC', endpoint: 'https://rpchimex.duckdns.org/rpc' },
    { role: 1, label: 'HIMEX Explorer & API', endpoint: 'https://explorerhimex.duckdns.org' },
    { role: 2, label: 'HIMEX Full Node', endpoint: 'https://rpchimex.duckdns.org/rpc#full-node' },
  ];

  for (const item of liveRoles) {
    if (!existingEps.has(item.endpoint.toLowerCase())) {
      const tx = await dist.registerNode(item.role, item.label, item.endpoint, gasOverrides);
      console.log(`  Registered ${item.label} tx: ${tx.hash}`);
      await tx.wait();
    } else {
      console.log(`  Already registered: ${item.label}`);
    }
  }

  console.log('\n5/5 Scoring live nodes (100/100) & distributing available HMX ...');
  const updatedNodes = await dist.getAllNodes();
  const idsToScore = [];
  const scoresToSet = [];
  for (const n of updatedNodes) {
    const id = Number(n[0]);
    const score = Number(n[5]);
    const active = Boolean(n[6]);
    if (active && score === 0) {
      idsToScore.push(id);
      scoresToSet.push(10000);
    }
  }
  if (idsToScore.length > 0) {
    const tx = await dist.batchUpdateScores(idsToScore, scoresToSet, gasOverrides);
    console.log(`  Scored nodes [${idsToScore.join(', ')}] tx: ${tx.hash}`);
    await tx.wait();
  }

  const unallocated = await dist.unallocatedBalanceWei();
  if (unallocated > 0n) {
    const tx = await dist.distributeAvailable(gasOverrides);
    console.log(`  Distributed ${fmtHmx(unallocated, 2)} HMX tx: ${tx.hash}`);
    await tx.wait();
  }

  const claimable = await dist.claimableWei(wallet.address);
  console.log('\n=== DONE! Community 3B Pool Active ===');
  console.log('Distributor Address :', distributorAddr);
  console.log('Your Claimable HMX  :', fmtHmx(claimable, 4), 'HMX');
  console.log('Note: Backup/Archive role is NOT registered yet because your current Geth node is pruned full mode (no block #0 archive state).');
}

async function main() {
  const provider = new ethers.JsonRpcProvider(RPC_URL);
  const net = await provider.getNetwork();
  if (net.chainId !== EXPECTED_CHAIN_ID) {
    throw new Error(`Wrong chainId ${net.chainId} (expected ${EXPECTED_CHAIN_ID}).`);
  }

  if (ACTION === 'status') {
    await printStatus(provider);
    return;
  }
  if (ACTION === 'bind-and-release') {
    await bindAndRelease(provider);
    return;
  }
  if (ACTION === 'release-all') {
    await releaseAll(provider);
    return;
  }
  if (ACTION === 'deploy-governance') {
    await deployGovernance(provider);
    return;
  }
  if (ACTION === 'deploy-community-distributor') {
    await deployCommunityDistributor(provider);
    return;
  }
  if (ACTION === 'setup-community-all') {
    await setupCommunityAll(provider);
    return;
  }

  throw new Error(`Unknown ACTION="${ACTION}". Use: status | bind-and-release | release-all | deploy-community-distributor | setup-community-all | deploy-governance`);
}

main().catch((err) => {
  console.error('\nERROR:', err.shortMessage || err.message || err);
  process.exit(1);
});
