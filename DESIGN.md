---
name: Cloud Cost Optimizer
description: AWS spend kept like a match score, idle resources ranked like a league standings table.
colors:
  ecu-red: "#b3202a"
  ecu-red-deep: "#8e1a22"
  red-tint: "#f6e3e4"
  signal-coral: "#ff6b74"
  blush-on-red: "#ffd9db"
  graphite: "#2b2e33"
  graphite-raised: "#3a3e45"
  steel: "#6b7078"
  steel-light: "#b9bdc3"
  ink: "#23262b"
  ground: "#f4f4f2"
  paper: "#ffffff"
  line: "#e3e3df"
  row-rule: "#ecece8"
  savings-green: "#1f7a45"
  green-tint: "#e2f1e8"
  caution-amber: "#8a5a00"
  amber-tint: "#fbefd6"
typography:
  display:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "52px"
    fontWeight: 700
    lineHeight: 1
  headline:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "34px"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "0.01em"
  figure:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "26px"
    fontWeight: 700
    lineHeight: 1
    fontFeature: "tnum"
  title:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "22px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.02em"
  body:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "tnum"
  body-sm:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "0.1em"
  label-sm:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "0.12em"
  tag:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "11px"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "0.08em"
rounded:
  tag: "3px"
  md: "6px"
  pill: "10px"
spacing:
  s1: "4px"
  s2: "8px"
  s3: "12px"
  s4: "16px"
  s5: "24px"
  s6: "32px"
  s7: "48px"
components:
  button-primary:
    backgroundColor: "{colors.ecu-red}"
    textColor: "{colors.paper}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "10px 18px"
  button-primary-hover:
    backgroundColor: "{colors.ecu-red-deep}"
  button-primary-disabled:
    backgroundColor: "{colors.steel}"
  button-primary-large:
    padding: "14px 28px"
  button-on-graphite:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.graphite}"
    rounded: "{rounded.md}"
    padding: "10px 18px"
  button-ghost:
    textColor: "#dcdee1"
    rounded: "{rounded.md}"
    padding: "6px 10px"
  nav-link:
    textColor: "{colors.steel-light}"
    rounded: "{rounded.md}"
    padding: "10px 12px"
  nav-link-hover:
    backgroundColor: "{colors.graphite-raised}"
    textColor: "{colors.paper}"
  nav-link-active:
    backgroundColor: "{colors.ecu-red}"
    textColor: "{colors.paper}"
  select:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "8px 32px 8px 10px"
  severity-high:
    backgroundColor: "{colors.ecu-red}"
    textColor: "{colors.paper}"
    typography: "{typography.tag}"
    rounded: "{rounded.tag}"
    padding: "4px 7px"
  severity-medium:
    backgroundColor: "{colors.red-tint}"
    textColor: "{colors.ecu-red-deep}"
    typography: "{typography.tag}"
    rounded: "{rounded.tag}"
    padding: "4px 7px"
  severity-low:
    backgroundColor: "#ebebe8"
    textColor: "{colors.graphite}"
    typography: "{typography.tag}"
    rounded: "{rounded.tag}"
    padding: "4px 7px"
  score-bug-clock:
    backgroundColor: "{colors.ecu-red}"
    textColor: "{colors.paper}"
    typography: "{typography.headline}"
    padding: "12px 24px"
  score-bug-cell:
    backgroundColor: "{colors.graphite}"
    textColor: "{colors.paper}"
    typography: "{typography.headline}"
    padding: "12px 24px"
  lead-band:
    backgroundColor: "{colors.ecu-red}"
    textColor: "{colors.paper}"
    rounded: "{rounded.md}"
    padding: "24px 32px"
  league-header:
    backgroundColor: "{colors.graphite}"
    textColor: "{colors.paper}"
    typography: "{typography.label}"
    padding: "12px 14px"
  league-row:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    padding: "14px"
  league-row-hover:
    backgroundColor: "#fafaf8"
  notice-ok:
    backgroundColor: "{colors.green-tint}"
    textColor: "{colors.savings-green}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
  notice-warn:
    backgroundColor: "{colors.amber-tint}"
    textColor: "{colors.caution-amber}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
  notice-error:
    backgroundColor: "{colors.red-tint}"
    textColor: "{colors.ecu-red-deep}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
---

# Design System: Cloud Cost Optimizer

## Overview

**Creative North Star: "The League Table"**

