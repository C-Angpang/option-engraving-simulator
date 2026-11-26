# Three-option simulator implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Support three grade goals, per-goal numerical thresholds and honest gold/box/cash accounting throughout the simulator.

**Architecture:** Extract static option data, use a shared browser/CommonJS engine for exact grade expectations, real rolls and seeded economy jobs, then connect all three UI workflows to this engine. Preserve static hosting without runtime dependencies.

**Tech Stack:** JavaScript, HTML/CSS, Node built-in test runner, Playwright verification.

**Spec:** docs/superpowers/specs/2026-11-26-three-option-quality.md

## Global Constraints
- Three distinct options; one engraving lock; C/B/A/S = 50/30/15/5; lock multiplier 10.
- Quality tiers 1..10 uniform; goals 1/2/3/X; all values reroll independently.
- Keep actual finite pools, no duplicate option types, unchanged basic costs and budgets.
- Auction gold is not a sink; only actual configured purchases produce cash spending.

## Review Focus
- Disabled grade goals with a quality threshold must reject rather than silently create a target.
- Locked or insufficient preferred-option pools must terminate with a helpful error.
- Already-passing quality and initial multi-goal successes must not pay again.
- Zero budgets, fractional expenses and all-X quality goals must not create free purchases or loops.
- Saved settings from the old schema must not reintroduce obsolete modes/counts.

### Task 1: Shared calculation and rolling engine
Files: assets/engine.js, assets/options.js, tests/engine.test.cjs, package.json.
Interfaces: goal normalization, gradeAnalysis(config), qualityAnalysis(goals), rollEngraving(lines,lock,pool,rng), rollQuality(lines,rng), meetsGrades/quality, purchaseBox(account,settings).
- [x] Write numerical regression, duplicate/lock, goal-assignment and accounting tests; run and observe failures.
- [x] Implement exact finite-pool distributions and sampled grade jobs, rolling, thresholds and purchase accounting.
- [x] Run tests and commit.

### Task 2: Finite-budget economy
Files: assets/engine.js, tests/economy.test.cjs.
Interfaces: runEconomy(settings) uses grade jobs and price accounting and returns daily/tier expenditure, completion, boxes, transfers and sera.
- [x] Write tests for zero budget, purchases by route, inventory, shared goals, budget bounds and deterministic seeds; observe failures.
- [x] Implement nine-piece grade-first then optional quality jobs and seeded budget scheduling.
- [x] Run complete suite and commit.

### Task 3: Replace obsolete workflows and verify UI
Files: index.html, assets/styles.css, assets/app.js, README.md, tests/ui-contract.test.cjs, tests/browser-check.cjs.
Interfaces: calculator and experience use independent goal snapshots and the shared engine; economy settings are editable and saved under a new schema.
- [x] Write UI contract tests for three goals, quality selectors, removed legacy count controls and asset loading; observe failures.
- [x] Preserve visual palette and actual preference lists; implement calculator, manual lock/roll/adjustment, autosimulation, economic settings and new-schema persistence.
- [x] Run Node suite, real desktop/mobile browser checks, accessibility/error checks and review whole branch.
- [ ] Commit verified changes; create and attach a reviewable PR.
