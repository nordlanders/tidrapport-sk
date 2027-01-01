REVOKE UPDATE ON public.timesheet_comments FROM PUBLIC, anon, authenticated;
REVOKE UPDATE (id, time_entry_id, author_id, comment, created_at) ON public.timesheet_comments FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS "Authors or admins can update comments" ON public.timesheet_comments;

CREATE FUNCTION public.guard_review_comment_text() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.comment IS DISTINCT FROM OLD.comment THEN
    RAISE EXCEPTION 'Granskningskommentarer kan inte ändras i efterhand.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_review_comment_text() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER guard_review_comment_text BEFORE UPDATE ON public.timesheet_comments
FOR EACH ROW EXECUTE FUNCTION public.guard_review_comment_text();

CREATE FUNCTION public.assert_row_note_week_open(_user_id uuid, _week_start date) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  entry_record record;
  monday date := date_trunc('week', _week_start::timestamp)::date;
BEGIN
  -- Lock the entries to serialize this check with concurrent review changes.
  FOR entry_record IN
    SELECT id, status FROM public.time_entries
    WHERE user_id = _user_id AND entry_date >= monday AND entry_date < monday + 7
    ORDER BY id FOR UPDATE
  LOOP
    IF entry_record.status IN ('submitted', 'approved') THEN
      RAISE EXCEPTION 'Radkommentarer är låsta i inskickade och godkända veckor. Be granskaren skicka tillbaka veckan först.' USING ERRCODE = '42501';
    END IF;
  END LOOP;
END;
$$;
REVOKE ALL ON FUNCTION public.assert_row_note_week_open(uuid, date) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.guard_row_note_week() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    PERFORM public.assert_row_note_week_open(OLD.user_id, OLD.week_start);
  END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    PERFORM public.assert_row_note_week_open(NEW.user_id, NEW.week_start);
    RETURN NEW;
  END IF;
  RETURN OLD;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_row_note_week() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER guard_row_note_week BEFORE INSERT OR UPDATE OR DELETE ON public.time_row_notes
FOR EACH ROW EXECUTE FUNCTION public.guard_row_note_week();