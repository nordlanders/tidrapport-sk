ALTER TABLE public.projects
  ADD COLUMN is_capex boolean NOT NULL DEFAULT false,
  ADD COLUMN economic_project_number text;

-- Validera projektnummer: exakt 5 siffror, och börjar med 9 om CAPEX
CREATE OR REPLACE FUNCTION public.validate_project_economic_number()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.economic_project_number IS NOT NULL AND NEW.economic_project_number <> '' THEN
    IF NEW.economic_project_number !~ '^[0-9]{5}$' THEN
      RAISE EXCEPTION 'Ekonomiskt projektnummer måste vara exakt 5 siffror';
    END IF;
    IF NEW.is_capex AND left(NEW.economic_project_number, 1) <> '9' THEN
      RAISE EXCEPTION 'CAPEX-projekt måste ha ett projektnummer som börjar med 9';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS validate_project_economic_number_trg ON public.projects;
CREATE TRIGGER validate_project_economic_number_trg
BEFORE INSERT OR UPDATE ON public.projects
FOR EACH ROW
EXECUTE FUNCTION public.validate_project_economic_number();