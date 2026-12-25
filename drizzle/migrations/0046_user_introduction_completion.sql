CREATE TABLE public.user_introductions (user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE, completed_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT ON public.user_introductions TO authenticated;
GRANT ALL ON public.user_introductions TO service_role;
ALTER TABLE public.user_introductions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own introduction" ON public.user_introductions FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "Complete own introduction" ON public.user_introductions FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
INSERT INTO public.user_introductions (user_id) SELECT id FROM public.profiles;
COMMENT ON TABLE public.user_introductions IS 'Completion of the new-user introduction; existing accounts at launch are exempt.';