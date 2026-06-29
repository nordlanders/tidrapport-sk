
-- Prevent non-admins from changing their own organization_id
CREATE OR REPLACE FUNCTION public.prevent_self_org_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.organization_id IS DISTINCT FROM OLD.organization_id
     AND NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Endast admin kan ändra organisation för en användare';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_prevent_self_org_change ON public.profiles;
CREATE TRIGGER profiles_prevent_self_org_change
BEFORE UPDATE OF organization_id ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.prevent_self_org_change();
