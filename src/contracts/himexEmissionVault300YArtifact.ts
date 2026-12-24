// Auto-compiled from contracts/src/core/HimexEmissionVault300Y.sol (solc 0.8.38+commit.1835d247.Emscripten.clang, cancun, optimizer=200)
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
    "name": "DECAY_BPS",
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
    "name": "ERA0_BUDGET_WEI",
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
    "name": "ONE_MINUS_R100_RAY",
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
    "name": "RATIO_RAY",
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
    "name": "RAY",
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
    "name": "RETENTION_DEN",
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
    "name": "RETENTION_NUM",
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
    "name": "TX_REQ_BASE",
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
    "name": "TX_REQ_INTERVAL",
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
    "name": "TX_REQ_STEP_DAYS",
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
      },
      {
        "internalType": "address payable",
        "name": "newTarget",
        "type": "address"
      }
    ],
    "name": "bindInitialTarget",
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
      }
    ],
    "name": "requiredTxCount",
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
        "name": "elapsed",
        "type": "uint256"
      }
    ],
    "name": "requiredTxCountForElapsed",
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

export const HIMEX_EMISSION_VAULT_300Y_BYTECODE = "0x608060405234801561000f575f5ffd5b506040516123da3803806123da83398101604081905261002e91610215565b6001600160a01b0382161580159061004f57505f826001600160a01b03163b115b6100b65760405162461bcd60e51b815260206004820152602d60248201527f48696d65785661756c74333030593a2076616c696461746f722074617267657460448201526c081b9bdd0818dbdb9d1c9858dd609a1b60648201526084015b60405180910390fd5b6001600160a01b038116158015906100d757505f816001600160a01b03163b115b6101365760405162461bcd60e51b815260206004820152602a60248201527f48696d65785661756c74333030593a206d696e696e6720746172676574206e6f6044820152691d0818dbdb9d1c9858dd60b21b60648201526084016100ad565b6001600160a01b03831661014a573361014c565b825b5f80546001600160a01b03199081166001600160a01b03938416908117835560036020527f3617319a054d772f909f7c479a2cebe5066e836a939412e32403c99029b92eff80548316878616179055600183527fa15bc60c955c405d20d9149c709e2460f1c2d9a497496a7f46004d1772c3054c80549092169385169390931790556040517f8be0079c531659141344cd1fd0a4f28419497f9722a3daafe3b4186f6b6457e0908290a350505061025f565b6001600160a01b0381168114610212575f5ffd5b50565b5f5f5f60608486031215610227575f5ffd5b8351610232816101fe565b6020850151909350610243816101fe565b6040850151909250610254816101fe565b809150509250925092565b61216e8061026c5f395ff3fe6080604052600436106102c2575f3560e01c806379ba50971161016f578063b642de51116100d8578063e30c397811610092578063f1eeb16f1161006d578063f1eeb16f1461086c578063f2fde38b1461088b578063fa01e384146108aa578063ffdb32d3146108c9575f5ffd5b8063e30c39781461082e578063e39a11ae1461084d578063eb5c50f0146104d1575f5ffd5b8063b642de5114610797578063bbe07ec4146107b5578063cf2feaf2146107c8578063d37db1d2146107e7578063e1c35192146107fb578063e2e1b40a1461081a575f5ffd5b80638da5cb5b116101295780638da5cb5b1461066e5780639e9efd2f146106a4578063a1664661146106c3578063b179ab44146106e2578063b3ac67ac146106f6578063b4531d0114610715575f5ffd5b806379ba5097146105d45780637adbb3c1146105e85780638406ff461461060757806385b4d03a1461061b57806387b3a2091461063a5780638d5d7a3614610659575f5ffd5b806342a98cfd1161022b5780635be7fde8116101e55780636cf6f937116101c05780636cf6f937146105625780636ffeab05146105815780637502c0831461059657806379800bb3146105b5575f5ffd5b80635be7fde81461050c5780635fd9491d1461053557806363f25d491461054c575f5ffd5b806342a98cfd1461047b578063435800631461049a578063485d3834146104b95780634ab29374146104d1578063552033c4146104e557806359bf6ff414610504575f5ffd5b80631ac8664f1161027c5780631ac8664f146103eb57806324d19ff11461040a57806325a53d6d1461041e57806333ae28e01461043d57806333c09276146104515780633b846cf614610465575f5ffd5b8063010b427d1461033e578063062e04ed146103655780630762cd68146103845780630fbc5b431461038e578063148836a2146103ad5780631547ee78146103cc575f5ffd5b3661033a5760405162461bcd60e51b815260206004820152603b60248201527f48696d65785661756c74333030593a207573652066756e6456616c696461746f60448201527f72506f6f6c2829206f722066756e644d696e696e67506f6f6c2829000000000060648201526084015b60405180910390fd5b5f5ffd5b348015610349575f5ffd5b506103526108e8565b6040519081526020015b60405180910390f35b348015610370575f5ffd5b5061035261037f366004611e4e565b6108fb565b61038c6109d7565b005b348015610399575f5ffd5b506103526103a8366004611e4e565b6109e4565b3480156103b8575f5ffd5b506103526103c7366004611e78565b610a1a565b3480156103d7575f5ffd5b506103526b02e87669c308736a0400000081565b3480156103f6575f5ffd5b50610352610405366004611e78565b610a56565b348015610415575f5ffd5b50610352605a81565b348015610429575f5ffd5b50610352610438366004611e78565b610aca565b348015610448575f5ffd5b50610352600381565b34801561045c575f5ffd5b50610352600c81565b348015610470575f5ffd5b50610352620d2f0081565b348015610486575f5ffd5b506103526b19d971e4fe8401e74000000081565b3480156104a5575f5ffd5b506103526104b4366004611e4e565b610b63565b3480156104c4575f5ffd5b50610352640233e85a0081565b3480156104dc575f5ffd5b50610352606481565b3480156104f0575f5ffd5b506103526b033b2e3c9fd0803ce800000081565b61038c610b82565b348015610517575f5ffd5b50610520610b8c565b6040805192835260208301919091520161035c565b348015610540575f5ffd5b506103526305a39a8081565b348015610557575f5ffd5b5061035262093a8081565b34801561056d575f5ffd5b5061035261057c366004611e4e565b610bfa565b34801561058c575f5ffd5b5061035261012c81565b3480156105a1575f5ffd5b5061038c6105b0366004611ea8565b610c2f565b3480156105c0575f5ffd5b506103526b033b289cba5b584cbcbbf30981565b3480156105df575f5ffd5b5061038c610d8d565b3480156105f3575f5ffd5b50610352610602366004611edd565b610e53565b348015610612575f5ffd5b50610352600a81565b348015610626575f5ffd5b50610352610635366004611e78565b610e8a565b348015610645575f5ffd5b50610352610654366004611edd565b610f30565b348015610664575f5ffd5b506103526103e881565b348015610679575f5ffd5b505f5461068c906001600160a01b031681565b6040516001600160a01b03909116815260200161035c565b3480156106af575f5ffd5b506103526106be366004611e78565b610fb9565b3480156106ce575f5ffd5b506103526b014ae18b6c6ce05ee74d2bb681565b3480156106ed575f5ffd5b50610352611019565b348015610701575f5ffd5b5061038c610710366004611e78565b611028565b348015610720575f5ffd5b5061073461072f366004611e78565b6111b5565b604080516001600160a01b03909d168d5260208d019b909b52998b019890985260608a0196909652608089019490945260a088019290925260c087015260e08601526101008501526101208401526101408301526101608201526101800161035c565b3480156107a2575f5ffd5b50610352676765c793fa10079d601d1b81565b61038c6107c3366004611f05565b611307565b3480156107d3575f5ffd5b506103526107e2366004611e78565b6113de565b3480156107f2575f5ffd5b50610352611462565b348015610806575f5ffd5b50610352610815366004611edd565b611471565b348015610825575f5ffd5b50610352600181565b348015610839575f5ffd5b5060015461068c906001600160a01b031681565b348015610858575f5ffd5b5061038c610867366004611e78565b61149e565b348015610877575f5ffd5b5061038c610886366004611ea8565b611580565b348015610896575f5ffd5b5061038c6108a5366004611f25565b6116a1565b3480156108b5575f5ffd5b506103526108c4366004611e4e565b611770565b3480156108d4575f5ffd5b506103526108e3366004611e78565b6117e7565b6108f8600c640233e85a00611f68565b81565b5f815f0361090a57505f919050565b640233e85a0082106109285750676765c793fa10079d601d1b919050565b5f6109376305a39a8084611f68565b9050606481106109545750676765c793fa10079d601d1b92915050565b5f6109636305a39a8085611f7b565b90505f61096f83611855565b90505f61097b84611770565b90505f6305a39a8061098d8584611f8e565b6109979190611f68565b90505f6109a48285611fa5565b9050676765c793fa10079d601d1b81116109be57806109cb565b676765c793fa10079d601d1b5b98975050505050505050565b6109e26001346118fb565b565b5f606482106109f457505f919050565b610a01600361016d611f8e565b610a0a83611770565b610a149190611f68565b92915050565b5f6002545f14610a3c5760405162461bcd60e51b815260040161033190611fb8565b6001600255610a4c825f19611a82565b5f60025592915050565b5f5f60035f846001811115610a6d57610a6d611fef565b6001811115610a7e57610a7e611fef565b81526020019081526020015f2090508060010154676765c793fa10079d601d1b11610aa9575f610ac3565b6001810154610ac390676765c793fa10079d601d1b612003565b9392505050565b5f5f60035f846001811115610ae157610ae1611fef565b6001811115610af257610af2611fef565b81526020019081526020015f20905080600301545f1480610b17575080600301544211155b15610b2457505f92915050565b5f816003015442610b359190612003565b9050640233e85a008110610b4d575060649392505050565b610b5b6305a39a8082611f68565b949350505050565b5f60648210610b7357505f919050565b610a01600c6305a39a80611f68565b6109e25f346118fb565b5f5f6002545f14610baf5760405162461bcd60e51b815260040161033190611fb8565b60016002555f610bbe816113de565b1115610bd257610bcf5f5f19611a82565b91505b5f610bdd60016113de565b1115610bf257610bef60015f19611a82565b90505b5f6002559091565b5f5f640233e85a008311610c0e5782610c15565b640233e85a005b9050610c24620d2f0082611f68565b610ac3906001611fa5565b5f546001600160a01b03163314610c585760405162461bcd60e51b815260040161033190612016565b5f60035f846001811115610c6e57610c6e611fef565b6001811115610c7f57610c7f611fef565b815260208101919091526040015f2080549091506001600160a01b031615610cf55760405162461bcd60e51b8152602060048201526024808201527f48696d65785661756c74333030593a2074617267657420616c726561647920626044820152631bdd5b9960e21b6064820152608401610331565b6001600160a01b03821615801590610d1657505f826001600160a01b03163b115b610d325760405162461bcd60e51b815260040161033190612059565b80546001600160a01b0319166001600160a01b03831690811782555f846001811115610d6057610d60611fef565b6040517fa3cd5dfec34e9fd092c749a8eaa7608beac4d22c05e0816b3fd8adfba155ca48905f90a4505050565b6001546001600160a01b03163314610dfa5760405162461bcd60e51b815260206004820152602a60248201527f48696d65785661756c74333030593a2063616c6c6572206973206e6f74207065604482015269373234b733a7bbb732b960b11b6064820152608401610331565b5f8054600180546001600160a01b038082166001600160a01b031980861682178755909216909255604051919092169283917f8be0079c531659141344cd1fd0a4f28419497f9722a3daafe3b4186f6b6457e09190a350565b5f5f8211610e735760405162461bcd60e51b8152600401610331906120a0565b81610e806103a885610aca565b610ac39190611f68565b5f5f60035f846001811115610ea157610ea1611fef565b6001811115610eb257610eb2611fef565b81526020019081526020015f20905080600101545f1480610ed557506003810154155b80610ee4575080600301544211155b15610ef157505f92915050565b5f816003015442610f029190612003565b90505f610f0e826108fb565b905080836001015410610f215780610f27565b82600101545b95945050505050565b5f6002545f14610f525760405162461bcd60e51b815260040161033190611fb8565b600160025581610fa45760405162461bcd60e51b815260206004820152601f60248201527f48696d65785661756c74333030593a207a65726f206d617820616d6f756e74006044820152606401610331565b610fae8383611a82565b5f6002559392505050565b5f5f60035f846001811115610fd057610fd0611fef565b6001811115610fe157610fe1611fef565b81526020019081526020015f2090508060020154816001015411611005575f610ac3565b80600201548160010154610ac39190612003565b6108f8600c6305a39a80611f68565b5f546001600160a01b031633146110515760405162461bcd60e51b815260040161033190612016565b5f60035f83600181111561106757611067611fef565b600181111561107857611078611fef565b815260208101919091526040015f2060048101549091506001600160a01b031680158015906110aa57505f8260050154115b6110c65760405162461bcd60e51b8152600401610331906120e1565b816005015442101561111a5760405162461bcd60e51b815260206004820152601f60248201527f48696d65785661756c74333030593a2074696d656c6f636b20616374697665006044820152606401610331565b5f816001600160a01b03163b116111435760405162461bcd60e51b815260040161033190612059565b81546001600160a01b038281166001600160a01b03198084168217865560048601805490911690555f60058601559116908185600181111561118757611187611fef565b6040517fa3cd5dfec34e9fd092c749a8eaa7608beac4d22c05e0816b3fd8adfba155ca48905f90a450505050565b5f5f5f5f5f5f5f5f5f5f5f5f5f60035f8f60018111156111d7576111d7611fef565b60018111156111e8576111e8611fef565b815260208101919091526040015f208054600182015460028301546001600160a01b039092169f509d509b50905061121f8e610e8a565b995061122a8e6113de565b98506112358e610fb9565b97508060010154676765c793fa10079d601d1b11611253575f61126d565b600181015461126d90676765c793fa10079d601d1b612003565b6003820154909750955085611282575f611297565b640233e85a0081600301546112979190611fa5565b94506112a28e610aca565b93506112ad84610b63565b92505f81600301541180156112c25750606484105b6112cc575f6112f5565b6305a39a806112dc856001611fa5565b6112e69190611f8e565b81600301546112f59190611fa5565b91505091939597999b5091939597999b565b346113128284611fa5565b1461136a5760405162461bcd60e51b815260206004820152602260248201527f48696d65785661756c74333030593a206d73672e76616c7565206d69736d61746044820152610c6d60f31b6064820152608401610331565b5f34116113b95760405162461bcd60e51b815260206004820152601a60248201527f48696d65785661756c74333030593a207a65726f2076616c75650000000000006044820152606401610331565b81156113c9576113c95f836118fb565b80156113da576113da6001826118fb565b5050565b5f5f60035f8460018111156113f5576113f5611fef565b600181111561140657611406611fef565b81526020019081526020015f2090505f61141f84610e8a565b90508160020154811161143557505f9392505050565b5f8260020154826114469190612003565b9050478082116114565781611458565b805b9695505050505050565b6108f8600c6301e13380611f68565b5f5f82116114915760405162461bcd60e51b8152600401610331906120a0565b81610e806104b485610aca565b5f546001600160a01b031633146114c75760405162461bcd60e51b815260040161033190612016565b5f60035f8360018111156114dd576114dd611fef565b60018111156114ee576114ee611fef565b815260208101919091526040015f2060048101549091506001600160a01b031661152a5760405162461bcd60e51b8152600401610331906120e1565b6004810180546001600160a01b03191690555f600582015581600181111561155457611554611fef565b6040517faa499243711408b9710e6b0f1d5d8b4016ec177a8b4744b25d16df9d5e0c6e50905f90a25050565b5f546001600160a01b031633146115a95760405162461bcd60e51b815260040161033190612016565b6001600160a01b038116158015906115ca57505f816001600160a01b03163b115b6115e65760405162461bcd60e51b815260040161033190612059565b5f60035f8460018111156115fc576115fc611fef565b600181111561160d5761160d611fef565b81526020019081526020015f2090505f62093a804261162c9190611fa5565b6004830180546001600160a01b0319166001600160a01b0386169081179091556005840182905590915084600181111561166857611668611fef565b6040518381527f642fffdb7417dfe97c1f4f07cdc4c27323585c6ef5a6544d1772fae45e1d93829060200160405180910390a350505050565b5f546001600160a01b031633146116ca5760405162461bcd60e51b815260040161033190612016565b6001600160a01b0381166117205760405162461bcd60e51b815260206004820152601a60248201527f48696d65785661756c74333030593a207a65726f206f776e65720000000000006044820152606401610331565b600180546001600160a01b0319166001600160a01b038381169182179092555f8054604051929316917f38d16b8cac22d99fc7c124b9cd0de2d3fa1faef420bfe791d8c362d765e227009190a350565b5f6064821061178057505f919050565b61178c60016064612003565b82036117bb576117a66117a160016064612003565b611855565b610a1490676765c793fa10079d601d1b612003565b6b033b2e3c9fd0803ce80000006117d183611d98565b610a0a906b014ae18b6c6ce05ee74d2bb6611f8e565b5f5f60035f8460018111156117fe576117fe611fef565b600181111561180f5761180f611fef565b81526020019081526020015f20905080600301545f1480611834575080600301544211155b156118425750600192915050565b610ac381600301544261057c9190612003565b5f815f0361186457505f919050565b6064821061187e5750676765c793fa10079d601d1b919050565b5f61188883611d98565b61189e906b033b2e3c9fd0803ce8000000612003565b90505f6b033b289cba5b584cbcbbf3096118c383676765c793fa10079d601d1b611f8e565b6118cd9190611f68565b9050676765c793fa10079d601d1b81116118e75780610b5b565b676765c793fa10079d601d1b949350505050565b5f811161194a5760405162461bcd60e51b815260206004820152601c60248201527f48696d65785661756c74333030593a207a65726f206465706f736974000000006044820152606401610331565b5f60035f84600181111561196057611960611fef565b600181111561197157611971611fef565b81526020019081526020015f209050676765c793fa10079d601d1b82826001015461199c9190611fa5565b11156119f65760405162461bcd60e51b815260206004820152602360248201527f48696d65785661756c74333030593a206578636565647320344220706f6f6c2060448201526206361760ec1b6064820152608401610331565b80600301545f03611a08574260038201555b81816001015f828254611a1b9190611fa5565b90915550339050836001811115611a3457611a34611fef565b600183015460038401546040805187815260208101939093528201527f7fa80f602f2f60a8b0ef0cdf05bf1be811fcad623541055057ba370f9f0ac39c9060600160405180910390a3505050565b5f611a8c836113de565b90505f8111611ae85760405162461bcd60e51b815260206004820152602260248201527f48696d65785661756c74333030593a206e6f7468696e672072656c65617361626044820152616c6560f01b6064820152608401610331565b81811115611af35750805b5f60035f856001811115611b0957611b09611fef565b6001811115611b1a57611b1a611fef565b81526020019081526020015f20905081816002015f828254611b3c9190611fa5565b909155505080546001600160a01b03168015801590611b6457505f816001600160a01b03163b115b611bb05760405162461bcd60e51b815260206004820181905260248201527f48696d65785661756c74333030593a20746172676574206e6f7420626f756e646044820152606401610331565b5f80866001811115611bc457611bc4611fef565b14611bf7576040805160048152602481019091526020810180516001600160e01b03166370f37d2760e01b179052611c21565b6040805160048152602481019091526020810180516001600160e01b0316636e5ed6f760e11b1790525b90505f826001600160a01b03168583604051611c3d9190612122565b5f6040518083038185875af1925050503d805f8114611c77576040519150601f19603f3d011682016040523d82523d5f602084013e611c7c565b606091505b5050905080611cd6576040516001600160a01b0384169086905f81818185875af1925050503d805f8114611ccb576040519150601f19603f3d011682016040523d82523d5f602084013e611cd0565b606091505b50909150505b80611d325760405162461bcd60e51b815260206004820152602660248201527f48696d65785661756c74333030593a20746172676574207472616e736665722060448201526519985a5b195960d21b6064820152608401610331565b6001600160a01b03831633886001811115611d4f57611d4f611fef565b6002870154604080518a815260208101929092527f7344a013e3f64ba6a0fdd379a937ee2f9e0d59d179eda1883fef15c08dc206a3910160405180910390a45050505092915050565b6b033b2e3c9fd0803ce80000006b02e87669c308736a040000005b8215611e485782600116600103611dfd576b033b2e3c9fd0803ce8000000611ddc600282611f68565b611de68385611f8e565b611df09190611fa5565b611dfa9190611f68565b91505b60019290921c918215611e43576b033b2e3c9fd0803ce8000000611e22600282611f68565b611e2c8380611f8e565b611e369190611fa5565b611e409190611f68565b90505b611db3565b50919050565b5f60208284031215611e5e575f5ffd5b5035919050565b803560028110611e73575f5ffd5b919050565b5f60208284031215611e88575f5ffd5b610ac382611e65565b6001600160a01b0381168114611ea5575f5ffd5b50565b5f5f60408385031215611eb9575f5ffd5b611ec283611e65565b91506020830135611ed281611e91565b809150509250929050565b5f5f60408385031215611eee575f5ffd5b611ef783611e65565b946020939093013593505050565b5f5f60408385031215611f16575f5ffd5b50508035926020909101359150565b5f60208284031215611f35575f5ffd5b8135610ac381611e91565b634e487b7160e01b5f52601260045260245ffd5b634e487b7160e01b5f52601160045260245ffd5b5f82611f7657611f76611f40565b500490565b5f82611f8957611f89611f40565b500690565b8082028115828204841417610a1457610a14611f54565b80820180821115610a1457610a14611f54565b6020808252601e908201527f48696d65785661756c74333030593a207265656e7472616e742063616c6c0000604082015260600190565b634e487b7160e01b5f52602160045260245ffd5b81810381811115610a1457610a14611f54565b60208082526023908201527f48696d65785661756c74333030593a2063616c6c6572206973206e6f74206f776040820152623732b960e91b606082015260800190565b60208082526027908201527f48696d65785661756c74333030593a20746172676574206d75737420626520636040820152661bdb9d1c9858dd60ca1b606082015260800190565b60208082526021908201527f48696d65785661756c74333030593a207a65726f207061727469636970616e746040820152607360f81b606082015260800190565b60208082526021908201527f48696d65785661756c74333030593a206e6f2070656e64696e672074617267656040820152601d60fa1b606082015260800190565b5f82518060208501845e5f92019182525091905056fea2646970667358221220978391d76f63cba94965be2a6f29053820954f29a3e080c5dc1dc40bc44e30d964736f6c63430008260033";

