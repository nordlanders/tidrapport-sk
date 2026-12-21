CREATE OR REPLACE FUNCTION public.record_project_creator() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.created_by := auth.uid();
    IF NEW.created_by IS NULL THEN RAISE EXCEPTION 'Projekt måste skapas av en inloggad användare'; END IF;
    SELECT COALESCE(NULLIF(btrim(full_name), ''), 'Användare utan namn') INTO NEW.created_by_name FROM public.profiles WHERE id = NEW.created_by;
    NEW.created_by_name := COALESCE(NEW.created_by_name, 'Användare utan namn');
  ELSIF NEW.created_by IS DISTINCT FROM OLD.created_by OR NEW.created_by_name IS DISTINCT FROM OLD.created_by_name THEN
    IF NOT (OLD.created_by IS NULL AND OLD.created_by_name IS NULL AND NEW.created_by = 'f531aaeb-44ae-4691-8d82-94e3bf7094dc'::uuid AND NEW.created_by_name = 'Mikael Nordlander' AND auth.uid() IS NULL AND session_user IN ('postgres', 'supabase_admin')) THEN
      RAISE EXCEPTION 'Projektets skapare kan inte ändras';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;