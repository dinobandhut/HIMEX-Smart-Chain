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
 *   # 4. Deploy HimexGovernanceTimelock (24h vote / 24h timelock) & initiate safe 2-step handoff
 *   #    for Community Distributor (owner + scorer) and Genesis Vault 300Y:
 *   ACTION=setup-governance-all node contracts/script/setup-live-chain.mjs
 *
 *   # 5. Deploy V2 Community Distributor (with permissionless 24h auto-push payoutAll()),
 *   #    migrate the 3 live nodes, hand scorer & 2-step ownership to Governance,
 *   #    and print the Vault Pool 2 scheduleTargetChange calldata:
 *   ACTION=deploy-community-v2 node contracts/script/setup-live-chain.mjs
 *
 *   # 6. Deploy Pool 0 Validator Reward Distributor (equal 50.7370 HMX/block auto-push split
 *   #    across all 4 genesis validators + future external validators):
 *   ACTION=deploy-validator-pool-distributor node contracts/script/setup-live-chain.mjs
 *
 *   # 7. Permissionlessly release currently vested HMX from bound pools:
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
  communityDistributor: (process.env.COMMUNITY_TARGET || '0x9D73D938c9940770b0378E94929AEb01Fdd21bDb').trim(),
};

const COMMUNITY_TARGET = (process.env.COMMUNITY_TARGET || '').trim();
const GOVERNANCE_ADDRESS = (process.env.GOVERNANCE_ADDRESS || '').trim();

const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';

const VAULT_ABI = [
  'function owner() view returns (address)',
  'function pendingOwner() view returns (address)',
  'function requiredTxCount(uint8 pool) view returns (uint256)',
  'function getPoolStatus(uint8 pool) view returns (tuple(address target, uint256 fundedWei, uint256 releasedWei, uint256 vestedWei, uint256 releasableWei, uint256 remainingLockedWei, uint256 remainingCapWei, uint256 startTime, uint256 unlockEndTime, uint256 era, uint256 currentEraBlockRewardWei, uint256 nextHalvingTime))',
  'function bindInitialTarget(uint8 pool, address payable target) external',
  'function release(uint8 pool) external returns (uint256 amount)',
  'function releaseAll() external returns (uint256 validatorReleased, uint256 miningReleased, uint256 communityReleased)',
  'function transferOwnership(address newOwner) external',
];

const COMMUNITY_DIST_ABI = [
  'function owner() view returns (address)',
  'function pendingOwner() view returns (address)',
  'function scorer() view returns (address)',
  'function setScorer(address newScorer) external',
  'function transferOwnership(address newOwner) external',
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
  const [vaultOwner, pendingOwner, reqTxCount] = await Promise.all([
    vault.owner(),
    vault.pendingOwner(),
    vault.requiredTxCount(0),
  ]);
  console.log('\n--- Genesis 300Y 3-Pool Vault (0x0000...8101) ---');
  console.log('Owner         :', vaultOwner);
  if (pendingOwner !== ZERO_ADDRESS) console.log('Pending Owner :', pendingOwner);
  console.log('Req Tx/Block  :', `${reqTxCount.toString()} (+1 every 10 days)`);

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

  const distCode = await provider.getCode(LIVE_ADDRESSES.communityDistributor);
  if (distCode && distCode !== '0x') {
    const dist = new ethers.Contract(LIVE_ADDRESSES.communityDistributor, COMMUNITY_DIST_ABI, provider);
    const [distOwner, distPending, distScorer] = await Promise.all([
      dist.owner(),
      dist.pendingOwner(),
      dist.scorer(),
    ]);
    console.log('\n--- HimexCommunityRewardDistributor ---');
    console.log(`  Owner: ${distOwner} | Scorer: ${distScorer}${distPending !== ZERO_ADDRESS ? ` | Pending Owner: ${distPending}` : ''}`);
  }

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
  const votingPeriod = BigInt(process.env.GOVERNANCE_VOTING_SECONDS || String(24 * 3600));
  const timelockDelay = BigInt(process.env.GOVERNANCE_TIMELOCK_SECONDS || String(24 * 3600));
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
  return deployed;
}

