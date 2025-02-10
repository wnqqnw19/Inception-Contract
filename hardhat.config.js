require("@nomicfoundation/hardhat-toolbox");

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: "0.8.27",
  networks: {
    hardhat: {
    },
    sepolia: {
      url: "https://sepolia.drpc.org",
      accounts: ["89b9e3d883ae428f6f0a2e402d6c10fe4f0034633a83d269e3ab9344ac876a47"]
    },
    arb_sepolia: {
      url: "https://sepolia-rollup.arbitrum.io/rpc",
      accounts: ["89b9e3d883ae428f6f0a2e402d6c10fe4f0034633a83d269e3ab9344ac876a47"]
    }
  },
};