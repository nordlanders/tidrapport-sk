-- Approval scope: approvers act for their assigned organizations; line managers act for
-- their own organization by default plus any assigned organizations, never for themselves.
CREATE OR REPLACE FUNCTION public.approver_can_access_user(_approver uuid, _user uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT (
    public.has_role(_approver, 'approver'::public.app_role)
    AND EXISTS (
      SELECT 1
      FROM public.profiles p
      JOIN public.approver_organizations ao ON ao.organization_id = p.organization_id
      WHERE p.id = _user AND ao.approver_id = _approver
    )
  ) OR (
    public.has_role(_approver, 'line_manager'::public.app_role)
    AND _user <> _approver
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
$function$;

ALTER POLICY "Approvers view org entries" ON public.time_entries
  USING (public.approver_can_access_user(auth.uid(), user_id));

ALTER POLICY "Approvers update org entries" ON public.time_entries
  USING (public.approver_can_access_user(auth.uid(), user_id))
  WITH CHECK (public.approver_can_access_user(auth.uid(), user_id));

-- Line managers only read the people they approve for.
ALTER POLICY "Users view own profile or staff view all" ON public.profiles
  USING (
    auth.uid() = id
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'approver'::public.app_role)
    OR public.approver_can_access_user(auth.uid(), id)
  );

ALTER POLICY "Users manage own row notes" ON public.time_row_notes
  USING (
    auth.uid() = user_id
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'approver'::public.app_role)
    OR public.approver_can_access_user(auth.uid(), user_id)
  );

ALTER POLICY "Users view comments on accessible entries" ON public.timesheet_comments
  USING (
    EXISTS (
      SELECT 1 FROM public.time_entries te
      WHERE te.id = timesheet_comments.time_entry_id
        AND (
          te.user_id = auth.uid()
          OR public.has_role(auth.uid(), 'admin'::public.app_role)
          OR public.has_role(auth.uid(), 'approver'::public.app_role)
          OR public.approver_can_access_user(auth.uid(), te.user_id)
        )
    )
  );

CREATE OR REPLACE FUNCTION public.can_view_project(_project_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  -- Access follows current state only: removing a member revokes visibility immediately.
  SELECT EXISTS (SELECT 1 FROM public.projects p WHERE p.id = _project_id AND p.is_public)
    OR public.has_role(_user_id, 'admin'::public.app_role)
    OR public.has_role(_user_id, 'approver'::public.app_role)
    OR public.has_role(_user_id, 'line_manager'::public.app_role)
    OR public.is_project_member(_project_id, _user_id)
$function$;