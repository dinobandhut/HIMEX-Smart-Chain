# Android Mobile Node Mining App Guide — HIMEX Smart Chain (`HMX`)

Build a native Android (Kotlin / Java / Flutter / React Native) mobile node mining app connected directly to **HIMEX Smart Chain (Chain ID `810161`)** and the on-chain **`HimexPoWMiner`** Proof-of-Work contract, with support for both **Manual Reward Claim** and **Auto-Claim**.

## 1. Live Endpoints for Your Android App
- **Chain ID:** `810161` (`0xc5cb1`)
- **Symbol:** `HMX`
- **Public JSON-RPC:** `https://rpchimex.duckdns.org/rpc`
- **Mining Config Endpoint (`GET`):** `https://explorerhimex.duckdns.org/api/v1/mining/config`
- **Submit Mobile PoW Endpoint (`POST`):** `https://explorerhimex.duckdns.org/api/v1/mining/submit`
- **Manual Reward Claim Endpoint (`POST`):** `https://explorerhimex.duckdns.org/api/v1/mining/claim`
- **Miner Stats & Pending Rewards (`GET`):** `https://explorerhimex.duckdns.org/api/v1/mining/miner/<0xWALLET_ADDRESS>`

## 2. How Manual & Auto Reward Claim Work
### A. Manual Claim Mode (`claimMode: "manual"`) — Accumulate & Withdraw Anytime
1. Fetch `GET /api/v1/mining/config` to get `challengeNumber`, `miningTarget`, `minerContract`, `relayerEnabled`, and `relayerAddress`.
2. When `relayerEnabled` is `true`, pack `relayerAddress` into bytes `32..51` of the 84-byte PoW input (`challengeNumber(32B) + relayerAddress(20B) + nonce(32B)`).
3. Submit `{ beneficiary: userWallet, nonce, poolAddress, claimMode: "manual" }` to `POST /api/v1/mining/submit`.
4. The backend claims the on-chain block into the relayer vault and credits the mined HMX reward to the user's `pendingRewardHmx` balance in PostgreSQL.
5. Whenever the user clicks **Claim Reward** in the Android app (for all rewards or a custom `amountHmx`), call:
   ```json
   POST /api/v1/mining/claim
   {
     "beneficiary": "0xUSER_WALLET_ADDRESS",
     "amountHmx": "50"
   }
   ```
   *(Omit `amountHmx` to claim the entire pending balance at once.)*

### B. Auto-Claim Mode (`claimMode: "auto"`) — Instant Payout Per Block
1. Pack the user's `beneficiary` wallet address into bytes `32..51` of the 84-byte PoW input.
2. Submit `{ beneficiary, nonce, poolAddress, claimMode: "auto" }` to `POST /api/v1/mining/submit`.
3. Mined HMX is sent straight to `beneficiary` on every valid block.

## 3. Enabling Zero-Gas Mobile Claims & Manual Pending Ledger
To enable gasless mobile mining and manual pending-balance claims:

1. Add these two lines to `~/tataservice-blockchain/.env` on your server (use a dedicated small gas-only wallet key for `MINER_RELAYER_PRIVATE_KEY`):
   ```env
   MINER_CONTRACT_ADDRESS="0xYOUR_DEPLOYED_POW_MINER_ADDRESS"
   MINER_RELAYER_PRIVATE_KEY="0xYOUR_DEDICATED_GAS_RELAYER_PRIVATE_KEY"
   ```
2. Fund that relayer wallet with a small HMX gas balance (e.g., `5 HMX`).
3. Rebuild and restart `explorer-api`:
   ```bash
   docker compose -f docker-compose.yml -f docker-compose.lowmem.yml up -d --build --no-deps explorer-api
   ```
4. Check `https://explorerhimex.duckdns.org/api/v1/mining/config` — `"relayerEnabled": true` confirms both manual pending claims and zero-gas mobile mining are live!
