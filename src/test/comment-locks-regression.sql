-- Run inside a rolled-back transaction with comment_test.user_id set to an explicitly supplied temporary test user.
DO $$
DECLARE
  test_user uuid := current_setting('comment_test.user_id')::uuid;
  reason uuid;
  entry_id uuid := gen_random_uuid();
  note_id uuid := gen_random_uuid();
  review_id uuid := gen_random_uuid();
  status_value public.entry_status;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = test_user AND email LIKE 'agent-test+%') THEN
    RAISE EXCEPTION 'An explicitly supplied temporary test user is required';
  END IF;
  SELECT id INTO STRICT reason FROM public.absence_reasons WHERE active LIMIT 1;
  INSERT INTO public.time_entries(id,user_id,entry_date,hours,is_absence,absence_reason_id,status)
  VALUES(entry_id,test_user,'2027-01-04',1,true,reason,'draft');
  INSERT INTO public.time_row_notes(id,user_id,week_start,row_key,note)
  VALUES(note_id,test_user,'2027-01-04','temporary-comment-regression','Original');
  FOREACH status_value IN ARRAY ARRAY['draft','returned','submitted','approved']::public.entry_status[] LOOP
    UPDATE public.time_entries SET status=status_value WHERE id=entry_id;
    IF status_value IN ('draft','returned') THEN
      UPDATE public.time_row_notes SET note='Editable' WHERE id=note_id;
      DELETE FROM public.time_row_notes WHERE id=note_id;
      INSERT INTO public.time_row_notes(id,user_id,week_start,row_key,note)
      VALUES(note_id,test_user,'2027-01-04','temporary-comment-regression','Original');
    ELSE
      BEGIN
        UPDATE public.time_row_notes SET note='Tampered' WHERE id=note_id;
        RAISE EXCEPTION 'Locked note update was allowed';
      EXCEPTION WHEN insufficient_privilege THEN NULL; END;
      BEGIN
        DELETE FROM public.time_row_notes WHERE id=note_id;
        RAISE EXCEPTION 'Locked note deletion was allowed';
      EXCEPTION WHEN insufficient_privilege THEN NULL; END;
      BEGIN
        INSERT INTO public.time_row_notes(user_id,week_start,row_key,note)
        VALUES(test_user,'2027-01-04','another-row','Tampered');
        RAISE EXCEPTION 'Locked note insertion was allowed';
      EXCEPTION WHEN insufficient_privilege THEN NULL; END;
      BEGIN
        UPDATE public.time_row_notes SET week_start='2027-01-11' WHERE id=note_id;
        RAISE EXCEPTION 'Locked note could be moved to another week';
      EXCEPTION WHEN insufficient_privilege THEN NULL; END;
      IF (SELECT note FROM public.time_row_notes WHERE id=note_id) <> 'Original' THEN
        RAISE EXCEPTION 'Original note did not survive';
      END IF;
    END IF;
  END LOOP;
  INSERT INTO public.timesheet_comments(id,time_entry_id,author_id,comment)
  VALUES(review_id,entry_id,test_user,'Original review');
  BEGIN
    UPDATE public.timesheet_comments SET comment='Tampered' WHERE id=review_id;
    RAISE EXCEPTION 'Review text was editable';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  IF has_column_privilege('authenticated','public.timesheet_comments','comment','UPDATE') THEN
    RAISE EXCEPTION 'Authenticated callers retain review text update permission';
  END IF;
  RAISE NOTICE 'PASS: drafts/returned editable; submitted/approved insert/update/delete/move blocked; review text immutable';
END $$;
