# Decision Log — Quiet Pager (Concept)

Three key product decisions I made while scoping Alert Storm Collapse, what else I considered, and why I picked each option.

## Decision 1: Explainable Confidence + 3 Signals vs. Black-Box Auto-Collapse
- **Options considered:**
  1. Collapse alerts silently with no explanation (lowest screen count).
  2. Show a percentage score only (e.g., "68% match").
  3. Show likely root cause, a calibrated confidence label (`Medium 68%`, illustrative), and 3 plain evidence rows (`s04`), paired with a 1-tap `Split` sheet (`s09`).
- **What I chose:** Option 3.
- **Why:** On-call engineers at 2am do not trust hidden rules. If the app guesses wrong once, they turn grouping off forever. Showing which alert fired first, how many followed in 90s, and a similar past incident gives Maya enough context to verify or split out 6 alerts in seconds.

## Decision 2: Always Page for New Services vs. Mute Whole Incident Quietly
- **Options considered:**
  1. Silence all alerts for 30 minutes once Maya taps Ack.
  2. Mute repeats for already-grouped services only, while breaking through immediately if a new service starts failing (`s05` note + `s06` "Still watching" + `s08` default-on toggle).
- **What I chose:** Option 2.
- **Why:** The worst failure mode of alert grouping is hiding a real second outage inside an acknowledged storm. Keeping new services unmuted adds slight risk of an extra page during cascading rollouts, which is a safer tradeoff than missing a fresh P1 outage.

## Decision 3: Mobile Triage Scope vs. In-App Runbooks & History
- **Options considered:**
  1. Build full runbook execution, postmortem search, and alert grouping in v1.
  2. Focus only on the 2am mobile storm-collapse loop (`s01`–`s09`), leaving `History` (`s02`) and `Open runbook` (`s05`) visibly scoped out with toast messages.
- **What I chose:** Option 2.
- **Why:** Most teams already run playbooks on laptops or existing wikis. Shipping a tight triage-and-silence loop first lets me test whether engineers trust grouping before investing in a full mobile incident command suite.
