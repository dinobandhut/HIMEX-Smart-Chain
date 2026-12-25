// Auto-compiled from contracts/src/core/HimexEmissionVault300Y_3Pool.sol (solc 0.8.38+commit.1835d247.Emscripten.clang, cancun, optimizer=200)
export const HIMEX_EMISSION_VAULT_300Y_3POOL_ABI = [
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "initialOwner",
        "type": "address"
      },
      {
        "internalType": "address payable",
        "name": "validatorTarget",
        "type": "address"
      },
      {
        "internalType": "address payable",
        "name": "miningTarget",
        "type": "address"
      },
      {
        "internalType": "address payable",
        "name": "communityTarget",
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
        "internalType": "enum HimexEmissionVault300Y_3Pool.Pool",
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
        "internalType": "enum HimexEmissionVault300Y_3Pool.Pool",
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
        "internalType": "enum HimexEmissionVault300Y_3Pool.Pool",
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
        "internalType": "enum HimexEmissionVault300Y_3Pool.Pool",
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
        "internalType": "enum HimexEmissionVault300Y_3Pool.Pool",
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
    "stateMutability": "payable",
    "type": "fallback"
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
    "name": "COMMUNITY_CAP_WEI",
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
    "name": "MINING_CAP_WEI",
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
    "name": "POOL_3B_ERA0_BUDGET_WEI",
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
    "name": "TOTAL_CAP_WEI",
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
    "name": "VALIDATOR_CAP_WEI",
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
    "name": "VALIDATOR_ERA0_BUDGET_WEI",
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
        "internalType": "enum HimexEmissionVault300Y_3Pool.Pool",
        "name": "pool",
        "type": "uint8"
      },
      {
        "internalType": "address payable",
        "name": "target",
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
        "internalType": "enum HimexEmissionVault300Y_3Pool.Pool",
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
        "internalType": "enum HimexEmissionVault300Y_3Pool.Pool",
        "name": "pool",
        "type": "uint8"
      },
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
        "internalType": "enum HimexEmissionVault300Y_3Pool.Pool",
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
        "internalType": "enum HimexEmissionVault300Y_3Pool.Pool",
        "name": "pool",
        "type": "uint8"
      },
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
        "internalType": "enum HimexEmissionVault300Y_3Pool.Pool",
        "name": "pool",
        "type": "uint8"
      },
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
        "internalType": "enum HimexEmissionVault300Y_3Pool.Pool",
        "name": "pool",
        "type": "uint8"
      },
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
        "internalType": "enum HimexEmissionVault300Y_3Pool.Pool",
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
      },
      {
        "internalType": "uint256",
        "name": "communityAmountWei",
        "type": "uint256"
      }
    ],
    "name": "fundAllPools",
    "outputs": [],
    "stateMutability": "payable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "fundCommunityPool",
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
    "inputs": [
      {
        "internalType": "enum HimexEmissionVault300Y_3Pool.Pool",
        "name": "pool",
        "type": "uint8"
      }
    ],
    "name": "fundPool",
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
        "internalType": "enum HimexEmissionVault300Y_3Pool.Pool",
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
        "internalType": "enum HimexEmissionVault300Y_3Pool.Pool",
        "name": "pool",
        "type": "uint8"
      }
    ],
    "name": "poolCap",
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
        "internalType": "enum HimexEmissionVault300Y_3Pool.Pool",
        "name": "pool",
        "type": "uint8"
      }
    ],
    "name": "poolEra0Budget",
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
        "internalType": "enum HimexEmissionVault300Y_3Pool.Pool",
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
        "internalType": "enum HimexEmissionVault300Y_3Pool.Pool",
        "name": "pool",
        "type": "uint8"
      }
    ],
    "name": "releasableOf",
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
        "internalType": "enum HimexEmissionVault300Y_3Pool.Pool",
        "name": "pool",
        "type": "uint8"
      }
    ],
    "name": "release",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "amount",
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
      },
      {
        "internalType": "uint256",
        "name": "communityReleased",
        "type": "uint256"
      }
    ],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "enum HimexEmissionVault300Y_3Pool.Pool",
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
        "name": "amount",
        "type": "uint256"
      }
    ],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "enum HimexEmissionVault300Y_3Pool.Pool",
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
        "internalType": "enum HimexEmissionVault300Y_3Pool.Pool",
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
        "internalType": "enum HimexEmissionVault300Y_3Pool.Pool",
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
        "internalType": "uint256",
        "name": "startTime",
        "type": "uint256"
      }
    ],
    "name": "requiredTxPerBlock",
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
        "internalType": "enum HimexEmissionVault300Y_3Pool.Pool",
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
        "internalType": "enum HimexEmissionVault300Y_3Pool.Pool",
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
        "internalType": "enum HimexEmissionVault300Y_3Pool.Pool",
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
        "internalType": "enum HimexEmissionVault300Y_3Pool.Pool",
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
    "inputs": [
      {
        "internalType": "enum HimexEmissionVault300Y_3Pool.Pool",
        "name": "pool",
        "type": "uint8"
      }
    ],
    "name": "vestedOf",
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

