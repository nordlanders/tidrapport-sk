ALTER TABLE public.hourly_rates ADD COLUMN valid_from date NOT NULL DEFAULT '2026-01-01';
ALTER TABLE public.hourly_rates ALTER COLUMN name SET DEFAULT '';
DELETE FROM public.hourly_rates WHERE hourly_rate IS NULL;
ALTER TABLE public.hourly_rates ALTER COLUMN hourly_rate SET NOT NULL;
ALTER TABLE public.hourly_rates DROP CONSTRAINT hourly_rates_employment_type_key;
ALTER TABLE public.hourly_rates ADD CONSTRAINT hourly_rates_type_valid_from_key UNIQUE (employment_type, valid_from);
COMMENT ON COLUMN public.hourly_rates.hourly_rate IS 'Swedish kronor per hour from valid_from until a later rate for the same employment type.';

CREATE FUNCTION public.name_hourly_rate() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.name := CASE NEW.employment_type WHEN 'consultant' THEN 'Konsult' ELSE 'Anställd' END;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.name_hourly_rate() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER hourly_rates_name BEFORE INSERT OR UPDATE ON public.hourly_rates
  FOR EACH ROW EXECUTE FUNCTION public.name_hourly_rate();

DROP TRIGGER audit_hourly_rates ON public.hourly_rates;
CREATE TRIGGER audit_hourly_rates AFTER INSERT OR UPDATE OR DELETE ON public.hourly_rates
  FOR EACH ROW EXECUTE FUNCTION public.log_admin_change('hourly_rate');

GRANT INSERT (employment_type, valid_from, hourly_rate), UPDATE (valid_from), DELETE ON public.hourly_rates TO authenticated;
CREATE POLICY "Admins add hourly rates" ON public.hourly_rates FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins delete hourly rates" ON public.hourly_rates FOR DELETE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

-- Single source for amounts. Runs with the caller's own access: only administrators can read rates.
CREATE VIEW public.priced_time_entries WITH (security_invoker = true) AS
SELECT te.id, te.project_id, te.activity_id, te.entry_date, te.status, te.hours, te.time_type, te.time_type_id,
  p.employment_type, f.factor, r.hourly_rate,
  round(te.hours * r.hourly_rate * f.factor, 2) AS amount
FROM public.time_entries te
LEFT JOIN public.profiles p ON p.id = te.user_id
LEFT JOIN LATERAL (
  SELECT COALESCE(
    (SELECT tt.factor FROM public.time_types tt WHERE tt.id = te.time_type_id),
    (SELECT max(tt.factor) FROM public.time_types tt WHERE tt.code = te.time_type), 1) AS factor
) f ON true
LEFT JOIN LATERAL (
  SELECT hr.hourly_rate FROM public.hourly_rates hr
  WHERE hr.employment_type = p.employment_type AND hr.valid_from <= te.entry_date
  ORDER BY hr.valid_from DESC LIMIT 1
) r ON true
WHERE te.is_absence = false AND te.project_id IS NOT NULL;
REVOKE ALL ON public.priced_time_entries FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.priced_time_entries TO authenticated, service_role;

CREATE FUNCTION public.project_costs(_project_ids uuid[], _from date DEFAULT NULL, _to date DEFAULT NULL, _status public.entry_status DEFAULT NULL)
RETURNS TABLE(project_id uuid, employment_type text, hours numeric, cost numeric, unpriced_hours numeric)
LANGUAGE plpgsql STABLE SET search_path = '' AS $$
BEGIN
  IF NOT COALESCE(public.has_role((SELECT auth.uid()), 'admin'::public.app_role), false) THEN
    RAISE EXCEPTION 'Endast administratörer kan se kostnader' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT e.project_id, e.employment_type, sum(e.hours), COALESCE(sum(e.amount), 0),
    COALESCE(sum(e.hours) FILTER (WHERE e.amount IS NULL), 0)
  FROM public.priced_time_entries e
  WHERE e.project_id = ANY(_project_ids)
    AND (_from IS NULL OR e.entry_date >= _from)
    AND (_to IS NULL OR e.entry_date <= _to)
    AND (_status IS NULL OR e.status = _status)
  GROUP BY e.project_id, e.employment_type;
END;
$$;
REVOKE ALL ON FUNCTION public.project_costs(uuid[], date, date, public.entry_status) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.project_costs(uuid[], date, date, public.entry_status) TO authenticated, service_role;