CREATE OR REPLACE FUNCTION public.can_view_project(_project_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  -- Access follows current state only: removing a member revokes visibility immediately.
  SELECT EXISTS (SELECT 1 FROM public.projects p WHERE p.id = _project_id AND p.is_public)
    OR public.has_role(_user_id, 'admin'::public.app_role)
    OR public.has_role(_user_id, 'approver'::public.app_role)
    OR public.is_project_member(_project_id, _user_id)
$$;