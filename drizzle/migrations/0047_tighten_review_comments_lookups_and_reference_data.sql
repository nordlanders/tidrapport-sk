-- 1. Review details are stamped by the database, never taken from the client.
CREATE OR REPLACE FUNCTION public.stamp_time_entry_review()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE
  actor uuid := auth.uid();
BEGIN
  -- Server code and maintenance sessions carry no signed-in user and set the fields themselves.
  IF actor IS NULL THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.status = 'approved' AND NEW.user_id = actor THEN
      RAISE EXCEPTION 'Egen tid kan inte läggas upp som redan godkänd' USING ERRCODE = '42501';
    END IF;
    IF NEW.status IN ('approved', 'returned') AND NEW.user_id <> actor THEN
      NEW.reviewed_by := actor;
      NEW.reviewed_at := now();
    ELSE
      NEW.reviewed_by := NULL;
      NEW.reviewed_at := NULL;
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('approved', 'returned') THEN
    NEW.reviewed_by := actor;
    NEW.reviewed_at := now();
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    -- Leaving a reviewed state may clear the review details but never replace them.
    IF NEW.reviewed_by IS NOT NULL THEN NEW.reviewed_by := OLD.reviewed_by; END IF;
    IF NEW.reviewed_at IS NOT NULL THEN NEW.reviewed_at := OLD.reviewed_at; END IF;
  ELSE
    NEW.reviewed_by := OLD.reviewed_by;
    NEW.reviewed_at := OLD.reviewed_at;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.stamp_time_entry_review() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS time_entries_stamp_review ON public.time_entries;
CREATE TRIGGER time_entries_stamp_review
  BEFORE INSERT OR UPDATE ON public.time_entries
  FOR EACH ROW EXECUTE FUNCTION public.stamp_time_entry_review();

-- 2. Return comments: written only by someone who may review the entry, read only by the parties.
DROP POLICY IF EXISTS "Authenticated insert own comments" ON public.timesheet_comments;
CREATE POLICY "Reviewers insert own comments" ON public.timesheet_comments
  FOR INSERT TO authenticated
  WITH CHECK (
    author_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.time_entries te
      WHERE te.id = timesheet_comments.time_entry_id
        AND (
          (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
          OR public.approver_can_access_user((SELECT auth.uid()), te.user_id)
        )
    )
  );

DROP POLICY IF EXISTS "Users view comments on accessible entries" ON public.timesheet_comments;
CREATE POLICY "Parties view comments on entries" ON public.timesheet_comments
  FOR SELECT TO authenticated
  USING (
    author_id = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.time_entries te
      WHERE te.id = timesheet_comments.time_entry_id
        AND (
          te.user_id = (SELECT auth.uid())
          OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
          OR public.approver_can_access_user((SELECT auth.uid()), te.user_id)
        )
    )
  );

-- 3. Row notes are private to their author.
DROP POLICY IF EXISTS "Users manage own row notes" ON public.time_row_notes;
CREATE POLICY "Users manage own row notes" ON public.time_row_notes
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

-- 4. Customer register is withheld until the start password has been changed.
CREATE OR REPLACE FUNCTION public.admin_get_customers()
RETURNS SETOF public.customers
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT c.* FROM public.customers c
  WHERE public.has_role(auth.uid(), 'admin'::public.app_role)
    AND NOT public.password_change_pending()
  ORDER BY c.name;
$$;

-- 5. Budget usage only for projects the caller maintains or leads; one row per permitted project.
CREATE OR REPLACE FUNCTION public.project_budget_usage(_project_ids uuid[])
RETURNS TABLE(project_id uuid, total_hours numeric)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT p.id, COALESCE(sum(te.hours), 0)
  FROM public.projects p
  LEFT JOIN public.time_entries te ON te.project_id = p.id AND te.is_absence = false
  WHERE p.id = ANY(_project_ids)
    AND auth.uid() IS NOT NULL
    AND (
      public.can_manage_project_type(p.project_type)
      OR public.is_project_manager(p.id, auth.uid())
    )
  GROUP BY p.id
