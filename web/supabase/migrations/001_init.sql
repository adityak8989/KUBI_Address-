-- Phase 2: Civic Contact Network Database Schema, PIN Lockout, and Role-Based RLS
-- Run in Supabase SQL Editor or via `supabase db push`

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Staff logins / role profiles (linked to Supabase Auth users)
CREATE TABLE IF NOT EXISTS public.staff_users (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  role text NOT NULL CHECK (role IN ('shelter', 'partner', 'mail', 'admin')),
  organization_name text NOT NULL,
  wallet_address text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Off-chain card metadata & bcrypt PIN hash (id matches on-chain uint256 cardId)
CREATE TABLE IF NOT EXISTS public.cards (
  id bigint PRIMARY KEY,
  name text NOT NULL,
  proxy_address text NOT NULL,
  contact_info text NOT NULL DEFAULT '',
  pin_hash text NOT NULL,
  failed_pin_attempts integer NOT NULL DEFAULT 0 CHECK (failed_pin_attempts >= 0),
  locked boolean NOT NULL DEFAULT false,
  locked_at timestamptz,
  created_by uuid REFERENCES public.staff_users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Mail logs for Active cards
CREATE TABLE IF NOT EXISTS public.mail (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id bigint NOT NULL REFERENCES public.cards(id) ON DELETE CASCADE,
  date date NOT NULL DEFAULT current_date,
  description text NOT NULL,
  ready_for_pickup boolean NOT NULL DEFAULT false,
  picked_up boolean NOT NULL DEFAULT false,
  picked_up_at timestamptz,
  logged_by uuid REFERENCES public.staff_users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mail_card_id ON public.mail(card_id);
CREATE INDEX IF NOT EXISTS idx_mail_status ON public.mail(card_id, ready_for_pickup, picked_up);

-- Helper: look up the current authenticated user's staff role without recursion
CREATE OR REPLACE FUNCTION public.current_staff_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.staff_users WHERE id = auth.uid() LIMIT 1;
$$;

-- Enable Row-Level Security on all tables
ALTER TABLE public.staff_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mail ENABLE ROW LEVEL SECURITY;

-- Protect pin_hash at the column level so no client role (anon or authenticated)
-- can ever SELECT pin_hash; only server-side service_role can read pin_hash.
REVOKE ALL ON public.cards FROM anon, authenticated;
REVOKE SELECT ON public.cards FROM anon, authenticated;
GRANT SELECT (
  id,
  name,
  proxy_address,
  contact_info,
  failed_pin_attempts,
  locked,
  locked_at,
  created_by,
  created_at
) ON public.cards TO authenticated;
GRANT INSERT (
  id,
  name,
  proxy_address,
  contact_info,
  pin_hash,
  created_by
) ON public.cards TO authenticated;
GRANT UPDATE (
  name,
  proxy_address,
  contact_info,
  pin_hash,
  failed_pin_attempts,
  locked,
  locked_at
) ON public.cards TO authenticated;

REVOKE ALL ON public.mail FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.mail TO authenticated;

REVOKE ALL ON public.staff_users FROM anon;
GRANT SELECT ON public.staff_users TO authenticated;

-- Grant server-side service_role full privileges on all tables (required by modern Supabase)
GRANT ALL ON TABLE public.staff_users TO service_role;
GRANT ALL ON TABLE public.cards TO service_role;
GRANT ALL ON TABLE public.mail TO service_role;

-- RLS Policies: staff_users
DROP POLICY IF EXISTS staff_read_own ON public.staff_users;
CREATE POLICY staff_read_own
  ON public.staff_users
  FOR SELECT
  TO authenticated
  USING (id = auth.uid() OR public.current_staff_role() = 'admin');

DROP POLICY IF EXISTS admin_manage_staff ON public.staff_users;
CREATE POLICY admin_manage_staff
  ON public.staff_users
  FOR ALL
  TO authenticated
  USING (public.current_staff_role() = 'admin')
  WITH CHECK (public.current_staff_role() = 'admin');

-- RLS Policies: cards
-- Shelter, Partner, Mail, and Admin staff can view non-PIN card info they need.
-- Public verifiers (anon) have no direct table access and must go through server PIN verification.
DROP POLICY IF EXISTS staff_read_cards ON public.cards;
CREATE POLICY staff_read_cards
  ON public.cards
  FOR SELECT
  TO authenticated
  USING (public.current_staff_role() IN ('shelter', 'partner', 'mail', 'admin'));

DROP POLICY IF EXISTS shelter_insert_cards ON public.cards;
CREATE POLICY shelter_insert_cards
  ON public.cards
  FOR INSERT
  TO authenticated
  WITH CHECK (public.current_staff_role() IN ('shelter', 'admin'));

DROP POLICY IF EXISTS shelter_update_cards ON public.cards;
CREATE POLICY shelter_update_cards
  ON public.cards
  FOR UPDATE
  TO authenticated
  USING (public.current_staff_role() IN ('shelter', 'admin'))
  WITH CHECK (public.current_staff_role() IN ('shelter', 'admin'));

-- RLS Policies: mail
-- Only mail staff (and admin) can read, log, or update mail pickup records.
DROP POLICY IF EXISTS mail_staff_select ON public.mail;
CREATE POLICY mail_staff_select
  ON public.mail
  FOR SELECT
  TO authenticated
  USING (public.current_staff_role() IN ('mail', 'admin'));

DROP POLICY IF EXISTS mail_staff_insert ON public.mail;
CREATE POLICY mail_staff_insert
  ON public.mail
  FOR INSERT
  TO authenticated
  WITH CHECK (public.current_staff_role() IN ('mail', 'admin'));

DROP POLICY IF EXISTS mail_staff_update ON public.mail;
CREATE POLICY mail_staff_update
  ON public.mail
  FOR UPDATE
  TO authenticated
  USING (public.current_staff_role() IN ('mail', 'admin'))
  WITH CHECK (public.current_staff_role() IN ('mail', 'admin'));
