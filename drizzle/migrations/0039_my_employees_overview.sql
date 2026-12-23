CREATE INDEX IF NOT EXISTS time_entry_history_owner_created_idx
  ON public.time_entry_history (entry_owner_id, created_at DESC);

-- The people a manager is responsible for, with their latest sign-in and the latest time they registered time themselves.
CREATE OR REPLACE FUNCTION public.my_employees()
RETURNS TABLE(
  id uuid,
  full_name text,
  email text,
  organization_name text,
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
  LEFT JOIN auth.users u ON u.id = p.id
  WHERE auth.uid() IS NOT NULL
    AND p.id <> auth.uid()
    AND (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.direct_approval_scope(auth.uid(), p.id)
    )
  ORDER BY COALESCE(NULLIF(btrim(p.full_name), ''), p.email), p.id
$function$;
REVOKE ALL ON FUNCTION public.my_employees() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_employees() TO authenticated, service_role;