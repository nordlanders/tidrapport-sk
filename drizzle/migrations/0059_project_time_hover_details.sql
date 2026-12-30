CREATE OR REPLACE FUNCTION public.project_time_details(_project_ids uuid[])
RETURNS TABLE (project_id uuid, activity_names text[], manager_names text[])
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p.id,
    COALESCE((
      SELECT array_agg(a.name ORDER BY a.name)
      FROM public.activity_projects ap
      JOIN public.activities a ON a.id = ap.activity_id
      WHERE ap.project_id = p.id
    ), ARRAY[]::text[]),
    COALESCE((
      SELECT array_agg(
        COALESCE(NULLIF(btrim(pr.full_name), ''), pr.email)
        ORDER BY COALESCE(NULLIF(btrim(pr.full_name), ''), pr.email)
      )
      FROM public.project_managers pm
      JOIN public.profiles pr ON pr.id = pm.user_id
      WHERE pm.project_id = p.id
    ), ARRAY[]::text[])
  FROM public.projects p
  WHERE p.id = ANY(_project_ids)
    AND auth.uid() IS NOT NULL
    AND public.can_view_project(p.id, auth.uid())
  ORDER BY p.id;
$$;

REVOKE EXECUTE ON FUNCTION public.project_time_details(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.project_time_details(uuid[]) TO authenticated;