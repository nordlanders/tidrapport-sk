ALTER TABLE public.activity_types ADD COLUMN is_hidden boolean NOT NULL DEFAULT false;
CREATE OR REPLACE FUNCTION public.require_project_activity_type() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF NEW.activity_type_id IS NULL THEN
  RAISE EXCEPTION 'Välj en aktivitetstyp för projektet.' USING ERRCODE = '23514';
 END IF;
 IF TG_OP = 'UPDATE' THEN
  IF NEW.activity_type_id IS NOT DISTINCT FROM OLD.activity_type_id THEN RETURN NEW; END IF;
 END IF;
 IF EXISTS (SELECT 1 FROM public.activity_types WHERE id = NEW.activity_type_id AND is_hidden)
    AND NOT public.has_role(auth.uid(), 'admin') THEN
  RAISE EXCEPTION 'Endast administratörer får välja en dold aktivitetstyp.' USING ERRCODE = '42501';
 END IF;
 RETURN NEW;
END;
$$;