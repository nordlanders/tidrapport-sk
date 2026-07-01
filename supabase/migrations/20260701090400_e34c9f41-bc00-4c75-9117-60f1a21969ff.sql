
-- 1) Restrict customers SELECT to admin only
DROP POLICY IF EXISTS "Authenticated can view customers" ON public.customers;

CREATE POLICY "Admins can view customers"
ON public.customers
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role));

-- Provide non-sensitive lookup for authenticated users (id + name only)
CREATE OR REPLACE FUNCTION public.get_customers_basic()
RETURNS TABLE(id uuid, name text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.id, c.name FROM public.customers c ORDER BY c.name;
$$;

GRANT EXECUTE ON FUNCTION public.get_customers_basic() TO authenticated;

-- 2) Add UPDATE/DELETE policies for timesheet_comments
CREATE POLICY "Authors or admins can update comments"
ON public.timesheet_comments
FOR UPDATE
TO authenticated
USING (auth.uid() = author_id OR public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (auth.uid() = author_id OR public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Authors or admins can delete comments"
ON public.timesheet_comments
FOR DELETE
TO authenticated
USING (auth.uid() = author_id OR public.has_role(auth.uid(), 'admin'::app_role));
