ALTER TABLE public.billing_exports ADD COLUMN xlsx_base64 text;
ALTER TABLE public.billing_exports ALTER COLUMN csv_content SET DEFAULT '';
COMMENT ON COLUMN public.billing_exports.csv_content IS 'Files created before the Excel workbook; empty when xlsx_base64 is set.';
COMMENT ON COLUMN public.billing_exports.xlsx_base64 IS 'The saved workbook exactly as it was first downloaded.';

-- One row per person in the caller's scope and week touching the month, fully approved people included.
CREATE FUNCTION public.monthly_week_statuses(_month date)
RETURNS TABLE (
  user_id uuid, full_name text, email text, organization_id uuid, organization_name text,
  week_start date, week_end date, week_status text, total_hours numeric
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
        OR public.has_role(auth.uid(), 'economy'::public.app_role)
        OR (
          public.has_role(auth.uid(), 'line_manager'::public.app_role)
          AND public.direct_approval_scope(auth.uid(), p.id)
        )
      )
  ),
  week_stats AS (
    SELECT
      te.user_id,
      date_trunc('week', te.entry_date::timestamp)::date AS week_start,
      count(DISTINCT te.status) AS status_count,
      min(te.status::text) AS only_status,
      sum(te.hours) AS total_hours
    FROM public.time_entries te
    CROSS JOIN params
    WHERE te.entry_date >= date_trunc('week', params.month_start::timestamp)::date
      AND te.entry_date < (date_trunc('week', params.month_end::timestamp) + interval '7 days')::date
    GROUP BY 1, 2
  )
  SELECT
    su.user_id, su.full_name, su.email, su.organization_id, su.organization_name,
    cw.week_start,
    cw.week_start + 6,
    CASE
      WHEN ws.user_id IS NULL THEN 'missing'
      WHEN ws.status_count = 1 THEN ws.only_status
      ELSE 'mixed'
    END,
    COALESCE(ws.total_hours, 0)::numeric
  FROM scoped_users su
  CROSS JOIN calendar_weeks cw
  LEFT JOIN week_stats ws ON ws.user_id = su.user_id AND ws.week_start = cw.week_start;
$$;
REVOKE EXECUTE ON FUNCTION public.monthly_week_statuses(date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.monthly_week_statuses(date) TO authenticated, service_role;

-- Same people and rows as before, now derived from the shared calculation.
CREATE OR REPLACE FUNCTION public.monthly_approval_report(_month date)
RETURNS TABLE (
  user_id uuid, full_name text, email text, organization_id uuid, organization_name text,
  week_start date, week_end date, week_status text, total_hours numeric
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH weeks AS (SELECT * FROM public.monthly_week_statuses(_month))
  SELECT w.* FROM weeks w
  WHERE w.user_id IN (SELECT u.user_id FROM weeks u WHERE u.week_status <> 'approved')
  ORDER BY w.organization_name NULLS LAST, w.full_name NULLS LAST, w.email, w.week_start;
$$;