ALTER TABLE public.projects ADD COLUMN is_object_project boolean NOT NULL DEFAULT false;
ALTER TABLE public.activities ADD COLUMN is_object_default boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN public.projects.is_object_project IS 'True for the time-reporting row owned by an object/CI in configuration_items; maintained by sync_object_project only.';
COMMENT ON COLUMN public.activities.is_object_default IS 'Standard activity for time reported on objects and CIs.';
ALTER TABLE public.projects ADD CONSTRAINT projects_object_project_item CHECK (NOT is_object_project OR configuration_item_id IS NOT NULL);
CREATE UNIQUE INDEX projects_object_project_key ON public.projects (configuration_item_id) WHERE is_object_project;

CREATE OR REPLACE VIEW public.active_projects WITH (security_invoker = true) AS
SELECT id, name, description, customer_id, active, created_at, updated_at, is_public, restrict_activities, require_time_type, is_default, is_capex, economic_project_number, pob_number, ended_on, project_type, created_by, created_by_name, opex_project_number, linked_entity_type, object_number, is_object_project
FROM public.projects
WHERE active AND (ended_on IS NULL OR ended_on > (now() AT TIME ZONE 'Europe/Stockholm')::date);

-- Existing project rules, with the registry-owned rows exempted where they get their values from the registry.
CREATE OR REPLACE FUNCTION public.sync_project_object_type() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  NEW.linked_entity_type := CASE
    WHEN NEW.project_type = 'object' AND NOT (NEW.is_object_project AND NEW.object_number IS NULL) THEN 'object'
    ELSE NULL END;
  RETURN NEW;
END; $$;

CREATE OR REPLACE FUNCTION public.apply_object_activity_mapping() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE mapped uuid;
BEGIN
  IF NEW.is_object_project THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' THEN
    IF NEW.configuration_item_id IS NOT DISTINCT FROM OLD.configuration_item_id THEN RETURN NEW; END IF;
  END IF;
  IF NEW.configuration_item_id IS NULL THEN RETURN NEW; END IF;
  SELECT m.activity_type_id INTO mapped FROM public.configuration_items ci
    JOIN public.service_type_activity_mappings m ON m.name = ci.service_type WHERE ci.id = NEW.configuration_item_id;
  IF mapped IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM public.activity_types WHERE id = mapped AND is_hidden) AND NOT public.has_role(auth.uid(), 'admin') THEN
      RAISE EXCEPTION 'Objektets tjänstetyp är kopplad till en dold aktivitetstyp. Endast administratörer får välja den.' USING ERRCODE = '42501';
    END IF;
    NEW.activity_type_id := mapped;
  END IF;
  RETURN NEW;
END; $$;

CREATE OR REPLACE FUNCTION public.require_project_activity_type() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
 IF NEW.is_object_project THEN RETURN NEW; END IF;
 IF NEW.activity_type_id IS NULL THEN
  RAISE EXCEPTION 'Välj en aktivitetstyp för projektet.' USING ERRCODE = '23514';
 END IF;
 IF TG_OP = 'UPDATE' THEN
  IF NEW.activity_type_id IS NOT DISTINCT FROM OLD.activity_type_id THEN RETURN NEW; END IF;
 END IF;
 IF EXISTS (SELECT 1 FROM public.activity_types WHERE id = NEW.activity_type_id AND is_hidden)
    AND NOT public.has_role(auth.uid(), 'admin') THEN
  RAISE EXCEPTION 'Endast administratörer får välja en dold aktivitetstyp.' USING ERRCODE = '42501';
 END IF;
 RETURN NEW;
END; $$;

CREATE OR REPLACE FUNCTION public.record_project_creator() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.is_object_project THEN
      NEW.created_by := NULL;
      NEW.created_by_name := 'Objektregistret';
      RETURN NEW;
    END IF;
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
END; $$;

