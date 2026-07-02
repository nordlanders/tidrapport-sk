CREATE TABLE public.user_ui_preferences (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  collapsed_projects JSONB NOT NULL DEFAULT '[]'::jsonb,
  collapsed_absences JSONB NOT NULL DEFAULT '[]'::jsonb,
  totals_expanded BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_ui_preferences TO authenticated;
GRANT ALL ON public.user_ui_preferences TO service_role;
ALTER TABLE public.user_ui_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own ui prefs" ON public.user_ui_preferences
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER trg_user_ui_prefs_updated_at
  BEFORE UPDATE ON public.user_ui_preferences
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();