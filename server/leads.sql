CREATE TABLE IF NOT EXISTS public.audit_lead_inbox (
  event_id text PRIMARY KEY,
  received_at timestamptz NOT NULL DEFAULT now(),
  payload jsonb NOT NULL
);
REVOKE ALL ON public.audit_lead_inbox FROM PUBLIC;
