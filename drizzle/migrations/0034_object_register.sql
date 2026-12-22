CREATE TABLE public.configuration_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ci_number text,
  name text NOT NULL,
  system_owner text,
  system_administrator text,
  organization_id uuid REFERENCES public.organizations(id) ON DELETE SET NULL,
  object_number text,
  service_type text,
  customer_id uuid REFERENCES public.customers(id) ON DELETE SET NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT configuration_items_name_not_blank CHECK (btrim(name) <> ''),
  CONSTRAINT configuration_items_ci_number_not_blank CHECK (ci_number IS NULL OR btrim(ci_number) <> ''),
  CONSTRAINT configuration_items_identifier_required CHECK (ci_number IS NOT NULL OR object_number IS NOT NULL),
  CONSTRAINT configuration_items_object_number_format CHECK (object_number IS NULL OR object_number ~ '^[0-9]{7}$'),
  CONSTRAINT configuration_items_service_type_known CHECK (service_type IS NULL OR service_type IN (
    'Anpassad drift', 'Anpassad förvaltning', 'Bastjänst Digital infrastruktur', 'Bastjänst IT infrastruktur'))
);

CREATE UNIQUE INDEX configuration_items_ci_number_key ON public.configuration_items (lower(ci_number)) WHERE ci_number IS NOT NULL;
CREATE INDEX configuration_items_organization_idx ON public.configuration_items (organization_id);
CREATE INDEX configuration_items_customer_idx ON public.configuration_items (customer_id);
CREATE INDEX configuration_items_object_number_idx ON public.configuration_items (object_number);

-- Objects are never deleted, only deactivated, so no DELETE privilege is granted to app users.
GRANT SELECT, INSERT, UPDATE ON public.configuration_items TO authenticated;
GRANT ALL ON public.configuration_items TO service_role;
ALTER TABLE public.configuration_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins view objects" ON public.configuration_items
  FOR SELECT TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins add objects" ON public.configuration_items
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins update objects" ON public.configuration_items
  FOR UPDATE TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Password change required before insert" ON public.configuration_items
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (NOT (SELECT public.password_change_pending()));
CREATE POLICY "Password change required before update" ON public.configuration_items
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (NOT (SELECT public.password_change_pending()))
  WITH CHECK (NOT (SELECT public.password_change_pending()));

CREATE TRIGGER trg_configuration_items_updated_at
  BEFORE UPDATE ON public.configuration_items
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER audit_configuration_items
  AFTER INSERT OR UPDATE OR DELETE ON public.configuration_items
  FOR EACH ROW EXECUTE FUNCTION public.log_admin_change('object');