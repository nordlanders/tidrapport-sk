ALTER TABLE public.activity_types
  ADD COLUMN include_in_portfolio boolean NOT NULL DEFAULT true;

COMMENT ON COLUMN public.activity_types.include_in_portfolio IS 'Controls whether projects with this activity type are included in project_portfolio and portfolio_costs.';

CREATE OR REPLACE FUNCTION public.project_portfolio()
 RETURNS TABLE(project_id uuid, name text, project_type text, active boolean, ended_on date, customer_name text, is_capex boolean, economic_project_number text, opex_project_number text, pob_number text, linked_entity_type text, object_number text, budget_hours numeric, total_hours numeric, month_hours numeric, manager_names text[])
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  LEFT JOIN public.activity_types at ON at.id = p.activity_type_id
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
  -- New projects no longer have a project type; include every ordinary project.
  WHERE NOT p.is_object_project
    AND p.project_type IS DISTINCT FROM 'object'
    AND COALESCE(at.include_in_portfolio, true)
  ORDER BY p.name, p.id;
END;
$function$;

REVOKE ALL ON FUNCTION public.project_portfolio() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.project_portfolio() TO authenticated;

CREATE OR REPLACE FUNCTION public.portfolio_costs()
 RETURNS TABLE(project_id uuid, cost numeric, unpriced_hours numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF NOT COALESCE(public.can_view_portfolio((SELECT auth.uid())), false) THEN
    RAISE EXCEPTION 'Portfolio access denied' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT p.id, COALESCE(sum(e.amount), 0), COALESCE(sum(e.hours) FILTER (WHERE e.amount IS NULL), 0)
  FROM public.projects p
  LEFT JOIN public.activity_types at ON at.id = p.activity_type_id
  JOIN public.priced_time_entries e ON e.project_id = p.id
  WHERE NOT p.is_object_project
    AND p.project_type IS DISTINCT FROM 'object'
    AND COALESCE(at.include_in_portfolio, true)
  GROUP BY p.id
  ORDER BY p.id;
END;
$function$;

REVOKE ALL ON FUNCTION public.portfolio_costs() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.portfolio_costs() TO authenticated, service_role;