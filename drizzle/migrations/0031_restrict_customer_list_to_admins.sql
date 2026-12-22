-- The customer register is admin-only (RLS on public.customers). This helper
-- bypassed that for every caller, including visitors who were not signed in.
CREATE OR REPLACE FUNCTION public.get_customers_basic()
RETURNS TABLE(id uuid, name text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT c.id, c.name
  FROM public.customers c
  WHERE auth.uid() IS NOT NULL
    AND public.has_role(auth.uid(), 'admin'::public.app_role)
  ORDER BY c.name;
$function$;

REVOKE ALL ON FUNCTION public.get_customers_basic() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_customers_basic() TO authenticated, service_role;

COMMENT ON FUNCTION public.get_customers_basic() IS
  'Returns customer id and name to administrators only; other callers get no rows. Not callable without sign-in.';