# HIMEX Smart Chain (`HMX`)

EVM-compatible Layer-1 Proof-of-Stake blockchain ecosystem powered by **Go-Ethereum (Geth)** and **Lighthouse**, with **PostgreSQL** indexing, **Solidity** core staking/token contracts, **HIMEX Explorer** React UI, **Prometheus/Grafana** monitoring, and **Ubuntu 24.04 LTS** deployment automation.

## Network Specification
- **Blockchain Name:** `HIMEX Smart Chain`
- **Native Coin:** `HMX` (18 decimals, native gas & staking coin — not an ERC-20)
- **Chain ID:** `810161` (`0xc5cb1`)
- **Total Supply:** `10,000,000,000 HMX` (`10^28 Wei`)
- **RPC URL:** `https://rpchimex.duckdns.org/rpc`
- **Explorer URL:** `https://explorerhimex.duckdns.org`
- **Info URL:** `https://himex.duckdns.org`
- **Logo:** `https://gateway.pinata.cloud/ipfs/bafkreibo2rh25mov53dumr4ddpwdseal3sov3gq7f6t7zdojmxv266nhgy` (`ipfs://bafkreibo2rh25mov53dumr4ddpwdseal3sov3gq7f6t7zdojmxv266nhgy`)
- **Execution Client:** Go-Ethereum (`v1.14.12`, Cancun EVM active from Block 0)
- **Consensus Client:** Lighthouse (`v6.0.1`, PoS Altair/Bellatrix/Capella/Deneb active from Epoch 0)

## Repository Map
- `network/` — `genesis.json`, Lighthouse `config.yaml`, EIP-2335 validator keygen & genesis SSZ builder, supply verifier
- `contracts/` — `DepositContract.sol`, `HimexStakingPool.sol`, `HimexWithdrawalVault.sol`, `HimexPoWMiner.sol`, `HimexValidatorManager.sol`, `HimexPublicValidatorRegistry.sol`, `HimexValidatorDelegation.sol`, `HimexEmissionVault300Y.sol`, `WHMX.sol`, `HimexERC20/721/1155`, Foundry tests
- `backend/` — PostgreSQL 16 schema, reorg-safe block/beacon indexer, hardened JSON-RPC gateway, `solc` contract verifier, JWT admin routes
- `src/` — **HIMEX Explorer** React + TypeScript UI with real JSON-RPC/API integration & MetaMask `wallet_addEthereumChain`
- `monitoring/` — Prometheus scrape & alert rules, Grafana datasource & dashboard provisioning
- `deploy/ubuntu-24.04/` — Hardening, client install, node init, systemd units, hardened Nginx config, encrypted backup/restore
- `tests/` — Automated security hardening, JSON-RPC compliance, and end-to-end transaction tests
- `docs/` — Ubuntu 24.04 deployment, MetaMask/RPC, Chainlist metadata, validator guides, and 300-year 12s-block 3Y-halving tokenomics (`TOKENOMICS_300Y_4B_4B.md`)

## Verification Commands
```bash
# 1. Verify exact 10,000,000,000 HMX genesis supply & Chain ID 810161
node network/scripts/verify-genesis-supply.mjs

# 2. Run automated RPC security & JWT auth tests
npx tsx --test tests/security-hardening.test.ts

# 3. Build HIMEX Explorer frontend
npm run build && npm run lint
```
