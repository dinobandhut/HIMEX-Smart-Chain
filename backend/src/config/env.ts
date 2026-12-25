import crypto from 'node:crypto';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

function parseHttpUrlList(raw: string | undefined): string[] {
  if (!raw) return [];
  const urls: string[] = [];
  for (const part of raw.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        urls.push(parsed.toString().replace(/\/+$/, ''));
      }
    } catch {
      // Ignore malformed fallback entries
    }
  }
  return urls;
}

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CHAIN_ID: z.coerce.number().int().default(810161),
  TOTAL_SUPPLY_TATA: z.string().default('10000000000'),
  OWNER_ADDRESS: z
    .string()
    .regex(/^0x[0-9a-fA-F]{40}$/)
    .default('0x3f48248ffe235a5205d1d781fb6c852c71fc1556'),
  GETH_HTTP_RPC_URL: z.string().url().default('http://127.0.0.1:8545'),
  GETH_FALLBACK_RPC_URLS: z.string().optional().transform(parseHttpUrlList),
  GETH_WS_RPC_URL: z.string().default('ws://127.0.0.1:8546'),
  LIGHTHOUSE_BEACON_API_URL: z.string().url().default('http://127.0.0.1:5052'),
  LIGHTHOUSE_FALLBACK_BEACON_URLS: z.string().optional().transform(parseHttpUrlList),
  DATABASE_URL: z
    .string()
    .min(1)
    .default('postgresql://himex_indexer:CHANGE_ME_STRONG_DB_PASSWORD@127.0.0.1:5432/himex_explorer'),
  ADMIN_API_JWT_SECRET: z
    .string()
    .optional()
    .transform((v) => v?.trim() || ''),
  METRICS_TOKEN: z
    .string()
    .optional()
    .transform((v) => v?.trim() || ''),
  CORS_ORIGIN: z.string().default('*'),
  RPC_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(60_000),
  RPC_RATE_LIMIT_MAX: z.coerce.number().int().min(10).default(300),
  RPC_MAX_LOG_RANGE: z.coerce.number().int().min(10).max(10_000).default(2000),
  INDEXER_ENABLED: z
    .string()
    .default('true')
    .transform((v) => v.toLowerCase() === 'true'),
  INDEXER_POLL_MS: z.coerce.number().int().min(500).default(3000),
  MINER_CONTRACT_ADDRESS: z
    .string()
    .optional()
    .transform((v) => {
      const trimmed = v?.trim() || '';
      return /^0x[0-9a-fA-F]{40}$/.test(trimmed) ? trimmed : '';
    }),
  MINER_RELAYER_PRIVATE_KEY: z
    .string()
    .optional()
    .transform((v) => {
      const trimmed = v?.trim() || '';
      if (!trimmed) return '';
      const withPrefix = trimmed.startsWith('0x') ? trimmed : `0x${trimmed}`;
      return /^0x[0-9a-fA-F]{64}$/.test(withPrefix) ? withPrefix : '';
    }),
  CMC_API_KEY: z
    .string()
    .optional()
    .transform((v) => v?.trim() || ''),
  CMC_ID: z
    .string()
    .optional()
    .transform((v) => {
      const trimmed = v?.trim() || '';
      return /^\d+$/.test(trimmed) ? trimmed : '';
    }),
  CMC_SLUG: z
    .string()
    .optional()
    .transform((v) => {
      const trimmed = v?.trim().toLowerCase() || '';
      return /^[a-z0-9-]+$/.test(trimmed) ? trimmed : '';
    }),
  COINGECKO_COIN_ID: z
    .string()
    .optional()
    .transform((v) => {
      const trimmed = v?.trim().toLowerCase() || '';
      return /^[a-z0-9-]+$/.test(trimmed) ? trimmed : '';
    }),
  COINGECKO_API_KEY: z
    .string()
    .optional()
    .transform((v) => v?.trim() || ''),
  MARKET_PRICE_CACHE_MS: z.coerce.number().int().min(10_000).max(3_600_000).default(60_000),
  COMMUNITY_PROBE_ENABLED: z
    .string()
    .default('true')
    .transform((v) => v.toLowerCase() === 'true'),
  COMMUNITY_PROBE_INTERVAL_MS: z.coerce.number().int().min(60_000).max(3_600_000).default(300_000),
});

const parsedEnv = EnvSchema.parse(process.env);

const isWeakSecret =
  !parsedEnv.ADMIN_API_JWT_SECRET ||
  parsedEnv.ADMIN_API_JWT_SECRET.length < 32 ||
  /CHANGE_ME|dev_insecure/i.test(parsedEnv.ADMIN_API_JWT_SECRET);

if (parsedEnv.NODE_ENV === 'production' && isWeakSecret) {
  throw new Error(
    'ADMIN_API_JWT_SECRET must be set to a strong random secret (>= 32 chars) in production.'
  );
}

const resolvedJwtSecret = isWeakSecret
  ? crypto.randomBytes(32).toString('hex')
  : parsedEnv.ADMIN_API_JWT_SECRET;

export type AppEnv = Omit<z.infer<typeof EnvSchema>, 'ADMIN_API_JWT_SECRET'> & {
  ADMIN_API_JWT_SECRET: string;
};

export const env: AppEnv = {
  ...parsedEnv,
  ADMIN_API_JWT_SECRET: resolvedJwtSecret,
};
