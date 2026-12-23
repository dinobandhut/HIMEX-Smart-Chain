// Auto-compiled from contracts/src/core/HimexEmissionVault300Y.sol (solc 0.8.38+commit.1835d247.Emscripten.clang, cancun, optimizer 200)

export const HIMEX_EMISSION_VAULT_300Y_ABI = [
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "_initialOwner",
        "type": "address"
      },
      {
        "internalType": "address payable",
        "name": "_validatorTarget",
        "type": "address"
      },
      {
        "internalType": "address payable",
        "name": "_miningTarget",
        "type": "address"
      }
    ],
    "stateMutability": "nonpayable",
    "type": "constructor"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "address",
        "name": "currentOwner",
        "type": "address"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "pendingOwner",
        "type": "address"
      }
    ],
    "name": "OwnershipTransferStarted",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "address",
        "name": "previousOwner",
        "type": "address"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "newOwner",
        "type": "address"
      }
    ],
    "name": "OwnershipTransferred",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "enum HimexEmissionVault300Y.Pool",
        "name": "pool",
        "type": "uint8"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "sender",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "amountWei",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "totalFundedWei",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "startTime",
        "type": "uint256"
      }
    ],
    "name": "PoolFunded",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "enum HimexEmissionVault300Y.Pool",
        "name": "pool",
        "type": "uint8"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "caller",
        "type": "address"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "target",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "amountWei",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "totalReleasedWei",
        "type": "uint256"
      }
    ],
    "name": "PoolReleased",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "enum HimexEmissionVault300Y.Pool",
        "name": "pool",
        "type": "uint8"
      }
    ],
    "name": "TargetChangeCancelled",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "enum HimexEmissionVault300Y.Pool",
        "name": "pool",
        "type": "uint8"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "oldTarget",
        "type": "address"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "newTarget",
        "type": "address"
      }
    ],
    "name": "TargetChangeExecuted",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "enum HimexEmissionVault300Y.Pool",
        "name": "pool",
        "type": "uint8"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "newTarget",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "executeAfter",
        "type": "uint256"
      }
    ],
    "name": "TargetChangeScheduled",
    "type": "event"
  },
  {
    "inputs": [],
    "name": "BLOCKS_PER_YEAR",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "BLOCK_TIME_SECONDS",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "GEOMETRIC_DENOMINATOR",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "HALVING_INTERVAL",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "HALVING_INTERVAL_BLOCKS",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "HALVING_YEARS",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "LOCK_DURATION",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "MAX_POOL_ALLOCATION",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "MAX_TOTAL_ALLOCATION",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "TARGET_CHANGE_TIMELOCK",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "TOTAL_BLOCKS_300Y",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "TOTAL_ERAS",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "YEARS_COUNT",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "acceptOwnership",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "enum HimexEmissionVault300Y.Pool",
        "name": "pool",
        "type": "uint8"
      }
    ],
    "name": "cancelTargetChange",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "elapsed",
        "type": "uint256"
      }
    ],
    "name": "cumulativeCapForElapsed",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "pure",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "enum HimexEmissionVault300Y.Pool",
        "name": "pool",
        "type": "uint8"
      }
    ],
    "name": "currentEra",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "era",
        "type": "uint256"
      }
    ],
    "name": "eraBlockReward",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "pure",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "era",
        "type": "uint256"
      }
    ],
    "name": "eraBudget",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "pure",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "era",
        "type": "uint256"
      }
    ],
    "name": "eraDailyBudget",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "pure",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "enum HimexEmissionVault300Y.Pool",
        "name": "pool",
        "type": "uint8"
      }
    ],
    "name": "executeTargetChange",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "validatorAmountWei",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "miningAmountWei",
        "type": "uint256"
      }
    ],
    "name": "fundBothPools",
    "outputs": [],
    "stateMutability": "payable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "fundMiningPool",
    "outputs": [],
    "stateMutability": "payable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "fundValidatorPool",
    "outputs": [],
    "stateMutability": "payable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "enum HimexEmissionVault300Y.Pool",
        "name": "pool",
        "type": "uint8"
      }
    ],
    "name": "getPoolStatus",
    "outputs": [
      {
        "internalType": "address",
        "name": "target",
        "type": "address"
      },
      {
        "internalType": "uint256",
        "name": "fundedWei",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "releasedWei",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "vestedWei",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "releasableWei",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "remainingLockedWei",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "remainingCapWei",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "startTime",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "unlockEndTime",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "era",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "currentEraBlockRewardWei",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "nextHalvingTime",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "owner",
    "outputs": [
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "pendingOwner",
    "outputs": [
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "enum HimexEmissionVault300Y.Pool",
        "name": "pool",
        "type": "uint8"
      }
    ],
    "name": "releasableAmount",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "enum HimexEmissionVault300Y.Pool",
        "name": "pool",
        "type": "uint8"
      }
    ],
    "name": "release",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "releasedAmount",
        "type": "uint256"
      }
    ],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "releaseAll",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "validatorReleased",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "miningReleased",
        "type": "uint256"
      }
    ],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "enum HimexEmissionVault300Y.Pool",
        "name": "pool",
        "type": "uint8"
      },
      {
        "internalType": "uint256",
        "name": "maxAmountWei",
        "type": "uint256"
      }
    ],
    "name": "releaseAmount",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "releasedAmount",
        "type": "uint256"
      }
    ],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "enum HimexEmissionVault300Y.Pool",
        "name": "pool",
        "type": "uint8"
      }
    ],
    "name": "remainingFundingCapacity",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "enum HimexEmissionVault300Y.Pool",
        "name": "pool",
        "type": "uint8"
      }
    ],
    "name": "remainingLocked",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "enum HimexEmissionVault300Y.Pool",
        "name": "pool",
        "type": "uint8"
      },
      {
        "internalType": "uint256",
        "name": "participantCount",
        "type": "uint256"
      }
    ],
    "name": "rewardPerParticipantPerBlock",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "enum HimexEmissionVault300Y.Pool",
        "name": "pool",
        "type": "uint8"
      },
      {
        "internalType": "uint256",
        "name": "participantCount",
        "type": "uint256"
      }
    ],
    "name": "rewardPerParticipantPerDay",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "enum HimexEmissionVault300Y.Pool",
        "name": "pool",
        "type": "uint8"
      },
      {
        "internalType": "address payable",
        "name": "newTarget",
        "type": "address"
      }
    ],
    "name": "scheduleTargetChange",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "newOwner",
        "type": "address"
      }
    ],
    "name": "transferOwnership",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "enum HimexEmissionVault300Y.Pool",
        "name": "pool",
        "type": "uint8"
      }
    ],
    "name": "vestedAmount",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "stateMutability": "payable",
    "type": "receive"
  }
] as const;

