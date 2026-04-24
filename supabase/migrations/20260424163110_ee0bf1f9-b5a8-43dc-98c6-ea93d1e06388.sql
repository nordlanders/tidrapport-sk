-- Create enum for time type
DO $$ BEGIN
  CREATE TYPE public.time_type AS ENUM ('normal', 'overtime_simple', 'overtime_qualified');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- Add column to time_entries
ALTER TABLE public.time_entries
  ADD COLUMN IF NOT EXISTS time_type public.time_type NOT NULL DEFAULT 'normal';

-- Add column to timesheet_templates so templates remember the chosen time type
ALTER TABLE public.timesheet_templates
  ADD COLUMN IF NOT EXISTS time_type public.time_type NOT NULL DEFAULT 'normal';

-- Replace unique constraint on templates to include time_type (if such constraint exists)
DO $$ BEGIN
  ALTER TABLE public.timesheet_templates
    DROP CONSTRAINT IF EXISTS timesheet_templates_user_id_project_id_activity_id_key;
EXCEPTION WHEN undefined_object THEN null;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS timesheet_templates_unique_combo
  ON public.timesheet_templates (user_id, project_id, COALESCE(activity_id, '00000000-0000-0000-0000-000000000000'::uuid), time_type);
