CREATE OR REPLACE FUNCTION public.password_change_pending()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT p.must_change_password FROM public.profiles p WHERE p.id = auth.uid()),
    false
  );
$$;

REVOKE EXECUTE ON FUNCTION public.password_change_pending() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.password_change_pending() TO authenticated, service_role;

-- Restrictive policies: combined with AND on top of the existing permissive ones.
CREATE POLICY "Password change required before insert" ON public.time_entries
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (NOT (SELECT public.password_change_pending()));
CREATE POLICY "Password change required before update" ON public.time_entries
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (NOT (SELECT public.password_change_pending()))
  WITH CHECK (NOT (SELECT public.password_change_pending()));
CREATE POLICY "Password change required before delete" ON public.time_entries
  AS RESTRICTIVE FOR DELETE TO authenticated
  USING (NOT (SELECT public.password_change_pending()));

CREATE POLICY "Password change required before insert" ON public.timesheet_comments
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (NOT (SELECT public.password_change_pending()));
CREATE POLICY "Password change required before update" ON public.timesheet_comments
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (NOT (SELECT public.password_change_pending()))
  WITH CHECK (NOT (SELECT public.password_change_pending()));
CREATE POLICY "Password change required before delete" ON public.timesheet_comments
  AS RESTRICTIVE FOR DELETE TO authenticated
  USING (NOT (SELECT public.password_change_pending()));

CREATE POLICY "Password change required before insert" ON public.time_row_notes
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (NOT (SELECT public.password_change_pending()));
CREATE POLICY "Password change required before update" ON public.time_row_notes
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (NOT (SELECT public.password_change_pending()))
  WITH CHECK (NOT (SELECT public.password_change_pending()));
CREATE POLICY "Password change required before delete" ON public.time_row_notes
  AS RESTRICTIVE FOR DELETE TO authenticated
  USING (NOT (SELECT public.password_change_pending()));

CREATE POLICY "Password change required before insert" ON public.timesheet_templates
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (NOT (SELECT public.password_change_pending()));
CREATE POLICY "Password change required before update" ON public.timesheet_templates
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (NOT (SELECT public.password_change_pending()))
  WITH CHECK (NOT (SELECT public.password_change_pending()));
CREATE POLICY "Password change required before delete" ON public.timesheet_templates
  AS RESTRICTIVE FOR DELETE TO authenticated
  USING (NOT (SELECT public.password_change_pending()));