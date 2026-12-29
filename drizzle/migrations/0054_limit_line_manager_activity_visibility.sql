-- Direct reads follow the same user-group rule as activity_allowed_for_user.
-- Managers get employee-only choices per employee through selectable_activities, which checks their scope.
ALTER POLICY "Users view eligible or used activities" ON public.activities
  USING (
    (
      active
      AND (
        audience = 'all'
        OR audience = CASE
          WHEN (SELECT public.has_role((SELECT auth.uid()), 'line_manager'::public.app_role)) THEN 'manager'
          ELSE 'employee'
        END
      )
    )
    OR EXISTS (SELECT 1 FROM public.time_entries te WHERE te.activity_id = activities.id)
    OR EXISTS (SELECT 1 FROM public.timesheet_templates t WHERE t.activity_id = activities.id)
  );