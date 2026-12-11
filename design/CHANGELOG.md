# Design changelog

Newest entry first. Each entry lists every screen file added, changed or removed in `design/screens/`,
and any change to `DESIGN.md`. To implement an entry, read the files it names and compare them with
the current app; anything not listed has not changed.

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
