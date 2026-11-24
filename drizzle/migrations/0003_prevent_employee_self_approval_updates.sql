ALTER POLICY "Users update own non-approved entries"
ON public.time_entries
WITH CHECK (
  auth.uid() = user_id
  AND status <> 'approved'::public.entry_status
  AND (
    is_absence = true
    OR project_id IS NULL
    OR public.is_project_member(project_id, auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = time_entries.project_id AND p.is_public = true
    )
  )
);