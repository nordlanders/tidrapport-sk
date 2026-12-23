ALTER TABLE public.organizations
  ADD COLUMN parent_id uuid REFERENCES public.organizations(id) ON DELETE SET NULL;
CREATE INDEX organizations_parent_id_idx ON public.organizations (parent_id);

-- True when _org is _root or lies anywhere below it in the hierarchy.
CREATE OR REPLACE FUNCTION public.organization_in_subtree(_org uuid, _root uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  WITH RECURSIVE up(id, parent_id, depth) AS (
    SELECT o.id, o.parent_id, 0 FROM public.organizations o WHERE o.id = _org
    UNION ALL
    SELECT o.id, o.parent_id, up.depth + 1
    FROM public.organizations o
    JOIN up ON o.id = up.parent_id
    WHERE up.depth < 50
  )
  SELECT COALESCE(_root IS NOT NULL AND EXISTS (SELECT 1 FROM up WHERE up.id = _root), false)
$function$;
REVOKE ALL ON FUNCTION public.organization_in_subtree(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.organization_in_subtree(uuid, uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.validate_organization_parent()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.parent_id IS NOT NULL
     AND (NEW.parent_id = NEW.id OR public.organization_in_subtree(NEW.parent_id, NEW.id)) THEN
    RAISE EXCEPTION 'En organisation kan inte ligga under sig själv eller under en av sina underorganisationer'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER organizations_validate_parent
  BEFORE INSERT OR UPDATE OF parent_id ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.validate_organization_parent();

-- Line managers reach their own organization, the ones assigned to them, and everything below those.
CREATE OR REPLACE FUNCTION public.direct_approval_scope(_approver uuid, _user uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT COALESCE(
    _user <> _approver
    AND (
      (
        EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = _approver AND r.role = 'approver'::public.app_role)
        AND EXISTS (
          SELECT 1
          FROM public.profiles p
          JOIN public.approver_organizations ao ON ao.organization_id = p.organization_id
          WHERE p.id = _user AND ao.approver_id = _approver
        )
      ) OR (
        EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = _approver AND r.role = 'line_manager'::public.app_role)
        AND EXISTS (
          SELECT 1
          FROM public.profiles p
          WHERE p.id = _user
            AND p.organization_id IS NOT NULL
            AND (
              public.organization_in_subtree(
                p.organization_id,
                (SELECT m.organization_id FROM public.profiles m WHERE m.id = _approver)
              )
              OR EXISTS (
                SELECT 1 FROM public.approver_organizations ao
                WHERE ao.approver_id = _approver
                  AND public.organization_in_subtree(p.organization_id, ao.organization_id)
              )
            )
        )
      )
    ), false)
$function$;

-- A user created through single sign-on picks their organization once; every later change is an administrator's.
CREATE OR REPLACE FUNCTION public.prevent_self_org_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.organization_id IS DISTINCT FROM OLD.organization_id
     AND NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    IF auth.uid() = NEW.id
       AND OLD.organization_id IS NULL
       AND NEW.organization_id IS NOT NULL
       AND NOT EXISTS (
         SELECT 1 FROM public.user_roles r
         WHERE r.user_id = NEW.id AND r.role = 'line_manager'::public.app_role
       )
       AND EXISTS (
         SELECT 1 FROM auth.users u
         WHERE u.id = NEW.id AND COALESCE(u.raw_app_meta_data ->> 'provider', 'email') <> 'email'
       ) THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'Endast admin kan ändra organisation för en användare';
  END IF;
  RETURN NEW;
END;
$function$;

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