CREATE FUNCTION public.project_portfolio_with_activity_types()
 RETURNS TABLE(project_id uuid, name text, project_type text, active boolean, ended_on date, customer_name text, is_capex boolean, economic_project_number text, opex_project_number text, pob_number text, linked_entity_type text, object_number text, budget_hours numeric, total_hours numeric, month_hours numeric, manager_names text[], activity_type text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT
    pp.project_id,
    pp.name,
    pp.project_type,
    pp.active,
    pp.ended_on,
    pp.customer_name,
    pp.is_capex,
    pp.economic_project_number,
    pp.opex_project_number,
    pp.pob_number,
    pp.linked_entity_type,
    pp.object_number,
    pp.budget_hours,
    pp.total_hours,
    pp.month_hours,
    pp.manager_names,
    CASE WHEN at.id IS NULL THEN NULL ELSE at.code || ' – ' || at.name END
  FROM public.project_portfolio() pp
  LEFT JOIN public.projects p ON p.id = pp.project_id
  LEFT JOIN public.activity_types at ON at.id = p.activity_type_id
  ORDER BY pp.name, pp.project_id;
$function$;

COMMENT ON FUNCTION public.project_portfolio_with_activity_types() IS 'Role-checked portfolio rows with activity type labels for display and filtering.';
REVOKE ALL ON FUNCTION public.project_portfolio_with_activity_types() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.project_portfolio_with_activity_types() TO authenticated;