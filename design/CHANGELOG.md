# Design changelog

Newest entry first. Each entry lists every screen file added, changed or removed in `design/screens/`,
and any change to `DESIGN.md`. To implement an entry, read the files it names and compare them with
the current app; anything not listed has not changed.

---

## v1.9 — 2026-12-14
Solana Seeker: login, add money from Seeker, withdraw destinations.

### Added
- screens/Login-Seeker.dc.html (+ -NoWallet, -Cancelled)
- screens/Add-Choose.dc.html, Add-Seeker.dc.html (+ -Rejected, -Result, -Failed)
- screens/Withdraw-Seeker.dc.html (nothing chosen), -Sheet, -Saved, -Connect, Withdraw-AddAddress.dc.html
- images/solana-mark.png

### Changed
- Home-Invest: Add money opens Add-Choose on Seeker phones
- Withdraw amount: the paste row is replaced by the "Send to" row + sheet (see DESIGN.md §6.12)

### Spec
- DESIGN.md §6.12 Solana Seeker (new)

---

## v1.8 — 2026-12-13
Notifications, Alerts and Profile.

### Added
- screens/Notif-Permission.dc.html — our sheet before Android's permission prompt
- screens/Alerts.dc.html, Alerts-Empty.dc.html, Alerts-Off.dc.html — in-app alert list and its empty states
- screens/Profile.dc.html — notification switches, copy wallet address, Sign out
- images/tile-paid.jpg, tile-money.jpg, tile-low.jpg, tile-missed.jpg — grain tiles for alert icons

### Changed
- screens/Home-Invest.dc.html — bell opens Alerts (blue unread dot), Profile button opens Profile

### Spec
- DESIGN.md §6.11 Notifications: push copy table, defaults, timing, tap targets, permission rules, screens

---

## v1.7 — 2026-12-13
Show every position, and keep plans in their own tab.

### Added
- screens/Inv-Explore.dc.html, Inv-Invested.dc.html, Inv-Recurring.dc.html — Auto invest with 3 tabs
- screens/Home-Invest.dc.html — Home with "Your investments"

### Changed
- Auto invest tabs: Explore | Your plans → **Explore · Invested · Recurring**
  - Invested: all positions incl. one-time buys and stopped plans
  - Recurring: the old Your plans cards (on + paused)
- Home: new "Your investments" section (top 3 + See all); quick action "Your SIPs" → "Recurring"; "Cash for SIPs" → "Cash"
- "Room before auto-close" chip has no dot

### Spec
- DESIGN.md §4 screens table, §6.10 Where positions live (new)

---

## v1.6 — 2026-12-13
Manage Auto invest screen.

### Added
- screens/Manage-B.dc.html — on · Manage-B-Paused · Manage-B-Missed · Manage-B-Lowcash

### Changed
- screens/Hold-*.dc.html — plan row now opens Manage (Manage-B / Manage-B-Paused)
- Activity rows on the fund page: title = event ("Weekly plan", "One-time", "Missed", "Plan paused", "Plan stopped"),
  sub = date; missed adds " · Not enough cash"

### Spec
- DESIGN.md §4 screens table (Manage-B*), §6.9 Manage Auto invest (new), Activity rows rule (new)

---

## v1.5 — 2026-12-13
Sell flow on fund pages.

### Added
- screens/Sell-Amount.dc.html — keypad, 25% · 50% · All, "~shares" hint
- screens/Sell-Review.dc.html — ~ values, Slide to sell
- screens/Sell-Result.dc.html — Selling… → Sold. + View transaction (Orb) + Back to fund
- screens/Sell-Result-Failure.dc.html — Couldn't sell. + reason line (4 reasons, see DESIGN.md §6.8)

### Changed
- screens/Hold-*.dc.html — bottom button **Withdraw → Sell** (opens Sell-Amount). Withdraw stays on Home only.
- Money from a sale goes to the user's cash in the app.

### Spec
- DESIGN.md §4 screens table (Sell-*), §6.8 Sell (new), Copy rule (new)

---

## v1.4 — 2026-12-13
New after-investing fund page with a real value chart and clear Auto invest states. Also fixes from the emulator check.

### Added
- screens/Hold-Day1.dc.html — invested once today: no chart card yet
- screens/Hold-Once.dc.html — invested once (no plan)
- screens/Hold-SIP.dc.html — Auto invest on, one missed payment
- screens/Hold-Paused.dc.html — Auto invest paused
- screens/Hold-Stopped.dc.html — plan stopped, later a one-time buy
  These are the layout + text for **every** fund page after investing (S&P 500 is just the sample).

### Changed
- After-investing pages (`Fund-*-SIP` → use `Hold-*`):
  - Card label `YOUR FUND` → `YOUR INVESTMENT`; no Active chip
  - Plan row: "Auto invest is on / paused" or "Turn on Auto invest" with the amount in the detail line, › only
    (replaces "No SIP yet" and "$10 every Monday" as title, and any Manage/Resume words)
  - Remove the history line ("12 weeks · since… / Invested once") from this page — it moves to the Manage screen later
  - Chart: one blue line with a fitted $ scale and date labels; hidden until 2+ days of prices; range tray with equal widths
  - Activity rows: "Weekly plan / Monthly plan / One-time"; missed = **"Missed · not enough cash"** (replaces "Skipped by you")
  - Collapsed bar subtitle: "<group> · <risk>" e.g. "Core fund · Lower risk" (not "Your fund · …")
- Fixes from the emulator screenshots:
  - Remove the gear icon from the header (it covered the risk chip)
  - One logo container for every fund: 40px white circle + 1px #E2E0DB border; own icons where there is no logo
  - Always show the chart (when data exists) and the Activity list on every after-investing page; before the first
    plan payment the Activity list can show "Coming up · Mon, 14 Dec · $10.00"
