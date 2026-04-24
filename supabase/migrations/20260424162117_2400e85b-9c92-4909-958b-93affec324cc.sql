CREATE TABLE public.timesheet_templates (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  activity_id UUID REFERENCES public.activities(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, project_id, activity_id)
);

ALTER TABLE public.timesheet_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own templates"
ON public.timesheet_templates FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users insert own templates"
ON public.timesheet_templates FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users update own templates"
ON public.timesheet_templates FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users delete own templates"
ON public.timesheet_templates FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

CREATE TRIGGER update_timesheet_templates_updated_at
BEFORE UPDATE ON public.timesheet_templates
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE INDEX idx_timesheet_templates_user ON public.timesheet_templates(user_id);