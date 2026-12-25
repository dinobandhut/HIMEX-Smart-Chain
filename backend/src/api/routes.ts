import { Router, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { Interface, formatUnits, getAddress, verifyMessage } from 'ethers';
import { z } from 'zod';
import { env } from '../config/env';
import {
  buildGasConfigSignMessage,
  computeGasFeeSnapshot,
  getGasFeeConfig,
  invalidateGasFeeCache,
} from '../config/gasFeeConfig';
import { query } from '../db/pool';
import { gethRpcCall, lighthouseGet, BeaconValidatorEntry } from '../rpc/gethClient';
import { verifyAndStoreContract } from '../verifier/contractVerifier';
import { getHmxMarketPrice } from '../services/marketPrice';
import {
  DASHBOARD_LINK_CATEGORIES,
  buildDashboardLinkAddMessage,
  buildDashboardLinkDeleteMessage,
  ensureDashboardLinksTable,
  isValidDashboardUrl,
  listDashboardLinks,
} from '../config/dashboardLinks';
import {
  COMMUNITY_NODE_TYPES,
  CommunityNodeType,
  assertPublicResolvableHost,
  buildCommunityDistributeMessage,
  buildCommunityNodeDeleteMessage,
  buildCommunityNodeRegisterMessage,
  computePerformanceScore,
  ensureCommunityInfraTables,
  getCommunityBootstrapInfo,
  listCommunityNodesAndPool,
  probeExternalCommunityNode,
  validateCommunityEndpointFormat,
} from '../config/communityInfra';

const AddressParam = z.string().regex(/^0x[0-9a-fA-F]{40}$/, 'Invalid EVM address');
const HashParam = z.string().regex(/^0x[0-9a-fA-F]{64}$/, 'Invalid 32-byte hash');

const ERC20_IFACE = new Interface([
  'function name() view returns (string)',
  'function symbol() view returns (string)',
  'function decimals() view returns (uint8)',
  'function totalSupply() view returns (uint256)',
  'function balanceOf(address owner) view returns (uint256)',
]);

const ERC20_BYTES32_IFACE = new Interface([
  'function name() view returns (bytes32)',
  'function symbol() view returns (bytes32)',
]);

const TRANSFER_TOPIC0 = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';

function decodeBytes32Ascii(rawHex: string): string {
  const clean = rawHex.replace(/^0x/, '');
  let out = '';
  for (let i = 0; i < clean.length; i += 2) {
    const code = Number.parseInt(clean.slice(i, i + 2), 16);
    if (code === 0) break;
    if (code >= 32 && code <= 126) out += String.fromCharCode(code);
  }
  return out.trim();
}

async function callViewHex(to: string, data: string): Promise<string | null> {
  try {
    const res = await gethRpcCall<string>('eth_call', [{ to, data }, 'latest']);
    if (!res || res === '0x') return null;
    return res;
  } catch {
    return null;
  }
}

async function probeErc20Token(
  address: string,
  holderAddress?: string
): Promise<{
  address: string;
  name: string;
  symbol: string;
  decimals: number;
  totalSupplyRaw: string;
  totalSupplyFormatted: string;
  holderBalanceRaw?: string;
  holderBalanceFormatted?: string;
} | null> {
  const code = await gethRpcCall<string>('eth_getCode', [address, 'latest']).catch(() => '0x');
  if (!code || code === '0x') return null;

  const [nameHex, symbolHex, decimalsHex, supplyHex, balHex] = await Promise.all([
    callViewHex(address, ERC20_IFACE.encodeFunctionData('name')),
    callViewHex(address, ERC20_IFACE.encodeFunctionData('symbol')),
    callViewHex(address, ERC20_IFACE.encodeFunctionData('decimals')),
    callViewHex(address, ERC20_IFACE.encodeFunctionData('totalSupply')),
    holderAddress
      ? callViewHex(address, ERC20_IFACE.encodeFunctionData('balanceOf', [holderAddress]))
      : Promise.resolve(null),
  ]);

  if (!supplyHex) return null;

  let totalSupplyBigInt: bigint;
  try {
    totalSupplyBigInt = BigInt(ERC20_IFACE.decodeFunctionResult('totalSupply', supplyHex)[0].toString());
  } catch {
    return null;
  }

  let name = '';
  if (nameHex) {
    try {
      name = String(ERC20_IFACE.decodeFunctionResult('name', nameHex)[0]).trim();
    } catch {
      try {
        name = decodeBytes32Ascii(String(ERC20_BYTES32_IFACE.decodeFunctionResult('name', nameHex)[0]));
      } catch {
        name = '';
      }
    }
  }

  let symbol = '';
  if (symbolHex) {
    try {
      symbol = String(ERC20_IFACE.decodeFunctionResult('symbol', symbolHex)[0]).trim();
    } catch {
      try {
        symbol = decodeBytes32Ascii(String(ERC20_BYTES32_IFACE.decodeFunctionResult('symbol', symbolHex)[0]));
      } catch {
        symbol = '';
      }
    }
  }

  if (!name && !symbol) return null;

  let decimals = 18;
  if (decimalsHex) {
    try {
      decimals = Number(ERC20_IFACE.decodeFunctionResult('decimals', decimalsHex)[0]);
      if (!Number.isFinite(decimals) || decimals < 0 || decimals > 36) decimals = 18;
    } catch {
      decimals = 18;
    }
  }

  let holderBalanceRaw: string | undefined;
  let holderBalanceFormatted: string | undefined;
  if (holderAddress && balHex) {
    try {
      const bal = BigInt(ERC20_IFACE.decodeFunctionResult('balanceOf', balHex)[0].toString());
      holderBalanceRaw = bal.toString(10);
      holderBalanceFormatted = formatUnits(bal, decimals);
    } catch {
      // ignore invalid balanceOf decode
    }
  }

  return {
    address: getAddress(address),
    name: name || symbol || 'Unnamed Token',
    symbol: symbol || 'TOKEN',
    decimals,
    totalSupplyRaw: totalSupplyBigInt.toString(10),
    totalSupplyFormatted: formatUnits(totalSupplyBigInt, decimals),
    holderBalanceRaw,
    holderBalanceFormatted,
  };
}

const VerifyContractSchema = z.object({
  address: AddressParam,
  contractName: z.string().min(1).max(128),
  compilerVersion: z.string().min(1).max(64).default('0.8.24'),
  evmVersion: z.string().min(1).max(32).default('cancun'),
  optimizationUsed: z.boolean().default(true),
  runs: z.number().int().min(0).max(1_000_000).default(200),
  sourceCode: z.string().min(10).max(512_000),
  constructorArgs: z.string().max(16_384).optional().default(''),
});

export function createExplorerRouter(): Router {
  const router = Router();

  router.get('/price', async (_req: Request, res: Response) => {
    const price = await getHmxMarketPrice();
    res.json(price);
  });

  router.get('/stats', async (_req: Request, res: Response) => {
    const [cpRes, valStatsRes, gasHex, gasCfg, marketPrice] = await Promise.all([
      query<{
        latest_indexed_block: string;
        finalized_block: string;
        justified_epoch: string;
        finalized_epoch: string;
        total_txs: string;
        avg_gas_price_wei: string;
        updated_at: string;
      }>('SELECT * FROM chain_checkpoints WHERE id = 1'),
      query<{ active_count: string; total_staked_gwei: string }>(
        `SELECT
           COUNT(*) FILTER (WHERE status LIKE 'active%')::text AS active_count,
           COALESCE(SUM(effective_balance_gwei) FILTER (WHERE status LIKE 'active%'), 0)::text AS total_staked_gwei
         FROM validators`
      ),
      gethRpcCall<string>('eth_gasPrice').catch(() => null),
      getGasFeeConfig(),
      getHmxMarketPrice(),
    ]);

    const cp = cpRes.rows[0];
    const valStats = valStatsRes.rows[0];
    let activeValidators = Number(valStats?.active_count ?? 0);
    let totalStakedGwei = valStats?.total_staked_gwei ?? '0';

    if (activeValidators === 0) {
      const liveVals = await lighthouseGet<{ data: BeaconValidatorEntry[] }>(
        '/eth/v1/beacon/states/head/validators'
      ).catch(() => null);
      if (liveVals?.data?.length) {
        const active = liveVals.data.filter((v) => v.status.startsWith('active'));
        activeValidators = active.length;
        totalStakedGwei = active
          .reduce((sum, v) => sum + BigInt(v.validator.effective_balance || '0'), 0n)
          .toString();
      }
    }

    const upstreamGasWei = gasHex ? BigInt(gasHex) : BigInt(cp?.avg_gas_price_wei ?? '1000000000');
    const configuredGasWei = BigInt(gasCfg.configuredGasPriceWei);
    const effectiveGasWei = configuredGasWei > upstreamGasWei ? configuredGasWei : upstreamGasWei;

    res.json({
      chainName: 'HIMEX Smart Chain',
      symbol: 'HMX',
      chainId: env.CHAIN_ID,
      totalSupplyTata: env.TOTAL_SUPPLY_TATA,
      latestBlock: Number(cp?.latest_indexed_block ?? -1),
      finalizedBlock: Number(cp?.finalized_block ?? 0),
      justifiedEpoch: Number(cp?.justified_epoch ?? 0),
      finalizedEpoch: Number(cp?.finalized_epoch ?? 0),
      totalTransactions: Number(cp?.total_txs ?? 0),
      gasPriceWei: effectiveGasWei.toString(10),
      transferFeeUsdt: gasCfg.transferFeeUsdt,
      hmxPriceUsdt: gasCfg.hmxPriceUsdt,
      hmxMarketPriceUsd: marketPrice.priceUsd,
      hmxPriceSource: marketPrice.source,
      hmxPriceSourceLabel: marketPrice.sourceLabel,
      hmxChange24hPct: marketPrice.change24hPct,
      hmxMarketCapUsd: marketPrice.marketCapUsd,
      hmxLiveMarketFeed: marketPrice.liveMarketFeed,
      hmxPriceUpdatedAt: marketPrice.updatedAt,
      configuredGasPriceWei: gasCfg.configuredGasPriceWei,
      estimatedTransferFeeHmx: gasCfg.estimatedTransferFeeHmx,
      activeValidators,
      totalStakedGwei,
      updatedAt: cp?.updated_at ?? null,
    });
  });

  router.get('/blocks', async (req: Request, res: Response) => {
    const limit = Math.min(50, Math.max(1, Number(req.query.limit ?? 20)));
    const offset = Math.max(0, Number(req.query.offset ?? 0));

    const result = await query(
      `SELECT number, hash, parent_hash, timestamp, miner, gas_used, gas_limit,
              base_fee_per_gas, tx_count, size_bytes, finalized
       FROM blocks
       ORDER BY number DESC
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    );

    res.json({ blocks: result.rows, limit, offset });
  });

  router.get('/blocks/:identifier', async (req: Request, res: Response) => {
    const identifier = String(req.params.identifier ?? '').trim();
    const isHash = /^0x[0-9a-fA-F]{64}$/.test(identifier);
    const isNum = /^\d+$/.test(identifier);

    if (!isHash && !isNum) {
      res.status(400).json({ error: 'Block identifier must be a non-negative integer or 32-byte block hash' });
      return;
    }

    const blockRes = isHash
      ? await query('SELECT * FROM blocks WHERE hash = $1', [identifier.toLowerCase()])
      : await query('SELECT * FROM blocks WHERE number = $1', [Number(identifier)]);

    if (blockRes.rowCount === 0) {
      res.status(404).json({ error: 'Block not found' });
      return;
    }

    const block = blockRes.rows[0];
    const txsRes = await query(
      `SELECT hash, tx_index, from_address, to_address, value_wei, gas_used, effective_gas_price, status, contract_address
       FROM transactions WHERE block_number = $1 ORDER BY tx_index ASC`,
      [block.number]
    );

    res.json({ block, transactions: txsRes.rows });
  });

  router.get('/transactions', async (req: Request, res: Response) => {
    const limit = Math.min(50, Math.max(1, Number(req.query.limit ?? 20)));
    const offset = Math.max(0, Number(req.query.offset ?? 0));

    const result = await query(
      `SELECT hash, block_number, tx_index, from_address, to_address, value_wei,
              gas_used, effective_gas_price, status, contract_address, timestamp
       FROM transactions
       ORDER BY block_number DESC, tx_index DESC
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    );

    res.json({ transactions: result.rows, limit, offset });
  });

  router.get('/transactions/:hash', async (req: Request, res: Response) => {
    const parsed = HashParam.safeParse(req.params.hash);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid transaction hash' });
      return;
    }

    const txHash = parsed.data.toLowerCase();
    const txRes = await query('SELECT * FROM transactions WHERE hash = $1', [txHash]);
    if (txRes.rowCount === 0) {
      res.status(404).json({ error: 'Transaction not found' });
      return;
    }

    const logsRes = await query(
      'SELECT log_index, address, topic0, topic1, topic2, topic3, data FROM event_logs WHERE tx_hash = $1 ORDER BY log_index ASC',
      [txHash]
    );

    res.json({ transaction: txRes.rows[0], logs: logsRes.rows });
  });

  router.get('/address/:address', async (req: Request, res: Response) => {
    const parsed = AddressParam.safeParse(req.params.address);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid address format' });
      return;
    }

    const address = parsed.data.toLowerCase();
    const [addrRes, txsRes, contractRes, liveBalHex, liveNonceHex, liveCodeHex] = await Promise.all([
      query('SELECT * FROM addresses WHERE address = $1', [address]),
      query(
        `SELECT hash, block_number, from_address, to_address, value_wei, gas_used, effective_gas_price, status, timestamp
         FROM transactions
         WHERE from_address = $1 OR to_address = $1
         ORDER BY block_number DESC, tx_index DESC
         LIMIT 50`,
        [address]
      ),
      query('SELECT address, name, compiler_version, evm_version, optimization_used, runs, abi, verified_at FROM verified_contracts WHERE address = $1', [
        address,
      ]),
      gethRpcCall<string>('eth_getBalance', [address, 'latest']).catch(() => null),
      gethRpcCall<string>('eth_getTransactionCount', [address, 'latest']).catch(() => null),
      gethRpcCall<string>('eth_getCode', [address, 'latest']).catch(() => null),
    ]);

    const dbRow = addrRes.rows[0];
    const balanceWei = liveBalHex ? BigInt(liveBalHex).toString(10) : dbRow?.balance_wei ?? '0';
    const txCount = liveNonceHex ? Number(BigInt(liveNonceHex)) : Number(dbRow?.tx_count ?? 0);
    const isContract = liveCodeHex ? liveCodeHex !== '0x' : Boolean(dbRow?.is_contract);

    res.json({
      address,
      balanceWei,
      txCount,
      isContract,
      verifiedContract: contractRes.rows[0] ?? null,
      transactions: txsRes.rows,
    });
  });

  router.get('/contracts', async (_req: Request, res: Response) => {
    const result = await query(
      `SELECT address, name, compiler_version, evm_version, optimization_used, runs, bytecode_hash, verified_at
       FROM verified_contracts
       ORDER BY verified_at DESC
       LIMIT 100`
    );
    res.json({ contracts: result.rows });
  });

  router.get('/contracts/:address', async (req: Request, res: Response) => {
    const parsed = AddressParam.safeParse(req.params.address);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid contract address' });
      return;
    }

    const result = await query('SELECT * FROM verified_contracts WHERE address = $1', [
      parsed.data.toLowerCase(),
    ]);
    if (result.rowCount === 0) {
      res.status(404).json({ error: 'Verified contract not found' });
      return;
    }

    res.json({ contract: result.rows[0] });
  });

  const verifyLimiter = rateLimit({
    windowMs: 60_000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many contract verification requests; please wait a minute.' },
  });

  router.post('/contracts/verify', verifyLimiter, async (req: Request, res: Response) => {
    const parsed = VerifyContractSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid verification payload', details: parsed.error.flatten() });
      return;
    }

    try {
      const verified = await verifyAndStoreContract(parsed.data);
      res.json({ status: 'verified', contract: verified });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Contract verification failed';
      res.status(400).json({ error: msg });
    }
  });

  // Owner-restricted full registry of ERC-20 tokens created on HIMEX Smart Chain
  router.get('/tokens', async (req: Request, res: Response) => {
    const requester = String(req.header('x-wallet-address') ?? req.query.owner ?? '').trim().toLowerCase();
    if (!requester || requester !== env.OWNER_ADDRESS.toLowerCase()) {
      res.status(403).json({
        error: 'Owner wallet permission required to view all tokens created on the blockchain.',
      });
      return;
    }

    const candidatesRes = await query<{ addr: string }>(
      `SELECT DISTINCT LOWER(addr) AS addr FROM (
         SELECT address AS addr FROM addresses WHERE is_contract = TRUE
         UNION
         SELECT contract_address AS addr FROM transactions WHERE contract_address IS NOT NULL
         UNION
         SELECT address AS addr FROM verified_contracts
         UNION
         SELECT address AS addr FROM event_logs WHERE topic0 = $1
       ) AS c
       LIMIT 300`,
      [TRANSFER_TOPIC0]
    );

    const probed = await Promise.all(
      candidatesRes.rows.map((row) => probeErc20Token(row.addr))
    );
    const tokens = probed.filter((t): t is NonNullable<typeof t> => t !== null);

    res.json({ count: tokens.length, tokens });
  });

  // Public wallet-address token holdings search (returns only tokens held by that specific wallet address)
  router.get('/tokens/holder/:address', async (req: Request, res: Response) => {
    const parsed = AddressParam.safeParse(req.params.address);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid wallet address' });
      return;
    }

    const holderLower = parsed.data.toLowerCase();
    const paddedTopic = '0x000000000000000000000000' + holderLower.slice(2);

    const candidatesRes = await query<{ addr: string }>(
      `SELECT DISTINCT LOWER(addr) AS addr FROM (
         SELECT address AS addr FROM event_logs
         WHERE topic0 = $1 AND (topic1 = $2 OR topic2 = $2)
         UNION
         SELECT address AS addr FROM verified_contracts
       ) AS c
       LIMIT 200`,
      [TRANSFER_TOPIC0, paddedTopic]
    );

    const probed = await Promise.all(
      candidatesRes.rows.map((row) => probeErc20Token(row.addr, holderLower))
    );
    const heldTokens = probed.filter(
      (t): t is NonNullable<typeof t> =>
        t !== null && Boolean(t.holderBalanceRaw) && BigInt(t.holderBalanceRaw!) > 0n
    );

    res.json({ address: getAddress(holderLower), count: heldTokens.length, tokens: heldTokens });
  });

  // Public single-contract ERC-20 token search by contract address
  router.get('/tokens/:address', async (req: Request, res: Response) => {
    const parsed = AddressParam.safeParse(req.params.address);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid token contract address' });
      return;
    }

    const holderRaw = String(req.query.holder ?? '').trim();
    const holder = /^0x[0-9a-fA-F]{40}$/.test(holderRaw) ? holderRaw.toLowerCase() : undefined;

    const token = await probeErc20Token(parsed.data.toLowerCase(), holder);
    if (!token) {
      res.status(404).json({ error: 'No ERC-20 token contract found at this address' });
      return;
    }

    res.json({ token });
  });

  // Public auto-discovery of the official owner-deployed HimexValidatorDelegation contract
  router.get('/delegation-vault', async (_req: Request, res: Response) => {
    const ownerLower = env.OWNER_ADDRESS.toLowerCase();
    const deployedRes = await query<{ contract_address: string }>(
      `SELECT contract_address
       FROM transactions
       WHERE from_address = $1
         AND contract_address IS NOT NULL
         AND status = 1
       ORDER BY block_number DESC, tx_index DESC
       LIMIT 25`,
      [ownerLower]
    );

    const vaultIface = new Interface([
      'function owner() view returns (address)',
      'function aprBps() view returns (uint256)',
      'function renewalTermSeconds() view returns (uint256)',
      'function rewardReserveWei() view returns (uint256)',
    ]);

    for (const row of deployedRes.rows) {
      const addr = row.contract_address;
      const [ownerHex, aprHex, termHex, reserveHex] = await Promise.all([
        callViewHex(addr, vaultIface.encodeFunctionData('owner')),
        callViewHex(addr, vaultIface.encodeFunctionData('aprBps')),
        callViewHex(addr, vaultIface.encodeFunctionData('renewalTermSeconds')),
        callViewHex(addr, vaultIface.encodeFunctionData('rewardReserveWei')),
      ]);

      if (ownerHex && aprHex && termHex && reserveHex) {
        try {
          const contractOwner = String(vaultIface.decodeFunctionResult('owner', ownerHex)[0]).toLowerCase();
          if (contractOwner === ownerLower) {
            res.json({
              address: getAddress(addr),
              owner: getAddress(contractOwner),
              aprBps: Number(vaultIface.decodeFunctionResult('aprBps', aprHex)[0]),
              rewardReserveWei: String(vaultIface.decodeFunctionResult('rewardReserveWei', reserveHex)[0]),
            });
            return;
          }
        } catch {
          // Not a HimexValidatorDelegation contract; check next candidate
        }
      }
    }

    res.json({ address: null });
  });

  // Public auto-discovery of the official owner-deployed HimexPublicValidatorRegistry contract
  router.get('/public-validator-registry', async (_req: Request, res: Response) => {
    const ownerLower = env.OWNER_ADDRESS.toLowerCase();
    const deployedRes = await query<{ contract_address: string }>(
      `SELECT contract_address
       FROM transactions
       WHERE from_address = $1
         AND contract_address IS NOT NULL
         AND status = 1
       ORDER BY block_number DESC, tx_index DESC
       LIMIT 25`,
      [ownerLower]
    );

    const regIface = new Interface([
      'function owner() view returns (address)',
      'function requiredBondUsdt8() view returns (uint256)',
      'function hmxPriceUsd8() view returns (uint256)',
      'function requiredStakeWei() view returns (uint256)',
    ]);

    for (const row of deployedRes.rows) {
      const addr = row.contract_address;
      const [ownerHex, bondHex, priceHex, reqWeiHex] = await Promise.all([
        callViewHex(addr, regIface.encodeFunctionData('owner')),
        callViewHex(addr, regIface.encodeFunctionData('requiredBondUsdt8')),
        callViewHex(addr, regIface.encodeFunctionData('hmxPriceUsd8')),
        callViewHex(addr, regIface.encodeFunctionData('requiredStakeWei')),
      ]);

      if (ownerHex && bondHex && priceHex && reqWeiHex) {
        try {
          const contractOwner = String(regIface.decodeFunctionResult('owner', ownerHex)[0]).toLowerCase();
          if (contractOwner === ownerLower) {
            res.json({
              address: getAddress(addr),
              owner: getAddress(contractOwner),
              requiredBondUsdt8: String(regIface.decodeFunctionResult('requiredBondUsdt8', bondHex)[0]),
              hmxPriceUsd8: String(regIface.decodeFunctionResult('hmxPriceUsd8', priceHex)[0]),
              requiredStakeWei: String(regIface.decodeFunctionResult('requiredStakeWei', reqWeiHex)[0]),
            });
            return;
          }
        } catch {
          // Not a HimexPublicValidatorRegistry contract; check next candidate
        }
      }
    }

    res.json({ address: null });
  });

  router.get('/validators', async (_req: Request, res: Response) => {
    const result = await query(
      `SELECT validator_index, pubkey, withdrawal_credentials, effective_balance_gwei,
              balance_gwei, status, slashed, activation_epoch, exit_epoch, updated_at
       FROM validators
       ORDER BY validator_index ASC
       LIMIT 500`
    );

    if (result.rows.length > 0) {
      res.json({ validators: result.rows });
      return;
    }

    const liveVals = await lighthouseGet<{ data: BeaconValidatorEntry[] }>(
      '/eth/v1/beacon/states/head/validators'
    ).catch(() => null);

    const fallbackRows = (liveVals?.data ?? []).slice(0, 500).map((v) => ({
      validator_index: String(v.index),
      pubkey: v.validator.pubkey.toLowerCase(),
      withdrawal_credentials: v.validator.withdrawal_credentials.toLowerCase(),
      effective_balance_gwei: String(v.validator.effective_balance),
      balance_gwei: String(v.balance),
      status: v.status,
      slashed: Boolean(v.validator.slashed),
      activation_epoch: String(v.validator.activation_epoch),
      exit_epoch: String(v.validator.exit_epoch),
      updated_at: new Date().toISOString(),
    }));

    res.json({ validators: fallbackRows });
  });

  router.get('/gas', async (_req: Request, res: Response) => {
    const [gasHex, recentBlocks, gasCfg] = await Promise.all([
      gethRpcCall<string>('eth_gasPrice').catch(() => null),
      query<{ number: string; base_fee_per_gas: string; gas_used: string; gas_limit: string; timestamp: string }>(
        'SELECT number, base_fee_per_gas, gas_used, gas_limit, timestamp FROM blocks ORDER BY number DESC LIMIT 20'
      ),
      getGasFeeConfig(),
    ]);

    const upstreamGasWei = gasHex
      ? BigInt(gasHex)
      : BigInt(recentBlocks.rows[0]?.base_fee_per_gas ?? '1000000000');
    const configuredGasWei = BigInt(gasCfg.configuredGasPriceWei);
    const effectiveGasWei = configuredGasWei > upstreamGasWei ? configuredGasWei : upstreamGasWei;

    res.json({
      gasPriceWei: effectiveGasWei.toString(10),
      ...gasCfg,
      ownerAddress: getAddress(env.OWNER_ADDRESS),
      recentBlocks: recentBlocks.rows,
    });
  });

  const UpdateGasConfigSchema = z.object({
    transferFeeUsdt: z.string().regex(/^\d+(\.\d{1,6})?$/, 'transferFeeUsdt must be a valid decimal up to 6 decimals'),
    hmxPriceUsdt: z.string().regex(/^\d+(\.\d{1,8})?$/, 'hmxPriceUsdt must be a valid decimal up to 8 decimals'),
    issuedAt: z.number().int().positive(),
    signature: z.string().regex(/^0x[0-9a-fA-F]{130}$/, 'Invalid EIP-191 signature'),
  });

  const gasConfigLimiter = rateLimit({
    windowMs: 60_000,
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many gas configuration updates; please wait a minute.' },
  });
  let lastGasConfigIssuedAt = 0;

  router.post('/gas/config', gasConfigLimiter, async (req: Request, res: Response) => {
    const parsed = UpdateGasConfigSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid gas fee config payload', details: parsed.error.flatten() });
      return;
    }

    const { transferFeeUsdt, hmxPriceUsdt, issuedAt, signature } = parsed.data;
    const feeNum = Number(transferFeeUsdt);
    const priceNum = Number(hmxPriceUsdt);
    if (!Number.isFinite(feeNum) || feeNum < 0 || feeNum > 1000) {
      res.status(400).json({ error: 'Coin transfer gas fee in USDT must be between 0 and 1000' });
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum <= 0 || priceNum > 1_000_000) {
      res.status(400).json({ error: 'HMX price in USDT must be greater than 0 and <= 1,000,000' });
      return;
    }
    if (Math.abs(Date.now() - issuedAt) > 5 * 60_000) {
      res.status(400).json({ error: 'Signature timestamp expired; please sign again.' });
      return;
    }
    if (issuedAt <= lastGasConfigIssuedAt) {
      res.status(409).json({ error: 'Replay detected: please sign a new gas fee update.' });
      return;
    }

    const message = buildGasConfigSignMessage({
      chainId: env.CHAIN_ID,
      transferFeeUsdt,
      hmxPriceUsdt,
      issuedAt,
    });

    let recovered: string;
    try {
      recovered = verifyMessage(message, signature);
    } catch {
      res.status(400).json({ error: 'Failed to verify owner wallet signature' });
      return;
    }

    if (recovered.toLowerCase() !== env.OWNER_ADDRESS.toLowerCase()) {
      res.status(403).json({
        error: `Only the owner wallet (${getAddress(env.OWNER_ADDRESS)}) can edit the coin transfer gas fee.`,
      });
      return;
    }

    lastGasConfigIssuedAt = issuedAt;

    const ownerChecksum = getAddress(env.OWNER_ADDRESS);
    const upserted = await query<{
      transfer_fee_usdt: string;
      hmx_price_usdt: string;
      updated_by: string | null;
      updated_at: string;
    }>(
      `INSERT INTO chain_gas_config (id, transfer_fee_usdt, hmx_price_usdt, updated_by, updated_at)
       VALUES (1, $1::numeric, $2::numeric, $3, NOW())
       ON CONFLICT (id) DO UPDATE SET
         transfer_fee_usdt = EXCLUDED.transfer_fee_usdt,
         hmx_price_usdt = EXCLUDED.hmx_price_usdt,
         updated_by = EXCLUDED.updated_by,
         updated_at = NOW()
       RETURNING transfer_fee_usdt::text, hmx_price_usdt::text, updated_by, updated_at::text`,
      [transferFeeUsdt, hmxPriceUsdt, ownerChecksum]
    );

    const row = upserted.rows[0];
    const snapshot = computeGasFeeSnapshot(
      row.transfer_fee_usdt,
      row.hmx_price_usdt,
      row.updated_by,
      row.updated_at
    );
    invalidateGasFeeCache(snapshot);

    res.json({
      updated: true,
      ownerAddress: ownerChecksum,
      ...snapshot,
    });
  });

  const dashboardLinksLimiter = rateLimit({
    windowMs: 60_000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many dashboard URL updates; please wait a minute.' },
  });
  let lastDashboardLinkIssuedAt = 0;

  const AddDashboardLinkSchema = z.object({
    label: z.string().trim().min(1, 'Label is required').max(80, 'Label max 80 chars'),
    url: z.string().trim().min(1, 'URL is required').max(500, 'URL max 500 chars'),
    note: z.string().trim().max(200, 'Note max 200 chars').optional().default(''),
    category: z.enum(DASHBOARD_LINK_CATEGORIES).optional().default('official'),
    issuedAt: z.number().int().positive(),
    signature: z.string().regex(/^0x[0-9a-fA-F]{130}$/, 'Invalid EIP-191 signature'),
  });

  const DeleteDashboardLinkSchema = z.object({
    issuedAt: z.number().int().positive(),
    signature: z.string().regex(/^0x[0-9a-fA-F]{130}$/, 'Invalid EIP-191 signature'),
  });

  router.get('/dashboard/links', async (_req: Request, res: Response) => {
    try {
      const links = await listDashboardLinks();
      res.json({
        ownerAddress: getAddress(env.OWNER_ADDRESS),
        links,
      });
    } catch (err) {
      console.error('[dashboard/links] GET error:', err);
      res.status(500).json({ error: 'Unable to load dashboard URLs' });
    }
  });

  router.post('/dashboard/links', dashboardLinksLimiter, async (req: Request, res: Response) => {
    const parsed = AddDashboardLinkSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid dashboard URL payload', details: parsed.error.flatten() });
      return;
    }

    const { label, url, note, category, issuedAt, signature } = parsed.data;
    if (!isValidDashboardUrl(url)) {
      res.status(400).json({ error: 'URL must start with https://, http://, or ipfs://' });
      return;
    }
    if (Math.abs(Date.now() - issuedAt) > 5 * 60_000) {
      res.status(400).json({ error: 'Signature timestamp expired; please sign again.' });
      return;
    }
    if (issuedAt <= lastDashboardLinkIssuedAt) {
      res.status(409).json({ error: 'Replay detected: please sign a new request.' });
      return;
    }

    const message = buildDashboardLinkAddMessage({
      chainId: env.CHAIN_ID,
      label,
      url,
      category,
      issuedAt,
    });

    let recovered: string;
    try {
      recovered = verifyMessage(message, signature);
    } catch {
      res.status(400).json({ error: 'Failed to verify owner wallet signature' });
      return;
    }

    if (recovered.toLowerCase() !== env.OWNER_ADDRESS.toLowerCase()) {
      res.status(403).json({ error: 'Only the owner wallet can add dashboard URLs.' });
      return;
    }

    lastDashboardLinkIssuedAt = issuedAt;
    const ownerChecksum = getAddress(env.OWNER_ADDRESS);

    await ensureDashboardLinksTable();
    const inserted = await query<{
      id: string;
      label: string;
      url: string;
      note: string;
      category: string;
      created_by: string;
      created_at: string;
    }>(
      `INSERT INTO dashboard_links (label, url, note, category, created_by)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id::text, label, url, note, category, created_by, created_at::text`,
      [label, url, note ?? '', category, ownerChecksum]
    );

    const row = inserted.rows[0];
    res.status(201).json({
      link: {
        id: row.id,
        label: row.label,
        url: row.url,
        note: row.note,
        category: row.category,
        createdBy: row.created_by,
        createdAt: row.created_at,
      },
    });
  });

  router.delete('/dashboard/links/:id', dashboardLinksLimiter, async (req: Request, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    if (!/^\d+$/.test(id)) {
      res.status(400).json({ error: 'Invalid link ID' });
      return;
    }

    const parsed = DeleteDashboardLinkSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid signature payload' });
      return;
    }

    const { issuedAt, signature } = parsed.data;
    if (Math.abs(Date.now() - issuedAt) > 5 * 60_000) {
      res.status(400).json({ error: 'Signature timestamp expired; please sign again.' });
      return;
    }
    if (issuedAt <= lastDashboardLinkIssuedAt) {
      res.status(409).json({ error: 'Replay detected: please sign a new request.' });
      return;
    }

    const message = buildDashboardLinkDeleteMessage({
      chainId: env.CHAIN_ID,
      id,
      issuedAt,
    });

    let recovered: string;
    try {
      recovered = verifyMessage(message, signature);
    } catch {
      res.status(400).json({ error: 'Failed to verify owner wallet signature' });
      return;
    }

    if (recovered.toLowerCase() !== env.OWNER_ADDRESS.toLowerCase()) {
      res.status(403).json({ error: 'Only the owner wallet can remove dashboard URLs.' });
      return;
    }

    lastDashboardLinkIssuedAt = issuedAt;
    await ensureDashboardLinksTable();
    const deleted = await query('DELETE FROM dashboard_links WHERE id = $1::bigint RETURNING id::text', [id]);
    if ((deleted.rowCount ?? 0) === 0) {
      res.status(404).json({ error: 'Dashboard URL not found' });
      return;
    }

    res.json({ deleted: true, id });
  });

  const communityLimiter = rateLimit({
    windowMs: 60_000,
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many community infrastructure requests; please wait a minute.' },
  });
  const lastCommunityIssuedAtByAddr = new Map<string, number>();

  const RegisterCommunityNodeSchema = z.object({
    nodeType: z.enum(COMMUNITY_NODE_TYPES),
    label: z.string().trim().min(2, 'Label must be at least 2 chars').max(80, 'Label max 80 chars'),
    endpointUrl: z.string().trim().min(8).max(300),
    operatorAddress: AddressParam,
    region: z.string().trim().min(2).max(64).optional().default('Global'),
    pqPublicKeyHash: z
      .string()
      .trim()
      .regex(/^0x[0-9a-fA-F]{64}$/, 'Invalid 32-byte post-quantum public key hash')
      .optional()
      .or(z.literal('')),
    issuedAt: z.number().int().positive(),
    signature: z.string().regex(/^0x[0-9a-fA-F]{130}$/, 'Invalid EIP-191 signature'),
  });

  const CommunitySignedActionSchema = z.object({
    issuedAt: z.number().int().positive(),
    signature: z.string().regex(/^0x[0-9a-fA-F]{130}$/, 'Invalid EIP-191 signature'),
  });

  const DistributeCommunityPoolSchema = z.object({
    amountHmx: z.string().regex(/^\d+(\.\d{1,6})?$/, 'Enter a valid HMX amount (up to 6 decimals)'),
    issuedAt: z.number().int().positive(),
    signature: z.string().regex(/^0x[0-9a-fA-F]{130}$/, 'Invalid EIP-191 signature'),
  });

  router.get('/community-nodes/bootstrap', async (_req: Request, res: Response) => {
    try {
      const info = await getCommunityBootstrapInfo({
        chainId: env.CHAIN_ID,
        gethRpcUrl: env.GETH_HTTP_RPC_URL,
        beaconApiUrl: env.LIGHTHOUSE_BEACON_API_URL,
      });
      res.json(info);
    } catch (err) {
      console.error('[community-nodes] bootstrap error:', err);
      res.status(500).json({ error: 'Unable to load community bootstrap details' });
    }
  });

  router.get('/community-nodes', async (_req: Request, res: Response) => {
    try {
      const data = await listCommunityNodesAndPool();
      res.json({
        ownerAddress: getAddress(env.OWNER_ADDRESS),
        ...data,
      });
    } catch (err) {
      console.error('[community-nodes] GET error:', err);
      res.status(500).json({ error: 'Unable to load community infrastructure registry' });
    }
  });

  router.post('/community-nodes', communityLimiter, async (req: Request, res: Response) => {
    const parsed = RegisterCommunityNodeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid node registration payload', details: parsed.error.flatten() });
      return;
    }

    const { nodeType, label, endpointUrl, operatorAddress, region, pqPublicKeyHash, issuedAt, signature } = parsed.data;
    const operatorLower = operatorAddress.toLowerCase();

    if (operatorLower === env.OWNER_ADDRESS.toLowerCase()) {
      res.status(403).json({
        error: 'Owner wallet cannot register servers in the 3B Community Infrastructure reward pool (reserved for external community operators).',
      });
      return;
    }

    const formatCheck = validateCommunityEndpointFormat(endpointUrl);
    if (!formatCheck.ok) {
      res.status(400).json({ error: formatCheck.error });
      return;
    }

    const dnsErr = await assertPublicResolvableHost(formatCheck.hostname);
    if (dnsErr) {
      res.status(400).json({ error: dnsErr });
      return;
    }

    if (Math.abs(Date.now() - issuedAt) > 5 * 60_000) {
      res.status(400).json({ error: 'Signature timestamp expired; please sign again.' });
      return;
    }
    const lastIssued = lastCommunityIssuedAtByAddr.get(operatorLower) ?? 0;
    if (issuedAt <= lastIssued) {
      res.status(409).json({ error: 'Replay detected: please sign a new registration.' });
      return;
    }

    const message = buildCommunityNodeRegisterMessage({
      chainId: env.CHAIN_ID,
      nodeType,
      label,
      endpointUrl: formatCheck.normalized,
      operatorAddress: operatorLower,
      issuedAt,
    });

    let recovered: string;
    try {
      recovered = verifyMessage(message, signature);
    } catch {
      res.status(400).json({ error: 'Failed to verify operator wallet signature' });
      return;
    }

    if (recovered.toLowerCase() !== operatorLower) {
      res.status(403).json({ error: 'Signature does not match the specified operator wallet address.' });
      return;
    }

    lastCommunityIssuedAtByAddr.set(operatorLower, issuedAt);
    await ensureCommunityInfraTables();

    const cpRes = await query<{ latest_indexed_block: string }>('SELECT latest_indexed_block::text FROM chain_checkpoints WHERE id = 1').catch(() => ({ rows: [] }));
    const refBlock = Number(cpRes.rows[0]?.latest_indexed_block ?? 0);
    const probe = await probeExternalCommunityNode({
      endpointUrl: formatCheck.normalized,
      nodeType,
      expectedChainId: env.CHAIN_ID,
      referenceBlock: refBlock,
      referenceAddress: env.OWNER_ADDRESS,
    });

    const totalChecks = 1;
    const passedChecks = probe.ok ? 1 : 0;
    const uptimePct = probe.ok ? 100 : 0;
    const performanceScore = computePerformanceScore({
      uptimePct,
      syncStatus: probe.syncStatus,
      latencyMs: probe.latencyMs,
      servedRequests: probe.ok ? 1 : 0,
    });

    try {
      const inserted = await query<{ id: string }>(
        `INSERT INTO community_nodes (
           node_type, label, endpoint_url, operator_address, region, pq_pubkey_hash,
           sync_status, uptime_pct, latency_ms, synced_block, served_requests,
           total_checks, passed_checks, performance_score, last_checked_at
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, NOW())
         RETURNING id::text`,
        [
          nodeType,
          label,
          formatCheck.normalized,
          getAddress(operatorLower),
          region,
          pqPublicKeyHash ? pqPublicKeyHash.toLowerCase() : null,
          probe.syncStatus,
          uptimePct,
          probe.latencyMs,
          probe.syncedBlock,
          probe.ok ? 1 : 0,
          totalChecks,
          passedChecks,
          performanceScore,
        ]
      );
      const data = await listCommunityNodesAndPool();
      const created = data.nodes.find((n) => n.id === inserted.rows[0]?.id) ?? null;
      res.status(201).json({ node: created, probeDetail: probe.detail, pool: data.pool });
    } catch (err: unknown) {
      const pgErr = err as { code?: string };
      if (pgErr?.code === '23505') {
        res.status(409).json({ error: 'This endpoint URL is already registered.' });
        return;
      }
      console.error('[community-nodes] POST error:', err);
      res.status(500).json({ error: 'Failed to register community node' });
    }
  });

  router.post('/community-nodes/:id/probe', communityLimiter, async (req: Request, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    if (!/^\d+$/.test(id)) {
      res.status(400).json({ error: 'Invalid node ID' });
      return;
    }
    await ensureCommunityInfraTables();
    const existing = await query<{
      id: string;
      node_type: string;
      endpoint_url: string;
      total_checks: number;
      passed_checks: number;
      served_requests: string;
    }>('SELECT id::text, node_type, endpoint_url, total_checks, passed_checks, served_requests::text FROM community_nodes WHERE id = $1::bigint', [id]);

    if (existing.rowCount === 0) {
      res.status(404).json({ error: 'Community node not found' });
      return;
    }
    const row = existing.rows[0];
    const cpRes = await query<{ latest_indexed_block: string }>('SELECT latest_indexed_block::text FROM chain_checkpoints WHERE id = 1').catch(() => ({ rows: [] }));
    const refBlock = Number(cpRes.rows[0]?.latest_indexed_block ?? 0);

    const probe = await probeExternalCommunityNode({
      endpointUrl: row.endpoint_url,
      nodeType: row.node_type as CommunityNodeType,
      expectedChainId: env.CHAIN_ID,
      referenceBlock: refBlock,
      referenceAddress: env.OWNER_ADDRESS,
    });

    const totalChecks = Number(row.total_checks) + 1;
    const passedChecks = Number(row.passed_checks) + (probe.ok ? 1 : 0);
    const servedRequests = Number(row.served_requests) + (probe.ok ? 1 : 0);
    const uptimePct = Math.round((passedChecks / totalChecks) * 10000) / 100;
    const performanceScore = computePerformanceScore({
      uptimePct,
      syncStatus: probe.syncStatus,
      latencyMs: probe.latencyMs,
      servedRequests,
    });

    await query(
      `UPDATE community_nodes
       SET sync_status = $1, uptime_pct = $2, latency_ms = $3, synced_block = $4,
           served_requests = $5, total_checks = $6, passed_checks = $7,
           performance_score = $8, last_checked_at = NOW()
       WHERE id = $9::bigint`,
      [probe.syncStatus, uptimePct, probe.latencyMs, probe.syncedBlock, servedRequests, totalChecks, passedChecks, performanceScore, id]
    );

    const data = await listCommunityNodesAndPool();
    res.json({
      probeDetail: probe.detail,
      node: data.nodes.find((n) => n.id === id) ?? null,
      pool: data.pool,
    });
  });

  router.delete('/community-nodes/:id', communityLimiter, async (req: Request, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    if (!/^\d+$/.test(id)) {
      res.status(400).json({ error: 'Invalid node ID' });
      return;
    }
    const parsed = CommunitySignedActionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid signature payload' });
      return;
    }
    const { issuedAt, signature } = parsed.data;
    if (Math.abs(Date.now() - issuedAt) > 5 * 60_000) {
      res.status(400).json({ error: 'Signature timestamp expired; please sign again.' });
      return;
    }

    await ensureCommunityInfraTables();
    const existing = await query<{ operator_address: string }>('SELECT operator_address FROM community_nodes WHERE id = $1::bigint', [id]);
    if (existing.rowCount === 0) {
      res.status(404).json({ error: 'Community node not found' });
      return;
    }

    const message = buildCommunityNodeDeleteMessage({ chainId: env.CHAIN_ID, id, issuedAt });
    let recovered: string;
    try {
      recovered = verifyMessage(message, signature).toLowerCase();
    } catch {
      res.status(400).json({ error: 'Failed to verify wallet signature' });
      return;
    }

    const lastIssued = lastCommunityIssuedAtByAddr.get(recovered) ?? 0;
    if (issuedAt <= lastIssued) {
      res.status(409).json({ error: 'Replay detected: please sign a new request.' });
      return;
    }

    const isOwner = recovered === env.OWNER_ADDRESS.toLowerCase();
    const isOperator = recovered === existing.rows[0].operator_address.toLowerCase();
    if (!isOwner && !isOperator) {
      res.status(403).json({ error: 'Only the node operator or chain owner can remove this node.' });
      return;
    }

    lastCommunityIssuedAtByAddr.set(recovered, issuedAt);
    await query('DELETE FROM community_nodes WHERE id = $1::bigint', [id]);
    res.json({ deleted: true, id });
  });

  router.post('/community-nodes/distribute', communityLimiter, async (req: Request, res: Response) => {
    const parsed = DistributeCommunityPoolSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid distribution payload', details: parsed.error.flatten() });
      return;
    }
    const { amountHmx, issuedAt, signature } = parsed.data;
    const requestedAmount = Number(amountHmx);
    if (!Number.isFinite(requestedAmount) || requestedAmount <= 0) {
      res.status(400).json({ error: 'Distribution amount must be greater than 0 HMX.' });
      return;
    }
    if (Math.abs(Date.now() - issuedAt) > 5 * 60_000) {
      res.status(400).json({ error: 'Signature timestamp expired; please sign again.' });
      return;
    }
    const ownerLower = env.OWNER_ADDRESS.toLowerCase();
    const lastIssued = lastCommunityIssuedAtByAddr.get(ownerLower) ?? 0;
    if (issuedAt <= lastIssued) {
      res.status(409).json({ error: 'Replay detected: please sign a new distribution.' });
      return;
    }

    const message = buildCommunityDistributeMessage({ chainId: env.CHAIN_ID, amountHmx, issuedAt });
    let recovered: string;
    try {
      recovered = verifyMessage(message, signature).toLowerCase();
    } catch {
      res.status(400).json({ error: 'Failed to verify owner wallet signature' });
      return;
    }
    if (recovered !== ownerLower) {
      res.status(403).json({ error: 'Only the owner wallet can record community reward pool distributions.' });
      return;
    }

    lastCommunityIssuedAtByAddr.set(ownerLower, issuedAt);
    const snapshot = await listCommunityNodesAndPool();
    if (requestedAmount > snapshot.pool.remainingHmx) {
      res.status(400).json({
        error: `Amount exceeds remaining 3B Community Infrastructure pool (${snapshot.pool.remainingHmx.toLocaleString('en-US', { maximumFractionDigits: 2 })} HMX left).`,
      });
      return;
    }

    const eligible = snapshot.nodes.filter((n) => n.syncStatus === 'synced' && n.performanceScore > 0);
    if (eligible.length === 0) {
      res.status(400).json({ error: 'No synced community nodes are currently eligible to receive rewards.' });
      return;
    }

    const totalScore = eligible.reduce((acc, n) => acc + n.performanceScore, 0);
    for (const node of eligible) {
      const share = (requestedAmount * node.performanceScore) / totalScore;
      await query(
        'UPDATE community_nodes SET total_rewarded_hmx = total_rewarded_hmx + $1::numeric WHERE id = $2::bigint',
        [share.toFixed(8), node.id]
      );
    }

    await query(
      'UPDATE community_infra_pool_state SET distributed_hmx = distributed_hmx + $1::numeric, updated_at = NOW() WHERE id = 1',
      [requestedAmount.toFixed(8)]
    );

    const updated = await listCommunityNodesAndPool();
    res.json({ distributedHmx: requestedAmount, eligibleCount: eligible.length, ...updated });
  });

  router.get('/search', async (req: Request, res: Response) => {
    const q = String(req.query.q ?? '').trim();
    if (!q) {
      res.status(400).json({ error: 'Missing query parameter q' });
      return;
    }

    if (/^\d+$/.test(q)) {
      res.json({ type: 'block', target: `/blocks/${q}` });
      return;
    }

    if (/^0x[0-9a-fA-F]{40}$/.test(q)) {
      res.json({ type: 'address', target: `/address/${q.toLowerCase()}` });
      return;
    }

    if (/^0x[0-9a-fA-F]{64}$/.test(q)) {
      const txMatch = await query('SELECT hash FROM transactions WHERE hash = $1', [q.toLowerCase()]);
      if ((txMatch.rowCount ?? 0) > 0) {
        res.json({ type: 'transaction', target: `/transactions/${q.toLowerCase()}` });
        return;
      }
      const blockMatch = await query('SELECT number FROM blocks WHERE hash = $1', [q.toLowerCase()]);
      if ((blockMatch.rowCount ?? 0) > 0) {
        res.json({ type: 'block', target: `/blocks/${blockMatch.rows[0].number}` });
        return;
      }
    }

    res.status(404).json({ error: 'No matching block, transaction, or address found' });
  });

  return router;
}