- Loop funds keep the "Room before auto-close" card from Fund-Loop-SIP, under the value chart

### Spec
- DESIGN.md §4 screens table (Hold-* rows), §6.7 After investing (new)

---

## v1.3 — 2026-12-12
Estimate earnings chart on the fund pages now has a real scale, a monthly mode and animation.

### Changed
- screens/Fund-Etf.dc.html, Fund-Vault.dc.html, Fund-Loop.dc.html — the "Estimate earnings" card:
  - **Y-axis $ scale**: labels $0 / middle / top with dashed guide lines (top one solid at $0).
    Top = the projected total ×1.04 rounded UP to a friendly number (1, 2, 3, 4, 5, 6, 8 × 10ⁿ → $3K, $20K, $100K).
  - **X-axis time labels** under the chart, per period (see DESIGN.md §6.6).
  - **Mode switch "Every week | Every month"** — "Once" is removed. Amount steps: week $10/25/50/100/250,
    month $50/100/250/500/1K (default = middle step; switching mode resets to the middle step).
  - **Periods 6M · 1Y · 3Y · 5Y** (was 1M/3M/1Y/3Y). Default 1Y.
  - 12 bars, each = value at that point in time; grey = money put in, black (top) = earnings.
  - **Animation** — see DESIGN.md §7.7.
- Math: contributions each week/month, compounding at the fund's APY (`rate` prop: Vault 6, Etf 7, Loop 10).

### Spec
- DESIGN.md §6.6 Estimate earnings (new), §7.7 Chart animation (new)

---

## v1.2 — 2026-12-11
Real strategy groups, the Funds section renamed to Auto invest, and new risk markers.

### Added
- screens/Group-Core.dc.html, Group-Stocks.dc.html, Group-Income.dc.html, Group-Lending.dc.html,
  Group-HighRisk.dc.html — the 5 group pages with real strategies and data

### Changed
- screens/Funds.dc.html, Funds-SIPs.dc.html — title "Auto invest", nav tab "Invest", second tab
  "Your plans", Explore now shows the 5 real groups (cards link to the Group-* pages)
- screens/Fund-Etf, Fund-Vault, Fund-Loop (+ -SIP) — back buttons go to the new group pages; risk tags now
  "Core fund · Lower risk", "Managed income · Medium risk", "Leveraged · High risk"
- screens/Home.dc.html — "Worth a look" card: "Trending in Core funds · Gold", Lower risk, links to Group-Core
- screens/Home-New.dc.html — starter cards renamed to Core funds (3 funds), Managed income (3 vaults),
  Leveraged (2 strategies); links to the group pages
- Risk marker colours everywhere (Home, fund pages, SIP amount/review, groups): new D palette, 4 levels
- SIP wording ("Start a SIP", "Your SIPs" on fund pages) is unchanged on purpose — to be renamed later

### Removed
- screens/Collection-ETFs.dc.html, Collection-Income.dc.html, Collection-Loops.dc.html — replaced by Group-*

### Spec
- DESIGN.md §2 colours: risk-low/mid/midhigh/high replaced (D · day to night); `alert` orange split out
- DESIGN.md §3 product rules: Auto invest naming, the 5 groups, no "USDC" in names
- DESIGN.md §4 screens table: Funds/Funds-SIPs and Group-* rows; Collection-* removed
- DESIGN.md §8 placeholders: 1Y return placeholder, PRIME loop data unverified

---

## v1.1 — 2026-12-10
Sign-in loading feedback and app-wide tap feedback.

### Added
- screens/Login-Google-Button.dc.html, Login-Google-Button-Slow.dc.html, Login-Google-Button-Error.dc.html —
  Welcome screen while Google sign-in finishes (button becomes the spinner; slow and error states)
- screens/Login-Email-Send.dc.html, Login-Email-Send-Slow.dc.html, Login-Email-Send-Error.dc.html —
  Email screen while sending the code
- screens/Login-Code-Verify.dc.html, Login-Code-Verify-Error.dc.html, Login-Code-Verify-Slow.dc.html —
  Code screen: auto-verify after 6th digit, Wave boxes, success / wrong code / slow
- screens/Tap-Feedback.dc.html — press states + haptics reference for every tappable element

### Changed
- (none — existing screens are unchanged; implement these as states of Main, Email and Code)

### Removed
- (none)

### Spec
- DESIGN.md §4 screens table: new Login-* and Tap-Feedback rows
- DESIGN.md §7.5 Sign-in feedback (new)
- DESIGN.md §7.6 Tap feedback (new) — apply to all existing screens

---

## v1.0 — 2026-12-09
Initial handoff: 34 confirmed screens, images, DESIGN.md and CLAUDE.md.

### Added
- screens/ — Main, Email, Code, Home, Home-New, Activity, Funds, Funds-SIPs,
  Collection-ETFs, Collection-Income, Collection-Loops, Fund-Etf, Fund-Vault, Fund-Loop,
  Fund-Etf-SIP, Fund-Vault-SIP, Fund-Loop-SIP, SIP-Amount, SIP-Amount-WeeklySheet, SIP-Review,
  SIP-Result-Success, SIP-Result-Failure, SIP-Amount-Monthly, SIP-Review-Monthly,
  SIP-Result-Success-Monthly, SIP-Result-Failure-Monthly, Add-Money, Add-Money-Copied,
  Withdraw-Amount, Withdraw-Amount-Pasted, Withdraw-Review, Withdraw-Result-Success,
  Withdraw-Result-Failure, Nav-Motion
- images/ — sky-day, sky-aura, sky-night, sky-dusk, sky-field, cloud-left, cloud-right,
  storm-left, storm-right
- DESIGN.md — full spec (foundations, product rules, flows, motion, placeholders)
