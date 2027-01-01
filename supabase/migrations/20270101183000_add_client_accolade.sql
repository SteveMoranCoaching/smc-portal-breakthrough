BEGIN;

ALTER TABLE public.clients
ADD COLUMN IF NOT EXISTS accolade text;

ALTER TABLE public.clients
ADD CONSTRAINT clients_accolade_length_check
CHECK (
  accolade IS NULL
  OR char_length(accolade) <= 100
);

COMMIT;