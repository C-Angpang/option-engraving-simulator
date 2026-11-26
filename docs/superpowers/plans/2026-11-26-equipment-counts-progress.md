# SDD ledger — plan: docs/superpowers/plans/2026-11-26-equipment-counts.md

- Authorization: user explicitly requested these changes to the established simulator; execute inline in existing isolated feature checkout without another approval round.
- Pre-flight: Task2 consumes equipment count normalization and budget math from Task1. Use the same model for displayed settings and actual simulation jobs.
- Decisions: retain finite gold and grade-first nine-item flow; show theoretical completed-grade box demand beside period demand. Legacy % must round to whole items, with allocation visible/editable.

- Task 1: complete; five expected RED cases, then Node suite25/25 GREEN. Mixed costs use actual per-slot items; legacy percentages round deterministically; unrestricted sera buys every box; exact budget probabilities include early simultaneous wins.

- Task 2: UI count-matrix, unrestricted manual cash, theoretical box demand,19-row fixed10% budget comparison implemented. Initial three new browser cases RED→GREEN; existing whole-population results retained.
- Final review: four material issues reproduced and fixed RED→GREEN: comparison drift from shared ratio, stale disabled preset drafts, near100% displayed as guarantee, and low-price synchronous performance. Performance case improved from5s to8ms; Node suite26/26 GREEN.
- Scope ruling: manual single-box use remains available before grade completion, as explicitly designed in the existing experience; automatic tuning and economy remain grade-gated.

- Final verification:26 Node tests,16 standalone browser cases and standalone desktop/mobile flow passed; screenshots inspected; no overflow or page errors. Build and diff whitespace checks passed. CSV contains114 scenarios (19 goals ×3 equipment rarities ×2 pools). No deferred material findings or publishing attempt.
