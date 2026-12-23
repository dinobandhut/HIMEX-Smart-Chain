# HIMEX Smart Chain (`HMX`) — 50-Year Tokenomics (12s Block, 5-Year Halving, 4B / 4B)

- **Total Supply:** `10,000,000,000 HMX` (Chain ID `810161`)
- **Block Time:** `12 seconds / block` (`2,628,000` blocks/year, `131,400,000` blocks in 50 years)
- **Halving Schedule:** Reward halves by **1/2 every 5 years** (`13,140,000` blocks per era, **10 eras** over 50 years)
- **PoS Validator Pool (40%):** `4,000,000,000 HMX` → `HimexValidatorDelegation` (`0xc5b708fAF468eCFB7De380F4ae5DB112065FfB7a`)
- **PoW Mining Pool (40%):** `4,000,000,000 HMX` → `HimexPoWMiner` (`0xb4b1191fbbd4184d86053a171848ca401e892c60`)
- **Treasury / Liquidity / Ecosystem (20%):** `2,000,000,000 HMX`

## 50-Year 5-Year-Halving Emission Table (Per 4B Pool)

Using exact geometric series denominator `1023 = (2^10) - 1`, every 4B pool distributes **100%** of its allocation over exactly 50 years (dust: `6 wei`):

| Era | Years | 5-Year Budget (HMX) | Yearly Pace (HMX) | Daily Pace (HMX) | Per 12s Block (HMX) |
| :-: | :---: | ---: | ---: | ---: | ---: |
| 0 | 1–5 | `2,001,955,034.21` | `400,391,006.84` | `1,096,961.66` | **`152.3558`** |
| 1 | 6–10 | `1,000,977,517.11` | `200,195,503.42` | `548,480.83` | `76.1779` |
| 2 | 11–15 | `500,488,758.55` | `100,097,751.71` | `274,240.42` | `38.0889` |
| 3 | 16–20 | `250,244,379.28` | `50,048,875.86` | `137,120.21` | `19.0444` |
| 4 | 21–25 | `125,122,189.64` | `25,024,437.93` | `68,560.10` | `9.5222` |
| 5 | 26–30 | `62,561,094.82` | `12,512,218.96` | `34,280.05` | `4.7611` |
| 6 | 31–35 | `31,280,547.41` | `6,256,109.48` | `17,140.03` | `2.3805` |
| 7 | 36–40 | `15,640,273.70` | `3,128,054.74` | `8,570.01` | `1.1902` |
| 8 | 41–45 | `7,820,136.85` | `1,564,027.37` | `4,285.01` | `0.5951` |
| 9 | 46–50 | `3,910,068.43` | `782,013.69` | `2,142.50` | `0.2975` |
| **Total** | **1–50** | **`4,000,000,000.00`** | — | — | — |

## Future Growth Protection (Dynamic Sharing)
Both pools have **fixed time-based emission caps** — **NOT** per-validator or per-miner multipliers:
- **More Validators (`4 → 100 → 1,000 → 10,000`):** The fixed pool reward per 12s block (`152.3558 HMX` in Years 1–5) is split proportionally by active stake/validator count.
  - 4 validators → `~38.0889 HMX/block` each (`~274,240 HMX/day` each)
  - 100 validators → `~1.5236 HMX/block` each (`~10,970 HMX/day` each)
  - 1,000 validators → `~0.1524 HMX/block` each (`~1,097 HMX/day` each)
- **More Miners (`10 → 1,000 → 100,000`):** Mining difficulty auto-adjusts to target **12 seconds per block** while keeping the block reward fixed at **`152.3558 HMX`** (halving every `13,140,000` blocks).
- **Result:** Even if millions of validators or miners join, neither 4B pool runs out before **50 years**.

## Exact `HimexPoWMiner` Parameters (For 50 Years @ 12s)
- `initialRewardWei`: `152355786469794423837` (`152.355786469794423837 HMX`)
- `halvingInterval`: `13140000` blocks (5 years @ 12s/block)
- `targetBlockTime`: `12` seconds

## Deploy & Fund Commands
```bash
# 1. Deploy HimexEmissionVault50Y
RPC_URL="https://rpchimex.duckdns.org/rpc" ACTION="deploy" \
node contracts/script/fund-50y-vault.mjs

# 2. Configure live HimexPoWMiner for 50Y / 5Y halving / 12s block
ACTION="configure-miner" MINER_ADDRESS="0xb4b1191fbbd4184d86053a171848ca401e892c60" \
node contracts/script/fund-50y-vault.mjs

# 3. Lock coins into Validator Pool (up to 4B HMX)
VAULT_ADDRESS="0xYOUR_VAULT" ACTION="fund-validator" AMOUNT_HMX="4000000000" \
node contracts/script/fund-50y-vault.mjs

# 4. Lock coins into Mining Pool (up to 4B HMX)
VAULT_ADDRESS="0xYOUR_VAULT" ACTION="fund-mining" AMOUNT_HMX="4000000000" \
node contracts/script/fund-50y-vault.mjs

# 5. Permissionlessly release vested coins
VAULT_ADDRESS="0xYOUR_VAULT" ACTION="release-all" \
node contracts/script/fund-50y-vault.mjs
```
