CREATE TABLE public.activity_types (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 code text NOT NULL UNIQUE CONSTRAINT activity_types_four_digits CHECK (code ~ '^[0-9]{4}$'),
 name text NOT NULL CONSTRAINT activity_types_name_required CHECK (length(btrim(name)) > 0),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.activity_types TO authenticated;
GRANT ALL ON public.activity_types TO service_role;
ALTER TABLE public.activity_types ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed in users read activity types" ON public.activity_types FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins create activity types" ON public.activity_types FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins update activity types" ON public.activity_types FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin'))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins delete activity types" ON public.activity_types FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE TRIGGER activity_types_updated_at BEFORE UPDATE ON public.activity_types FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER activity_types_audit AFTER INSERT OR UPDATE OR DELETE ON public.activity_types FOR EACH ROW EXECUTE FUNCTION public.log_admin_change('activity_type');
ALTER TABLE public.projects ADD COLUMN activity_type_id uuid REFERENCES public.activity_types(id) ON DELETE RESTRICT;
CREATE INDEX projects_activity_type_id_idx ON public.projects(activity_type_id);
COMMENT ON COLUMN public.projects.activity_type_id IS 'Optional categorization, independent of project type and time-entry activities.';