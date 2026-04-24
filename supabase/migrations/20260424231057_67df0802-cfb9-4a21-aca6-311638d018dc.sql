-- Table for managing time types (metadata for the existing time_type enum)
CREATE TABLE public.time_types (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  code time_type NOT NULL UNIQUE,
  name TEXT NOT NULL,
  billable BOOLEAN NOT NULL DEFAULT true,
  active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.time_types ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view time types"
ON public.time_types FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Admins manage time types"
ON public.time_types FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER trg_time_types_updated_at
BEFORE UPDATE ON public.time_types
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- Seed defaults matching the existing enum values
INSERT INTO public.time_types (code, name, billable, sort_order) VALUES
  ('normal', 'Normaltid', true, 1),
  ('overtime_simple', 'Övertid enkel', false, 2),
  ('overtime_qualified', 'Övertid kvalificerad', false, 3);