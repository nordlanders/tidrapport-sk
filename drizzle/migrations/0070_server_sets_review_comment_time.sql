-- Clients may only supply the entry, author and text; id and created_at always come from the column defaults.
REVOKE INSERT ON public.timesheet_comments FROM PUBLIC, anon, authenticated;
GRANT INSERT (time_entry_id, author_id, comment) ON public.timesheet_comments TO authenticated;