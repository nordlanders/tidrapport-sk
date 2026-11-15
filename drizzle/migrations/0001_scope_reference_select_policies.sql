ALTER POLICY "Authenticated can view activities" ON public.activities USING (auth.uid() IS NOT NULL);
ALTER POLICY "Authenticated can view absence reasons" ON public.absence_reasons USING (auth.uid() IS NOT NULL);
ALTER POLICY "Authenticated can view time types" ON public.time_types USING (auth.uid() IS NOT NULL);
ALTER POLICY "Authenticated can view bridge days" ON public.bridge_days USING (auth.uid() IS NOT NULL);
ALTER POLICY "Authenticated can view organizations" ON public.organizations USING (auth.uid() IS NOT NULL);