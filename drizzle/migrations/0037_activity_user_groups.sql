ALTER TABLE public.activities ADD COLUMN audience text NOT NULL DEFAULT 'all' CHECK (audience IN ('all','employee','manager'));
CREATE FUNCTION public.activity_allowed_for_user(_activity_id uuid, _user_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT EXISTS (SELECT 1 FROM public.activities a WHERE a.id = _activity_id AND a.active AND (a.audience = 'all' OR EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = _user_id AND r.role = 'admin') OR (a.audience = 'manager' AND EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = _user_id AND r.role = 'line_manager')) OR (a.audience = 'employee' AND NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = _user_id AND r.role = 'line_manager'))));
$$;
REVOKE ALL ON FUNCTION public.activity_allowed_for_user(uuid,uuid) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.selectable_activities(_user_id uuid DEFAULT auth.uid()) RETURNS SETOF public.activities LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT (_user_id = auth.uid() OR public.has_role(auth.uid(), 'admin') OR public.manager_can_adjust_user(auth.uid(), _user_id)) THEN RAISE EXCEPTION 'Åtkomst nekad' USING ERRCODE = '42501'; END IF;
 RETURN QUERY SELECT a.* FROM public.activities a WHERE public.activity_allowed_for_user(a.id,_user_id) ORDER BY a.name,a.id;
END; $$;
REVOKE ALL ON FUNCTION public.selectable_activities(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.selectable_activities(uuid) TO authenticated;
CREATE FUNCTION public.enforce_activity_user_group() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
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
 RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.enforce_activity_user_group() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER enforce_activity_group BEFORE INSERT OR UPDATE ON public.time_entries FOR EACH ROW EXECUTE FUNCTION public.enforce_activity_user_group();
CREATE TRIGGER enforce_activity_group BEFORE INSERT OR UPDATE ON public.timesheet_templates FOR EACH ROW EXECUTE FUNCTION public.enforce_activity_user_group();