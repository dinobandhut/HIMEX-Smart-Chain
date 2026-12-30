#!/usr/bin/env node
/**
 * HIMEX Smart Chain (Chain ID 810161) — 24-Hour Automated Reward Payout Keeper
 *
 * Runs every 24 hours (or once with --once for cron/systemd timers):
 *   1. Calls permissionless releaseAll() on Genesis Vault 0x0000...8101
 *      whenever vested HMX is ready across Validator / Mining / Community pools.
 *   2. Calls permissionless distributeAvailable() on HimexCommunityRewardDistributor
 *      whenever unallocated HMX exists and active scored nodes are registered.
 *   3. Auto-claims/pays out eligible HMX:
 *      - On V2 distributors exposing payoutAll() (push), pays every eligible operator wallet.
 *      - On the live V1 distributor (0x9D73...21bDb), calls claim() for the keeper wallet
 *        and reports any other operator wallets that have pending claimable balances
 *        (V1 only permits msg.sender to withdraw their own share).
 *
 * Usage:
 *   # Single run (for cron / systemd timer):
 *   AUTO_PAYOUT_KEY=0x... node contracts/script/auto-payout-24h.mjs --once
 *
 *   # Continuous 24-hour loop (use pm2 / tmux / screen / systemd):
 *   node contracts/script/auto-payout-24h.mjs
 *
 * Security:
 *   - Never stores or logs private keys.
 *   - Use a dedicated low-balance gas keeper wallet (does NOT need contract owner role!).
 *   - Verifies exact Chain ID 810161 before sending transactions.
 */

import readline from 'node:readline/promises';
import { ethers } from 'ethers';

const EXPECTED_CHAIN_ID = 810161n;
const RPC_URL = (process.env.RPC_URL || 'https://rpchimex.duckdns.org/rpc').trim();
const VAULT_ADDRESS = (process.env.VAULT_ADDRESS || '0x0000000000000000000000000000000000008101').trim();
const DISTRIBUTOR_ADDRESS = (process.env.COMMUNITY_DISTRIBUTOR_ADDRESS || '0x9D73D938c9940770b0378E94929AEb01Fdd21bDb').trim();
const VALIDATOR_POOL_DISTRIBUTOR_ADDRESS = (process.env.VALIDATOR_POOL_DISTRIBUTOR_ADDRESS || '').trim();
const INTERVAL_HOURS = Math.max(0.1, Number(process.env.INTERVAL_HOURS || '24'));
const RUN_ONCE = process.argv.includes('--once');
const MIN_RELEASE_HMX = Number(process.env.MIN_RELEASE_HMX || '1');

const VAULT_ABI = [
  'function getPoolStatus(uint8 pool) view returns (tuple(address target, uint256 fundedWei, uint256 releasedWei, uint256 vestedWei, uint256 releasableWei, uint256 remainingLockedWei, uint256 remainingCapWei, uint256 startTime, uint256 unlockEndTime, uint256 era, uint256 currentEraBlockRewardWei, uint256 nextHalvingTime))',
  'function releaseAll() external returns (uint256 validatorReleased, uint256 miningReleased, uint256 communityReleased)',
];

const DISTRIBUTOR_ABI = [
  'function getSummary() view returns (uint256 balanceWei, uint256 unallocatedWei, uint256 claimableTotalWei, uint256 fundedTotalWei, uint256 distributedTotalWei, uint256 claimedTotalWei, uint256 totalNodes, uint256 activeScoredNodes, uint256 totalActiveScoreBps, uint256 rounds)',
  'function getAllNodes() view returns (tuple(uint256 id, address operator, uint8 role, string label, string endpoint, uint256 scoreBps, bool active, uint256 totalEarnedWei)[])',
  'function claimableWei(address operator) view returns (uint256)',
  'function distributeAvailable() external returns (uint256 distributedAmount)',
  'function claim() external returns (uint256 amount)',
  'function payoutAll() external returns (uint256 paidCount, uint256 paidWei)',
  'function supportsAutoPayoutV2() view returns (bool)',
];

function fmtHmx(wei) {
  return Number(ethers.formatEther(wei)).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  });
}

