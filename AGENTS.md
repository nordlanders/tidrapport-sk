# Architecture rules

- Report breakdowns use wrapping HTML labels outside charts: a separate legend for project/user pies and labels above activity bars, so long names remain readable.
- Enforce the ban on employee approval through both time-entry INSERT and UPDATE database checks, preserving ownership, project eligibility and separate admin/organization-scoped approver policies; client-controlled writes must not bypass review.
- Run live security regression tests only with explicitly supplied temporary employee sessions, cleaning up their own entries; never mutate real accounts for testing.
- A project with a POB number is billed: validate the number (digits only, minimum length) and restrict its time entries to billable time types in database triggers as well as in `src/lib/project-billing.ts`, so no client can bypass it.
- Use the security-invoker active_projects view for active-project pickers; scheduled end dates expire at Stockholm midnight without polling or rewriting historical reports.
