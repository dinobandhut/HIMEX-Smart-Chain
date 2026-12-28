// Auto-generated from contracts/src/core/HimexCommunityRewardDistributorV2.sol (solc 0.8.38, Cancun, optimizer 200)
export const HIMEX_COMMUNITY_DISTRIBUTOR_V2_CODE_HASH = "0xc5d1ba9235c90cfccc878d97a9997d7b03eab6d7697269bb2cd5f0095c600340";

export const HIMEX_COMMUNITY_DISTRIBUTOR_V2_ABI = [
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "initialOwner",
        "type": "address"
      },
      {
        "internalType": "address",
        "name": "initialScorer",
        "type": "address"
      }
    ],
    "stateMutability": "payable",
    "type": "constructor"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "address",
        "name": "operator",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "amountWei",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "caller",
        "type": "address"
      }
    ],
    "name": "AutoPayoutSent",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "paidCount",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "deferredCount",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "paidWei",
        "type": "uint256"
      }
    ],
    "name": "BatchPayoutCompleted",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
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
      }
    ],
    "name": "CommunityPoolFunded",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "nodeId",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "bool",
        "name": "active",
        "type": "bool"
      }
    ],
    "name": "NodeActiveChanged",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "nodeId",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "string",
        "name": "oldEndpoint",
        "type": "string"
      },
      {
        "indexed": false,
        "internalType": "string",
        "name": "newEndpoint",
        "type": "string"
      }
    ],
    "name": "NodeEndpointUpdated",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "nodeId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "operator",
        "type": "address"
      },
      {
        "indexed": true,
        "internalType": "enum HimexCommunityRewardDistributorV2.NodeRole",
        "name": "role",
        "type": "uint8"
      },
      {
        "indexed": false,
        "internalType": "string",
        "name": "label",
        "type": "string"
      },
      {
        "indexed": false,
        "internalType": "string",
        "name": "endpoint",
        "type": "string"
      }
    ],
    "name": "NodeRegistered",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "nodeId",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "oldScoreBps",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "newScoreBps",
        "type": "uint256"
      }
    ],
    "name": "NodeScoreUpdated",
    "type": "event"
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
        "internalType": "address",
        "name": "operator",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "amountWei",
        "type": "uint256"
      }
    ],
    "name": "PayoutDeferred",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "address",
        "name": "operator",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "amountWei",
        "type": "uint256"
      }
    ],
    "name": "RewardsClaimed",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "round",
        "type": "uint256"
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
        "name": "activeNodes",
        "type": "uint256"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "totalScoreBps",
        "type": "uint256"
      }
    ],
    "name": "RewardsDistributed",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "address",
        "name": "oldScorer",
        "type": "address"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "newScorer",
        "type": "address"
      }
    ],
    "name": "ScorerUpdated",
    "type": "event"
  },
  {
    "inputs": [],
    "name": "MAX_ENDPOINT_LEN",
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
    "name": "MAX_LABEL_LEN",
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
    "name": "MAX_NODES",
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
    "name": "MAX_SCORE_BPS",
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
    "name": "PAYOUT_GAS_LIMIT",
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
        "internalType": "uint256[]",
        "name": "nodeIds",
        "type": "uint256[]"
      },
      {
        "internalType": "uint256[]",
        "name": "scoresBps",
        "type": "uint256[]"
      }
    ],
    "name": "batchUpdateScores",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "claim",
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
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "name": "claimableWei",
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
    "name": "distributeAndPayout",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "distributedWei",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "paidCount",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "paidWei",
        "type": "uint256"
      }
    ],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "distributeAvailable",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "distributedAmount",
        "type": "uint256"
      }
    ],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "distributionRounds",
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
    "name": "fundCommunityPool",
    "outputs": [],
    "stateMutability": "payable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "getAllNodes",
    "outputs": [
      {
        "components": [
          {
            "internalType": "uint256",
            "name": "id",
            "type": "uint256"
          },
          {
            "internalType": "address",
            "name": "operator",
            "type": "address"
          },
          {
            "internalType": "enum HimexCommunityRewardDistributorV2.NodeRole",
            "name": "role",
            "type": "uint8"
          },
          {
            "internalType": "string",
            "name": "label",
            "type": "string"
          },
          {
            "internalType": "string",
            "name": "endpoint",
            "type": "string"
          },
          {
            "internalType": "uint256",
            "name": "scoreBps",
            "type": "uint256"
          },
          {
            "internalType": "bool",
            "name": "active",
            "type": "bool"
          },
          {
            "internalType": "uint256",
            "name": "totalEarnedWei",
            "type": "uint256"
          },
          {
            "internalType": "uint256",
            "name": "createdAt",
            "type": "uint256"
          },
          {
            "internalType": "uint256",
            "name": "updatedAt",
            "type": "uint256"
          }
        ],
        "internalType": "struct HimexCommunityRewardDistributorV2.InfraNode[]",
        "name": "list",
        "type": "tuple[]"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "nodeId",
        "type": "uint256"
      }
    ],
    "name": "getNode",
    "outputs": [
      {
        "components": [
          {
            "internalType": "uint256",
            "name": "id",
            "type": "uint256"
          },
          {
            "internalType": "address",
            "name": "operator",
            "type": "address"
          },
          {
            "internalType": "enum HimexCommunityRewardDistributorV2.NodeRole",
            "name": "role",
            "type": "uint8"
          },
          {
            "internalType": "string",
            "name": "label",
            "type": "string"
          },
          {
            "internalType": "string",
            "name": "endpoint",
            "type": "string"
          },
          {
            "internalType": "uint256",
            "name": "scoreBps",
            "type": "uint256"
          },
          {
            "internalType": "bool",
            "name": "active",
            "type": "bool"
          },
          {
            "internalType": "uint256",
            "name": "totalEarnedWei",
            "type": "uint256"
          },
          {
            "internalType": "uint256",
            "name": "createdAt",
            "type": "uint256"
          },
          {
            "internalType": "uint256",
            "name": "updatedAt",
            "type": "uint256"
          }
        ],
        "internalType": "struct HimexCommunityRewardDistributorV2.InfraNode",
        "name": "",
        "type": "tuple"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "operator",
        "type": "address"
      }
    ],
    "name": "getOperatorNodeIds",
    "outputs": [
      {
        "internalType": "uint256[]",
        "name": "",
        "type": "uint256[]"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "getOperators",
    "outputs": [
      {
        "internalType": "address[]",
        "name": "",
        "type": "address[]"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "getSummary",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "balanceWei",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "unallocatedWei",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "claimableTotalWei",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "fundedTotalWei",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "distributedTotalWei",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "claimedTotalWei",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "totalNodes",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "activeScoredNodes",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "totalActiveScoreBps",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "rounds",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "lastDistributedAt",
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
    "name": "lastPayoutAt",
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
    "name": "nextNodeId",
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
    "name": "nodeCount",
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
    "name": "operatorCount",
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
    "name": "payoutAll",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "paidCount",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "paidWei",
        "type": "uint256"
      }
    ],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "operator",
        "type": "address"
      }
    ],
    "name": "payoutOperator",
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
        "internalType": "uint256",
        "name": "start",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "maxCount",
        "type": "uint256"
      }
    ],
    "name": "payoutRange",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "paidCount",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "deferredCount",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "paidWei",
        "type": "uint256"
      }
    ],
    "stateMutability": "nonpayable",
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
        "internalType": "enum HimexCommunityRewardDistributorV2.NodeRole",
        "name": "role",
        "type": "uint8"
      },
      {
        "internalType": "string",
        "name": "label",
        "type": "string"
      },
      {
        "internalType": "string",
        "name": "endpoint",
        "type": "string"
      }
    ],
    "name": "registerNode",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "nodeId",
        "type": "uint256"
      }
    ],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "operator",
        "type": "address"
      },
      {
        "internalType": "enum HimexCommunityRewardDistributorV2.NodeRole",
        "name": "role",
        "type": "uint8"
      },
      {
        "internalType": "string",
        "name": "label",
        "type": "string"
      },
      {
        "internalType": "string",
        "name": "endpoint",
        "type": "string"
      }
    ],
    "name": "registerNodeFor",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "nodeId",
        "type": "uint256"
      }
    ],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "scorer",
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
        "internalType": "uint256",
        "name": "nodeId",
        "type": "uint256"
      },
      {
        "internalType": "bool",
        "name": "active",
        "type": "bool"
      }
    ],
    "name": "setNodeActive",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "newScorer",
        "type": "address"
      }
    ],
    "name": "setScorer",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "supportsAutoPayoutV2",
    "outputs": [
      {
        "internalType": "bool",
        "name": "",
        "type": "bool"
      }
    ],
    "stateMutability": "pure",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "totalClaimableWei",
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
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "name": "totalClaimedByOperatorWei",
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
    "name": "totalClaimedWei",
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
    "name": "totalDistributedWei",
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
    "name": "totalFundedWei",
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
    "inputs": [],
    "name": "unallocatedBalanceWei",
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
        "name": "nodeId",
        "type": "uint256"
      },
      {
        "internalType": "string",
        "name": "newEndpoint",
        "type": "string"
      }
    ],
    "name": "updateNodeEndpoint",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "nodeId",
        "type": "uint256"
      },
      {
        "internalType": "uint256",
        "name": "scoreBps",
        "type": "uint256"
      }
    ],
    "name": "updateNodeScore",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "stateMutability": "payable",
    "type": "receive"
  }
] as const;

