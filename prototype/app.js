(function () {
  "use strict";

  // Small shared state object (core flags: grouped, split, acked + screen controls)
  function createInitialState() {
    return {
      grouped: true,
      split: false,
      acked: false,
      groupingWindow: "90s",
      neverGroupPayments: false,
      alwaysPageNewService: true,
      feedbackChoice: null,
      feedbackNote: "",
      splitChecks: [true, true, true, true, true, true],
      incidentElapsedSec: 7 * 60 + 14, // 02:07 -> 02:14
      muteRemainingSec: 30 * 60,
      silencedElapsedSec: 0
    };
  }

  let state = createInitialState();
  let currentScreenId = "s01";
  let historyStack = ["s01"];
  let currentMode = "board"; // "board" | "play"
  let hintsEnabled = true;
  let lastNavDirection = "none"; // "forward" | "back" | "none"
  let toastTimer = null;
  let liveTickInterval = null;
  let countupRafIds = [];
  let stateLog = [
    "Booted at s01 (LOCK SCREEN). grouped=true, split=false, acked=false."
  ];

  const SPLIT_ALERTS = [
    "02:08:11 · payments-worker retry_limit",
    "02:08:44 · payments-worker webhook_502",
    "02:09:19 · payments-worker queue_lag",
    "02:10:02 · payments-worker retry_limit",
    "02:11:15 · payments-worker webhook_502",
    "02:12:08 · payments-worker queue_lag"
  ];

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatMMSS(totalSeconds) {
    const clamped = Math.max(0, Math.floor(totalSeconds));
    const mins = String(Math.floor(clamped / 60)).padStart(2, "0");
    const secs = String(clamped % 60).padStart(2, "0");
    return `${mins}:${secs}`;
  }

  function getAlertCounts() {
    if (state.split) {
      return {
        incAlerts: 41,
        incServices: ["checkout-api", "postgres-primary", "redis-cache", "api-gateway"],
        splitAlerts: 6,
        bars: [
          { t: "02:07", c: 2, spike: false },
          { t: "02:08", c: 13, spike: true },
          { t: "02:09", c: 10, spike: true },
          { t: "02:10", c: 7, spike: false },
          { t: "02:11", c: 4, spike: false },
          { t: "02:12", c: 3, spike: false },
          { t: "02:13", c: 2, spike: false }
        ],
        topTypes: [
          { name: "pg_pool_exhausted", count: 19 },
          { name: "http_503_checkout", count: 16 },
          { name: "redis_timeout", count: 6 }
        ]
      };
    }
    return {
      incAlerts: 47,
      incServices: [
        "checkout-api",
        "postgres-primary",
        "redis-cache",
        "payments-worker",
        "api-gateway"
      ],
      splitAlerts: 0,
      bars: [
        { t: "02:07", c: 2, spike: false },
        { t: "02:08", c: 14, spike: true },
        { t: "02:09", c: 11, spike: true },
        { t: "02:10", c: 8, spike: false },
        { t: "02:11", c: 5, spike: false },
        { t: "02:12", c: 4, spike: false },
        { t: "02:13", c: 3, spike: false }
      ],
      topTypes: [
        { name: "pg_pool_exhausted", count: 19 },
        { name: "http_503_checkout", count: 16 },
        { name: "redis_timeout", count: 7 }
      ]
    };
  }

  // Screens data array: easy to edit (id, title, note, render)
  const SCREENS = [
    {
      id: "s01",
      title: "Lock screen",
      note: "Shows the raw 2am pain before Quiet Pager intervenes: 47 alerts piled into chaotic notifications across 7 minutes. The loud notification pile makes the calm inbox on the next screen legible immediately.",
      render: function () {
        const notifs = [
          { svc: "checkout-api", msg: "CRIT: HTTP 503 rate 42%", time: "02:14", cls: "is-orange" },
          { svc: "postgres-primary", msg: "ERR: max_connections reached", time: "02:13", cls: "is-dark" },
          { svc: "payments-worker", msg: "WARN: webhook timeout 502", time: "02:13", cls: "is-white-tilt" },
          { svc: "checkout-api", msg: "CRIT: /pay latency > 8000ms", time: "02:12", cls: "" },
          { svc: "redis-cache", msg: "ERR: read timeout replica-2", time: "02:11", cls: "is-orange" },
          { svc: "postgres-primary", msg: "CRIT: pool queue 184 waiting", time: "02:10", cls: "is-dark" },
          { svc: "checkout-api", msg: "CRIT: pod restart loop", time: "02:09", cls: "is-white-tilt" },
          { svc: "api-gateway", msg: "ERR: upstream 504 burst", time: "02:08", cls: "" },
          { svc: "postgres-primary", msg: "WARN: conn saturation 99%", time: "02:07", cls: "is-orange" }
        ];

        return `
          <div class="s01-chaos">
            <div class="s01-clock-block">
              <div class="s01-time">02:14</div>
              <div class="s01-date">On-call shift · 47 unread</div>
            </div>
            <div class="s01-banner">
              <span>Without Quiet Pager: <strong>47 alerts in 7 min</strong></span>
              <span class="illustrative-tag">Illustrative</span>
            </div>
            <div class="s01-pile" aria-label="Stacked pager notifications">
              ${notifs
                .map(
                  (n, idx) => `
                  <div class="s01-notif ${n.cls} stagger-item" style="--i:${idx};">
                    <span>[${escapeHtml(n.svc)}] ${escapeHtml(n.msg)}</span>
                    <span>${n.time}</span>
                  </div>`
                )
                .join("")}
            </div>
            <div class="s01-cta-wrap">
              <button class="s01-cta" type="button" data-goto="s02" data-hint="true">Open Quiet Pager</button>
            </div>
          </div>
        `;
      }
    },
    {
      id: "s02",
      title: "Inbox",
      note: "Replaces dozens of repeating pages with one grouped incident card while keeping unrelated alerts separate. Maya can see what broke, how many services are involved, and whether anything outside the storm needs attention.",
      render: function () {
        const counts = getAlertCounts();
        const summaryText = state.split
          ? "47 alerts → 2 incidents"
          : "47 alerts → 1 incident";
        const statusChip = state.acked
          ? `<span class="s02-badge-count">Muted 30m</span>`
          : `<span class="s02-badge-count">${state.split ? "2 active" : "1 active"}</span>`;

        const splitCardHtml = state.split
          ? `
            <button class="secondary-incident-card stagger-item" style="--i:1;" type="button" data-action="toast-split-card">
              <div class="ticket-head">
                <span class="chip chip-dark">INC-1043</span>
                <span class="chip chip-orange">6 alerts</span>
              </div>
              <h3>Payments worker retries</h3>
              <div class="chip-grid">
                <span class="chip">payments-worker</span>
              </div>
              <div class="mono-small">Split out by Maya · Illustrative</div>
            </button>
          `
          : "";

        return `
          <div class="s02-header">
            <div class="s02-header-left">
              <span class="s02-kicker">On-call shift</span>
              <span class="s02-selector">ON-CALL: MAYA <span aria-hidden="true">⌄</span></span>
            </div>
            <div class="s02-header-right">
              <button class="round-icon-btn" type="button" data-action="toast" data-toast="47 alerts collapsed into active inbox" aria-label="Notifications">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 01-3.46 0"/></svg>
              </button>
              <div class="avatar-circle" title="Maya">M</div>
            </div>
          </div>

          <div class="app-body">
            <div class="s02-summary-pill">
              <span>${summaryText}</span>
              <div style="display:flex;align-items:center;gap:6px;">
                <span class="illustrative-tag">Illustrative</span>
                ${statusChip}
              </div>
            </div>

            <button class="ticket-card stagger-item" style="--i:0;" type="button" data-goto="s03" data-hint="true">
              <div class="ticket-head">
                <span class="ticket-tag-dark">INC-1042</span>
                <span class="ticket-tag-soft">${counts.incAlerts} alerts</span>
              </div>
              <h2 style="font-size:21px;">Checkout failing</h2>
              <div class="chip-grid">
                ${counts.incServices
                  .map((s) => `<span class="chip">${escapeHtml(s)}</span>`)
                  .join("")}
              </div>
              <div class="ticket-divider"></div>
              <div class="ticket-footer">
                <span style="font-size:12px;font-weight:600;">
                  ${state.acked ? "Muted for 30 min" : "Likely root: postgres-primary"}
                </span>
                <span class="ticket-cta-pill">Inspect ↗</span>
              </div>
            </button>

            ${splitCardHtml}

            <div class="unrelated-card stagger-item" style="--i:2;">
              <div class="ticket-head">
                <span style="font-size:13px;font-weight:600;">batch-03 disk 81%</span>
                <span class="chip chip-grey">Not grouped: unrelated</span>
              </div>
              <div class="mono-small">Did not match checkout storm window or dependency chain.</div>
            </div>
          </div>

          <div class="bottom-nav-wrap">
            <nav class="bottom-nav" aria-label="Primary app navigation">
              <button class="nav-btn is-active" type="button" aria-current="page">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 13h5l2 3h4l2-3h5"/></svg>
                <span>Inbox</span>
              </button>
              <button class="nav-btn is-dead" type="button" data-action="toast" data-toast="history: out of scope">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
                <span>History</span>
              </button>
              <button class="nav-btn" type="button" data-goto="s08">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09a1.65 1.65 0 00-1-1.51 1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09a1.65 1.65 0 001.51-1 1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/></svg>
                <span>Settings</span>
              </button>
            </nav>
          </div>
        `;
      }
    },
    {
      id: "s03",
      title: "Incident detail",
      note: "Gives Maya a calm 10-second triage summary: how long the incident has lasted, the volume spike per minute, and the top error types. She can jump straight to actions or verify why the alerts were grouped.",
      render: function () {
        const counts = getAlertCounts();
        const maxBar = Math.max(...counts.bars.map((b) => b.c), 1);
        const radius = 42;
        const circ = 2 * Math.PI * radius;
        const ringFill = state.split ? circ * 0.72 : circ * 0.84;

        return `
          <div class="app-header">
            <button class="btn-compact" type="button" data-goto="s02">← Inbox</button>
            <div class="app-header-title">INC-1042</div>
            <span class="chip ${state.acked ? "chip-lime" : "chip-orange"}">${state.acked ? "Muted" : "Open"}</span>
          </div>
          <div class="app-body">
            <div class="dark-stats-card">
              <div class="dark-stats-top">
                <div>
                  <div style="font-size:15px;font-weight:700;">Checkout failing</div>
                  <div class="mono-small" style="color:rgba(255,255,255,0.68);">
                    Since 02:07 · <span data-live-countup="incident">${formatMMSS(state.incidentElapsedSec)}</span>
                  </div>
                </div>
                <span class="illustrative-tag">Illustrative</span>
              </div>

              <div class="dark-stats-grid">
                <div class="ring-wrap">
                  <svg width="108" height="108" viewBox="0 0 108 108" aria-hidden="true">
                    <circle cx="54" cy="54" r="${radius}" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="10" />
                    <circle cx="54" cy="54" r="${radius}" fill="none" stroke="#D7F25C" stroke-width="10" stroke-linecap="round"
                      stroke-dasharray="${ringFill.toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 54 54)" />
                  </svg>
                  <div class="ring-center">
                    <div class="ring-num">${counts.incAlerts}</div>
                    <div class="ring-sub">${counts.incServices.length} services</div>
                  </div>
                </div>

                <div class="dark-alert-rows">
                  ${counts.topTypes
                    .map(
                      (t, idx) => `
                      <div class="dark-alert-row stagger-item" style="--i:${idx};">
                        <span class="dark-row-icon">!</span>
                        <div>
                          <div class="dark-row-val"><span data-countup="${t.count}">${t.count}</span> alerts</div>
                          <div class="dark-row-name">${escapeHtml(t.name)}</div>
                        </div>
                      </div>`
                    )
                    .join("")}
                </div>
              </div>
            </div>

            <div class="card" style="padding:12px 14px;">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
                <span style="font-size:13px;font-weight:700;">${counts.incAlerts} alerts from ${counts.incServices.length} services</span>
                <span class="mono-small">per min</span>
              </div>
              <div class="bar-chart" aria-label="Alert volume per minute">
                ${counts.bars
                  .map((b) => {
                    const pct = Math.max(14, Math.round((b.c / maxBar) * 100));
                    return `
                      <div class="bar-col">
                        <span class="bar-count">${b.c}</span>
                        <div class="bar-fill ${b.spike ? "is-spike" : ""}" style="height:${pct}%;"></div>
                        <span class="bar-time">${b.t}</span>
                      </div>`;
                  })
                  .join("")}
              </div>
            </div>

            <div class="action-row">
              <button class="btn-outline" type="button" data-goto="s04" data-hint="true">Why grouped?</button>
              <button class="btn-dark" type="button" data-goto="s05">Act</button>
            </div>
          </div>
        `;
      }
    },
    {
      id: "s04",
      title: "Why grouped",
      note: "Builds trust by showing the likely root cause, a calibrated confidence label, and three concrete pieces of evidence instead of a black-box score. If the grouping looks wrong, Maya can split alerts out in one tap.",
      render: function () {
        const evidence = [
          "First alert fired at 02:07:03 on postgres-primary.",
          "41 of 47 alerts fired within 90 sec after.",
          "Similar to past incident INC-0987 (resolved by pool restart)."
        ];

        return `
          <div class="app-header">
            <button class="btn-compact" type="button" data-goto="s03">← INC-1042</button>
            <div class="app-header-title">Why grouped</div>
            <span class="illustrative-tag">Illustrative</span>
          </div>
          <div class="app-body">
            <div class="confidence-card">
              <div class="mono-meta">Likely root cause</div>
              <h2 style="font-size:18px;">Likely root: postgres-primary connection saturation</h2>
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <span class="chip chip-orange">Medium 68% (illustrative)</span>
              </div>
              <div class="meter-pill" aria-hidden="true"><div class="meter-fill"></div></div>
            </div>

            <div>
              <div class="mono-meta" style="margin-bottom:6px;padding-left:4px;">Evidence (3 signals)</div>
              <div style="display:flex;flex-direction:column;gap:8px;">
                ${evidence
                  .map(
                    (row, idx) => `
                    <div class="evidence-row stagger-item" style="--i:${idx};">
                      <span class="evidence-idx">0${idx + 1}</span>
                      <span>${escapeHtml(row)}</span>
                    </div>`
                  )
                  .join("")}
              </div>
            </div>

            <div style="margin-top:auto;display:flex;flex-direction:column;gap:8px;">
              <button class="btn-dark" type="button" data-goto="s05" data-hint="true">This looks right</button>
              <button class="btn-outline" type="button" data-goto="s09">Not right, split it</button>
            </div>
          </div>
        `;
      }
    },
    {
      id: "s05",
      title: "Actions",
      isSheet: true,
      underlayId: "s03",
      note: "Lets Maya silence repeat pages with one tap while promising that alerts from new services will still wake her up. Keeping ack-only, escalation, and runbook links visible preserves her familiar on-call escape hatches.",
      render: function () {
        return `
          <div class="sheet-handle"></div>
          <div class="sheet-body">
            <div class="sheet-header">
              <h2 style="font-size:18px;">Act on INC-1042</h2>
              <button class="btn-compact" type="button" data-goto="s03" aria-label="Close actions sheet">✕</button>
            </div>

            <button class="btn-outline stagger-item" style="--i:0;" type="button" data-action="ack-only">Ack only</button>
            <button class="btn-outline stagger-item" style="--i:1;" type="button" data-action="toast" data-toast="Paged backup on-call: Dev (illustrative)">Escalate to backup (Dev)</button>
            <button class="btn-outline stagger-item" style="--i:2;" type="button" data-action="toast" data-toast="runbook: out of scope">Open runbook</button>

            <button class="btn-primary stagger-item" style="--i:3;" type="button" data-goto="s06" data-action="ack-mute" data-hint="true">Ack + mute repeats 30 min</button>
            <p class="sheet-note">New services will still page you.</p>
          </div>
        `;
      }
    },
    {
      id: "s06",
      title: "Acknowledged",
      note: "Confirms that repeat pages are silenced so Maya can debug postgres-primary without buzzers going off every 15 seconds. Showing the still-watched services reassures her that unrelated failures are not hidden.",
      render: function () {
        const counts = getAlertCounts();
        return `
          <div class="app-header">
            <div class="app-header-title">INC-1042</div>
            <span class="chip chip-lime">Muted 30m</span>
          </div>
          <div class="app-body">
            <div class="s06-hero">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <span class="s06-done-badge">✓ Silenced</span>
                <span class="illustrative-tag" style="color:#fff;background:rgba(255,255,255,0.14);">Illustrative</span>
              </div>
              <h2 style="font-size:24px;">${counts.incAlerts} alerts silenced</h2>
              <div class="mono-small" style="color:rgba(255,255,255,0.72);">Still watching: 2 services</div>
              <div class="chip-grid">
                <span class="chip chip-lime">payments-worker</span>
                <span class="chip chip-lime">batch-03</span>
              </div>
            </div>

            <div class="s06-stat-grid">
              <div class="s06-stat">
                <div class="mono-small">Mute window left</div>
                <div class="timer-val" data-live-countdown="mute">${formatMMSS(state.muteRemainingSec)}</div>
              </div>
              <div class="s06-stat">
                <div class="mono-small">Quiet for</div>
                <div class="timer-val" data-live-countup="silenced">${formatMMSS(state.silencedElapsedSec)}</div>
              </div>
            </div>

            <div class="card">
              <div class="mono-meta" style="margin-bottom:4px;">Active guardrail</div>
              <p style="margin:0;font-size:13.5px;">Repeat alerts on the ${counts.incServices.length} grouped services are held. Any new service page breaks through immediately.</p>
            </div>

            <div style="margin-top:auto;">
              <button class="btn-dark" style="width:100%;" type="button" data-goto="s07" data-hint="true">Mark resolved</button>
            </div>
          </div>
        `;
      }
    },
    {
      id: "s07",
      title: "Resolve + feedback",
      note: "Closes the loop by showing how many wake-up pages were avoided and asking one low-friction question on grouping accuracy. That single rating lets the team measure grouping quality over time.",
      render: function () {
        const choices = ["YES", "PARTLY", "NO"];
        return `
          <div class="app-header">
            <div class="app-header-title">Resolve INC-1042</div>
            <span class="illustrative-tag">Illustrative</span>
          </div>
          <div class="app-body">
            <div class="compare-box">
              <div>
                <div class="mono-small">Pages you would have gotten</div>
                <div class="compare-num" data-countup="47">47</div>
              </div>
              <div>
                <div class="mono-small">Pages you got</div>
                <div class="compare-num is-lime" data-countup="1">1</div>
              </div>
              <div class="mono-small" style="grid-column:1 / -1;">Pages you would have gotten: 47 / Pages you got: 1 (illustrative)</div>
            </div>

            <div class="card" style="display:flex;flex-direction:column;gap:10px;">
              <div style="font-size:14px;font-weight:700;">Was the grouping right?</div>
              <div class="chip-select-row">
                ${choices
                  .map((c) => {
                    const sel = state.feedbackChoice === c;
                    return `
                    <button class="choice-btn ${sel ? "is-selected" : ""}" type="button" data-action="feedback-choice" data-value="${c}">
                      ${sel ? '<span class="choice-check" aria-hidden="true">✓</span>' : ""}
                      <span>${c}</span>
                    </button>`;
                  })
                  .join("")}
              </div>

              <label for="feedback-note-input" class="mono-small">Optional note</label>
              <textarea id="feedback-note-input" class="brutal-textarea" placeholder="Optional: note which alert felt out of place...">${escapeHtml(state.feedbackNote)}</textarea>
            </div>

            <div style="margin-top:auto;">
              <button class="btn-dark" style="width:100%;" type="button" data-goto="s02" data-action="save-resolve" data-hint="true">Save</button>
            </div>
          </div>
        `;
      }
    },
    {
      id: "s08",
      title: "Settings",
      note: "Exposes the grouping controls to Maya and Dev with plain-language tradeoffs under every knob. Engineers only trust alert suppression when they can see and override what gets grouped.",
      render: function () {
        const windows = ["30s", "90s", "5m"];
        return `
          <div class="app-header">
            <button class="btn-compact" type="button" data-goto="s02" data-hint="true">← Back</button>
            <div class="app-header-title">Settings</div>
            <div class="avatar-circle" title="Maya" style="width:32px;height:32px;font-size:12px;">M</div>
          </div>
          <div class="app-body">
            <div class="setting-card stagger-item" style="--i:0;">
              <div style="font-size:14px;font-weight:700;">Grouping window</div>
              <div class="segmented-control">
                ${windows
                  .map(
                    (w) => `
                    <button class="choice-btn ${state.groupingWindow === w ? "is-selected" : ""}" type="button" data-action="set-window" data-value="${w}">${w}</button>`
                  )
                  .join("")}
              </div>
              <div class="mono-small">Longer windows collapse more noise, but risk merging two separate outages.</div>
            </div>

            <div class="setting-card stagger-item" style="--i:1;">
              <button class="toggle-btn ${state.neverGroupPayments ? "is-on" : ""}" type="button" data-action="toggle-payments" aria-pressed="${state.neverGroupPayments}">
                <span>Never group P1 alerts from payments-*</span>
                <span class="toggle-switch" aria-hidden="true"><span class="toggle-knob"></span></span>
              </button>
              <div class="mono-small">Wakes you for every P1 payment failure, even during a wider storm.</div>
            </div>

            <div class="setting-card stagger-item" style="--i:2;">
              <button class="toggle-btn ${state.alwaysPageNewService ? "is-on" : ""}" type="button" data-action="toggle-new-service" aria-pressed="${state.alwaysPageNewService}">
                <span>Always page for new service</span>
                <span class="toggle-switch" aria-hidden="true"><span class="toggle-knob"></span></span>
              </button>
              <div class="mono-small">Stops a muted incident from hiding a second outage on a new service.</div>
            </div>
          </div>
        `;
      }
    },
    {
      id: "s09",
      title: "Split",
      isSheet: true,
      underlayId: "s04",
      note: "Gives Maya a fast way to pull unrelated alerts out of an automated group without losing the main incident. Splitting immediately updates the inbox and records a clear correction signal.",
      render: function () {
        const selectedCount = state.splitChecks.filter(Boolean).length;
        return `
          <div class="sheet-handle"></div>
          <div class="sheet-body">
            <div class="sheet-header">
              <h2 style="font-size:18px;">Split alerts out</h2>
              <button class="btn-compact" type="button" data-goto="s04" aria-label="Close split sheet">✕</button>
            </div>
            <div class="mono-small">Select alerts: these don't belong in INC-1042</div>

            <div style="display:flex;flex-direction:column;gap:6px;">
              ${SPLIT_ALERTS.map((label, idx) => {
                const checked = state.splitChecks[idx];
                return `
                  <button class="split-row ${checked ? "is-checked" : ""} stagger-item" style="--i:${idx};" type="button" data-action="toggle-split-check" data-index="${idx}" aria-pressed="${checked}">
                    <span class="split-box">${checked ? "✓" : ""}</span>
                    <span>${escapeHtml(label)}</span>
                  </button>`;
              }).join("")}
            </div>

            <button class="btn-primary" type="button" data-goto="s02" data-action="split-out" data-hint="true" ${selectedCount === 0 ? "disabled" : ""}>
              Split ${selectedCount} out
            </button>
          </div>
        `;
      }
    }
  ];

  // BOARD arrows matching exact data-goto transitions
  const BOARD_ARROWS = [
    { from: "s01", to: "s02", label: "TAP: OPEN QUIET PAGER", route: "mid" },
    { from: "s02", to: "s03", label: "TAP: INC-1042", route: "mid" },
    { from: "s02", to: "s08", label: "TAP: SETTINGS", route: "top-1" },
    { from: "s03", to: "s04", label: "TAP: WHY GROUPED?", route: "mid" },
    { from: "s03", to: "s05", label: "TAP: ACT", route: "top-2" },
    { from: "s04", to: "s05", label: "TAP: THIS LOOKS RIGHT", route: "mid" },
    { from: "s04", to: "s09", label: "TAP: NOT RIGHT, SPLIT IT", route: "top-3" },
    { from: "s05", to: "s06", label: "TAP: ACK + MUTE", route: "mid" },
    { from: "s06", to: "s07", label: "TAP: MARK RESOLVED", route: "mid" },
    { from: "s07", to: "s02", label: "TAP: SAVE", route: "bot-1" },
    { from: "s08", to: "s02", label: "TAP: BACK", route: "bot-2" },
    { from: "s09", to: "s02", label: "TAP: SPLIT 6 OUT", route: "bot-3" }
  ];

  const screenMap = new Map(SCREENS.map((s) => [s.id, s]));

  // DOM references
  const playView = document.getElementById("play-view");
  const boardView = document.getElementById("board-view");
  const btnModeBoard = document.getElementById("btn-mode-board");
  const btnModePlay = document.getElementById("btn-mode-play");
  const btnHints = document.getElementById("btn-hints");
  const btnBack = document.getElementById("btn-back");
  const btnReset = document.getElementById("btn-reset");

  const flowStepsEl = document.getElementById("flow-steps");
  const screenNoteEl = document.getElementById("screen-note");
  const stateLogEl = document.getElementById("state-log");
  const stateTableEl = document.getElementById("state-table");
  const phoneStageEl = document.getElementById("phone-stage");
  const phoneScalerEl = document.getElementById("phone-scaler");
  const playViewportEl = document.getElementById("play-viewport");

  const boardViewportEl = document.getElementById("board-viewport");
  const boardSizerEl = document.getElementById("board-sizer");
  const boardCanvasEl = document.getElementById("board-canvas");
  const boardFramesEl = document.getElementById("board-frames");
  const boardArrowsEl = document.getElementById("board-arrows");

  const boardSliderEl = document.getElementById("board-h-slider");
  const zoomReadoutEl = document.getElementById("zoom-readout");
  const btnPanLeft = document.getElementById("btn-pan-left");
  const btnPanRight = document.getElementById("btn-pan-right");
  const btnZoomOut = document.getElementById("btn-zoom-out");
  const btnZoomIn = document.getElementById("btn-zoom-in");
  const btnZoomFit = document.getElementById("btn-zoom-fit");
  const btnResetLayout = document.getElementById("btn-reset-layout");
  const btnWalkthrough = document.getElementById("btn-walkthrough");
  const btnPmBrief = document.getElementById("btn-pm-brief");
  const pmBriefDrawerEl = document.getElementById("pm-brief-drawer");
  const storyPills = Array.from(document.querySelectorAll("[data-focus-group]"));

  function logStateChange(msg) {
    stateLog.unshift(msg);
    if (stateLog.length > 14) {
      stateLog = stateLog.slice(0, 14);
    }
  }

  function clearTransientTimers() {
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    if (countupRafIds.length) {
      countupRafIds.forEach((id) => cancelAnimationFrame(id));
      countupRafIds = [];
    }
  }

  function showToast(msg) {
    const existing = playViewportEl.querySelector(".toast");
    if (existing) existing.remove();
    if (toastTimer) clearTimeout(toastTimer);

    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = msg;
    playViewportEl.appendChild(toast);

    toastTimer = setTimeout(() => {
      toastTimer = null;
      toast.remove();
    }, 2400);
  }

  function buildScreenMarkup(screen) {
    if (screen.isSheet && screen.underlayId) {
      const underlay = screenMap.get(screen.underlayId);
      return `
        <div class="screen-layer is-dimmed-underlay" aria-hidden="true">
          ${underlay.render()}
        </div>
        <button class="sheet-backdrop" type="button" data-goto="${screen.underlayId}" aria-label="Dismiss sheet"></button>
        <div class="bottom-sheet anim-sheet" role="dialog" aria-label="${escapeHtml(screen.title)}">
          ${screen.render()}
        </div>
      `;
    }

    const animClass =
      lastNavDirection === "forward"
        ? "anim-forward"
        : lastNavDirection === "back"
        ? "anim-back"
        : "";

    return `
      <div class="screen-layer ${animClass}">
        ${screen.render()}
      </div>
    `;
  }

  function animateCountUps(container) {
    const prefersReduced =
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const nodes = container.querySelectorAll("[data-countup]");
    nodes.forEach((el) => {
      const target = parseInt(el.getAttribute("data-countup"), 10);
      if (isNaN(target) || prefersReduced || target <= 1) {
        el.textContent = String(target);
        return;
      }
      const duration = 360;
      const start = performance.now();
      function step(now) {
        const t = Math.min(1, (now - start) / duration);
        el.textContent = String(Math.round(target * t));
        if (t < 1) {
          const rafId = requestAnimationFrame(step);
          countupRafIds.push(rafId);
        }
      }
      el.textContent = "0";
      countupRafIds.push(requestAnimationFrame(step));
    });
  }

  function renderPanels() {
    const current = screenMap.get(currentScreenId);

    // Left panel: flow steps
    flowStepsEl.innerHTML = SCREENS.map((s, idx) => {
      const num = String(idx + 1).padStart(2, "0");
      const isCurr = s.id === currentScreenId;
      return `
        <li>
          <button class="flow-step-btn ${isCurr ? "is-current" : ""}" type="button" data-jump="${s.id}">
            <span class="flow-step-num">${num}</span>
            <span>${escapeHtml(s.title)}</span>
          </button>
        </li>
      `;
    }).join("");

    screenNoteEl.textContent = current.note;

    // Right panel: log + shared state table
    stateLogEl.innerHTML = stateLog
      .map(
        (entry, i) => `
        <div class="state-log-entry ${i === 0 ? "is-latest" : ""}">${escapeHtml(entry)}</div>`
      )
      .join("");

    const rows = [
      ["screen", currentScreenId],
      ["grouped", String(state.grouped)],
      ["split", String(state.split)],
      ["acked", String(state.acked)],
      ["window", state.groupingWindow],
      ["payments P1 raw", String(state.neverGroupPayments)],
      ["page new svc", String(state.alwaysPageNewService)],
      ["feedback", state.feedbackChoice || "none"]
    ];

    stateTableEl.innerHTML = rows
      .map(
        ([k, v]) => `
        <dt>${escapeHtml(k)}</dt>
        <dd class="${v === "true" || v === currentScreenId ? "is-true" : ""}">${escapeHtml(v)}</dd>`
      )
      .join("");

    btnBack.disabled = historyStack.length <= 1;
  }

  function renderPlayScreen() {
    const screen = screenMap.get(currentScreenId);
    playViewportEl.innerHTML = buildScreenMarkup(screen);
    animateCountUps(playViewportEl);
    renderPanels();
    updateLiveTimerNodes();

    const noteInput = playViewportEl.querySelector("#feedback-note-input");
    if (noteInput) {
      noteInput.addEventListener("input", (e) => {
        state.feedbackNote = e.target.value;
      });
    }
  }

  function updateLiveTimerNodes() {
    const upIncident = playViewportEl.querySelector('[data-live-countup="incident"]');
    if (upIncident) upIncident.textContent = formatMMSS(state.incidentElapsedSec);

    const upSilenced = playViewportEl.querySelector('[data-live-countup="silenced"]');
    if (upSilenced) upSilenced.textContent = formatMMSS(state.silencedElapsedSec);

    const downMute = playViewportEl.querySelector('[data-live-countdown="mute"]');
    if (downMute) downMute.textContent = formatMMSS(state.muteRemainingSec);
  }

  function syncLiveTimer() {
    const needsTick =
      currentMode === "play" &&
      (currentScreenId === "s03" || currentScreenId === "s06" || state.acked);

    if (!needsTick) {
      if (liveTickInterval) {
        clearInterval(liveTickInterval);
        liveTickInterval = null;
      }
      return;
    }

    if (liveTickInterval) return;
    liveTickInterval = setInterval(() => {
      state.incidentElapsedSec += 1;
      if (state.acked) {
        state.silencedElapsedSec += 1;
        state.muteRemainingSec = Math.max(0, state.muteRemainingSec - 1);
      }
      updateLiveTimerNodes();
    }, 1000);
  }

  function navigateTo(targetId, opts = {}) {
    if (!screenMap.has(targetId)) return;
    if (targetId === currentScreenId && !opts.force) return;

    clearTransientTimers();

    const prevIndex = SCREENS.findIndex((s) => s.id === currentScreenId);
    const nextIndex = SCREENS.findIndex((s) => s.id === targetId);

    if (opts.direction) {
      lastNavDirection = opts.direction;
    } else {
      lastNavDirection = nextIndex >= prevIndex ? "forward" : "back";
    }

    currentScreenId = targetId;
    if (!opts.skipHistory) {
      historyStack.push(targetId);
    }

    if (!opts.silentLog) {
      const targetScreen = screenMap.get(targetId);
      logStateChange(`Moved to ${targetId} (${targetScreen.title}).`);
    }

    renderPlayScreen();
    syncLiveTimer();
    if (currentMode === "board") {
      renderBoard();
    }
  }

  function handleAction(action, btn) {
    if (action === "ack-mute") {
      state.acked = true;
      state.muteRemainingSec = 30 * 60;
      state.silencedElapsedSec = 0;
      logStateChange("acked = true (muted repeats 30 min; new services still page).");
      return true;
    }
    if (action === "ack-only") {
      state.acked = true;
      logStateChange("acked = true (ACK ONLY — repeat pages remain active).");
      renderPanels();
      showToast("Acked without mute — repeats stay active (illustrative)");
      return false;
    }
    if (action === "save-resolve") {
      const choice = state.feedbackChoice || "unrated";
      state.acked = false;
      state.silencedElapsedSec = 0;
      state.muteRemainingSec = 30 * 60;
      logStateChange(`Resolved INC-1042 (feedback: ${choice}). acked reset to false.`);
      return true;
    }
    if (action === "split-out") {
      state.split = true;
      logStateChange("split = true (6 alerts split into INC-1043).");
      return true;
    }
    if (action === "feedback-choice") {
      state.feedbackChoice = btn.getAttribute("data-value");
      logStateChange(`Grouping feedback set to ${state.feedbackChoice}.`);
      renderPlayScreen();
      return false;
    }
    if (action === "set-window") {
      state.groupingWindow = btn.getAttribute("data-value");
      logStateChange(`Grouping window changed to ${state.groupingWindow}.`);
      renderPlayScreen();
      return false;
    }
    if (action === "toggle-payments") {
      state.neverGroupPayments = !state.neverGroupPayments;
      logStateChange(`neverGroupPayments = ${state.neverGroupPayments}.`);
      renderPlayScreen();
      return false;
    }
    if (action === "toggle-new-service") {
      state.alwaysPageNewService = !state.alwaysPageNewService;
      logStateChange(`alwaysPageNewService = ${state.alwaysPageNewService}.`);
      renderPlayScreen();
      return false;
    }
    if (action === "toggle-split-check") {
      const idx = parseInt(btn.getAttribute("data-index"), 10);
      if (!isNaN(idx)) {
        state.splitChecks[idx] = !state.splitChecks[idx];
        renderPlayScreen();
      }
      return false;
    }
    if (action === "toast-split-card") {
      showToast("INC-1043: 6 alerts isolated (inspect INC-1042)");
      return false;
    }
    if (action === "toast") {
      const msg = btn.getAttribute("data-toast") || "Action out of scope";
      showToast(msg);
      return false;
    }
    return true;
  }

  // Event delegation inside phone viewport
  playViewportEl.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn || btn.disabled) return;

    const action = btn.getAttribute("data-action");
    const goto = btn.getAttribute("data-goto");

    let shouldNavigate = true;
    if (action) {
      shouldNavigate = handleAction(action, btn);
    }

    if (goto && shouldNavigate) {
      navigateTo(goto);
    }
  });

  // Left panel step click
  flowStepsEl.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-jump]");
    if (!btn) return;
    navigateTo(btn.getAttribute("data-jump"));
  });

  // Top bar controls
  btnBack.addEventListener("click", () => {
    if (historyStack.length <= 1) return;
    historyStack.pop();
    const prev = historyStack[historyStack.length - 1];
    navigateTo(prev, { direction: "back", skipHistory: true });
  });

  btnReset.addEventListener("click", () => {
    clearTransientTimers();
    state = createInitialState();
    historyStack = ["s01"];
    lastNavDirection = "back";
    currentScreenId = "s01";
    stateLog = [
      "Reset prototype. grouped=true, split=false, acked=false."
    ];
    renderPlayScreen();
    syncLiveTimer();
    if (currentMode === "board") renderBoard();
  });

  btnHints.addEventListener("click", () => {
    hintsEnabled = !hintsEnabled;
    document.body.classList.toggle("hints-on", hintsEnabled);
    btnHints.classList.toggle("is-on", hintsEnabled);
    btnHints.setAttribute("aria-pressed", String(hintsEnabled));
    btnHints.textContent = hintsEnabled ? "Hints: On" : "Hints: Off";
  });

  function setMode(mode) {
    clearTransientTimers();
    currentMode = mode;
    const isBoard = mode === "board";
    playView.classList.toggle("is-hidden", isBoard);
    boardView.classList.toggle("is-hidden", !isBoard);
    btnModeBoard.classList.toggle("is-active", isBoard);
    btnModePlay.classList.toggle("is-active", !isBoard);
    btnModeBoard.setAttribute("aria-selected", String(isBoard));
    btnModePlay.setAttribute("aria-selected", String(!isBoard));

    if (isBoard) {
      syncLiveTimer();
      renderBoard();
    } else {
      scalePhoneToStage();
      renderPlayScreen();
      syncLiveTimer();
    }
  }

  btnModeBoard.addEventListener("click", () => setMode("board"));
  btnModePlay.addEventListener("click", () => setMode("play"));

  // Left/right arrow keys to step through 01..09
  document.addEventListener("keydown", (e) => {
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === "TEXTAREA" || tag === "INPUT") return;
    if (currentMode !== "play") return;

    const idx = SCREENS.findIndex((s) => s.id === currentScreenId);
    if (e.key === "ArrowRight" && idx < SCREENS.length - 1) {
      e.preventDefault();
      navigateTo(SCREENS[idx + 1].id, { direction: "forward" });
    } else if (e.key === "ArrowLeft" && idx > 0) {
      e.preventDefault();
      navigateTo(SCREENS[idx - 1].id, { direction: "back" });
    }
  });

  // Scale single phone cleanly to fit PLAY viewport height
  function scalePhoneToStage() {
    const availW = Math.max(240, phoneStageEl.clientWidth - 28);
    const availH = Math.max(320, phoneStageEl.clientHeight - 28);
    const scale = Math.min(1, availW / 390, availH / 844);
    phoneScalerEl.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(4)})`;
  }

  let resizeRafPending = false;
  window.addEventListener("resize", () => {
    if (resizeRafPending) return;
    resizeRafPending = true;
    requestAnimationFrame(() => {
      resizeRafPending = false;
      if (currentMode === "play") {
        scalePhoneToStage();
      } else {
        updateCanvasMetrics();
        drawBoardArrows();
      }
    });
  });

  // BOARD MODE RENDERING, DRAGGABLE FRAMES, ZOOM & ADAPTIVE BEZIER ARROWS
  const PHONE_W = 390;
  const PHONE_H = 844;
  const BOARD_PAD_X = 110;
  const BOARD_PAD_Y = 160;
  const BOARD_COL_STEP = 566; // 390 phone + 176 gap
  const MIN_ZOOM = 0.25;
  const MAX_ZOOM = 1.4;

  let boardZoom = 0.62;
  let boardCanvasW = 5400;
  let boardCanvasH = 1240;
  let cachedFrameOffsetY = 36;

  function createDefaultPositions() {
    const pos = {};
    SCREENS.forEach((s, idx) => {
      pos[s.id] = {
        x: BOARD_PAD_X + idx * BOARD_COL_STEP,
        y: BOARD_PAD_Y
      };
    });
    return pos;
  }

  let boardPositions = createDefaultPositions();

  function updateCanvasMetrics() {
    let maxX = 0;
    let maxY = 0;
    SCREENS.forEach((s) => {
      const p = boardPositions[s.id];
      if (!p) return;
      if (p.x + PHONE_W + 180 > maxX) maxX = p.x + PHONE_W + 180;
      if (p.y + PHONE_H + 210 > maxY) maxY = p.y + PHONE_H + 210;
    });

    const minViewW = Math.ceil(boardViewportEl.clientWidth / boardZoom);
    const minViewH = Math.ceil(boardViewportEl.clientHeight / boardZoom);
    boardCanvasW = Math.max(maxX, minViewW, 1200);
    boardCanvasH = Math.max(maxY, minViewH, 1180);

    boardCanvasEl.style.width = `${boardCanvasW}px`;
    boardCanvasEl.style.height = `${boardCanvasH}px`;
    boardCanvasEl.style.transform = `scale(${boardZoom})`;
    boardSizerEl.style.width = `${Math.round(boardCanvasW * boardZoom)}px`;
    boardSizerEl.style.height = `${Math.round(boardCanvasH * boardZoom)}px`;
    zoomReadoutEl.textContent = `${Math.round(boardZoom * 100)}%`;
    syncSliderFromScroll();
  }

  function syncSliderFromScroll() {
    if (!boardSliderEl) return;
    const maxScroll = Math.max(0, boardViewportEl.scrollWidth - boardViewportEl.clientWidth);
    if (maxScroll <= 1) {
      boardSliderEl.value = "0";
      boardSliderEl.disabled = true;
      return;
    }
    boardSliderEl.disabled = false;
    const ratio = boardViewportEl.scrollLeft / maxScroll;
    boardSliderEl.value = String(Math.round(ratio * 1000));
  }

  function setBoardZoom(nextZoom, anchorClientX, anchorClientY) {
    const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, nextZoom));
    if (Math.abs(clamped - boardZoom) < 0.002) return;

    const rect = boardViewportEl.getBoundingClientRect();
    const vx = typeof anchorClientX === "number" ? anchorClientX - rect.left : rect.width / 2;
    const vy = typeof anchorClientY === "number" ? anchorClientY - rect.top : rect.height / 2;

    const canvasX = (boardViewportEl.scrollLeft + vx) / boardZoom;
    const canvasY = (boardViewportEl.scrollTop + vy) / boardZoom;

    boardZoom = clamped;
    updateCanvasMetrics();

    boardViewportEl.scrollLeft = Math.max(0, canvasX * boardZoom - vx);
    boardViewportEl.scrollTop = Math.max(0, canvasY * boardZoom - vy);
    syncSliderFromScroll();
  }

  function fitBoardToView() {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    SCREENS.forEach((s) => {
      const p = boardPositions[s.id];
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x + PHONE_W);
      maxY = Math.max(maxY, p.y + PHONE_H + 40);
    });

    const contentW = Math.max(400, maxX - minX + 160);
    const contentH = Math.max(400, maxY - minY + 180);
    const fitZoom = Math.min(
      MAX_ZOOM,
      Math.max(MIN_ZOOM, Math.min(boardViewportEl.clientWidth / contentW, boardViewportEl.clientHeight / contentH))
    );
    boardZoom = fitZoom;
    updateCanvasMetrics();
    boardViewportEl.scrollLeft = Math.max(0, (minX - 70) * boardZoom);
    boardViewportEl.scrollTop = Math.max(0, (minY - 80) * boardZoom);
    syncSliderFromScroll();
  }

  function renderBoard() {
    boardFramesEl.innerHTML = SCREENS.map((s, idx) => {
      const num = String(idx + 1).padStart(2, "0");
      const pos = boardPositions[s.id];
      const innerContent = s.isSheet && s.underlayId
        ? `
          <div class="screen-layer is-dimmed-underlay">${screenMap.get(s.underlayId).render()}</div>
          <div class="sheet-backdrop"></div>
          <div class="bottom-sheet">${s.render()}</div>
        `
        : `<div class="screen-layer">${s.render()}</div>`;

      return `
        <div class="board-item" data-board-id="${s.id}" style="left:${pos.x}px;top:${pos.y}px;">
          <div class="board-item-label" title="Drag to move screen">
            <span class="board-drag-grip" aria-hidden="true">⋮⋮</span>
            <span>${num} · ${escapeHtml(s.title)}</span>
          </div>
          <div class="board-phone-card" role="button" tabindex="0" data-open-screen="${s.id}" aria-label="Open ${escapeHtml(s.title)} in Play mode, or drag to move">
            <div class="phone-frame">
              <div class="status-bar">
                <span>02:14</span>
                <div class="dynamic-island" aria-hidden="true"></div>
                <span class="status-right">5G · 84%</span>
              </div>
              <div class="phone-viewport">
                ${innerContent}
              </div>
              <div class="home-indicator-bar">
                <div class="home-indicator"></div>
              </div>
            </div>
          </div>
        </div>
      `;
    }).join("");

    requestAnimationFrame(() => {
      const firstFrame = boardFramesEl.querySelector(".phone-frame");
      if (firstFrame) cachedFrameOffsetY = firstFrame.offsetTop;
      updateCanvasMetrics();
      drawBoardArrows();
    });
  }

  function drawBoardArrows() {
    const w = boardCanvasW;
    const h = boardCanvasH;
    boardArrowsEl.setAttribute("width", String(w));
    boardArrowsEl.setAttribute("height", String(h));
    boardArrowsEl.setAttribute("viewBox", `0 0 ${w} ${h}`);

    const rects = {};
    SCREENS.forEach((s) => {
      const p = boardPositions[s.id];
      if (!p) return;
      const x = p.x;
      const y = p.y + cachedFrameOffsetY;
      rects[s.id] = {
        left: x,
        right: x + PHONE_W,
        top: y,
        bottom: y + PHONE_H,
        cx: x + PHONE_W / 2,
        cy: y + PHONE_H / 2
      };
    });

    let svg = `
      <defs>
        <marker id="arrow-ink" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="rgba(20, 20, 20, 0.7)" />
        </marker>
      </defs>
    `;

    const laneClearance = {
      "top-1": 60,
      "top-2": 112,
      "top-3": 164,
      "bot-1": 60,
      "bot-2": 112,
      "bot-3": 164
    };

    BOARD_ARROWS.forEach((edge, i) => {
      const a = rects[edge.from];
      const b = rects[edge.to];
      if (!a || !b) return;

      let d = "";
      let lx = 0;
      let ly = 0;

      if (edge.route === "mid") {
        const dxCenter = b.cx - a.cx;
        const dyCenter = b.cy - a.cy;

        // Adapt anchor sides dynamically if user moves frames around
        if (b.left >= a.right - 70) {
          const yOff = i % 2 === 0 ? -18 : 18;
          const sx = a.right;
          const sy = a.cy + yOff;
          const ex = b.left - 4;
          const ey = b.cy - yOff;
          const pull = Math.max(60, Math.abs(ex - sx) * 0.52);
          const c1x = sx + pull;
          const c2x = ex - pull;
          d = `M ${sx} ${sy} C ${c1x} ${sy}, ${c2x} ${ey}, ${ex} ${ey}`;
          lx = 0.125 * sx + 0.375 * c1x + 0.375 * c2x + 0.125 * ex;
          ly = 0.125 * sy + 0.375 * sy + 0.375 * ey + 0.125 * ey;
        } else if (a.left >= b.right - 70) {
          const yOff = i % 2 === 0 ? -18 : 18;
          const sx = a.left;
          const sy = a.cy + yOff;
          const ex = b.right + 4;
          const ey = b.cy - yOff;
          const pull = Math.max(60, Math.abs(sx - ex) * 0.52);
          const c1x = sx - pull;
          const c2x = ex + pull;
          d = `M ${sx} ${sy} C ${c1x} ${sy}, ${c2x} ${ey}, ${ex} ${ey}`;
          lx = 0.125 * sx + 0.375 * c1x + 0.375 * c2x + 0.125 * ex;
          ly = 0.125 * sy + 0.375 * sy + 0.375 * ey + 0.125 * ey;
        } else if (dyCenter >= 0) {
          const sx = a.cx;
          const sy = a.bottom;
          const ex = b.cx;
          const ey = b.top - 4;
          const pull = Math.max(60, Math.abs(ey - sy) * 0.52);
          d = `M ${sx} ${sy} C ${sx} ${sy + pull}, ${ex} ${ey - pull}, ${ex} ${ey}`;
          lx = (sx + ex) / 2;
          ly = (sy + ey) / 2;
        } else {
          const sx = a.cx;
          const sy = a.top;
          const ex = b.cx;
          const ey = b.bottom + 4;
          const pull = Math.max(60, Math.abs(sy - ey) * 0.52);
          d = `M ${sx} ${sy} C ${sx} ${sy - pull}, ${ex} ${ey + pull}, ${ex} ${ey}`;
          lx = (sx + ex) / 2;
          ly = (sy + ey) / 2;
        }
      } else if (edge.route.startsWith("top")) {
        const clear = laneClearance[edge.route] || 80;
        const sx = a.cx + 24;
        const sy = a.top;
        const ex = b.cx - 24;
        const ey = b.top - 4;
        const cpY = Math.min(sy, ey) - clear;
        d = `M ${sx} ${sy} C ${sx} ${cpY}, ${ex} ${cpY}, ${ex} ${ey}`;
        lx = (sx + ex) / 2;
        ly = 0.125 * sy + 0.75 * cpY + 0.125 * ey;
      } else {
        const clear = laneClearance[edge.route] || 80;
        const sx = a.cx - 20;
        const sy = a.bottom;
        const ex = b.cx + (edge.from === "s07" ? -26 : edge.from === "s08" ? 0 : 26);
        const ey = b.bottom + 4;
        const cpY = Math.max(sy, ey) + clear;
        d = `M ${sx} ${sy} C ${sx} ${cpY}, ${ex} ${cpY}, ${ex} ${ey}`;
        lx = (sx + ex) / 2;
        ly = 0.125 * sy + 0.75 * cpY + 0.125 * ey;
      }

      const labelW = Math.max(92, edge.label.length * 6.5 + 18);
      svg += `
        <path d="${d}" fill="none" stroke="rgba(20, 20, 20, 0.7)" stroke-width="2" stroke-linecap="round" marker-end="url(#arrow-ink)" />
        <rect x="${lx - labelW / 2}" y="${ly - 11}" width="${labelW}" height="22" rx="11" ry="11" fill="#FFFFFF" stroke="#E4E0D6" stroke-width="1" />
        <text x="${lx}" y="${ly + 3.5}" text-anchor="middle" font-family="ui-monospace, Courier New, monospace" font-size="10" font-weight="600" fill="#141414">${escapeHtml(edge.label)}</text>
      `;
    });

    boardArrowsEl.innerHTML = svg;
  }

  // Drag individual mobile screens OR pan canvas background + wheel zoom + horizontal scroll HUD
  let dragMode = null; // "pan" | "item" | null
  let dragItemId = null;
  let dragItemEl = null;
  let dragStartClientX = 0;
  let dragStartClientY = 0;
  let dragOriginX = 0;
  let dragOriginY = 0;
  let panScrollLeft = 0;
  let panScrollTop = 0;
  let pointerMoved = false;
  let arrowRafPending = false;
  let panRafPending = false;
  let pendingPanLeft = 0;
  let pendingPanTop = 0;

  boardViewportEl.addEventListener("pointerdown", (e) => {
    const itemEl = e.target.closest(".board-item");
    pointerMoved = false;
    dragStartClientX = e.clientX;
    dragStartClientY = e.clientY;

    if (itemEl) {
      dragMode = "item";
      dragItemEl = itemEl;
      dragItemId = itemEl.getAttribute("data-board-id");
      const pos = boardPositions[dragItemId];
      dragOriginX = pos.x;
      dragOriginY = pos.y;
      itemEl.classList.add("is-dragging-item");
      return;
    }

    dragMode = "pan";
    panScrollLeft = boardViewportEl.scrollLeft;
    panScrollTop = boardViewportEl.scrollTop;
    boardViewportEl.classList.add("is-dragging");
  });

  window.addEventListener("pointermove", (e) => {
    if (!dragMode) return;
    const dx = e.clientX - dragStartClientX;
    const dy = e.clientY - dragStartClientY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      pointerMoved = true;
    }

    if (dragMode === "pan") {
      pendingPanLeft = panScrollLeft - dx;
      pendingPanTop = panScrollTop - dy;
      if (!panRafPending) {
        panRafPending = true;
        requestAnimationFrame(() => {
          panRafPending = false;
          boardViewportEl.scrollLeft = pendingPanLeft;
          boardViewportEl.scrollTop = pendingPanTop;
          syncSliderFromScroll();
        });
      }
      return;
    }

    if (dragMode === "item" && dragItemEl && dragItemId) {
      const nextX = Math.max(40, Math.round(dragOriginX + dx / boardZoom));
      const nextY = Math.max(40, Math.round(dragOriginY + dy / boardZoom));
      boardPositions[dragItemId] = { x: nextX, y: nextY };
      dragItemEl.style.left = `${nextX}px`;
      dragItemEl.style.top = `${nextY}px`;

      if (!arrowRafPending) {
        arrowRafPending = true;
        requestAnimationFrame(() => {
          arrowRafPending = false;
          updateCanvasMetrics();
          drawBoardArrows();
        });
      }
    }
  });

  window.addEventListener("pointerup", () => {
    if (!dragMode) return;
    if (dragMode === "item" && dragItemEl) {
      dragItemEl.classList.remove("is-dragging-item");
      updateCanvasMetrics();
      drawBoardArrows();
    }
    if (dragMode === "pan") {
      boardViewportEl.classList.remove("is-dragging");
    }
    dragMode = null;
    dragItemEl = null;
    dragItemId = null;
  });

  // Mouse scroll zooms in/out; horizontal trackpad swipe (or Shift+wheel) pans left/right
  boardViewportEl.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      if (e.shiftKey || (Math.abs(e.deltaX) > Math.abs(e.deltaY) && !e.ctrlKey)) {
        const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        boardViewportEl.scrollLeft += delta;
        syncSliderFromScroll();
        return;
      }
      const zoomFactor = Math.exp(-e.deltaY * 0.0014);
      setBoardZoom(boardZoom * zoomFactor, e.clientX, e.clientY);
    },
    { passive: false }
  );

  boardViewportEl.addEventListener(
    "scroll",
    () => {
      syncSliderFromScroll();
    },
    { passive: true }
  );

  // Horizontal scroll HUD controls
  boardSliderEl.addEventListener("input", () => {
    const maxScroll = Math.max(0, boardViewportEl.scrollWidth - boardViewportEl.clientWidth);
    const ratio = parseFloat(boardSliderEl.value) / 1000;
    boardViewportEl.scrollLeft = ratio * maxScroll;
  });

  btnPanLeft.addEventListener("click", () => {
    boardViewportEl.scrollBy({ left: -340, behavior: "smooth" });
  });

  btnPanRight.addEventListener("click", () => {
    boardViewportEl.scrollBy({ left: 340, behavior: "smooth" });
  });

  btnZoomOut.addEventListener("click", () => setBoardZoom(boardZoom - 0.12));
  btnZoomIn.addEventListener("click", () => setBoardZoom(boardZoom + 0.12));
  btnZoomFit.addEventListener("click", () => fitBoardToView());

  btnResetLayout.addEventListener("click", () => {
    boardPositions = createDefaultPositions();
    boardZoom = 0.62;
    renderBoard();
    boardViewportEl.scrollLeft = 0;
    boardViewportEl.scrollTop = 0;
  });

  btnWalkthrough.addEventListener("click", () => {
    openScreenFromBoard("s01");
  });

  btnPmBrief.addEventListener("click", () => {
    const isHidden = pmBriefDrawerEl.classList.toggle("is-hidden");
    btnPmBrief.classList.toggle("is-active", !isHidden);
    btnPmBrief.setAttribute("aria-expanded", String(!isHidden));
  });

  // Story chapter jump pills for interviewers / hiring managers
  storyPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      const group = pill.getAttribute("data-focus-group");
      storyPills.forEach((p) => p.classList.remove("is-active"));
      pill.classList.add("is-active");

      const targetIds =
        group === "storm"
          ? ["s01"]
          : group === "collapse"
          ? ["s02", "s03", "s04"]
          : ["s05", "s06", "s07", "s08", "s09"];

      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      targetIds.forEach((id) => {
        const p = boardPositions[id];
        if (!p) return;
        minX = Math.min(minX, p.x);
        maxX = Math.max(maxX, p.x + PHONE_W);
        minY = Math.min(minY, p.y);
      });

      const spanW = maxX - minX + 140;
      const desiredZoom =
        group === "act"
          ? Math.min(0.55, Math.max(MIN_ZOOM, boardViewportEl.clientWidth / spanW))
          : Math.min(0.72, Math.max(MIN_ZOOM, boardViewportEl.clientWidth / spanW));

      boardZoom = desiredZoom;
      updateCanvasMetrics();

      const centerX = ((minX + maxX) / 2) * boardZoom - boardViewportEl.clientWidth / 2;
      boardViewportEl.scrollTo({
        left: Math.max(0, centerX),
        top: Math.max(0, (minY - 80) * boardZoom),
        behavior: "smooth"
      });
    });
  });

  function openScreenFromBoard(targetId) {
    currentScreenId = targetId;
    historyStack.push(targetId);
    lastNavDirection = "none";
    logStateChange(`Opened ${targetId} from BOARD.`);
    setMode("play");
  }

  boardFramesEl.addEventListener("click", (e) => {
    if (pointerMoved) return;
    const card = e.target.closest("[data-open-screen]");
    if (!card) return;
    openScreenFromBoard(card.getAttribute("data-open-screen"));
  });

  boardFramesEl.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const card = e.target.closest("[data-open-screen]");
    if (!card) return;
    e.preventDefault();
    openScreenFromBoard(card.getAttribute("data-open-screen"));
  });

  // Boot in BOARD mode by default
  document.body.classList.toggle("hints-on", hintsEnabled);
  btnBack.disabled = historyStack.length <= 1;
  setMode("board");
})();
