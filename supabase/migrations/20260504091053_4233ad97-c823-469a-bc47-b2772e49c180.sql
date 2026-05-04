-- History table for time entries
CREATE TABLE public.time_entry_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  time_entry_id UUID,
  entry_owner_id UUID NOT NULL,
  changed_by UUID,
  action TEXT NOT NULL CHECK (action IN ('insert','update','delete')),
  entry_date DATE,
  old_data JSONB,
  new_data JSONB,
  changed_fields TEXT[],
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX idx_time_entry_history_owner ON public.time_entry_history (entry_owner_id, created_at DESC);
CREATE INDEX idx_time_entry_history_entry ON public.time_entry_history (time_entry_id);
CREATE INDEX idx_time_entry_history_date ON public.time_entry_history (entry_date);

ALTER TABLE public.time_entry_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins view history"
  ON public.time_entry_history
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Trigger function: log every change
CREATE OR REPLACE FUNCTION public.log_time_entry_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  changed TEXT[] := ARRAY[]::TEXT[];
  old_json JSONB;
  new_json JSONB;
BEGIN
  IF TG_OP = 'INSERT' THEN
    new_json := to_jsonb(NEW);
    INSERT INTO public.time_entry_history (
      time_entry_id, entry_owner_id, changed_by, action, entry_date, old_data, new_data, changed_fields
    ) VALUES (
      NEW.id, NEW.user_id, auth.uid(), 'insert', NEW.entry_date, NULL, new_json, NULL
    );
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    old_json := to_jsonb(OLD);
    new_json := to_jsonb(NEW);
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
    INSERT INTO public.time_entry_history (
      time_entry_id, entry_owner_id, changed_by, action, entry_date, old_data, new_data, changed_fields
    ) VALUES (
      OLD.id, OLD.user_id, auth.uid(), 'delete', OLD.entry_date, old_json, NULL, NULL
    );
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER time_entries_history_trigger
  AFTER INSERT OR UPDATE OR DELETE ON public.time_entries
  FOR EACH ROW EXECUTE FUNCTION public.log_time_entry_change();