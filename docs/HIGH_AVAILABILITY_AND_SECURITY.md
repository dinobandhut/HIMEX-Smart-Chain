# HIMEX Smart Chain — High Availability & Security Guide

If only **one** server runs your entire blockchain, turning it off stops blocks, RPC, and Explorer until it restarts. To keep **blocks, RPC, and Explorer alive even when your main server goes down**, deploy independent nodes across **at least 2–3 separate VPS providers/regions**.

## 1. Real Failover Architecture (3 Independent Nodes Recommended)
- **Consensus (Blocks & Finality):** Run Lighthouse Beacon + Geth on 2–3 separate servers connected via P2P (`30303/tcp+udp`, `9000/tcp+udp`). Proof-of-Stake finalizes safely as long as **≥ 2/3 of total active validator stake** stays online.
- **Slashing Safety (CRITICAL):** Never run the same validator keystore file on two servers at the same time. Double-signing slashes stake and ejects the validator.
- **Backup Node Setup:** Use `deploy/ubuntu-24.04/backup-node-compose.yml` on your 2nd VPS with `PRIMARY_GETH_ENODE` and `PRIMARY_BEACON_BOOTNODE` pointing at your primary node.
- **RPC & Explorer Failover:**
  - Set `GETH_FALLBACK_RPC_URLS` and `LIGHTHOUSE_FALLBACK_BEACON_URLS` in the backend `.env` (comma-separated URLs). The backend automatically switches nodes on timeout or error with a 15s cooldown.
  - Set `VITE_HIMEX_BACKUP_RPC_URLS` when building the Explorer frontend so browsers automatically fall back to your backup RPC URL if `rpchimex.duckdns.org` is offline.
  - Point DNS/Cloudflare Load Balancer (or Nginx `upstream ... backup` in `deploy/ubuntu-24.04/nginx/tata-rpc-explorer.conf`) at both VPS instances.

## 2. Safeguards Applied Across the Stack
- **Wallet-Signed Mining Claims:** `POST /api/v1/mining/claim` now verifies an EIP-191 signature from the beneficiary wallet with a 5-minute expiry and replay rejection.
- **Replay & Rate-Limit Protection:** Dedicated rate limits and monotonic timestamp checks protect `POST /api/v1/gas/config` and `POST /api/v1/contracts/verify`.
- **Production Secret Enforcement:** `ADMIN_API_JWT_SECRET` must be ≥ 32 random characters in production; `/metrics` is restricted to loopback or a matching `METRICS_TOKEN`.
- **RPC DoS Protection:** Blocks unbounded `earliest → latest` `eth_getLogs` queries, caps `eth_call`/`eth_estimateGas` calldata at 128 KB, sets Geth `--rpc.gascap=50000000` and `--rpc.evmtimeout=5s`, and restricts `--http.vhosts` / `--authrpc.vhosts`.
- **Encrypted Backups:** Regularly run `sudo bash deploy/ubuntu-24.04/05-backup-and-restore.sh backup /var/backups/himex` and copy the encrypted `.tar.gz.enc` off-server.
