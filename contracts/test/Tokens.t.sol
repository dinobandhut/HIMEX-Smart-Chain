// SPDX-License-Identifier: Apache-2.0
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {WHMX} from "../src/core/WHMX.sol";
import {HimexERC20} from "../src/tokens/HimexERC20.sol";
import {HimexERC721} from "../src/tokens/HimexERC721.sol";
import {HimexERC1155} from "../src/tokens/HimexERC1155.sol";

contract TokensTest is Test {
    WHMX internal whmx;
    HimexERC20 internal erc20;
    HimexERC721 internal erc721;
    HimexERC1155 internal erc1155;

    address internal admin = address(0xA11CE);
    address internal user = address(0xB0B);

    function setUp() public {
        whmx = new WHMX();
        erc20 = new HimexERC20("HIMEX USD", "HUSD", 1_000_000 ether, 100_000 ether, admin);
        erc721 = new HimexERC721("HIMEX Pass", "HPASS", admin);
        erc1155 = new HimexERC1155("https://himex.duckdns.org/metadata/{id}.json", admin);
    }

    function test_WHMXWrapAndUnwrap() public {
        vm.deal(user, 10 ether);
        vm.startPrank(user);
        whmx.deposit{value: 4 ether}();
        assertEq(whmx.balanceOf(user), 4 ether);
        assertEq(whmx.totalSupply(), 4 ether);

        whmx.withdraw(1.5 ether);
        assertEq(whmx.balanceOf(user), 2.5 ether);
        assertEq(user.balance, 7.5 ether);
        vm.stopPrank();
    }

    function test_HimexERC20CapAndMint() public {
        vm.prank(admin);
        erc20.mint(user, 50_000 ether);
        assertEq(erc20.balanceOf(user), 50_000 ether);

        vm.prank(admin);
        vm.expectRevert();
        erc20.mint(user, 900_000 ether); // Exceeds 1,000,000 cap
    }

    function test_HimexERC721MintAndURI() public {
        vm.prank(admin);
        uint256 id = erc721.safeMint(user, "ipfs://himex-nft-0");
        assertEq(erc721.ownerOf(id), user);
        assertEq(erc721.tokenURI(id), "ipfs://himex-nft-0");
    }

    function test_HimexERC1155MintBatchAndSupply() public {
        uint256[] memory ids = new uint256[](2);
        uint256[] memory amounts = new uint256[](2);
        ids[0] = 1;
        ids[1] = 2;
        amounts[0] = 100;
        amounts[1] = 250;

        vm.prank(admin);
        erc1155.mintBatch(user, ids, amounts, "");
        assertEq(erc1155.totalSupply(1), 100);
        assertEq(erc1155.balanceOf(user, 2), 250);
    }
}
