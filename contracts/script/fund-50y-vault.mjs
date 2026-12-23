#!/usr/bin/env node
/**
 * HIMEX Smart Chain (Chain ID 810161)
 * 50-Year, 12s-Block, 5-Year-Halving Emission Vault Script (4B Validator + 4B Mining)
 *
 * Usage:
 *   # 1. Deploy HimexEmissionVault50Y:
 *   RPC_URL="https://rpchimex.duckdns.org/rpc" ACTION="deploy" \
 *   node contracts/script/fund-50y-vault.mjs
 *
 *   # 2. Check live status & 10-era halving schedule:
 *   VAULT_ADDRESS="0x..." ACTION="status" \
 *   node contracts/script/fund-50y-vault.mjs
 *
 *   # 3. Lock HMX in Validator Pool (up to 4B HMX):
 *   VAULT_ADDRESS="0x..." ACTION="fund-validator" AMOUNT_HMX="4000000000" \
 *   node contracts/script/fund-50y-vault.mjs
 *
 *   # 4. Lock HMX in Mining Pool (up to 4B HMX):
 *   VAULT_ADDRESS="0x..." ACTION="fund-mining" AMOUNT_HMX="4000000000" \
 *   node contracts/script/fund-50y-vault.mjs
 *
 *   # 5. Apply 50-Year 5-Year-Halving (12s block) settings to live HimexPoWMiner (owner only):
 *   ACTION="configure-miner" MINER_ADDRESS="0xb4b1191fbbd4184d86053a171848ca401e892c60" \
 *   node contracts/script/fund-50y-vault.mjs
 *
 *   # 6. Permissionlessly release currently vested HMX to reward contracts:
 *   VAULT_ADDRESS="0x..." ACTION="release-all" \
 *   node contracts/script/fund-50y-vault.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { ethers } from 'ethers';
import solc from 'solc';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../..');

const RPC_URL = process.env.RPC_URL || 'https://rpchimex.duckdns.org/rpc';
const EXPLORER_API_URL = process.env.EXPLORER_API_URL || 'https://explorerhimex.duckdns.org/api/v1';
const OWNER_ADDRESS = process.env.OWNER_ADDRESS || '0x3f48248ffe235a5205d1d781fb6c852c71fc1556';
const VALIDATOR_TARGET = process.env.VALIDATOR_TARGET || '0xc5b708fAF468eCFB7De380F4ae5DB112065FfB7a';
const MINING_TARGET = process.env.MINING_TARGET || '0xb4b1191fbbd4184d86053a171848ca401e892c60';
const MINER_ADDRESS = process.env.MINER_ADDRESS || MINING_TARGET;
const VAULT_ADDRESS = process.env.VAULT_ADDRESS || '';
const ACTION = (process.env.ACTION || 'status').toLowerCase();
const AMOUNT_HMX = process.env.AMOUNT_HMX || '';

const POOL_VALIDATOR = 0;
const POOL_MINING = 1;

// Exact 50Y / 12s / 5Y halving constants (4B HMX per pool)
const ERA0_BLOCK_REWARD_WEI = 152355786469794423837n; // 4B * (512/1023) / 13,140,000 blocks
const HALVING_INTERVAL_BLOCKS = 13_140_000n; // 5 * 365 * 86400 / 12

const MINER_ADMIN_ABI = [
  'function updateRewardSettings(uint256 _newInitialRewardWei, uint256 _newHalvingInterval) external',
  'function getMiningInfo() view returns (bytes32, uint256, uint256, uint256, uint256, uint256, uint256, bool, uint256, uint256)',
];

function compileVault() {
  const solPath = path.join(REPO_ROOT, 'contracts/src/core/HimexEmissionVault50Y.sol');
  const source = fs.readFileSync(solPath, 'utf8');
  const input = {
    language: 'Solidity',
    sources: { 'HimexEmissionVault50Y.sol': { content: source } },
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
  const artifact = output.contracts['HimexEmissionVault50Y.sol'].HimexEmissionVault50Y;
  return { abi: artifact.abi, bytecode: '0x' + artifact.evm.bytecode.object };
}

async function getEffectiveGasPrice(provider) {
  let fee = await provider.getFeeData();
  let gasPrice = fee.gasPrice ?? 1_000_000_000n;
  try {
    const res = await fetch(`${EXPLORER_API_URL}/stats`);
    if (res.ok) {
      const stats = await res.json();
      if (stats.configuredGasPriceWei) {
        const floor = BigInt(stats.configuredGasPriceWei);
        if (floor > gasPrice) gasPrice = floor;
      }
    }
  } catch {
    // fallback to RPC gasPrice
  }
  return gasPrice;
}

async function getWallet(provider) {
  let pk = (process.env.DEPLOYER_PRIVATE_KEY || '').trim();
  if (!pk) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    try {
      pk = (await rl.question('Enter sender/owner private key (0x...): ')).trim();
    } finally {
      rl.close();
    }
  }
  if (!pk.startsWith('0x')) pk = '0x' + pk;
  return new ethers.Wallet(pk, provider);
}

function fmtHmx(wei, maxDecimals = 4) {
  return Number(ethers.formatEther(wei)).toLocaleString('en-US', { maximumFractionDigits: maxDecimals });
}

async function printStatus(vault) {
  const [owner, lockDur, halvingBlocks, maxPool, vStatus, mStatus] = await Promise.all([
    vault.owner(),
    vault.LOCK_DURATION(),
    vault.HALVING_INTERVAL_BLOCKS(),
    vault.MAX_POOL_ALLOCATION(),
    vault.getPoolStatus(POOL_VALIDATOR),
    vault.getPoolStatus(POOL_MINING),
  ]);

  console.log('\n=== HimexEmissionVault50Y Status ===');
  console.log('Vault Address        :', await vault.getAddress());
  console.log('Owner                :', owner);
  console.log('Duration             :', `${Number(lockDur) / (365 * 86400)} years (12s/block)`);
  console.log('Halving Interval     :', `5 years (${halvingBlocks.toLocaleString()} blocks)`);
  console.log('Cap Per Pool         :', `${fmtHmx(maxPool, 0)} HMX`);

  for (const [label, s] of [
    ['VALIDATOR POOL (4B)', vStatus],
    ['MINING POOL    (4B)', mStatus],
  ]) {
    console.log(`\n--- ${label} ---`);
    console.log('  Target Contract    :', s.target);
    console.log('  Era                :', `#${s.era.toString()} / 10`);
    console.log('  Block Reward (12s) :', `${fmtHmx(s.currentEraBlockRewardWei, 4)} HMX (shared across all active participants)`);
    console.log('  Funded             :', `${fmtHmx(s.fundedWei, 2)} HMX`);
    console.log('  Released           :', `${fmtHmx(s.releasedWei, 2)} HMX`);
    console.log('  Vested Now         :', `${fmtHmx(s.vestedWei, 2)} HMX`);
    console.log('  Releasable Now     :', `${fmtHmx(s.releasableWei, 2)} HMX`);
    console.log('  Locked Balance     :', `${fmtHmx(s.remainingLockedWei, 2)} HMX`);
    console.log('  Remaining Cap      :', `${fmtHmx(s.remainingCapWei, 2)} HMX`);
    console.log('  Next Halving       :', s.nextHalvingTime > 0n ? new Date(Number(s.nextHalvingTime) * 1000).toISOString() : 'N/A');
    console.log('  Unlock End (50Y)   :', s.unlockEndTime > 0n ? new Date(Number(s.unlockEndTime) * 1000).toISOString() : 'Not funded yet');
  }
}

async function main() {
  const provider = new ethers.JsonRpcProvider(RPC_URL);
  const net = await provider.getNetwork();
  console.log(`Connected to ${RPC_URL} (chainId=${net.chainId})`);

  if (ACTION === 'configure-miner') {
    const wallet = await getWallet(provider);
    const gasPrice = await getEffectiveGasPrice(provider);
    const miner = new ethers.Contract(MINER_ADDRESS, MINER_ADMIN_ABI, wallet);
    console.log(`Configuring HimexPoWMiner at ${MINER_ADDRESS}`);
    console.log(`  initialReward   : ${ethers.formatEther(ERA0_BLOCK_REWARD_WEI)} HMX / 12s block`);
    console.log(`  halvingInterval : ${HALVING_INTERVAL_BLOCKS.toString()} blocks (5 years @ 12s)`);
    const tx = await miner.updateRewardSettings(ERA0_BLOCK_REWARD_WEI, HALVING_INTERVAL_BLOCKS, { gasPrice });
    console.log('Tx hash:', tx.hash);
    await tx.wait();
    console.log('Done! HimexPoWMiner updated to 50-year 5-year-halving schedule.');
    return;
  }

  const { abi, bytecode } = compileVault();

  if (ACTION === 'deploy') {
    const wallet = await getWallet(provider);
    const bal = await provider.getBalance(wallet.address);
    const gasPrice = await getEffectiveGasPrice(provider);
    console.log(`Deployer         : ${wallet.address} (${fmtHmx(bal, 2)} HMX)`);
    console.log(`Validator Target : ${VALIDATOR_TARGET}`);
    console.log(`Mining Target    : ${MINING_TARGET}`);
    const factory = new ethers.ContractFactory(abi, bytecode, wallet);
    const contract = await factory.deploy(OWNER_ADDRESS, VALIDATOR_TARGET, MINING_TARGET, { gasPrice });
    console.log('Deploy tx hash   :', contract.deploymentTransaction().hash);
    await contract.waitForDeployment();
    const deployedAddr = await contract.getAddress();
    console.log('DEPLOYED VAULT   :', deployedAddr);
    await printStatus(new ethers.Contract(deployedAddr, abi, provider));
    return;
  }

  if (!ethers.isAddress(VAULT_ADDRESS)) {
    throw new Error('Set valid VAULT_ADDRESS="0x..." (or run with ACTION="deploy" first).');
  }

  const readVault = new ethers.Contract(VAULT_ADDRESS, abi, provider);

  if (ACTION === 'status') {
    await printStatus(readVault);
    return;
  }

  const wallet = await getWallet(provider);
  const vault = new ethers.Contract(VAULT_ADDRESS, abi, wallet);
  const gasPrice = await getEffectiveGasPrice(provider);

  if (ACTION === 'fund-validator' || ACTION === 'fund-mining') {
    if (!AMOUNT_HMX) throw new Error('Set AMOUNT_HMX (e.g. AMOUNT_HMX="4000000000").');
    const value = ethers.parseEther(AMOUNT_HMX);
    const bal = await provider.getBalance(wallet.address);
    if (bal <= value) {
      throw new Error(`Insufficient balance! Have ${fmtHmx(bal, 2)} HMX, need > ${fmtHmx(value, 2)} HMX.`);
    }
    const tx =
      ACTION === 'fund-validator'
        ? await vault.fundValidatorPool({ value, gasPrice })
        : await vault.fundMiningPool({ value, gasPrice });
    console.log('Funding tx hash:', tx.hash);
    await tx.wait();
    await printStatus(readVault);
    return;
  }

  if (ACTION === 'release-all') {
    const tx = await vault.releaseAll({ gasPrice });
    console.log('Release tx hash:', tx.hash);
    await tx.wait();
    await printStatus(readVault);
    return;
  }

  throw new Error(`Unknown ACTION="${ACTION}". Use: deploy | status | fund-validator | fund-mining | release-all | configure-miner`);
}

main().catch((err) => {
  console.error('\nERROR:', err.shortMessage || err.message || err);
  process.exit(1);
});
