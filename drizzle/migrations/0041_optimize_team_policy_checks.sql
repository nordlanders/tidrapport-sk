ALTER POLICY "Admins can read teams" ON public.teams
USING (public.has_role((select auth.uid()), 'admin'::public.app_role));
ALTER POLICY "Admins can insert teams" ON public.teams
WITH CHECK (public.has_role((select auth.uid()), 'admin'::public.app_role));
ALTER POLICY "Admins can update teams" ON public.teams
USING (public.has_role((select auth.uid()), 'admin'::public.app_role))
WITH CHECK (public.has_role((select auth.uid()), 'admin'::public.app_role));
ALTER POLICY "Admins can delete teams" ON public.teams
USING (public.has_role((select auth.uid()), 'admin'::public.app_role));