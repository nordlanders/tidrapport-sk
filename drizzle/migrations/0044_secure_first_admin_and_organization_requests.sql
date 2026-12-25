-- 1. New accounts never receive the administrator role automatically.
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  creator text := NEW.raw_app_meta_data ->> 'audit_actor';
BEGIN
  IF creator ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    PERFORM set_config('app.audit_actor', creator, true);
  END IF;

  INSERT INTO public.profiles (id, email, full_name)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email));

  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'employee');

  PERFORM set_config('app.audit_actor', '', true);
  RETURN NEW;
END;
$function$;

-- 2. A self-chosen organization is only a request until an administrator confirms it.
ALTER TABLE public.profiles
  ADD COLUMN requested_organization_id uuid REFERENCES public.organizations(id) ON DELETE SET NULL;

COMMENT ON COLUMN public.profiles.requested_organization_id IS
  'Organization the user asked for at first single sign-on. Grants nothing; an administrator confirms it by setting organization_id.';

CREATE INDEX profiles_requested_organization_id_idx
  ON public.profiles (requested_organization_id)
  WHERE requested_organization_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.prevent_self_org_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.organization_id IS DISTINCT FROM OLD.organization_id THEN
    IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
      RAISE EXCEPTION 'Endast admin kan ändra organisation för en användare';
    END IF;
    IF NEW.organization_id IS NOT NULL THEN
      NEW.requested_organization_id := NULL;
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.guard_organization_request()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.requested_organization_id IS DISTINCT FROM OLD.requested_organization_id
     AND NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    IF auth.uid() = NEW.id
       AND OLD.requested_organization_id IS NULL
       AND NEW.requested_organization_id IS NOT NULL
       AND OLD.organization_id IS NULL
       AND NEW.organization_id IS NULL
       AND NOT EXISTS (
         SELECT 1 FROM public.user_roles r
         WHERE r.user_id = NEW.id AND r.role = 'line_manager'::public.app_role
       )
       AND EXISTS (
         SELECT 1 FROM auth.users u
         WHERE u.id = NEW.id AND COALESCE(u.raw_app_meta_data ->> 'provider', 'email') <> 'email'
       ) THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'Önskad organisation kan bara anges en gång av en ny användare med SSO-inloggning';
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.guard_organization_request() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER profiles_guard_organization_request
  BEFORE UPDATE OF requested_organization_id ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_organization_request();

-- 3. Show the requested organization by name in the audit log.
CREATE OR REPLACE FUNCTION public.audit_display(_field text, _value jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
DECLARE
  ref uuid;
  label text;
BEGIN
  IF _value IS NULL OR jsonb_typeof(_value) = 'null' THEN
    RETURN 'null'::jsonb;
  END IF;
  IF jsonb_typeof(_value) <> 'string'
     OR (_value #>> '{}') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RETURN _value;
  END IF;
  ref := (_value #>> '{}')::uuid;
  IF _field IN ('user_id', 'approver_id', 'delegator_id', 'delegate_id', 'created_by', 'manager_id') THEN
    SELECT COALESCE(NULLIF(btrim(p.full_name), ''), p.email) INTO label FROM public.profiles p WHERE p.id = ref;
  ELSIF _field IN ('organization_id', 'parent_id', 'requested_organization_id') THEN
    SELECT o.name INTO label FROM public.organizations o WHERE o.id = ref;
  ELSIF _field = 'team_id' THEN
    SELECT t.name INTO label FROM public.teams t WHERE t.id = ref;
  ELSIF _field = 'customer_id' THEN
    SELECT c.name INTO label FROM public.customers c WHERE c.id = ref;
  ELSIF _field = 'project_id' THEN
    SELECT p.name INTO label FROM public.projects p WHERE p.id = ref;
  ELSIF _field = 'activity_id' THEN
    SELECT a.name INTO label FROM public.activities a WHERE a.id = ref;
  ELSE
    RETURN _value;
  END IF;
  RETURN to_jsonb(COALESCE(label, 'Borttagen post'));
END;
$function$;