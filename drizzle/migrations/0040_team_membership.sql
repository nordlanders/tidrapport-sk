CREATE TABLE public.teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT teams_name_not_blank CHECK (name = btrim(name) AND name <> '')
);
CREATE UNIQUE INDEX teams_name_unique_idx ON public.teams (lower(name));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.teams TO authenticated;
GRANT ALL ON public.teams TO service_role;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can read teams"
ON public.teams FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Admins can insert teams"
ON public.teams FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Admins can update teams"
ON public.teams FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Admins can delete teams"
ON public.teams FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE TRIGGER teams_update_updated_at
BEFORE UPDATE ON public.teams
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

ALTER TABLE public.profiles
  ADD COLUMN team_id uuid REFERENCES public.teams(id) ON DELETE SET NULL;
CREATE INDEX profiles_team_id_idx ON public.profiles (team_id);

CREATE FUNCTION public.enforce_team_membership()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.team_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.user_roles r
    WHERE r.user_id = NEW.id AND r.role = 'line_manager'::public.app_role
  ) THEN
    RAISE EXCEPTION 'Linjechefer kan inte tillhöra ett team' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.enforce_team_membership() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER profiles_enforce_team_membership
BEFORE INSERT OR UPDATE OF team_id ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.enforce_team_membership();

CREATE FUNCTION public.remove_team_from_line_manager()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.role = 'line_manager'::public.app_role THEN
    UPDATE public.profiles SET team_id = NULL WHERE id = NEW.user_id AND team_id IS NOT NULL;
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.remove_team_from_line_manager() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER user_roles_remove_team_from_line_manager
AFTER INSERT OR UPDATE OF role ON public.user_roles
FOR EACH ROW EXECUTE FUNCTION public.remove_team_from_line_manager();

CREATE OR REPLACE FUNCTION public.audit_display(_field text, _value jsonb)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SET search_path TO 'public'
AS $function$
DECLARE
  ref uuid;
  label text;
BEGIN
  IF _value IS NULL OR jsonb_typeof(_value) = 'null' THEN
    RETURN 'null'::jsonb;
  END IF;
  IF jsonb_typeof(_value) <> 'string'
     OR (_value #>> '{}') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RETURN _value;
  END IF;
  ref := (_value #>> '{}')::uuid;
  IF _field IN ('user_id', 'approver_id', 'delegator_id', 'delegate_id', 'created_by') THEN
    SELECT COALESCE(NULLIF(btrim(p.full_name), ''), p.email) INTO label FROM public.profiles p WHERE p.id = ref;
  ELSIF _field IN ('organization_id', 'parent_id') THEN
    SELECT o.name INTO label FROM public.organizations o WHERE o.id = ref;
  ELSIF _field = 'team_id' THEN
    SELECT t.name INTO label FROM public.teams t WHERE t.id = ref;
  ELSIF _field = 'customer_id' THEN
    SELECT c.name INTO label FROM public.customers c WHERE c.id = ref;
  ELSIF _field = 'project_id' THEN
    SELECT p.name INTO label FROM public.projects p WHERE p.id = ref;
  ELSIF _field = 'activity_id' THEN
    SELECT a.name INTO label FROM public.activities a WHERE a.id = ref;
  ELSE
    RETURN _value;
  END IF;
  RETURN to_jsonb(COALESCE(label, 'Borttagen post'));
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.audit_display(text, jsonb) FROM PUBLIC, anon, authenticated;

CREATE TRIGGER audit_teams AFTER INSERT OR UPDATE OR DELETE ON public.teams
FOR EACH ROW EXECUTE FUNCTION public.log_admin_change('team');
