-- A comment stays on the entry and with the author it was written for: only its text is editable.
REVOKE UPDATE ON public.timesheet_comments FROM PUBLIC, anon, authenticated;
GRANT UPDATE (comment) ON public.timesheet_comments TO authenticated;

-- Editing the text requires current review rights on the entry, as when the comment was written.
ALTER POLICY "Authors or admins can update comments" ON public.timesheet_comments
  USING (
    (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
    OR (
      author_id = (SELECT auth.uid())
      AND EXISTS (
        SELECT 1 FROM public.time_entries te
        WHERE te.id = timesheet_comments.time_entry_id
          AND public.approver_can_access_user((SELECT auth.uid()), te.user_id)
      )
    )
  )
  WITH CHECK (
    (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
    OR (
      author_id = (SELECT auth.uid())
      AND EXISTS (
        SELECT 1 FROM public.time_entries te
        WHERE te.id = timesheet_comments.time_entry_id
          AND public.approver_can_access_user((SELECT auth.uid()), te.user_id)
      )
    )
  );