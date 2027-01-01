CREATE TABLE public.email_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('week_reminder', 'week_returned')),
  recipient_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reviewer_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  week_start date NOT NULL,
  week_end date NOT NULL,
  dedupe_key text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  processing_at timestamptz,
  attempts integer NOT NULL DEFAULT 0,
  sent_at timestamptz,
  last_error text,
  CONSTRAINT email_notifications_week_dates CHECK (week_end = week_start + 6)
);
REVOKE ALL ON public.email_notifications FROM anon, authenticated;
GRANT ALL ON public.email_notifications TO service_role;
ALTER TABLE public.email_notifications ENABLE ROW LEVEL SECURITY;
CREATE INDEX email_notifications_pending_idx ON public.email_notifications (created_at, id) WHERE sent_at IS NULL;
CREATE INDEX email_notifications_reviewer_idx ON public.email_notifications (reviewer_id) WHERE sent_at IS NULL;

CREATE FUNCTION public.queue_returned_week_email()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  returned_week date := date_trunc('week', NEW.entry_date::timestamp)::date;
BEGIN
  IF NEW.status = 'returned'::public.entry_status AND OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO public.email_notifications (
      kind, recipient_user_id, reviewer_id, week_start, week_end, dedupe_key
    ) VALUES (
      'week_returned', NEW.user_id, NEW.reviewed_by, returned_week, returned_week + 6,
      'week_returned:' || NEW.user_id::text || ':' || returned_week::text || ':' || COALESCE(NEW.reviewed_at, now())::text
    ) ON CONFLICT (dedupe_key) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.queue_returned_week_email() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER queue_returned_week_email
AFTER UPDATE OF status ON public.time_entries
FOR EACH ROW EXECUTE FUNCTION public.queue_returned_week_email();

CREATE FUNCTION public.queue_weekly_email_reminders(_week_start date)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_week date := date_trunc('week', (now() AT TIME ZONE 'Europe/Stockholm')::timestamp)::date;
  reminder_date date := (now() AT TIME ZONE 'Europe/Stockholm')::date;
  inserted_count integer;
BEGIN
  IF _week_start IS NULL OR _week_start <> date_trunc('week', _week_start::timestamp)::date OR _week_start >= current_week THEN
    RAISE EXCEPTION 'Påminnelsen måste gälla en måndag i en passerad vecka.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.email_notifications (
    kind, recipient_user_id, week_start, week_end, dedupe_key
  )
  SELECT
    'week_reminder', te.user_id, _week_start, _week_start + 6,
    'week_reminder:' || te.user_id::text || ':' || _week_start::text || ':' || reminder_date::text
  FROM public.time_entries te
  WHERE te.entry_date >= _week_start
    AND te.entry_date < _week_start + 7
    AND te.status IN ('draft'::public.entry_status, 'returned'::public.entry_status)
    AND te.hours > 0
  GROUP BY te.user_id
  ON CONFLICT (dedupe_key) DO NOTHING;
  GET DIAGNOSTICS inserted_count = ROW_COUNT;
  RETURN inserted_count;
END;
$$;
REVOKE ALL ON FUNCTION public.queue_weekly_email_reminders(date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.queue_weekly_email_reminders(date) TO service_role;

CREATE FUNCTION public.queue_due_weekly_email_reminders()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  previous_week date := date_trunc('week', (now() AT TIME ZONE 'Europe/Stockholm')::timestamp)::date - 7;
BEGIN
  RETURN public.queue_weekly_email_reminders(previous_week);
END;
$$;
REVOKE ALL ON FUNCTION public.queue_due_weekly_email_reminders() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.queue_due_weekly_email_reminders() TO service_role;

CREATE FUNCTION public.claim_email_notifications(_limit integer DEFAULT 25, _kind text DEFAULT NULL, _reviewer uuid DEFAULT NULL)
RETURNS SETOF public.email_notifications
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  WITH candidates AS (
    SELECT n.id
    FROM public.email_notifications n
    WHERE n.sent_at IS NULL
      AND n.attempts < 5
      AND (n.processing_at IS NULL OR n.processing_at < now() - interval '10 minutes')
      AND (_kind IS NULL OR n.kind = _kind)
      AND (_reviewer IS NULL OR n.reviewer_id = _reviewer)
    ORDER BY n.created_at, n.id
    FOR UPDATE SKIP LOCKED
    LIMIT LEAST(GREATEST(_limit, 1), 100)
  ), claimed AS (
    UPDATE public.email_notifications n
    SET processing_at = now(), attempts = n.attempts + 1
    FROM candidates c
    WHERE n.id = c.id
    RETURNING n.*
  )
  SELECT * FROM claimed;
END;
$$;
REVOKE ALL ON FUNCTION public.claim_email_notifications(integer, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_email_notifications(integer, text, uuid) TO service_role;