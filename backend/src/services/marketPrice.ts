import { env } from '../config/env';
import { getGasFeeConfig } from '../config/gasFeeConfig';

export type MarketPriceSource = 'coinmarketcap' | 'coingecko' | 'chain-config';

export interface HmxMarketPriceSnapshot {
  symbol: 'HMX';
  priceUsd: string;
  priceUsdNumeric: number;
  change24hPct: number | null;
  marketCapUsd: number | null;
  source: MarketPriceSource;
  sourceLabel: 'CoinMarketCap' | 'CoinGecko' | 'Chain Ref';
  liveMarketFeed: boolean;
  updatedAt: string;
}

const REQUEST_TIMEOUT_MS = 5_000;

let cachedSnapshot: HmxMarketPriceSnapshot | null = null;
let cacheExpiresAt = 0;
let inflightFetch: Promise<HmxMarketPriceSnapshot> | null = null;

function formatPriceString(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0';
  if (value >= 1) return value.toFixed(4).replace(/(\.\d{2,}?)0+$/, '$1');
  if (value >= 0.01) return value.toFixed(4).replace(/0+$/, '').replace(/\.$/, '');
  return value.toFixed(8).replace(/0+$/, '').replace(/\.$/, '');
}

async function fetchCoinMarketCapPrice(): Promise<HmxMarketPriceSnapshot | null> {
  if (!env.CMC_API_KEY || (!env.CMC_ID && !env.CMC_SLUG)) {
    return null;
  }

  const params = new URLSearchParams({ convert: 'USD' });
  if (env.CMC_ID) {
    params.set('id', env.CMC_ID);
  } else {
    params.set('slug', env.CMC_SLUG);
  }

  const url = `https://pro-api.coinmarketcap.com/v2/cryptocurrency/quotes/latest?${params.toString()}`;
  const res = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'X-CMC_PRO_API_KEY': env.CMC_API_KEY,
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!res.ok) {
    return null;
  }

  const payload = (await res.json()) as {
    data?: Record<
      string,
      {
        last_updated?: string;
        quote?: {
          USD?: {
            price?: number;
            percent_change_24h?: number;
            market_cap?: number;
            last_updated?: string;
          };
        };
      }
    >;
  };

  const entry = payload?.data ? Object.values(payload.data)[0] : undefined;
  const usd = entry?.quote?.USD;
  const price = Number(usd?.price);
  if (!Number.isFinite(price) || price <= 0) {
    return null;
  }

  const change24hRaw = Number(usd?.percent_change_24h);
  const marketCapRaw = Number(usd?.market_cap);

  return {
    symbol: 'HMX',
    priceUsd: formatPriceString(price),
    priceUsdNumeric: price,
    change24hPct: Number.isFinite(change24hRaw) ? change24hRaw : null,
    marketCapUsd: Number.isFinite(marketCapRaw) && marketCapRaw > 0 ? marketCapRaw : null,
    source: 'coinmarketcap',
    sourceLabel: 'CoinMarketCap',
    liveMarketFeed: true,
    updatedAt: usd?.last_updated || entry?.last_updated || new Date().toISOString(),
  };
}

async function fetchCoinGeckoPrice(): Promise<HmxMarketPriceSnapshot | null> {
  if (!env.COINGECKO_COIN_ID) {
    return null;
  }

  const params = new URLSearchParams({
    ids: env.COINGECKO_COIN_ID,
    vs_currencies: 'usd',
    include_24hr_change: 'true',
    include_market_cap: 'true',
    include_last_updated_at: 'true',
  });

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (env.COINGECKO_API_KEY) {
    headers['x-cg-demo-api-key'] = env.COINGECKO_API_KEY;
  }

  const url = `https://api.coingecko.com/api/v3/simple/price?${params.toString()}`;
  const res = await fetch(url, {
    headers,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!res.ok) {
    return null;
  }

  const payload = (await res.json()) as Record<
    string,
    {
      usd?: number;
      usd_24h_change?: number;
      usd_market_cap?: number;
      last_updated_at?: number;
    }
  >;

  const entry = payload?.[env.COINGECKO_COIN_ID];
  const price = Number(entry?.usd);
  if (!Number.isFinite(price) || price <= 0) {
    return null;
  }

  const change24hRaw = Number(entry?.usd_24h_change);
  const marketCapRaw = Number(entry?.usd_market_cap);
  const lastUpdatedTs = Number(entry?.last_updated_at);

  return {
    symbol: 'HMX',
    priceUsd: formatPriceString(price),
    priceUsdNumeric: price,
    change24hPct: Number.isFinite(change24hRaw) ? change24hRaw : null,
    marketCapUsd: Number.isFinite(marketCapRaw) && marketCapRaw > 0 ? marketCapRaw : null,
    source: 'coingecko',
    sourceLabel: 'CoinGecko',
    liveMarketFeed: true,
    updatedAt:
      Number.isFinite(lastUpdatedTs) && lastUpdatedTs > 0
        ? new Date(lastUpdatedTs * 1000).toISOString()
        : new Date().toISOString(),
  };
}

async function resolveHmxMarketPrice(): Promise<HmxMarketPriceSnapshot> {
  const fromCmc = await fetchCoinMarketCapPrice().catch(() => null);
  if (fromCmc) {
    return fromCmc;
  }

  const fromGecko = await fetchCoinGeckoPrice().catch(() => null);
  if (fromGecko) {
    return fromGecko;
  }

  const gasCfg = await getGasFeeConfig();
  const refPrice = Number(gasCfg.hmxPriceUsdt);
  const safePrice = Number.isFinite(refPrice) && refPrice > 0 ? refPrice : 0;

  return {
    symbol: 'HMX',
    priceUsd: safePrice > 0 ? formatPriceString(safePrice) : '0',
    priceUsdNumeric: safePrice,
    change24hPct: null,
    marketCapUsd: null,
    source: 'chain-config',
    sourceLabel: 'Chain Ref',
    liveMarketFeed: false,
    updatedAt: gasCfg.updatedAt || new Date().toISOString(),
  };
}

export async function getHmxMarketPrice(forceRefresh = false): Promise<HmxMarketPriceSnapshot> {
  if (!forceRefresh && cachedSnapshot && Date.now() < cacheExpiresAt) {
    return cachedSnapshot;
  }

  if (!forceRefresh && inflightFetch) {
    return inflightFetch;
  }

  inflightFetch = resolveHmxMarketPrice()
    .then((snapshot) => {
      cachedSnapshot = snapshot;
      cacheExpiresAt = Date.now() + env.MARKET_PRICE_CACHE_MS;
      return snapshot;
    })
    .finally(() => {
      inflightFetch = null;
    });

  return inflightFetch;
}