export const HIMEX_EMISSION_VAULT_300Y_3POOL_BYTECODE = "0x608060405234801561000f575f5ffd5b50604051612b60380380612b6083398101604081905261002e91610401565b6001600160a01b0384166100895760405162461bcd60e51b815260206004820152601660248201527f5661756c7433506f6f6c3a207a65726f206f776e65720000000000000000000060448201526064015b60405180910390fd5b5f80546001600160a01b0319166001600160a01b038681169190911790915583161561011a576100b9838561024c565b5f80805260036020527f3617319a054d772f909f7c479a2cebe5066e836a939412e32403c99029b92eff80546001600160a01b0319166001600160a01b03861690811790915560405190919081905f516020612b405f395f51905f52908290a45b6001600160a01b0382161561019457610133828561024c565b60015f81815260036020527fa15bc60c955c405d20d9149c709e2460f1c2d9a497496a7f46004d1772c3054c80546001600160a01b0319166001600160a01b0386169081179091556040519092905f516020612b405f395f51905f52908390a45b6001600160a01b0381161561020e576101ad818561024c565b60025f81815260036020527fc3a24b0501bd2c13a7e57f2db4369ec4c223447539fc0724a9d55ac4a06ebd4d80546001600160a01b0319166001600160a01b0385169081179091556040519092905f516020612b405f395f51905f52908390a45b6040516001600160a01b038516905f907f8be0079c531659141344cd1fd0a4f28419497f9722a3daafe3b4186f6b6457e0908290a35050505061045d565b6001600160a01b0382166102a25760405162461bcd60e51b815260206004820152601760248201527f5661756c7433506f6f6c3a207a65726f207461726765740000000000000000006044820152606401610080565b306001600160a01b038316036102fa5760405162461bcd60e51b815260206004820152601760248201527f5661756c7433506f6f6c3a2073656c66207461726765740000000000000000006044820152606401610080565b806001600160a01b0316826001600160a01b03161415801561032a57506001546001600160a01b03838116911614155b6103815760405162461bcd60e51b815260206004820152602260248201527f5661756c7433506f6f6c3a206f776e65722074617267657420666f726269646460448201526132b760f11b6064820152608401610080565b5f826001600160a01b03163b116103e65760405162461bcd60e51b815260206004820152602360248201527f5661756c7433506f6f6c3a20746172676574206d75737420626520636f6e74726044820152621858dd60ea1b6064820152608401610080565b5050565b6001600160a01b03811681146103fe575f5ffd5b50565b5f5f5f5f60808587031215610414575f5ffd5b845161041f816103ea565b6020860151909450610430816103ea565b6040860151909350610441816103ea565b6060860151909250610452816103ea565b939692955090935050565b6126d68061046a5f395ff3fe60806040526004361061039a575f3560e01c806379ba5097116101db578063b4531d0111610101578063e2e1b40a1161009f578063efacedd41161006e578063efacedd414610a5c578063f1eeb16f14610a7b578063f2fde38b14610a9a578063ffdb32d314610ab9576103ec565b8063e2e1b40a14610a0a578063e30c397814610a1e578063e39a11ae14610a3d578063eb5c50f014610620576103ec565b8063c651e569116100db578063c651e56914610999578063cf2feaf2146109b8578063d37db1d2146109d7578063e1c35192146109eb576103ec565b8063b4531d01146108f9578063b97075751461097b578063bf2cb81814610888576103ec565b80638da5cb5b11610179578063a397912b11610148578063a397912b14610888578063ab372402146108a7578063b179ab44146108c6578063b3ac67ac146108da576103ec565b80638da5cb5b1461080157806396ac97e31461083757806398a7ffa0146108565780639e9efd2f14610869576103ec565b806385b4d03a116101b557806385b4d03a1461078f57806387910348146107ae57806387b3a209146107cd5780638d5d7a36146107ec576103ec565b806379ba5097146107485780637adbb3c11461075c5780638406ff461461077b576103ec565b80633d10b988116102c057806359bf6ff41161025e5780636cf6f9371161022d5780636cf6f937146106d65780636ffeab05146106f55780637502c0831461070a57806379800bb314610729576103ec565b806359bf6ff4146106725780635be7fde81461067a5780635fd9491d146106a957806363f25d49146106c0576103ec565b8063485d38341161029a578063485d3834146106085780634ab293741461062057806352d3838f14610634578063552033c414610653576103ec565b80633d10b988146105c25780633f3c093a146105e157806340d26cc7146105e9576103ec565b806325a53d6d1161033857806333ae28e01161030757806333ae28e01461056557806333c09276146105795780633a5fa07d1461058d5780633b846cf6146105ac576103ec565b806325a53d6d146104f557806325be25421461051457806326d284031461053357806329f98b3914610546576103ec565b8063148836a211610374578063148836a2146104845780631547ee78146104a35780631ac8664f146104c257806324d19ff1146104e1576103ec565b8063010b427d1461043457806302f888be1461045b5780630762cd681461047a576103ec565b366103ec5760405162461bcd60e51b815260206004820152601a60248201527f5661756c7433506f6f6c3a207573652066756e64506f6f6c282900000000000060448201526064015b60405180910390fd5b60405162461bcd60e51b815260206004820152601c60248201527f5661756c7433506f6f6c3a20756e6b6e6f776e2073656c6563746f720000000060448201526064016103e3565b34801561043f575f5ffd5b50610448610ad8565b6040519081526020015b60405180910390f35b348015610466575f5ffd5b506104486104753660046124a0565b610aeb565b610482610b8e565b005b34801561048f575f5ffd5b5061044861049e3660046124c8565b610b9b565b3480156104ae575f5ffd5b506104486b02e87669c308736a0400000081565b3480156104cd575f5ffd5b506104486104dc3660046124c8565b610bd7565b3480156104ec575f5ffd5b50610448605a81565b348015610500575f5ffd5b5061044861050f3660046124c8565b610c42565b34801561051f575f5ffd5b5061044861052e3660046124a0565b610cd3565b6104826105413660046124e1565b610d8d565b348015610551575f5ffd5b5061044861056036600461250a565b610e37565b348015610570575f5ffd5b50610448600381565b348015610584575f5ffd5b50610448600c81565b348015610598575f5ffd5b506104486105a73660046124c8565b610e5f565b3480156105b7575f5ffd5b50610448620d2f0081565b3480156105cd575f5ffd5b506104486105dc3660046124a0565b610e9d565b610482610ed5565b3480156105f4575f5ffd5b506104486106033660046124a0565b610ee0565b348015610613575f5ffd5b50610448640233e85a0081565b34801561062b575f5ffd5b50610448606481565b34801561063f575f5ffd5b5061044861064e3660046124c8565b610eff565b34801561065e575f5ffd5b506104486b033b2e3c9fd0803ce800000081565b610482610f09565b348015610685575f5ffd5b5061068e610f13565b60408051938452602084019290925290820152606001610452565b3480156106b4575f5ffd5b506104486305a39a8081565b3480156106cb575f5ffd5b5061044862093a8081565b3480156106e1575f5ffd5b506104486106f036600461250a565b61105e565b348015610700575f5ffd5b5061044861012c81565b348015610715575f5ffd5b50610482610724366004612535565b611093565b348015610734575f5ffd5b506104486b033b289cba5b584cbcbbf30a81565b348015610753575f5ffd5b506104826111be565b348015610767575f5ffd5b506104486107763660046124a0565b611271565b348015610786575f5ffd5b50610448600a81565b34801561079a575f5ffd5b506104486107a93660046124c8565b6112cf565b3480156107b9575f5ffd5b506104486107c83660046124c8565b611369565b3480156107d8575f5ffd5b506104486107e73660046124a0565b6113d4565b3480156107f7575f5ffd5b506104486103e881565b34801561080c575f5ffd5b505f5461081f906001600160a01b031681565b6040516001600160a01b039091168152602001610452565b348015610842575f5ffd5b506104486b014ae18b6c6ce05ee74d2bb681565b6104826108643660046124c8565b61145d565b348015610874575f5ffd5b506104486108833660046124c8565b61146a565b348015610893575f5ffd5b506104486b09b18ab5df7180b6b800000081565b3480156108b2575f5ffd5b506104486b0cecb8f27f4200f3a000000081565b3480156108d1575f5ffd5b506104486114ca565b3480156108e5575f5ffd5b506104826108f43660046124c8565b6114d9565b348015610904575f5ffd5b506109186109133660046124c8565b611683565b604080516001600160a01b03909d168d5260208d019b909b52998b019890985260608a0196909652608089019490945260a088019290925260c087015260e086015261010085015261012084015261014083015261016082015261018001610452565b348015610986575f5ffd5b506104486af829289151a8472d79e0c881565b3480156109a4575f5ffd5b506104486109b33660046124c8565b6117d4565b3480156109c3575f5ffd5b506104486109d23660046124c8565b6117de565b3480156109e2575f5ffd5b50610448611862565b3480156109f6575f5ffd5b50610448610a053660046124a0565b611871565b348015610a15575f5ffd5b50610448600181565b348015610a29575f5ffd5b5060015461081f906001600160a01b031681565b348015610a48575f5ffd5b50610482610a573660046124c8565b6118cf565b348015610a67575f5ffd5b506104486b204fce5e3e2502611000000081565b348015610a86575f5ffd5b50610482610a95366004612535565b6119e1565b348015610aa5575f5ffd5b50610482610ab436600461256a565b611b3e565b348015610ac4575f5ffd5b50610448610ad33660046124c8565b611c7a565b610ae8600c640233e85a006125ad565b81565b5f60648210610afb57505f610b88565b5f610b0584611369565b9050610b13600160646125c0565b8303610b51575f610b2f85610b2a600160646125c0565b611ce8565b9050808211610b3e575f610b48565b610b4881836125c0565b92505050610b88565b6b033b2e3c9fd0803ce8000000610b6784611d71565b610b7086610e5f565b610b7a91906125d3565b610b8491906125ad565b9150505b92915050565b610b99600134611e27565b565b5f6002545f14610bbd5760405162461bcd60e51b81526004016103e3906125ea565b6001600255610bcd825f19611f9b565b5f60025592915050565b5f5f60035f846002811115610bee57610bee612619565b6002811115610bff57610bff612619565b81526020019081526020015f2090505f610c1884611369565b905081600101548111610c2b575f610c3a565b6001820154610c3a90826125c0565b949350505050565b5f5f60035f846002811115610c5957610c59612619565b6002811115610c6a57610c6a612619565b81526020019081526020015f20905080600301545f1480610c8f575080600301544211155b15610c9c57505f92915050565b5f816003015442610cad91906125c0565b9050640233e85a008110610cc5575060649392505050565b610c3a6305a39a80826125ad565b5f5f610cde84611369565b9050825f03610cf0575f915050610b88565b640233e85a008310610d03579050610b88565b5f610d126305a39a80856125ad565b905060648110610d2457509050610b88565b5f610d2f8683611ce8565b90505f610d3c8784610aeb565b90505f6305a39a80610d4e818961262d565b610d5890846125d3565b610d6291906125ad565b90505f610d6f8285612640565b9050858111610d7e5780610d80565b855b9998505050505050505050565b5f81610d998486612640565b610da39190612640565b90505f81118015610db357503481145b610dff5760405162461bcd60e51b815260206004820152601e60248201527f5661756c7433506f6f6c3a206d73672e76616c7565206d69736d61746368000060448201526064016103e3565b8315610e0f57610e0f5f85611e27565b8215610e2057610e20600184611e27565b8115610e3157610e31600283611e27565b50505050565b5f811580610e455750814211155b15610e5257506001919050565b610b886106f083426125c0565b5f80826002811115610e7357610e73612619565b03610e8b57506b014ae18b6c6ce05ee74d2bb6919050565b506af829289151a8472d79e0c8919050565b5f60648210610ead57505f610b88565b610eba600361016d6125d3565b610ec48484610aeb565b610ece91906125ad565b9392505050565b610b99600234611e27565b5f60648210610ef057505f610b88565b610eba600c6305a39a806125ad565b5f610b88826117de565b610b995f34611e27565b5f5f5f6002545f14610f375760405162461bcd60e51b81526004016103e3906125ea565b60016002555f805260036020527f3617319a054d772f909f7c479a2cebe5066e836a939412e32403c99029b92eff546001600160a01b031615801590610f8457505f610f825f6117de565b115b15610f9757610f945f5f19611f9b565b92505b60015f5260036020527fa15bc60c955c405d20d9149c709e2460f1c2d9a497496a7f46004d1772c3054c546001600160a01b031615801590610fe157505f610fdf60016117de565b115b15610ff557610ff260015f19611f9b565b91505b60025f5260036020527fc3a24b0501bd2c13a7e57f2db4369ec4c223447539fc0724a9d55ac4a06ebd4d546001600160a01b03161580159061103f57505f61103d60026117de565b115b156110535761105060025f19611f9b565b90505b5f6002559192909190565b5f5f640233e85a0083116110725782611079565b640233e85a005b9050611088620d2f00826125ad565b610ece906001612640565b5f546001600160a01b031633146110bc5760405162461bcd60e51b81526004016103e390612653565b5f60035f8460028111156110d2576110d2612619565b60028111156110e3576110e3612619565b815260208101919091526040015f2080549091506001600160a01b03161561114d5760405162461bcd60e51b815260206004820181905260248201527f5661756c7433506f6f6c3a2074617267657420616c726561647920626f756e6460448201526064016103e3565b5f546111639083906001600160a01b03166122ef565b80546001600160a01b0319166001600160a01b03831690811782555f84600281111561119157611191612619565b6040517fa3cd5dfec34e9fd092c749a8eaa7608beac4d22c05e0816b3fd8adfba155ca48905f90a4505050565b6001546001600160a01b031633146112185760405162461bcd60e51b815260206004820152601d60248201527f5661756c7433506f6f6c3a206e6f742070656e64696e67206f776e657200000060448201526064016103e3565b5f8054600180546001600160a01b038082166001600160a01b031980861682178755909216909255604051919092169283917f8be0079c531659141344cd1fd0a4f28419497f9722a3daafe3b4186f6b6457e09190a350565b5f5f82116112c15760405162461bcd60e51b815260206004820152601d60248201527f5661756c7433506f6f6c3a207a65726f207061727469636970616e747300000060448201526064016103e3565b81610ec4846105dc86610c42565b5f5f60035f8460028111156112e6576112e6612619565b60028111156112f7576112f7612619565b81526020019081526020015f20905080600101545f148061131a57506003810154155b80611329575080600301544211155b1561133657505f92915050565b5f61134b8483600301544261052e91906125c0565b90508082600101541061135e5780610c3a565b506001015492915050565b5f8082600281111561137d5761137d612619565b0361139557506b0cecb8f27f4200f3a0000000919050565b60018260028111156113a9576113a9612619565b036113c157506b09b18ab5df7180b6b8000000919050565b506b09b18ab5df7180b6b8000000919050565b5f6002545f146113f65760405162461bcd60e51b81526004016103e3906125ea565b6001600255816114485760405162461bcd60e51b815260206004820152601b60248201527f5661756c7433506f6f6c3a207a65726f206d617820616d6f756e74000000000060448201526064016103e3565b6114528383611f9b565b5f6002559392505050565b6114678134611e27565b50565b5f5f60035f84600281111561148157611481612619565b600281111561149257611492612619565b81526020019081526020015f20905080600201548160010154116114b6575f610ece565b80600201548160010154610ece91906125c0565b610ae8600c6305a39a806125ad565b5f546001600160a01b031633146115025760405162461bcd60e51b81526004016103e390612653565b5f60035f83600281111561151857611518612619565b600281111561152957611529612619565b815260208101919091526040015f2060048101549091506001600160a01b0316801580159061155b57505f8260050154115b6115a75760405162461bcd60e51b815260206004820152601d60248201527f5661756c7433506f6f6c3a206e6f2070656e64696e672074617267657400000060448201526064016103e3565b81600501544210156115fb5760405162461bcd60e51b815260206004820152601b60248201527f5661756c7433506f6f6c3a2074696d656c6f636b20616374697665000000000060448201526064016103e3565b5f546116119082906001600160a01b03166122ef565b81546001600160a01b038281166001600160a01b03198084168217865560048601805490911690555f60058601559116908185600281111561165557611655612619565b6040517fa3cd5dfec34e9fd092c749a8eaa7608beac4d22c05e0816b3fd8adfba155ca48905f90a450505050565b5f5f5f5f5f5f5f5f5f5f5f5f5f60035f8f60028111156116a5576116a5612619565b60028111156116b6576116b6612619565b81526020019081526020015f2090505f6116cf8f611369565b9050815f015f9054906101000a90046001600160a01b03169d5081600101549c5081600201549b506117008f6112cf565b9a5061170b8f6117de565b99506117168f61146a565b985081600101548111611729575f611738565b600182015461173890826125c0565b600383015490985096508661174d575f611762565b640233e85a0082600301546117629190612640565b955061176d8f610c42565b94506117798f86610ee0565b93505f826003015411801561178e5750606485105b611798575f6117c1565b6305a39a806117a8866001612640565b6117b291906125d3565b82600301546117c19190612640565b9250505091939597999b5091939597999b565b5f610b88826112cf565b5f5f60035f8460028111156117f5576117f5612619565b600281111561180657611806612619565b81526020019081526020015f2090505f61181f846112cf565b90508160020154811161183557505f9392505050565b5f82600201548261184691906125c0565b9050478082116118565781611858565b805b9695505050505050565b610ae8600c6301e133806125ad565b5f5f82116118c15760405162461bcd60e51b815260206004820152601d60248201527f5661756c7433506f6f6c3a207a65726f207061727469636970616e747300000060448201526064016103e3565b81610ec48461060386610c42565b5f546001600160a01b031633146118f85760405162461bcd60e51b81526004016103e390612653565b5f60035f83600281111561190e5761190e612619565b600281111561191f5761191f612619565b815260208101919091526040015f2060048101549091506001600160a01b031661198b5760405162461bcd60e51b815260206004820152601d60248201527f5661756c7433506f6f6c3a206e6f2070656e64696e672074617267657400000060448201526064016103e3565b6004810180546001600160a01b03191690555f60058201558160028111156119b5576119b5612619565b6040517faa499243711408b9710e6b0f1d5d8b4016ec177a8b4744b25d16df9d5e0c6e50905f90a25050565b5f546001600160a01b03163314611a0a5760405162461bcd60e51b81526004016103e390612653565b5f60035f846002811115611a2057611a20612619565b6002811115611a3157611a31612619565b81526020019081526020015f209050611a5d825f5f9054906101000a90046001600160a01b03166122ef565b80546001600160a01b0390811690831603611aba5760405162461bcd60e51b815260206004820152601760248201527f5661756c7433506f6f6c3a2073616d652074617267657400000000000000000060448201526064016103e3565b5f611ac862093a8042612640565b6004830180546001600160a01b0319166001600160a01b03861690811790915560058401829055909150846002811115611b0457611b04612619565b6040518381527f642fffdb7417dfe97c1f4f07cdc4c27323585c6ef5a6544d1772fae45e1d9382906020015b60405180910390a350505050565b5f546001600160a01b03163314611b675760405162461bcd60e51b81526004016103e390612653565b6001600160a01b03811615801590611b8857506001600160a01b0381163014155b611bd45760405162461bcd60e51b815260206004820152601960248201527f5661756c7433506f6f6c3a20696e76616c6964206f776e65720000000000000060448201526064016103e3565b5f546001600160a01b0390811690821603611c2a5760405162461bcd60e51b81526020600482015260166024820152752b30bab63a19a837b7b61d1039b0b6b29037bbb732b960511b60448201526064016103e3565b600180546001600160a01b0319166001600160a01b038381169182179092555f8054604051929316917f38d16b8cac22d99fc7c124b9cd0de2d3fa1faef420bfe791d8c362d765e227009190a350565b5f5f60035f846002811115611c9157611c91612619565b6002811115611ca257611ca2612619565b81526020019081526020015f20905080600301545f1480611cc7575080600301544211155b15611cd55750600192915050565b610ece8160030154426106f091906125c0565b5f5f611cf384611369565b9050825f03611d05575f915050610b88565b60648310611d14579050610b88565b5f611d1e84611d71565b611d34906b033b2e3c9fd0803ce80000006125c0565b90505f6b033b289cba5b584cbcbbf30a611d4e83856125d3565b611d5891906125ad565b9050828111611d675780611858565b5090949350505050565b6b033b2e3c9fd0803ce80000006b02e87669c308736a040000005b8215611e215782600116600103611dd6576b033b2e3c9fd0803ce8000000611db56002826125ad565b611dbf83856125d3565b611dc99190612640565b611dd391906125ad565b91505b60019290921c918215611e1c576b033b2e3c9fd0803ce8000000611dfb6002826125ad565b611e0583806125d3565b611e0f9190612640565b611e1991906125ad565b90505b611d8c565b50919050565b5f8111611e765760405162461bcd60e51b815260206004820152601860248201527f5661756c7433506f6f6c3a207a65726f206465706f736974000000000000000060448201526064016103e3565b5f60035f846002811115611e8c57611e8c612619565b6002811115611e9d57611e9d612619565b81526020019081526020015f2090505f611eb684611369565b905080838360010154611ec99190612640565b1115611f175760405162461bcd60e51b815260206004820152601c60248201527f5661756c7433506f6f6c3a206578636565647320706f6f6c206361700000000060448201526064016103e3565b81600301545f03611f29574260038301555b82826001015f828254611f3c9190612640565b90915550339050846002811115611f5557611f55612619565b600184015460038501546040805188815260208101939093528201527f7fa80f602f2f60a8b0ef0cdf05bf1be811fcad623541055057ba370f9f0ac39c90606001611b30565b5f611fa5836117de565b90505f8111611ff65760405162461bcd60e51b815260206004820152601e60248201527f5661756c7433506f6f6c3a206e6f7468696e672072656c65617361626c65000060448201526064016103e3565b818111156120015750805b5f60035f85600281111561201757612017612619565b600281111561202857612028612619565b815260208101919091526040015f2080549091506001600160a01b0316801580159061205d57505f816001600160a01b03163b115b6120a95760405162461bcd60e51b815260206004820152601c60248201527f5661756c7433506f6f6c3a20746172676574206e6f7420626f756e640000000060448201526064016103e3565b82826002015f8282546120bc9190612640565b90915550606090505f8660028111156120d7576120d7612619565b0361210b57506040805160048152602481019091526020810180516001600160e01b0316636e5ed6f760e11b17905261217e565b600186600281111561211f5761211f612619565b0361215357506040805160048152602481019091526020810180516001600160e01b03166370f37d2760e01b17905261217e565b506040805160048152602481019091526020810180516001600160e01b0316631f9e049d60e11b1790525b5f826001600160a01b03168583604051612198919061268a565b5f6040518083038185875af1925050503d805f81146121d2576040519150601f19603f3d011682016040523d82523d5f602084013e6121d7565b606091505b5050905080612231576040516001600160a01b0384169086905f81818185875af1925050503d805f8114612226576040519150601f19603f3d011682016040523d82523d5f602084013e61222b565b606091505b50909150505b806122895760405162461bcd60e51b815260206004820152602260248201527f5661756c7433506f6f6c3a20746172676574207472616e73666572206661696c604482015261195960f21b60648201526084016103e3565b6001600160a01b038316338860028111156122a6576122a6612619565b6002870154604080518a815260208101929092527f7344a013e3f64ba6a0fdd379a937ee2f9e0d59d179eda1883fef15c08dc206a3910160405180910390a45050505092915050565b6001600160a01b0382166123455760405162461bcd60e51b815260206004820152601760248201527f5661756c7433506f6f6c3a207a65726f2074617267657400000000000000000060448201526064016103e3565b306001600160a01b0383160361239d5760405162461bcd60e51b815260206004820152601760248201527f5661756c7433506f6f6c3a2073656c662074617267657400000000000000000060448201526064016103e3565b806001600160a01b0316826001600160a01b0316141580156123cd57506001546001600160a01b03838116911614155b6124245760405162461bcd60e51b815260206004820152602260248201527f5661756c7433506f6f6c3a206f776e65722074617267657420666f726269646460448201526132b760f11b60648201526084016103e3565b5f826001600160a01b03163b116124895760405162461bcd60e51b815260206004820152602360248201527f5661756c7433506f6f6c3a20746172676574206d75737420626520636f6e74726044820152621858dd60ea1b60648201526084016103e3565b5050565b80356003811061249b575f5ffd5b919050565b5f5f604083850312156124b1575f5ffd5b6124ba8361248d565b946020939093013593505050565b5f602082840312156124d8575f5ffd5b610ece8261248d565b5f5f5f606084860312156124f3575f5ffd5b505081359360208301359350604090920135919050565b5f6020828403121561251a575f5ffd5b5035919050565b6001600160a01b0381168114611467575f5ffd5b5f5f60408385031215612546575f5ffd5b61254f8361248d565b9150602083013561255f81612521565b809150509250929050565b5f6020828403121561257a575f5ffd5b8135610ece81612521565b634e487b7160e01b5f52601260045260245ffd5b634e487b7160e01b5f52601160045260245ffd5b5f826125bb576125bb612585565b500490565b81810381811115610b8857610b88612599565b8082028115828204841417610b8857610b88612599565b60208082526015908201527415985d5b1d0cd41bdbdb0e881c99595b9d1c985b9d605a1b604082015260600190565b634e487b7160e01b5f52602160045260245ffd5b5f8261263b5761263b612585565b500690565b80820180821115610b8857610b88612599565b6020808252601f908201527f5661756c7433506f6f6c3a2063616c6c6572206973206e6f74206f776e657200604082015260600190565b5f82518060208501845e5f92019182525091905056fea26469706673582212209f16e76647b5cb4d16f2e3fadf760cf097fe09064c61b693454c42a62cafe30664736f6c63430008260033a3cd5dfec34e9fd092c749a8eaa7608beac4d22c05e0816b3fd8adfba155ca48";

