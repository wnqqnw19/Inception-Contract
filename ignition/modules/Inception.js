const { buildModule } = require("@nomicfoundation/hardhat-ignition/modules");

module.exports = buildModule("InceptionMarketplaceModule", (m) => {
  const inceptionMarketplace = m.contract("InceptionMarketplace", []);

  return { inceptionMarketplace };
});
