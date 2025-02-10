const { buildModule } = require("@nomicfoundation/hardhat-ignition/modules");

module.exports = buildModule("AuctionModule", (m) => {
  const inceptionAuction = m.contract("InceptionAuction", []);

  return { inceptionAuction };
});
