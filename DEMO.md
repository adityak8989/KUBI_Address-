# Civic Contact Network — 3-Minute Demo Script

**Live Sepolia Contract:** `0x9628eC946688fe688DA11dac2b094449403a0878`

## Before the Demo
1. Start the web app: `cd web && npm run dev` -> open `http://localhost:3000`.
2. Ensure MetaMask is on **Sepolia** with test ETH in both your Shelter wallet (`SHELTER_ROLE`) and Partner wallet (`PARTNER_ROLE`).
3. Ensure you have a staff login in Supabase (`admin` role lets one login demo all portals, or use separate `shelter`, `partner`, and `mail` logins).

---

## Step 1 — Shelter Creates & Approves Card (1 min)
1. Open **Shelter** (`/shelter`), sign in, and click **Connect MetaMask (Sepolia)** with your Shelter wallet.
2. Fill in **Make a New Card**:
   - Name: `Jordan Lee`
   - Mail Pickup Address: `Central Public Library — Mail Locker 12`
   - Contact Note: `Shelter Desk 555-0142`
   - Leave PIN blank (or enter `482910`).
3. Click **Make Card & Get PIN** and confirm `requestCard()` in MetaMask.
4. Point out the **One-Time PIN** banner — explain that only the bcrypt hash is saved in Supabase, and zero personal data is written to Sepolia. Click **Done — Hide PIN**.
5. Click **Approve Card (Pending)** and confirm `shelterApprove(cardId)` in MetaMask.

## Step 2 — Community Partner Activates & Prints QR (45 sec)
1. Open **Partner** (`/partner`), switch MetaMask to your Partner wallet, and click **Reconnect Wallet**.
2. Under **Waiting for Partner Approval**, click **Approve Card (Active 90 Days)** and confirm `partnerApprove(cardId)` in MetaMask.
3. Click **Show QR Card** to display the printable card:
   - Point out that the QR code contains **only** `/verify/<cardId>` and the 90-day expiry date.

## Step 3 — Verifier Scans & Enters PIN (45 sec)
1. Scan the QR code with a phone (or open `/verify/<cardId>`).
2. Point out that before entering the PIN, the page reads **Active** and the expiry date directly from Sepolia — **without revealing any personal info**.
3. Enter the PIN (`482910`) → click **Check PIN & Show Info** → Name and Mail Pickup Address appear.
4. *(Optional security demo)* Try 5 wrong PINs on a test card to show automatic lockout, then unlock it on `/shelter`.

## Step 4 — Mail Site & 14-Day Renewal (30 sec)
1. Open **Mail Pickup** (`/mail`), enter the Card ID, and click **Find Card**.
2. Log a letter (`"State ID envelope"`), click **Ready for Pickup**, then **Picked Up** (note that non-Active cards are blocked).
3. Return to **Shelter** or **Partner** and show the **Renew (+90 Days)** button (and the automatic 14-day amber warning when <= 14 days remain).
