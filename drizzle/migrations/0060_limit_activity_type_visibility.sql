-- The hidden-type check must see rows the caller cannot read, otherwise a line manager could pick a hidden type by id.
CREATE OR REPLACE FUNCTION public.require_project_activity_type() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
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
REVOKE EXECUTE ON FUNCTION public.require_project_activity_type() FROM PUBLIC, anon, authenticated;

-- The projects subquery runs with the caller's own row access.
ALTER POLICY "Signed in users read activity types" ON public.activity_types
USING (
  (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  OR (
    (SELECT public.has_role((SELECT auth.uid()), 'line_manager'::public.app_role))
    AND (
      NOT is_hidden
      OR EXISTS (SELECT 1 FROM public.projects p WHERE p.activity_type_id = activity_types.id)
    )
  )
);
ALTER POLICY "Signed in users read activity types" ON public.activity_types
RENAME TO "Project maintainers read activity types";