ALTER TABLE public.projects ADD COLUMN pob_number text;

COMMENT ON COLUMN public.projects.pob_number IS 'Reference number in the POB system (digits only, at least 7). A project with a POB number is billed and only accepts billable time types.';

CREATE OR REPLACE FUNCTION public.validate_project_pob_number()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.pob_number = '' THEN
    NEW.pob_number := NULL;
  END IF;
  IF NEW.pob_number IS NOT NULL AND NEW.pob_number !~ '^[0-9]{7,}$' THEN
    RAISE EXCEPTION 'POB-nummer får bara innehålla siffror och måste vara minst 7 siffror långt';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validate_project_pob_number
BEFORE INSERT OR UPDATE ON public.projects
FOR EACH ROW EXECUTE FUNCTION public.validate_project_pob_number();

CREATE OR REPLACE FUNCTION public.enforce_billable_time_type_for_pob_project()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.is_absence OR NEW.project_id IS NULL OR NEW.time_type_id IS NULL THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE'
     AND NEW.time_type_id IS NOT DISTINCT FROM OLD.time_type_id
     AND NEW.project_id IS NOT DISTINCT FROM OLD.project_id THEN
    RETURN NEW;
  END IF;
  IF EXISTS (SELECT 1 FROM public.projects p WHERE p.id = NEW.project_id AND p.pob_number IS NOT NULL)
     AND EXISTS (SELECT 1 FROM public.time_types t WHERE t.id = NEW.time_type_id AND t.billable = false) THEN
    RAISE EXCEPTION 'Projektet debiteras och tillåter bara debiterbara tidstyper';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enforce_billable_time_type_for_pob_project() FROM public, anon, authenticated;

CREATE TRIGGER trg_enforce_billable_time_type_for_pob_project
BEFORE INSERT OR UPDATE ON public.time_entries
FOR EACH ROW EXECUTE FUNCTION public.enforce_billable_time_type_for_pob_project();