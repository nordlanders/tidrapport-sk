
CREATE OR REPLACE FUNCTION public.is_project_member(_project_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.project_members
    WHERE project_id = _project_id AND user_id = _user_id
  )
$$;

REVOKE EXECUTE ON FUNCTION public.is_project_member(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_project_member(uuid, uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "Members and admins view project members" ON public.project_members;
CREATE POLICY "Members and admins view project members"
ON public.project_members
FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'approver'::app_role)
  OR user_id = auth.uid()
  OR public.is_project_member(project_id, auth.uid())
);

DROP POLICY IF EXISTS "Users insert own entries" ON public.time_entries;
CREATE POLICY "Users insert own entries"
ON public.time_entries
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = user_id
  AND (
    is_absence = true
    OR project_id IS NULL
    OR public.is_project_member(project_id, auth.uid())
    OR EXISTS (SELECT 1 FROM public.projects p WHERE p.id = time_entries.project_id AND p.is_public = true)
  )
);

DROP POLICY IF EXISTS "Users update own non-approved entries" ON public.time_entries;
CREATE POLICY "Users update own non-approved entries"
ON public.time_entries
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id AND status <> 'approved'::entry_status)
WITH CHECK (
  auth.uid() = user_id
  AND (
    is_absence = true
    OR project_id IS NULL
    OR public.is_project_member(project_id, auth.uid())
    OR EXISTS (SELECT 1 FROM public.projects p WHERE p.id = time_entries.project_id AND p.is_public = true)
  )
);
