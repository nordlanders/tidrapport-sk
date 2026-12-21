-- Role and access helpers answer only about the calling user (or for trusted server code),
-- so they cannot be used to look up other people's roles or relationships.

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT COALESCE(
    (_user_id = auth.uid() OR auth.role() = 'service_role')
    AND EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = _user_id AND role = _role
    ), false)
$function$;

CREATE OR REPLACE FUNCTION public.can_view_portfolio(_user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT COALESCE(
    (_user_id = auth.uid() OR auth.role() = 'service_role')
    AND (
      public.has_role(_user_id, 'admin'::public.app_role)
      OR public.has_role(_user_id, 'line_manager'::public.app_role)
      OR public.has_role(_user_id, 'portfolio_manager'::public.app_role)
    ), false)
$function$;

CREATE OR REPLACE FUNCTION public.is_project_manager(_project_id uuid, _user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT COALESCE(
    (_user_id = auth.uid() OR auth.role() = 'service_role')
    AND EXISTS (
      SELECT 1 FROM public.project_managers
      WHERE project_id = _project_id AND user_id = _user_id
    ), false)
$function$;

CREATE OR REPLACE FUNCTION public.can_view_project(_project_id uuid, _user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  -- Access follows current state only: removing a member, an organization or a project manager revokes visibility immediately.
  SELECT COALESCE(
    (_user_id = auth.uid() OR auth.role() = 'service_role')
    AND (
      EXISTS (SELECT 1 FROM public.projects p WHERE p.id = _project_id AND p.is_public)
      OR public.has_role(_user_id, 'admin'::public.app_role)
      OR public.has_role(_user_id, 'approver'::public.app_role)
      OR public.has_role(_user_id, 'line_manager'::public.app_role)
      OR public.is_project_member(_project_id, _user_id)
      OR public.is_project_manager(_project_id, _user_id)
      OR public.project_open_to_user(_project_id, _user_id)
    ), false)
$function$;

-- Nobody reviews their own time: the exclusion now covers approvers as well as line managers.
CREATE OR REPLACE FUNCTION public.approver_can_access_user(_approver uuid, _user uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT COALESCE(
    (_approver = auth.uid() OR auth.role() = 'service_role')
    AND _user <> _approver
    AND (
      (
        public.has_role(_approver, 'approver'::public.app_role)
        AND EXISTS (
          SELECT 1
          FROM public.profiles p
          JOIN public.approver_organizations ao ON ao.organization_id = p.organization_id
          WHERE p.id = _user AND ao.approver_id = _approver
        )
      ) OR (
        public.has_role(_approver, 'line_manager'::public.app_role)
        AND EXISTS (
          SELECT 1
          FROM public.profiles p
          WHERE p.id = _user
            AND p.organization_id IS NOT NULL
            AND (
              p.organization_id = (SELECT m.organization_id FROM public.profiles m WHERE m.id = _approver)
              OR EXISTS (
                SELECT 1 FROM public.approver_organizations ao
                WHERE ao.approver_id = _approver AND ao.organization_id = p.organization_id
              )
            )
        )
      )
    ), false)
$function$;

REVOKE EXECUTE ON FUNCTION public.can_view_project(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.approver_can_access_user(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_view_project(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.approver_can_access_user(uuid, uuid) TO authenticated, service_role;

-- The forced password change flag is set and cleared by server code only.
CREATE OR REPLACE FUNCTION public.protect_must_change_password()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.must_change_password IS DISTINCT FROM OLD.must_change_password
     AND current_user IN ('authenticated', 'anon') THEN
    RAISE EXCEPTION 'Kravet på lösenordsbyte kan bara ändras när lösenordet byts' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.protect_must_change_password() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS profiles_protect_must_change_password ON public.profiles;
CREATE TRIGGER profiles_protect_must_change_password
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_must_change_password();