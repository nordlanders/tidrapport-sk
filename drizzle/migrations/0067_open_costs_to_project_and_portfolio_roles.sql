CREATE OR REPLACE FUNCTION public.project_costs(_project_ids uuid[], _from date DEFAULT NULL, _to date DEFAULT NULL, _status public.entry_status DEFAULT NULL)
RETURNS TABLE(project_id uuid, employment_type text, hours numeric, cost numeric, unpriced_hours numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT e.project_id, e.employment_type, sum(e.hours), COALESCE(sum(e.amount), 0),
    COALESCE(sum(e.hours) FILTER (WHERE e.amount IS NULL), 0)
  FROM public.priced_time_entries e
  -- Projects the caller may not follow up are left out of the result.
  WHERE e.project_id IN (
      SELECT requested.id FROM unnest(_project_ids) AS requested(id)
      WHERE (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
        OR public.is_project_manager(requested.id, (SELECT auth.uid())))
    AND (_from IS NULL OR e.entry_date >= _from)
    AND (_to IS NULL OR e.entry_date <= _to)
    AND (_status IS NULL OR e.status = _status)
  GROUP BY e.project_id, e.employment_type
$$;

-- Totals only, without dates or categories, so portfolio roles cannot single out anyone's time.
CREATE FUNCTION public.portfolio_costs()
RETURNS TABLE(project_id uuid, cost numeric, unpriced_hours numeric)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT COALESCE(public.can_view_portfolio((SELECT auth.uid())), false) THEN
    RAISE EXCEPTION 'Portfolio access denied' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT p.id, COALESCE(sum(e.amount), 0), COALESCE(sum(e.hours) FILTER (WHERE e.amount IS NULL), 0)
  FROM public.projects p
  JOIN public.priced_time_entries e ON e.project_id = p.id
  WHERE p.project_type = 'development'
  GROUP BY p.id
  ORDER BY p.id;
END;
$$;
REVOKE ALL ON FUNCTION public.portfolio_costs() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.portfolio_costs() TO authenticated, service_role;