CREATE OR REPLACE FUNCTION public.sync_project_object_type() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN NEW.linked_entity_type := CASE WHEN NEW.project_type = 'object' THEN 'object' ELSE NULL END; RETURN NEW; END; $$;
UPDATE public.projects SET project_type = 'object' WHERE project_type IN ('system', 'service');
ALTER TABLE public.projects DROP CONSTRAINT projects_project_type_check;
ALTER TABLE public.projects ADD CONSTRAINT projects_project_type_check CHECK (project_type IS NULL OR project_type IN ('line', 'development', 'object'));