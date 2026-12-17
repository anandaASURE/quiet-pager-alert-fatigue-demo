# Research Plan — Quiet Pager (Concept)

*Status: Not run yet. No user interviews have been conducted. The synthesis table below is intentionally blank until real conversations happen.*

## Who I Should Talk To (4–5 Real Profiles & Where to Find Them)
1. **Mid-level backend engineers on primary on-call (`Maya` profile):** People who carry PagerDuty/Opsgenie on-call rotations for microservice stacks. *Where to find:* Senior students/alumni working as SWEs, local developer meetups, engineering Discord/Slack communities, or LinkedIn outreach.
2. **Engineering managers owning rotation health (`Dev` profile):** Managers who run weekly incident reviews and care about attrition and burnout. *Where to find:* College alumni network and engineering leadership communities.
3. **SRE / Platform engineers who maintain alert rules:** People who tune thresholds and deduplication rules today. *Where to find:* DevOps/SRE meetups and open-source observability forums.
4. **Engineers who recently had a noisy 2am outage:** Anyone who vented about alert storms in postmortems or public engineering blogs. *Where to find:* Screening question before interviews ("Have you been woken up twice or more for one issue in the past 60 days?").

## 7-Question Non-Leading Interview Script
1. Tell me about the last time your pager went off outside work hours—walk me through the first five minutes.
2. When that happened, how many notifications did you get, and how did you figure out what was actually broken?
3. What did you do with your phone while you were debugging on your laptop?
4. Have you ever muted or snoozed alerts during an incident? What made you hesitate or feel safe doing it?
5. Tell me about a time an alert grouping or suppression rule hid something important—or failed to group noise.
6. Which alerts would you never want bundled together, no matter how busy the shift is?
7. When an incident ends, how do you or your manager decide whether the on-call shift was too noisy?

## Interview Synthesis Table (To Fill After Real Conversations)

| Participant ID | Role & Team Size | Rotation Frequency | Last 2am Storm (Raw Alerts) | Current Workaround | Top Trust Blocker for Grouping | Alerts Never to Group |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `[TO FILL: P1]` | `[TO FILL]` | `[TO FILL]` | `[TO FILL]` | `[TO FILL]` | `[TO FILL]` | `[TO FILL]` |
| `[TO FILL: P2]` | `[TO FILL]` | `[TO FILL]` | `[TO FILL]` | `[TO FILL]` | `[TO FILL]` | `[TO FILL]` |
| `[TO FILL: P3]` | `[TO FILL]` | `[TO FILL]` | `[TO FILL]` | `[TO FILL]` | `[TO FILL]` | `[TO FILL]` |
| `[TO FILL: P4]` | `[TO FILL]` | `[TO FILL]` | `[TO FILL]` | `[TO FILL]` | `[TO FILL]` | `[TO FILL]` |
| `[TO FILL: P5]` | `[TO FILL]` | `[TO FILL]` | `[TO FILL]` | `[TO FILL]` | `[TO FILL]` | `[TO FILL]` |
