ALTER TABLE public.projects
  ADD COLUMN configuration_item_id uuid REFERENCES public.configuration_items(id) ON DELETE RESTRICT;
CREATE INDEX projects_configuration_item_id_idx ON public.projects(configuration_item_id);
COMMENT ON COLUMN public.projects.configuration_item_id IS 'Optional link to an object or configuration item; independent of legacy project type and object_number.';

CREATE FUNCTION public.project_configuration_items()
RETURNS TABLE (id uuid, ci_number text, name text, object_number text, is_active boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT ci.id, ci.ci_number, ci.name, ci.object_number, ci.is_active
  FROM public.configuration_items ci
  WHERE auth.uid() IS NOT NULL
    AND (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.has_role(auth.uid(), 'line_manager'::public.app_role)
    )
  ORDER BY ci.name, ci.id;
$$;
REVOKE EXECUTE ON FUNCTION public.project_configuration_items() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.project_configuration_items() TO authenticated;

DROP FUNCTION IF EXISTS public.project_time_details(uuid[]);
CREATE FUNCTION public.project_time_details(_project_ids uuid[])
RETURNS TABLE (project_id uuid, activity_type text, manager_names text[], configuration_item text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p.id,
    CASE WHEN at.id IS NULL THEN NULL ELSE at.code || ' – ' || at.name END,
    COALESCE((
      SELECT array_agg(
        COALESCE(NULLIF(btrim(pr.full_name), ''), pr.email, 'Okänd användare')
        ORDER BY COALESCE(NULLIF(btrim(pr.full_name), ''), pr.email, 'Okänd användare')
      )
      FROM public.project_managers pm
      JOIN public.profiles pr ON pr.id = pm.user_id
      WHERE pm.project_id = p.id
    ), ARRAY[]::text[]),
    CASE WHEN ci.id IS NULL THEN NULL ELSE concat_ws(
      ' · ',
      CASE WHEN ci.ci_number IS NOT NULL THEN 'CI-nummer ' || ci.ci_number END,
      CASE WHEN ci.object_number IS NOT NULL THEN 'Objektnummer ' || ci.object_number END,
      ci.name
    ) END
  FROM public.projects p
  LEFT JOIN public.activity_types at ON at.id = p.activity_type_id
  LEFT JOIN public.configuration_items ci ON ci.id = p.configuration_item_id
  WHERE p.id = ANY(_project_ids)
    AND auth.uid() IS NOT NULL
    AND public.can_view_project(p.id, auth.uid())
  ORDER BY p.id;
$$;
REVOKE EXECUTE ON FUNCTION public.project_time_details(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.project_time_details(uuid[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.audit_display(_field text, _value jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
DECLARE
  ref uuid;
  label text;
BEGIN
  IF _value IS NULL OR jsonb_typeof(_value) = 'null' THEN
    RETURN 'null'::jsonb;
  END IF;
  IF jsonb_typeof(_value) <> 'string'
     OR (_value #>> '{}') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RETURN _value;
  END IF;
  ref := (_value #>> '{}')::uuid;
  IF _field IN ('user_id', 'approver_id', 'delegator_id', 'delegate_id', 'created_by', 'manager_id') THEN
    SELECT COALESCE(NULLIF(btrim(p.full_name), ''), p.email) INTO label FROM public.profiles p WHERE p.id = ref;
  ELSIF _field IN ('organization_id', 'parent_id', 'requested_organization_id') THEN
    SELECT o.name INTO label FROM public.organizations o WHERE o.id = ref;
  ELSIF _field = 'team_id' THEN
    SELECT t.name INTO label FROM public.teams t WHERE t.id = ref;
  ELSIF _field = 'customer_id' THEN
    SELECT c.name INTO label FROM public.customers c WHERE c.id = ref;
  ELSIF _field = 'project_id' THEN
    SELECT p.name INTO label FROM public.projects p WHERE p.id = ref;
  ELSIF _field = 'activity_id' THEN
    SELECT a.name INTO label FROM public.activities a WHERE a.id = ref;
  ELSIF _field = 'configuration_item_id' THEN
    SELECT concat_ws(' · ', ci.name, ci.ci_number, ci.object_number) INTO label FROM public.configuration_items ci WHERE ci.id = ref;
  ELSE
    RETURN _value;
  END IF;
  RETURN to_jsonb(COALESCE(label, 'Borttagen post'));
END;
$function$;