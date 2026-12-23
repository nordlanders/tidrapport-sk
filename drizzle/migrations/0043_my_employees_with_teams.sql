-- Add team membership without changing the existing function's return type.
CREATE FUNCTION public.my_employees_with_teams()
RETURNS TABLE(
  id uuid,
  full_name text,
  email text,
  organization_name text,
  team_name text,
  last_sign_in_at timestamptz,
  last_time_registered_at timestamptz
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT
    p.id,
    p.full_name,
    p.email,
    o.name,
    t.name,
    u.last_sign_in_at,
    (
      SELECT max(h.created_at)
      FROM public.time_entry_history h
      WHERE h.entry_owner_id = p.id
        AND h.changed_by = p.id
        AND h.action IN ('insert', 'update')
    )
  FROM public.profiles p
  LEFT JOIN public.organizations o ON o.id = p.organization_id
  LEFT JOIN public.teams t ON t.id = p.team_id
  LEFT JOIN auth.users u ON u.id = p.id
  WHERE (select auth.uid()) IS NOT NULL
    AND p.id <> (select auth.uid())
    AND (
      (select public.has_role((select auth.uid()), 'admin'::public.app_role))
      OR public.direct_approval_scope((select auth.uid()), p.id)
    )
  ORDER BY COALESCE(NULLIF(btrim(p.full_name), ''), p.email), p.id
$function$;

REVOKE ALL ON FUNCTION public.my_employees_with_teams() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_employees_with_teams() TO authenticated, service_role;
COMMENT ON FUNCTION public.my_employees_with_teams() IS 'Mina anställda med teamtillhörighet; samma behörighetsomfattning som my_employees.';
COMMENT ON FUNCTION public.my_employees() IS 'DEPRECATED: replaced by my_employees_with_teams for the employee overview.';