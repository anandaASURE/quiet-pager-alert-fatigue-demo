# Quiet Pager: Case Study

*A concept project. Not shipped, no real users. The numbers inside the prototype are made-up sample data.*


Live demo:[GitHub Pages link](https://anandaasure.github.io/quiet-pager-alert-fatigue-demo) | [PRD](docs/Quiet-Pager-PRD.docx) | [User guide](docs/USER-GUIDE.md) | [Case study](docs/case-study.md)

---

## Why I picked this

I'm a third-year student. I've built apps, but I've never run one in production or carried a pager. I picked this problem on purpose, to see whether I could work on something outside my own experience. The honest way to do that was to read first, design second, and treat my conclusions as guesses until I could test them.

## How I learned about the problem

I started with public material instead of guessing:

- Google's free SRE book, mainly the chapters on being on-call and on monitoring.
- Public outage postmortems from companies that publish them.
- Conference talks and engineering write-ups about on-call and alert fatigue.
- Forum threads from engineers describing their own on-call weeks. I treated these as stories, not proof.

What I haven't done: been paged at 3am, or seen a real on-call setup from the inside. Everything below is a hypothesis.

## The problem

Software systems depend on each other. When one part fails, the parts that rely on it often fail too, and each can send its own alert. One real problem can turn into dozens of notifications.

My hypothesis is that this wears people down. Being woken up again and again for the same issue makes it tempting to mute or ignore alerts, and that is dangerous when a different, real problem arrives. I'd want to confirm this with people who have been on-call before I'd call it a fact.

## The idea

Quiet Pager is a mobile concept app with one feature, **Alert Storm Collapse**.

- Related alerts are grouped into a single incident. Unrelated alerts stay separate.
- The app shows its best guess at the cause, a confidence level, and three pieces of evidence, so the engineer can judge whether to trust it.
- One tap acknowledges the incident and mutes repeats for 30 minutes. Any new service still pages you.
- If the grouping looks wrong, a Split option pulls alerts out. After the incident, the engineer rates whether the grouping was right.

The demo walks through the whole story in nine screens, from a loud lock screen with dozens of alerts to a calm inbox with one incident.

## Decisions I made

**Show the reasoning, not just the answer.** An app that silences alerts for you is asking for trust. My guess is that people trust what they can inspect, so the app shows its cause, confidence and evidence. I haven't tested this.

**New services still page you.** Muting too aggressively could hide a second, unrelated outage. The cost is an occasional extra page. I chose safety over quiet, but I don't know where real engineers would draw that line.

**Keep the scope small.** History and runbooks are left out on purpose. I wanted the prototype to test one loop only: collapse the alerts, then act once.

## How I'd measure it

- **Main metric:** pages that wake someone up per real outage. Lower is better, up to a point.
- **Safety checks:** missed or delayed high-priority alerts must not go up, and the rate of Split taps shows how often grouping is wrong.
- **Experiment idea:** compare teams on normal paging against teams using grouping, randomized by team rather than by person, because on-call duty gets handed between people. Details are in the [metrics doc](docs/metrics-and-experiment.md).

## What I'm unsure about

- Whether three evidence rows are enough for someone to trust the grouping half-asleep.
- Whether a 90-second grouping window is a sensible default. Right now it's a guess.
- Whether engineers would actually rate the grouping after an incident, or skip it.

## What I'd do next

1. Talk to people who have been on-call, using the [research plan](docs/research-plan.md).
2. Show them the Why grouped and Split screens and watch where they hesitate.
3. Revise the defaults based on what I hear.

## What I learned so far

A tool that acts on someone's behalf has to show its reasoning and make mistakes easy to undo. The part I trust least is my own assumptions about on-call life, which is why the next step is talking to people who live it.

---

*Concept project for learning and portfolio purposes. Visual style inspired by modern mobile UI trends.*
