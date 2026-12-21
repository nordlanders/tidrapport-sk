ALTER TABLE public.projects DROP CONSTRAINT projects_project_type_check;
ALTER TABLE public.projects ADD CONSTRAINT projects_project_type_check CHECK (project_type IS NULL OR project_type IN ('line', 'development', 'system', 'service', 'object'));
UPDATE public.projects SET project_type = linked_entity_type WHERE linked_entity_type IS NOT NULL;
CREATE OR REPLACE FUNCTION public.sync_project_object_type() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN NEW.linked_entity_type := CASE WHEN NEW.project_type IN ('system', 'service', 'object') THEN NEW.project_type ELSE NULL END; RETURN NEW; END; $$;
CREATE TRIGGER sync_project_object_type_trigger BEFORE INSERT OR UPDATE ON public.projects FOR EACH ROW EXECUTE FUNCTION public.sync_project_object_type();
COMMENT ON COLUMN public.projects.linked_entity_type IS 'Derived from project_type by sync_project_object_type; retained for existing project labels and readers.';