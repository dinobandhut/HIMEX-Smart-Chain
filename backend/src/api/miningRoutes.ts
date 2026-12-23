import { Router, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import {
  Contract,
  Interface,
  JsonRpcProvider,
  Wallet,
  formatEther,
  getAddress,
  keccak256,
  parseEther,
  solidityPacked,
  verifyMessage,
} from 'ethers';
import { z } from 'zod';
import { env } from '../config/env';
import { query, withTransaction } from '../db/pool';
import { gethRpcCall } from '../rpc/gethClient';

const AddressParam = z.string().regex(/^0x[0-9a-fA-F]{40}$/, 'Invalid EVM address');

const MINER_IFACE = new Interface([
  'function getMiningInfo() view returns (bytes32,uint256,uint256,uint256,uint256,uint256,uint256,bool,uint256,uint256)',
  'function minedCountOf(address) view returns (uint256)',
  'function minedAmountOf(address) view returns (uint256)',
  'function mineFor(address beneficiary, uint256 nonce) returns (uint256)',
  'event Mined(address indexed miner, uint256 indexed epoch, uint256 reward, uint256 nonce, bytes32 digest, uint256 newTarget)',
]);

const SubmitMiningSchema = z.object({
  beneficiary: AddressParam,
  nonce: z.union([z.string().min(1).max(80), z.number().int().nonnegative()]),
  poolAddress: AddressParam.optional(),
  claimMode: z.enum(['auto', 'manual']).optional().default('auto'),
});

const ClaimRewardSchema = z.object({
  beneficiary: AddressParam,
  amountWei: z.string().regex(/^\d+$/, 'amountWei must be a positive integer string').optional(),
  amountHmx: z.string().regex(/^\d+(\.\d{1,18})?$/, 'amountHmx must be a valid HMX decimal amount').optional(),
  issuedAt: z.number().int().positive(),
  signature: z.string().regex(/^0x[0-9a-fA-F]{130}$/, 'Invalid EIP-191 signature'),
});

const lastClaimIssuedAt = new Map<string, number>();

function buildMiningClaimSignMessage(params: {
  chainId: number;
  beneficiary: string;
  amountLabel: string;
  issuedAt: number;
}): string {
  return [
    'HIMEX Smart Chain Mining Reward Claim',
    `Chain ID: ${params.chainId}`,
    `Beneficiary: ${params.beneficiary}`,
    `Amount: ${params.amountLabel}`,
    `Issued At: ${params.issuedAt}`,
  ].join('\n');
}

// Serialize relayer transactions so concurrent web/mobile submissions never collide on nonce
let relayerQueue: Promise<unknown> = Promise.resolve();
function enqueueRelayerTask<T>(task: () => Promise<T>): Promise<T> {
  const next = relayerQueue.then(task, task);
  relayerQueue = next.catch(() => undefined);
  return next;
}

async function callMinerView(to: string, data: string): Promise<string | null> {
  try {
    const res = await gethRpcCall<string>('eth_call', [{ to, data }, 'latest']);
    if (!res || res === '0x') return null;
    return res;
  } catch {
    return null;
  }
}

async function resolveMinerContract(explicitPool?: string): Promise<string | null> {
  if (explicitPool && /^0x[0-9a-fA-F]{40}$/.test(explicitPool)) {
    const checksum = getAddress(explicitPool);
    const infoHex = await callMinerView(checksum, MINER_IFACE.encodeFunctionData('getMiningInfo'));
    if (infoHex) return checksum;
    return null;
  }

  if (env.MINER_CONTRACT_ADDRESS) {
    const checksum = getAddress(env.MINER_CONTRACT_ADDRESS);
    const infoHex = await callMinerView(checksum, MINER_IFACE.encodeFunctionData('getMiningInfo'));
    if (infoHex) return checksum;
  }

  const deployedRes = await query<{ contract_address: string }>(
    `SELECT contract_address
     FROM transactions
     WHERE contract_address IS NOT NULL
       AND status = 1
     ORDER BY block_number DESC, tx_index DESC
     LIMIT 30`
  ).catch(() => ({ rows: [] as { contract_address: string }[] }));

  for (const row of deployedRes.rows) {
    const checksum = getAddress(row.contract_address);
    const infoHex = await callMinerView(checksum, MINER_IFACE.encodeFunctionData('getMiningInfo'));
    if (infoHex) return checksum;
  }

  return null;
}

async function readPoolInfo(poolAddress: string) {
  const hex = await callMinerView(poolAddress, MINER_IFACE.encodeFunctionData('getMiningInfo'));
  if (!hex) return null;
  const decoded = MINER_IFACE.decodeFunctionResult('getMiningInfo', hex);
  return {
    challengeNumber: String(decoded[0]),
    miningTarget: BigInt(decoded[1]),
    currentRewardWei: BigInt(decoded[2]),
    epochCount: BigInt(decoded[3]),
    totalMinedWei: BigInt(decoded[4]),
    poolBalanceWei: BigInt(decoded[5]),
    difficulty: BigInt(decoded[6]),
    paused: Boolean(decoded[7]),
    targetBlockTime: Number(decoded[8]),
    halvingInterval: Number(decoded[9]),
  };
}

export function createMiningRouter(): Router {
  const router = Router();

  const submitLimiter = rateLimit({
    windowMs: 60_000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many mining submissions; slow down slightly.' },
  });

  const relayerAddress = env.MINER_RELAYER_PRIVATE_KEY
    ? new Wallet(env.MINER_RELAYER_PRIVATE_KEY).address
    : null;

  router.get('/config', async (req: Request, res: Response) => {
    const requestedPool = typeof req.query.pool === 'string' ? req.query.pool.trim() : undefined;
    const poolAddress = await resolveMinerContract(requestedPool);

    const basePayload = {
      chainName: 'HIMEX Smart Chain',
      symbol: 'HMX',
      chainId: env.CHAIN_ID,
      rpcUrl: 'https://rpchimex.duckdns.org/rpc',
      explorerUrl: 'https://explorerhimex.duckdns.org',
      infoUrl: 'https://himex.duckdns.org',
      relayerEnabled: Boolean(relayerAddress),
      relayerAddress,
      manualClaimSupported: Boolean(relayerAddress),
      hashingSpec: {
        algorithm: 'keccak256',
        packedBytes: 84,
        layout: 'challengeNumber(32B) + minerOrVault(20B) + nonceUint256BigEndian(32B)',
        autoClaimAddressNote: 'Use user beneficiary wallet address for auto claim',
        manualClaimAddressNote:
          'When relayerEnabled=true and claimMode=manual, hash with relayerAddress so reward accumulates in pending balance until claimed.',
        condition: 'uint256(digest) <= miningTarget',
      },
    };

    if (!poolAddress) {
      res.json({
        ...basePayload,
        minerContract: null,
        ready: false,
        message: 'No active HimexPoWMiner contract deployed on-chain yet. Deploy one from Mine HMX tab.',
      });
      return;
    }

    const info = await readPoolInfo(poolAddress);
    if (!info) {
      res.status(404).json({ ...basePayload, minerContract: poolAddress, ready: false, error: 'Unable to read mining pool state' });
      return;
    }

    res.json({
      ...basePayload,
      minerContract: poolAddress,
      ready: !info.paused && info.poolBalanceWei > 0n && info.currentRewardWei > 0n,
      challengeNumber: info.challengeNumber,
      miningTarget: info.miningTarget.toString(10),
      miningTargetHex: `0x${info.miningTarget.toString(16).padStart(64, '0')}`,
      currentRewardWei: info.currentRewardWei.toString(10),
      currentRewardHmx: formatEther(info.currentRewardWei),
      epochCount: info.epochCount.toString(10),
      totalMinedWei: info.totalMinedWei.toString(10),
      totalMinedHmx: formatEther(info.totalMinedWei),
      poolBalanceWei: info.poolBalanceWei.toString(10),
      poolBalanceHmx: formatEther(info.poolBalanceWei),
      difficulty: info.difficulty.toString(10),
      paused: info.paused,
      targetBlockTime: info.targetBlockTime,
      halvingInterval: info.halvingInterval,
    });
  });

  router.get('/miner/:address', async (req: Request, res: Response) => {
    const parsedAddr = AddressParam.safeParse(req.params.address);
    if (!parsedAddr.success) {
      res.status(400).json({ error: 'Invalid 0x miner wallet address' });
      return;
    }

    const minerAddress = getAddress(parsedAddr.data);
    const minerLower = minerAddress.toLowerCase();
    const requestedPool = typeof req.query.pool === 'string' ? req.query.pool.trim() : undefined;
    const poolAddress = await resolveMinerContract(requestedPool);

    const [balHex, ledgerRes] = await Promise.all([
      gethRpcCall<string>('eth_getBalance', [minerAddress, 'latest']).catch(() => '0x0'),
      query<{
        pending_wei: string;
        claimed_wei: string;
        blocks_mined: string;
        last_claim_tx: string | null;
      }>(
        `SELECT pending_wei::text, claimed_wei::text, blocks_mined::text, last_claim_tx
         FROM mining_pending_rewards
         WHERE address = $1`,
        [minerLower]
      ).catch(() => ({ rows: [] })),
    ]);

    const walletBalanceWei = BigInt(balHex || '0x0');

    let minedBlocks = '0';
    let minedAmountWei = '0';
    if (poolAddress) {
      const [countHex, amtHex] = await Promise.all([
        callMinerView(poolAddress, MINER_IFACE.encodeFunctionData('minedCountOf', [minerAddress])),
        callMinerView(poolAddress, MINER_IFACE.encodeFunctionData('minedAmountOf', [minerAddress])),
      ]);
      if (countHex) minedBlocks = BigInt(countHex).toString(10);
      if (amtHex) minedAmountWei = BigInt(amtHex).toString(10);
    }

    const ledgerRow = ledgerRes.rows[0];
    const pendingRewardWei = BigInt(ledgerRow?.pending_wei ?? '0');
    const totalClaimedWei = BigInt(ledgerRow?.claimed_wei ?? '0');

    res.json({
      minerAddress,
      minerContract: poolAddress,
      symbol: 'HMX',
      relayerEnabled: Boolean(relayerAddress),
      walletBalanceWei: walletBalanceWei.toString(10),
      walletBalanceHmx: formatEther(walletBalanceWei),
      minedBlocks,
      minedAmountWei,
      minedAmountHmx: formatEther(BigInt(minedAmountWei)),
      pendingRewardWei: pendingRewardWei.toString(10),
      pendingRewardHmx: formatEther(pendingRewardWei),
      totalClaimedWei: totalClaimedWei.toString(10),
      totalClaimedHmx: formatEther(totalClaimedWei),
      pendingBlocks: ledgerRow?.blocks_mined ?? '0',
      lastClaimTx: ledgerRow?.last_claim_tx ?? null,
    });
  });

  router.post('/submit', submitLimiter, async (req: Request, res: Response) => {
    const parsed = SubmitMiningSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid mining submission payload', details: parsed.error.flatten() });
      return;
    }

    let nonceBigInt: bigint;
    try {
      nonceBigInt = BigInt(String(parsed.data.nonce).trim());
      if (nonceBigInt < 0n) throw new Error('Negative nonce');
    } catch {
      res.status(400).json({ error: 'Invalid uint256 nonce' });
      return;
    }

    const beneficiary = getAddress(parsed.data.beneficiary);
    const claimMode = parsed.data.claimMode;
    const poolAddress = await resolveMinerContract(parsed.data.poolAddress);
    if (!poolAddress) {
      res.status(404).json({ error: 'No active HimexPoWMiner contract found on-chain' });
      return;
    }

    const info = await readPoolInfo(poolAddress);
    if (!info) {
      res.status(502).json({ error: 'Unable to read live mining pool state from node' });
      return;
    }
    if (info.paused || info.poolBalanceWei === 0n || info.currentRewardWei === 0n) {
      res.status(409).json({ error: 'Mining pool is paused or empty' });
      return;
    }

    // In manual mode with relayer active, rewards are mined into the relayer vault (hash uses relayerAddress)
    // and credited to the user's pending ledger until the user manually triggers /claim.
    const useManualVault = claimMode === 'manual' && Boolean(relayerAddress);
    const onChainBeneficiary = useManualVault && relayerAddress ? relayerAddress : beneficiary;

    const digest = keccak256(
      solidityPacked(['bytes32', 'address', 'uint256'], [info.challengeNumber, onChainBeneficiary, nonceBigInt])
    );

    if (BigInt(digest) > info.miningTarget) {
      res.status(400).json({
        valid: false,
        error: useManualVault
          ? `PoW digest exceeds miningTarget. In manual vault mode, hash using relayerAddress (${onChainBeneficiary}).`
          : 'PoW digest exceeds current miningTarget (challenge may have updated)',
        digest,
        expectedMinerAddress: onChainBeneficiary,
        challengeNumber: info.challengeNumber,
        miningTarget: info.miningTarget.toString(10),
      });
      return;
    }

    const calldata = MINER_IFACE.encodeFunctionData('mineFor', [onChainBeneficiary, nonceBigInt]);

    if (!env.MINER_RELAYER_PRIVATE_KEY) {
      res.json({
        valid: true,
        relayed: false,
        claimMode,
        digest,
        beneficiary,
        nonce: nonceBigInt.toString(10),
        rewardWei: info.currentRewardWei.toString(10),
        rewardHmx: formatEther(info.currentRewardWei),
        contractAddress: poolAddress,
        chainId: env.CHAIN_ID,
        rpcUrl: 'https://rpchimex.duckdns.org/rpc',
        recommendedGasLimit: '250000',
        calldata,
        message: 'PoW solution verified! Sign and broadcast calldata manually from your wallet to claim.',
      });
      return;
    }

    try {
      const result = await enqueueRelayerTask(async () => {
        const provider = new JsonRpcProvider(env.GETH_HTTP_RPC_URL, env.CHAIN_ID, { staticNetwork: true });
        const relayer = new Wallet(env.MINER_RELAYER_PRIVATE_KEY!, provider);
        const contract = new Contract(poolAddress, MINER_IFACE, relayer);
        const tx = await contract.mineFor(onChainBeneficiary, nonceBigInt, { gasLimit: 250_000n });

        if (!useManualVault) {
          return {
            valid: true,
            relayed: true,
            claimMode: 'auto' as const,
            credited: false,
            txHash: tx.hash,
            digest,
            beneficiary,
            nonce: nonceBigInt.toString(10),
            rewardWei: info.currentRewardWei.toString(10),
            rewardHmx: formatEther(info.currentRewardWei),
            contractAddress: poolAddress,
          };
        }

        // Manual claim mode: wait for on-chain confirmation before crediting pending ledger
        const receipt = await tx.wait(1, 30_000);
        if (!receipt || receipt.status !== 1) {
          throw new Error('On-chain mining claim transaction reverted or timed out');
        }

        let rewardPaidWei = info.currentRewardWei;
        for (const log of receipt.logs) {
          if (log.address.toLowerCase() === poolAddress.toLowerCase()) {
            try {
              const parsedLog = MINER_IFACE.parseLog(log);
              if (parsedLog?.name === 'Mined') {
                rewardPaidWei = BigInt(parsedLog.args[2]);
                break;
              }
            } catch {
              // Ignore non-matching logs
            }
          }
        }

        const updated = await query<{
          pending_wei: string;
          claimed_wei: string;
          blocks_mined: string;
        }>(
          `INSERT INTO mining_pending_rewards (address, pending_wei, blocks_mined, updated_at)
           VALUES ($1, $2::numeric, 1, NOW())
           ON CONFLICT (address) DO UPDATE SET
             pending_wei = mining_pending_rewards.pending_wei + EXCLUDED.pending_wei,
             blocks_mined = mining_pending_rewards.blocks_mined + 1,
             updated_at = NOW()
           RETURNING pending_wei::text, claimed_wei::text, blocks_mined::text`,
          [beneficiary.toLowerCase(), rewardPaidWei.toString(10)]
        );

        const row = updated.rows[0];
        const pendingWei = BigInt(row?.pending_wei ?? rewardPaidWei.toString(10));

        return {
          valid: true,
          relayed: true,
          claimMode: 'manual' as const,
          credited: true,
          txHash: tx.hash,
          digest,
          beneficiary,
          nonce: nonceBigInt.toString(10),
          rewardWei: rewardPaidWei.toString(10),
          rewardHmx: formatEther(rewardPaidWei),
          pendingRewardWei: pendingWei.toString(10),
          pendingRewardHmx: formatEther(pendingWei),
          pendingBlocks: row?.blocks_mined ?? '1',
          contractAddress: poolAddress,
          message: `Block mined! +${formatEther(rewardPaidWei)} HMX added to your pending claim balance.`,
        };
      });

      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Relayer broadcast failed';
      res.status(502).json({
        valid: true,
        relayed: false,
        claimMode,
        error: `Relayer broadcast failed: ${message}`,
        digest,
        contractAddress: poolAddress,
        calldata,
      });
    }
  });

  router.post('/claim', submitLimiter, async (req: Request, res: Response) => {
    if (!env.MINER_RELAYER_PRIVATE_KEY) {
      res.status(400).json({
        error: 'Manual pending-balance claims require MINER_RELAYER_PRIVATE_KEY to be configured on the server.',
      });
      return;
    }

    const parsed = ClaimRewardSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid manual claim request', details: parsed.error.flatten() });
      return;
    }

    const beneficiary = getAddress(parsed.data.beneficiary);
    const beneficiaryLower = beneficiary.toLowerCase();
    const { issuedAt, signature } = parsed.data;

    if (Math.abs(Date.now() - issuedAt) > 5 * 60_000) {
      res.status(400).json({ error: 'Claim signature expired; please sign again.' });
      return;
    }

    const prevIssuedAt = lastClaimIssuedAt.get(beneficiaryLower) ?? 0;
    if (issuedAt <= prevIssuedAt) {
      res.status(409).json({ error: 'Replay detected: sign a fresh claim request.' });
      return;
    }

    const amountLabel = parsed.data.amountWei
      ? `${parsed.data.amountWei} wei`
      : parsed.data.amountHmx
        ? `${parsed.data.amountHmx} HMX`
        : 'ALL';

    let recovered: string;
    try {
      recovered = verifyMessage(
        buildMiningClaimSignMessage({
          chainId: env.CHAIN_ID,
          beneficiary,
          amountLabel,
          issuedAt,
        }),
        signature
      );
    } catch {
      res.status(400).json({ error: 'Failed to verify wallet signature for claim.' });
      return;
    }

    if (recovered.toLowerCase() !== beneficiaryLower) {
      res.status(403).json({ error: 'Signature does not match the beneficiary wallet address.' });
      return;
    }

    lastClaimIssuedAt.set(beneficiaryLower, issuedAt);

    let requestedWei: bigint | null = null;
    try {
      if (parsed.data.amountWei) {
        requestedWei = BigInt(parsed.data.amountWei);
      } else if (parsed.data.amountHmx) {
        requestedWei = parseEther(parsed.data.amountHmx);
      }
      if (requestedWei !== null && requestedWei <= 0n) {
        res.status(400).json({ error: 'Claim amount must be greater than 0 HMX' });
        return;
      }
    } catch {
      res.status(400).json({ error: 'Invalid HMX or Wei claim amount' });
      return;
    }

    try {
      const claimResult = await enqueueRelayerTask(async () => {
        return withTransaction(async (client) => {
          const lockRes = await client.query<{ pending_wei: string; claimed_wei: string }>(
            `SELECT pending_wei::text, claimed_wei::text
             FROM mining_pending_rewards
             WHERE address = $1
             FOR UPDATE`,
            [beneficiaryLower]
          );

          const row = lockRes.rows[0];
          const pendingWei = BigInt(row?.pending_wei ?? '0');
          if (pendingWei <= 0n) {
            throw Object.assign(new Error('No pending HMX rewards available to claim for this wallet.'), {
              statusCode: 400,
            });
          }

          const claimWei = requestedWei ?? pendingWei;
          if (claimWei > pendingWei) {
            throw Object.assign(
              new Error(`Requested ${formatEther(claimWei)} HMX exceeds pending balance of ${formatEther(pendingWei)} HMX.`),
              { statusCode: 400 }
            );
          }

          const provider = new JsonRpcProvider(env.GETH_HTTP_RPC_URL, env.CHAIN_ID, { staticNetwork: true });
          const relayer = new Wallet(env.MINER_RELAYER_PRIVATE_KEY!, provider);
          const relayerBal = await provider.getBalance(relayer.address);
          if (relayerBal < claimWei + parseEther('0.0005')) {
            throw Object.assign(
              new Error('Relayer vault balance is temporarily low for gas + payout. Try a smaller amount or contact pool admin.'),
              { statusCode: 503 }
            );
          }

          const updateRes = await client.query<{ pending_wei: string; claimed_wei: string }>(
            `UPDATE mining_pending_rewards
             SET pending_wei = pending_wei - $2::numeric,
                 claimed_wei = claimed_wei + $2::numeric,
                 updated_at = NOW()
             WHERE address = $1
             RETURNING pending_wei::text, claimed_wei::text`,
            [beneficiaryLower, claimWei.toString(10)]
          );

          const tx = await relayer.sendTransaction({
            to: beneficiary,
            value: claimWei,
            gasLimit: 21_000n,
          });

          await client.query(
            `UPDATE mining_pending_rewards
             SET last_claim_tx = $2, updated_at = NOW()
             WHERE address = $1`,
            [beneficiaryLower, tx.hash]
          );

          const nextPending = BigInt(updateRes.rows[0].pending_wei);
          const nextClaimed = BigInt(updateRes.rows[0].claimed_wei);

          return {
            claimed: true,
            txHash: tx.hash,
            beneficiary,
            amountWei: claimWei.toString(10),
            amountHmx: formatEther(claimWei),
            remainingPendingWei: nextPending.toString(10),
            remainingPendingHmx: formatEther(nextPending),
            totalClaimedWei: nextClaimed.toString(10),
            totalClaimedHmx: formatEther(nextClaimed),
          };
        });
      });

      res.json(claimResult);
    } catch (err) {
      const statusCode =
        err && typeof err === 'object' && 'statusCode' in err && typeof err.statusCode === 'number'
          ? err.statusCode
          : 502;
      const message = err instanceof Error ? err.message : 'Manual reward claim failed';
      res.status(statusCode).json({ claimed: false, error: message });
    }
  });

  return router;
}
