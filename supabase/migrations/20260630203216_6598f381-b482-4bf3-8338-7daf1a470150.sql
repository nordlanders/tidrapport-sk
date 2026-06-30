CREATE OR REPLACE FUNCTION public.log_time_entry_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path = 'public'
AS $function$
DECLARE
  changed TEXT[] := ARRAY[]::TEXT[];
  old_json JSONB;
  new_json JSONB;
  old_project_name TEXT;
  old_activity_name TEXT;
  new_project_name TEXT;
  new_activity_name TEXT;
BEGIN
  IF TG_OP = 'INSERT' THEN
    new_json := to_jsonb(NEW);
    SELECT name INTO new_project_name FROM public.projects WHERE id = NEW.project_id;
    SELECT name INTO new_activity_name FROM public.activities WHERE id = NEW.activity_id;
    new_json := new_json || jsonb_build_object(
      'project_name', COALESCE(new_project_name, ''),
      'activity_name', COALESCE(new_activity_name, '')
    );
    INSERT INTO public.time_entry_history (
      time_entry_id, entry_owner_id, changed_by, action, entry_date, old_data, new_data, changed_fields
    ) VALUES (
      NEW.id, NEW.user_id, auth.uid(), 'insert', NEW.entry_date, NULL, new_json, NULL
    );
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    old_json := to_jsonb(OLD);
    new_json := to_jsonb(NEW);
    SELECT name INTO old_project_name FROM public.projects WHERE id = OLD.project_id;
    SELECT name INTO old_activity_name FROM public.activities WHERE id = OLD.activity_id;
    SELECT name INTO new_project_name FROM public.projects WHERE id = NEW.project_id;
    SELECT name INTO new_activity_name FROM public.activities WHERE id = NEW.activity_id;
    old_json := old_json || jsonb_build_object(
      'project_name', COALESCE(old_project_name, ''),
      'activity_name', COALESCE(old_activity_name, '')
    );
    new_json := new_json || jsonb_build_object(
      'project_name', COALESCE(new_project_name, ''),
      'activity_name', COALESCE(new_activity_name, '')
    );
    IF NEW.hours IS DISTINCT FROM OLD.hours THEN changed := array_append(changed, 'hours'); END IF;
    IF NEW.status IS DISTINCT FROM OLD.status THEN changed := array_append(changed, 'status'); END IF;
    IF NEW.project_id IS DISTINCT FROM OLD.project_id THEN changed := array_append(changed, 'project_id'); END IF;
    IF NEW.activity_id IS DISTINCT FROM OLD.activity_id THEN changed := array_append(changed, 'activity_id'); END IF;
    IF NEW.absence_reason_id IS DISTINCT FROM OLD.absence_reason_id THEN changed := array_append(changed, 'absence_reason_id'); END IF;
    IF NEW.is_absence IS DISTINCT FROM OLD.is_absence THEN changed := array_append(changed, 'is_absence'); END IF;
    IF NEW.time_type IS DISTINCT FROM OLD.time_type THEN changed := array_append(changed, 'time_type'); END IF;
    IF NEW.description IS DISTINCT FROM OLD.description THEN changed := array_append(changed, 'description'); END IF;
    IF NEW.entry_date IS DISTINCT FROM OLD.entry_date THEN changed := array_append(changed, 'entry_date'); END IF;
    IF NEW.start_time IS DISTINCT FROM OLD.start_time THEN changed := array_append(changed, 'start_time'); END IF;
    IF NEW.end_time IS DISTINCT FROM OLD.end_time THEN changed := array_append(changed, 'end_time'); END IF;
    IF array_length(changed, 1) IS NULL THEN
      RETURN NEW;
    END IF;
    INSERT INTO public.time_entry_history (
      time_entry_id, entry_owner_id, changed_by, action, entry_date, old_data, new_data, changed_fields
    ) VALUES (
      NEW.id, NEW.user_id, auth.uid(), 'update', NEW.entry_date, old_json, new_json, changed
    );
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    old_json := to_jsonb(OLD);
    SELECT name INTO old_project_name FROM public.projects WHERE id = OLD.project_id;
    SELECT name INTO old_activity_name FROM public.activities WHERE id = OLD.activity_id;
    old_json := old_json || jsonb_build_object(
      'project_name', COALESCE(old_project_name, ''),
      'activity_name', COALESCE(old_activity_name, '')
    );
    INSERT INTO public.time_entry_history (
      time_entry_id, entry_owner_id, changed_by, action, entry_date, old_data, new_data, changed_fields
    ) VALUES (
      OLD.id, OLD.user_id, auth.uid(), 'delete', OLD.entry_date, old_json, NULL, NULL
    );
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$function$;

UPDATE public.time_entry_history h
SET new_data = new_data || jsonb_build_object(
  'project_name', COALESCE((SELECT name FROM public.projects WHERE id = (new_data->>'project_id')::uuid), ''),
  'activity_name', COALESCE((SELECT name FROM public.activities WHERE id = (new_data->>'activity_id')::uuid), '')
)
WHERE new_data IS NOT NULL
  AND (new_data->>'project_id') IS NOT NULL
  AND (new_data->>'activity_id') IS NOT NULL;

UPDATE public.time_entry_history h
SET old_data = old_data || jsonb_build_object(
  'project_name', COALESCE((SELECT name FROM public.projects WHERE id = (old_data->>'project_id')::uuid), ''),
  'activity_name', COALESCE((SELECT name FROM public.activities WHERE id = (old_data->>'activity_id')::uuid), '')
)
WHERE old_data IS NOT NULL
  AND (old_data->>'project_id') IS NOT NULL
  AND (old_data->>'activity_id') IS NOT NULL;