-- One reportable row per object, always derived from the registry.
CREATE FUNCTION public.sync_object_project(_item_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  item public.configuration_items%ROWTYPE;
  mapped uuid;
BEGIN
  SELECT * INTO item FROM public.configuration_items WHERE id = _item_id;
  IF NOT FOUND THEN RETURN; END IF;
  SELECT activity_type_id INTO mapped FROM public.service_type_activity_mappings WHERE name = item.service_type;
  IF NOT EXISTS (SELECT 1 FROM public.projects WHERE configuration_item_id = item.id AND is_object_project) THEN
    IF item.is_active THEN
      INSERT INTO public.projects (name, customer_id, active, is_public, project_type, object_number, activity_type_id, configuration_item_id, is_object_project)
      VALUES (item.name, item.customer_id, true, true, 'object', item.object_number, mapped, item.id, true);
    END IF;
    RETURN;
  END IF;
  UPDATE public.projects p
  SET name = item.name, customer_id = item.customer_id, object_number = item.object_number, activity_type_id = mapped,
      active = item.is_active, ended_on = CASE WHEN item.is_active THEN NULL ELSE p.ended_on END
  WHERE p.configuration_item_id = item.id AND p.is_object_project
    AND (p.name, p.customer_id, p.object_number, p.activity_type_id, p.active)
        IS DISTINCT FROM (item.name, item.customer_id, item.object_number, mapped, item.is_active);
END; $$;
REVOKE ALL ON FUNCTION public.sync_object_project(uuid) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.sync_object_project_from_item() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN PERFORM public.sync_object_project(NEW.id); RETURN NEW; END; $$;
CREATE FUNCTION public.sync_object_projects_from_mapping() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  PERFORM public.sync_object_project(ci.id) FROM public.configuration_items ci WHERE ci.service_type = NEW.name;
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.sync_object_project_from_item(), public.sync_object_projects_from_mapping() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER sync_object_project AFTER INSERT OR UPDATE ON public.configuration_items FOR EACH ROW EXECUTE FUNCTION public.sync_object_project_from_item();
CREATE TRIGGER sync_object_projects AFTER UPDATE OF activity_type_id ON public.service_type_activity_mappings FOR EACH ROW EXECUTE FUNCTION public.sync_object_projects_from_mapping();

SELECT public.sync_object_project(id) FROM public.configuration_items;

-- App users reach these rows only through the registry (nested trigger), never by writing projects directly.
CREATE FUNCTION public.guard_object_project() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE registry_owned boolean;
BEGIN
  registry_owned := CASE TG_OP WHEN 'INSERT' THEN NEW.is_object_project WHEN 'DELETE' THEN OLD.is_object_project ELSE OLD.is_object_project OR NEW.is_object_project END;
  IF registry_owned AND auth.uid() IS NOT NULL AND pg_trigger_depth() < 2 THEN
    RAISE EXCEPTION 'Objekt och CI underhålls under Konfigurationsdata → Objekt och CI.' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.guard_object_project() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER a_guard_object_project BEFORE INSERT OR UPDATE OR DELETE ON public.projects FOR EACH ROW EXECUTE FUNCTION public.guard_object_project();

-- The activities allowed on objects: the chosen standard activities, or every general activity until one is chosen.
CREATE FUNCTION public.object_activity_ids() RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT a.id FROM public.activities a
  WHERE a.active AND CASE
    WHEN EXISTS (SELECT 1 FROM public.activities d WHERE d.active AND d.is_object_default) THEN a.is_object_default
    ELSE NOT EXISTS (SELECT 1 FROM public.activity_projects ap WHERE ap.activity_id = a.id) END;
$$;
REVOKE ALL ON FUNCTION public.object_activity_ids() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.object_activity_ids() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.enforce_activity_user_group() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
 IF NEW.is_absence OR NEW.activity_id IS NULL THEN RETURN NEW; END IF;
 IF TG_OP = 'UPDATE' THEN
  IF TG_TABLE_NAME = 'time_entries' THEN
   IF NEW.activity_id IS NOT DISTINCT FROM OLD.activity_id AND NEW.user_id = OLD.user_id AND NEW.is_absence = OLD.is_absence AND NEW.project_id IS NOT DISTINCT FROM OLD.project_id AND NEW.entry_date = OLD.entry_date AND NEW.hours = OLD.hours THEN RETURN NEW; END IF;
  ELSE
   IF NEW.activity_id IS NOT DISTINCT FROM OLD.activity_id AND NEW.user_id = OLD.user_id AND NEW.is_absence = OLD.is_absence AND NEW.project_id IS NOT DISTINCT FROM OLD.project_id AND NEW.effective_from = OLD.effective_from THEN RETURN NEW; END IF;
  END IF;
 END IF;
 IF NOT public.activity_allowed_for_user(NEW.activity_id, NEW.user_id) THEN RAISE EXCEPTION 'Aktiviteten är inte tillgänglig för användarens grupp eller är inaktiv.' USING ERRCODE = '23514'; END IF;
 IF EXISTS (SELECT 1 FROM public.projects p WHERE p.id = NEW.project_id AND p.is_object_project)
    AND NOT EXISTS (SELECT 1 FROM public.object_activity_ids() allowed(id) WHERE allowed.id = NEW.activity_id) THEN
  RAISE EXCEPTION 'Aktiviteten är inte en standardaktivitet för objekt och CI.' USING ERRCODE = '23514';
 END IF;
 RETURN NEW;
END; $$;