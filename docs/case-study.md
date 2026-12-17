# Case Study — Quiet Pager (Concept Project)

*Concept project, not shipped, no real users. All telemetry numbers inside the prototype are illustrative.*

## Context
I am a 3rd-year student building a PM internship portfolio. I wanted a technical B2B developer-tool concept where the hardest problem is not adding UI, but earning user trust when software automates a high-stakes decision.

## Problem
During a production outage, one failing dependency (such as a primary database) cascades into errors across downstream APIs and workers. An on-call engineer woken at 2am gets hit by dozens of stacked notifications across multiple services. Over time, repeated pages for one root issue cause alert fatigue `[ASSUMPTION: many engineers mute notifications or react slower after multi-page nights]`.

## What I'd Build
**Alert Storm Collapse** inside Quiet Pager (`s01`–`s09`):
- Collapses cascading alerts into one incident card (`INC-1042`) while leaving unrelated alerts (`batch-03`) separate (`s02`).
- Shows a likely root cause, a calibrated confidence label (`Medium 68%`, illustrative), and 3 inspectable evidence signals (`s04`).
- Lets the engineer act once (`Ack + mute repeats 30 min` on `s05`) with a clear promise: **new services still page you** (`s06`).
- Includes a 1-tap `Split` sheet (`s09`) for misgrouped alerts, a lightweight accuracy rating (`s07`), and transparent settings (`s08`).

## Key Decisions
1. **Explainable root cause + 3 signals over silent grouping:** Engineers refuse to trust black-box suppression at 2am.
2. **New-service bypass ON by default:** Safety beats maximum silence; missing a second P1 outage is worse than getting one extra page.
3. **Out-of-scope discipline:** Kept `History` and `Open runbook` as safe dead stubs so the prototype tests only the collapse-and-act loop.

## How I'd Measure It
- **North Star:** Actionable Pages per Outage (`Total wake-up pages / Distinct outages`), paired with a **Missed/Delayed P1 Rate** guardrail and a **Split Override Rate** check.
- **Validation:** Team-week cluster A/B test comparing standard per-alert paging against Alert Storm Collapse (`docs/metrics-and-experiment.md`).

## What I'd Do Next
1. Run 5–8 non-leading interviews using `docs/research-plan.md` to fill in real baseline storm patterns.
2. Test `s04` (Why grouped) and `s09` (Split) with on-call engineers to see whether 3 signals are enough to tap `Ack + mute` confidently.
3. Tune the default grouping window (`30s` vs `90s` vs `5m`) using shadow-mode incident logs before enabling live muting.

## What I Learned
Designing developer tools taught me that automation fails when users cannot see why it acted or undo it fast. Even a simple confidence pill plus a `Split` button matters more than trying to look 99% smart.

---

## Resume Bullets (Concept Project)
- Designed **Quiet Pager**, a 9-screen interactive mobile concept (`HTML/CSS/JS`) for Alert Storm Collapse that groups cascading outage alerts into one root-cause incident while keeping unrelated services unmuted (`[TO FILL: link to live demo]`).
- Authored a 13-section PRD, decision log, and cluster A/B experiment plan targeting **Actionable Pages per Outage**, with safety guardrails for delayed P1s and split overrides (`[TO FILL: outcomes after user testing with N engineers]`).
- Defined explainable grouping UX (3 evidence signals, conservative confidence meter, and 1-tap `Split` sheet) to address on-call trust blockers `[TO FILL: validation findings from interviews]`.

## 60-Second Interview Pitch
"At 2am, one database slowdown can break five microservices and wake an engineer with 40+ alerts for a single problem. Most people either suffer through the noise or mute alerts blindly and risk missing a second outage. For my concept project Quiet Pager, I designed Alert Storm Collapse: it bundles related alerts into one incident card, shows the likely root cause with three plain evidence signals so the engineer trusts it, and lets them mute repeats in one tap while guaranteeing that any new service still pages them. I built a clickable 9-screen prototype that runs locally with no backend, wrote a full PRD with explicit non-goals like excluding runbooks, and designed a team-level experiment around Actionable Pages per Outage with a zero-missed-P1 guardrail."

## 5 Likely Interview Questions & Answer Skeletons
1. **Why not mute everything after Ack?** -> Missing a second unrelated P1 outage is an asymmetric catastrophic risk; keeping new services unmuted protects safety even if it costs an occasional extra page.
2. **How did you decide what to cut from v1?** -> Runbooks and historical search already live on laptops/wikis; the core hypothesis to prove first is whether engineers trust mobile grouping at 2am.
3. **What if the grouping model is wrong?** -> `s04` caps confidence honestly, shows 3 raw timestamp/history signals, and links directly to `s09` (`Split`) in one tap; Split rate doubles as a guardrail metric.
4. **Why cluster-randomize by team-week instead of user-level A/B?** -> On-call rotations hand off incidents across teammates; user-level splitting would cause cross-contamination on the same outage.
5. **What is your biggest assumption right now?** -> That 90 seconds is a sensible default storm window and that engineers at 2:30am will tap a 1-word accuracy check (`s07`) without skipping it.
