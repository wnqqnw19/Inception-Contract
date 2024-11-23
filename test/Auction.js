const {
  time,
  loadFixture,
} = require("@nomicfoundation/hardhat-toolbox/network-helpers");
const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Inception Auction Contract", function () {
  async function InceptionAuction() {
    const [owner, addr1, addr2] = await ethers.getSigners();
    const Auction = await ethers.getContractFactory("InceptionAuction");
    const auction = await Auction.deploy();

    return { owner, addr1, addr2, auction };
  }
  describe("Deployment", function () {
    it("Should deploy the contract and set the owner correctly", async function () {
      const { owner, auction } = await loadFixture(InceptionAuction);
      expect(await auction.owner()).to.equal(owner.address);
    });

    it("Should mint an NFT and set the correct token URI", async function () {
      const { auction, owner } = await loadFixture(InceptionAuction);
      const tokenURI = "https://";
      const tx = await auction.mintNFT(owner.address, tokenURI);
      await tx.wait();

      const tokenId = 0;
      const fetchTokenURI = await auction.tokenURI(tokenId);

      expect(fetchTokenURI).to.equal(tokenURI);
      expect(await auction.ownerOf(tokenId)).to.equal(owner.address);
    });

    it("Should incresment tokenCounter correctly", async function () {
      const { auction, owner } = await loadFixture(InceptionAuction);
      await auction.mintNFT(owner.address, "https://");
      await auction.mintNFT(owner.address, "https://");

      expect(await auction.tokenCounter()).to.equal(2);
    });

    it("Should fail if a non-owner tries to mint", async function () {
      const { auction, addr1 } = await loadFixture(InceptionAuction);
      const tokenURI = "https://";

      await expect(
        auction.connect(addr1).mintNFT(addr1.address, tokenURI)
      ).to.be.revertedWith("Ownable: caller is not be the owner");
    });

    it("Should allow the owner of an NFT to create an auction", async function () {
      const { auction } = loadFixture(InceptionAuction);
      const tokenURI = "https://";
      const tokenId = 0;
      const minBid = ethers.utils.parseEther("1");
      const duration = 3600;

      await auction.mintNFT(owner.address, tokenURI);
      await expect(auction.createAuction(tokenId, minBid, tokenURI))
        .to.emit(auction, "AuctionCreated")
        .withArgs(
          tokenId,
          minBid,
          await ethers.provider
            .getBlock("latest")
            .then((block) => block.timestamp + duration)
        );

      const auction_item = await auction.auctions[tokenId];
      expect(auction_item.seller).to.equal(owner.address);
      expect(auction_item.minBid).to.equal(minBid);
      expect(auction_item.highestBid).to.equal(0);
      expect(auction_item.isActive).to.be.true;
    });

    it("Should fail if a non-owner tries to create an auction", async function () {
      const { auction, addr1, addr2 } = loadFixture(InceptionAuction);
      const tokenURI = "https://";
      const tokenId = 1;
      const minBid = ethers.utils.parseEther("1");
      const duration = 3600;

      await auction.mintNFT(addr1.address, tokenURI);
      await expect(
        auction
          .connect(addr2)
          .createAuction(tokenId, minBid, duration)
          .to.be.revertedWith("Only Onwer can auction this NFT")
      );
    });

    it("Should fail if an auction already exists for the token", async function () {
      const { auction } = loadFixture(InceptionAuction);
      const tokenURI = "https://";
      const tokenId = 2;
      const minBid = ethers.utils.parseEther("2");
      const duration = 3600;

      await auction.mintNFT(owner.address, tokenURI);
      await auction.createAuction(tokenId, minBid, duration);
      await expect(
        auction
          .createAuction(tokenId, minBid, duration)
          .to.be.revertedWith("Auction already exists")
      );
    });

    it("Should transfer the NFT to the contract during auction creation", async function () {
      const { auction } = loadFixture(InceptionAuction);
      const tokenURI = "https://";
      const tokenId = 3;
      const minBid = ethers.utils.parseEther("1");
      const duration = 3600;

      await auction.mintNFT(owner.address, tokenURI);
      await auction.createAuction(tokenId, minBid, duration);
      expect(await auction.ownerOf(tokenId).to.equal(auction.address));
    });
  });
});
