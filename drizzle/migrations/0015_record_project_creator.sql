ALTER TABLE public.projects ADD COLUMN created_by uuid, ADD COLUMN created_by_name text;
CREATE INDEX projects_created_by_idx ON public.projects(created_by);
CREATE OR REPLACE FUNCTION public.record_project_creator() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.created_by := auth.uid();
    IF NEW.created_by IS NULL THEN
      RAISE EXCEPTION 'Projekt måste skapas av en inloggad användare';
    END IF;
    SELECT COALESCE(NULLIF(btrim(full_name), ''), 'Användare utan namn') INTO NEW.created_by_name FROM public.profiles WHERE id = NEW.created_by;
    NEW.created_by_name := COALESCE(NEW.created_by_name, 'Användare utan namn');
  ELSIF NEW.created_by IS DISTINCT FROM OLD.created_by OR NEW.created_by_name IS DISTINCT FROM OLD.created_by_name THEN
    RAISE EXCEPTION 'Projektets skapare kan inte ändras';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.record_project_creator() FROM PUBLIC;
CREATE TRIGGER record_project_creator_trigger BEFORE INSERT OR UPDATE ON public.projects FOR EACH ROW EXECUTE FUNCTION public.record_project_creator();
COMMENT ON COLUMN public.projects.created_by IS 'Authenticated creator identity, immutable; NULL for projects predating creator tracking.';
COMMENT ON COLUMN public.projects.created_by_name IS 'Immutable creator name captured at creation, preserved if the account changes or is removed.';