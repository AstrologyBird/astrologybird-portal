-- Stripe checkout: Founding Member numbers (1-333) and the moment the buyer
-- asked for immediate access and waived the 14-day withdrawal right.
alter table public.memberships
  add column founding_number int unique check (founding_number between 1 and 333),
  add column withdrawal_waiver_at timestamptz;