async function setupGovernanceAll(provider) {
  await assertContractHasCode(provider, LIVE_ADDRESSES.vault300y, 'Vault300Y');
  await assertContractHasCode(provider, LIVE_ADDRESSES.communityDistributor, 'HimexCommunityRewardDistributor');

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
  const votingPeriod = BigInt(process.env.GOVERNANCE_VOTING_SECONDS || String(24 * 3600));
  const timelockDelay = BigInt(process.env.GOVERNANCE_TIMELOCK_SECONDS || String(24 * 3600));
  if (votingPeriod < 3600n || votingPeriod > 30n * 86400n) {
    throw new Error('GOVERNANCE_VOTING_SECONDS must be between 3600 (1h) and 2592000 (30d).');
  }
  if (timelockDelay < 3600n || timelockDelay > 30n * 86400n) {
    throw new Error('GOVERNANCE_TIMELOCK_SECONDS must be between 3600 (1h) and 2592000 (30d).');
  }
  const transferScorer = (process.env.TRANSFER_SCORER || '1').trim() !== '0';
  const gasOverrides = await getGasOverrides(provider);

  let govAddr = GOVERNANCE_ADDRESS;
  if (!govAddr) {
    console.log('\n1/4 Deploying HimexGovernanceTimelock ...');
    console.log('  Members        :', members.join(', '));
    console.log('  Quorum         :', quorum.toString());
    console.log('  Voting Period  :', `${Number(votingPeriod) / 3600}h (${votingPeriod}s)`);
    console.log('  Timelock Delay :', `${Number(timelockDelay) / 3600}h (${timelockDelay}s)`);
    const factory = new ethers.ContractFactory(abi, bytecode, wallet);
    const contract = await factory.deploy(members, quorum, votingPeriod, timelockDelay, gasOverrides);
    console.log('  tx             :', contract.deploymentTransaction()?.hash);
    await contract.waitForDeployment();
    govAddr = await contract.getAddress();
    console.log('  DEPLOYED       :', govAddr);
  } else {
    await assertContractHasCode(provider, govAddr, 'HimexGovernanceTimelock');
    console.log('\n1/4 Using existing HimexGovernanceTimelock:', govAddr);
  }

  const dist = new ethers.Contract(LIVE_ADDRESSES.communityDistributor, COMMUNITY_DIST_ABI, wallet);
  const [distOwner, distPending, distScorer] = await Promise.all([
    dist.owner(),
    dist.pendingOwner(),
    dist.scorer(),
  ]);

  console.log('\n2/4 Handing scoring role on HimexCommunityRewardDistributor ...');
  if (transferScorer) {
    if (distScorer.toLowerCase() === govAddr.toLowerCase()) {
      console.log('  Scorer already set to Governance.');
    } else if (distOwner.toLowerCase() !== wallet.address.toLowerCase()) {
      console.log(`  SKIPPED: wallet ${wallet.address} is not Distributor owner (${distOwner}).`);
    } else {
      const tx = await dist.setScorer(govAddr, gasOverrides);
      console.log('  setScorer tx:', tx.hash);
      await tx.wait();
      console.log('  Scorer handed over to Governance OK');
    }
  } else {
    console.log('  SKIPPED (TRANSFER_SCORER=0) — current scorer remains:', distScorer);
  }

  console.log('\n3/4 Initiating safe 2-step ownership transfer on HimexCommunityRewardDistributor ...');
  if (distOwner.toLowerCase() === govAddr.toLowerCase()) {
    console.log('  Distributor already owned by Governance.');
  } else if (distPending.toLowerCase() === govAddr.toLowerCase()) {
    console.log('  Distributor pendingOwner already set to Governance.');
  } else if (distOwner.toLowerCase() !== wallet.address.toLowerCase()) {
    console.log(`  SKIPPED: wallet ${wallet.address} is not Distributor owner (${distOwner}).`);
  } else {
    const tx = await dist.transferOwnership(govAddr, gasOverrides);
    console.log('  transferOwnership tx:', tx.hash);
    await tx.wait();
    console.log('  Pending owner set to Governance OK');
  }

  console.log('\n4/4 Initiating safe 2-step ownership transfer on Genesis Vault 300Y (0x0000...8101) ...');
  const vault = new ethers.Contract(LIVE_ADDRESSES.vault300y, VAULT_ABI, wallet);
  const [vaultOwner, vaultPending] = await Promise.all([
    vault.owner(),
    vault.pendingOwner(),
  ]);
  if (vaultOwner.toLowerCase() === govAddr.toLowerCase()) {
    console.log('  Vault already owned by Governance.');
  } else if (vaultPending.toLowerCase() === govAddr.toLowerCase()) {
    console.log('  Vault pendingOwner already set to Governance.');
  } else if (vaultOwner.toLowerCase() !== wallet.address.toLowerCase()) {
    console.log(`  SKIPPED: wallet ${wallet.address} is not Vault owner (${vaultOwner}).`);
  } else {
    const tx = await vault.transferOwnership(govAddr, gasOverrides);
    console.log('  transferOwnership tx:', tx.hash);
    await tx.wait();
    console.log('  Pending owner set to Governance OK');
  }

  console.log('\n=== DONE! Governance & 2-Step Handoff Initiated ===');
  console.log('Governance Timelock Address :', govAddr);
  console.log('Accept Calldata (acceptOwnership): 0x79ba5097');
  console.log('Finalize both 2-step transfers by creating 2 Governance proposals:');
  console.log(`  Proposal 1 target: ${LIVE_ADDRESSES.communityDistributor} | calldata: 0x79ba5097`);
  console.log(`  Proposal 2 target: ${LIVE_ADDRESSES.vault300y} | calldata: 0x79ba5097`);
  console.log('Safety Note: 1-step contracts (HimexPublicValidatorRegistry & HimexValidatorDelegation) were left untouched.');
  console.log('Transfer them only AFTER your first Governance proposal votes, queues, and executes successfully.');
  console.log(`Save to VPS .env: VITE_HIMEX_GOVERNANCE_ADDRESS=${govAddr}`);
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

async function deployCommunityV2(provider) {
  const { default: solc } = await import('solc');
  const solPath = path.join(REPO_ROOT, 'contracts/src/core/HimexCommunityRewardDistributorV2.sol');
  const source = fs.readFileSync(solPath, 'utf8');
  const input = {
    language: 'Solidity',
    sources: { 'HimexCommunityRewardDistributorV2.sol': { content: source } },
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
  const artifact = output.contracts['HimexCommunityRewardDistributorV2.sol'].HimexCommunityRewardDistributorV2;
  const abi = artifact.abi;
  const bytecode = `0x${artifact.evm.bytecode.object}`;

  const wallet = await promptPrivateKey(provider);
  const gasOverrides = await getGasOverrides(provider);

  // Detect live Governance contract (defaults to deployed 0x0c7bDEd902F6ce4AC0Ad070B361541618fA75500 if present)
  const candidateGov = (GOVERNANCE_ADDRESS || '0x0c7bDEd902F6ce4AC0Ad070B361541618fA75500').trim();
  let govAddr = '';
  if (ethers.isAddress(candidateGov)) {
    const gCode = await provider.getCode(candidateGov);
    if (gCode && gCode !== '0x') govAddr = candidateGov;
  }

  console.log('\n1/4 Deploying HimexCommunityRewardDistributorV2 (24h auto-push payouts) ...');
  const factory = new ethers.ContractFactory(abi, bytecode, wallet);
  const deployed = await factory.deploy(wallet.address, wallet.address, gasOverrides);
  console.log('  tx:', deployed.deploymentTransaction()?.hash);
  await deployed.waitForDeployment();
  const v2Addr = await deployed.getAddress();
  console.log('  DEPLOYED V2:', v2Addr);

  console.log('\n2/4 Migrating registered nodes & scores from V1 distributor ...');
  const v1Addr = LIVE_ADDRESSES.communityDistributor;
  const v1Code = await provider.getCode(v1Addr);
  const v2 = new ethers.Contract(v2Addr, abi, wallet);
  if (v1Code && v1Code !== '0x') {
    const v1 = new ethers.Contract(
      v1Addr,
      ['function getAllNodes() view returns (tuple(uint256 id, address operator, uint8 role, string label, string endpoint, uint256 scoreBps, bool active, uint256 totalEarnedWei, uint256 createdAt, uint256 updatedAt)[])'],
      provider
    );
    const oldNodes = await v1.getAllNodes();
    const idsToScore = [];
    const scoresToSet = [];
    let newIdx = 1;
    for (const n of oldNodes) {
      const op = String(n[1]);
      const role = Number(n[2]);
      const label = String(n[3]);
      const endpoint = String(n[4]);
      const scoreBps = Number(n[5]);
      const active = Boolean(n[6]);
      if (!active) continue;
      const tx = await v2.registerNodeFor(op, role, label, endpoint, gasOverrides);
      console.log(`  Migrated #${newIdx} ${label} (${op}) tx: ${tx.hash}`);
      await tx.wait();
      if (scoreBps > 0) {
        idsToScore.push(newIdx);
        scoresToSet.push(scoreBps);
      }
      newIdx += 1;
    }
    if (idsToScore.length > 0) {
      const tx = await v2.batchUpdateScores(idsToScore, scoresToSet, { ...gasOverrides, gasLimit: 250_000n });
      console.log(`  Copied scores [${idsToScore.join(', ')}] tx: ${tx.hash}`);
      await tx.wait();
    }
  } else {
    console.log('  No existing V1 nodes found — skipping migration.');
  }

  console.log('\n3/4 Handing scorer & safe 2-step ownership to Governance ...');
  if (govAddr) {
    const txS = await v2.setScorer(govAddr, gasOverrides);
    console.log('  setScorer(gov) tx:', txS.hash);
    await txS.wait();
    const txO = await v2.transferOwnership(govAddr, gasOverrides);
    console.log('  transferOwnership(gov) tx:', txO.hash);
    await txO.wait();
    console.log('  Scorer & pendingOwner set to Governance:', govAddr);
  } else {
    console.log('  No live Governance address detected — wallet remains owner/scorer.');
  }

  const vaultIface = new ethers.Interface([
    'function scheduleTargetChange(uint8 pool, address payable newTarget)',
    'function executeTargetChange(uint8 pool)',
  ]);
  const scheduleCalldata = vaultIface.encodeFunctionData('scheduleTargetChange', [2, v2Addr]);
  const executeCalldata = vaultIface.encodeFunctionData('executeTargetChange', [2]);

  console.log('\n4/4 === DONE! V2 Auto-Payout Distributor Ready ===');
  console.log('V2 Distributor Address :', v2Addr);
  console.log('Next Steps (to switch Vault Pool 2 to V2 safely via 7-day timelock):');
  console.log(`  1. Schedule Pool 2 -> V2 on Vault (${LIVE_ADDRESSES.vault300y}):`);
  console.log(`     Calldata: ${scheduleCalldata}`);
  console.log(`  2. After 7 days, execute Pool 2 -> V2 on Vault (${LIVE_ADDRESSES.vault300y}):`);
  console.log(`     Calldata: ${executeCalldata}`);
  if (govAddr) {
    console.log(`  3. Accept V2 ownership via Governance (${v2Addr}):`);
    console.log('     Calldata: 0x79ba5097');
  }
  console.log(`  4. Start 24h auto-payout keeper pointing to V2:`);
  console.log(`     COMMUNITY_DISTRIBUTOR_ADDRESS=${v2Addr} node contracts/script/auto-payout-24h.mjs`);
  console.log(`  5. Save to VPS .env: VITE_HIMEX_COMMUNITY_DISTRIBUTOR_ADDRESS=${v2Addr}`);
}

async function deployValidatorPoolDistributor(provider) {
  const { default: solc } = await import('solc');
  const solPath = path.join(REPO_ROOT, 'contracts/src/core/HimexValidatorPoolDistributor.sol');
  const source = fs.readFileSync(solPath, 'utf8');
  const input = {
    language: 'Solidity',
    sources: { 'HimexValidatorPoolDistributor.sol': { content: source } },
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
  const artifact = output.contracts['HimexValidatorPoolDistributor.sol'].HimexValidatorPoolDistributor;
  const abi = artifact.abi;
  const bytecode = `0x${artifact.evm.bytecode.object}`;

  const wallet = await promptPrivateKey(provider);
  const gasOverrides = await getGasOverrides(provider);

  const candidateGov = (GOVERNANCE_ADDRESS || '0x0c7bDEd902F6ce4AC0Ad070B361541618fA75500').trim();
  let govAddr = '';
  if (ethers.isAddress(candidateGov)) {
    const gCode = await provider.getCode(candidateGov);
    if (gCode && gCode !== '0x') govAddr = candidateGov;
  }

  // Verified live genesis validators (#0-#3), refreshed dynamically from Explorer API when reachable.
  let validators = [
    { index: 0, pubkey: '0xa51bfe38d58aa26390e5c74fc9feb910436009cefe856ec1308aff33b6ac96dd06d07b6fa82ef03805a77bb1c7e013cc', wallet: '0x3f48248FFE235a5205d1D781fB6c852c71fc1556' },
    { index: 1, pubkey: '0xb89e6f5ffb1bb5d8495a2fa508d5e4e6586432c327200539a7729e8814aa78718307454bf58f51fd50bea663ee25a583', wallet: '0x3f48248FFE235a5205d1D781fB6c852c71fc1556' },
    { index: 2, pubkey: '0x9409538fedfd90b22719144de5187f45d7e37be7af00d599cc5c337c7d7c5d416cc2d2fb45d00e7bfca610dd7e2c778a', wallet: '0x3f48248FFE235a5205d1D781fB6c852c71fc1556' },
    { index: 3, pubkey: '0xb0c7492f8a5f19b8b297881852d0ab1130720bf78849186922bd0cae26e204785153c53378ac09ab394e66620f6c941e', wallet: '0x3f48248FFE235a5205d1D781fB6c852c71fc1556' },
  ];
  try {
    const res = await fetch('https://explorerhimex.duckdns.org/api/v1/validators');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.validators) && data.validators.length > 0) {
        validators = data.validators
          .filter((v) => String(v.status || '').startsWith('active'))
          .map((v) => {
            const wc = String(v.withdrawal_credentials || '');
            const derived = wc.length >= 42 ? `0x${wc.slice(-40)}` : '0x3f48248FFE235a5205d1D781fB6c852c71fc1556';
            return {
              index: Number(v.validator_index),
              pubkey: String(v.pubkey),
              wallet: ethers.isAddress(derived) ? ethers.getAddress(derived) : '0x3f48248FFE235a5205d1D781fB6c852c71fc1556',
            };
          });
      }
    }
  } catch {
    // Use verified fallback list above
  }

  const existingDist = (process.env.EXISTING_VALIDATOR_POOL_DISTRIBUTOR || '').trim();
  let distAddr = '';
  if (existingDist && ethers.isAddress(existingDist)) {
    const existingCode = await provider.getCode(existingDist);
    if (!existingCode || existingCode === '0x') {
      throw new Error(`No contract code found at EXISTING_VALIDATOR_POOL_DISTRIBUTOR=${existingDist}`);
    }
    distAddr = ethers.getAddress(existingDist);
    console.log('\n1/4 Reusing existing HimexValidatorPoolDistributor:', distAddr);
  } else {
    console.log('\n1/4 Deploying HimexValidatorPoolDistributor (Pool 0 equal 24h auto-push) ...');
    const factory = new ethers.ContractFactory(abi, bytecode, wallet);
    const deployed = await factory.deploy(wallet.address, wallet.address, gasOverrides);
    console.log('  tx:', deployed.deploymentTransaction()?.hash);
    await deployed.waitForDeployment();
    distAddr = await deployed.getAddress();
    console.log('  DEPLOYED:', distAddr);
  }

  const valDist = new ethers.Contract(distAddr, abi, wallet);
  const currentCount = Number(await valDist.validatorCount());
  console.log(`\n2/4 Registering ${validators.length} active validator(s) with equal weight (10000 bps each) ...`);
  if (currentCount >= validators.length) {
    console.log(`  Already has ${currentCount} validator(s) registered — skipping batchAddValidators.`);
  } else {
    const existingEntries = currentCount > 0 ? await valDist.getAllValidators() : [];
    const usedHashes = new Set(existingEntries.map((e) => String(e.pubkeyHash).toLowerCase()));
    const toAdd = validators.filter((v) => !usedHashes.has(ethers.keccak256(v.pubkey).toLowerCase()));
    if (toAdd.length === 0) {
      console.log('  All active validators are already registered.');
    } else {
      const indices = toAdd.map((v) => v.index);
      const wallets = toAdd.map((v) => v.wallet);
      const hashes = toAdd.map((v) => ethers.keccak256(v.pubkey));
      const labels = toAdd.map((v) => `Genesis Validator #${v.index}`);
      const weights = toAdd.map(() => 10_000);
      let batchGasLimit = BigInt(Math.max(1_500_000, toAdd.length * 360_000));
      try {
        const est = await valDist.batchAddValidators.estimateGas(indices, wallets, hashes, labels, weights);
        const buffered = (est * 130n) / 100n;
        batchGasLimit = buffered > batchGasLimit ? buffered : batchGasLimit;
      } catch {
        // Keep calculated generous fallback above
      }
      const txAdd = await valDist.batchAddValidators(indices, wallets, hashes, labels, weights, {
        ...gasOverrides,
        gasLimit: batchGasLimit,
      });
      console.log(`  batchAddValidators (gasLimit=${batchGasLimit}) tx:`, txAdd.hash);
      await txAdd.wait();
      console.log(`  Registered ${toAdd.length} validator(s) OK`);
    }
  }

  console.log('\n3/4 Handing manager & safe 2-step ownership to Governance ...');
  if (govAddr) {
    const curManager = await valDist.manager();
    if (curManager.toLowerCase() !== govAddr.toLowerCase()) {
      const txM = await valDist.setManager(govAddr, { ...gasOverrides, gasLimit: 120_000n });
      console.log('  setManager(gov) tx:', txM.hash);
      await txM.wait();
    } else {
      console.log('  manager already set to Governance:', govAddr);
    }
    const curOwner = await valDist.owner();
    const curPending = await valDist.pendingOwner();
    if (curOwner.toLowerCase() !== govAddr.toLowerCase() && curPending.toLowerCase() !== govAddr.toLowerCase()) {
      const txO = await valDist.transferOwnership(govAddr, { ...gasOverrides, gasLimit: 120_000n });
      console.log('  transferOwnership(gov) tx:', txO.hash);
      await txO.wait();
    } else {
      console.log('  ownership/pendingOwner already set to Governance:', govAddr);
    }
    console.log('  Manager & pendingOwner set to Governance:', govAddr);
  } else {
    console.log('  No live Governance detected — wallet remains owner/manager.');
  }

  const vaultIface = new ethers.Interface([
    'function scheduleTargetChange(uint8 pool, address payable newTarget)',
    'function executeTargetChange(uint8 pool)',
  ]);
  const scheduleCalldata = vaultIface.encodeFunctionData('scheduleTargetChange', [0, distAddr]);
  const executeCalldata = vaultIface.encodeFunctionData('executeTargetChange', [0]);

  console.log('\n4/4 === DONE! Validator Pool 0 Distributor Ready ===');
  console.log('Validator Pool Distributor :', distAddr);
  console.log(`  1. Schedule Pool 0 -> New Distributor on Vault (${LIVE_ADDRESSES.vault300y}):`);
  console.log(`     Calldata: ${scheduleCalldata}`);
  console.log(`  2. After 7 days, execute Pool 0 -> New Distributor on Vault (${LIVE_ADDRESSES.vault300y}):`);
  console.log(`     Calldata: ${executeCalldata}`);
  if (govAddr) {
    console.log(`  3. Accept ownership via Governance (${distAddr}):`);
    console.log('     Calldata: 0x79ba5097');
  }
  console.log(`  4. Add to .env for 24h auto-payout keeper:`);
  console.log(`     VALIDATOR_POOL_DISTRIBUTOR_ADDRESS=${distAddr}`);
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
  if (ACTION === 'setup-governance-all') {
    await setupGovernanceAll(provider);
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
  if (ACTION === 'deploy-community-v2') {
    await deployCommunityV2(provider);
    return;
  }
  if (ACTION === 'deploy-validator-pool-distributor') {
    await deployValidatorPoolDistributor(provider);
    return;
  }

  throw new Error(`Unknown ACTION="${ACTION}". Use: status | bind-and-release | release-all | deploy-community-distributor | setup-community-all | deploy-community-v2 | deploy-validator-pool-distributor | deploy-governance | setup-governance-all`);
}

main().catch((err) => {
  console.error('\nERROR:', err.shortMessage || err.message || err);
  process.exit(1);
});
