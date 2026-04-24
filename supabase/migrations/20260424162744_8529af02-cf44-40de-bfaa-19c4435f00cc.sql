ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS is_absence BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE public.activities
  ADD COLUMN IF NOT EXISTS is_absence BOOLEAN NOT NULL DEFAULT false;

-- Mark the existing "Frånvaro" activity as an absence reason (legacy compatibility)
UPDATE public.activities SET is_absence = true WHERE lower(name) = 'frånvaro';

-- Create default absence project if it doesn't exist
INSERT INTO public.projects (name, description, is_absence, active, is_public)
SELECT 'Frånvaro', 'Projekt för registrering av frånvaro', true, true, true
WHERE NOT EXISTS (
  SELECT 1 FROM public.projects WHERE is_absence = true
);

-- Create default absence reasons (activities)
INSERT INTO public.activities (name, description, is_absence, active)
SELECT v.name, v.description, true, true
FROM (VALUES
  ('Semester', 'Planerad ledighet'),
  ('VAB', 'Vård av barn'),
  ('Komp', 'Kompledighet'),
  ('Sjukdom', 'Egen sjukdom'),
  ('Föräldraledig', 'Föräldraledighet')
) AS v(name, description)
WHERE NOT EXISTS (
  SELECT 1 FROM public.activities a WHERE lower(a.name) = lower(v.name)
);