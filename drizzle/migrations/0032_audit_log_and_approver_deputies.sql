-- ===================== Deputies for approvers and line managers =====================
CREATE TABLE public.approver_delegations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  delegator_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  delegate_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  starts_on date NOT NULL,
  ends_on date NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT approver_delegations_distinct CHECK (delegator_id <> delegate_id),
  CONSTRAINT approver_delegations_period CHECK (ends_on >= starts_on)
);
CREATE INDEX approver_delegations_delegate_idx ON public.approver_delegations (delegate_id, starts_on, ends_on);
CREATE INDEX approver_delegations_delegator_idx ON public.approver_delegations (delegator_id, starts_on DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.approver_delegations TO authenticated;
GRANT ALL ON public.approver_delegations TO service_role;
ALTER TABLE public.approver_delegations ENABLE ROW LEVEL SECURITY;

-- Internal: the scope a person holds through their own roles. No caller check, so it is not callable by clients.
CREATE FUNCTION public.direct_approval_scope(_approver uuid, _user uuid)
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
REVOKE EXECUTE ON FUNCTION public.direct_approval_scope(uuid, uuid) FROM PUBLIC, anon, authenticated;

-- Own scope, or the own scope of a manager the caller is deputy for today. Deputy rights are never passed on.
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
      public.direct_approval_scope(_approver, _user)
      OR EXISTS (
        SELECT 1 FROM public.approver_delegations d
        WHERE d.delegate_id = _approver
          AND d.is_active
          AND (now() AT TIME ZONE 'Europe/Stockholm')::date BETWEEN d.starts_on AND d.ends_on
          AND public.direct_approval_scope(d.delegator_id, _user)
      )
    ), false)
$function$;

CREATE FUNCTION public.is_active_deputy(_user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT COALESCE(
    (_user_id = auth.uid() OR auth.role() = 'service_role')
    AND EXISTS (
      SELECT 1 FROM public.approver_delegations d
      WHERE d.delegate_id = _user_id
        AND d.is_active
        AND (now() AT TIME ZONE 'Europe/Stockholm')::date BETWEEN d.starts_on AND d.ends_on
    ), false)
$function$;
REVOKE EXECUTE ON FUNCTION public.is_active_deputy(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_active_deputy(uuid) TO authenticated, service_role;

-- Deputies need the project names of the weeks they review, like approvers and line managers.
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
      OR public.is_active_deputy(_user_id)
      OR public.is_project_member(_project_id, _user_id)
      OR public.is_project_manager(_project_id, _user_id)
      OR public.project_open_to_user(_project_id, _user_id)
    ), false)
$function$;

CREATE FUNCTION public.validate_approver_delegation()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.created_by := auth.uid();
    NEW.created_at := now();
  ELSE
    IF NEW.delegator_id IS DISTINCT FROM OLD.delegator_id OR NEW.delegate_id IS DISTINCT FROM OLD.delegate_id THEN
      RAISE EXCEPTION 'Chef och vikarie kan inte bytas på ett befintligt uppdrag. Lägg upp ett nytt i stället.';
    END IF;
    NEW.created_by := OLD.created_by;
    NEW.created_at := OLD.created_at;
  END IF;
  NEW.updated_at := now();
  IF NOT EXISTS (
    SELECT 1 FROM public.user_roles r
    WHERE r.user_id = NEW.delegator_id AND r.role IN ('approver'::public.app_role, 'line_manager'::public.app_role)
  ) THEN
    RAISE EXCEPTION 'Bara godkännare och linjechefer kan ha en vikarie';
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.validate_approver_delegation() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER validate_approver_delegation_trg
  BEFORE INSERT OR UPDATE ON public.approver_delegations
  FOR EACH ROW EXECUTE FUNCTION public.validate_approver_delegation();

