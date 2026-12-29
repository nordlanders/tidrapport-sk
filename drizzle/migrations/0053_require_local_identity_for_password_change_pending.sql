CREATE OR REPLACE FUNCTION public.password_change_pending()
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $function$
  SELECT COALESCE(
    (SELECT p.must_change_password FROM public.profiles p WHERE p.id = auth.uid()),
    false
  ) AND EXISTS (
    SELECT 1 FROM auth.identities i
    WHERE i.user_id = auth.uid() AND i.provider = 'email'
  );
$function$;
REVOKE EXECUTE ON FUNCTION public.password_change_pending() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.password_change_pending() TO authenticated, service_role;