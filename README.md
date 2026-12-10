# Civic Contact Network

People without a permanent address face a catch-22: getting a job, housing, or an ID usually requires an address, and getting an address usually requires those documents first. Civic Contact Network gives unhoused people a verified 90-day contact card backed by two local groups (a shelter and a community partner like a library) so they can confirm their status and pick up mail without putting personal information on a public blockchain.

## What It Does

- **Shelter (`/shelter`)**: Staff signs in, creates a card with the person's name, pickup address, and a one-time 6-digit PIN (hashed with bcrypt), then submits the first approval (`Pending`). Can also unlock a card after 5 wrong PIN tries or renew a card.
- **Community Partner (`/partner`)**: A second organization (like a library) signs in, approves `Pending` cards to `Active` for 90 days, prints a QR card (the QR holds only `/verify/<cardId>` and the expiry date), or renews a card.
- **Verifier (`/verify`)**: Scans the QR code or enters the card number, checks live status on Sepolia, and asks for the person's PIN. Name and pickup address only appear if the card is `Active` and the PIN matches.
- **Mail Pickup (`/mail`)**: Mail staff looks up a card, logs incoming letters, marks them ready for pickup, and marks them picked up. Actions are blocked if the card is not `Active`.
- **On-chain vs. off-chain**: The Sepolia contract (`AddressCard.sol`) stores only the card ID, status (`None`, `Pending`, `Active`, `Expired`), 90-day expiry timestamp, and approver wallet addresses. Names, pickup addresses, mail logs, and bcrypt PIN hashes stay in Supabase behind Row-Level Security.

## Clone and Run

### 1. Clone and install

```bash
git clone <your-repo-url>
cd kubi

cd contracts && npm install
cd ../web && npm install
```

### 2. Set up Supabase

1. Create a Supabase project and run [`web/supabase/migrations/001_init.sql`](web/supabase/migrations/001_init.sql) in the SQL Editor.
2. Create at least one user in **Authentication -> Users**, then add them to `public.staff_users`:
   ```sql
   INSERT INTO public.staff_users (id, email, role, organization_name)
   VALUES ('<user-uuid>', '<email>', 'admin', 'Demo Org');
   ```
   *(Roles: `shelter`, `partner`, `mail`, or `admin`.)*
3. *(Optional)* Run [`web/supabase/seed.sql`](web/supabase/seed.sql) for sample cards and mail records.

### 3. Configure environment variables

Copy `web/.env.example` to `web/.env.local` and fill in your Supabase URL, publishable/anon key, and secret/service-role key:

```env
NEXT_PUBLIC_SUPABASE_URL=https://<your-project>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-or-publishable-key>
SUPABASE_SERVICE_ROLE_KEY=<your-service-role-or-secret-key>
NEXT_PUBLIC_CHAIN_ID=11155111
NEXT_PUBLIC_SEPOLIA_RPC_URL=https://ethereum-sepolia-rpc.publicnode.com
NEXT_PUBLIC_ADDRESS_CARD_ADDRESS=0x9628eC946688fe688DA11dac2b094449403a0878
```

*(Optional)* To deploy your own contract copy to Sepolia instead of using `0x9628eC946688fe688DA11dac2b094449403a0878`:

```bash
cd contracts
cp .env.example .env
# Add DEPLOYER_PRIVATE_KEY, SHELTER_ADDRESS, and PARTNER_ADDRESS in contracts/.env
npm run deploy:sepolia
```

### 4. Run the web app and tests

```bash
# Run web app (development)
cd web
npm run dev

# Or run production build (fastest page navigation)
npm run build && npm run start

# Run tests
cd contracts && npm test
cd web && npm test
```
