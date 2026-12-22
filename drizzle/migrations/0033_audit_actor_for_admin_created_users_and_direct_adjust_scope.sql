-- Accounts created by verified server code carry the calling administrator in app metadata,
-- which clients cannot set; the signup trigger hands it to the audit log for this transaction only.
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  user_count INTEGER;
  creator text := NEW.raw_app_meta_data ->> 'audit_actor';
BEGIN
  IF creator ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    PERFORM set_config('app.audit_actor', creator, true);
  END IF;

  INSERT INTO public.profiles (id, email, full_name)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email));

  SELECT COUNT(*) INTO user_count FROM public.profiles;

  IF user_count = 1 THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin');
  ELSE
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'employee');
  END IF;

  PERFORM set_config('app.audit_actor', '', true);
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.audit_actor_id()
 RETURNS uuid
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
DECLARE
  candidate text;
BEGIN
  IF auth.uid() IS NOT NULL THEN
    RETURN auth.uid();
  END IF;
  IF auth.role() = 'service_role' THEN
    candidate := NULLIF(current_setting('request.headers', true), '')::json ->> 'x-audit-actor';
  ELSE
    -- Set only by the signup trigger, from app metadata written by verified server code.
    candidate := NULLIF(current_setting('app.audit_actor', true), '');
  END IF;
  IF candidate ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RETURN candidate::uuid;
  END IF;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END;
$function$;

-- Deputies review and approve only: adding and deleting other people's entries follows the line manager's own scope.
CREATE FUNCTION public.manager_can_adjust_user(_manager uuid, _user uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT COALESCE(
    (_manager = auth.uid() OR auth.role() = 'service_role')
    AND public.has_role(_manager, 'line_manager'::public.app_role)
    AND public.direct_approval_scope(_manager, _user), false)
$function$;
REVOKE EXECUTE ON FUNCTION public.manager_can_adjust_user(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.manager_can_adjust_user(uuid, uuid) TO authenticated, service_role;

DROP POLICY "Line managers insert org entries" ON public.time_entries;
CREATE POLICY "Line managers insert org entries" ON public.time_entries
  FOR INSERT TO authenticated
  WITH CHECK (user_id <> (SELECT auth.uid()) AND public.manager_can_adjust_user((SELECT auth.uid()), user_id));
DROP POLICY "Line managers delete org entries" ON public.time_entries;
CREATE POLICY "Line managers delete org entries" ON public.time_entries
  FOR DELETE TO authenticated
  USING (user_id <> (SELECT auth.uid()) AND public.manager_can_adjust_user((SELECT auth.uid()), user_id));