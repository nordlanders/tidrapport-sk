
-- Organizations table
CREATE TABLE public.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.organizations TO authenticated;
GRANT ALL ON public.organizations TO service_role;

ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view organizations" ON public.organizations
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage organizations" ON public.organizations
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER trg_organizations_updated_at
  BEFORE UPDATE ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- Add organization to profiles
ALTER TABLE public.profiles
  ADD COLUMN organization_id uuid REFERENCES public.organizations(id) ON DELETE SET NULL;

-- Approver <-> organizations mapping
CREATE TABLE public.approver_organizations (
  approver_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (approver_id, organization_id)
);

GRANT SELECT ON public.approver_organizations TO authenticated;
GRANT ALL ON public.approver_organizations TO service_role;

ALTER TABLE public.approver_organizations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view approver organizations" ON public.approver_organizations
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage approver organizations" ON public.approver_organizations
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

-- Helper: can approver access this user's entries?
CREATE OR REPLACE FUNCTION public.approver_can_access_user(_approver uuid, _user uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.approver_organizations ao
      ON ao.organization_id = p.organization_id
    WHERE p.id = _user
      AND ao.approver_id = _approver
  )
$$;

-- Update approver policies on time_entries to restrict by organization
DROP POLICY IF EXISTS "Approvers view all entries" ON public.time_entries;
DROP POLICY IF EXISTS "Approvers update all entries" ON public.time_entries;

CREATE POLICY "Approvers view org entries" ON public.time_entries
  FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'approver'::app_role)
    AND public.approver_can_access_user(auth.uid(), user_id)
  );

CREATE POLICY "Approvers update org entries" ON public.time_entries
  FOR UPDATE TO authenticated
  USING (
    public.has_role(auth.uid(), 'approver'::app_role)
    AND public.approver_can_access_user(auth.uid(), user_id)
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'approver'::app_role)
    AND public.approver_can_access_user(auth.uid(), user_id)
  );
