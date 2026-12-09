// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";

/**
 * @title AddressCard
 * @notice Privacy-preserving on-chain status registry for Address Cards.
 *         Stores only card ID, status, expiry timestamp, and approver addresses.
 *         No names, physical addresses, or PINs are ever stored on-chain.
 */
contract AddressCard is AccessControl {
    bytes32 public constant SHELTER_ROLE = keccak256("SHELTER_ROLE");
    bytes32 public constant PARTNER_ROLE = keccak256("PARTNER_ROLE");

    uint256 public constant VALIDITY_PERIOD = 90 days;

    enum Status {
        None,
        Pending,
        Active,
        Expired
    }

    struct Card {
        uint256 cardId;
        Status status;
        uint256 expiresAt;
        address[] approvers;
        bool requested;
    }

    uint256 public nextCardId = 1;
    mapping(uint256 => Card) private _cards;

    event CardRequested(uint256 indexed cardId, address indexed requester);
    event ShelterApproved(uint256 indexed cardId, address indexed approver);
    event PartnerApproved(uint256 indexed cardId, address indexed approver, uint256 expiresAt);
    event CardRenewed(uint256 indexed cardId, address indexed approver, uint256 newExpiresAt);

    error CardNotRequested(uint256 cardId);
    error InvalidCardStatus(uint256 cardId, Status current, Status expected);
    error UnauthorizedApprover(address caller);

    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
    }

    /**
     * @notice Request a new Address Card. Assigns the next sequential cardId.
     */
    function requestCard() external returns (uint256 cardId) {
        cardId = nextCardId++;
        Card storage card = _cards[cardId];
        card.cardId = cardId;
        card.status = Status.None;
        card.requested = true;

        emit CardRequested(cardId, msg.sender);
    }

    /**
     * @notice Shelter approves a requested card, setting its status to Pending.
     */
    function shelterApprove(uint256 cardId) external onlyRole(SHELTER_ROLE) {
        Card storage card = _cards[cardId];
        if (!card.requested) {
            revert CardNotRequested(cardId);
        }
        if (card.status != Status.None) {
            revert InvalidCardStatus(cardId, card.status, Status.None);
        }

        card.status = Status.Pending;
        card.approvers.push(msg.sender);

        emit ShelterApproved(cardId, msg.sender);
    }

    /**
     * @notice Community Partner approves a Pending card, setting it Active for 90 days.
     */
    function partnerApprove(uint256 cardId) external onlyRole(PARTNER_ROLE) {
        Card storage card = _cards[cardId];
        if (!card.requested) {
            revert CardNotRequested(cardId);
        }
        if (card.status != Status.Pending) {
            revert InvalidCardStatus(cardId, card.status, Status.Pending);
        }

        uint256 expiry = block.timestamp + VALIDITY_PERIOD;
        card.status = Status.Active;
        card.expiresAt = expiry;
        card.approvers.push(msg.sender);

        emit PartnerApproved(cardId, msg.sender, expiry);
    }

    /**
     * @notice Renew an activated card (Active or Expired) by adding 90 days.
     *         Requires one approver (either SHELTER_ROLE or PARTNER_ROLE).
     */
    function renew(uint256 cardId) external {
        if (!hasRole(SHELTER_ROLE, msg.sender) && !hasRole(PARTNER_ROLE, msg.sender)) {
            revert UnauthorizedApprover(msg.sender);
        }

        Card storage card = _cards[cardId];
        if (!card.requested) {
            revert CardNotRequested(cardId);
        }
        if (card.status != Status.Active) {
            revert InvalidCardStatus(cardId, card.status, Status.Active);
        }

        uint256 newExpiry = block.timestamp >= card.expiresAt
            ? block.timestamp + VALIDITY_PERIOD
            : card.expiresAt + VALIDITY_PERIOD;

        card.expiresAt = newExpiry;
        card.approvers.push(msg.sender);

        emit CardRenewed(cardId, msg.sender, newExpiry);
    }

    /**
     * @notice Returns the live status of a card, returning Expired once expiresAt has passed.
     */
    function getStatus(uint256 cardId) public view returns (Status) {
        Card storage card = _cards[cardId];
        if (card.status == Status.Active && block.timestamp >= card.expiresAt) {
            return Status.Expired;
        }
        return card.status;
    }

    /**
     * @notice Returns full non-PII on-chain card metadata with live status.
     */
    function getCard(uint256 cardId)
        external
        view
        returns (
            uint256 id,
            Status status,
            uint256 expiresAt,
            address[] memory approvers,
            bool requested
        )
    {
        Card storage card = _cards[cardId];
        return (
            card.cardId,
            getStatus(cardId),
            card.expiresAt,
            card.approvers,
            card.requested
        );
    }

    /**
     * @notice Returns the list of approver addresses for a card.
     */
    function getApprovers(uint256 cardId) external view returns (address[] memory) {
        return _cards[cardId].approvers;
    }
}
