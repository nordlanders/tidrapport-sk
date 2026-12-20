ALTER TABLE public.projects ADD COLUMN ended_on date;
CREATE OR REPLACE FUNCTION public.set_project_lifecycle_dates()
RETURNS trigger LANGUAGE plpgsql SET search_path TO public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.created_at := now();
  ELSE
    NEW.created_at := OLD.created_at;
  END IF;
  IF NOT NEW.active AND NEW.ended_on IS NULL THEN
    NEW.ended_on := (now() AT TIME ZONE 'Europe/Stockholm')::date;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER set_project_lifecycle_dates_trg BEFORE INSERT OR UPDATE ON public.projects
FOR EACH ROW EXECUTE FUNCTION public.set_project_lifecycle_dates();
COMMENT ON COLUMN public.projects.ended_on IS 'Project end date; defaults to the Stockholm calendar date on deactivation when no date is provided.';