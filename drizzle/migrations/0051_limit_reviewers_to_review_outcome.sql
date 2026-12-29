-- Row policies decide whose entries a caller reaches; this trigger decides which fields they may change.
CREATE OR REPLACE FUNCTION public.guard_time_entry_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE
  actor uuid := auth.uid();
  review_fields text[] := ARRAY['status', 'reviewed_by', 'reviewed_at', 'updated_at'];
BEGIN
  -- Server code and maintenance sessions carry no signed-in user.
  IF actor IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'En tidrad kan inte flyttas till en annan person.' USING ERRCODE = '42501';
  END IF;

  -- Owners follow their own policy; administrators and line managers (own scope) may adjust.
  IF OLD.user_id = actor
     OR public.has_role(actor, 'admin'::public.app_role)
     OR public.manager_can_adjust_user(actor, OLD.user_id) THEN
    RETURN NEW;
  END IF;

  IF (to_jsonb(NEW) - review_fields) IS DISTINCT FROM (to_jsonb(OLD) - review_fields) THEN
    RAISE EXCEPTION 'Du kan granska tidraden men inte ändra dess innehåll.' USING ERRCODE = '42501';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status
     AND NOT (OLD.status IN ('submitted', 'approved') AND NEW.status IN ('submitted', 'approved', 'returned')) THEN
    RAISE EXCEPTION 'Bara inskickad eller godkänd tid kan granskas.' USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.guard_time_entry_update() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS time_entries_guard_update ON public.time_entries;
CREATE TRIGGER time_entries_guard_update
  BEFORE UPDATE ON public.time_entries
  FOR EACH ROW EXECUTE FUNCTION public.guard_time_entry_update();