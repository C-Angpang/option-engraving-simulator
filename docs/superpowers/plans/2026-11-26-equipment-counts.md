# Equipment Counts and Box Demand Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Model actual nine-item rarity counts, unlimited sera quality demand, and one-item 1.3m-gold target reachability.
**Architecture:** Keep shared engine and existing three UI tabs; extend the calculator with a separate budget analysis table. Preserve economic spending and rate outputs.
**Tech Stack:** Static JavaScript, Node tests, Playwright, standalone HTML builder.
**Spec:** docs/superpowers/specs/2026-11-26-equipment-counts-design.md

## Global Constraints
- Always 3 distinct kinds, one lock, C/B/A/S default 50/30/15/5%, preference ratio 10% rounded by finite pool.
- Fixed item totals weapon1, armor5, acc3. Quality 10 independent tiers, 1 best; X ignores value.
- Sera unrestricted, owned boxes0, all numerical-goal users participate. Gold budgets remain finite.
- No public-site or PR publication in this task.

## Review Focus
- Legacy percentage settings must migrate without losing goals/income or generating invalid counts.
- A mixed user must own exactly the specified items rather than select one rarity for the whole set.
- Zero quality goals and unfinished grade goals must not cause fictitious box purchases.
- Budget success probabilities must include simultaneous wins and exclude duplicate kinds.
- Unlimited cash must not bypass grade gold requirements or auction gold limits.

### Task 1: Shared model and budget probability
**Files:** assets/engine.js, tests/economy.test.cjs, tests/engine.test.cjs
**Interfaces:** equipmentFromMix(mix), equipmentForTier(tier), budgetAnalysis(config,budget) -> {probability,meanGold,expectedSpent}; runEconomy uses equipment matrix and reports theoretical quality boxes.
- [x] Add failing tests for exact mixed costs, invalid slot totals, legacy migration, unrestricted sera/zero inventory, all-X and zero-grade-budget behavior, closed-form single and two-stage probabilities.
- [x] Run npm test and confirm expected failures.
- [x] Implement count conversion, actual per-piece jobs, unconditional quality participation, unlimited sera, and exact budget probability.
- [x] Run npm test; commit shared model.

### Task 2: Settings, calculator, and deliverable
**Files:** assets/app.js, index.html, assets/styles.css, README.md, tests/economy-dashboard.cjs, tests/browser-regressions.cjs, tests/browser-check.cjs
**Interfaces:** Uses Task1 model and budget results; migrates existing schema5 tiers in place, stripping obsolete cohort fields.
- [x] Add failing browser cases for count edits/validation/persistence, removed fields, legacy migration, budget panel, and box demand.
- [x] Run browser cases and confirm failures.
- [x] Implement count matrix form, shared count summaries, remove cash/inventory inputs, and display 19 budget targets and theoretical box demand.
- [x] Run Node and desktop/mobile browser checks, build and verify standalone; update docs, commit, and copy downloadable HTML/report.
- [x] Fresh code review of this change, fix material issues with RED→GREEN tests, then final checks.
