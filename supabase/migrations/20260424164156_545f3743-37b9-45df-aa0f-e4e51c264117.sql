-- 1) Create absence_reasons table
CREATE TABLE public.absence_reasons (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL UNIQUE,
  description text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.absence_reasons ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view absence reasons"
ON public.absence_reasons FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admins manage absence reasons"
ON public.absence_reasons FOR ALL TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER trg_absence_reasons_updated_at
BEFORE UPDATE ON public.absence_reasons
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- 2) Add absence_reason_id to time_entries and timesheet_templates
ALTER TABLE public.time_entries
  ADD COLUMN absence_reason_id uuid REFERENCES public.absence_reasons(id) ON DELETE RESTRICT,
  ADD COLUMN is_absence boolean NOT NULL DEFAULT false;

ALTER TABLE public.timesheet_templates
  ADD COLUMN absence_reason_id uuid REFERENCES public.absence_reasons(id) ON DELETE CASCADE,
  ADD COLUMN is_absence boolean NOT NULL DEFAULT false;

-- 3) Migrate existing absence activities into absence_reasons
INSERT INTO public.absence_reasons (name, description, active)
SELECT a.name, a.description, a.active
FROM public.activities a
WHERE a.is_absence = true
ON CONFLICT (name) DO NOTHING;

-- 4) Migrate time_entries that referenced absence projects/activities
UPDATE public.time_entries te
SET is_absence = true,
    absence_reason_id = ar.id,
    project_id = NULL,
    activity_id = NULL
FROM public.activities a
LEFT JOIN public.absence_reasons ar ON ar.name = a.name
WHERE te.activity_id = a.id AND a.is_absence = true;

-- Also handle entries that had an absence project but a non-absence activity (rare)
-- and entries on absence projects with no matched activity: mark absence with NULL reason
UPDATE public.time_entries te
SET is_absence = true,
    project_id = NULL
FROM public.projects p
WHERE te.project_id = p.id AND p.is_absence = true AND te.is_absence = false;

-- 5) Migrate timesheet_templates similarly
UPDATE public.timesheet_templates tt
SET is_absence = true,
    absence_reason_id = ar.id,
    project_id = NULL,
    activity_id = NULL
FROM public.activities a
LEFT JOIN public.absence_reasons ar ON ar.name = a.name
WHERE tt.activity_id = a.id AND a.is_absence = true;

-- timesheet_templates.project_id is NOT NULL — drop that constraint to allow absence-only templates
ALTER TABLE public.timesheet_templates ALTER COLUMN project_id DROP NOT NULL;

UPDATE public.timesheet_templates tt
SET is_absence = true,
    project_id = NULL
FROM public.projects p
WHERE tt.project_id = p.id AND p.is_absence = true AND tt.is_absence = false;

-- 6) time_entries.project_id is NOT NULL — drop that constraint to allow absence-only entries
ALTER TABLE public.time_entries ALTER COLUMN project_id DROP NOT NULL;

-- 7) Delete migrated absence activities and projects
DELETE FROM public.activities WHERE is_absence = true;
DELETE FROM public.projects WHERE is_absence = true;

-- 8) Drop the now-unused is_absence flags from projects and activities
ALTER TABLE public.projects DROP COLUMN is_absence;
ALTER TABLE public.activities DROP COLUMN is_absence;
