CREATE OR REPLACE FUNCTION public.queue_due_weekly_email_reminders()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_week date := date_trunc('week', (now() AT TIME ZONE 'Europe/Stockholm')::timestamp)::date;
  due_week date;
  queued_count integer := 0;
BEGIN
  FOR due_week IN
    SELECT DISTINCT date_trunc('week', te.entry_date::timestamp)::date
    FROM public.time_entries te
    WHERE te.entry_date < current_week
      AND te.status IN ('draft'::public.entry_status, 'returned'::public.entry_status)
      AND te.hours > 0
    ORDER BY 1
  LOOP
    queued_count := queued_count + public.queue_weekly_email_reminders(due_week);
  END LOOP;
  RETURN queued_count;
END;
$$;

REVOKE ALL ON FUNCTION public.queue_due_weekly_email_reminders() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.queue_due_weekly_email_reminders() TO service_role;