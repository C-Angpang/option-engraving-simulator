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
