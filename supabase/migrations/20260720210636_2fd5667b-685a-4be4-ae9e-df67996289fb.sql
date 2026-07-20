-- Include time_type_id in the uniqueness of timesheet templates so that
-- billable and non-billable variants sharing the same code (e.g. two "normal") can coexist.
DROP INDEX IF EXISTS public.timesheet_templates_unique_combo;
CREATE UNIQUE INDEX timesheet_templates_unique_combo
  ON public.timesheet_templates
  USING btree (
    user_id,
    COALESCE(project_id, '00000000-0000-0000-0000-000000000000'::uuid),
    COALESCE(activity_id, '00000000-0000-0000-0000-000000000000'::uuid),
    COALESCE(absence_reason_id, '00000000-0000-0000-0000-000000000000'::uuid),
    is_absence,
    time_type,
    COALESCE(time_type_id, '00000000-0000-0000-0000-000000000000'::uuid)
  );