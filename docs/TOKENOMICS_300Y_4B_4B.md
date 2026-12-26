# HIMEX Smart Chain (`HMX`) — 300-Year Tokenomics (Legacy 4B / 4B Reference)

> **Live Chain Notice:** The live genesis on Chain ID `810161` uses the upgraded **3-Pool 10B Vault** (`0x0000000000000000000000000000000000008101`: **4B Validator + 3B Mining + 3B Community Infra = 10B HMX**). Use `node contracts/script/setup-live-chain.mjs` for live status, pool binding, release, and governance deployment.

- **Total Supply:** `10,000,000,000 HMX` (Chain ID `810161`)
- **Block Time:** `12 seconds / block` (`2,628,000` blocks/year, `788,400,000` blocks in 300 years)
- **Halving Schedule:** Reward halves by **1/2 every 3 years** (`7,884,000` blocks per era, **100 eras** over 300 years)
- **PoS Validator Pool (40%):** `4,000,000,000 HMX` → `HimexValidatorDelegation` (`0xD12d504A354B19EF4ED51F1af7B3D4cba9B13438`)
- **PoW Mining Pool (30% on live 3-Pool genesis):** `3,000,000,000 HMX` → `HimexPoWMiner` (`0x27Dd813390dAB67723298F267105c8e78eABe7ed`)
- **Community RPC / Explorer Pool (30% on live 3-Pool genesis):** `3,000,000,000 HMX`

## 300-Year 3-Year-Halving Emission Table (Per 4B Pool, Exact `2^100 - 1` Denominator)

Dust across all 100 eras is only **`33 wei`** out of `4,000,000,000 HMX`:

| Era | Years | 3-Year Budget (HMX) | Yearly Pace (HMX) | Daily Pace (HMX) | Per 12s Block (HMX) |
| :-: | :---: | ---: | ---: | ---: | ---: |
| 0 | 1–3 | `2,000,000,000.00` | `666,666,666.67` | `1,826,484.02` | **`253.678336`** |
| 1 | 4–6 | `1,000,000,000.00` | `333,333,333.33` | `913,242.01` | `126.839168` |
| 2 | 7–9 | `500,000,000.00` | `166,666,666.67` | `456,621.00` | `63.419584` |
| 3 | 10–12 | `250,000,000.00` | `83,333,333.33` | `228,310.50` | `31.709792` |
| 4 | 13–15 | `125,000,000.00` | `41,666,666.67` | `114,155.25` | `15.854896` |
| 5 | 16–18 | `62,500,000.00` | `20,833,333.33` | `57,077.63` | `7.927448` |
| 9 | 28–30 | `3,906,250.00` | `1,302,083.33` | `3,567.35` | `0.495465` |
| 10 | 31–33 | `1,953,125.00` | `651,041.67` | `1,783.68` | `0.247732` |
| 19 | 58–60 | `3,814.70` | `1,271.57` | `3.48` | `0.000483` |
| 20 | 61–63 | `1,907.35` | `635.78` | `1.74` | `0.000241` |
| 32–99 | 97–300 | `< 1 HMX tail` | tapers to `0 wei` | — | exact tail finish |
| **Total** | **1–300** | **`4,000,000,000.00`** | — | — | — |

## Future Growth Protection (Dynamic Sharing)
Both pools have **fixed time-based emission caps** — never multiplied by validator or miner count:
- As more **Validators** join (`4 → 100 → 1,000 → 10,000`), the fixed era reward per 12s block is split proportionally among active validators.
- As more **Miners** join (`10 → 1,000 → 100,000`), difficulty adjusts to keep **12 seconds per block** with fixed era reward (`253.6783 HMX` in Y1–3, halving every `7,884,000` blocks).

## Exact `HimexPoWMiner` Parameters (For 300 Years / 3Y Halving @ 12s)
- `initialRewardWei`: `253678335870116692034` (`253.678335870116692034 HMX`)
- `halvingInterval`: `7884000` blocks (3 years @ 12s/block)
- `targetBlockTime`: `12` seconds

## Deploy & Fund Commands
```bash
# 1. Deploy HimexEmissionVault300Y
RPC_URL="https://rpchimex.duckdns.org/rpc" ACTION="deploy" \
node contracts/script/fund-300y-vault.mjs

# 2. Configure live HimexPoWMiner for 300Y / 3Y halving / 12s block
ACTION="configure-miner" MINER_ADDRESS="0xb4b1191fbbd4184d86053a171848ca401e892c60" \
node contracts/script/fund-300y-vault.mjs

# 3. Lock coins into Validator Pool (up to 4B HMX)
VAULT_ADDRESS="0xYOUR_VAULT" ACTION="fund-validator" AMOUNT_HMX="4000000000" \
node contracts/script/fund-300y-vault.mjs

# 4. Lock coins into Mining Pool (up to 4B HMX)
VAULT_ADDRESS="0xYOUR_VAULT" ACTION="fund-mining" AMOUNT_HMX="4000000000" \
node contracts/script/fund-300y-vault.mjs

# 5. Permissionlessly release vested coins
VAULT_ADDRESS="0xYOUR_VAULT" ACTION="release-all" \
node contracts/script/fund-300y-vault.mjs
```
