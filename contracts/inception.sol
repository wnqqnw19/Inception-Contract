// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract InceptionMarketplace is ERC721URIStorage, Ownable {
    uint256 public tokenCounter;
    uint256 public saleCounter;

    struct Auction {
        address payable seller;
        address payable highestBidder;
        uint256 minBid;
        uint256 highestBid;
        uint256 endTime;
        bool isActive;
        string metadataURI;
        address[] recipients;
        uint256[] percentages;
    }

    struct Sale {
        bool isActive;
        uint256 price;
        address payable seller;
        string metadataURI;
        address[] recipients;
        uint256[] percentages;
    }

    mapping(uint256 => Auction) public auctions;
    mapping(uint256 => Sale) public sales;
    mapping(address => uint256) public pendingRefunds;

    event AuctionCreated(
        uint256 auctionId,
        uint256 minBid,
        uint256 endTime,
        string metadataURI
    );
    event SaleCreated(uint256 saleId, uint256 price, string metadataURI);
    event HighestBidIncrement(
        uint256 auctionId,
        address bidder,
        uint256 amount
    );
    event AuctionEnded(
        uint256 auctionId,
        address winner,
        uint256 amount,
        string finalMetadataURI
    );
    event NFTSold(
        uint256 saleId,
        address buyer,
        uint256 price,
        string finalMetadataURI
    );

    constructor() ERC721("InceptionMarketplace", "IMK") Ownable(msg.sender) {
        tokenCounter = 0;
        saleCounter = 0;
    }

    /**
     * @notice Create an auction with revenue sharing.
     * @param metadataURI The placeholder metadata URI for the auction.
     * @param minBid The minimum bid required to participate.
     * @param duration The auction duration in seconds.
     * @param recipients The addresses to receive a share of the proceeds.
     * @param percentages The corresponding percentages for each recipient.
     */
    function createAuction(
        string memory metadataURI,
        uint256 minBid,
        uint256 duration,
        address[] memory recipients,
        uint256[] memory percentages
    ) public {
        require(recipients.length == percentages.length, "Mismatched arrays");
        uint256 totalPercentage;
        for (uint256 i = 0; i < percentages.length; i++) {
            totalPercentage += percentages[i];
        }
        require(totalPercentage == 100, "Total percentages must equal 100");

        uint256 auctionId = tokenCounter;

        auctions[auctionId] = Auction({
            seller: payable(msg.sender),
            highestBidder: payable(address(0)),
            minBid: minBid,
            highestBid: 0,
            endTime: block.timestamp + duration,
            isActive: true,
            metadataURI: metadataURI,
            recipients: recipients,
            percentages: percentages
        });

        tokenCounter++;

        emit AuctionCreated(
            auctionId,
            minBid,
            auctions[auctionId].endTime,
            metadataURI
        );
    }

    /**
     * @notice Place a bid on an active auction.
     * @param auctionId The ID of the auction.
     */
    function placeBid(uint256 auctionId) public payable {
        Auction storage auction = auctions[auctionId];

        require(auction.isActive, "Auction is not active");
        require(block.timestamp < auction.endTime, "Auction has ended");
        require(
            msg.value > auction.highestBid,
            "Bid must be higher than the current highest"
        );
        require(
            msg.value >= auction.minBid,
            "Bid must meet or exceed the minimum bid"
        );

        if (auction.highestBid > 0) {
            (bool success, ) = auction.highestBidder.call{
                value: auction.highestBid
            }("");
            if (!success) {
                pendingRefunds[auction.highestBidder] += auction.highestBid;
            }
        }

        auction.highestBid = msg.value;
        auction.highestBidder = payable(msg.sender);

        emit HighestBidIncrement(auctionId, msg.sender, msg.value);
    }

    /**
     * @notice End an auction, mint the NFT, and distribute funds to recipients.
     * @param auctionId The ID of the auction.
     * @param finalMetadataURI The finalized metadata URI for the minted NFT.
     */
    function endAuction(
        uint256 auctionId,
        string memory finalMetadataURI
    ) public {
        Auction storage auction = auctions[auctionId];

        require(auction.isActive, "Auction is not active");
        require(block.timestamp >= auction.endTime, "Auction is still ongoing");
        require(
            msg.sender == auction.seller,
            "Only the seller can end the auction"
        );

        auction.isActive = false;

        if (auction.highestBidder != address(0)) {
            uint256 tokenId = tokenCounter;
            _safeMint(auction.highestBidder, tokenId);
            _setTokenURI(tokenId, finalMetadataURI);

            uint256 highestBid = auction.highestBid;

            for (uint256 i = 0; i < auction.recipients.length; i++) {
                uint256 share = (highestBid * auction.percentages[i]) / 100;
                (bool success, ) = auction.recipients[i].call{value: share}("");
                require(success, "Payment to recipient failed");
            }

            emit AuctionEnded(
                auctionId,
                auction.highestBidder,
                auction.highestBid,
                finalMetadataURI
            );
        }
    }

    /**
     * @notice List an NFT for direct sale.
     * @param metadataURI The placeholder metadata URI for the sale.
     * @param price The fixed price of the NFT.
     */

    function createSale(
        string memory metadataURI,
        uint256 price,
        address[] memory recipients,
        uint256[] memory percentages
    ) public {
        require(bytes(metadataURI).length > 0, "Metadata URI is required");
        require(price > 0, "Price must be greater than zero");
        require(recipients.length > 0, "At least one recipients is required");
        require(
            recipients.length == percentages.length,
            "Recipients and Percentages mismatch"
        );

        uint256 totalPercentage = 0;

        for (uint256 i = 0; i < percentages.length; i++) {
            totalPercentage += percentages[i];
        }

        require(totalPercentage == 100, "Total percentage must be 100");

        uint256 saleId = saleCounter;

        sales[saleId] = Sale({
            seller: payable(msg.sender),
            price: price,
            isActive: true,
            metadataURI: metadataURI,
            recipients: recipients,
            percentages: percentages
        });

        saleCounter++;

        emit SaleCreated(saleId, price, metadataURI);
    }

    /**
     * @notice Purchase an NFT directly from a sale listing.
     * @param saleId The ID of the sale listing.
     * @param finalMetadataURI The finalized metadata URI for the minted NFT.
     */

    function buyNFT(
        uint256 saleId,
        string memory finalMetadataURI
    ) public payable {
        Sale storage sale = sales[saleId];

        require(sale.isActive, "Sale is not active");
        require(msg.value == sale.price, "Incorrect price");
        require(
            bytes(finalMetadataURI).length > 0,
            "Final Metadata URI is required"
        );
        require(saleId < saleCounter, "Invalid Sale ID");
        require(
            sale.recipients.length == sale.percentages.length,
            "Mismatched recipients and percentage"
        );

        uint256 totalPercentage = 0;

        for (uint256 i = 0; i < sale.percentages.length; i++) {
            totalPercentage += sale.percentages[i];
        }

        require(totalPercentage == 100, "Percentages must be 100");

        sale.isActive = false;

        uint256 tokenId = tokenCounter;

        // Mint the NFT
        _safeMint(msg.sender, tokenId);
        _setTokenURI(tokenId, finalMetadataURI);

        // Distribute payments to recipients
        for (uint256 i = 0; i < sale.recipients.length; i++) {
            uint256 amount = (msg.value * sale.percentages[i]) / 100;
            payable(sale.recipients[i]).transfer(amount);
        }

        emit NFTSold(saleId, msg.sender, sale.price, finalMetadataURI);
    }

    /**
     * @notice Withdraw refunds for failed bids.
     */
    function withdrawRefunds() public {
        uint256 refund = pendingRefunds[msg.sender];
        require(refund > 0, "No refunds available");

        pendingRefunds[msg.sender] = 0;

        (bool success, ) = msg.sender.call{value: refund}("");
        require(success, "Refund withdrawal failed");
    }
}
