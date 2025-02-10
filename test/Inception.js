const {
  loadFixture,
} = require("@nomicfoundation/hardhat-toolbox/network-helpers");

const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Inception Marketplace Contract", function () {
  let NFTMarketplace, inception, owner, addr1, addr2, buyer;
  async function InceptionMarketplace() {
    [owner, addr1, addr2, buyer] = await ethers.getSigners();
    NFTMarketplace = await ethers.getContractFactory("InceptionMarketplace");

    inception = await NFTMarketplace.deploy();

    return { owner, addr1, addr2, buyer, inception };
  }

  describe("Deployment", function () {
    it("should deploy the contract and set the owner correctly", async function () {
      const { owner, inception } = await loadFixture(InceptionMarketplace);
      expect(await inception.owner()).to.equal(owner.address);
    });
  });

  describe("CreateSaleNFT", async function () {
    const { addr1, addr2 } = await loadFixture(InceptionMarketplace);

    it("Should create a nft for sale successfully", async () => {
      const metadataURI = "ipfs://example-metadata-uri";
      const price = ethers.parseEther("1");
      const recipients = [addr1.address, addr2.address];
      const percentages = [60, 40];
      await expect(
        inception
          .connect(addr1)
          .createSale(metadataURI, price, recipients, percentages)
      )
        .to.emit(inception, "SaleCreated")
        .withArgs(0, price, metadataURI);

      const sale = await inception.sales(0);
      expect(sale.seller).to.equal(addr1.address);
      expect(sale.price).to.equal(price);
      expect(sale.isActive).to.be.true;
      expect(sale.metadataURI).to.equal(metadataURI);
      expect(sale.recipients).to.deep.equal(recipients);
      expect(sale.percentages.map((p) => p.toNumber())).to.deep.equal(
        percentages
      );
    });

    it("Should fail if price is zero", async () => {
      const metadataURI = "ipfs://example-metadata-uri";
      const price = 0;
      const recipients = [addr1.address, addr2.address];
      const percentages = [60, 40];
      await expect(
        inception
          .connect(addr1)
          .createSale(metadataURI, price, recipients, percentages)
      ).to.be.revertedWith("Price must be greater than zero");
    });

    it("Should fail if metadata url is empty", async () => {
      const metadataURI = "";
      const price = ethers.parseEther("1");
      const recipients = [addr1.address, addr2.address];
      const percentages = [60, 40];

      expect(
        inception
          .connect(addr1)
          .createSale(metadataURI, price, recipients, percentages)
      ).to.be.revertedWith("Metadata URI is required");
    });

    it("Should fail if recipients array is empty", async () => {
      const metadataURI = "ipfs://example-metadata-uri";
      const price = ethers.parseEther("1");
      const recipients = [];
      const percentages = [];

      expect(
        inception
          .connect(addr1)
          .createSale(metadataURI, price, recipients, percentages)
          .to.be.revertedWith("At least one recipients is required")
      );
    });

    it("Should fail if recipients and percentages length mismatch", async () => {
      const { addr1 } = await loadFixture(InceptionMarketplace);
      const metadataURI = "ipfs://example-metadata-uri";
      const price = ethers.parseEther("1");
      const recipients = [addr1.address];
      const percentages = [60, 40];

      expect(
        await inception
          .connect(addr1)
          .createSale(metadataURI, price, recipients, percentages)
      ).to.be.revertedWith("Recipients and Percentages mismatch");
    });

    it("Should fail if total percentage is not 100", async () => {
      const { addr1, addr2 } = await loadFixture(InceptionMarketplace);
      const metadataURI = "ipfs://example-metadata-uri";
      const price = ethers.parseEther("1");
      const recipients = [addr1.address, addr2.address];
      const percentages = [60, 30];

      expect(
        await inception
          .connect(addr1)
          .createSale(metadataURI, price, recipients, percentages)
      ).to.be.revertedWith("Total percentage must be 100");
    });
  });

  describe("BuyNFT", function () {
    it("Should buy an NFT successfully and distribute funds", async () => {
      const { addr1, addr2, buyer, inception } = await loadFixture(
        InceptionMarketplace
      );

      // Create a Sale
      const metadataURI = "ipfs://example-metadata-uri";
      const price = ethers.parseEther("1"); // price should be a BigNumber here
      const recipients = [addr1.address, addr2.address];
      const percentages = [60, 40];

      const addr1PrevBalance = await ethers.provider.getBalance(addr1.address);
      const addr2PrevBalance = await ethers.provider.getBalance(addr2.address);

      await inception
        .connect(addr1)
        .createSale(metadataURI, price, recipients, percentages);

      // Buy the NFT
      const saleId = 0;
      const finalMetadataURI = "ipfs://final-metadata-uri";
      await expect(
        inception
          .connect(buyer)
          .buyNFT(saleId, finalMetadataURI, { value: price })
      )
        .to.emit(inception, "NFTSold")
        .withArgs(saleId, buyer.address, price, finalMetadataURI);

      // Verify Sale Status
      const sale = await inception.sales(saleId);
      expect(sale.isActive).to.be.false;

      const percentage1 = 60;
      const percentage2 = 40;

      const expectedAddr1Balance = (price * BigInt(percentage1)) / BigInt(100);
      const expectedAddr2Balance = (price * BigInt(percentage2)) / BigInt(100);

      const addr1Balance = await ethers.provider.getBalance(addr1.address);
      const addr2Balance = await ethers.provider.getBalance(addr2.address);

      const addr1BalanceDiff = addr1Balance - addr1PrevBalance;
      const addr2BalanceDiff = addr2Balance - addr2PrevBalance;

      expect(addr1BalanceDiff).to.be.closeTo(
        expectedAddr1Balance,
        ethers.parseEther("0.01")
      );

      expect(addr2BalanceDiff).to.be.closeTo(
        expectedAddr2Balance,
        ethers.parseEther("0.01")
      );
    });

    it("Should fail if sale is not active", async function () {
      const { buyer, inception } = await loadFixture(InceptionMarketplace);

      const saleId = 999;
      const finalMetadataURI = "ipfs://final-metadata-uri";
      await expect(
        inception.connect(buyer).buyNFT(saleId, finalMetadataURI, {
          value: ethers.parseEther("1"),
        })
      ).to.be.revertedWith("Sale is not active");
    });

    it("Should fail if incorrect price is sent", async function () {
      const { addr1, buyer, inception } = await loadFixture(
        InceptionMarketplace
      );

      // Create a Sale
      const metadataURI = "ipfs://example-metadata-uri";
      const price = ethers.parseEther("1");
      const recipients = [addr1.address];
      const percentages = [100];
      await inception
        .connect(addr1)
        .createSale(metadataURI, price, recipients, percentages);

      // Attempt to Buy NFT with Incorrect Price
      const saleId = 0;
      const finalMetadataURI = "ipfs://final-metadata-uri";
      await expect(
        inception.connect(buyer).buyNFT(saleId, finalMetadataURI, {
          value: ethers.parseEther("0.5"),
        })
      ).to.be.revertedWith("Incorrect price");
    });
  });

  describe("Auction Creation", function () {
    let Inception, marketplace, owner, seller, recipient1, recipient2;

    beforeEach(async function () {
      // Get signers
      [owner, seller, recipient1, recipient2] = await ethers.getSigners();

      // Deploy the contract
      const MarketplaceFactory = await ethers.getContractFactory(
        "InceptionMarketplace"
      );
      marketplace = await MarketplaceFactory.deploy();
      await marketplace.deployed();
    });

    describe("createAuction", async function () {
      const metadataURI = "ipfs://example-metadata-uri";
      const minBid = ethers.parseEther("0.1");
      const duration = 86400;

      if (
        ("Should successfully create an auction",
        async function () {
          const recipients = [recipient1.address, recipient2.address];
          const percentages = [60, 40];

          const tx = await marketplace
            .connect(seller)
            .createAuction(
              metadataURI,
              minBid,
              duration,
              recipients,
              percentages
            );
          const recipt = await tx.wait();
          const auctionCreatedEvent = recipt.events.find(
            (event) => event.event === "AuctionCreated"
          );

          // Check auction creation event
          expect(auctionCreatedEvent).to.exist;
          expect(auctionCreatedEvent.args.auctionId).to.equal(0);
          expect(auctionCreatedEvent.args.minBid).to.equal(minBid);
          expect(auctionCreatedEvent.args.duration).to.equal(duration);
          expect(auctionCreatedEvent.args.metadataURI).to.equal(metadataURI);
        })
      );
    });
  });
});
