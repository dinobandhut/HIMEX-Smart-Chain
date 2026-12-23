# HIMEX Smart Chain — Smart Contracts (`HMX`)

Solidity `^0.8.24` (Cancun EVM) contracts for **HIMEX Smart Chain (Chain ID `810161`)**.

## Contracts Included
1. **`src/core/DepositContract.sol`**: Canonical Ethereum PoS deposit contract with incremental SHA-256 Merkle root (`get_deposit_root()` / `DepositEvent`) consumed by Lighthouse.
2. **`src/core/HimexStakingPool.sol`**: Non-custodial native `HMX` delegated staking pool & `32,000 HMX` validator operator bond manager with virtual-offset share inflation protection, 7-day unbonding queue, reward distribution, and consensus slashing accounting.
3. **`src/core/HimexWithdrawalVault.sol`**: Execution-layer `0x01` withdrawal credential target that collects consensus withdrawals & fee tips and sweeps them into `HimexStakingPool`.
4. **`src/core/HimexPoWMiner.sol`**: On-chain Proof-of-Work mining contract with halving schedule, price-inverse reward scaling, and auto-difficulty adjustment (ABI-compatible with existing deployed mining pools).
5. **`src/core/HimexValidatorManager.sol`**: Owner-restricted on-chain validator registry & stake manager (ABI-compatible with existing deployed managers).
6. **`src/core/HimexPublicValidatorRegistry.sol`**: Permissionless public validator registration contract open to normal users requiring at least `$5,500 USDT` worth of native `HMX` coin (zero external imports).
7. **`src/core/HimexValidatorDelegation.sol`**: Per-validator delegation vault supporting stake, coin add, auto-compounding renewal, unstake, and reward claims (ABI-compatible with existing deployed vaults).
8. **`src/core/HimexEmissionVault300Y.sol`**: Immutable 300-year, 12-second-block, 3-year-halving emission vault locking up to **4B HMX** for PoS Validators and **4B HMX** for PoW Mining (`7,884,000` blocks per halving era, 100 eras, Era 0 = `253.6783 HMX/block`, zero external imports, no early owner withdraw, permissionless `release()`). Use `script/fund-300y-vault.mjs` to deploy, fund, and configure `HimexPoWMiner`.
9. **`src/core/WHMX.sol`**: Canonical WETH9-compatible Wrapped HIMEX (`deposit()`, `withdraw()`, ERC-20).
10. **`src/tokens/HimexERC20.sol`**, **`HimexERC721.sol`**, **`HimexERC1155.sol`**: OpenZeppelin v5 reference token contracts with role-based access control and supply bounds.

## Install Dependencies & Run Tests (Foundry)
```bash
cd contracts
chmod +x bootstrap.sh
./bootstrap.sh
```
> **Note:** OpenZeppelin v5.1.0 contracts (`lib/openzeppelin-contracts`) and `forge-std` (`lib/forge-std`) are required before running `forge build` or `forge test`. In Remix IDE, all contracts compile with Solidity `0.8.24` or newer (`^0.8.24`).

## Deploy Core Contracts to Live HIMEX Smart Chain RPC
```bash
export ADMIN_ADDRESS="0xYOUR_MULTISIG_OR_ADMIN_ADDRESS"
forge script script/DeployCore.s.sol:DeployCore \
  --rpc-url https://rpchimex.duckdns.org/rpc \
  --broadcast \
  --private-key "$DEPLOYER_PRIVATE_KEY"
```
