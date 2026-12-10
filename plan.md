# Civic Contact Network — Implementation Plan

An on-chain + off-chain "Civic Contact Network" card system for unhoused individuals.

## Architecture & Core Rules
- **Stack**: Solidity + Hardhat (Sepolia testnet), Next.js + TypeScript + `viem`, Supabase, `qrcode`
- **Privacy Rule**: **No names, physical/mailing addresses, or PINs on-chain.** Only `cardId`, `status`, `expiresAt`, and `approver` addresses are stored on-chain.
- **Process Rule**: Write tests first. Work one phase at a time, show the plan before coding, and stop for review after each phase.

---

## Phase 1: Smart Contract (`/contracts` & `/web`)
- **Repo structure**: Initialize `/contracts` (Hardhat + OpenZeppelin) and `/web` (Next.js placeholder/config ready for ABI & address export).
- **Contract (`AddressCard.sol`)**:
  - **Roles** (`@openzeppelin/contracts/access/AccessControl.sol`):
    - `DEFAULT_ADMIN_ROLE` (Owner): manages Shelter and Partner role grants/revocations.
    - `SHELTER_ROLE` (Shelter): approves card requests (`Pending`) and can renew cards.
    - `PARTNER_ROLE` (Partner): approves `Pending` cards (`Active`, 90-day expiry) and can renew cards.
  - **Data**:
    - `cardId` (`uint256`, 1-indexed auto-incremented on `requestCard`)
    - `status`: `enum Status { None, Pending, Active, Expired }`
    - `expiresAt` (`uint256` Unix timestamp)
    - `approvers` (`address[]` of approving shelter/partner accounts)
  - **Functions**:
    - `requestCard() returns (uint256 cardId)` — creates a new card request (`requested = true`, `status = None`).
    - `shelterApprove(uint256 cardId)` — requires `SHELTER_ROLE` and requested card in `None`; sets `Pending` and records approver.
    - `partnerApprove(uint256 cardId)` — requires `PARTNER_ROLE` and `Pending` status; sets `Active`, `expiresAt = block.timestamp + 90 days`, and records approver.
    - `renew(uint256 cardId)` — requires `SHELTER_ROLE` or `PARTNER_ROLE` on an activated card; adds 90 days (from current `expiresAt` if still active, or from `block.timestamp` if already expired).
    - `getStatus(uint256 cardId) view returns (Status)` — returns `Expired` if stored status is `Active` and `block.timestamp >= expiresAt`.
- **Tests First (`test/AddressCard.test.ts`)**:
  - Happy path: request -> shelter approve -> partner approve -> active -> expiry -> renew.
  - Wrong role fails: non-shelter cannot `shelterApprove`, non-partner cannot `partnerApprove`, unauthorized account cannot `renew`.
  - Ordering guard: partner cannot approve before shelter (`None` -> revert), shelter cannot re-approve, cannot renew unactivated card.
  - Expiry: `getStatus` transitions to `Expired` after 90 days.
  - Renewal: works by either Shelter or Partner, both before expiry (+90d to `expiresAt`) and after expiry (`block.timestamp + 90d`).
- **Deploy**:
  - Hardhat Sepolia deployment script (`scripts/deploy.ts`) that saves contract address and ABI into `/web/src/lib/contract.ts` (or `/web/src/contracts/`).
- **Verification**: Run Hardhat tests, fix any failures, and stop for manual contract review + Sepolia deployment verification before Phase 2.

---

## Phase 2: Database and PIN
- **Supabase schema**:
  - `cards` (`id`, `name`, `proxy_address`, `pin_hash`, `failed_attempts`, `locked`, `created_at`)
  - `mail` (`id`, `card_id`, `date`, `description`, `ready_for_pickup`, `picked_up`, `created_at`)
  - Staff logins / profiles (`staff_users` with role: `shelter`, `partner`, `mail`)
- **Security**:
  - Hash PINs with `bcrypt`; never store or log plaintext PINs.
  - Lock card after 5 wrong PIN tries.
  - Row-Level Security (RLS) policies scoped by staff role.
- **Verification**: Database/PIN unit & integration tests written first and passing.

---

## Phase 3: Web Pages (`/web`)
- Next.js + TypeScript + `viem` + `qrcode`
- **Shelter page**: login, create a card for a person, display generated PIN once, approve requests (`shelterApprove`).
- **Partner page**: login, view `Pending` cards, approve (`partnerApprove`), display printable QR card with expiry date.
- **QR card**: QR encodes only `/verify/<cardId>` (no private data), printable layout with expiry date.
- **Verifier page** (`/verify/[cardId]`): scan/open QR, enter PIN, read status on-chain via `viem`; show contact/proxy info only if `Active` on-chain and PIN is valid (incrementing failed attempts / locking at 5).
- **Mail page**: look up a card, log a letter, mark ready for pickup, mark picked up; blocked if on-chain status is not `Active`.

---

## Phase 4: Renewal and Polish
- **14-day expiry warning** on Shelter, Partner, and Verifier views.
- **Renew button** for Shelter or Partner calling `renew(cardId)`.
- **Mobile-first UX**: large buttons, plain language, phone-friendly layout.
- **Demo readiness**: seed/fake demo data, short demo script, and `README.md`.
