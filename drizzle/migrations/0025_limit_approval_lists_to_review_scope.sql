-- Reading an entry (for example as project manager) is not the same as being allowed to review it.
CREATE OR REPLACE FUNCTION public.reviewable_time_entries(_status public.entry_status)
RETURNS SETOF public.time_entries
LANGUAGE sql
STABLE
SET search_path TO ''
AS $function$
  SELECT te.*
  FROM public.time_entries te
  WHERE te.status = _status
    AND (
      (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
      OR public.approver_can_access_user((SELECT auth.uid()), te.user_id)
    )
$function$;
REVOKE EXECUTE ON FUNCTION public.reviewable_time_entries(public.entry_status) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.reviewable_time_entries(public.entry_status) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.count_pending_approval_weeks()
RETURNS bigint
LANGUAGE sql
STABLE
SET search_path TO ''
AS $function$
  SELECT count(DISTINCT (te.user_id, date_trunc('week', te.entry_date::timestamp)))
  FROM public.reviewable_time_entries('submitted'::public.entry_status) te;
$function$;