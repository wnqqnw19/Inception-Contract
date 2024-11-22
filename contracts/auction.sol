// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract InceptionAuction is ERC721URIStorage, Ownable {
    uint256 public tokenCounter;

    constructor() ERC721("InceptionAuction", "MTK") Ownable(msg.sender) {
        tokenCounter = 0;
    }

    struct Auction {
        address payable seller;
        address payable highestBidder;
        uint256 minBid;
        uint256 highestBid;
        uint256 endTime;
        bool isActive;
    }

    mapping(uint256 => Auction) public auctions;

    event AuctionCreated(uint256 tokenId, uint256 minBid, uint256 endTime);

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

    function createAuction(
        uint256 tokenId,
        uint256 minBid,
        uint256 duration
    ) public {
        require(
            ownerOf(tokenId) == msg.sender,
            "Only Onwer can auction this NFT"
        );

        require(acutions[tokenId].isActive == false, "Auction already exists");

        auctions[tokenId] = Auction({
            seller: payable(msg.sender);
            highestBidder: payable(address(0));
            minBid: minBid;
            highestBid: 0;
            endTime: block.timestamp + duration;
            isActive: true;
        });

        transferForm(msg.sender, address(this), tokenId);

        emit AuctionCreated(tokenId, minBid, auctions[tokenId].endTime);
    }
}
