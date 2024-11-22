// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract InceptionAuction is ERC721URIStorage, Ownable {
    uint256 public tokenCounter;

    struct Auction {
        address payable seller;
        address payable highestBidder;
        uint256 minBid;
        uint256 highestBid;
        uint256 endTime;
        bool isActive;
    }

    mapping(uint256 => Auction) public auctions;
    mapping(address => uint256) public pendingRefunds;

    event AuctionCreated(uint256 tokenId, uint256 minBid, uint256 endTime);
    // event BidPlaced(uint256 tokenId, address bidder, uint256 amount);
    event HighestBidIncresment(uint256 tokenId, address bidder, uint256 amount);
    event AuctionEnded(uint256 tokenId, address winner, uint256 amount);

    constructor() ERC721("InceptionAuction", "MTK") Ownable(msg.sender) {
        tokenCounter = 0;
    }

    /**
     * @notice Mint a new NFT and set its metadata URI.
     * @param recipient The address receiving the minted NFT.
     * @param tokenURI The URI pointing to the metadata of the NFT.
     * @return tokenId The newly minted token's ID.
     */

    function mintNFT(
        address recipient,
        string memory tokenURI
    ) public onlyOwner returns (uint256) {
        uint256 tokenId = tokenCounter;
        _safeMint(recipient, tokenId);
        _setTokenURI(tokenId, tokenURI);
        tokenCounter++;
        return tokenId;
    }

    /**
     * @notice Create an auction for a specific NFT.
     * @param tokenId The ID of the NFT to auction.
     * @param minBid The minimum bid required to participate.
     * @param duration The auction duration in seconds.
     */

    function createAuction(
        uint256 tokenId,
        uint256 minBid,
        uint256 duration
    ) public {
        require(
            ownerOf(tokenId) == msg.sender,
            "Only Onwer can auction this NFT"
        );

        require(auctions[tokenId].isActive == false, "Auction already exists");

        auctions[tokenId] = Auction({
            seller: payable(msg.sender),
            highestBidder: payable(address(0)),
            minBid: minBid,
            highestBid: 0,
            endTime: block.timestamp + duration,
            isActive: true
        });

        transferFrom(msg.sender, address(this), tokenId);

        emit AuctionCreated(tokenId, minBid, auctions[tokenId].endTime);
    }

    /**
     * @notice Place a bid on an active auction.
     * @param tokenId The ID of the NFT being auctioned.
     */

    function placeBid(uint256 tokenId) public payable {
        Auction storage auction = auctions[tokenId];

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

        // emit BidPlaced(tokenId, msg.sender, msg.value);
        emit HighestBidIncresment(tokenId, msg.sender, msg.value);
    }

    /**
     * @notice End an auction and transfer the NFT to the highest bidder.
     * @param tokenId The ID of the NFT being auctioned.
     */

    function endAuction(uint256 tokenId) public {
        Auction storage auction = auctions[tokenId];

        require(auction.isActive, "Auction is not active");
        require(block.timestamp >= auction.endTime, "Auction is still ongoing");

        auction.isActive = false;

        if (auction.highestBidder != address(0)) {
            // Transfer the NFT to the highest bidder
            _transfer(address(this), auction.highestBidder, tokenId);

            // Transfer the hightest bid amount to the seller
            auction.seller.transfer(auction.highestBid);

            emit AuctionEnded(
                tokenId,
                auction.highestBidder,
                auction.highestBid
            );
        } else {
            // No bids received; returns the NFT to the seller
            _transfer(address(this), auction.seller, tokenId);
        }
    }

    function withdrawRefunds() public {
        uint256 refund = pendingRefunds[msg.sender];
        require(refund > 0, "Refund withdraw failed");

        pendingRefunds[msg.sender] = 0;

        (bool success, ) = msg.sender.call{value: refund}("");
        require(success, "Refund withdraw failed");
    }

    /**
     * @notice Fetch details about an auction
     * @param tokenId The ID of the NFT being auctioned
     * @return Auction details
     **/

    function getAuction(uint256 tokenId) public view returns (Auction memory) {
        return auctions[tokenId];
    }
}