async function resolveSigner(provider) {
  let pk = (process.env.AUTO_PAYOUT_KEY || process.env.KEEPER_PRIVATE_KEY || '').trim();
  if (!pk && !RUN_ONCE && process.stdin.isTTY) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    try {
      pk = (await rl.question('Enter keeper/payout wallet private key (never saved): ')).trim();
    } finally {
      rl.close();
    }
  }
  if (!pk) {
    throw new Error('Set AUTO_PAYOUT_KEY environment variable (dedicated gas wallet recommended).');
  }
  if (!pk.startsWith('0x')) pk = `0x${pk}`;
  if (!/^0x[0-9a-fA-F]{64}$/.test(pk)) {
    throw new Error('Invalid private key format (expected 64 hex characters).');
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

async function runCycle(provider, wallet) {
  const startedAt = new Date().toISOString();
  console.log(`\n[${startedAt}] Starting 24h auto-payout cycle (keeper: ${wallet.address})`);

  const net = await provider.getNetwork();
  if (net.chainId !== EXPECTED_CHAIN_ID) {
    throw new Error(`Unexpected chainId ${net.chainId} (expected ${EXPECTED_CHAIN_ID}).`);
  }

  const keeperBal = await provider.getBalance(wallet.address);
  if (keeperBal < ethers.parseEther('0.002')) {
    console.warn(`  [WARN] Keeper balance low (${fmtHmx(keeperBal)} HMX). Skipping tx submissions.`);
    return;
  }

  const vault = new ethers.Contract(VAULT_ADDRESS, VAULT_ABI, wallet);
  const dist = new ethers.Contract(DISTRIBUTOR_ADDRESS, DISTRIBUTOR_ABI, wallet);
  const minReleaseWei = ethers.parseEther(String(MIN_RELEASE_HMX));

  // Step 1: Release vested HMX across all bound pools on 0x0000...8101
  const poolStatuses = await Promise.all([
    vault.getPoolStatus(0),
    vault.getPoolStatus(1),
    vault.getPoolStatus(2),
  ]);
  const totalReleasable = poolStatuses.reduce(
    (sum, s) => sum + (s.target !== ethers.ZeroAddress ? BigInt(s.releasableWei) : 0n),
    0n
  );

  if (totalReleasable >= minReleaseWei) {
    const gas = await getGasOverrides(provider);
    console.log(`  1/3 Releasing ${fmtHmx(totalReleasable)} HMX via Vault.releaseAll() ...`);
    const tx = await vault.releaseAll(gas);
    await tx.wait();
    console.log(`      released OK (tx: ${tx.hash})`);
  } else {
    console.log(`  1/3 Vault releasable (${fmtHmx(totalReleasable)} HMX) below threshold (${MIN_RELEASE_HMX} HMX).`);
  }

  // Step 2: Distribute unallocated HMX to eligible scored operators
  const distCode = await provider.getCode(DISTRIBUTOR_ADDRESS);
  if (!distCode || distCode === '0x') {
    console.warn(`  [WARN] No distributor bytecode at ${DISTRIBUTOR_ADDRESS}.`);
    return;
  }

  const summary = await dist.getSummary();
  const unallocated = BigInt(summary[1]);
  const activeScoredNodes = Number(summary[7]);

  if (unallocated > 0n && activeScoredNodes > 0) {
    const gas = await getGasOverrides(provider);
    console.log(`  2/3 Distributing ${fmtHmx(unallocated)} HMX across ${activeScoredNodes} active scored node(s) ...`);
    const tx = await dist.distributeAvailable(gas);
    await tx.wait();
    console.log(`      distributed OK (tx: ${tx.hash})`);
  } else {
    console.log(`  2/3 Nothing ready to distribute (unallocated: ${fmtHmx(unallocated)} HMX, scored nodes: ${activeScoredNodes}).`);
  }

  // Step 3: Auto-payout eligible wallets
  let isV2 = false;
  try {
    isV2 = Boolean(await dist.supportsAutoPayoutV2());
  } catch {
    isV2 = false;
  }

  if (isV2) {
    const freshSummary = await dist.getSummary();
    const totalClaimable = BigInt(freshSummary[2]);
    if (totalClaimable > 0n) {
      const gas = await getGasOverrides(provider);
      console.log(`  3/3 V2 push payoutAll() — sending ${fmtHmx(totalClaimable)} HMX to all eligible operator wallets ...`);
      const tx = await dist.payoutAll(gas);
      await tx.wait();
      console.log(`      payoutAll OK (tx: ${tx.hash})`);
    } else {
      console.log('  3/3 V2 ready — 0 HMX pending payout right now.');
    }
  } else {
    const myClaimable = BigInt(await dist.claimableWei(wallet.address));
    if (myClaimable > 0n) {
      const gas = await getGasOverrides(provider);
      console.log(`  3/3 Auto-claiming ${fmtHmx(myClaimable)} HMX for keeper wallet ${wallet.address} ...`);
      const tx = await dist.claim(gas);
      await tx.wait();
      console.log(`      claimed OK (tx: ${tx.hash})`);
    } else {
      console.log(`  3/3 Keeper wallet (${wallet.address}) has 0 HMX claimable.`);
    }

    // Report any other operators with pending balances (for transparency on V1 pull contract)
    const nodes = await dist.getAllNodes();
    const uniqueOps = [...new Set(nodes.map((n) => String(n[1])))].filter(
      (addr) => addr.toLowerCase() !== wallet.address.toLowerCase()
    );
    for (const op of uniqueOps) {
      const pending = BigInt(await dist.claimableWei(op));
      if (pending > 0n) {
        console.log(`      [INFO] External operator ${op} has ${fmtHmx(pending)} HMX ready (V1 requires operator claim or V2 upgrade).`);
      }
    }
  }

  // Step 4 (optional): Pool 0 Validator Pool Distributor auto-payout
  if (VALIDATOR_POOL_DISTRIBUTOR_ADDRESS && ethers.isAddress(VALIDATOR_POOL_DISTRIBUTOR_ADDRESS)) {
    const valCode = await provider.getCode(VALIDATOR_POOL_DISTRIBUTOR_ADDRESS);
    if (valCode && valCode !== '0x') {
      const valDist = new ethers.Contract(VALIDATOR_POOL_DISTRIBUTOR_ADDRESS, DISTRIBUTOR_ABI, wallet);
      const valSummary = await valDist.getSummary();
      const valUnalloc = BigInt(valSummary[1]);
      const valActive = Number(valSummary[7]);
      if (valUnalloc > 0n && valActive > 0) {
        const gas = await getGasOverrides(provider);
        console.log(`  4/4 Distributing ${fmtHmx(valUnalloc)} HMX across ${valActive} active validator(s) ...`);
        const tx = await valDist.distributeAvailable({ ...gas, gasLimit: 350_000n });
        await tx.wait();
        console.log(`      validator pool distributed OK (tx: ${tx.hash})`);
      }
      const valFresh = await valDist.getSummary();
      const valClaimable = BigInt(valFresh[2]);
      if (valClaimable > 0n) {
        const gas = await getGasOverrides(provider);
        console.log(`  4/4 Pushing ${fmtHmx(valClaimable)} HMX to active validator payout wallet(s) ...`);
        const tx = await valDist.payoutAll({ ...gas, gasLimit: 500_000n });
        await tx.wait();
        console.log(`      validator payoutAll OK (tx: ${tx.hash})`);
      } else {
        console.log('  4/4 Validator pool ready — 0 HMX pending payout right now.');
      }
    }
  }

  const endBal = await provider.getBalance(wallet.address);
  console.log(`  DONE. Keeper balance now: ${fmtHmx(endBal)} HMX`);
}

async function main() {
  const provider = new ethers.JsonRpcProvider(RPC_URL, Number(EXPECTED_CHAIN_ID), {
    staticNetwork: true,
    batchMaxCount: 5,
  });
  const wallet = await resolveSigner(provider);

  await runCycle(provider, wallet);
  if (RUN_ONCE) return;

  const intervalMs = Math.round(INTERVAL_HOURS * 3600 * 1000);
  console.log(`\nScheduler active — running every ${INTERVAL_HOURS} hour(s). Press Ctrl+C to stop.`);
  // eslint-disable-next-line no-constant-condition
  while (true) {
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
    try {
      await runCycle(provider, wallet);
    } catch (err) {
      console.error(`[${new Date().toISOString()}] Cycle error (will retry next cycle):`, err.shortMessage || err.message || err);
    }
  }
}

main().catch((err) => {
  console.error('\nERROR:', err.shortMessage || err.message || err);
  process.exit(1);
});
