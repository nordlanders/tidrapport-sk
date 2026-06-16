
DROP POLICY IF EXISTS "Authenticated users can view profiles" ON public.profiles;
CREATE POLICY "Users view own profile or staff view all"
  ON public.profiles FOR SELECT TO authenticated
  USING (
    auth.uid() = id
    OR public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'approver'::app_role)
  );

CREATE OR REPLACE FUNCTION public.get_users_display(_ids uuid[])
RETURNS TABLE (id uuid, full_name text, email text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.id, p.full_name, p.email FROM public.profiles p WHERE p.id = ANY(_ids);
$$;
REVOKE EXECUTE ON FUNCTION public.get_users_display(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_users_display(uuid[]) TO authenticated;

REVOKE SELECT ON public.customers FROM anon, authenticated;
GRANT SELECT (id, name, created_at, updated_at) ON public.customers TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_get_customers()
RETURNS SETOF public.customers
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT c.* FROM public.customers c
  WHERE public.has_role(auth.uid(), 'admin'::app_role)
  ORDER BY c.name;
$$;
REVOKE EXECUTE ON FUNCTION public.admin_get_customers() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_get_customers() TO authenticated;

DROP POLICY IF EXISTS "Authenticated can view project members" ON public.project_members;
CREATE POLICY "Members and admins view project members"
  ON public.project_members FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'approver'::app_role)
    OR user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.project_members pm
      WHERE pm.project_id = project_members.project_id
        AND pm.user_id = auth.uid()
    )
  );

CREATE POLICY "Users view own entry history"
  ON public.time_entry_history FOR SELECT TO authenticated
  USING (auth.uid() = entry_owner_id);

DROP POLICY IF EXISTS "Users insert own entries" ON public.time_entries;
DROP POLICY IF EXISTS "Users update own non-approved entries" ON public.time_entries;

CREATE POLICY "Users insert own entries"
  ON public.time_entries FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND (
      is_absence = true
      OR project_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.project_members pm
        WHERE pm.project_id = time_entries.project_id AND pm.user_id = auth.uid()
      )
      OR EXISTS (
        SELECT 1 FROM public.projects p
        WHERE p.id = time_entries.project_id AND p.is_public = true
      )
    )
  );

CREATE POLICY "Users update own non-approved entries"
  ON public.time_entries FOR UPDATE TO authenticated
  USING (auth.uid() = user_id AND status <> 'approved'::entry_status)
  WITH CHECK (
    auth.uid() = user_id
    AND (
      is_absence = true
      OR project_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.project_members pm
        WHERE pm.project_id = time_entries.project_id AND pm.user_id = auth.uid()
      )
      OR EXISTS (
        SELECT 1 FROM public.projects p
        WHERE p.id = time_entries.project_id AND p.is_public = true
      )
    )
  );

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.log_time_entry_change() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated;
