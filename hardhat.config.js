require("@nomicfoundation/hardhat-toolbox");

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: "0.8.27",
  networks: {
    hardhat: {
    },
    sepolia: {
      url: "https://sepolia.drpc.org",
      accounts: ["da0a5a0149e5366da2113d7e3882fb1b11e5cb2b3b54cd3a15041eece1f9ba94"]
    }
  },
};