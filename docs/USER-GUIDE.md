# Quiet Pager Prototype — User Guide

This guide explains how to open and click through the Quiet Pager interactive prototype. No server, npm install, or build step is needed.

## How to Open
- **Double-click:** Open [index.html](../index.html) or `prototype/index.html` in Chrome, Edge, Firefox, or Safari.
- **GitHub Pages:** Any static host serves the folder directly.

## Workspace Modes

### 1. Board Mode (Default)
- Shows all 9 screens (`01` to `09`) laid out on a Figma-style dot canvas with curved flow arrows.
- **Move phones:** Drag any phone frame or its label pill to rearrange screens; arrows re-anchor automatically.
- **Pan & zoom:** Drag empty canvas to pan, scroll the mouse wheel to zoom in or out, or use the bottom bar (`‹` / `›`, slider, `-`, `+`, `Fit`).
- **PM Story bar:** Click the 3 story pills (`1 · 2am Storm`, `2 · Collapse & Explain`, `3 · Act Once & Feedback`) to jump to each part of the flow, or open **PM Brief** for a 15-second summary.
- **Open a screen:** Click any phone frame (without dragging) to jump into Play mode at that screen.

### 2. Play Mode
- Centers one phone frame at `390x844` scale with two side panels:
  - **Left panel:** Numbered flow steps (`01`–`09`) and a 2-sentence **Why This Screen Exists** note.
  - **Right panel:** Live **What's Happening** log and shared state (`grouped`, `split`, `acked`, window, toggles, feedback).
- **Controls:**
  - `Hints: On/Off` highlights the next recommended tap with a thin orange outline.
  - `← Back` and `Reset` step back or reset all state to `s01`.
  - Left/Right arrow keys step through screens `01` to `09`.

## Suggested 60-Second Walkthrough
1. Start at `s01` (**Lock screen**): see the 9 loud stacked alerts (`47 alerts in 7 min`, illustrative), then tap **Open Quiet Pager**.
2. On `s02` (**Inbox**): notice `INC-1042` collapses 47 alerts while `batch-03 disk 81%` stays separate. Tap **History** to see the out-of-scope toast, or **Settings** (`s08`) to adjust the grouping window and overrides.
3. Tap `INC-1042` to open `s03` (**Incident detail**), then tap **Why grouped?** (`s04`) to inspect the likely root cause (`postgres-primary`) and 3 signals.
4. Tap **Not right, split it** (`s09`), then **Split 6 out** to watch `split` turn `true` and `s02` split into `INC-1042` (`41 alerts`) and `INC-1043` (`6 alerts`).
5. Re-open `s03`, tap **Act** (`s05`), tap **Ack + mute repeats 30 min** (`s06`), watch the live 30-minute timer, then tap **Mark resolved** (`s07`) and save a `YES / PARTLY / NO` rating.
