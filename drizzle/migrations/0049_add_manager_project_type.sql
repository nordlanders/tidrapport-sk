ALTER TABLE public.projects DROP CONSTRAINT projects_project_type_check;
ALTER TABLE public.projects ADD CONSTRAINT projects_project_type_check
  CHECK (project_type IS NULL OR project_type IN ('line', 'development', 'object', 'shared', 'manager'));

-- Manager projects are always open to line managers; everyone else needs membership or an organization link.
CREATE OR REPLACE FUNCTION public.project_open_to_user(_project_id uuid, _user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT _user_id = auth.uid() AND (
    EXISTS (SELECT 1 FROM public.projects p WHERE p.id = _project_id AND p.is_public)
    OR public.is_project_member(_project_id, _user_id)
    OR EXISTS (
      SELECT 1
      FROM public.project_organizations po
      JOIN public.profiles pr ON pr.organization_id = po.organization_id
      WHERE po.project_id = _project_id AND pr.id = _user_id
    )
    OR (
      public.has_role(_user_id, 'line_manager'::public.app_role)
      AND EXISTS (SELECT 1 FROM public.projects p WHERE p.id = _project_id AND p.project_type = 'manager')
    )
  )
$function$;