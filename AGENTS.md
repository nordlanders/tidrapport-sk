# Architecture rules

- Report breakdowns use wrapping HTML labels outside charts: a separate legend for project/user pies and labels above activity bars, so long names remain readable.
- Enforce the ban on employee approval through both time-entry INSERT and UPDATE database checks, preserving ownership, project eligibility and separate admin/organization-scoped approver policies; client-controlled writes must not bypass review.
- Run live security regression tests only with explicitly supplied temporary employee sessions, cleaning up their own entries; never mutate real accounts for testing.
- A project with a POB number is billed: validate the number (digits only, minimum length) and restrict its time entries to billable time types in database triggers as well as in `src/lib/project-billing.ts`, so no client can bypass it.
- Resolve who may approve whose time in the database function `approver_can_access_user` (approvers: assigned organizations; line managers: own organization plus assigned ones, never themselves) and reuse it in every policy; `src/lib/approval-scope.ts` mirrors it for display only.
- Use the security-invoker active_projects view for active-project pickers; scheduled end dates expire at Stockholm midnight without polling or rewriting historical reports.
- Decide who may pick a project and report time on it in the database function `project_open_to_user` (shared projects, current members, organizations selected on the project) and reuse it in project visibility and time-entry write policies, so the UI cannot widen access.
- Capture project creator identity and name in an immutable database trigger, not client payloads; preserve the name snapshot and leave legacy creators unknown to avoid forged or guessed attribution.
- Enforce OPEX/CAPEX number exclusivity and format in the database and mirror validation in `project-cost-type`; reuse its labels for current and historical time reporting to keep classification consistent.
- Treat system/service/object as one shared project type; derive the compatibility link field in a database trigger, and enforce seven-digit object numbers and exclusion of OPEX/CAPEX with constraints mirrored in `project-cost-type`, so labels and numbering rules cannot drift.
- Appoint project managers per project in `project_managers` and grant them read-only access to that project's time through `is_project_manager`/`can_view_project` and a dedicated SELECT policy; never widen write, approval or absence access, so follow-up cannot bypass review.