The dashboard is dressed as a sports broadcast graphics package. The month is a match in progress, kept on a score bug: a red clock cell ("DAY 7/31") welded to graphite cells for spent, forecast and last month, then a white strip with the month-progress bar and a plain verdict on the forecast. Wasted resources are the standings: a ranked table with position numbers, movement chevrons, a severity tag, one plain next action per row, and a value bar plus dollars per month. The single biggest saving gets its own solid ECU-red band above the table, the way a broadcast leads with the headline result.

Density is operational, not decorative. Everything sits on an off-white ground in a left graphite rail plus main column; panels are white sheets with a whisper of shadow. Condensed, uppercase Barlow Condensed carries every figure and every header like on-screen graphics; Barlow carries the reading text. Figures are tabular and right-aligned to the cent. Colour is spent with intent: ECU red means money at risk or the active state, green means savings or a rank drop, graphite means structure.

Motion is one orchestrated event: after a scan or re-sort, table rows re-rank with a short FLIP slide (420ms, expo-out). Everything else is still apart from short colour fades on hover.

**Key Characteristics:**
- Graphite rail and score bug; ECU red for money at risk and the active state; green only for savings and rank drops.
- Barlow Condensed 700 in broadcast caps for figures and headers; Barlow for prose.
- Tabular figures, right-aligned, on one shared value-bar scale per table.
- Biggest saving leads on its own red band.
- One animation: the FLIP re-rank.

## Colors

A two-voice broadcast palette: ECU red against graphite, on a cool off-white ground, with green and amber held back for meaning.

