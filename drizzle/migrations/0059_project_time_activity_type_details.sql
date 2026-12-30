DROP FUNCTION IF EXISTS public.project_time_details(uuid[]);

CREATE FUNCTION public.project_time_details(_project_ids uuid[])
RETURNS TABLE (project_id uuid, activity_type text, manager_names text[])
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
    ), ARRAY[]::text[])
  FROM public.projects p
  LEFT JOIN public.activity_types at ON at.id = p.activity_type_id
  WHERE p.id = ANY(_project_ids)
    AND auth.uid() IS NOT NULL
    AND public.can_view_project(p.id, auth.uid())
  ORDER BY p.id;
$$;

REVOKE EXECUTE ON FUNCTION public.project_time_details(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.project_time_details(uuid[]) TO authenticated;