export const HIMEX_COMMUNITY_DISTRIBUTOR_V2_BYTECODE = "0x60806040526001600455604051613495380380613495833981016040819052610027916101b4565b6001600160a01b0382166100815760405162461bcd60e51b815260206004820152601b60248201527f436f6d6d756e6974794469737456323a207a65726f206f776e65720000000000604482015260640160405180910390fd5b5f80546001600160a01b0319166001600160a01b038481169190911790915581166100ac57816100ae565b805b600280546001600160a01b0319166001600160a01b03928316179055604051908316905f907f8be0079c531659141344cd1fd0a4f28419497f9722a3daafe3b4186f6b6457e0908290a36002546040516001600160a01b03909116905f907ffeeff6cbd84e3b3cc9b6936e420206ced0460d733637a569f77abc02fda92565908290a33415610192573460055f82825461014891906101e5565b909155505060055460405133917f1c9a11e33341f08aaf6f2c0bb0fac6cd76a26eb4953e7c5d656efae8edc590d59161018991348252602082015260400190565b60405180910390a25b505061020a565b80516001600160a01b03811681146101af575f5ffd5b919050565b5f5f604083850312156101c5575f5ffd5b6101ce83610199565b91506101dc60208401610199565b90509250929050565b8082018082111561020457634e487b7160e01b5f52601160045260245ffd5b92915050565b61327e806102175f395ff3fe608060405260043610610256575f3560e01c80636da49b831161013f578063d5de50cd116100b3578063e9921c8611610078578063e9921c8614610748578063ea1521c71461075c578063f2fde38b14610771578063fa43628c14610790578063fe9275f8146107a5578063feb04f7c146107ba575f5ffd5b8063d5de50cd146106bb578063deb58f37146106da578063e30c3978146106f9578063e8645ee514610718578063e95bd2471461072d575f5ffd5b8063866566721161010457806386656672146106075780638da5cb5b146106335780638f16e1cd146106515780639c5ae9be146106665780639f71043e14610685578063a1174e7d1461069a575f5ffd5b80636da49b8314610575578063766ecf351461058957806379ba5097146105a85780637c6f3158146105bc57806385c758f7146105d0575f5ffd5b806339504528116101d65780634b3c2a5b1161019b5780634b3c2a5b146104c35780634da2317f146104d85780634e71d92d146105015780634f0f4aa91461051557806353f537e31461054157806362ee8b2714610556575f5ffd5b806339504528146103fa5780633f3c093a146104345780634051ddac1461043c578063495c62291461049a5780634ae9c6d8146104af575f5ffd5b806320eca3911161021c57806320eca3911461037157806327a099d81461038657806328bff5d7146103a75780632a59e630146103bb5780632ee91878146103e6575f5ffd5b806272a647146102c257806303191ffc146102e95780630465a7fb146103085780630c4bd8e214610333578063139cf05314610352575f5ffd5b366102be5734156102bc573460055f82825461027291906127e7565b909155505060055460405133917f1c9a11e33341f08aaf6f2c0bb0fac6cd76a26eb4953e7c5d656efae8edc590d5916102b391348252602082015260400190565b60405180910390a25b005b5f5ffd5b3480156102cd575f5ffd5b506102d66107cf565b6040519081526020015b60405180910390f35b3480156102f4575f5ffd5b506102bc610303366004612815565b6107f5565b348015610313575f5ffd5b506102d6610322366004612815565b60126020525f908152604090205481565b34801561033e575f5ffd5b506102bc61034d36600461287d565b6108ce565b34801561035d575f5ffd5b506102d661036c366004612935565b610a17565b34801561037c575f5ffd5b506102d660045481565b348015610391575f5ffd5b5061039a610ac5565b6040516102e091906129c5565b3480156103b2575f5ffd5b506102d660f081565b3480156103c6575f5ffd5b506102d66103d5366004612815565b60136020525f908152604090205481565b3480156103f1575f5ffd5b506102d6610b25565b348015610405575f5ffd5b50610419610414366004612a10565b610b5d565b604080519384526020840192909252908201526060016102e0565b6102bc610c4e565b348015610447575f5ffd5b50610450610cf9565b604080519a8b5260208b0199909952978901969096526060880194909452608087019290925260a086015260c085015260e0840152610100830152610120820152610140016102e0565b3480156104a5575f5ffd5b506102d660065481565b3480156104ba575f5ffd5b50610419610dbe565b3480156104ce575f5ffd5b506102d660085481565b3480156104e3575f5ffd5b506104ec610e1f565b604080519283526020830191909152016102e0565b34801561050c575f5ffd5b506102d6610e64565b348015610520575f5ffd5b5061053461052f366004612a30565b610fed565b6040516102e09190612b5d565b34801561054c575f5ffd5b506102d6600b5481565b348015610561575f5ffd5b506102d6610570366004612815565b6111ea565b348015610580575f5ffd5b50600c546102d6565b348015610594575f5ffd5b506102bc6105a3366004612a10565b61135c565b3480156105b3575f5ffd5b506102bc6113a8565b3480156105c7575f5ffd5b50600d546102d6565b3480156105db575f5ffd5b506002546105ef906001600160a01b031681565b6040516001600160a01b0390911681526020016102e0565b348015610612575f5ffd5b50610626610621366004612815565b611466565b6040516102e09190612b6f565b34801561063e575f5ffd5b505f546105ef906001600160a01b031681565b34801561065c575f5ffd5b506102d66101f481565b348015610671575f5ffd5b506102bc610680366004612ba6565b6114cf565b348015610690575f5ffd5b506102d660075481565b3480156106a5575f5ffd5b506106ae6115d5565b6040516102e09190612bd8565b3480156106c6575f5ffd5b506102d66106d5366004612c3b565b61184b565b3480156106e5575f5ffd5b506102bc6106f4366004612cbb565b611864565b348015610704575f5ffd5b506001546105ef906001600160a01b031681565b348015610723575f5ffd5b506102d660095481565b348015610738575f5ffd5b50604051600181526020016102e0565b348015610753575f5ffd5b506102d6605081565b348015610767575f5ffd5b506102d661c35081565b34801561077c575f5ffd5b506102bc61078b366004612815565b611af1565b34801561079b575f5ffd5b506102d660055481565b3480156107b0575f5ffd5b506102d661271081565b3480156107c5575f5ffd5b506102d6600a5481565b6008545f90479081116107e2575f6107ef565b6008546107ef9082612d03565b91505090565b5f546001600160a01b031633146108275760405162461bcd60e51b815260040161081e90612d16565b60405180910390fd5b6001600160a01b03811661087d5760405162461bcd60e51b815260206004820152601c60248201527f436f6d6d756e6974794469737456323a207a65726f2073636f72657200000000604482015260640161081e565b600280546001600160a01b038381166001600160a01b0319831681179093556040519116919082907ffeeff6cbd84e3b3cc9b6936e420206ced0460d733637a569f77abc02fda92565905f90a35050565b5f546001600160a01b03163314806108f057506002546001600160a01b031633145b61090c5760405162461bcd60e51b815260040161081e90612d5a565b82811461095b5760405162461bcd60e51b815260206004820181905260248201527f436f6d6d756e6974794469737456323a206c656e677468206d69736d61746368604482015260640161081e565b821580159061096c57506101f48311155b6109c45760405162461bcd60e51b815260206004820152602360248201527f436f6d6d756e6974794469737456323a20696e76616c69642062617463682073604482015262697a6560e81b606482015260840161081e565b5f5b83811015610a1057610a088585838181106109e3576109e3612d9e565b905060200201358484848181106109fc576109fc612d9e565b90506020020135611c34565b6001016109c6565b5050505050565b5f80546001600160a01b0316331480610a3a57506002546001600160a01b031633145b610a565760405162461bcd60e51b815260040161081e90612d5a565b6001600160a01b038716610aac5760405162461bcd60e51b815260206004820152601e60248201527f436f6d6d756e6974794469737456323a207a65726f206f70657261746f720000604482015260640161081e565b610aba878787878787611d05565b979650505050505050565b6060600d805480602002602001604051908101604052809291908181526020018280548015610b1b57602002820191905f5260205f20905b81546001600160a01b03168152600190910190602001808311610afd575b5050505050905090565b5f6003545f14610b475760405162461bcd60e51b815260040161081e90612db2565b6001600355610b54612149565b90505f60035590565b5f5f5f6003545f14610b815760405162461bcd60e51b815260040161081e90612db2565b6001600355600d548510610be35760405162461bcd60e51b8152602060048201526024808201527f436f6d6d756e6974794469737456323a207374617274206f7574206f6620626f604482015263756e647360e01b606482015260840161081e565b5f8411610c325760405162461bcd60e51b815260206004820152601e60248201527f436f6d6d756e6974794469737456323a207a65726f206d6178436f756e740000604482015260640161081e565b610c3c8585612461565b5f600355919790965090945092505050565b5f3411610c9d5760405162461bcd60e51b815260206004820152601d60248201527f436f6d6d756e6974794469737456323a207a65726f206465706f736974000000604482015260640161081e565b3460055f828254610cae91906127e7565b909155505060055460405133917f1c9a11e33341f08aaf6f2c0bb0fac6cd76a26eb4953e7c5d656efae8edc590d591610cef91348252602082015260400190565b60405180910390a2565b475f8080808080808080610d0b6107cf565b600854600554600654600754600c54949d50929b509099509750955093505f5b84811015610dac575f600f5f600c8481548110610d4a57610d4a612d9e565b5f91825260208083209091015483528201929092526040019020600581015490915060ff168015610d7e57505f8160040154115b15610da357610d8e6001866127e7565b9450806004015484610da091906127e7565b93505b50600101610d2b565b50600954905090919293949596979899565b5f5f5f6003545f14610de25760405162461bcd60e51b815260040161081e90612db2565b60016003555f610df06107cf565b1115610e0157610dfe612149565b92505b600d54610e0f905f90612461565b5f60035594959194935090915050565b5f5f6003545f14610e425760405162461bcd60e51b815260040161081e90612db2565b6001600355600d54610e55905f90612461565b5f600355919491935090915050565b5f6003545f14610e865760405162461bcd60e51b815260040161081e90612db2565b506001600355335f9081526012602052604090205480610eb85760405162461bcd60e51b815260040161081e90612de9565b335f90815260126020526040812081905560088054839290610edb908490612d03565b925050819055508060075f828254610ef391906127e7565b9091555050335f9081526013602052604081208054839290610f169084906127e7565b909155505060405181815233907ffc30cddea38e2bf4d6ea7d3f9ed3b6ad7f176419f4963bd81318067a4aee73fe9060200160405180910390a26040515f90339083908381818185875af1925050503d805f8114610f8f576040519150601f19603f3d011682016040523d82523d5f602084013e610f94565b606091505b5050905080610fe55760405162461bcd60e51b815260206004820181905260248201527f436f6d6d756e6974794469737456323a207472616e73666572206661696c6564604482015260640161081e565b505f60035590565b610ff5612784565b5f828152600f602052604081205490036110215760405162461bcd60e51b815260040161081e90612e2b565b5f828152600f60209081526040918290208251610140810184528154815260018201546001600160a01b0381169382019390935292909190830190600160a01b900460ff16600381111561107757611077612a47565b600381111561108857611088612a47565b815260200160028201805461109c90612e62565b80601f01602080910402602001604051908101604052809291908181526020018280546110c890612e62565b80156111135780601f106110ea57610100808354040283529160200191611113565b820191905f5260205f20905b8154815290600101906020018083116110f657829003601f168201915b5050505050815260200160038201805461112c90612e62565b80601f016020809104026020016040519081016040528092919081815260200182805461115890612e62565b80156111a35780601f1061117a576101008083540402835291602001916111a3565b820191905f5260205f20905b81548152906001019060200180831161118657829003601f168201915b505050918352505060048201546020820152600582015460ff1615156040820152600682015460608201526007820154608082015260089091015460a09091015292915050565b5f6003545f1461120c5760405162461bcd60e51b815260040161081e90612db2565b60016003556001600160a01b0382166112675760405162461bcd60e51b815260206004820152601e60248201527f436f6d6d756e6974794469737456323a207a65726f206f70657261746f720000604482015260640161081e565b506001600160a01b0381165f908152601260205260409020548061129d5760405162461bcd60e51b815260040161081e90612de9565b5f6112a88383612636565b90508061130e5760405162461bcd60e51b815260206004820152602e60248201527f436f6d6d756e6974794469737456323a207472616e736665722064656665727260448201526d6564202875736520636c61696d2960901b606482015260840161081e565b42600b5560405182815233906001600160a01b038516907fb1dc58a0c0d1db276d1b22032a1c303731a8ce7b6a9181e16fbe310af727bb569060200160405180910390a3505f600355919050565b5f546001600160a01b031633148061137e57506002546001600160a01b031633145b61139a5760405162461bcd60e51b815260040161081e90612d5a565b6113a48282611c34565b5050565b6001546001600160a01b0316331461140d5760405162461bcd60e51b815260206004820152602260248201527f436f6d6d756e6974794469737456323a206e6f742070656e64696e67206f776e60448201526132b960f11b606482015260840161081e565b5f8054600180546001600160a01b038082166001600160a01b031980861682178755909216909255604051919092169283917f8be0079c531659141344cd1fd0a4f28419497f9722a3daafe3b4186f6b6457e09190a350565b6001600160a01b0381165f908152601160209081526040918290208054835181840281018401909452808452606093928301828280156114c357602002820191905f5260205f20905b8154815260200190600101908083116114af575b50505050509050919050565b5f828152600f6020526040812080549091036114fd5760405162461bcd60e51b815260040161081e90612e2b565b60018101546001600160a01b031633148061152157505f546001600160a01b031633145b8061153657506002546001600160a01b031633145b6115825760405162461bcd60e51b815260206004820152601d60248201527f436f6d6d756e6974794469737456323a20756e617574686f72697a6564000000604482015260640161081e565b60058101805460ff191683151590811790915542600883015560405190815283907f0cf2489301038293b03e9f01c1556a377da4ada04a2e8f3e2618efd5109930189060200160405180910390a2505050565b600c546060908067ffffffffffffffff8111156115f4576115f4612e9a565b60405190808252806020026020018201604052801561162d57816020015b61161a612784565b8152602001906001900390816116125790505b5091505f5b8181101561184657600f5f600c838154811061165057611650612d9e565b5f918252602080832090910154835282810193909352604091820190208151610140810183528154815260018201546001600160a01b0381169482019490945292909183019060ff600160a01b9091041660038111156116b2576116b2612a47565b60038111156116c3576116c3612a47565b81526020016002820180546116d790612e62565b80601f016020809104026020016040519081016040528092919081815260200182805461170390612e62565b801561174e5780601f106117255761010080835404028352916020019161174e565b820191905f5260205f20905b81548152906001019060200180831161173157829003601f168201915b5050505050815260200160038201805461176790612e62565b80601f016020809104026020016040519081016040528092919081815260200182805461179390612e62565b80156117de5780601f106117b5576101008083540402835291602001916117de565b820191905f5260205f20905b8154815290600101906020018083116117c157829003601f168201915b505050918352505060048201546020820152600582015460ff1615156040820152600682015460608201526007820154608082015260089091015460a090910152835184908390811061183357611833612d9e565b6020908102919091010152600101611632565b505090565b5f61185a338787878787611d05565b9695505050505050565b5f838152600f6020526040812080549091036118925760405162461bcd60e51b815260040161081e90612e2b565b60018101546001600160a01b031633146118f95760405162461bcd60e51b815260206004820152602260248201527f436f6d6d756e6974794469737456323a206e6f74206e6f6465206f706572617460448201526137b960f11b606482015260840161081e565b816008811080159061190c575060f08111155b6119285760405162461bcd60e51b815260040161081e90612eae565b5f8260030160405161193a9190612eef565b604051809103902090505f8585604051611955929190612f60565b604051809103902090508082036119ae5760405162461bcd60e51b815260206004820152601e60248201527f436f6d6d756e6974794469737456323a2073616d6520656e64706f696e740000604482015260640161081e565b5f8181526010602052604090205460ff16156119dc5760405162461bcd60e51b815260040161081e90612f6f565b5f8460030180546119ec90612e62565b80601f0160208091040260200160405190810160405280929190818152602001828054611a1890612e62565b8015611a635780601f10611a3a57610100808354040283529160200191611a63565b820191905f5260205f20905b815481529060010190602001808311611a4657829003601f168201915b5050505f86815260106020526040808220805460ff19908116909155878352912080549091166001179055509091505060038501611aa2878983613012565b5042600886015560405188907fafa6b690ca9446292f0a09d86988f59e261b72404ff0d9cfd767d90437b6f06790611adf9084908b908b906130f4565b60405180910390a25050505050505050565b5f546001600160a01b03163314611b1a5760405162461bcd60e51b815260040161081e90612d16565b6001600160a01b03811615801590611b3b57506001600160a01b0381163014155b611b875760405162461bcd60e51b815260206004820152601e60248201527f436f6d6d756e6974794469737456323a20696e76616c6964206f776e65720000604482015260640161081e565b5f546001600160a01b0390811690821603611be45760405162461bcd60e51b815260206004820152601b60248201527f436f6d6d756e6974794469737456323a2073616d65206f776e65720000000000604482015260640161081e565b600180546001600160a01b0319166001600160a01b038381169182179092555f8054604051929316917f38d16b8cac22d99fc7c124b9cd0de2d3fa1faef420bfe791d8c362d765e227009190a350565b5f828152600f602052604081208054909103611c625760405162461bcd60e51b815260040161081e90612e2b565b612710821115611cb45760405162461bcd60e51b815260206004820152601e60248201527f436f6d6d756e6974794469737456323a2073636f7265203e2031303030300000604482015260640161081e565b60048101805490839055426008830155604080518281526020810185905285917f9dab8a0d63cfd8ecd76b4f80e9a7ab628e618e4e1ecda45e8c20ef8b807d4478910160405180910390a250505050565b600c545f906101f411611d655760405162461bcd60e51b815260206004820152602260248201527f436f6d6d756e6974794469737456323a206d6178206e6f646573207265616368604482015261195960f21b606482015260840161081e565b83828115801590611d77575060508211155b611dc35760405162461bcd60e51b815260206004820152601e60248201527f436f6d6d756e6974794469737456323a20696e76616c6964206c6162656c0000604482015260640161081e565b60088110158015611dd5575060f08111155b611df15760405162461bcd60e51b815260040161081e90612eae565b5f8585604051611e02929190612f60565b60408051918290039091205f8181526010602052919091205490915060ff1615611e3e5760405162461bcd60e51b815260040161081e90612f6f565b60048054905f611e4d83613119565b909155505f828152601060209081526040808320805460ff19166001908117909155600c80548083019091557fdf6966c971051c3d54ec59162606531493a51404a002842f56009d7e5cf4a8c7018590556001600160a01b038f16808552601184528285208054928301815585528385209091018590558352600e90915290205490945060ff16611f3d576001600160a01b038a165f818152600e60205260408120805460ff19166001908117909155600d805491820181559091527fd7b6990105719101dabeb77144f2a3385c8033acd3af97e9423a695e81ad1eb50180546001600160a01b03191690911790555b6040518061014001604052808581526020018b6001600160a01b031681526020018a6003811115611f7057611f70612a47565b815260200189898080601f0160208091040260200160405190810160405280939291908181526020018383808284375f92019190915250505090825250604080516020601f8a01819004810282018101909252888152918101919089908990819084018382808284375f92018290525093855250505060208083018290526001604080850182905260608501849052426080860181905260a090950194909452888352600f825291839020845181559084015191810180546001600160a01b031981166001600160a01b039094169384178255938501519193919290916001600160a81b03191617600160a01b83600381111561206f5761206f612a47565b0217905550606082015160028201906120889082613131565b506080820151600382019061209d9082613131565b5060a0820151600482015560c082015160058201805460ff191691151591909117905560e082015160068201556101008201516007820155610120909101516008909101558860038111156120f4576120f4612a47565b8a6001600160a01b0316857f09679ff629eee3478d09688c1dc66fdebd752d6d327d44895eff5b9355708d018b8b8b8b60405161213494939291906131ec565b60405180910390a45050509695505050505050565b6008545f90479081116121ad5760405162461bcd60e51b815260206004820152602660248201527f436f6d6d756e6974794469737456323a206e6f7468696e6720746f206469737460448201526572696275746560d01b606482015260840161081e565b5f600854826121bc9190612d03565b600c549091505f908190815b81811015612248575f600f5f600c84815481106121e7576121e7612d9e565b5f91825260208083209091015483528201929092526040019020600581015490915060ff16801561221b57505f8160040154115b1561223f57600481015461222f90866127e7565b945061223c6001856127e7565b93505b506001016121c8565b505f8211801561225757505f83115b6122b55760405162461bcd60e51b815260206004820152602960248201527f436f6d6d756e6974794469737456323a206e6f20656c696769626c652073636f604482015268726564206e6f64657360b81b606482015260840161081e565b5f80805b838110156123c6575f600f5f600c84815481106122d8576122d8612d9e565b5f91825260208083209091015483528201929092526040019020600581015490915060ff16158061230b57506004810154155b1561231657506123be565b6123216001846127e7565b92505f86840361233c57612335858a612d03565b905061235a565b8782600401548a61234d9190613212565b6123579190613229565b90505b80156123bb5761236a81866127e7565b945080826006015f82825461237f91906127e7565b909155505042600883015560018201546001600160a01b03165f90815260126020526040812080548392906123b59084906127e7565b90915550505b50505b6001016122b9565b508160085f8282546123d891906127e7565b925050819055508160065f8282546123f091906127e7565b92505081905550600160095f82825461240991906127e7565b909155505042600a5560095460408051848152602081018790529081018790527ff05b0b8458b89503ca56b18429a7b1ecd2f7f2d6d5eba936da3791b6b078bc789060600160405180910390a2509695505050505050565b600d545f90819081908086101580612477575084155b1561248b575f5f5f9350935093505061262f565b5f61249686886127e7565b9050818111156124a35750805b865b818110156125cc575f600d82815481106124c1576124c1612d9e565b5f9182526020808320909101546001600160a01b031680835260129091526040822054909250908190036124f65750506125c4565b6125008282612636565b15612570576125106001896127e7565b975061251c81876127e7565b9550336001600160a01b0316826001600160a01b03167fb1dc58a0c0d1db276d1b22032a1c303731a8ce7b6a9181e16fbe310af727bb568360405161256391815260200190565b60405180910390a36125c1565b61257b6001886127e7565b9650816001600160a01b03167f0e54be18cea4b7c02dcb455aa29944656f9f30fbb0ba328fe8a75d10e52511dd826040516125b891815260200190565b60405180910390a25b50505b6001016124a5565b5084156125d85742600b555b5f8511806125e557505f84115b1561262c5760408051868152602081018690529081018490527ff86ef84249351ec9123f23cc060f50a6565b37dd1a9c5983426a779d2f4d3b7e9060600160405180910390a15b50505b9250925092565b6001600160a01b0382165f908152601260205260408120819055600880548391908390612664908490612d03565b925050819055508160075f82825461267c91906127e7565b90915550506001600160a01b0383165f90815260136020526040812080548492906126a89084906127e7565b90915550506040516001600160a01b0384169061c3509084905f818181858888f193505050503d805f81146126f8576040519150601f19603f3d011682016040523d82523d5f602084013e6126fd565b606091505b5050809150508061277e576001600160a01b0383165f908152601260205260408120839055600880548492906127349084906127e7565b925050819055508160075f82825461274c9190612d03565b90915550506001600160a01b0383165f9081526013602052604081208054849290612778908490612d03565b90915550505b92915050565b60408051610140810182525f808252602082018190529091820190815260200160608152602001606081526020015f81526020015f151581526020015f81526020015f81526020015f81525090565b634e487b7160e01b5f52601160045260245ffd5b8082018082111561277e5761277e6127d3565b80356001600160a01b0381168114612810575f5ffd5b919050565b5f60208284031215612825575f5ffd5b61282e826127fa565b9392505050565b5f5f83601f840112612845575f5ffd5b50813567ffffffffffffffff81111561285c575f5ffd5b6020830191508360208260051b8501011115612876575f5ffd5b9250929050565b5f5f5f5f60408587031215612890575f5ffd5b843567ffffffffffffffff8111156128a6575f5ffd5b6128b287828801612835565b909550935050602085013567ffffffffffffffff8111156128d1575f5ffd5b6128dd87828801612835565b95989497509550505050565b803560048110612810575f5ffd5b5f5f83601f840112612907575f5ffd5b50813567ffffffffffffffff81111561291e575f5ffd5b602083019150836020828501011115612876575f5ffd5b5f5f5f5f5f5f6080878903121561294a575f5ffd5b612953876127fa565b9550612961602088016128e9565b9450604087013567ffffffffffffffff81111561297c575f5ffd5b61298889828a016128f7565b909550935050606087013567ffffffffffffffff8111156129a7575f5ffd5b6129b389828a016128f7565b979a9699509497509295939492505050565b602080825282518282018190525f918401906040840190835b81811015612a055783516001600160a01b03168352602093840193909201916001016129de565b509095945050505050565b5f5f60408385031215612a21575f5ffd5b50508035926020909101359150565b5f60208284031215612a40575f5ffd5b5035919050565b634e487b7160e01b5f52602160045260245ffd5b60048110612a7757634e487b7160e01b5f52602160045260245ffd5b9052565b5f81518084528060208401602086015e5f602082860101526020601f19601f83011685010191505092915050565b805182525f6020820151612ac860208501826001600160a01b03169052565b506040820151612adb6040850182612a5b565b5060608201516101406060850152612af7610140850182612a7b565b905060808301518482036080860152612b108282612a7b565b91505060a083015160a085015260c0830151612b3060c086018215159052565b5060e083015160e08501526101008301516101008501526101208301516101208501528091505092915050565b602081525f61282e6020830184612aa9565b602080825282518282018190525f918401906040840190835b81811015612a05578351835260209384019390920191600101612b88565b5f5f60408385031215612bb7575f5ffd5b8235915060208301358015158114612bcd575f5ffd5b809150509250929050565b5f602082016020835280845180835260408501915060408160051b8601019250602086015f5b82811015612c2f57603f19878603018452612c1a858351612aa9565b94506020938401939190910190600101612bfe565b50929695505050505050565b5f5f5f5f5f60608688031215612c4f575f5ffd5b612c58866128e9565b9450602086013567ffffffffffffffff811115612c73575f5ffd5b612c7f888289016128f7565b909550935050604086013567ffffffffffffffff811115612c9e575f5ffd5b612caa888289016128f7565b969995985093965092949392505050565b5f5f5f60408486031215612ccd575f5ffd5b83359250602084013567ffffffffffffffff811115612cea575f5ffd5b612cf6868287016128f7565b9497909650939450505050565b8181038181111561277e5761277e6127d3565b60208082526024908201527f436f6d6d756e6974794469737456323a2063616c6c6572206973206e6f74206f6040820152633bb732b960e11b606082015260800190565b60208082526024908201527f436f6d6d756e6974794469737456323a2063616c6c65722063616e6e6f742073604082015263636f726560e01b606082015260800190565b634e487b7160e01b5f52603260045260245ffd5b6020808252601f908201527f436f6d6d756e6974794469737456323a207265656e7472616e742063616c6c00604082015260600190565b60208082526022908201527f436f6d6d756e6974794469737456323a206e6f7468696e6720636c61696d61626040820152616c6560f01b606082015260800190565b6020808252601f908201527f436f6d6d756e6974794469737456323a206e6f6465206e6f7420666f756e6400604082015260600190565b600181811c90821680612e7657607f821691505b602082108103612e9457634e487b7160e01b5f52602260045260245ffd5b50919050565b634e487b7160e01b5f52604160045260245ffd5b60208082526021908201527f436f6d6d756e6974794469737456323a20696e76616c696420656e64706f696e6040820152601d60fa1b606082015260800190565b5f5f8354612efc81612e62565b600182168015612f135760018114612f2857612f55565b60ff1983168652811515820286019350612f55565b865f5260205f205f5b83811015612f4d57815488820152600190910190602001612f31565b505081860193505b509195945050505050565b818382375f9101908152919050565b6020808252602c908201527f436f6d6d756e6974794469737456323a20656e64706f696e7420616c7265616460408201526b1e481c9959da5cdd195c995960a21b606082015260800190565b601f82111561300d578282111561300d57805f5260205f20601f840160051c6020851015612fe657505f5b90810190601f840160051c035f5b81811015613009575f83820155600101612ff4565b5050505b505050565b67ffffffffffffffff83111561302a5761302a612e9a565b61303e836130388354612e62565b83612fbb565b5f601f84116001811461306f575f85156130585750838201355b5f19600387901b1c1916600186901b178355610a10565b5f83815260208120601f198716915b8281101561309e578685013582556020948501946001909201910161307e565b50868210156130ba575f1960f88860031b161c19848701351681555b505060018560011b0183555050505050565b81835281816020850137505f828201602090810191909152601f909101601f19169091010190565b604081525f6131066040830186612a7b565b828103602084015261185a8185876130cc565b5f6001820161312a5761312a6127d3565b5060010190565b815167ffffffffffffffff81111561314b5761314b612e9a565b61315f816131598454612e62565b84612fbb565b6020601f821160018114613191575f831561317a5750848201515b5f19600385901b1c1916600184901b178455610a10565b5f84815260208120601f198516915b828110156131c057878501518255602094850194600190920191016131a0565b50848210156131dd57868401515f19600387901b60f8161c191681555b50505050600190811b01905550565b604081525f6131ff6040830186886130cc565b8281036020840152610aba8185876130cc565b808202811582820484141761277e5761277e6127d3565b5f8261324357634e487b7160e01b5f52601260045260245ffd5b50049056fea2646970667358221220c4af492163574eff1c41bc7dc6693222406b6325b620538235c473b09c921c7764736f6c63430008260033";
