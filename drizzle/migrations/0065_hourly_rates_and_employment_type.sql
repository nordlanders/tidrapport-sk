ALTER TABLE public.profiles ADD COLUMN employment_type text NOT NULL DEFAULT 'employee'
  CONSTRAINT profiles_employment_type_check CHECK (employment_type IN ('employee', 'consultant'));
GRANT SELECT (employment_type) ON public.profiles TO authenticated;

CREATE FUNCTION public.guard_employment_type_change() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  -- Verified server functions run under another role; everyone else must be an administrator.
  IF NEW.employment_type IS DISTINCT FROM OLD.employment_type
     AND current_user IN ('authenticated', 'anon')
     AND NOT COALESCE(public.has_role(auth.uid(), 'admin'::public.app_role), false) THEN
    RAISE EXCEPTION 'Endast administratörer kan ändra om en användare är anställd eller konsult' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_employment_type_change() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER profiles_guard_employment_type BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_employment_type_change();

CREATE TABLE public.hourly_rates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employment_type text NOT NULL UNIQUE CHECK (employment_type IN ('employee', 'consultant')),
  name text NOT NULL,
  hourly_rate numeric(8,2) CHECK (hourly_rate > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
COMMENT ON COLUMN public.hourly_rates.hourly_rate IS 'Swedish kronor per hour; NULL means no rate is set.';
REVOKE ALL ON public.hourly_rates FROM anon, authenticated;
GRANT SELECT ON public.hourly_rates TO authenticated;
GRANT UPDATE (hourly_rate) ON public.hourly_rates TO authenticated;
GRANT ALL ON public.hourly_rates TO service_role;
ALTER TABLE public.hourly_rates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins view hourly rates" ON public.hourly_rates FOR SELECT TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins update hourly rates" ON public.hourly_rates FOR UPDATE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
INSERT INTO public.hourly_rates (employment_type, name) VALUES ('employee', 'Anställd'), ('consultant', 'Konsult');
CREATE TRIGGER hourly_rates_updated BEFORE UPDATE ON public.hourly_rates
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER audit_hourly_rates AFTER UPDATE ON public.hourly_rates
  FOR EACH ROW EXECUTE FUNCTION public.log_admin_change('hourly_rate');