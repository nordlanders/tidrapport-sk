-- Project type: line work or development project (optional).
ALTER TABLE public.projects ADD COLUMN project_type text;
ALTER TABLE public.projects
  ADD CONSTRAINT projects_project_type_check
  CHECK (project_type IS NULL OR project_type IN ('line', 'development'));
CREATE INDEX projects_project_type_idx ON public.projects (project_type);

-- Organizations whose members can see and report time on a project.
CREATE TABLE public.project_organizations (
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (project_id, organization_id)
);
CREATE INDEX project_organizations_organization_id_idx
  ON public.project_organizations (organization_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_organizations TO authenticated;
GRANT ALL ON public.project_organizations TO service_role;

ALTER TABLE public.project_organizations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins and own organization view project organizations"
  ON public.project_organizations FOR SELECT TO authenticated
  USING (
    (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
    OR organization_id = (SELECT p.organization_id FROM public.profiles p WHERE p.id = (SELECT auth.uid()))
  );
CREATE POLICY "Admins add project organizations"
  ON public.project_organizations FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins update project organizations"
  ON public.project_organizations FOR UPDATE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins delete project organizations"
  ON public.project_organizations FOR DELETE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

-- Single source of truth for who may pick a project and report time on it:
-- shared projects, current members, and members of an organization the project is opened to.
-- Only answers for the calling user, so it cannot be used to probe other users' access.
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
  )
$function$;
REVOKE EXECUTE ON FUNCTION public.project_open_to_user(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.project_open_to_user(uuid, uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.can_view_project(_project_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  -- Access follows current state only: removing a member or an organization revokes visibility immediately.
  SELECT EXISTS (SELECT 1 FROM public.projects p WHERE p.id = _project_id AND p.is_public)
    OR public.has_role(_user_id, 'admin'::public.app_role)
    OR public.has_role(_user_id, 'approver'::public.app_role)
    OR public.has_role(_user_id, 'line_manager'::public.app_role)
    OR public.is_project_member(_project_id, _user_id)
    OR public.project_open_to_user(_project_id, _user_id)
$function$;

ALTER POLICY "Users insert own entries" ON public.time_entries
  WITH CHECK (
    auth.uid() = user_id
    AND status <> 'approved'::public.entry_status
    AND (
      is_absence = true
      OR project_id IS NULL
      OR public.project_open_to_user(project_id, auth.uid())
    )
  );

ALTER POLICY "Users update own non-approved entries" ON public.time_entries
  WITH CHECK (
    auth.uid() = user_id
    AND status <> 'approved'::public.entry_status
    AND (
      is_absence = true
      OR project_id IS NULL
      OR public.project_open_to_user(project_id, auth.uid())
    )
  );