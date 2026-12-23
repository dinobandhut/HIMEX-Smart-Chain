// SPDX-License-Identifier: Apache-2.0
pragma solidity ^0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {DepositContract} from "../src/core/DepositContract.sol";
import {HimexStakingPool} from "../src/core/HimexStakingPool.sol";
import {HimexWithdrawalVault} from "../src/core/HimexWithdrawalVault.sol";
import {WHMX} from "../src/core/WHMX.sol";

/// @title DeployCore
/// @notice Deploys canonical core protocol contracts onto HIMEX Smart Chain (Chain ID 810161).
///         Requires DEPLOYER_PRIVATE_KEY (via --private-key or keystore) and ADMIN_ADDRESS env var.
contract DeployCore is Script {
    function run() external {
        address admin = vm.envAddress("ADMIN_ADDRESS");
        require(admin != address(0), "ADMIN_ADDRESS env var required");

        vm.startBroadcast();

        DepositContract depositContract = new DepositContract();
        HimexStakingPool stakingPool = new HimexStakingPool(admin, address(depositContract));
        HimexWithdrawalVault withdrawalVault = new HimexWithdrawalVault(admin, address(stakingPool));
        WHMX whmx = new WHMX();

        if (msg.sender == admin) {
            stakingPool.setWithdrawalVault(address(withdrawalVault));
        }

        vm.stopBroadcast();

        console2.log("HIMEX Core Contracts Deployed (Chain ID:", block.chainid, ")");
        console2.log("DepositContract:      ", address(depositContract));
        console2.log("HimexStakingPool:     ", address(stakingPool));
        console2.log("HimexWithdrawalVault: ", address(withdrawalVault));
        console2.log("WHMX:                 ", address(whmx));
    }
}
