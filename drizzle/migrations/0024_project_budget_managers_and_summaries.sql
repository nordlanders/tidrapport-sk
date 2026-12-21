ALTER TABLE public.projects ADD COLUMN budget_hours numeric;
ALTER TABLE public.projects ADD CONSTRAINT projects_budget_hours_check CHECK (budget_hours IS NULL OR budget_hours > 0);

CREATE TABLE public.project_managers (
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (project_id, user_id)
);
CREATE INDEX project_managers_user_id_idx ON public.project_managers (user_id, project_id);
GRANT SELECT, INSERT, DELETE ON public.project_managers TO authenticated;
GRANT ALL ON public.project_managers TO service_role;
ALTER TABLE public.project_managers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins and own assignments view project managers" ON public.project_managers
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins add project managers" ON public.project_managers
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins remove project managers" ON public.project_managers
  FOR DELETE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

-- Project managers follow current assignments only: removing one revokes access immediately.
CREATE OR REPLACE FUNCTION public.is_project_manager(_project_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.project_managers
    WHERE project_id = _project_id AND user_id = _user_id
  )
$function$;
REVOKE EXECUTE ON FUNCTION public.is_project_manager(uuid, uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_project_manager(uuid, uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.can_view_project(_project_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  -- Access follows current state only: removing a member, an organization or a project manager revokes visibility immediately.
  SELECT EXISTS (SELECT 1 FROM public.projects p WHERE p.id = _project_id AND p.is_public)
    OR public.has_role(_user_id, 'admin'::public.app_role)
    OR public.has_role(_user_id, 'approver'::public.app_role)
    OR public.has_role(_user_id, 'line_manager'::public.app_role)
    OR public.is_project_member(_project_id, _user_id)
    OR public.is_project_manager(_project_id, _user_id)
    OR public.project_open_to_user(_project_id, _user_id)
$function$;

-- Read-only follow-up: project managers see project time, never absence, and get no write access.
CREATE POLICY "Project managers view project entries" ON public.time_entries
  FOR SELECT TO authenticated
  USING (
    is_absence = false
    AND project_id IN (
      SELECT pm.project_id FROM public.project_managers pm WHERE pm.user_id = (SELECT auth.uid())
    )
  );

CREATE OR REPLACE FUNCTION public.project_hours_summary(_project_ids uuid[])
RETURNS TABLE(project_id uuid, total_hours numeric, approved_hours numeric, submitted_hours numeric, draft_hours numeric, returned_hours numeric)
LANGUAGE sql
STABLE
SET search_path TO ''
AS $function$
  SELECT te.project_id,
    COALESCE(sum(te.hours), 0),
    COALESCE(sum(te.hours) FILTER (WHERE te.status = 'approved'), 0),
    COALESCE(sum(te.hours) FILTER (WHERE te.status = 'submitted'), 0),
    COALESCE(sum(te.hours) FILTER (WHERE te.status = 'draft'), 0),
    COALESCE(sum(te.hours) FILTER (WHERE te.status = 'returned'), 0)
  FROM public.time_entries te
  WHERE te.project_id = ANY(_project_ids) AND te.is_absence = false
  GROUP BY te.project_id
$function$;
REVOKE EXECUTE ON FUNCTION public.project_hours_summary(uuid[]) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.project_hours_summary(uuid[]) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.absence_summary(_user_id uuid, _from date, _to date)
RETURNS TABLE(absence_reason_id uuid, reason_name text, total_hours numeric, approved_hours numeric)
LANGUAGE sql
STABLE
SET search_path TO ''
AS $function$
  SELECT te.absence_reason_id,
    COALESCE(ar.name, 'Frånvaro'),
    COALESCE(sum(te.hours), 0),
    COALESCE(sum(te.hours) FILTER (WHERE te.status = 'approved'), 0)
  FROM public.time_entries te
  LEFT JOIN public.absence_reasons ar ON ar.id = te.absence_reason_id
  WHERE te.user_id = _user_id AND te.is_absence = true AND te.hours > 0
    AND te.entry_date BETWEEN _from AND _to
  GROUP BY te.absence_reason_id, ar.name
$function$;
REVOKE EXECUTE ON FUNCTION public.absence_summary(uuid, date, date) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.absence_summary(uuid, date, date) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.my_unsubmitted_weeks()
RETURNS TABLE(week_start date, total_hours numeric)
LANGUAGE sql
STABLE
SET search_path TO ''
AS $function$
  SELECT date_trunc('week', te.entry_date::timestamp)::date, sum(te.hours)
  FROM public.time_entries te
  WHERE te.user_id = (SELECT auth.uid()) AND te.status = 'draft' AND te.hours > 0
    AND te.entry_date < date_trunc('week', (now() AT TIME ZONE 'Europe/Stockholm'))::date
  GROUP BY 1
  ORDER BY 1
$function$;
REVOKE EXECUTE ON FUNCTION public.my_unsubmitted_weeks() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.my_unsubmitted_weeks() TO authenticated, service_role;