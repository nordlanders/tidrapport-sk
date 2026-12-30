-- Project members read only their own membership; staffing lists stay with administrators, approvers and line managers.
ALTER POLICY "Members and admins view project members" ON public.project_members
  USING (
    (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
    OR (SELECT public.has_role((SELECT auth.uid()), 'approver'::public.app_role))
    OR user_id = (SELECT auth.uid())
  );