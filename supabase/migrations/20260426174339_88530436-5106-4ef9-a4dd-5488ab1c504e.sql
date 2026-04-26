CREATE TABLE public.activity_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id uuid NOT NULL REFERENCES public.activities(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (activity_id, project_id)
);

CREATE INDEX idx_activity_projects_activity ON public.activity_projects(activity_id);
CREATE INDEX idx_activity_projects_project ON public.activity_projects(project_id);

ALTER TABLE public.activity_projects ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view activity_projects"
  ON public.activity_projects FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admins manage activity_projects"
  ON public.activity_projects FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));