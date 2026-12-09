import { expect } from "chai";
import { ethers } from "hardhat";
import { time } from "@nomicfoundation/hardhat-network-helpers";
import { AddressCard } from "../typechain-types";
import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";

describe("AddressCard", function () {
  const NINETY_DAYS = 90 * 24 * 60 * 60;

  // Enum Status { None = 0, Pending = 1, Active = 2, Expired = 3 }
  const Status = {
    None: 0n,
    Pending: 1n,
    Active: 2n,
    Expired: 3n,
  };

  let addressCard: AddressCard;
  let owner: HardhatEthersSigner;
  let shelter: HardhatEthersSigner;
  let partner: HardhatEthersSigner;
  let applicant: HardhatEthersSigner;
  let outsider: HardhatEthersSigner;

  let SHELTER_ROLE: string;
  let PARTNER_ROLE: string;
  let DEFAULT_ADMIN_ROLE: string;

  beforeEach(async function () {
    [owner, shelter, partner, applicant, outsider] = await ethers.getSigners();

    const AddressCardFactory = await ethers.getContractFactory("AddressCard");
    addressCard = await AddressCardFactory.deploy();
    await addressCard.waitForDeployment();

    DEFAULT_ADMIN_ROLE = await addressCard.DEFAULT_ADMIN_ROLE();
    SHELTER_ROLE = await addressCard.SHELTER_ROLE();
    PARTNER_ROLE = await addressCard.PARTNER_ROLE();

    await addressCard.connect(owner).grantRole(SHELTER_ROLE, shelter.address);
    await addressCard.connect(owner).grantRole(PARTNER_ROLE, partner.address);
  });

  describe("Roles & AccessControl", function () {
    it("assigns DEFAULT_ADMIN_ROLE (Owner) to deployer and grants Shelter/Partner roles", async function () {
      expect(await addressCard.hasRole(DEFAULT_ADMIN_ROLE, owner.address)).to.be.true;
      expect(await addressCard.hasRole(SHELTER_ROLE, shelter.address)).to.be.true;
      expect(await addressCard.hasRole(PARTNER_ROLE, partner.address)).to.be.true;
    });

    it("prevents non-owner from granting Shelter or Partner roles", async function () {
      await expect(
        addressCard.connect(outsider).grantRole(SHELTER_ROLE, outsider.address)
      ).to.be.revertedWithCustomError(addressCard, "AccessControlUnauthorizedAccount");

      await expect(
        addressCard.connect(shelter).grantRole(PARTNER_ROLE, outsider.address)
      ).to.be.revertedWithCustomError(addressCard, "AccessControlUnauthorizedAccount");
    });
  });

  describe("Happy path", function () {
    it("allows request -> shelterApprove (Pending) -> partnerApprove (Active + 90d) -> getStatus", async function () {
      // Non-existent card starts at None
      expect(await addressCard.getStatus(1)).to.equal(Status.None);

      // 1. Person requests a card
      const txReq = await addressCard.connect(applicant).requestCard();
      await expect(txReq)
        .to.emit(addressCard, "CardRequested")
        .withArgs(1n, applicant.address);

      expect(await addressCard.getStatus(1)).to.equal(Status.None);
      expect(await addressCard.nextCardId()).to.equal(2n);

      // 2. Shelter approves -> Pending
      await expect(addressCard.connect(shelter).shelterApprove(1))
        .to.emit(addressCard, "ShelterApproved")
        .withArgs(1n, shelter.address);

      expect(await addressCard.getStatus(1)).to.equal(Status.Pending);

      // 3. Partner approves -> Active with 90-day expiry
      const txPartner = await addressCard.connect(partner).partnerApprove(1);
      const receipt = await txPartner.wait();
      const block = await ethers.provider.getBlock(receipt!.blockNumber);
      const expectedExpiry = BigInt(block!.timestamp) + BigInt(NINETY_DAYS);

      await expect(txPartner)
        .to.emit(addressCard, "PartnerApproved")
        .withArgs(1n, partner.address, expectedExpiry);

      expect(await addressCard.getStatus(1)).to.equal(Status.Active);

      const card = await addressCard.getCard(1);
      expect(card.id).to.equal(1n);
      expect(card.status).to.equal(Status.Active);
      expect(card.expiresAt).to.equal(expectedExpiry);
      expect(card.approvers).to.deep.equal([shelter.address, partner.address]);
      expect(card.requested).to.be.true;
    });
  });

  describe("Wrong role fails", function () {
    it("reverts shelterApprove when caller lacks SHELTER_ROLE", async function () {
      await addressCard.connect(applicant).requestCard();

      await expect(
        addressCard.connect(partner).shelterApprove(1)
      ).to.be.revertedWithCustomError(addressCard, "AccessControlUnauthorizedAccount");

      await expect(
        addressCard.connect(outsider).shelterApprove(1)
      ).to.be.revertedWithCustomError(addressCard, "AccessControlUnauthorizedAccount");
    });

    it("reverts partnerApprove when caller lacks PARTNER_ROLE", async function () {
      await addressCard.connect(applicant).requestCard();
      await addressCard.connect(shelter).shelterApprove(1);

      await expect(
        addressCard.connect(shelter).partnerApprove(1)
      ).to.be.revertedWithCustomError(addressCard, "AccessControlUnauthorizedAccount");

      await expect(
        addressCard.connect(outsider).partnerApprove(1)
      ).to.be.revertedWithCustomError(addressCard, "AccessControlUnauthorizedAccount");
    });

    it("reverts renew when caller is neither Shelter nor Partner", async function () {
      await addressCard.connect(applicant).requestCard();
      await addressCard.connect(shelter).shelterApprove(1);
      await addressCard.connect(partner).partnerApprove(1);

      await expect(
        addressCard.connect(outsider).renew(1)
      ).to.be.revertedWithCustomError(addressCard, "UnauthorizedApprover");

      await expect(
        addressCard.connect(applicant).renew(1)
      ).to.be.revertedWithCustomError(addressCard, "UnauthorizedApprover");
    });
  });

  describe("Approval order & invalid state transitions", function () {
    it("prevents partner from approving before the shelter", async function () {
      // Unrequested card
      await expect(
        addressCard.connect(partner).partnerApprove(1)
      ).to.be.revertedWithCustomError(addressCard, "CardNotRequested");

      // Requested, but not yet shelter-approved (still None)
      await addressCard.connect(applicant).requestCard();
      await expect(
        addressCard.connect(partner).partnerApprove(1)
      ).to.be.revertedWithCustomError(addressCard, "InvalidCardStatus");
    });

    it("prevents shelter from approving an unrequested or already approved card", async function () {
      await expect(
        addressCard.connect(shelter).shelterApprove(99)
      ).to.be.revertedWithCustomError(addressCard, "CardNotRequested");

      await addressCard.connect(applicant).requestCard();
      await addressCard.connect(shelter).shelterApprove(1);

      await expect(
        addressCard.connect(shelter).shelterApprove(1)
      ).to.be.revertedWithCustomError(addressCard, "InvalidCardStatus");
    });

    it("prevents partner from approving an already Active card", async function () {
      await addressCard.connect(applicant).requestCard();
      await addressCard.connect(shelter).shelterApprove(1);
      await addressCard.connect(partner).partnerApprove(1);

      await expect(
        addressCard.connect(partner).partnerApprove(1)
      ).to.be.revertedWithCustomError(addressCard, "InvalidCardStatus");
    });

    it("prevents renewing a card that has never been activated", async function () {
      await addressCard.connect(applicant).requestCard();

      await expect(
        addressCard.connect(shelter).renew(1)
      ).to.be.revertedWithCustomError(addressCard, "InvalidCardStatus");

      await addressCard.connect(shelter).shelterApprove(1);
      await expect(
        addressCard.connect(partner).renew(1)
      ).to.be.revertedWithCustomError(addressCard, "InvalidCardStatus");
    });
  });

  describe("Expiry", function () {
    it("remains Active before 90 days and returns Expired when 90 days have elapsed", async function () {
      await addressCard.connect(applicant).requestCard();
      await addressCard.connect(shelter).shelterApprove(1);
      await addressCard.connect(partner).partnerApprove(1);

      // 89 days later -> still Active
      await time.increase(NINETY_DAYS - 60);
      expect(await addressCard.getStatus(1)).to.equal(Status.Active);

      // 1 minute later (90 days elapsed) -> Expired
      await time.increase(60);
      expect(await addressCard.getStatus(1)).to.equal(Status.Expired);

      const card = await addressCard.getCard(1);
      expect(card.status).to.equal(Status.Expired);
    });
  });

  describe("Renewal", function () {
    it("allows shelter to renew an active card and adds 90 days to current expiresAt", async function () {
      await addressCard.connect(applicant).requestCard();
      await addressCard.connect(shelter).shelterApprove(1);
      await addressCard.connect(partner).partnerApprove(1);

      const initialCard = await addressCard.getCard(1);

      // Advance 80 days (10 days left, still Active)
      await time.increase(80 * 24 * 60 * 60);
      expect(await addressCard.getStatus(1)).to.equal(Status.Active);

      const expectedNewExpiry = initialCard.expiresAt + BigInt(NINETY_DAYS);

      await expect(addressCard.connect(shelter).renew(1))
        .to.emit(addressCard, "CardRenewed")
        .withArgs(1n, shelter.address, expectedNewExpiry);

      const renewedCard = await addressCard.getCard(1);
      expect(renewedCard.status).to.equal(Status.Active);
      expect(renewedCard.expiresAt).to.equal(expectedNewExpiry);
      expect(renewedCard.approvers).to.deep.equal([
        shelter.address,
        partner.address,
        shelter.address,
      ]);
    });

    it("allows partner to renew an expired card and restores Active status for 90 days from now", async function () {
      await addressCard.connect(applicant).requestCard();
      await addressCard.connect(shelter).shelterApprove(1);
      await addressCard.connect(partner).partnerApprove(1);

      // Advance 120 days -> Expired for 30 days
      await time.increase(120 * 24 * 60 * 60);
      expect(await addressCard.getStatus(1)).to.equal(Status.Expired);

      const txRenew = await addressCard.connect(partner).renew(1);
      const receipt = await txRenew.wait();
      const block = await ethers.provider.getBlock(receipt!.blockNumber);
      const expectedExpiry = BigInt(block!.timestamp) + BigInt(NINETY_DAYS);

      await expect(txRenew)
        .to.emit(addressCard, "CardRenewed")
        .withArgs(1n, partner.address, expectedExpiry);

      expect(await addressCard.getStatus(1)).to.equal(Status.Active);
      const renewedCard = await addressCard.getCard(1);
      expect(renewedCard.expiresAt).to.equal(expectedExpiry);
    });
  });
});
