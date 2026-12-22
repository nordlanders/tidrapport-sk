-- Single source of truth for who may maintain a project: administrators everything,
-- line managers every project that is not shared. Answers only for the calling user.
CREATE FUNCTION public.can_manage_project_type(_project_type text)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT COALESCE(
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR (
      public.has_role(auth.uid(), 'line_manager'::public.app_role)
      AND NOT public.password_change_pending()
      AND _project_type IS DISTINCT FROM 'shared'
    ), false)
$function$;
REVOKE EXECUTE ON FUNCTION public.can_manage_project_type(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_manage_project_type(text) TO authenticated, service_role;

CREATE FUNCTION public.can_manage_project(_project_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT COALESCE(
    (SELECT public.can_manage_project_type(p.project_type) FROM public.projects p WHERE p.id = _project_id),
    false)
$function$;
REVOKE EXECUTE ON FUNCTION public.can_manage_project(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_manage_project(uuid) TO authenticated, service_role;

-- Projects: USING checks the stored type, WITH CHECK the new one, so a line manager
-- can neither touch a shared project nor turn another project into one.
CREATE POLICY "Line managers add non-shared projects" ON public.projects
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'line_manager'::public.app_role)) AND public.can_manage_project_type(project_type));
CREATE POLICY "Line managers update non-shared projects" ON public.projects
  FOR UPDATE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'line_manager'::public.app_role)) AND public.can_manage_project_type(project_type))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'line_manager'::public.app_role)) AND public.can_manage_project_type(project_type));
CREATE POLICY "Line managers delete non-shared projects" ON public.projects
  FOR DELETE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'line_manager'::public.app_role)) AND public.can_manage_project_type(project_type));

-- Assignments follow the project they belong to.
CREATE POLICY "Line managers view project members" ON public.project_members
  FOR SELECT TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'line_manager'::public.app_role)));
CREATE POLICY "Line managers add members to non-shared projects" ON public.project_members
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'line_manager'::public.app_role)) AND public.can_manage_project(project_id));
CREATE POLICY "Line managers remove members from non-shared projects" ON public.project_members
  FOR DELETE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'line_manager'::public.app_role)) AND public.can_manage_project(project_id));

CREATE POLICY "Line managers view project organizations" ON public.project_organizations
  FOR SELECT TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'line_manager'::public.app_role)));
CREATE POLICY "Line managers add organizations to non-shared projects" ON public.project_organizations
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'line_manager'::public.app_role)) AND public.can_manage_project(project_id));
CREATE POLICY "Line managers remove organizations from non-shared projects" ON public.project_organizations
  FOR DELETE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'line_manager'::public.app_role)) AND public.can_manage_project(project_id));

CREATE POLICY "Line managers view project managers" ON public.project_managers
  FOR SELECT TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'line_manager'::public.app_role)));
CREATE POLICY "Line managers add managers to non-shared projects" ON public.project_managers
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'line_manager'::public.app_role)) AND public.can_manage_project(project_id));
CREATE POLICY "Line managers remove managers from non-shared projects" ON public.project_managers
  FOR DELETE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'line_manager'::public.app_role)) AND public.can_manage_project(project_id));

-- Customer names (never contact details) for those who maintain projects.
CREATE OR REPLACE FUNCTION public.get_customers_basic()
RETURNS TABLE(id uuid, name text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT c.id, c.name
  FROM public.customers c
  WHERE auth.uid() IS NOT NULL
    AND (public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.has_role(auth.uid(), 'line_manager'::public.app_role))
  ORDER BY c.name;
$function$;

-- People who can be chosen as project members or project managers.
CREATE FUNCTION public.project_assignable_users()
RETURNS TABLE(id uuid, full_name text, email text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT p.id, p.full_name, p.email
  FROM public.profiles p
  WHERE public.has_role(auth.uid(), 'admin'::public.app_role)
     OR public.has_role(auth.uid(), 'line_manager'::public.app_role)
  ORDER BY p.full_name NULLS LAST, p.id;
$function$;
REVOKE EXECUTE ON FUNCTION public.project_assignable_users() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.project_assignable_users() TO authenticated, service_role;

-- Budget follow-up in the project list: totals per project only, never individual rows.
CREATE FUNCTION public.project_budget_usage(_project_ids uuid[])
RETURNS TABLE(project_id uuid, total_hours numeric)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT te.project_id, COALESCE(sum(te.hours), 0)
  FROM public.time_entries te
  WHERE te.project_id = ANY(_project_ids)
    AND te.is_absence = false
    AND (public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.has_role(auth.uid(), 'line_manager'::public.app_role))
  GROUP BY te.project_id
$function$;
REVOKE EXECUTE ON FUNCTION public.project_budget_usage(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.project_budget_usage(uuid[]) TO authenticated, service_role;