### Primary
- **ECU Red** (#b3202a): money at risk and the active state. Primary buttons, the active nav item, the score-bug clock, the lead band, high-severity tags, value-bar fills, "moved up" chevrons, the selection highlight and the focus ring.
- **ECU Red Deep** (#8e1a22): pressed/hover state of red surfaces, link text, error-notice text, medium-severity tag text, and the tinted shadow under the lead band.
- **Red Tint** (#f6e3e4): fill for medium-severity tags, the "New" entry marker and error notices.
- **Signal Coral** (#ff6b74): red's on-graphite form. The second word of the brand mark in the rail and the focus ring on graphite table headers, where ECU Red would lack contrast.
- **Blush on Red** (#ffd9db): secondary text sitting on a red surface (clock label, "/31", lead meta and unit).

### Secondary
- **Graphite** (#2b2e33): structure. The rail, score-bug cells, table header rows, the subscribe panel, the sign-in backdrop, rank numerals, the month-progress fill, peak day bar and service share bars. Also `theme-color`.
- **Graphite Raised** (#3a3e45): hover fill on graphite (nav links, sortable headers).

### Tertiary
- **Savings Green** (#1f7a45) with **Green Tint** (#e2f1e8): savings and good news only. Rank-drop chevrons, success notices, the "Clean sheet" empty state, the subscribed state.
- **Caution Amber** (#8a5a00) with **Amber Tint** (#fbefd6): partial-scan warnings and pending email confirmation.

### Neutral
- **Ink** (#23262b): body text.
- **Steel** (#6b7078): muted text, filter labels, chart labels, footnotes, the disabled button.
- **Steel Light** (#b9bdc3): idle nav text on graphite, past-month and daily bars, "same position" dash, scrollbar thumb.
- **Ground** (#f4f4f2): page background.
- **Paper** (#ffffff): panels, tables, chart plates, cards.
- **Line** (#e3e3df): panel borders and chart axes.
- **Row Rule** (#ecece8): hairlines between table rows and tip rows.

### Named Rules
**The Money-At-Risk Rule.** ECU Red marks money at risk or where you are. It is never used for decoration, and it is never used for good news.

**The Green Means Saved Rule.** Green appears only for savings, rank drops and confirmed success. A row moving up the waste table is red, because it now costs more.

**The Colour Plus Word Rule.** Severity and movement are never colour alone: tags carry the word (HIGH / MEDIUM / LOW), chevrons carry an accessible label.

## Typography

**Display Font:** Barlow Condensed (with Arial Narrow, sans-serif), self-hosted woff2 at 500/600/700, 700 preloaded.
**Body Font:** Barlow (with system-ui, sans-serif), self-hosted woff2 at 400/500/600.

**Character:** Barlow Condensed is the on-screen graphics face: tall, narrow, uppercase, built for scores and standings. Barlow is its readable sibling for sentences. `font-variant-numeric: tabular-nums` is set on the body so every figure in the app aligns.

### Hierarchy
- **Display** (700, 52px, 1): the lead band's dollars-per-month figure. One per screen.
- **Headline** (700, 34px, 1.05, uppercase, 0.01em): the page title in the top bar and the score-bug figures (28px on phones). Sign-in headline is the same voice at 40px.
- **Figure** (700, 26-28px, 1): table amounts, tip amounts, rank numerals (28px).
- **Title** (700, 22px, 1, uppercase, 0.02em): section headings, subscribe heading, empty-state heading. The lead band headline uses the same face at 30px without caps.
- **Body** (400, 15px, 1.5): all reading text; capped at 70-75ch in bands, tips and footnotes, 44ch in table detail.
- **Body small** (400, 13px): row meta, footnotes, legends, the user's email.
- **Label** (600, 14px, 0.1em, uppercase, Barlow Condensed): table headers, bug sub-line, chart month labels.
- **Label small** (500, 12px, 0.12em, uppercase, Barlow): score-bug cell labels.
- **Tag** (600, 11px, 0.08em, uppercase, Barlow Condensed): severity tags and the "New" marker.

### Named Rules
**The Broadcast Caps Rule.** Figures and headers speak in Barlow Condensed; sentences speak in Barlow. Never set a paragraph in the condensed face, never set a figure in the text face.

**The To-The-Cent Rule.** Money is tabular, right-aligned and shown to the cent in its column; unknown values show "?" rather than a guess.

## Layout

A two-column shell: a sticky graphite rail (228px, full viewport height) and a main column padded 24px / 32px / 48px with a 24px vertical gap between blocks. Blocks stack with a 16px internal gap; paired charts sit in a two-up grid with a 32px gutter.

Spacing runs on a 4px base: 4, 8, 12, 16, 24, 32, 48. Table cells use 14px padding (12px x 14px in headers), which is the one deliberate off-scale value, tuned for row density.

The first viewport reads top to bottom: top bar (page title, last-scan time, scan button right-aligned), score bug, red lead band, then the league table.

Responsive behaviour:
- **At 1100px and below:** the score bug becomes four equal cells with the progress strip wrapping to its own full-width row; two-up chart grids stack; the "Next action" column is dropped and the action moves under the resource name.
- **At 760px and below:** the rail becomes a top bar (brand, sign-out, then a horizontally scrolling nav strip with a fade mask); the main column pads 16px; the top bar stacks and the scan button goes full width; the score bug becomes 2x2; the lead band stacks with its figure left-aligned; the league table becomes a three-column card grid per row (rank 40px, resource, amount 92px) with "Why" and "Next action" hidden and the action shown below.

## Elevation & Depth

Mostly flat with tonal layering: graphite, white paper and off-white ground do the separating. Shadows are soft, graphite-tinted and low, used to lift sheets slightly off the ground, never to signal interaction.

### Shadow Vocabulary
- **Sheet** (`box-shadow: 0 1px 3px rgba(43, 46, 51, 0.1)`): league table, service table, tips list, first-run panel.
- **Button lift** (`box-shadow: 0 1px 2px rgba(43, 46, 51, 0.25)`): primary buttons.
- **Score bug** (`box-shadow: 0 2px 8px rgba(43, 46, 51, 0.12)`): the score bug strip.
- **Lead glow** (`box-shadow: 0 6px 18px rgba(142, 26, 34, 0.22)`): the red lead band, tinted with ECU Red Deep.
- **Modal lift** (`box-shadow: 0 20px 50px rgba(0, 0, 0, 0.35)`): the sign-in card on graphite only.

### Named Rules
**The Still Surface Rule.** Shadows are fixed at rest and never change on hover. Hover is a colour change.

## Shapes

One radius governs almost everything: gently squared corners (6px) on panels, tables, buttons, inputs, notices, the score bug and the lead band. Small tags use a tighter 3px; the nav count is a 10px pill. Bars are rounded at the cap only (3px top corners for chart columns, 3-4px for tracks and value bars). Composite strips (score bug, tables) clip their children with `overflow: hidden` so cells read as one welded graphic.

Value bars are the system's signature shape: 6px tracks on #efefec, filled in ECU Red from the right (aligned to the right-aligned figure) in the league table, and in graphite from the left for service share. Every bar in a table shares one scale.

## Components

### Buttons
Solid and decisive.
- **Shape:** gently squared (6px).
- **Primary:** ECU Red, white Barlow 600 15px, 10px x 18px, with the button-lift shadow. Large variant 14px x 28px at 17px (sign-in).
- **Hover / Focus:** hover fades to ECU Red Deep (0.2s); focus is the global 2px ECU Red ring offset 2px.
- **Disabled:** Steel fill with a progress cursor, used while a scan runs.
- **On graphite:** white fill, graphite text, hover #e8e8e6 (subscribe panel).
- **Ghost:** transparent with a #50555d hairline and light text, 6px x 10px, 13px; hover brightens border and text (rail sign-out).
- **Link button:** underlined ECU Red Deep text with a 3px underline offset.

### Chips
- **Severity tag:** Barlow Condensed 600 11px uppercase, 3px radius, 4px x 7px. High is solid ECU Red on white, medium is ECU Red Deep on Red Tint, low is graphite on #ebebe8.
- **New marker:** same tag voice in ECU Red Deep on Red Tint, beside the rank.
- **Nav count:** Barlow Condensed 14px in a 10px pill of 14% white on graphite.

### Cards / Containers
- **Corner Style:** 6px.
- **Background:** Paper on Ground; graphite for the subscribe panel; green tint for the clean-sheet state.
- **Shadow Strategy:** Sheet shadow (see Elevation).
- **Border:** none on sheets; rows separated by Row Rule hairlines.
- **Internal Padding:** 16-24px for rows and plates, 48px for the first-run and sign-in panels.

### Inputs / Fields
- **Style:** native select with appearance removed, white fill, #cfd0cc 1px border, 6px radius, 8px x 32px x 8px x 10px, a graphite chevron drawn inline at right. Labels sit above in Barlow 600 13px Steel.
- **Focus:** the global ECU Red focus ring.

### Navigation
- **Rail:** graphite, brand mark in Barlow Condensed 700 24px uppercase, "Optimizer" in Signal Coral on its own line. Links are Barlow 500 in Steel Light, 10px x 12px, 6px radius, with a 12px icon gap.
- **States:** hover is a Graphite Raised fill with white text; the current page is solid ECU Red with white text (`aria-current="page"`).
- **Mobile:** collapses to a top bar with a horizontally scrolling, fade-masked nav strip; the active link scrolls into view.

### Notices
Inline status strip, 12px x 16px, 6px radius, 1px tinted border, Barlow 500, optional dismiss button. Green for ok/info, amber for warn, red for error.

### Score Bug (signature)
A welded horizontal strip: red clock cell, three graphite figure cells divided by #44484f hairlines, then a white progress strip with the forecast verdict (turns ECU Red when the forecast is more than 10% above last month), an 8px graphite progress track, and "N% of the month gone". The forecast cell marks a linear projection with "est.".

### Lead Band (signature)
Solid ECU Red band with the lead glow: Barlow Condensed headline "Biggest saving: name", recommendation and detail, meta line in Blush on Red, and on the right the Display figure over "PER MONTH" and the total across all findings.

### League Table (signature)
Graphite header row with sortable column buttons (hover Graphite Raised, coral focus ring inset, chevron for sort direction). Rows: rank numeral plus movement chevron (up red, down green, same Steel Light dash, or a "New" tag), resource name with severity tag, ID and region, why it is waste with detail, one next action, and the amount over its value bar. Row hover is #fafaf8. When the order changes, rows FLIP-slide to their new positions over 420ms on `cubic-bezier(0.16, 1, 0.3, 1)`; disabled under reduced motion. A compact variant hides the detail line.

### Loading
Skeleton blocks matching the score bug (72px), band (120px) and table (320px), with a 1.4s linear shimmer that stops under reduced motion.

## Do's and Don'ts

### Do:
- **Do** keep the month in the score bug: clock, spent, forecast, last month and progress in one welded strip.
- **Do** lead with the single biggest saving on its own ECU Red (#b3202a) band.
- **Do** set every figure in Barlow Condensed 700 with tabular numerals, right-aligned, and draw every value bar in a table on one shared scale.
- **Do** give every finding row one plain next action and a dollar value, or "?" when the price is unknown.
- **Do** pair every colour signal with a word or accessible label (severity tags, chevron labels).
- **Do** keep the FLIP re-rank as the one choreographed motion, and honour `prefers-reduced-motion`.

### Don't:
- **Don't** use ECU Red for good news, or green for anything but savings, rank drops and success.
- **Don't** set sentences in Barlow Condensed or figures in Barlow.
- **Don't** replace the score bug and league table with a row of same-size KPI cards over a generic chart.
- **Don't** add shadows that grow on hover, or animate anything beyond the re-rank, short hover colour fades and the loading shimmer.
- **Don't** show figures that did not come from the API; empty states say so plainly.