export const HIMEX_EMISSION_VAULT_300Y_3POOL_DEPLOYED_BYTECODE = "0x60806040526004361061039a575f3560e01c806379ba5097116101db578063b4531d0111610101578063e2e1b40a1161009f578063efacedd41161006e578063efacedd414610a5c578063f1eeb16f14610a7b578063f2fde38b14610a9a578063ffdb32d314610ab9576103ec565b8063e2e1b40a14610a0a578063e30c397814610a1e578063e39a11ae14610a3d578063eb5c50f014610620576103ec565b8063c651e569116100db578063c651e56914610999578063cf2feaf2146109b8578063d37db1d2146109d7578063e1c35192146109eb576103ec565b8063b4531d01146108f9578063b97075751461097b578063bf2cb81814610888576103ec565b80638da5cb5b11610179578063a397912b11610148578063a397912b14610888578063ab372402146108a7578063b179ab44146108c6578063b3ac67ac146108da576103ec565b80638da5cb5b1461080157806396ac97e31461083757806398a7ffa0146108565780639e9efd2f14610869576103ec565b806385b4d03a116101b557806385b4d03a1461078f57806387910348146107ae57806387b3a209146107cd5780638d5d7a36146107ec576103ec565b806379ba5097146107485780637adbb3c11461075c5780638406ff461461077b576103ec565b80633d10b988116102c057806359bf6ff41161025e5780636cf6f9371161022d5780636cf6f937146106d65780636ffeab05146106f55780637502c0831461070a57806379800bb314610729576103ec565b806359bf6ff4146106725780635be7fde81461067a5780635fd9491d146106a957806363f25d49146106c0576103ec565b8063485d38341161029a578063485d3834146106085780634ab293741461062057806352d3838f14610634578063552033c414610653576103ec565b80633d10b988146105c25780633f3c093a146105e157806340d26cc7146105e9576103ec565b806325a53d6d1161033857806333ae28e01161030757806333ae28e01461056557806333c09276146105795780633a5fa07d1461058d5780633b846cf6146105ac576103ec565b806325a53d6d146104f557806325be25421461051457806326d284031461053357806329f98b3914610546576103ec565b8063148836a211610374578063148836a2146104845780631547ee78146104a35780631ac8664f146104c257806324d19ff1146104e1576103ec565b8063010b427d1461043457806302f888be1461045b5780630762cd681461047a576103ec565b366103ec5760405162461bcd60e51b815260206004820152601a60248201527f5661756c7433506f6f6c3a207573652066756e64506f6f6c282900000000000060448201526064015b60405180910390fd5b60405162461bcd60e51b815260206004820152601c60248201527f5661756c7433506f6f6c3a20756e6b6e6f776e2073656c6563746f720000000060448201526064016103e3565b34801561043f575f5ffd5b50610448610ad8565b6040519081526020015b60405180910390f35b348015610466575f5ffd5b506104486104753660046124a0565b610aeb565b610482610b8e565b005b34801561048f575f5ffd5b5061044861049e3660046124c8565b610b9b565b3480156104ae575f5ffd5b506104486b02e87669c308736a0400000081565b3480156104cd575f5ffd5b506104486104dc3660046124c8565b610bd7565b3480156104ec575f5ffd5b50610448605a81565b348015610500575f5ffd5b5061044861050f3660046124c8565b610c42565b34801561051f575f5ffd5b5061044861052e3660046124a0565b610cd3565b6104826105413660046124e1565b610d8d565b348015610551575f5ffd5b5061044861056036600461250a565b610e37565b348015610570575f5ffd5b50610448600381565b348015610584575f5ffd5b50610448600c81565b348015610598575f5ffd5b506104486105a73660046124c8565b610e5f565b3480156105b7575f5ffd5b50610448620d2f0081565b3480156105cd575f5ffd5b506104486105dc3660046124a0565b610e9d565b610482610ed5565b3480156105f4575f5ffd5b506104486106033660046124a0565b610ee0565b348015610613575f5ffd5b50610448640233e85a0081565b34801561062b575f5ffd5b50610448606481565b34801561063f575f5ffd5b5061044861064e3660046124c8565b610eff565b34801561065e575f5ffd5b506104486b033b2e3c9fd0803ce800000081565b610482610f09565b348015610685575f5ffd5b5061068e610f13565b60408051938452602084019290925290820152606001610452565b3480156106b4575f5ffd5b506104486305a39a8081565b3480156106cb575f5ffd5b5061044862093a8081565b3480156106e1575f5ffd5b506104486106f036600461250a565b61105e565b348015610700575f5ffd5b5061044861012c81565b348015610715575f5ffd5b50610482610724366004612535565b611093565b348015610734575f5ffd5b506104486b033b289cba5b584cbcbbf30a81565b348015610753575f5ffd5b506104826111be565b348015610767575f5ffd5b506104486107763660046124a0565b611271565b348015610786575f5ffd5b50610448600a81565b34801561079a575f5ffd5b506104486107a93660046124c8565b6112cf565b3480156107b9575f5ffd5b506104486107c83660046124c8565b611369565b3480156107d8575f5ffd5b506104486107e73660046124a0565b6113d4565b3480156107f7575f5ffd5b506104486103e881565b34801561080c575f5ffd5b505f5461081f906001600160a01b031681565b6040516001600160a01b039091168152602001610452565b348015610842575f5ffd5b506104486b014ae18b6c6ce05ee74d2bb681565b6104826108643660046124c8565b61145d565b348015610874575f5ffd5b506104486108833660046124c8565b61146a565b348015610893575f5ffd5b506104486b09b18ab5df7180b6b800000081565b3480156108b2575f5ffd5b506104486b0cecb8f27f4200f3a000000081565b3480156108d1575f5ffd5b506104486114ca565b3480156108e5575f5ffd5b506104826108f43660046124c8565b6114d9565b348015610904575f5ffd5b506109186109133660046124c8565b611683565b604080516001600160a01b03909d168d5260208d019b909b52998b019890985260608a0196909652608089019490945260a088019290925260c087015260e086015261010085015261012084015261014083015261016082015261018001610452565b348015610986575f5ffd5b506104486af829289151a8472d79e0c881565b3480156109a4575f5ffd5b506104486109b33660046124c8565b6117d4565b3480156109c3575f5ffd5b506104486109d23660046124c8565b6117de565b3480156109e2575f5ffd5b50610448611862565b3480156109f6575f5ffd5b50610448610a053660046124a0565b611871565b348015610a15575f5ffd5b50610448600181565b348015610a29575f5ffd5b5060015461081f906001600160a01b031681565b348015610a48575f5ffd5b50610482610a573660046124c8565b6118cf565b348015610a67575f5ffd5b506104486b204fce5e3e2502611000000081565b348015610a86575f5ffd5b50610482610a95366004612535565b6119e1565b348015610aa5575f5ffd5b50610482610ab436600461256a565b611b3e565b348015610ac4575f5ffd5b50610448610ad33660046124c8565b611c7a565b610ae8600c640233e85a006125ad565b81565b5f60648210610afb57505f610b88565b5f610b0584611369565b9050610b13600160646125c0565b8303610b51575f610b2f85610b2a600160646125c0565b611ce8565b9050808211610b3e575f610b48565b610b4881836125c0565b92505050610b88565b6b033b2e3c9fd0803ce8000000610b6784611d71565b610b7086610e5f565b610b7a91906125d3565b610b8491906125ad565b9150505b92915050565b610b99600134611e27565b565b5f6002545f14610bbd5760405162461bcd60e51b81526004016103e3906125ea565b6001600255610bcd825f19611f9b565b5f60025592915050565b5f5f60035f846002811115610bee57610bee612619565b6002811115610bff57610bff612619565b81526020019081526020015f2090505f610c1884611369565b905081600101548111610c2b575f610c3a565b6001820154610c3a90826125c0565b949350505050565b5f5f60035f846002811115610c5957610c59612619565b6002811115610c6a57610c6a612619565b81526020019081526020015f20905080600301545f1480610c8f575080600301544211155b15610c9c57505f92915050565b5f816003015442610cad91906125c0565b9050640233e85a008110610cc5575060649392505050565b610c3a6305a39a80826125ad565b5f5f610cde84611369565b9050825f03610cf0575f915050610b88565b640233e85a008310610d03579050610b88565b5f610d126305a39a80856125ad565b905060648110610d2457509050610b88565b5f610d2f8683611ce8565b90505f610d3c8784610aeb565b90505f6305a39a80610d4e818961262d565b610d5890846125d3565b610d6291906125ad565b90505f610d6f8285612640565b9050858111610d7e5780610d80565b855b9998505050505050505050565b5f81610d998486612640565b610da39190612640565b90505f81118015610db357503481145b610dff5760405162461bcd60e51b815260206004820152601e60248201527f5661756c7433506f6f6c3a206d73672e76616c7565206d69736d61746368000060448201526064016103e3565b8315610e0f57610e0f5f85611e27565b8215610e2057610e20600184611e27565b8115610e3157610e31600283611e27565b50505050565b5f811580610e455750814211155b15610e5257506001919050565b610b886106f083426125c0565b5f80826002811115610e7357610e73612619565b03610e8b57506b014ae18b6c6ce05ee74d2bb6919050565b506af829289151a8472d79e0c8919050565b5f60648210610ead57505f610b88565b610eba600361016d6125d3565b610ec48484610aeb565b610ece91906125ad565b9392505050565b610b99600234611e27565b5f60648210610ef057505f610b88565b610eba600c6305a39a806125ad565b5f610b88826117de565b610b995f34611e27565b5f5f5f6002545f14610f375760405162461bcd60e51b81526004016103e3906125ea565b60016002555f805260036020527f3617319a054d772f909f7c479a2cebe5066e836a939412e32403c99029b92eff546001600160a01b031615801590610f8457505f610f825f6117de565b115b15610f9757610f945f5f19611f9b565b92505b60015f5260036020527fa15bc60c955c405d20d9149c709e2460f1c2d9a497496a7f46004d1772c3054c546001600160a01b031615801590610fe157505f610fdf60016117de565b115b15610ff557610ff260015f19611f9b565b91505b60025f5260036020527fc3a24b0501bd2c13a7e57f2db4369ec4c223447539fc0724a9d55ac4a06ebd4d546001600160a01b03161580159061103f57505f61103d60026117de565b115b156110535761105060025f19611f9b565b90505b5f6002559192909190565b5f5f640233e85a0083116110725782611079565b640233e85a005b9050611088620d2f00826125ad565b610ece906001612640565b5f546001600160a01b031633146110bc5760405162461bcd60e51b81526004016103e390612653565b5f60035f8460028111156110d2576110d2612619565b60028111156110e3576110e3612619565b815260208101919091526040015f2080549091506001600160a01b03161561114d5760405162461bcd60e51b815260206004820181905260248201527f5661756c7433506f6f6c3a2074617267657420616c726561647920626f756e6460448201526064016103e3565b5f546111639083906001600160a01b03166122ef565b80546001600160a01b0319166001600160a01b03831690811782555f84600281111561119157611191612619565b6040517fa3cd5dfec34e9fd092c749a8eaa7608beac4d22c05e0816b3fd8adfba155ca48905f90a4505050565b6001546001600160a01b031633146112185760405162461bcd60e51b815260206004820152601d60248201527f5661756c7433506f6f6c3a206e6f742070656e64696e67206f776e657200000060448201526064016103e3565b5f8054600180546001600160a01b038082166001600160a01b031980861682178755909216909255604051919092169283917f8be0079c531659141344cd1fd0a4f28419497f9722a3daafe3b4186f6b6457e09190a350565b5f5f82116112c15760405162461bcd60e51b815260206004820152601d60248201527f5661756c7433506f6f6c3a207a65726f207061727469636970616e747300000060448201526064016103e3565b81610ec4846105dc86610c42565b5f5f60035f8460028111156112e6576112e6612619565b60028111156112f7576112f7612619565b81526020019081526020015f20905080600101545f148061131a57506003810154155b80611329575080600301544211155b1561133657505f92915050565b5f61134b8483600301544261052e91906125c0565b90508082600101541061135e5780610c3a565b506001015492915050565b5f8082600281111561137d5761137d612619565b0361139557506b0cecb8f27f4200f3a0000000919050565b60018260028111156113a9576113a9612619565b036113c157506b09b18ab5df7180b6b8000000919050565b506b09b18ab5df7180b6b8000000919050565b5f6002545f146113f65760405162461bcd60e51b81526004016103e3906125ea565b6001600255816114485760405162461bcd60e51b815260206004820152601b60248201527f5661756c7433506f6f6c3a207a65726f206d617820616d6f756e74000000000060448201526064016103e3565b6114528383611f9b565b5f6002559392505050565b6114678134611e27565b50565b5f5f60035f84600281111561148157611481612619565b600281111561149257611492612619565b81526020019081526020015f20905080600201548160010154116114b6575f610ece565b80600201548160010154610ece91906125c0565b610ae8600c6305a39a806125ad565b5f546001600160a01b031633146115025760405162461bcd60e51b81526004016103e390612653565b5f60035f83600281111561151857611518612619565b600281111561152957611529612619565b815260208101919091526040015f2060048101549091506001600160a01b0316801580159061155b57505f8260050154115b6115a75760405162461bcd60e51b815260206004820152601d60248201527f5661756c7433506f6f6c3a206e6f2070656e64696e672074617267657400000060448201526064016103e3565b81600501544210156115fb5760405162461bcd60e51b815260206004820152601b60248201527f5661756c7433506f6f6c3a2074696d656c6f636b20616374697665000000000060448201526064016103e3565b5f546116119082906001600160a01b03166122ef565b81546001600160a01b038281166001600160a01b03198084168217865560048601805490911690555f60058601559116908185600281111561165557611655612619565b6040517fa3cd5dfec34e9fd092c749a8eaa7608beac4d22c05e0816b3fd8adfba155ca48905f90a450505050565b5f5f5f5f5f5f5f5f5f5f5f5f5f60035f8f60028111156116a5576116a5612619565b60028111156116b6576116b6612619565b81526020019081526020015f2090505f6116cf8f611369565b9050815f015f9054906101000a90046001600160a01b03169d5081600101549c5081600201549b506117008f6112cf565b9a5061170b8f6117de565b99506117168f61146a565b985081600101548111611729575f611738565b600182015461173890826125c0565b600383015490985096508661174d575f611762565b640233e85a0082600301546117629190612640565b955061176d8f610c42565b94506117798f86610ee0565b93505f826003015411801561178e5750606485105b611798575f6117c1565b6305a39a806117a8866001612640565b6117b291906125d3565b82600301546117c19190612640565b9250505091939597999b5091939597999b565b5f610b88826112cf565b5f5f60035f8460028111156117f5576117f5612619565b600281111561180657611806612619565b81526020019081526020015f2090505f61181f846112cf565b90508160020154811161183557505f9392505050565b5f82600201548261184691906125c0565b9050478082116118565781611858565b805b9695505050505050565b610ae8600c6301e133806125ad565b5f5f82116118c15760405162461bcd60e51b815260206004820152601d60248201527f5661756c7433506f6f6c3a207a65726f207061727469636970616e747300000060448201526064016103e3565b81610ec48461060386610c42565b5f546001600160a01b031633146118f85760405162461bcd60e51b81526004016103e390612653565b5f60035f83600281111561190e5761190e612619565b600281111561191f5761191f612619565b815260208101919091526040015f2060048101549091506001600160a01b031661198b5760405162461bcd60e51b815260206004820152601d60248201527f5661756c7433506f6f6c3a206e6f2070656e64696e672074617267657400000060448201526064016103e3565b6004810180546001600160a01b03191690555f60058201558160028111156119b5576119b5612619565b6040517faa499243711408b9710e6b0f1d5d8b4016ec177a8b4744b25d16df9d5e0c6e50905f90a25050565b5f546001600160a01b03163314611a0a5760405162461bcd60e51b81526004016103e390612653565b5f60035f846002811115611a2057611a20612619565b6002811115611a3157611a31612619565b81526020019081526020015f209050611a5d825f5f9054906101000a90046001600160a01b03166122ef565b80546001600160a01b0390811690831603611aba5760405162461bcd60e51b815260206004820152601760248201527f5661756c7433506f6f6c3a2073616d652074617267657400000000000000000060448201526064016103e3565b5f611ac862093a8042612640565b6004830180546001600160a01b0319166001600160a01b03861690811790915560058401829055909150846002811115611b0457611b04612619565b6040518381527f642fffdb7417dfe97c1f4f07cdc4c27323585c6ef5a6544d1772fae45e1d9382906020015b60405180910390a350505050565b5f546001600160a01b03163314611b675760405162461bcd60e51b81526004016103e390612653565b6001600160a01b03811615801590611b8857506001600160a01b0381163014155b611bd45760405162461bcd60e51b815260206004820152601960248201527f5661756c7433506f6f6c3a20696e76616c6964206f776e65720000000000000060448201526064016103e3565b5f546001600160a01b0390811690821603611c2a5760405162461bcd60e51b81526020600482015260166024820152752b30bab63a19a837b7b61d1039b0b6b29037bbb732b960511b60448201526064016103e3565b600180546001600160a01b0319166001600160a01b038381169182179092555f8054604051929316917f38d16b8cac22d99fc7c124b9cd0de2d3fa1faef420bfe791d8c362d765e227009190a350565b5f5f60035f846002811115611c9157611c91612619565b6002811115611ca257611ca2612619565b81526020019081526020015f20905080600301545f1480611cc7575080600301544211155b15611cd55750600192915050565b610ece8160030154426106f091906125c0565b5f5f611cf384611369565b9050825f03611d05575f915050610b88565b60648310611d14579050610b88565b5f611d1e84611d71565b611d34906b033b2e3c9fd0803ce80000006125c0565b90505f6b033b289cba5b584cbcbbf30a611d4e83856125d3565b611d5891906125ad565b9050828111611d675780611858565b5090949350505050565b6b033b2e3c9fd0803ce80000006b02e87669c308736a040000005b8215611e215782600116600103611dd6576b033b2e3c9fd0803ce8000000611db56002826125ad565b611dbf83856125d3565b611dc99190612640565b611dd391906125ad565b91505b60019290921c918215611e1c576b033b2e3c9fd0803ce8000000611dfb6002826125ad565b611e0583806125d3565b611e0f9190612640565b611e1991906125ad565b90505b611d8c565b50919050565b5f8111611e765760405162461bcd60e51b815260206004820152601860248201527f5661756c7433506f6f6c3a207a65726f206465706f736974000000000000000060448201526064016103e3565b5f60035f846002811115611e8c57611e8c612619565b6002811115611e9d57611e9d612619565b81526020019081526020015f2090505f611eb684611369565b905080838360010154611ec99190612640565b1115611f175760405162461bcd60e51b815260206004820152601c60248201527f5661756c7433506f6f6c3a206578636565647320706f6f6c206361700000000060448201526064016103e3565b81600301545f03611f29574260038301555b82826001015f828254611f3c9190612640565b90915550339050846002811115611f5557611f55612619565b600184015460038501546040805188815260208101939093528201527f7fa80f602f2f60a8b0ef0cdf05bf1be811fcad623541055057ba370f9f0ac39c90606001611b30565b5f611fa5836117de565b90505f8111611ff65760405162461bcd60e51b815260206004820152601e60248201527f5661756c7433506f6f6c3a206e6f7468696e672072656c65617361626c65000060448201526064016103e3565b818111156120015750805b5f60035f85600281111561201757612017612619565b600281111561202857612028612619565b815260208101919091526040015f2080549091506001600160a01b0316801580159061205d57505f816001600160a01b03163b115b6120a95760405162461bcd60e51b815260206004820152601c60248201527f5661756c7433506f6f6c3a20746172676574206e6f7420626f756e640000000060448201526064016103e3565b82826002015f8282546120bc9190612640565b90915550606090505f8660028111156120d7576120d7612619565b0361210b57506040805160048152602481019091526020810180516001600160e01b0316636e5ed6f760e11b17905261217e565b600186600281111561211f5761211f612619565b0361215357506040805160048152602481019091526020810180516001600160e01b03166370f37d2760e01b17905261217e565b506040805160048152602481019091526020810180516001600160e01b0316631f9e049d60e11b1790525b5f826001600160a01b03168583604051612198919061268a565b5f6040518083038185875af1925050503d805f81146121d2576040519150601f19603f3d011682016040523d82523d5f602084013e6121d7565b606091505b5050905080612231576040516001600160a01b0384169086905f81818185875af1925050503d805f8114612226576040519150601f19603f3d011682016040523d82523d5f602084013e61222b565b606091505b50909150505b806122895760405162461bcd60e51b815260206004820152602260248201527f5661756c7433506f6f6c3a20746172676574207472616e73666572206661696c604482015261195960f21b60648201526084016103e3565b6001600160a01b038316338860028111156122a6576122a6612619565b6002870154604080518a815260208101929092527f7344a013e3f64ba6a0fdd379a937ee2f9e0d59d179eda1883fef15c08dc206a3910160405180910390a45050505092915050565b6001600160a01b0382166123455760405162461bcd60e51b815260206004820152601760248201527f5661756c7433506f6f6c3a207a65726f2074617267657400000000000000000060448201526064016103e3565b306001600160a01b0383160361239d5760405162461bcd60e51b815260206004820152601760248201527f5661756c7433506f6f6c3a2073656c662074617267657400000000000000000060448201526064016103e3565b806001600160a01b0316826001600160a01b0316141580156123cd57506001546001600160a01b03838116911614155b6124245760405162461bcd60e51b815260206004820152602260248201527f5661756c7433506f6f6c3a206f776e65722074617267657420666f726269646460448201526132b760f11b60648201526084016103e3565b5f826001600160a01b03163b116124895760405162461bcd60e51b815260206004820152602360248201527f5661756c7433506f6f6c3a20746172676574206d75737420626520636f6e74726044820152621858dd60ea1b60648201526084016103e3565b5050565b80356003811061249b575f5ffd5b919050565b5f5f604083850312156124b1575f5ffd5b6124ba8361248d565b946020939093013593505050565b5f602082840312156124d8575f5ffd5b610ece8261248d565b5f5f5f606084860312156124f3575f5ffd5b505081359360208301359350604090920135919050565b5f6020828403121561251a575f5ffd5b5035919050565b6001600160a01b0381168114611467575f5ffd5b5f5f60408385031215612546575f5ffd5b61254f8361248d565b9150602083013561255f81612521565b809150509250929050565b5f6020828403121561257a575f5ffd5b8135610ece81612521565b634e487b7160e01b5f52601260045260245ffd5b634e487b7160e01b5f52601160045260245ffd5b5f826125bb576125bb612585565b500490565b81810381811115610b8857610b88612599565b8082028115828204841417610b8857610b88612599565b60208082526015908201527415985d5b1d0cd41bdbdb0e881c99595b9d1c985b9d605a1b604082015260600190565b634e487b7160e01b5f52602160045260245ffd5b5f8261263b5761263b612585565b500690565b80820180821115610b8857610b88612599565b6020808252601f908201527f5661756c7433506f6f6c3a2063616c6c6572206973206e6f74206f776e657200604082015260600190565b5f82518060208501845e5f92019182525091905056fea26469706673582212209f16e76647b5cb4d16f2e3fadf760cf097fe09064c61b693454c42a62cafe30664736f6c63430008260033";

export const HIMEX_EMISSION_VAULT_300Y_3POOL_STORAGE_SLOTS = {
  owner: 0,
  pendingOwner: 1,
  locked: 2,
  poolsMapping: 3,
  poolStateOffsets: {
    target: 0,
    fundedWei: 1,
    releasedWei: 2,
    startTime: 3,
    pendingTarget: 4,
    pendingTargetEta: 5,
  },
} as const;
