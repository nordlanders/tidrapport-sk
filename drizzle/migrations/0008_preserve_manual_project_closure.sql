CREATE OR REPLACE FUNCTION public.set_project_lifecycle_dates()
RETURNS trigger LANGUAGE plpgsql SET search_path TO public AS $$
DECLARE today date := (now() AT TIME ZONE 'Europe/Stockholm')::date;
BEGIN
  IF TG_OP = 'INSERT' THEN NEW.created_at := now();
  ELSE
    NEW.created_at := OLD.created_at;
    IF OLD.active AND NOT NEW.active AND NEW.ended_on IS NOT DISTINCT FROM OLD.ended_on THEN
      NEW.ended_on := today;
    END IF;
  END IF;
  IF NEW.ended_on IS NOT NULL THEN NEW.active := NEW.ended_on > today;
  ELSIF NOT NEW.active THEN NEW.ended_on := today;
  END IF;
  RETURN NEW;
END;
$$;
UPDATE public.projects SET active = true WHERE NOT active AND ended_on > (now() AT TIME ZONE 'Europe/Stockholm')::date;