$$;

-- 6. Reference data: inactive or out-of-group rows only when they sit on time the caller may already see.
CREATE INDEX IF NOT EXISTS idx_time_entries_time_type_id ON public.time_entries (time_type_id);
CREATE INDEX IF NOT EXISTS idx_time_entries_absence_reason ON public.time_entries (absence_reason_id);

DROP POLICY IF EXISTS "Authenticated can view activities" ON public.activities;
CREATE POLICY "Users view eligible or used activities" ON public.activities
  FOR SELECT TO authenticated
  USING (
    (SELECT public.has_role((SELECT auth.uid()), 'line_manager'::public.app_role))
    OR (active AND audience IN ('all', 'employee'))
    OR EXISTS (SELECT 1 FROM public.time_entries te WHERE te.activity_id = activities.id)
    OR EXISTS (SELECT 1 FROM public.timesheet_templates t WHERE t.activity_id = activities.id)
  );

DROP POLICY IF EXISTS "Authenticated can view time types" ON public.time_types;
CREATE POLICY "Users view active or used time types" ON public.time_types
  FOR SELECT TO authenticated
  USING (
    active
    OR EXISTS (SELECT 1 FROM public.time_entries te WHERE te.time_type_id = time_types.id)
    OR EXISTS (SELECT 1 FROM public.timesheet_templates t WHERE t.time_type_id = time_types.id)
  );

DROP POLICY IF EXISTS "Authenticated can view absence reasons" ON public.absence_reasons;
CREATE POLICY "Users view active or used absence reasons" ON public.absence_reasons
  FOR SELECT TO authenticated
  USING (
    active
    OR EXISTS (SELECT 1 FROM public.time_entries te WHERE te.absence_reason_id = absence_reasons.id)
    OR EXISTS (SELECT 1 FROM public.timesheet_templates t WHERE t.absence_reason_id = absence_reasons.id)
  );