export const HIMEX_EMISSION_VAULT_300Y_DEPLOYED_BYTECODE = "0x6080604052600436106102c2575f3560e01c806379ba50971161016f578063b642de51116100d8578063e30c397811610092578063f1eeb16f1161006d578063f1eeb16f1461086c578063f2fde38b1461088b578063fa01e384146108aa578063ffdb32d3146108c9575f5ffd5b8063e30c39781461082e578063e39a11ae1461084d578063eb5c50f0146104d1575f5ffd5b8063b642de5114610797578063bbe07ec4146107b5578063cf2feaf2146107c8578063d37db1d2146107e7578063e1c35192146107fb578063e2e1b40a1461081a575f5ffd5b80638da5cb5b116101295780638da5cb5b1461066e5780639e9efd2f146106a4578063a1664661146106c3578063b179ab44146106e2578063b3ac67ac146106f6578063b4531d0114610715575f5ffd5b806379ba5097146105d45780637adbb3c1146105e85780638406ff461461060757806385b4d03a1461061b57806387b3a2091461063a5780638d5d7a3614610659575f5ffd5b806342a98cfd1161022b5780635be7fde8116101e55780636cf6f937116101c05780636cf6f937146105625780636ffeab05146105815780637502c0831461059657806379800bb3146105b5575f5ffd5b80635be7fde81461050c5780635fd9491d1461053557806363f25d491461054c575f5ffd5b806342a98cfd1461047b578063435800631461049a578063485d3834146104b95780634ab29374146104d1578063552033c4146104e557806359bf6ff414610504575f5ffd5b80631ac8664f1161027c5780631ac8664f146103eb57806324d19ff11461040a57806325a53d6d1461041e57806333ae28e01461043d57806333c09276146104515780633b846cf614610465575f5ffd5b8063010b427d1461033e578063062e04ed146103655780630762cd68146103845780630fbc5b431461038e578063148836a2146103ad5780631547ee78146103cc575f5ffd5b3661033a5760405162461bcd60e51b815260206004820152603b60248201527f48696d65785661756c74333030593a207573652066756e6456616c696461746f60448201527f72506f6f6c2829206f722066756e644d696e696e67506f6f6c2829000000000060648201526084015b60405180910390fd5b5f5ffd5b348015610349575f5ffd5b506103526108e8565b6040519081526020015b60405180910390f35b348015610370575f5ffd5b5061035261037f366004611e4e565b6108fb565b61038c6109d7565b005b348015610399575f5ffd5b506103526103a8366004611e4e565b6109e4565b3480156103b8575f5ffd5b506103526103c7366004611e78565b610a1a565b3480156103d7575f5ffd5b506103526b02e87669c308736a0400000081565b3480156103f6575f5ffd5b50610352610405366004611e78565b610a56565b348015610415575f5ffd5b50610352605a81565b348015610429575f5ffd5b50610352610438366004611e78565b610aca565b348015610448575f5ffd5b50610352600381565b34801561045c575f5ffd5b50610352600c81565b348015610470575f5ffd5b50610352620d2f0081565b348015610486575f5ffd5b506103526b19d971e4fe8401e74000000081565b3480156104a5575f5ffd5b506103526104b4366004611e4e565b610b63565b3480156104c4575f5ffd5b50610352640233e85a0081565b3480156104dc575f5ffd5b50610352606481565b3480156104f0575f5ffd5b506103526b033b2e3c9fd0803ce800000081565b61038c610b82565b348015610517575f5ffd5b50610520610b8c565b6040805192835260208301919091520161035c565b348015610540575f5ffd5b506103526305a39a8081565b348015610557575f5ffd5b5061035262093a8081565b34801561056d575f5ffd5b5061035261057c366004611e4e565b610bfa565b34801561058c575f5ffd5b5061035261012c81565b3480156105a1575f5ffd5b5061038c6105b0366004611ea8565b610c2f565b3480156105c0575f5ffd5b506103526b033b289cba5b584cbcbbf30981565b3480156105df575f5ffd5b5061038c610d8d565b3480156105f3575f5ffd5b50610352610602366004611edd565b610e53565b348015610612575f5ffd5b50610352600a81565b348015610626575f5ffd5b50610352610635366004611e78565b610e8a565b348015610645575f5ffd5b50610352610654366004611edd565b610f30565b348015610664575f5ffd5b506103526103e881565b348015610679575f5ffd5b505f5461068c906001600160a01b031681565b6040516001600160a01b03909116815260200161035c565b3480156106af575f5ffd5b506103526106be366004611e78565b610fb9565b3480156106ce575f5ffd5b506103526b014ae18b6c6ce05ee74d2bb681565b3480156106ed575f5ffd5b50610352611019565b348015610701575f5ffd5b5061038c610710366004611e78565b611028565b348015610720575f5ffd5b5061073461072f366004611e78565b6111b5565b604080516001600160a01b03909d168d5260208d019b909b52998b019890985260608a0196909652608089019490945260a088019290925260c087015260e08601526101008501526101208401526101408301526101608201526101800161035c565b3480156107a2575f5ffd5b50610352676765c793fa10079d601d1b81565b61038c6107c3366004611f05565b611307565b3480156107d3575f5ffd5b506103526107e2366004611e78565b6113de565b3480156107f2575f5ffd5b50610352611462565b348015610806575f5ffd5b50610352610815366004611edd565b611471565b348015610825575f5ffd5b50610352600181565b348015610839575f5ffd5b5060015461068c906001600160a01b031681565b348015610858575f5ffd5b5061038c610867366004611e78565b61149e565b348015610877575f5ffd5b5061038c610886366004611ea8565b611580565b348015610896575f5ffd5b5061038c6108a5366004611f25565b6116a1565b3480156108b5575f5ffd5b506103526108c4366004611e4e565b611770565b3480156108d4575f5ffd5b506103526108e3366004611e78565b6117e7565b6108f8600c640233e85a00611f68565b81565b5f815f0361090a57505f919050565b640233e85a0082106109285750676765c793fa10079d601d1b919050565b5f6109376305a39a8084611f68565b9050606481106109545750676765c793fa10079d601d1b92915050565b5f6109636305a39a8085611f7b565b90505f61096f83611855565b90505f61097b84611770565b90505f6305a39a8061098d8584611f8e565b6109979190611f68565b90505f6109a48285611fa5565b9050676765c793fa10079d601d1b81116109be57806109cb565b676765c793fa10079d601d1b5b98975050505050505050565b6109e26001346118fb565b565b5f606482106109f457505f919050565b610a01600361016d611f8e565b610a0a83611770565b610a149190611f68565b92915050565b5f6002545f14610a3c5760405162461bcd60e51b815260040161033190611fb8565b6001600255610a4c825f19611a82565b5f60025592915050565b5f5f60035f846001811115610a6d57610a6d611fef565b6001811115610a7e57610a7e611fef565b81526020019081526020015f2090508060010154676765c793fa10079d601d1b11610aa9575f610ac3565b6001810154610ac390676765c793fa10079d601d1b612003565b9392505050565b5f5f60035f846001811115610ae157610ae1611fef565b6001811115610af257610af2611fef565b81526020019081526020015f20905080600301545f1480610b17575080600301544211155b15610b2457505f92915050565b5f816003015442610b359190612003565b9050640233e85a008110610b4d575060649392505050565b610b5b6305a39a8082611f68565b949350505050565b5f60648210610b7357505f919050565b610a01600c6305a39a80611f68565b6109e25f346118fb565b5f5f6002545f14610baf5760405162461bcd60e51b815260040161033190611fb8565b60016002555f610bbe816113de565b1115610bd257610bcf5f5f19611a82565b91505b5f610bdd60016113de565b1115610bf257610bef60015f19611a82565b90505b5f6002559091565b5f5f640233e85a008311610c0e5782610c15565b640233e85a005b9050610c24620d2f0082611f68565b610ac3906001611fa5565b5f546001600160a01b03163314610c585760405162461bcd60e51b815260040161033190612016565b5f60035f846001811115610c6e57610c6e611fef565b6001811115610c7f57610c7f611fef565b815260208101919091526040015f2080549091506001600160a01b031615610cf55760405162461bcd60e51b8152602060048201526024808201527f48696d65785661756c74333030593a2074617267657420616c726561647920626044820152631bdd5b9960e21b6064820152608401610331565b6001600160a01b03821615801590610d1657505f826001600160a01b03163b115b610d325760405162461bcd60e51b815260040161033190612059565b80546001600160a01b0319166001600160a01b03831690811782555f846001811115610d6057610d60611fef565b6040517fa3cd5dfec34e9fd092c749a8eaa7608beac4d22c05e0816b3fd8adfba155ca48905f90a4505050565b6001546001600160a01b03163314610dfa5760405162461bcd60e51b815260206004820152602a60248201527f48696d65785661756c74333030593a2063616c6c6572206973206e6f74207065604482015269373234b733a7bbb732b960b11b6064820152608401610331565b5f8054600180546001600160a01b038082166001600160a01b031980861682178755909216909255604051919092169283917f8be0079c531659141344cd1fd0a4f28419497f9722a3daafe3b4186f6b6457e09190a350565b5f5f8211610e735760405162461bcd60e51b8152600401610331906120a0565b81610e806103a885610aca565b610ac39190611f68565b5f5f60035f846001811115610ea157610ea1611fef565b6001811115610eb257610eb2611fef565b81526020019081526020015f20905080600101545f1480610ed557506003810154155b80610ee4575080600301544211155b15610ef157505f92915050565b5f816003015442610f029190612003565b90505f610f0e826108fb565b905080836001015410610f215780610f27565b82600101545b95945050505050565b5f6002545f14610f525760405162461bcd60e51b815260040161033190611fb8565b600160025581610fa45760405162461bcd60e51b815260206004820152601f60248201527f48696d65785661756c74333030593a207a65726f206d617820616d6f756e74006044820152606401610331565b610fae8383611a82565b5f6002559392505050565b5f5f60035f846001811115610fd057610fd0611fef565b6001811115610fe157610fe1611fef565b81526020019081526020015f2090508060020154816001015411611005575f610ac3565b80600201548160010154610ac39190612003565b6108f8600c6305a39a80611f68565b5f546001600160a01b031633146110515760405162461bcd60e51b815260040161033190612016565b5f60035f83600181111561106757611067611fef565b600181111561107857611078611fef565b815260208101919091526040015f2060048101549091506001600160a01b031680158015906110aa57505f8260050154115b6110c65760405162461bcd60e51b8152600401610331906120e1565b816005015442101561111a5760405162461bcd60e51b815260206004820152601f60248201527f48696d65785661756c74333030593a2074696d656c6f636b20616374697665006044820152606401610331565b5f816001600160a01b03163b116111435760405162461bcd60e51b815260040161033190612059565b81546001600160a01b038281166001600160a01b03198084168217865560048601805490911690555f60058601559116908185600181111561118757611187611fef565b6040517fa3cd5dfec34e9fd092c749a8eaa7608beac4d22c05e0816b3fd8adfba155ca48905f90a450505050565b5f5f5f5f5f5f5f5f5f5f5f5f5f60035f8f60018111156111d7576111d7611fef565b60018111156111e8576111e8611fef565b815260208101919091526040015f208054600182015460028301546001600160a01b039092169f509d509b50905061121f8e610e8a565b995061122a8e6113de565b98506112358e610fb9565b97508060010154676765c793fa10079d601d1b11611253575f61126d565b600181015461126d90676765c793fa10079d601d1b612003565b6003820154909750955085611282575f611297565b640233e85a0081600301546112979190611fa5565b94506112a28e610aca565b93506112ad84610b63565b92505f81600301541180156112c25750606484105b6112cc575f6112f5565b6305a39a806112dc856001611fa5565b6112e69190611f8e565b81600301546112f59190611fa5565b91505091939597999b5091939597999b565b346113128284611fa5565b1461136a5760405162461bcd60e51b815260206004820152602260248201527f48696d65785661756c74333030593a206d73672e76616c7565206d69736d61746044820152610c6d60f31b6064820152608401610331565b5f34116113b95760405162461bcd60e51b815260206004820152601a60248201527f48696d65785661756c74333030593a207a65726f2076616c75650000000000006044820152606401610331565b81156113c9576113c95f836118fb565b80156113da576113da6001826118fb565b5050565b5f5f60035f8460018111156113f5576113f5611fef565b600181111561140657611406611fef565b81526020019081526020015f2090505f61141f84610e8a565b90508160020154811161143557505f9392505050565b5f8260020154826114469190612003565b9050478082116114565781611458565b805b9695505050505050565b6108f8600c6301e13380611f68565b5f5f82116114915760405162461bcd60e51b8152600401610331906120a0565b81610e806104b485610aca565b5f546001600160a01b031633146114c75760405162461bcd60e51b815260040161033190612016565b5f60035f8360018111156114dd576114dd611fef565b60018111156114ee576114ee611fef565b815260208101919091526040015f2060048101549091506001600160a01b031661152a5760405162461bcd60e51b8152600401610331906120e1565b6004810180546001600160a01b03191690555f600582015581600181111561155457611554611fef565b6040517faa499243711408b9710e6b0f1d5d8b4016ec177a8b4744b25d16df9d5e0c6e50905f90a25050565b5f546001600160a01b031633146115a95760405162461bcd60e51b815260040161033190612016565b6001600160a01b038116158015906115ca57505f816001600160a01b03163b115b6115e65760405162461bcd60e51b815260040161033190612059565b5f60035f8460018111156115fc576115fc611fef565b600181111561160d5761160d611fef565b81526020019081526020015f2090505f62093a804261162c9190611fa5565b6004830180546001600160a01b0319166001600160a01b0386169081179091556005840182905590915084600181111561166857611668611fef565b6040518381527f642fffdb7417dfe97c1f4f07cdc4c27323585c6ef5a6544d1772fae45e1d93829060200160405180910390a350505050565b5f546001600160a01b031633146116ca5760405162461bcd60e51b815260040161033190612016565b6001600160a01b0381166117205760405162461bcd60e51b815260206004820152601a60248201527f48696d65785661756c74333030593a207a65726f206f776e65720000000000006044820152606401610331565b600180546001600160a01b0319166001600160a01b038381169182179092555f8054604051929316917f38d16b8cac22d99fc7c124b9cd0de2d3fa1faef420bfe791d8c362d765e227009190a350565b5f6064821061178057505f919050565b61178c60016064612003565b82036117bb576117a66117a160016064612003565b611855565b610a1490676765c793fa10079d601d1b612003565b6b033b2e3c9fd0803ce80000006117d183611d98565b610a0a906b014ae18b6c6ce05ee74d2bb6611f8e565b5f5f60035f8460018111156117fe576117fe611fef565b600181111561180f5761180f611fef565b81526020019081526020015f20905080600301545f1480611834575080600301544211155b156118425750600192915050565b610ac381600301544261057c9190612003565b5f815f0361186457505f919050565b6064821061187e5750676765c793fa10079d601d1b919050565b5f61188883611d98565b61189e906b033b2e3c9fd0803ce8000000612003565b90505f6b033b289cba5b584cbcbbf3096118c383676765c793fa10079d601d1b611f8e565b6118cd9190611f68565b9050676765c793fa10079d601d1b81116118e75780610b5b565b676765c793fa10079d601d1b949350505050565b5f811161194a5760405162461bcd60e51b815260206004820152601c60248201527f48696d65785661756c74333030593a207a65726f206465706f736974000000006044820152606401610331565b5f60035f84600181111561196057611960611fef565b600181111561197157611971611fef565b81526020019081526020015f209050676765c793fa10079d601d1b82826001015461199c9190611fa5565b11156119f65760405162461bcd60e51b815260206004820152602360248201527f48696d65785661756c74333030593a206578636565647320344220706f6f6c2060448201526206361760ec1b6064820152608401610331565b80600301545f03611a08574260038201555b81816001015f828254611a1b9190611fa5565b90915550339050836001811115611a3457611a34611fef565b600183015460038401546040805187815260208101939093528201527f7fa80f602f2f60a8b0ef0cdf05bf1be811fcad623541055057ba370f9f0ac39c9060600160405180910390a3505050565b5f611a8c836113de565b90505f8111611ae85760405162461bcd60e51b815260206004820152602260248201527f48696d65785661756c74333030593a206e6f7468696e672072656c65617361626044820152616c6560f01b6064820152608401610331565b81811115611af35750805b5f60035f856001811115611b0957611b09611fef565b6001811115611b1a57611b1a611fef565b81526020019081526020015f20905081816002015f828254611b3c9190611fa5565b909155505080546001600160a01b03168015801590611b6457505f816001600160a01b03163b115b611bb05760405162461bcd60e51b815260206004820181905260248201527f48696d65785661756c74333030593a20746172676574206e6f7420626f756e646044820152606401610331565b5f80866001811115611bc457611bc4611fef565b14611bf7576040805160048152602481019091526020810180516001600160e01b03166370f37d2760e01b179052611c21565b6040805160048152602481019091526020810180516001600160e01b0316636e5ed6f760e11b1790525b90505f826001600160a01b03168583604051611c3d9190612122565b5f6040518083038185875af1925050503d805f8114611c77576040519150601f19603f3d011682016040523d82523d5f602084013e611c7c565b606091505b5050905080611cd6576040516001600160a01b0384169086905f81818185875af1925050503d805f8114611ccb576040519150601f19603f3d011682016040523d82523d5f602084013e611cd0565b606091505b50909150505b80611d325760405162461bcd60e51b815260206004820152602660248201527f48696d65785661756c74333030593a20746172676574207472616e736665722060448201526519985a5b195960d21b6064820152608401610331565b6001600160a01b03831633886001811115611d4f57611d4f611fef565b6002870154604080518a815260208101929092527f7344a013e3f64ba6a0fdd379a937ee2f9e0d59d179eda1883fef15c08dc206a3910160405180910390a45050505092915050565b6b033b2e3c9fd0803ce80000006b02e87669c308736a040000005b8215611e485782600116600103611dfd576b033b2e3c9fd0803ce8000000611ddc600282611f68565b611de68385611f8e565b611df09190611fa5565b611dfa9190611f68565b91505b60019290921c918215611e43576b033b2e3c9fd0803ce8000000611e22600282611f68565b611e2c8380611f8e565b611e369190611fa5565b611e409190611f68565b90505b611db3565b50919050565b5f60208284031215611e5e575f5ffd5b5035919050565b803560028110611e73575f5ffd5b919050565b5f60208284031215611e88575f5ffd5b610ac382611e65565b6001600160a01b0381168114611ea5575f5ffd5b50565b5f5f60408385031215611eb9575f5ffd5b611ec283611e65565b91506020830135611ed281611e91565b809150509250929050565b5f5f60408385031215611eee575f5ffd5b611ef783611e65565b946020939093013593505050565b5f5f60408385031215611f16575f5ffd5b50508035926020909101359150565b5f60208284031215611f35575f5ffd5b8135610ac381611e91565b634e487b7160e01b5f52601260045260245ffd5b634e487b7160e01b5f52601160045260245ffd5b5f82611f7657611f76611f40565b500490565b5f82611f8957611f89611f40565b500690565b8082028115828204841417610a1457610a14611f54565b80820180821115610a1457610a14611f54565b6020808252601e908201527f48696d65785661756c74333030593a207265656e7472616e742063616c6c0000604082015260600190565b634e487b7160e01b5f52602160045260245ffd5b81810381811115610a1457610a14611f54565b60208082526023908201527f48696d65785661756c74333030593a2063616c6c6572206973206e6f74206f776040820152623732b960e91b606082015260800190565b60208082526027908201527f48696d65785661756c74333030593a20746172676574206d75737420626520636040820152661bdb9d1c9858dd60ca1b606082015260800190565b60208082526021908201527f48696d65785661756c74333030593a207a65726f207061727469636970616e746040820152607360f81b606082015260800190565b60208082526021908201527f48696d65785661756c74333030593a206e6f2070656e64696e672074617267656040820152601d60fa1b606082015260800190565b5f82518060208501845e5f92019182525091905056fea2646970667358221220978391d76f63cba94965be2a6f29053820954f29a3e080c5dc1dc40bc44e30d964736f6c63430008260033";
