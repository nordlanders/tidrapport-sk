CREATE POLICY "Admins insert entries" ON public.time_entries
FOR INSERT TO authenticated
WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));