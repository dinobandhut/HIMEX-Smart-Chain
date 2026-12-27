import { formatEther, formatUnits } from 'ethers';
import { query } from '../db/pool';

export const STANDARD_TRANSFER_GAS_LIMIT = 21_000n;
export const DEFAULT_TRANSFER_FEE_USDT = '0.000001'; // 0.001 HMX per transfer at $0.001/HMX
export const DEFAULT_HMX_PRICE_USDT = '0.001';

export interface GasFeeConfigSnapshot {
  transferFeeUsdt: string;
  hmxPriceUsdt: string;
  transferGasLimit: number;
  configuredGasPriceWei: string;
  configuredGasPriceGwei: string;
  estimatedTransferFeeHmx: string;
  updatedBy: string | null;
  updatedAt: string | null;
}

function parseScaledDecimal(raw: string, decimals: number): bigint {
  const cleaned = raw.trim();
  if (!/^\d+(\.\d+)?$/.test(cleaned)) {
    throw new Error(`Invalid decimal value: ${raw}`);
  }
  const [intPart, fracPart = ''] = cleaned.split('.');
  const paddedFrac = fracPart.slice(0, decimals).padEnd(decimals, '0');
  return BigInt(intPart + paddedFrac);
}

function formatTrimmedDecimal(raw: string): string {
  const num = raw.trim();
  if (!num.includes('.')) return num;
  return num.replace(/\.?0+$/, '');
}

export function computeGasFeeSnapshot(
  transferFeeUsdtRaw: string,
  hmxPriceUsdtRaw: string,
  updatedBy: string | null = null,
  updatedAt: string | null = null
): GasFeeConfigSnapshot {
  const feeUsdt = formatTrimmedDecimal(transferFeeUsdtRaw) || '0';
  const priceUsdt = formatTrimmedDecimal(hmxPriceUsdtRaw) || DEFAULT_HMX_PRICE_USDT;

  const feeScaled8 = parseScaledDecimal(feeUsdt, 8);
  const priceScaled8 = parseScaledDecimal(priceUsdt, 8);
  if (priceScaled8 <= 0n) {
    throw new Error('HMX price in USDT must be greater than 0');
  }

  let configuredGasPriceWei = 1_000_000_000n; // 1 Gwei fallback when fee is 0
  let estimatedTransferFeeWei = STANDARD_TRANSFER_GAS_LIMIT * configuredGasPriceWei;

  if (feeScaled8 > 0n) {
    const exactFeeWei = (feeScaled8 * 10n ** 18n) / priceScaled8;
    const perGasWei = exactFeeWei / STANDARD_TRANSFER_GAS_LIMIT;
    configuredGasPriceWei = perGasWei > 0n ? perGasWei : 1n;
    estimatedTransferFeeWei = configuredGasPriceWei * STANDARD_TRANSFER_GAS_LIMIT;
  }

  return {
    transferFeeUsdt: feeUsdt,
    hmxPriceUsdt: priceUsdt,
    transferGasLimit: Number(STANDARD_TRANSFER_GAS_LIMIT),
    configuredGasPriceWei: configuredGasPriceWei.toString(10),
    configuredGasPriceGwei: formatUnits(configuredGasPriceWei, 'gwei'),
    estimatedTransferFeeHmx: formatEther(estimatedTransferFeeWei),
    updatedBy,
    updatedAt,
  };
}

export function buildGasConfigSignMessage(params: {
  chainId: number;
  transferFeeUsdt: string;
  hmxPriceUsdt: string;
  issuedAt: number;
}): string {
  return [
    'HIMEX Smart Chain Gas Fee Update',
    `Chain ID: ${params.chainId}`,
    `Transfer Gas Fee (USDT): ${params.transferFeeUsdt}`,
    `HMX Price (USDT): ${params.hmxPriceUsdt}`,
    `Issued At: ${params.issuedAt}`,
  ].join('\n');
}

let cachedSnapshot: GasFeeConfigSnapshot | null = null;
let cacheExpiresAt = 0;

export function invalidateGasFeeCache(next?: GasFeeConfigSnapshot): void {
  if (next) {
    cachedSnapshot = next;
    cacheExpiresAt = Date.now() + 5_000;
  } else {
    cachedSnapshot = null;
    cacheExpiresAt = 0;
  }
}

export async function getGasFeeConfig(): Promise<GasFeeConfigSnapshot> {
  if (cachedSnapshot && Date.now() < cacheExpiresAt) {
    return cachedSnapshot;
  }

  try {
    const res = await query<{
      transfer_fee_usdt: string;
      hmx_price_usdt: string;
      updated_by: string | null;
      updated_at: string | null;
    }>(
      `SELECT transfer_fee_usdt::text, hmx_price_usdt::text, updated_by, updated_at::text
       FROM chain_gas_config
       WHERE id = 1`
    );

    const row = res.rows[0];
    const snapshot = row
      ? computeGasFeeSnapshot(row.transfer_fee_usdt, row.hmx_price_usdt, row.updated_by, row.updated_at)
      : computeGasFeeSnapshot(DEFAULT_TRANSFER_FEE_USDT, DEFAULT_HMX_PRICE_USDT);

    cachedSnapshot = snapshot;
    cacheExpiresAt = Date.now() + 5_000;
    return snapshot;
  } catch {
    return computeGasFeeSnapshot(DEFAULT_TRANSFER_FEE_USDT, DEFAULT_HMX_PRICE_USDT);
  }
}
