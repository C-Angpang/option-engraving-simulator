# Three-option engraving and quality adjustment

User-approved rules: always three distinct option types; at most one engraving lock; a locked line preserves its type, grade and value during engraving while two other lines are replaced. C/B/A/S probabilities remain 50/30/15/5%. Costs remain 5k/10k/30k/50k by rarity and lock multiplier 10, all configurable. Up to three desired-option minimum grades are individually selected; unused goals impose no condition. Grade order is irrelevant.

Kaleido adjustment preserves all types/grades and independently replaces all three values with uniform tiers 1..10 (1 best), including the engraving-locked line. Each grade goal has its own quality threshold 1/2/3/X; threshold n accepts tiers 1..n. X ignores that line's value. No numerical-value lock. Existing passing values require zero additional boxes in the experience. Conditional expectations when currently unmet are 1/product(threshold/10).

Preserve weapon/armor/accessory option pools, duplicate exclusion, preference selection, nine-piece equipment coverage, calculator/economy/experience workflows and adjustable budgets. Remove random option counts, two-line goal ceiling and obsolete upgrade/add modes. Reuse the existing palette and static GitHub Pages deployment.

Grade cost expectations must use actual finite pools (68/38/38), round the preference fraction to a count as before, account for successes on the initial three-line roll, and skip failed rolls analytically for speed. Show box quantities separately from gold and cash. Initial price assumptions are 500 sera and 250k auction gold, adjustable. Auction spending is a transfer, not system gold removal; existing inventory boxes consume no new purchasing budget.

Economy compares a finite 84-day budget with unlimited target expectations; use seeded cohort samples and nine pieces (weapon, five armor, three accessories). Initial gold/income/population defaults remain; initial target presets follow user discussion (elite SSS, upper SS, middle S, lower A). Quality participation/goals and cash budgets are explicitly editable assumptions. No implicit creation of gold from cash conversion. Cash spending can only occur within configured cash budgets.

Deliver a verified feature branch/PR, not an unreviewed production merge.
