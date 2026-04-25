
CREATE TABLE public.bridge_days (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  day_date DATE NOT NULL UNIQUE,
  name TEXT NOT NULL DEFAULT 'Klämdag',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.bridge_days ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view bridge days"
ON public.bridge_days FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Admins manage bridge days"
ON public.bridge_days FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER update_bridge_days_updated_at
BEFORE UPDATE ON public.bridge_days
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at();
