ALTER POLICY "Users delete own draft entries" ON public.time_entries
  USING ((SELECT auth.uid()) = user_id AND status IN ('draft'::public.entry_status, 'returned'::public.entry_status));
ALTER POLICY "Users delete own draft entries" ON public.time_entries RENAME TO "Users delete own draft or returned entries";