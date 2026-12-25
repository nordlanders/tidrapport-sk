CREATE OR REPLACE FUNCTION public.prevent_self_org_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.organization_id IS DISTINCT FROM OLD.organization_id THEN
    -- The service role is used only by server functions that have verified an administrator.
    IF NOT (COALESCE(auth.role(), '') = 'service_role'
            OR COALESCE(public.has_role(auth.uid(), 'admin'::app_role), false)) THEN
      RAISE EXCEPTION 'Endast admin kan ändra organisation för en användare';
    END IF;
    IF NEW.organization_id IS NOT NULL THEN
      NEW.requested_organization_id := NULL;
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;