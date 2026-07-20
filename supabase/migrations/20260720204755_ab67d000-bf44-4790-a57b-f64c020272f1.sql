
-- Add time_type_id to distinguish rows sharing the same time_type code (e.g. two "normal" variants)
ALTER TABLE public.time_entries ADD COLUMN IF NOT EXISTS time_type_id uuid REFERENCES public.time_types(id);
ALTER TABLE public.timesheet_templates ADD COLUMN IF NOT EXISTS time_type_id uuid REFERENCES public.time_types(id);

-- Backfill: match on code, prefer billable=true when multiple share the same code
UPDATE public.time_entries e
SET time_type_id = tt.id
FROM (
  SELECT DISTINCT ON (code) id, code
  FROM public.time_types
  WHERE active = true
  ORDER BY code, billable DESC, sort_order
) tt
WHERE e.time_type_id IS NULL AND tt.code = e.time_type;

UPDATE public.timesheet_templates t
SET time_type_id = tt.id
FROM (
  SELECT DISTINCT ON (code) id, code
  FROM public.time_types
  WHERE active = true
  ORDER BY code, billable DESC, sort_order
) tt
WHERE t.time_type_id IS NULL AND tt.code = t.time_type;
