-- Lägg till 'approver' som ny roll i app_role enum
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'approver';