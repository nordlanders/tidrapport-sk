
CREATE TABLE public.billing_exports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_year int NOT NULL,
  period_month int NOT NULL CHECK (period_month BETWEEN 1 AND 12),
  filename text NOT NULL,
  csv_content text NOT NULL,
  row_count int NOT NULL DEFAULT 0,
  total_hours numeric(10,2) NOT NULL DEFAULT 0,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_billing_exports_period ON public.billing_exports (period_year DESC, period_month DESC, created_at DESC);

GRANT SELECT, INSERT, DELETE ON public.billing_exports TO authenticated;
GRANT ALL ON public.billing_exports TO service_role;

ALTER TABLE public.billing_exports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins view billing exports" ON public.billing_exports
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins insert billing exports" ON public.billing_exports
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role) AND created_by = auth.uid());

CREATE POLICY "Admins delete billing exports" ON public.billing_exports
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));
