# SDD ledger — plan: docs/superpowers/plans/2026-11-26-three-option-quality.md

- Baseline: legacy calculator parsed and returned finite costs; no existing test suite.
- Isolation: dedicated fresh clone on codex/three-option-quality; original shared workspace unaffected.
- Execution: user explicitly approved the rules and requested implementation; proceed inline without another approval round.
- Pre-flight: engine interfaces are shared by economy and UI; tests pin the finite-pool and threshold contracts first.

- Task 1: complete; 8 engine tests green after missing-engine RED.
- Task 2: complete; 13 total tests green. Completion counters accumulate integer people before division to avoid floating-point percentages above 100%.

- Task 3: implementation complete; 15 Node tests, all 64 three-grade combinations, desktop/mobile Playwright flow, file-to-HTTP browser harness correction, git diff --check passed.
- Browser screenshots inspected: compact responsive calculator, clear disabled X rows, separated gold/cash accounting.
- Product defaults: retain original physical preferred lists; monetary and quality participation assumptions are editable; new cash budget is zero rather than an invented spend.

- Final review: fixed all eight Important findings with failing regressions first: impossible quality automation; manual lock preservation; zero-probability grade automation; already-owned S; exact-budget percent accrual; grade/quality summary pairing; integer percentage round-trip; malformed saved settings. Node suite 18/18, browser regressions 6/6, original desktop/mobile flow green.
- Final scope ruling: restored the original configurable per-user rarity mixes instead of replacing them with fixed cohort rarities; fixed rarity remains selectable for comparisons.

- User follow-up: restored the omitted whole-population dashboard as the initial view, with five visible cohorts, first-day/period spending, stated consumption-rate denominators, source gold, and cohort spending contributions. Inactive cohorts contribute configured gold supply; legacy four-cohort settings retain their values and gain the residual inactive lower cohort.
- Follow-up review: reproduced and fixed invalid inactive saved goals, stale loading/error results after unreachable goals, and rounded/missing cohort headcounts with failing browser tests first. Weighted expected headcounts are displayed precisely; unclassified shares explicitly assume no participation/income.
- Follow-up verification: 22 unit tests, 4 dashboard browser cases against both source and standalone HTML, 6 browser regressions, and standalone desktop/mobile flow pass. `git diff --check` is clean; delivered HTML hash matches the build. Public-site/PR publication remains unchanged.
