-- Ekonomi får en egen roll för den samlade månadsuppföljningen.
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'economy';

-- En rad per person och vecka. Endast personer med minstens en vecka som inte är
-- helt godkänd returneras; deras godkända veckor följer med som sammanhang.
CREATE OR REPLACE FUNCTION public.monthly_approval_report(_month date)
RETURNS TABLE (
  user_id uuid,
  full_name text,
  email text,
  organization_id uuid,
  organization_name text,
  week_start date,
  week_end date,
  week_status text,
  total_hours numeric
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH params AS (
    SELECT
      date_trunc('month', _month::timestamp)::date AS month_start,
      (date_trunc('month', _month::timestamp) + interval '1 month - 1 day')::date AS month_end,
      (now() AT TIME ZONE 'Europe/Stockholm')::date AS today
  ),
  calendar_weeks AS (
    SELECT week_day::date AS week_start
    FROM params,
      generate_series(
        date_trunc('week', params.month_start::timestamp),
        date_trunc('week', params.month_end::timestamp),
        interval '7 days'
      ) AS week_day
    WHERE week_day::date <= date_trunc('week', params.today::timestamp)::date
  ),
  scoped_users AS (
    SELECT p.id AS user_id, p.full_name, p.email, p.organization_id, o.name AS organization_name
    FROM public.profiles p
    LEFT JOIN public.organizations o ON o.id = p.organization_id
    WHERE auth.uid() IS NOT NULL
      AND (
        public.has_role(auth.uid(), 'admin'::public.app_role)
        OR EXISTS (
          SELECT 1 FROM public.user_roles er
          WHERE er.user_id = auth.uid() AND er.role::text = 'economy'
        )
        OR (
          public.has_role(auth.uid(), 'line_manager'::public.app_role)
          AND public.direct_approval_scope(auth.uid(), p.id)
        )
      )
  ),
  entry_weeks AS (
    SELECT
      te.user_id,
      date_trunc('week', te.entry_date::timestamp)::date AS week_start,
      te.status::text AS status,
      te.hours
    FROM public.time_entries te
    CROSS JOIN params
    WHERE te.entry_date >= date_trunc('week', params.month_start::timestamp)::date
      AND te.entry_date < (date_trunc('week', params.month_end::timestamp) + interval '7 days')::date
  ),
  week_stats AS (
    SELECT
      user_id,
      week_start,
      count(DISTINCT status) AS status_count,
      min(status) AS only_status,
      sum(hours) AS total_hours
    FROM entry_weeks
    GROUP BY user_id, week_start
  ),
  report_rows AS (
    SELECT
      su.user_id,
      su.full_name,
      su.email,
      su.organization_id,
      su.organization_name,
      cw.week_start,
      (cw.week_start + 6) AS week_end,
      CASE
        WHEN ws.user_id IS NULL THEN 'missing'
        WHEN ws.status_count = 1 THEN ws.only_status
        ELSE 'mixed'
      END AS week_status,
      COALESCE(ws.total_hours, 0)::numeric AS total_hours
    FROM scoped_users su
    CROSS JOIN calendar_weeks cw
    LEFT JOIN week_stats ws
      ON ws.user_id = su.user_id AND ws.week_start = cw.week_start
  )
  SELECT
    user_id, full_name, email, organization_id, organization_name,
    week_start, week_end, week_status, total_hours
  FROM report_rows
  WHERE user_id IN (SELECT user_id FROM report_rows WHERE week_status <> 'approved')
  ORDER BY organization_name NULLS LAST, full_name NULLS LAST, email, week_start;
$$;

REVOKE EXECUTE ON FUNCTION public.monthly_approval_report(date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.monthly_approval_report(date) TO authenticated, service_role;
