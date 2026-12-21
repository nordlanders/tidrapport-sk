ALTER POLICY "Users can update their own profile"
ON public.profiles
TO authenticated
USING (
  (select auth.uid()) = id
  OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
)
WITH CHECK (
  (select auth.uid()) = id
  OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
);