-- Fake Demo Data for Civic Contact Network (runs after 001_init.sql)
-- Uses pgcrypto crypt(..., gen_salt('bf', 10)) so PINs are stored ONLY as bcrypt hashes.
-- Demo PINs (for local testing only):
--   Card #1 (Jordan Lee):    482910
--   Card #2 (Elena Morales): 319402
--   Card #3 (Devon Brooks):  775219

INSERT INTO public.cards (id, name, proxy_address, contact_info, pin_hash)
VALUES
  (
    1,
    'Jordan Lee',
    'Central Public Library — Mail Locker 12',
    'Shelter Desk 555-0142 (ask for Caseworker Sam)',
    crypt('482910', gen_salt('bf', 10))
  ),
  (
    2,
    'Elena Morales',
    'Hope Community Shelter — Front Desk Box 4',
    'Front Desk 555-0177',
    crypt('319402', gen_salt('bf', 10))
  ),
  (
    3,
    'Devon Brooks',
    'Eastside Neighborhood Center — Mail Cubby 9',
    'Outreach Team 555-0188',
    crypt('775219', gen_salt('bf', 10))
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.mail (card_id, date, description, ready_for_pickup, picked_up, picked_up_at)
VALUES
  (1, '2026-12-07', 'State ID replacement envelope', true, false, NULL),
  (1, '2026-12-03', 'Community clinic appointment letter', true, true, now() - interval '3 days'),
  (2, '2026-12-08', 'Housing voucher notice', false, false, NULL);