-- 7. Deputy search: own staff, and other managers only after a real search term. Administrators search everyone.
CREATE OR REPLACE FUNCTION public.deputy_candidates(_search text, _managers_only boolean DEFAULT false)
RETURNS TABLE(id uuid, full_name text, email text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  WITH me AS (
    SELECT auth.uid() AS id,
      public.has_role(auth.uid(), 'admin'::public.app_role) AS is_admin,
      (public.has_role(auth.uid(), 'approver'::public.app_role)
        OR public.has_role(auth.uid(), 'line_manager'::public.app_role)) AS is_manager,
      btrim(COALESCE(_search, '')) AS term
  )
  SELECT p.id, p.full_name, p.email
  FROM public.profiles p
  CROSS JOIN me
  WHERE me.id IS NOT NULL
    AND (me.is_admin OR me.is_manager)
    AND (
      me.term = ''
      OR strpos(lower(COALESCE(p.full_name, '')), lower(me.term)) > 0
      OR strpos(lower(p.email), lower(me.term)) > 0
    )
    AND (
      NOT _managers_only
      OR EXISTS (
        SELECT 1 FROM public.user_roles r
        WHERE r.user_id = p.id AND r.role IN ('approver'::public.app_role, 'line_manager'::public.app_role)
      )
    )
    AND (
      me.is_admin
      OR p.id = me.id
      OR public.direct_approval_scope(me.id, p.id)
      OR (
        length(me.term) >= 2
        AND EXISTS (
          SELECT 1 FROM public.user_roles r
          WHERE r.user_id = p.id AND r.role IN ('approver'::public.app_role, 'line_manager'::public.app_role)
        )
      )
    )
  ORDER BY COALESCE(NULLIF(p.full_name, ''), p.email), p.id
  LIMIT 20
$$;

-- 8. Helpers answer only for the caller, and a deputy assignment counts only while the manager still holds the role.
CREATE OR REPLACE FUNCTION public.is_project_member(_project_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT COALESCE(
    (_user_id = auth.uid() OR auth.role() = 'service_role')
    AND EXISTS (
      SELECT 1 FROM public.project_members
      WHERE project_id = _project_id AND user_id = _user_id
    ), false)
$$;

CREATE OR REPLACE FUNCTION public.is_active_deputy(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT COALESCE(
    (_user_id = auth.uid() OR auth.role() = 'service_role')
    AND EXISTS (
      SELECT 1 FROM public.approver_delegations d
      WHERE d.delegate_id = _user_id
        AND d.is_active
        AND (now() AT TIME ZONE 'Europe/Stockholm')::date BETWEEN d.starts_on AND d.ends_on
        AND EXISTS (
          SELECT 1 FROM public.user_roles r
          WHERE r.user_id = d.delegator_id
            AND r.role IN ('approver'::public.app_role, 'line_manager'::public.app_role)
        )
    ), false)
$$;

-- 9. Name lookup: only people the caller has a relation to; e-mail only where the profile is already readable.
CREATE OR REPLACE FUNCTION public.get_users_display(_ids uuid[])
RETURNS TABLE(id uuid, full_name text, email text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT p.id, p.full_name, CASE WHEN v.readable THEN p.email END
  FROM public.profiles p
  CROSS JOIN LATERAL (
    SELECT COALESCE(
      auth.role() = 'service_role'
      OR p.id = auth.uid()
      OR public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.has_role(auth.uid(), 'approver'::public.app_role)
      OR public.approver_can_access_user(auth.uid(), p.id), false) AS readable
  ) v
  WHERE p.id = ANY(_ids)
    AND (
      v.readable
      OR (
        auth.uid() IS NOT NULL
        AND (
          EXISTS (
            SELECT 1 FROM public.approver_delegations d
            WHERE (d.delegator_id = auth.uid() AND d.delegate_id = p.id)
               OR (d.delegate_id = auth.uid() AND d.delegator_id = p.id)
          )
          OR EXISTS (
            SELECT 1 FROM public.time_entries te
            WHERE te.user_id = auth.uid() AND te.reviewed_by = p.id
          )
          OR EXISTS (
            SELECT 1 FROM public.timesheet_comments c
            JOIN public.time_entries te ON te.id = c.time_entry_id
            WHERE te.user_id = auth.uid() AND c.author_id = p.id
          )
          OR EXISTS (
            SELECT 1 FROM public.project_managers pm
            JOIN public.time_entries te ON te.project_id = pm.project_id
            WHERE pm.user_id = auth.uid() AND te.user_id = p.id AND te.is_absence = false
          )
        )
      )
    )
$$;

-- 10. Fellow members' rows only while the project is still running.
DROP POLICY IF EXISTS "Members and admins view project members" ON public.project_members;
CREATE POLICY "Members and admins view project members" ON public.project_members
  FOR SELECT TO authenticated
  USING (
    (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
    OR (SELECT public.has_role((SELECT auth.uid()), 'approver'::public.app_role))
    OR user_id = (SELECT auth.uid())
    OR (
      public.is_project_member(project_id, (SELECT auth.uid()))
      AND EXISTS (
        SELECT 1 FROM public.projects p
        WHERE p.id = project_members.project_id
          AND p.active
          AND (p.ended_on IS NULL OR p.ended_on > (now() AT TIME ZONE 'Europe/Stockholm')::date)
      )
    )
  );

-- 11. Team membership is maintained by administrators only.
CREATE OR REPLACE FUNCTION public.guard_team_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  -- Database triggers and verified server functions run under other roles and may adjust the team.
  IF NEW.team_id IS DISTINCT FROM OLD.team_id
     AND current_user IN ('authenticated', 'anon')
     AND NOT COALESCE(public.has_role(auth.uid(), 'admin'::public.app_role), false) THEN
    RAISE EXCEPTION 'Endast administratörer kan ändra teamtillhörighet' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.guard_team_change() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS profiles_guard_team_change ON public.profiles;
CREATE TRIGGER profiles_guard_team_change
  BEFORE UPDATE OF team_id ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_team_change();