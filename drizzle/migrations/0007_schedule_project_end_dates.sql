CREATE OR REPLACE FUNCTION public.set_project_lifecycle_dates()
RETURNS trigger LANGUAGE plpgsql SET search_path TO public AS $$
DECLARE today date := (now() AT TIME ZONE 'Europe/Stockholm')::date;
BEGIN
  IF TG_OP = 'INSERT' THEN NEW.created_at := now();
  ELSE NEW.created_at := OLD.created_at; END IF;
  IF NEW.ended_on IS NOT NULL THEN
    NEW.active := NEW.ended_on > today;
  ELSIF NOT NEW.active THEN
    NEW.ended_on := today;
  END IF;
  RETURN NEW;
END;
$$;
CREATE VIEW public.active_projects WITH (security_invoker = true) AS
SELECT * FROM public.projects
WHERE active AND (ended_on IS NULL OR ended_on > (now() AT TIME ZONE 'Europe/Stockholm')::date);
GRANT SELECT ON public.active_projects TO authenticated, service_role;
COMMENT ON VIEW public.active_projects IS 'Currently active projects; planned end dates take effect at midnight in Stockholm without a scheduled job. Underlying project access policies apply.';