export const HIMEX_EMISSION_VAULT_300Y_BYTECODE = "0x608060405234801561000f575f5ffd5b50604051611e7c380380611e7c83398101604081905261002e91610215565b6001600160a01b0382161580159061004f57505f826001600160a01b03163b115b6100b65760405162461bcd60e51b815260206004820152602d60248201527f48696d65785661756c74333030593a2076616c696461746f722074617267657460448201526c081b9bdd0818dbdb9d1c9858dd609a1b60648201526084015b60405180910390fd5b6001600160a01b038116158015906100d757505f816001600160a01b03163b115b6101365760405162461bcd60e51b815260206004820152602a60248201527f48696d65785661756c74333030593a206d696e696e6720746172676574206e6f6044820152691d0818dbdb9d1c9858dd60b21b60648201526084016100ad565b6001600160a01b03831661014a573361014c565b825b5f80546001600160a01b03199081166001600160a01b03938416908117835560036020527f3617319a054d772f909f7c479a2cebe5066e836a939412e32403c99029b92eff80548316878616179055600183527fa15bc60c955c405d20d9149c709e2460f1c2d9a497496a7f46004d1772c3054c80549092169385169390931790556040517f8be0079c531659141344cd1fd0a4f28419497f9722a3daafe3b4186f6b6457e0908290a350505061025f565b6001600160a01b0381168114610212575f5ffd5b50565b5f5f5f60608486031215610227575f5ffd5b8351610232816101fe565b6020850151909350610243816101fe565b6040850151909250610254816101fe565b809150509250925092565b611c108061026c5f395ff3fe608060405260043610610220575f3560e01c806385b4d03a1161011e578063cf2feaf2116100a8578063e39a11ae1161006d578063e39a11ae1461068a578063eb5c50f0146106a9578063f1eeb16f146106bd578063f2fde38b146106dc578063fa01e384146106fb575f5ffd5b8063cf2feaf214610605578063d37db1d214610624578063db89a45914610638578063e1c351921461064c578063e30c39781461066b575f5ffd5b8063b179ab44116100ee578063b179ab441461051f578063b3ac67ac14610533578063b4531d0114610552578063b642de51146105d4578063bbe07ec4146105f2575f5ffd5b806385b4d03a1461048c57806387b3a209146104ab5780638da5cb5b146104ca5780639e9efd2f14610500575f5ffd5b806342a98cfd116101aa5780635fd9491d1161016f5780635fd9491d1461041757806363f25d491461042e5780636ffeab051461044457806379ba5097146104595780637adbb3c11461046d575f5ffd5b806342a98cfd1461039057806343580063146103af578063485d3834146103ce57806359bf6ff4146103e65780635be7fde8146103ee575f5ffd5b8063148836a2116101f0578063148836a21461030b5780631ac8664f1461032a57806325a53d6d1461034957806333ae28e01461036857806333c092761461037c575f5ffd5b8063010b427d1461029c578063062e04ed146102c35780630762cd68146102e25780630fbc5b43146102ec575f5ffd5b366102985760405162461bcd60e51b815260206004820152603b60248201527f48696d65785661756c74333030593a207573652066756e6456616c696461746f60448201527f72506f6f6c2829206f722066756e644d696e696e67506f6f6c2829000000000060648201526084015b60405180910390fd5b5f5ffd5b3480156102a7575f5ffd5b506102b061071a565b6040519081526020015b60405180910390f35b3480156102ce575f5ffd5b506102b06102dd3660046118f0565b61072d565b6102ea61084f565b005b3480156102f7575f5ffd5b506102b06103063660046118f0565b61085c565b348015610316575f5ffd5b506102b061032536600461191a565b610892565b348015610335575f5ffd5b506102b061034436600461191a565b6108ce565b348015610354575f5ffd5b506102b061036336600461191a565b610942565b348015610373575f5ffd5b506102b0600381565b348015610387575f5ffd5b506102b0600c81565b34801561039b575f5ffd5b506102b06b19d971e4fe8401e74000000081565b3480156103ba575f5ffd5b506102b06103c93660046118f0565b6109db565b3480156103d9575f5ffd5b506102b0640233e85a0081565b6102ea6109fa565b3480156103f9575f5ffd5b50610402610a04565b604080519283526020830191909152016102ba565b348015610422575f5ffd5b506102b06305a39a8081565b348015610439575f5ffd5b506102b062093a8081565b34801561044f575f5ffd5b506102b061012c81565b348015610464575f5ffd5b506102ea610a72565b348015610478575f5ffd5b506102b0610487366004611933565b610b38565b348015610497575f5ffd5b506102b06104a636600461191a565b610b6f565b3480156104b6575f5ffd5b506102b06104c5366004611933565b610c15565b3480156104d5575f5ffd5b505f546104e8906001600160a01b031681565b6040516001600160a01b0390911681526020016102ba565b34801561050b575f5ffd5b506102b061051a36600461191a565b610c9e565b34801561052a575f5ffd5b506102b0610cfe565b34801561053e575f5ffd5b506102ea61054d36600461191a565b610d0d565b34801561055d575f5ffd5b5061057161056c36600461191a565b610e9a565b604080516001600160a01b03909d168d5260208d019b909b52998b019890985260608a0196909652608089019490945260a088019290925260c087015260e0860152610100850152610120840152610140830152610160820152610180016102ba565b3480156105df575f5ffd5b506102b0676765c793fa10079d601d1b81565b6102ea61060036600461195b565b610fec565b348015610610575f5ffd5b506102b061061f36600461191a565b6110c3565b34801561062f575f5ffd5b506102b0611147565b348015610643575f5ffd5b506102b0611156565b348015610657575f5ffd5b506102b0610666366004611933565b611165565b348015610676575f5ffd5b506001546104e8906001600160a01b031681565b348015610695575f5ffd5b506102ea6106a436600461191a565b611192565b3480156106b4575f5ffd5b506102b0606481565b3480156106c8575f5ffd5b506102ea6106d7366004611992565b611274565b3480156106e7575f5ffd5b506102ea6106f63660046119c7565b611395565b348015610706575f5ffd5b506102b06107153660046118f0565b611464565b61072a600c640233e85a00611a0a565b81565b5f815f0361073c57505f919050565b640233e85a00821061075a5750676765c793fa10079d601d1b919050565b5f6107696305a39a8084611a0a565b9050606481106107865750676765c793fa10079d601d1b92915050565b5f6107956305a39a8085611a1d565b90505f6107a3836064611a30565b6107b5906001901b600160641b611a30565b90505f6107c76001600160641b611a30565b6107dc83676765c793fa10079d601d1b611a43565b6107e69190611a0a565b90505f6107f285611464565b90505f6305a39a806108048684611a43565b61080e9190611a0a565b90505f61081b8285611a5a565b9050676765c793fa10079d601d1b81116108355780610842565b676765c793fa10079d601d1b5b9998505050505050505050565b61085a6001346114b7565b565b5f6064821061086c57505f919050565b610879600361016d611a43565b61088283611464565b61088c9190611a0a565b92915050565b5f6002545f146108b45760405162461bcd60e51b815260040161028f90611a6d565b60016002556108c4825f1961163e565b5f60025592915050565b5f5f60035f8460018111156108e5576108e5611aa4565b60018111156108f6576108f6611aa4565b81526020019081526020015f2090508060010154676765c793fa10079d601d1b11610921575f61093b565b600181015461093b90676765c793fa10079d601d1b611a30565b9392505050565b5f5f60035f84600181111561095957610959611aa4565b600181111561096a5761096a611aa4565b81526020019081526020015f20905080600301545f148061098f575080600301544211155b1561099c57505f92915050565b5f8160030154426109ad9190611a30565b9050640233e85a0081106109c5575060649392505050565b6109d36305a39a8082611a0a565b949350505050565b5f606482106109eb57505f919050565b610879600c6305a39a80611a0a565b61085a5f346114b7565b5f5f6002545f14610a275760405162461bcd60e51b815260040161028f90611a6d565b60016002555f610a36816110c3565b1115610a4a57610a475f5f1961163e565b91505b5f610a5560016110c3565b1115610a6a57610a6760015f1961163e565b90505b5f6002559091565b6001546001600160a01b03163314610adf5760405162461bcd60e51b815260206004820152602a60248201527f48696d65785661756c74333030593a2063616c6c6572206973206e6f74207065604482015269373234b733a7bbb732b960b11b606482015260840161028f565b5f8054600180546001600160a01b038082166001600160a01b031980861682178755909216909255604051919092169283917f8be0079c531659141344cd1fd0a4f28419497f9722a3daafe3b4186f6b6457e09190a350565b5f5f8211610b585760405162461bcd60e51b815260040161028f90611ab8565b81610b6561030685610942565b61093b9190611a0a565b5f5f60035f846001811115610b8657610b86611aa4565b6001811115610b9757610b97611aa4565b81526020019081526020015f20905080600101545f1480610bba57506003810154155b80610bc9575080600301544211155b15610bd657505f92915050565b5f816003015442610be79190611a30565b90505f610bf38261072d565b905080836001015410610c065780610c0c565b82600101545b95945050505050565b5f6002545f14610c375760405162461bcd60e51b815260040161028f90611a6d565b600160025581610c895760405162461bcd60e51b815260206004820152601f60248201527f48696d65785661756c74333030593a207a65726f206d617820616d6f756e7400604482015260640161028f565b610c93838361163e565b5f6002559392505050565b5f5f60035f846001811115610cb557610cb5611aa4565b6001811115610cc657610cc6611aa4565b81526020019081526020015f2090508060020154816001015411610cea575f61093b565b8060020154816001015461093b9190611a30565b61072a600c6305a39a80611a0a565b5f546001600160a01b03163314610d365760405162461bcd60e51b815260040161028f90611af9565b5f60035f836001811115610d4c57610d4c611aa4565b6001811115610d5d57610d5d611aa4565b815260208101919091526040015f2060048101549091506001600160a01b03168015801590610d8f57505f8260050154115b610dab5760405162461bcd60e51b815260040161028f90611b3c565b8160050154421015610dff5760405162461bcd60e51b815260206004820152601f60248201527f48696d65785661756c74333030593a2074696d656c6f636b2061637469766500604482015260640161028f565b5f816001600160a01b03163b11610e285760405162461bcd60e51b815260040161028f90611b7d565b81546001600160a01b038281166001600160a01b03198084168217865560048601805490911690555f600586015591169081856001811115610e6c57610e6c611aa4565b6040517fa3cd5dfec34e9fd092c749a8eaa7608beac4d22c05e0816b3fd8adfba155ca48905f90a450505050565b5f5f5f5f5f5f5f5f5f5f5f5f5f60035f8f6001811115610ebc57610ebc611aa4565b6001811115610ecd57610ecd611aa4565b815260208101919091526040015f208054600182015460028301546001600160a01b039092169f509d509b509050610f048e610b6f565b9950610f0f8e6110c3565b9850610f1a8e610c9e565b97508060010154676765c793fa10079d601d1b11610f38575f610f52565b6001810154610f5290676765c793fa10079d601d1b611a30565b6003820154909750955085610f67575f610f7c565b640233e85a008160030154610f7c9190611a5a565b9450610f878e610942565b9350610f92846109db565b92505f8160030154118015610fa75750606484105b610fb1575f610fda565b6305a39a80610fc1856001611a5a565b610fcb9190611a43565b8160030154610fda9190611a5a565b91505091939597999b5091939597999b565b34610ff78284611a5a565b1461104f5760405162461bcd60e51b815260206004820152602260248201527f48696d65785661756c74333030593a206d73672e76616c7565206d69736d61746044820152610c6d60f31b606482015260840161028f565b5f341161109e5760405162461bcd60e51b815260206004820152601a60248201527f48696d65785661756c74333030593a207a65726f2076616c7565000000000000604482015260640161028f565b81156110ae576110ae5f836114b7565b80156110bf576110bf6001826114b7565b5050565b5f5f60035f8460018111156110da576110da611aa4565b60018111156110eb576110eb611aa4565b81526020019081526020015f2090505f61110484610b6f565b90508160020154811161111a57505f9392505050565b5f82600201548261112b9190611a30565b90504780821161113b578161113d565b805b9695505050505050565b61072a600c6301e13380611a0a565b61072a6001600160641b611a30565b5f5f82116111855760405162461bcd60e51b815260040161028f90611ab8565b81610b656103c985610942565b5f546001600160a01b031633146111bb5760405162461bcd60e51b815260040161028f90611af9565b5f60035f8360018111156111d1576111d1611aa4565b60018111156111e2576111e2611aa4565b815260208101919091526040015f2060048101549091506001600160a01b031661121e5760405162461bcd60e51b815260040161028f90611b3c565b6004810180546001600160a01b03191690555f600582015581600181111561124857611248611aa4565b6040517faa499243711408b9710e6b0f1d5d8b4016ec177a8b4744b25d16df9d5e0c6e50905f90a25050565b5f546001600160a01b0316331461129d5760405162461bcd60e51b815260040161028f90611af9565b6001600160a01b038116158015906112be57505f816001600160a01b03163b115b6112da5760405162461bcd60e51b815260040161028f90611b7d565b5f60035f8460018111156112f0576112f0611aa4565b600181111561130157611301611aa4565b81526020019081526020015f2090505f62093a80426113209190611a5a565b6004830180546001600160a01b0319166001600160a01b0386169081179091556005840182905590915084600181111561135c5761135c611aa4565b6040518381527f642fffdb7417dfe97c1f4f07cdc4c27323585c6ef5a6544d1772fae45e1d93829060200160405180910390a350505050565b5f546001600160a01b031633146113be5760405162461bcd60e51b815260040161028f90611af9565b6001600160a01b0381166114145760405162461bcd60e51b815260206004820152601a60248201527f48696d65785661756c74333030593a207a65726f206f776e6572000000000000604482015260640161028f565b600180546001600160a01b0319166001600160a01b038381169182179092555f8054604051929316917f38d16b8cac22d99fc7c124b9cd0de2d3fa1faef420bfe791d8c362d765e227009190a350565b5f6064821061147457505f919050565b5f8261148260016064611a30565b61148c9190611a30565b60019081901b91506114a290600160641b611a30565b610b6582676765c793fa10079d601d1b611a43565b5f81116115065760405162461bcd60e51b815260206004820152601c60248201527f48696d65785661756c74333030593a207a65726f206465706f73697400000000604482015260640161028f565b5f60035f84600181111561151c5761151c611aa4565b600181111561152d5761152d611aa4565b81526020019081526020015f209050676765c793fa10079d601d1b8282600101546115589190611a5a565b11156115b25760405162461bcd60e51b815260206004820152602360248201527f48696d65785661756c74333030593a206578636565647320344220706f6f6c2060448201526206361760ec1b606482015260840161028f565b80600301545f036115c4574260038201555b81816001015f8282546115d79190611a5a565b909155503390508360018111156115f0576115f0611aa4565b600183015460038401546040805187815260208101939093528201527f7fa80f602f2f60a8b0ef0cdf05bf1be811fcad623541055057ba370f9f0ac39c9060600160405180910390a3505050565b5f611648836110c3565b90505f81116116a45760405162461bcd60e51b815260206004820152602260248201527f48696d65785661756c74333030593a206e6f7468696e672072656c65617361626044820152616c6560f01b606482015260840161028f565b818111156116af5750805b5f60035f8560018111156116c5576116c5611aa4565b60018111156116d6576116d6611aa4565b81526020019081526020015f20905081816002015f8282546116f89190611a5a565b909155505080546001600160a01b03165f8086600181111561171c5761171c611aa4565b1461174f576040805160048152602481019091526020810180516001600160e01b03166370f37d2760e01b179052611779565b6040805160048152602481019091526020810180516001600160e01b0316636e5ed6f760e11b1790525b90505f826001600160a01b031685836040516117959190611bc4565b5f6040518083038185875af1925050503d805f81146117cf576040519150601f19603f3d011682016040523d82523d5f602084013e6117d4565b606091505b505090508061182e576040516001600160a01b0384169086905f81818185875af1925050503d805f8114611823576040519150601f19603f3d011682016040523d82523d5f602084013e611828565b606091505b50909150505b8061188a5760405162461bcd60e51b815260206004820152602660248201527f48696d65785661756c74333030593a20746172676574207472616e736665722060448201526519985a5b195960d21b606482015260840161028f565b6001600160a01b038316338860018111156118a7576118a7611aa4565b6002870154604080518a815260208101929092527f7344a013e3f64ba6a0fdd379a937ee2f9e0d59d179eda1883fef15c08dc206a3910160405180910390a45050505092915050565b5f60208284031215611900575f5ffd5b5035919050565b803560028110611915575f5ffd5b919050565b5f6020828403121561192a575f5ffd5b61093b82611907565b5f5f60408385031215611944575f5ffd5b61194d83611907565b946020939093013593505050565b5f5f6040838503121561196c575f5ffd5b50508035926020909101359150565b6001600160a01b038116811461198f575f5ffd5b50565b5f5f604083850312156119a3575f5ffd5b6119ac83611907565b915060208301356119bc8161197b565b809150509250929050565b5f602082840312156119d7575f5ffd5b813561093b8161197b565b634e487b7160e01b5f52601260045260245ffd5b634e487b7160e01b5f52601160045260245ffd5b5f82611a1857611a186119e2565b500490565b5f82611a2b57611a2b6119e2565b500690565b8181038181111561088c5761088c6119f6565b808202811582820484141761088c5761088c6119f6565b8082018082111561088c5761088c6119f6565b6020808252601e908201527f48696d65785661756c74333030593a207265656e7472616e742063616c6c0000604082015260600190565b634e487b7160e01b5f52602160045260245ffd5b60208082526021908201527f48696d65785661756c74333030593a207a65726f207061727469636970616e746040820152607360f81b606082015260800190565b60208082526023908201527f48696d65785661756c74333030593a2063616c6c6572206973206e6f74206f776040820152623732b960e91b606082015260800190565b60208082526021908201527f48696d65785661756c74333030593a206e6f2070656e64696e672074617267656040820152601d60fa1b606082015260800190565b60208082526027908201527f48696d65785661756c74333030593a20746172676574206d75737420626520636040820152661bdb9d1c9858dd60ca1b606082015260800190565b5f82518060208501845e5f92019182525091905056fea264697066735822122095d1ec5ec29b9fbf222c7383704ad5b21bc071a1ba380f5dadbf0a68324f299664736f6c63430008260033";
