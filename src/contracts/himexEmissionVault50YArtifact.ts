// Auto-compiled from contracts/src/core/HimexEmissionVault50Y.sol (solc 0.8.38+commit.1835d247.Emscripten.clang, cancun, optimizer 200)

export const HIMEX_EMISSION_VAULT_50Y_ABI = [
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
        "internalType": "enum HimexEmissionVault50Y.Pool",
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
        "internalType": "enum HimexEmissionVault50Y.Pool",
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
        "internalType": "enum HimexEmissionVault50Y.Pool",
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
        "internalType": "enum HimexEmissionVault50Y.Pool",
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
        "internalType": "enum HimexEmissionVault50Y.Pool",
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
    "name": "TOTAL_BLOCKS_50Y",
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
        "internalType": "enum HimexEmissionVault50Y.Pool",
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
        "internalType": "enum HimexEmissionVault50Y.Pool",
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
        "internalType": "enum HimexEmissionVault50Y.Pool",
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
        "internalType": "enum HimexEmissionVault50Y.Pool",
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
        "internalType": "enum HimexEmissionVault50Y.Pool",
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
        "internalType": "enum HimexEmissionVault50Y.Pool",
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
        "internalType": "enum HimexEmissionVault50Y.Pool",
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
        "internalType": "enum HimexEmissionVault50Y.Pool",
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
        "internalType": "enum HimexEmissionVault50Y.Pool",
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
        "internalType": "enum HimexEmissionVault50Y.Pool",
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
        "internalType": "enum HimexEmissionVault50Y.Pool",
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
        "internalType": "enum HimexEmissionVault50Y.Pool",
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
        "internalType": "enum HimexEmissionVault50Y.Pool",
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

export const HIMEX_EMISSION_VAULT_50Y_BYTECODE = "0x608060405234801561000f575f5ffd5b50604051611e82380380611e8283398101604081905261002e91610213565b6001600160a01b0382161580159061004f57505f826001600160a01b03163b115b6100b55760405162461bcd60e51b815260206004820152602c60248201527f48696d65785661756c743530593a2076616c696461746f72207461726765742060448201526b1b9bdd0818dbdb9d1c9858dd60a21b60648201526084015b60405180910390fd5b6001600160a01b038116158015906100d657505f816001600160a01b03163b115b6101345760405162461bcd60e51b815260206004820152602960248201527f48696d65785661756c743530593a206d696e696e6720746172676574206e6f746044820152680818dbdb9d1c9858dd60ba1b60648201526084016100ac565b6001600160a01b038316610148573361014a565b825b5f80546001600160a01b03199081166001600160a01b03938416908117835560036020527f3617319a054d772f909f7c479a2cebe5066e836a939412e32403c99029b92eff80548316878616179055600183527fa15bc60c955c405d20d9149c709e2460f1c2d9a497496a7f46004d1772c3054c80549092169385169390931790556040517f8be0079c531659141344cd1fd0a4f28419497f9722a3daafe3b4186f6b6457e0908290a350505061025d565b6001600160a01b0381168114610210575f5ffd5b50565b5f5f5f60608486031215610225575f5ffd5b8351610230816101fc565b6020850151909350610241816101fc565b6040850151909250610252816101fc565b809150509250925092565b611c188061026a5f395ff3fe608060405260043610610220575f3560e01c806385b4d03a1161011e578063cf2feaf2116100a8578063e39a11ae1161006d578063e39a11ae14610689578063eb5c50f0146106a8578063f1eeb16f146106bc578063f2fde38b146106db578063fa01e384146106fa575f5ffd5b8063cf2feaf214610603578063d37db1d214610622578063db89a45914610636578063e1c351921461064b578063e30c39781461066a575f5ffd5b8063b179ab44116100ee578063b179ab441461051d578063b3ac67ac14610531578063b4531d0114610550578063b642de51146105d2578063bbe07ec4146105f0575f5ffd5b806385b4d03a1461048a57806387b3a209146104a95780638da5cb5b146104c85780639e9efd2f146104fe575f5ffd5b806343580063116101aa57806363f25d491161016f57806363f25d49146104195780636ffeab051461042f57806379ba5097146104435780637adbb3c1146104575780637b5a1aa114610476575f5ffd5b8063435800631461039b578063485d3834146103ba57806359bf6ff4146103d15780635be7fde8146103d95780635fd9491d14610402575f5ffd5b80631ac8664f116101f05780631ac8664f1461031657806325a53d6d1461033557806333ae28e01461035457806333c092761461036857806342a98cfd1461037c575f5ffd5b8063062e04ed1461029c5780630762cd68146102ce5780630fbc5b43146102d8578063148836a2146102f7575f5ffd5b366102985760405162461bcd60e51b815260206004820152603a60248201527f48696d65785661756c743530593a207573652066756e6456616c696461746f7260448201527f506f6f6c2829206f722066756e644d696e696e67506f6f6c282900000000000060648201526084015b60405180910390fd5b5f5ffd5b3480156102a7575f5ffd5b506102bb6102b636600461197c565b610719565b6040519081526020015b60405180910390f35b6102d661082c565b005b3480156102e3575f5ffd5b506102bb6102f236600461197c565b610839565b348015610302575f5ffd5b506102bb6103113660046119a6565b61086f565b348015610321575f5ffd5b506102bb6103303660046119a6565b6108ab565b348015610340575f5ffd5b506102bb61034f3660046119a6565b61091f565b34801561035f575f5ffd5b506102bb600581565b348015610373575f5ffd5b506102bb600c81565b348015610387575f5ffd5b506102bb6b19d971e4fe8401e74000000081565b3480156103a6575f5ffd5b506102bb6103b536600461197c565b6109b7565b3480156103c5575f5ffd5b506102bb635dfc0f0081565b6102d66109d6565b3480156103e4575f5ffd5b506103ed6109e0565b604080519283526020830191909152016102c5565b34801561040d575f5ffd5b506102bb630966018081565b348015610424575f5ffd5b506102bb62093a8081565b34801561043a575f5ffd5b506102bb603281565b34801561044e575f5ffd5b506102d6610a4e565b348015610462575f5ffd5b506102bb6104713660046119bf565b610b13565b348015610481575f5ffd5b506102bb610b7a565b348015610495575f5ffd5b506102bb6104a43660046119a6565b610b8c565b3480156104b4575f5ffd5b506102bb6104c33660046119bf565b610c32565b3480156104d3575f5ffd5b505f546104e6906001600160a01b031681565b6040516001600160a01b0390911681526020016102c5565b348015610509575f5ffd5b506102bb6105183660046119a6565b610cbb565b348015610528575f5ffd5b506102bb610d1b565b34801561053c575f5ffd5b506102d661054b3660046119a6565b610d2a565b34801561055b575f5ffd5b5061056f61056a3660046119a6565b610ee7565b604080516001600160a01b03909d168d5260208d019b909b52998b019890985260608a0196909652608089019490945260a088019290925260c087015260e0860152610100850152610120840152610140830152610160820152610180016102c5565b3480156105dd575f5ffd5b506102bb676765c793fa10079d601d1b81565b6102d66105fe3660046119e7565b611038565b34801561060e575f5ffd5b506102bb61061d3660046119a6565b61110e565b34801561062d575f5ffd5b506102bb611192565b348015610641575f5ffd5b506102bb6103ff81565b348015610656575f5ffd5b506102bb6106653660046119bf565b6111a1565b348015610675575f5ffd5b506001546104e6906001600160a01b031681565b348015610694575f5ffd5b506102d66106a33660046119a6565b6111fe565b3480156106b3575f5ffd5b506102bb600a81565b3480156106c7575f5ffd5b506102d66106d6366004611a1e565b611310565b3480156106e6575f5ffd5b506102d66106f5366004611a53565b611431565b348015610705575f5ffd5b506102bb61071436600461197c565b611500565b5f815f0361072857505f919050565b635dfc0f0082106107455750676765c793fa10079d601d1b919050565b5f610754630966018084611a96565b9050600a81106107715750676765c793fa10079d601d1b92915050565b5f610780630966018085611aa9565b90505f61078e83600a611abc565b61079e906001901b610400611abc565b90505f6103ff6107b983676765c793fa10079d601d1b611acf565b6107c39190611a96565b90505f6107cf85611500565b90505f63096601806107e18684611acf565b6107eb9190611a96565b90505f6107f88285611ae6565b9050676765c793fa10079d601d1b8111610812578061081f565b676765c793fa10079d601d1b5b9998505050505050505050565b610837600134611546565b565b5f600a821061084957505f919050565b610856600561016d611acf565b61085f83611500565b6108699190611a96565b92915050565b5f6002545f146108915760405162461bcd60e51b815260040161028f90611af9565b60016002556108a1825f196116cc565b5f60025592915050565b5f5f60035f8460018111156108c2576108c2611b30565b60018111156108d3576108d3611b30565b81526020019081526020015f2090508060010154676765c793fa10079d601d1b116108fe575f610918565b600181015461091890676765c793fa10079d601d1b611abc565b9392505050565b5f5f60035f84600181111561093657610936611b30565b600181111561094757610947611b30565b81526020019081526020015f20905080600301545f148061096c575080600301544211155b1561097957505f92915050565b5f81600301544261098a9190611abc565b9050635dfc0f0081106109a15750600a9392505050565b6109af630966018082611a96565b949350505050565b5f600a82106109c757505f919050565b610856600c6309660180611a96565b6108375f34611546565b5f5f6002545f14610a035760405162461bcd60e51b815260040161028f90611af9565b60016002555f610a128161110e565b1115610a2657610a235f5f196116cc565b91505b5f610a31600161110e565b1115610a4657610a4360015f196116cc565b90505b5f6002559091565b6001546001600160a01b03163314610aba5760405162461bcd60e51b815260206004820152602960248201527f48696d65785661756c743530593a2063616c6c6572206973206e6f742070656e6044820152683234b733a7bbb732b960b91b606482015260840161028f565b5f8054600180546001600160a01b038082166001600160a01b031980861682178755909216909255604051919092169283917f8be0079c531659141344cd1fd0a4f28419497f9722a3daafe3b4186f6b6457e09190a350565b5f5f8211610b635760405162461bcd60e51b815260206004820181905260248201527f48696d65785661756c743530593a207a65726f207061727469636970616e7473604482015260640161028f565b81610b706102f28561091f565b6109189190611a96565b610b89600c635dfc0f00611a96565b81565b5f5f60035f846001811115610ba357610ba3611b30565b6001811115610bb457610bb4611b30565b81526020019081526020015f20905080600101545f1480610bd757506003810154155b80610be6575080600301544211155b15610bf357505f92915050565b5f816003015442610c049190611abc565b90505f610c1082610719565b905080836001015410610c235780610c29565b82600101545b95945050505050565b5f6002545f14610c545760405162461bcd60e51b815260040161028f90611af9565b600160025581610ca65760405162461bcd60e51b815260206004820152601e60248201527f48696d65785661756c743530593a207a65726f206d617820616d6f756e740000604482015260640161028f565b610cb083836116cc565b5f6002559392505050565b5f5f60035f846001811115610cd257610cd2611b30565b6001811115610ce357610ce3611b30565b81526020019081526020015f2090508060020154816001015411610d07575f610918565b806002015481600101546109189190611abc565b610b89600c6309660180611a96565b5f546001600160a01b03163314610d535760405162461bcd60e51b815260040161028f90611b44565b5f60035f836001811115610d6957610d69611b30565b6001811115610d7a57610d7a611b30565b815260208101919091526040015f2060048101549091506001600160a01b03168015801590610dac57505f8260050154115b610df85760405162461bcd60e51b815260206004820181905260248201527f48696d65785661756c743530593a206e6f2070656e64696e6720746172676574604482015260640161028f565b8160050154421015610e4c5760405162461bcd60e51b815260206004820152601e60248201527f48696d65785661756c743530593a2074696d656c6f636b206163746976650000604482015260640161028f565b5f816001600160a01b03163b11610e755760405162461bcd60e51b815260040161028f90611b86565b81546001600160a01b038281166001600160a01b03198084168217865560048601805490911690555f600586015591169081856001811115610eb957610eb9611b30565b6040517fa3cd5dfec34e9fd092c749a8eaa7608beac4d22c05e0816b3fd8adfba155ca48905f90a450505050565b5f5f5f5f5f5f5f5f5f5f5f5f5f60035f8f6001811115610f0957610f09611b30565b6001811115610f1a57610f1a611b30565b815260208101919091526040015f208054600182015460028301546001600160a01b039092169f509d509b509050610f518e610b8c565b9950610f5c8e61110e565b9850610f678e610cbb565b97508060010154676765c793fa10079d601d1b11610f85575f610f9f565b6001810154610f9f90676765c793fa10079d601d1b611abc565b6003820154909750955085610fb4575f610fc8565b635dfc0f008160030154610fc89190611ae6565b9450610fd38e61091f565b9350610fde846109b7565b92505f8160030154118015610ff35750600a84105b610ffd575f611026565b630966018061100d856001611ae6565b6110179190611acf565b81600301546110269190611ae6565b91505091939597999b5091939597999b565b346110438284611ae6565b1461109a5760405162461bcd60e51b815260206004820152602160248201527f48696d65785661756c743530593a206d73672e76616c7565206d69736d6174636044820152600d60fb1b606482015260840161028f565b5f34116110e95760405162461bcd60e51b815260206004820152601960248201527f48696d65785661756c743530593a207a65726f2076616c756500000000000000604482015260640161028f565b81156110f9576110f95f83611546565b801561110a5761110a600182611546565b5050565b5f5f60035f84600181111561112557611125611b30565b600181111561113657611136611b30565b81526020019081526020015f2090505f61114f84610b8c565b90508160020154811161116557505f9392505050565b5f8260020154826111769190611abc565b9050478082116111865781611188565b805b9695505050505050565b610b89600c6301e13380611a96565b5f5f82116111f15760405162461bcd60e51b815260206004820181905260248201527f48696d65785661756c743530593a207a65726f207061727469636970616e7473604482015260640161028f565b81610b706103b58561091f565b5f546001600160a01b031633146112275760405162461bcd60e51b815260040161028f90611b44565b5f60035f83600181111561123d5761123d611b30565b600181111561124e5761124e611b30565b815260208101919091526040015f2060048101549091506001600160a01b03166112ba5760405162461bcd60e51b815260206004820181905260248201527f48696d65785661756c743530593a206e6f2070656e64696e6720746172676574604482015260640161028f565b6004810180546001600160a01b03191690555f60058201558160018111156112e4576112e4611b30565b6040517faa499243711408b9710e6b0f1d5d8b4016ec177a8b4744b25d16df9d5e0c6e50905f90a25050565b5f546001600160a01b031633146113395760405162461bcd60e51b815260040161028f90611b44565b6001600160a01b0381161580159061135a57505f816001600160a01b03163b115b6113765760405162461bcd60e51b815260040161028f90611b86565b5f60035f84600181111561138c5761138c611b30565b600181111561139d5761139d611b30565b81526020019081526020015f2090505f62093a80426113bc9190611ae6565b6004830180546001600160a01b0319166001600160a01b038616908117909155600584018290559091508460018111156113f8576113f8611b30565b6040518381527f642fffdb7417dfe97c1f4f07cdc4c27323585c6ef5a6544d1772fae45e1d93829060200160405180910390a350505050565b5f546001600160a01b0316331461145a5760405162461bcd60e51b815260040161028f90611b44565b6001600160a01b0381166114b05760405162461bcd60e51b815260206004820152601960248201527f48696d65785661756c743530593a207a65726f206f776e657200000000000000604482015260640161028f565b600180546001600160a01b0319166001600160a01b038381169182179092555f8054604051929316917f38d16b8cac22d99fc7c124b9cd0de2d3fa1faef420bfe791d8c362d765e227009190a350565b5f600a821061151057505f919050565b5f8261151e6001600a611abc565b6115289190611abc565b6001901b90506103ff610b7082676765c793fa10079d601d1b611acf565b5f81116115955760405162461bcd60e51b815260206004820152601b60248201527f48696d65785661756c743530593a207a65726f206465706f7369740000000000604482015260640161028f565b5f60035f8460018111156115ab576115ab611b30565b60018111156115bc576115bc611b30565b81526020019081526020015f209050676765c793fa10079d601d1b8282600101546115e79190611ae6565b11156116405760405162461bcd60e51b815260206004820152602260248201527f48696d65785661756c743530593a206578636565647320344220706f6f6c2063604482015261061760f41b606482015260840161028f565b80600301545f03611652574260038201555b81816001015f8282546116659190611ae6565b9091555033905083600181111561167e5761167e611b30565b600183015460038401546040805187815260208101939093528201527f7fa80f602f2f60a8b0ef0cdf05bf1be811fcad623541055057ba370f9f0ac39c9060600160405180910390a3505050565b5f6116d68361110e565b90505f81116117315760405162461bcd60e51b815260206004820152602160248201527f48696d65785661756c743530593a206e6f7468696e672072656c65617361626c6044820152606560f81b606482015260840161028f565b8181111561173c5750805b5f60035f85600181111561175257611752611b30565b600181111561176357611763611b30565b81526020019081526020015f20905081816002015f8282546117859190611ae6565b909155505080546001600160a01b03165f808660018111156117a9576117a9611b30565b146117dc576040805160048152602481019091526020810180516001600160e01b03166370f37d2760e01b179052611806565b6040805160048152602481019091526020810180516001600160e01b0316636e5ed6f760e11b1790525b90505f826001600160a01b031685836040516118229190611bcc565b5f6040518083038185875af1925050503d805f811461185c576040519150601f19603f3d011682016040523d82523d5f602084013e611861565b606091505b50509050806118bb576040516001600160a01b0384169086905f81818185875af1925050503d805f81146118b0576040519150601f19603f3d011682016040523d82523d5f602084013e6118b5565b606091505b50909150505b806119165760405162461bcd60e51b815260206004820152602560248201527f48696d65785661756c743530593a20746172676574207472616e736665722066604482015264185a5b195960da1b606482015260840161028f565b6001600160a01b0383163388600181111561193357611933611b30565b6002870154604080518a815260208101929092527f7344a013e3f64ba6a0fdd379a937ee2f9e0d59d179eda1883fef15c08dc206a3910160405180910390a45050505092915050565b5f6020828403121561198c575f5ffd5b5035919050565b8035600281106119a1575f5ffd5b919050565b5f602082840312156119b6575f5ffd5b61091882611993565b5f5f604083850312156119d0575f5ffd5b6119d983611993565b946020939093013593505050565b5f5f604083850312156119f8575f5ffd5b50508035926020909101359150565b6001600160a01b0381168114611a1b575f5ffd5b50565b5f5f60408385031215611a2f575f5ffd5b611a3883611993565b91506020830135611a4881611a07565b809150509250929050565b5f60208284031215611a63575f5ffd5b813561091881611a07565b634e487b7160e01b5f52601260045260245ffd5b634e487b7160e01b5f52601160045260245ffd5b5f82611aa457611aa4611a6e565b500490565b5f82611ab757611ab7611a6e565b500690565b8181038181111561086957610869611a82565b808202811582820484141761086957610869611a82565b8082018082111561086957610869611a82565b6020808252601d908201527f48696d65785661756c743530593a207265656e7472616e742063616c6c000000604082015260600190565b634e487b7160e01b5f52602160045260245ffd5b60208082526022908201527f48696d65785661756c743530593a2063616c6c6572206973206e6f74206f776e60408201526132b960f11b606082015260800190565b60208082526026908201527f48696d65785661756c743530593a20746172676574206d75737420626520636f6040820152651b9d1c9858dd60d21b606082015260800190565b5f82518060208501845e5f92019182525091905056fea264697066735822122051f0e8b000429269859b132f0b627caddd87c65e71a19e5637f6b3943d0ad42a64736f6c63430008260033";
