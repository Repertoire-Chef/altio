# Design changelog

Newest entry first. Each entry lists every screen file added, changed or removed in `design/screens/`,
and any change to `DESIGN.md`. To implement an entry, read the files it names and compare them with
the current app; anything not listed has not changed.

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
