# Address Card

A privacy-preserving on-chain + off-chain **Address Card** for people without a permanent home address.

- **On-chain (Sepolia)**: Stores only `cardId`, `status` (`None`, `Pending`, `Active`, `Expired`), `expiresAt` (90 days), and `approvers` wallet addresses. **No names, physical addresses, or PINs are ever placed on-chain.**
- **Off-chain (Supabase)**: Stores `cards` (`id`, `name`, `proxy_address`, `contact_info`, bcrypt `pin_hash`, 5-attempt lockout state), `mail`, and role-based `staff_users` protected by Row-Level Security (RLS).
- **QR Verification**: Each printable card's QR code encodes only `/verify/<cardId>`. A verifier reads live status from Sepolia via `viem` and must enter the cardholder's PIN to unlock contact info.

---

## Repository Structure
- [`contracts/`](contracts) — Solidity smart contract (`AddressCard.sol`), OpenZeppelin `AccessControl`, Hardhat tests, and Sepolia deployment scripts.
- [`web/`](web) — Next.js + TypeScript + `viem` + `qrcode` + Supabase web application, API routes, SQL schema/seed, and Vitest suite.
- [`plan.md`](plan.md) — Phased implementation plan.
- [`DEMO.md`](DEMO.md) — 3-minute walkthrough script.

---

## Deployed Sepolia Contract
- **Network**: Sepolia (`chainId: 11155111`)
- **Address**: `0x9628eC946688fe688DA11dac2b094449403a0878`
- **Exported ABI & Address**: [`web/src/contracts/addressCard.ts`](web/src/contracts/addressCard.ts)

---

## Setup Instructions

### 1. Smart Contract (`/contracts`)
```bash
cd contracts
npm install
npm test
```

To deploy a new copy to Sepolia:
1. Copy `contracts/.env.example` to `contracts/.env` and set `DEPLOYER_PRIVATE_KEY` (funded with Sepolia test ETH), plus optional `SHELTER_ADDRESS` and `PARTNER_ADDRESS`.
2. Run:
   ```bash
   npm run deploy:sepolia
   ```
   This deploys `AddressCard` and updates `web/src/contracts/addressCard.ts` and `AddressCard.json`.

### 2. Supabase Database (`/web/supabase`)
1. Open your Supabase project's **SQL Editor** and run [`web/supabase/migrations/001_init.sql`](web/supabase/migrations/001_init.sql).
2. *(Optional)* Run [`web/supabase/seed.sql`](web/supabase/seed.sql) for fake demo cards and mail logs.
3. In Supabase **Authentication → Users**, create staff accounts, then insert matching rows into `public.staff_users` with role `'shelter'`, `'partner'`, `'mail'`, or `'admin'`.

### 3. Web App (`/web`)
1. Copy `web/.env.example` to `web/.env.local` and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_ADDRESS_CARD_ADDRESS=0x9628eC946688fe688DA11dac2b094449403a0878`
2. Install, test, and run:
   ```bash
   cd web
   npm install
   npm test
   npm run dev
   ```
3. Open `http://localhost:3000` (or access from your phone on the same network).

---

## Running All Tests
- **Smart Contract (Hardhat — 13 tests)**:
  ```bash
  cd contracts && npm test
  ```
- **Web / PIN / RLS / QR / API / Renewal (Vitest — 22 tests)**:
  ```bash
  cd web && npm test
  ```
