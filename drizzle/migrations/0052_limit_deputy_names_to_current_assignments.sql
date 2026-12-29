CREATE OR REPLACE FUNCTION public.get_users_display(_ids uuid[])
RETURNS TABLE(id uuid, full_name text, email text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT p.id, p.full_name, CASE WHEN v.readable THEN p.email END
  FROM public.profiles p
  CROSS JOIN LATERAL (
    SELECT COALESCE(
      auth.role() = 'service_role'
      OR p.id = auth.uid()
      OR public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.has_role(auth.uid(), 'approver'::public.app_role)
      OR public.approver_can_access_user(auth.uid(), p.id), false) AS readable
  ) v
  WHERE p.id = ANY(_ids)
    AND (
      v.readable
      OR (
        auth.uid() IS NOT NULL
        AND (
          -- Ended assignments and lost manager roles reveal nothing. A paused assignment is
          -- withdrawn for the deputy, but the manager who owns it can still see and resume it.
          EXISTS (
            SELECT 1 FROM public.approver_delegations d
            WHERE (
                (d.delegator_id = auth.uid() AND d.delegate_id = p.id)
                OR (d.delegate_id = auth.uid() AND d.delegator_id = p.id AND d.is_active)
              )
              AND d.ends_on >= (now() AT TIME ZONE 'Europe/Stockholm')::date
              AND EXISTS (
                SELECT 1 FROM public.user_roles r
                WHERE r.user_id = d.delegator_id
                  AND r.role IN ('approver'::public.app_role, 'line_manager'::public.app_role)
              )
          )
          OR EXISTS (
            SELECT 1 FROM public.time_entries te
            WHERE te.user_id = auth.uid() AND te.reviewed_by = p.id
          )
          OR EXISTS (
            SELECT 1 FROM public.timesheet_comments c
            JOIN public.time_entries te ON te.id = c.time_entry_id
            WHERE te.user_id = auth.uid() AND c.author_id = p.id
          )
          OR EXISTS (
            SELECT 1 FROM public.project_managers pm
            JOIN public.time_entries te ON te.project_id = pm.project_id
            WHERE pm.user_id = auth.uid() AND te.user_id = p.id AND te.is_absence = false
          )
        )
      )
    )
$$;