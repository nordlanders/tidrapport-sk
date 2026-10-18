CREATE OR REPLACE FUNCTION public.can_view_project(_project_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.projects p WHERE p.id = _project_id AND p.is_public)
    OR public.has_role(_user_id, 'admin'::app_role)
    OR public.has_role(_user_id, 'approver'::app_role)
    OR public.is_project_member(_project_id, _user_id)
    OR EXISTS (SELECT 1 FROM public.time_entries t WHERE t.project_id = _project_id AND t.user_id = _user_id)
    OR EXISTS (SELECT 1 FROM public.timesheet_templates s WHERE s.project_id = _project_id AND s.user_id = _user_id)
$$;

DROP POLICY "Authenticated can view projects" ON public.projects;
CREATE POLICY "Users view accessible projects" ON public.projects FOR SELECT TO authenticated
  USING (public.can_view_project(id, auth.uid()));

DROP POLICY "Authenticated can view activity_projects" ON public.activity_projects;
CREATE POLICY "Users view accessible activity_projects" ON public.activity_projects FOR SELECT TO authenticated
  USING (public.can_view_project(project_id, auth.uid()));

DROP POLICY "Authenticated can view approver organizations" ON public.approver_organizations;
CREATE POLICY "Approvers view own organizations" ON public.approver_organizations FOR SELECT TO authenticated
  USING (approver_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role));