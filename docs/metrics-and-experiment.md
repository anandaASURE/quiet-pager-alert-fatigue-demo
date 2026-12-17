# Metrics and Experiment Plan — Quiet Pager (Concept)

*Concept project notice: all targets below are hypotheses marked `[ASSUMPTION]`, with zero real telemetry collected yet.*

## North Star Metric
**Actionable Pages per Outage**
- **Definition:** Average number of wake-up pages sent to an on-call engineer for each distinct real production outage.
- **Formula:** `Total wake-up pages delivered during outage windows / Distinct confirmed outages`
- **Why this metric:** Raw alert volume can spike because of noisy monitors. Counting wake-up pages per real outage measures whether Maya actually gets fewer sleep interruptions without losing visibility.
- **Target:** `[ASSUMPTION: Reduce storm wake-up pages from >=10 to <=1.5 per outage]`

## Supporting Metrics
1. **Storm Collapse Ratio:** `1 - (Collapsed incidents / Total raw alerts fired in storm windows)` `[ASSUMPTION: >= 75% reduction during multi-service storms]`
2. **Grouping Accuracy Rate (`s07`):** `Count of YES ratings / Total rated incidents` `[ASSUMPTION: >= 80% YES]`
3. **Median Time to First Ack (Night Hours):** `Median(first ack timestamp - first alert timestamp)` `[ASSUMPTION: <= 3 min]`

## Guardrail Metrics
1. **Missed or Delayed P1 Rate:** Share of distinct P1 outages delayed > 5 min because alerts were muted or grouped into another ticket. `[ASSUMPTION: 0% missed P1s; stop experiment if > 0.5%]`
2. **Split Override Rate (`s09`):** `Incidents where engineer taps Split out / Total grouped incidents` `[ASSUMPTION: <= 15%]`

## A/B Test Design
- **Hypothesis:** Collapsing related alerts into one root-cause incident with a 1-tap `Ack + mute repeats 30 min` option (`s02`–`s06`) will reduce actionable wake-up pages per outage by at least 50% `[ASSUMPTION]` without increasing delayed P1s.
- **Control vs. Variant:**
  - **Control:** Standard individual alert notifications (like `s01`).
  - **Variant:** Quiet Pager Alert Storm Collapse (`s02`–`s09`) with 90s default window and `Always page for new service` ON.
- **Eligible users:** Backend engineering teams on primary on-call rotation with at least 3 connected services `[TO FILL: team count and weekly outage volume from baseline logs]`.
- **Primary metric:** Actionable Pages per Outage (cluster-randomized by on-call team-week so teammates share one experience and do not contaminate incidents).
- **Minimum run time & sample size reasoning:** Because P1/P2 outages are clustered and relatively rare compared to consumer clicks, I would compute baseline mean and variance of pages-per-outage from 90 days of historical logs, pick cluster size at the team-week level (adjusting for intra-team correlation), power for 80% power at alpha = 0.05 to detect a >=40% drop, and run at least 4 to 6 full rotation cycles (usually 4–6 weeks) to cover weekday deploys and weekend batch jobs `[TO FILL: exact N after reading historical incident frequency]`.
- **Decision rules:**
  - **Ship:** Statistically significant drop in Actionable Pages per Outage, Grouping Accuracy >= 80% `[ASSUMPTION]`, and Missed/Delayed P1 Rate <= 0.5%.
  - **Iterate:** Pages drop, but Split Override Rate > 15% or Grouping Accuracy < 70% — adjust default grouping window (`30s` vs `90s`) or dependency weights before broad rollout.
  - **Kill:** Any confirmed missed P1 outage caused by suppression, or engineers disable grouping on > 30% of shifts `[ASSUMPTION]`.

## 3 Ways This Metric Could Mislead Me
1. **Silent under-alerting:** Pages per outage drops because grouping swallowed two unrelated failures into one ticket, and nobody noticed until customers complained. (Why the P1 delay guardrail and new-service bypass exist.)
2. **Feedback selection bias on `s07`:** Engineers may only tap `NO` when angry at 2am and skip tapping `YES` when tired, making Grouping Accuracy look worse than reality—or vice versa if they auto-tap `Save` without rating.
3. **Splitting outages by hand inflates denominator:** If an engineer splits one real storm into two incidents (`s09`), `Distinct outages` rises slightly and artificially lowers pages per outage unless measured against confirmed postmortem incidents.