CREATE POLICY "Parties and admins view deputies" ON public.approver_delegations
  FOR SELECT TO authenticated
  USING (delegator_id = (SELECT auth.uid()) OR delegate_id = (SELECT auth.uid())
    OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Managers and admins add deputies" ON public.approver_delegations
  FOR INSERT TO authenticated
  WITH CHECK (delegator_id = (SELECT auth.uid())
    OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Managers and admins update deputies" ON public.approver_delegations
  FOR UPDATE TO authenticated
  USING (delegator_id = (SELECT auth.uid())
    OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)))
  WITH CHECK (delegator_id = (SELECT auth.uid())
    OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Managers and admins delete deputies" ON public.approver_delegations
  FOR DELETE TO authenticated
  USING (delegator_id = (SELECT auth.uid())
    OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Password change required before insert" ON public.approver_delegations
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (NOT (SELECT public.password_change_pending()));
CREATE POLICY "Password change required before update" ON public.approver_delegations
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (NOT (SELECT public.password_change_pending()))
  WITH CHECK (NOT (SELECT public.password_change_pending()));
CREATE POLICY "Password change required before delete" ON public.approver_delegations
  AS RESTRICTIVE FOR DELETE TO authenticated
  USING (NOT (SELECT public.password_change_pending()));

-- People a manager or administrator may pick as deputy (or, for administrators, as the manager to replace).
CREATE FUNCTION public.deputy_candidates(_search text, _managers_only boolean DEFAULT false)
 RETURNS TABLE(id uuid, full_name text, email text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT p.id, p.full_name, p.email
  FROM public.profiles p
  WHERE auth.uid() IS NOT NULL
    AND (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.has_role(auth.uid(), 'approver'::public.app_role)
      OR public.has_role(auth.uid(), 'line_manager'::public.app_role)
    )
    AND (
      btrim(COALESCE(_search, '')) = ''
      OR strpos(lower(COALESCE(p.full_name, '')), lower(btrim(_search))) > 0
      OR strpos(lower(p.email), lower(btrim(_search))) > 0
    )
    AND (
      NOT _managers_only
      OR EXISTS (
        SELECT 1 FROM public.user_roles r
        WHERE r.user_id = p.id AND r.role IN ('approver'::public.app_role, 'line_manager'::public.app_role)
      )
    )
  ORDER BY COALESCE(NULLIF(p.full_name, ''), p.email), p.id
  LIMIT 20
$function$;
REVOKE EXECUTE ON FUNCTION public.deputy_candidates(text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.deputy_candidates(text, boolean) TO authenticated, service_role;

-- ===================== Audit log for administrative changes =====================
CREATE TABLE public.admin_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  actor_id uuid,
  actor_name text NOT NULL,
  action text NOT NULL CHECK (action IN ('insert', 'update', 'delete')),
  entity_type text NOT NULL,
  entity_id uuid,
  entity_label text NOT NULL,
  changes jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX admin_audit_logs_created_idx ON public.admin_audit_logs (created_at DESC, id);
CREATE INDEX admin_audit_logs_entity_idx ON public.admin_audit_logs (entity_type, created_at DESC);

-- Read-only for clients; rows are written by triggers only.
GRANT SELECT ON public.admin_audit_logs TO authenticated, service_role;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins view audit log" ON public.admin_audit_logs
  FOR SELECT TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

CREATE FUNCTION public.prevent_audit_log_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  RAISE EXCEPTION 'Revisionsloggen kan inte ändras eller tas bort' USING ERRCODE = '42501';
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.prevent_audit_log_change() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER admin_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON public.admin_audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_log_change();
CREATE TRIGGER admin_audit_logs_no_truncate
  BEFORE TRUNCATE ON public.admin_audit_logs
  FOR EACH STATEMENT EXECUTE FUNCTION public.prevent_audit_log_change();

-- The signed-in user, or the verified caller that trusted server code names in a request header.
CREATE FUNCTION public.audit_actor_id()
 RETURNS uuid
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
DECLARE
  header text;
BEGIN
  IF auth.uid() IS NOT NULL THEN
    RETURN auth.uid();
  END IF;
  IF auth.role() = 'service_role' THEN
    header := NULLIF(current_setting('request.headers', true), '')::json ->> 'x-audit-actor';
    IF header ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
      RETURN header::uuid;
    END IF;
  END IF;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.audit_actor_id() FROM PUBLIC, anon, authenticated;

-- Stores names instead of ids, so the log stays readable after the referenced row is gone.
CREATE FUNCTION public.audit_display(_field text, _value jsonb)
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
  ELSIF _field = 'organization_id' THEN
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
REVOKE EXECUTE ON FUNCTION public.audit_display(text, jsonb) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.log_admin_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  entity text := TG_ARGV[0];
  old_row jsonb;
  new_row jsonb;
  cur jsonb;
  diff jsonb := '{}'::jsonb;
  k text;
  o jsonb;
  n jsonb;
  actor uuid := public.audit_actor_id();
  actor_label text;
  label text;
  ref text;
BEGIN
  IF TG_OP <> 'INSERT' THEN old_row := to_jsonb(OLD); END IF;
  IF TG_OP <> 'DELETE' THEN new_row := to_jsonb(NEW); END IF;
  cur := COALESCE(new_row, old_row);

  FOR k IN SELECT jsonb_object_keys(cur) LOOP
    CONTINUE WHEN k IN ('id', 'created_at', 'updated_at');
    o := COALESCE(old_row -> k, 'null'::jsonb);
    n := COALESCE(new_row -> k, 'null'::jsonb);
    CONTINUE WHEN o = n;
    diff := diff || jsonb_build_object(k, jsonb_build_object(
      'old', public.audit_display(k, o),
      'new', public.audit_display(k, n)));
  END LOOP;

  IF TG_OP = 'UPDATE' AND diff = '{}'::jsonb THEN
    RETURN NEW;
  END IF;

  label := CASE entity
    WHEN 'user' THEN COALESCE(NULLIF(btrim(cur ->> 'full_name'), ''), cur ->> 'email')
    WHEN 'role' THEN public.audit_display('user_id', cur -> 'user_id') #>> '{}'
    WHEN 'approval_organization' THEN
      (public.audit_display('approver_id', cur -> 'approver_id') #>> '{}') || ' – ' ||
      (public.audit_display('organization_id', cur -> 'organization_id') #>> '{}')
    WHEN 'project_manager' THEN
      (public.audit_display('project_id', cur -> 'project_id') #>> '{}') || ' – ' ||
      (public.audit_display('user_id', cur -> 'user_id') #>> '{}')
    WHEN 'project_member' THEN
      (public.audit_display('project_id', cur -> 'project_id') #>> '{}') || ' – ' ||
      (public.audit_display('user_id', cur -> 'user_id') #>> '{}')
    WHEN 'project_organization' THEN
      (public.audit_display('project_id', cur -> 'project_id') #>> '{}') || ' – ' ||
      (public.audit_display('organization_id', cur -> 'organization_id') #>> '{}')
    WHEN 'activity_project' THEN
      (public.audit_display('activity_id', cur -> 'activity_id') #>> '{}') || ' – ' ||
      (public.audit_display('project_id', cur -> 'project_id') #>> '{}')
    WHEN 'deputy' THEN
      (public.audit_display('delegator_id', cur -> 'delegator_id') #>> '{}') || ' → ' ||
      (public.audit_display('delegate_id', cur -> 'delegate_id') #>> '{}')
    WHEN 'bridge_day' THEN (cur ->> 'name') || ' ' || (cur ->> 'day_date')
    ELSE cur ->> 'name'
  END;

  ref := CASE entity
    WHEN 'role' THEN cur ->> 'user_id'
    WHEN 'approval_organization' THEN cur ->> 'approver_id'
    WHEN 'project_manager' THEN cur ->> 'project_id'
    WHEN 'project_member' THEN cur ->> 'project_id'
    WHEN 'project_organization' THEN cur ->> 'project_id'
    WHEN 'activity_project' THEN cur ->> 'activity_id'
    ELSE cur ->> 'id'
  END;

  IF actor IS NOT NULL THEN
    SELECT COALESCE(NULLIF(btrim(p.full_name), ''), p.email) INTO actor_label FROM public.profiles p WHERE p.id = actor;
  END IF;

  INSERT INTO public.admin_audit_logs (actor_id, actor_name, action, entity_type, entity_id, entity_label, changes)
  VALUES (
    actor,
    COALESCE(actor_label, CASE WHEN actor IS NULL THEN 'System' ELSE 'Okänd användare' END),
    lower(TG_OP),
    entity,
    ref::uuid,
    COALESCE(NULLIF(label, ''), 'Namn saknas'),
    diff
  );
  RETURN COALESCE(NEW, OLD);
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.log_admin_change() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER audit_profiles AFTER INSERT OR UPDATE OR DELETE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.log_admin_change('user');
CREATE TRIGGER audit_user_roles AFTER INSERT OR UPDATE OR DELETE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.log_admin_change('role');
CREATE TRIGGER audit_approver_organizations AFTER INSERT OR UPDATE OR DELETE ON public.approver_organizations
  FOR EACH ROW EXECUTE FUNCTION public.log_admin_change('approval_organization');
CREATE TRIGGER audit_approver_delegations AFTER INSERT OR UPDATE OR DELETE ON public.approver_delegations
  FOR EACH ROW EXECUTE FUNCTION public.log_admin_change('deputy');
CREATE TRIGGER audit_projects AFTER INSERT OR UPDATE OR DELETE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.log_admin_change('project');
CREATE TRIGGER audit_project_managers AFTER INSERT OR UPDATE OR DELETE ON public.project_managers
  FOR EACH ROW EXECUTE FUNCTION public.log_admin_change('project_manager');
CREATE TRIGGER audit_project_members AFTER INSERT OR UPDATE OR DELETE ON public.project_members
  FOR EACH ROW EXECUTE FUNCTION public.log_admin_change('project_member');
CREATE TRIGGER audit_project_organizations AFTER INSERT OR UPDATE OR DELETE ON public.project_organizations
  FOR EACH ROW EXECUTE FUNCTION public.log_admin_change('project_organization');
CREATE TRIGGER audit_organizations AFTER INSERT OR UPDATE OR DELETE ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.log_admin_change('organization');
CREATE TRIGGER audit_customers AFTER INSERT OR UPDATE OR DELETE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.log_admin_change('customer');
CREATE TRIGGER audit_activities AFTER INSERT OR UPDATE OR DELETE ON public.activities
  FOR EACH ROW EXECUTE FUNCTION public.log_admin_change('activity');
CREATE TRIGGER audit_activity_projects AFTER INSERT OR UPDATE OR DELETE ON public.activity_projects
  FOR EACH ROW EXECUTE FUNCTION public.log_admin_change('activity_project');
CREATE TRIGGER audit_absence_reasons AFTER INSERT OR UPDATE OR DELETE ON public.absence_reasons
  FOR EACH ROW EXECUTE FUNCTION public.log_admin_change('absence_reason');
CREATE TRIGGER audit_time_types AFTER INSERT OR UPDATE OR DELETE ON public.time_types
  FOR EACH ROW EXECUTE FUNCTION public.log_admin_change('time_type');
CREATE TRIGGER audit_bridge_days AFTER INSERT OR UPDATE OR DELETE ON public.bridge_days
  FOR EACH ROW EXECUTE FUNCTION public.log_admin_change('bridge_day');