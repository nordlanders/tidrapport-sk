-- Create activities table
CREATE TABLE public.activities (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view activities"
  ON public.activities FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admins manage activities"
  ON public.activities FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER activities_updated_at
  BEFORE UPDATE ON public.activities
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- Add activity_id to time_entries (nullable for backward compatibility)
ALTER TABLE public.time_entries
  ADD COLUMN activity_id UUID REFERENCES public.activities(id) ON DELETE SET NULL;

CREATE INDEX idx_time_entries_user_date ON public.time_entries(user_id, entry_date);
CREATE INDEX idx_time_entries_activity ON public.time_entries(activity_id);

-- Seed some default activities
INSERT INTO public.activities (name, description) VALUES
  ('Utveckling', 'Programmering och teknisk implementation'),
  ('Möte', 'Möten och avstämningar'),
  ('Support', 'Användarstöd och felsökning'),
  ('Administration', 'Administrativa uppgifter'),
  ('Frånvaro', 'Semester, sjukdom, ledighet');