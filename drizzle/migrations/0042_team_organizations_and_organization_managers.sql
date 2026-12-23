ALTER TABLE public.organizations
  ADD COLUMN manager_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL;
CREATE INDEX organizations_manager_id_idx ON public.organizations (manager_id);

ALTER TABLE public.teams
  ADD COLUMN organization_id uuid REFERENCES public.organizations(id) ON DELETE RESTRICT;
CREATE INDEX teams_organization_id_idx ON public.teams (organization_id);

-- Preserve legacy teams without an organization, but require one for new teams and forbid clearing a set link.
CREATE FUNCTION public.enforce_team_organization()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.organization_id IS NULL AND (TG_OP = 'INSERT' OR OLD.organization_id IS NOT NULL) THEN
    RAISE EXCEPTION 'Teamet måste tillhöra en organisation' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER teams_enforce_organization
BEFORE INSERT OR UPDATE OF organization_id ON public.teams
FOR EACH ROW EXECUTE FUNCTION public.enforce_team_organization();

-- Only current line managers can be named as an organization's responsible manager.
CREATE FUNCTION public.validate_organization_manager()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.manager_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.user_roles r
    WHERE r.user_id = NEW.manager_id AND r.role = 'line_manager'::public.app_role
  ) THEN
    RAISE EXCEPTION 'Ansvarig chef måste ha rollen linjechef' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.validate_organization_manager() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER organizations_validate_manager
BEFORE INSERT OR UPDATE OF manager_id ON public.organizations
FOR EACH ROW EXECUTE FUNCTION public.validate_organization_manager();

-- A removed line-manager role must not leave a stale responsible-manager link.
CREATE FUNCTION public.clear_organization_manager_from_line_manager()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF OLD.role = 'line_manager'::public.app_role THEN
    UPDATE public.organizations SET manager_id = NULL WHERE manager_id = OLD.user_id;
  END IF;
  RETURN OLD;
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.clear_organization_manager_from_line_manager() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER user_roles_clear_organization_manager
AFTER DELETE ON public.user_roles
FOR EACH ROW EXECUTE FUNCTION public.clear_organization_manager_from_line_manager();

-- Administrator-only list of users eligible to manage an organization.
CREATE FUNCTION public.organization_manager_candidates()
RETURNS TABLE(id uuid, full_name text, email text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT p.id, p.full_name, p.email
  FROM public.profiles p
  WHERE public.has_role((select auth.uid()), 'admin'::public.app_role)
    AND EXISTS (
      SELECT 1 FROM public.user_roles r
      WHERE r.user_id = p.id AND r.role = 'line_manager'::public.app_role
    )
  ORDER BY COALESCE(NULLIF(btrim(p.full_name), ''), p.email), p.id
$function$;
REVOKE ALL ON FUNCTION public.organization_manager_candidates() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.organization_manager_candidates() TO authenticated, service_role;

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
  IF _field IN ('user_id', 'approver_id', 'delegator_id', 'delegate_id', 'created_by', 'manager_id') THEN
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