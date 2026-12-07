---
version: 1
slug: "frontend"
primary_target: "frontend"
related_targets: []
---

# Dashboard (frontend/)

Scope: the whole React dashboard (overview, waste table, spend history, weekly tips, settings states). Visitor mode: Operate.
Audience: AWS account owner (student / small team) checking spend a few times a week; lecturer watching a live demo.
Task: know if this month is on track, see the ranked waste with $ values, start a scan (admins), opt in to the weekly email.
Constraints: ECU red/grey brand; honest empty states for new accounts; figures only from the API.

## Direction contract

THESIS: Idle resources ranked like a league standings table, the month's spend kept like a match score bug. Refuses the category default of four same-size KPI cards over a generic chart.

OWN-WORLD: Graphite (#2B2E33) rail and score bug, ECU red (#B3202A) for money at risk and the active state, cool grey neutrals on an off-white ground (#F4F4F2), green only for savings and rank drops. Barlow Condensed for figures and table headers in broadcast caps, Barlow for text. Tabular figures right-aligned to the cent. Value bars on one shared scale.

STORY: The owner sees the day of the month, spend and forecast at once, reads the biggest saving first, scans the ranked table, acts on one plain next action per row, and admins can rescan.

FIRST VIEWPORT: Left graphite nav rail (220px) with the product name; header score bug: red clock "DAY 7 / 31", spent, forecast, last month, month progress bar with forecast-vs-last-month note; then a solid ECU-red band for the single biggest saving with its $/mo; then the waste league table (rank + movement chevron, resource + severity, why, next action, value bar, $/mo). Scan button top right of the main area.

FORM: League Table, position 7 of 7 on the grounded list. seed: a99193d8a21e2297. Raises: exact-length value bars (Labanotation), one plain next action per row (Wayfinding), biggest saving leads on its own band (Vertical Feed), tabular figures to the cent (Datamatics).

Signature interaction: after a scan, rows re-rank with a short FLIP slide and the movement chevrons update; motion grammar is one orchestrated re-rank, nothing else animates.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
