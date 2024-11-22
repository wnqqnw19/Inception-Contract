const {
  time,
  loadFixture,
} = require("@nomicfoundation/hardhat-toolbox/network-helpers");
const { anyValue } = require("@nomicfoundation/hardhat-chai-matchers/withArgs");
const { expect } = require("chai");

describe("Inception Auction Contract", function () {
  let InceptionAuction, inceptionAuction, owner, addr1, addr2;

  this.beforeEach(async function () {
    InceptionAuction = await ethers.getContractFactory("InceptionAuction");
    [owner, addr1, addr2] = await ethers.getSigners();
    inceptionAuction = await InceptionAuction.deploy();

    await inceptionAuction.de
  });

  it("Should deploy the contract and set the owner correctly", async function () {
    expect(await inceptionAuction.owner()).to.equal(owner.address);
  });

  it("Should mint an NFT and set the correct token URI", async function () {
    const tokenURI = "https://";
    const tx = await inceptionAuction.mintNFT(owner.address, tokenURI);
    await tx.wait();

    const tokenId = 0;
    const fetchTokenURI = await inceptionAuction.tokenURI(tokenId);

    expect(fetchTokenURI).to.equal(tokenURI);
    expect(await inceptionAuction.ownerOf(tokenId)).to.equal(owner.address);
  });

  it("Should incresment tokenCounter correctly", async function () {
    await inceptionAuction.mintNFT(owner.address, "https://");
    await inceptionAuction.mintNFT(owner.address, "https://");

    expect(await inceptionAuction.tokenCounter()).to.equal(2);
  });

  it("Should fail if a non-owner tries to mint", async function () {
    const tokenURI = "";

    await expect(
      inceptionAuction.connect(addr1).mintNFT(addr1.address, tokenURI)
    ).to.be.revertedWith("Ownable: caller is not be the owner");
  });
});
