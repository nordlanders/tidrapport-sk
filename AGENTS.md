# Architecture rules

- Report breakdowns use wrapping HTML labels outside charts: a separate legend for project/user pies and labels above activity bars, so long names remain readable.
- Enforce the ban on pre-approved time-entry inserts in database policy, leaving existing ownership, project eligibility and update rules intact; client-controlled creation must not bypass review.
- Run live security regression tests only with explicitly supplied temporary employee sessions, cleaning up their own entries; never mutate real accounts for testing.