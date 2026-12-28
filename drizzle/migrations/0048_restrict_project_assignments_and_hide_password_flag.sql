-- Who may change a project's members, organizations and project managers.
CREATE OR REPLACE FUNCTION public.can_assign_project(_project_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT COALESCE(
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR (
      public.has_role(auth.uid(), 'line_manager'::public.app_role)
      AND public.can_manage_project(_project_id)
      AND (
        EXISTS (SELECT 1 FROM public.projects p WHERE p.id = _project_id AND p.created_by = auth.uid())
        OR EXISTS (SELECT 1 FROM public.project_managers pm WHERE pm.project_id = _project_id AND pm.user_id = auth.uid())
      )
    ), false)
$function$;

REVOKE ALL ON FUNCTION public.can_assign_project(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_assign_project(uuid) TO authenticated, service_role;

ALTER POLICY "Line managers add members to non-shared projects" ON public.project_members
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'line_manager'::public.app_role)) AND public.can_assign_project(project_id));
ALTER POLICY "Line managers remove members from non-shared projects" ON public.project_members
  USING ((SELECT public.has_role((SELECT auth.uid()), 'line_manager'::public.app_role)) AND public.can_assign_project(project_id));

ALTER POLICY "Line managers add organizations to non-shared projects" ON public.project_organizations
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'line_manager'::public.app_role)) AND public.can_assign_project(project_id));
ALTER POLICY "Line managers remove organizations from non-shared projects" ON public.project_organizations
  USING ((SELECT public.has_role((SELECT auth.uid()), 'line_manager'::public.app_role)) AND public.can_assign_project(project_id));

ALTER POLICY "Line managers add managers to non-shared projects" ON public.project_managers
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'line_manager'::public.app_role)) AND public.can_assign_project(project_id));
ALTER POLICY "Line managers remove managers from non-shared projects" ON public.project_managers
  USING ((SELECT public.has_role((SELECT auth.uid()), 'line_manager'::public.app_role)) AND public.can_assign_project(project_id));

-- The password-change flag is readable only through password_change_pending(), for the caller's own account.
REVOKE SELECT ON public.profiles FROM anon, authenticated;
GRANT SELECT (id, email, full_name, created_at, updated_at, organization_id, team_id, requested_organization_id)
  ON public.profiles TO authenticated;
REVOKE INSERT (must_change_password), UPDATE (must_change_password) ON public.profiles FROM anon, authenticated;