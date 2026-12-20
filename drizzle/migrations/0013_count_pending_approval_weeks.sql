CREATE OR REPLACE FUNCTION public.count_pending_approval_weeks()
RETURNS bigint
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  SELECT count(DISTINCT (user_id, date_trunc('week', entry_date::timestamp)))
  FROM public.time_entries WHERE status = 'submitted';
$$;
REVOKE ALL ON FUNCTION public.count_pending_approval_weeks() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.count_pending_approval_weeks() TO authenticated;