
CREATE TABLE public.time_row_notes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  week_start DATE NOT NULL,
  row_key TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, week_start, row_key)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.time_row_notes TO authenticated;
GRANT ALL ON public.time_row_notes TO service_role;

ALTER TABLE public.time_row_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own row notes"
  ON public.time_row_notes
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'approver'::app_role))
  WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER update_time_row_notes_updated_at
  BEFORE UPDATE ON public.time_row_notes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE INDEX idx_time_row_notes_user_week ON public.time_row_notes(user_id, week_start);
