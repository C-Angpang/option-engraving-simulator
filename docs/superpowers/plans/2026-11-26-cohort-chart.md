# Cohort cumulative spending chart follow-up

User request: before publishing, remove auction transfers from the period cumulative spending chart and add a stacked view by user cohort.

- [x] Record per-cohort daily engraving spending, including zero histories for inactive cohorts; retain existing purchase accounting elsewhere.
- [x] Show one cumulative engraving line and a switch to cohort-colored cumulative stacked bars, with matching totals and hover values. Long periods use at most28 sampled dates including first/last.
- [x] Verify first/last totals, auction exclusion, inactive cohorts, zero spending,1/730-day periods, and responsive mobile layout.
- [x] Build and verify downloadable standalone HTML. Do not publish to GitHub in this change.

Verification: new engine conservation test and two browser cases failed before implementation, then passed. Full Node suite27/27. Standalone dashboard+chart cases6/6, desktop/mobile workflow passed; final responsive chart cases2/2. Desktop and mobile screenshots inspected; git diff --check clean.
