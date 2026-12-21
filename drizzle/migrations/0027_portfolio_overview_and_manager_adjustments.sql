CREATE OR REPLACE FUNCTION public.can_view_portfolio(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT public.has_role(_user_id, 'admin'::public.app_role)
    OR public.has_role(_user_id, 'line_manager'::public.app_role)
    OR public.has_role(_user_id, 'portfolio_manager'::public.app_role)
$$;

REVOKE ALL ON FUNCTION public.can_view_portfolio(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_view_portfolio(uuid) TO authenticated;

-- Portfolio overview: totals per project only, never individual time entries or absence.
CREATE OR REPLACE FUNCTION public.project_portfolio()
RETURNS TABLE(
  project_id uuid,
  name text,
  project_type text,
  active boolean,
  ended_on date,
  customer_name text,
  is_capex boolean,
  economic_project_number text,
  opex_project_number text,
  pob_number text,
  linked_entity_type text,
  object_number text,
  budget_hours numeric,
  total_hours numeric,
  month_hours numeric,
  manager_names text[]
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  month_start date := date_trunc('month', (now() AT TIME ZONE 'Europe/Stockholm'))::date;
BEGIN
  IF auth.uid() IS NULL OR NOT public.can_view_portfolio(auth.uid()) THEN
    RAISE EXCEPTION 'Portfolio access denied' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    p.id,
    p.name,
    p.project_type,
    p.active,
    p.ended_on,
    c.name,
    p.is_capex,
    p.economic_project_number,
    p.opex_project_number,
    p.pob_number,
    p.linked_entity_type,
    p.object_number,
    p.budget_hours,
    COALESCE(h.total_hours, 0),
    COALESCE(h.month_hours, 0),
    COALESCE(m.names, ARRAY[]::text[])
  FROM public.projects p
  LEFT JOIN public.customers c ON c.id = p.customer_id
  LEFT JOIN LATERAL (
    SELECT sum(te.hours) AS total_hours,
           sum(te.hours) FILTER (WHERE te.entry_date >= month_start) AS month_hours
    FROM public.time_entries te
    WHERE te.project_id = p.id AND te.is_absence = false
  ) h ON true
  LEFT JOIN LATERAL (
    SELECT array_agg(COALESCE(NULLIF(pr.full_name, ''), pr.email) ORDER BY COALESCE(NULLIF(pr.full_name, ''), pr.email)) AS names
    FROM public.project_managers pm
    JOIN public.profiles pr ON pr.id = pm.user_id
    WHERE pm.project_id = p.id
  ) m ON true
  ORDER BY p.name, p.id;
END;
$$;

REVOKE ALL ON FUNCTION public.project_portfolio() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.project_portfolio() TO authenticated;

-- Line managers may adjust time reports for the people they approve for, never their own.
CREATE POLICY "Line managers insert org entries" ON public.time_entries
FOR INSERT TO authenticated
WITH CHECK (
  (SELECT public.has_role((SELECT auth.uid()), 'line_manager'::public.app_role))
  AND user_id <> (SELECT auth.uid())
  AND public.approver_can_access_user((SELECT auth.uid()), user_id)
);

CREATE POLICY "Line managers delete org entries" ON public.time_entries
FOR DELETE TO authenticated
USING (
  (SELECT public.has_role((SELECT auth.uid()), 'line_manager'::public.app_role))
  AND user_id <> (SELECT auth.uid())
  AND public.approver_can_access_user((SELECT auth.uid()), user_id)
);