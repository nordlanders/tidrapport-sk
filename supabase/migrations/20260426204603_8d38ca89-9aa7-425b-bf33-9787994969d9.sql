-- Tillåt approvers att se alla tidrapporter
CREATE POLICY "Approvers view all entries"
ON public.time_entries
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'approver'::app_role));

-- Tillåt approvers att uppdatera alla tidrapporter (godkänna/avvisa)
CREATE POLICY "Approvers update all entries"
ON public.time_entries
FOR UPDATE
TO authenticated
USING (has_role(auth.uid(), 'approver'::app_role))
WITH CHECK (has_role(auth.uid(), 'approver'::app_role));

-- Approvers ska kunna se kommentarer på de tidrapporter de hanterar
DROP POLICY IF EXISTS "Users view comments on accessible entries" ON public.timesheet_comments;
CREATE POLICY "Users view comments on accessible entries"
ON public.timesheet_comments
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM time_entries te
    WHERE te.id = timesheet_comments.time_entry_id
      AND (
        te.user_id = auth.uid()
        OR has_role(auth.uid(), 'admin'::app_role)
        OR has_role(auth.uid(), 'approver'::app_role)
      )
  )
);