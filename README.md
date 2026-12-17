# Quiet Pager
A concept mobile app that turns an alert storm into one incident.

> **Concept project.** Not a shipped product. No real users, no backend, all data is made up.

Live demo:[GitHub Pages link](https://anandaasure.github.io/quiet-pager-alert-fatigue-demo) | [PRD](docs/Quiet-Pager-PRD.docx) | [User guide](docs/USER-GUIDE.md) | [Case study](docs/case-study.md)

---

![Quiet Pager full flow board showing 9 connected screens](docs/screenshots/board-view.png)

| 01 · Lock screen | 02 · Inbox | 04 · Why grouped |
| :---: | :---: | :---: |
| ![s01 Lock screen](docs/screenshots/s01-lock-screen.png) | ![s02 Inbox](docs/screenshots/s02-inbox.png) | ![s04 Why grouped](docs/screenshots/s04-why-grouped.png) |

## The problem
When one core component fails at 2am, connected services fail with it and fire dozens of alerts within minutes. The on-call engineer gets woken repeatedly by stacked notifications for the same underlying issue. Over time, repeated noisy nights lead to alert fatigue, where engineers mute pages or react slower `[ASSUMPTION]`.

## The idea: Alert Storm Collapse
- **Group related alerts:** Collapse an alert storm into one calm incident card while leaving unrelated alerts separate.
- **Explain the root cause:** Show the likely culprit, a calibrated confidence label (`Medium 68%`, illustrative), and 3 timestamp/history signals.
- **Act once:** Let the engineer acknowledge and mute repeat pages for 30 minutes in a single tap.
- **Safety guardrail:** Keep unrelated failures unmuted and promise that **any new service still pages you**.

## Who it's for
- **Maya (Backend engineer, on-call at 2am):** Needs to tell in 10 seconds if 47 pages are one outage and silence repeats without missing a second failure.
- **Dev (Engineering manager):** Cares about cutting noisy wake-ups across rotations while tracking grouping accuracy and safety.

## Try the demo
Open the live demo, or download the repo and double-click `prototype/index.html`. No server needed.

**5-step quick walkthrough:**
1. Open `s01` (**Lock screen**) to see the chaotic 2am pile (`47 alerts in 7 min`, illustrative), then tap **Open Quiet Pager**.
2. On `s02` (**Inbox**), inspect `INC-1042` collapsing 5 services while `batch-03 disk 81%` stays separate, or check **Settings** (`s08`).
3. Tap `INC-1042` (`s03`) to view the alert ring and per-minute spike, then tap **Why grouped?** (`s04`).
4. Try **Not right, split it** (`s09`) to pull 6 `payments-worker` alerts out into `INC-1043`, updating `s02` to 41 and 6 alerts.
5. Tap **Act** (`s05`) → **Ack + mute repeats 30 min** (`s06`) → **Mark resolved** (`s07`) to rate the grouping (`YES / PARTLY / NO`).

**Two modes:** **BOARD mode** opens by default as a Figma-style canvas of all 9 screens with adaptive curved arrows—drag phones to rearrange, scroll to zoom, or click any phone to jump into it. **PLAY mode** centers one phone with numbered flow steps and rationale on the left, live state on the right, plus `Hints`, `Back`, `Reset`, and left/right arrow keys.

## What's intentionally not working
- **History tab (`s02`):** Shows an `"history: out of scope"` toast to keep focus on active triage.
- **Open runbook button (`s05`):** Shows a `"runbook: out of scope"` toast because teams already run playbooks on laptops.

## What I decided and why
- **Explainable confidence + 3 signals over silent grouping:** Engineers distrust black-box suppression at 2am; showing raw evidence and a 1-tap `Split` sheet earns trust ([decision-log.md](docs/decision-log.md)).
- **New services always break through:** Muting everything risks hiding a real second P1 outage, so I traded maximum quiet for safety ([decision-log.md](docs/decision-log.md)).
- **Triage-only v1 scope:** Excluded historical search and in-app runbooks to validate the collapse-and-mute loop first ([decision-log.md](docs/decision-log.md)).

## How I'd measure success
My North Star metric is **Actionable Pages per Outage** (`wake-up pages delivered / distinct outages`), paired with a **Missed/Delayed P1 Rate** guardrail and a **Split Override Rate** check. I'd validate it via a team-week cluster A/B test comparing raw per-alert paging against Alert Storm Collapse ([metrics-and-experiment.md](docs/metrics-and-experiment.md)).

## What I'm unsure about
1. Does a `90s` default grouping window fit both fast HTTP services and slower async workers without merging separate incidents?
2. Will tired engineers at 2:30am tap `YES / PARTLY / NO` on `s07`, or is a daytime Slack follow-up better?
3. When a new service breaks through a 30-minute mute (`s06`), should it open a new card or append to `INC-1042`?

## Repo map
```text
quiet-pager-concept/
├── index.html                  # Redirects to prototype/index.html for GitHub Pages & double-click
├── .nojekyll                   # Serves static files directly on GitHub Pages
├── .gitignore                  # Ignores OS logs and node artifacts
├── README.md                   # Project overview and recruiter walkthrough
├── prototype/
│   ├── index.html              # Self-contained 9-screen prototype (opens via file://)
│   ├── styles.css              # Canvas, phone bezel, and screen styling
│   └── app.js                  # Screens, state (grouped, split, acked), Board & Play engine
└── docs/
    ├── Quiet-Pager-PRD.docx    # Full 13-section PRD with embedded screenshots
    ├── USER-GUIDE.md           # Step-by-step guide for Board and Play modes
    ├── decision-log.md         # 3 product tradeoffs and why I chose each
    ├── metrics-and-experiment.md # North star, guardrails, and cluster A/B test plan
    ├── research-plan.md        # Interview targets, non-leading script, blank synthesis table
    ├── case-study.md           # Portfolio case study, resume bullets, 60s pitch, Q&A
    └── screenshots/            # Real browser captures of Board view and s01–s09
```

## How I made this
I (Ananda Jana) defined the problem, user personas, 9-screen flow, scope boundaries, and product documents. AI coding tools were used to help build the interactive HTML/CSS/JS prototype and draft the supporting documents, and the visual style was inspired by modern mobile UI trends rather than an original visual identity. 

## About me
Ananda Jana 
Student at IISER TVM , School of Data Science

---
*Concept project for learning and portfolio purposes.*
