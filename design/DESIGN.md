# Altio — design spec for the MVP

Mobile app (iOS + Android) for investing in real-world assets with recurring SIPs, paid in dollars.
This file is the written spec. The exact layout, copy, colours and spacing of every screen are in
`screens/*.dc.html` — when this file and a screen disagree on a visual detail, **the screen wins**;
when they disagree on behaviour, **this file wins**.

---

## 1. How to read the screen files

Each `screens/*.dc.html` is one phone screen at **390 × 844 pt** (iPhone 14/15 size), exported from the
design canvas. They are design references, not code to ship.

- Layout and styling are plain HTML with inline `style="…"` and a `<style>` block inside `<helmet>`.
- `{{ something }}` is a value filled in by the small JS class at the bottom of the file
  (`class Component extends DCLogic { renderVals() { … } }`). Read `renderVals()` to see the sample data,
  computed text and state logic (e.g. keypad input, toggles, scroll effects).
- `<sc-if value="{{ x }}">…</sc-if>` = render only when `x` is true. `<sc-for>` = list.
- `onClick="{{ handler }}"` = tap handlers. `onScroll="{{ onScroll }}"` = scroll-linked effects.
- `<a href="Other.dc.html">` = navigation to another screen (see the flow map, §5).
- `data-props='{…}'` on the script tag lists design "Tweaks" (preview switches such as
  `cash: Low | Enough`). They show alternate states; they are not user settings.
- Images live in `images/` (paths already point there).
- Fonts load from Google Fonts in each file; in the app, bundle them (see §2).

---

## 2. Foundations

### Colour
| Token | Hex | Use |
|---|---|---|
| `ink` | `#0B0B0C` | Text, primary buttons, nav pill, warnings card |
| `paper` | `#F4F3F0` | App background (dull white) |
| `card` | `#FFFFFF` | Cards, sheets, input surfaces |
| `ink-2` | `#3A3A3D` | Secondary text on light |
| `ink-3` | `#5E5E62` | Captions, sub-labels |
| `ink-4` | `#8A8985` | Muted text, chevrons |
| `ink-5` | `#B9B8B4` | Inactive nav icons (on black), text on dark cards |
| `line` | `#EFEDE8` | Row dividers inside cards |
| `line-2` | `#E2E0DB` / `#DAD8D2` / `#D4D2CC` | Borders, outlined buttons, chips |
| `stone` | `#E6E4DF` | Segmented-switch track, skeletons |
| `pressed` | `#26262A` | Pressed / hover state of black buttons |
| `up` | `#2E7D4F` | Gains ("+$34.20"), "Covered" |
| `risk-low` | `#7FB2E0` | Lower-risk marker (day blue) |
| `risk-mid` | `#E8C29A` | Medium-risk marker (soft peach) |
| `risk-midhigh` | `#D98A6A` | Medium-to-high-risk marker (dusk orange) |
| `risk-high` | `#3B2F6B` | High-risk marker (night indigo) |
| `alert` | `#C2541C` | "Short $25", loop room warning, wrong-code orange (not a risk marker) |
| `pale-sky` | `#DCE8F5` on `#1F4F86` text | "Copied" button state |
| `sky-fallback` | `#DCE3EA` (light) / `#1B2030` (night) | Shown behind sky images while they load |

Charts use ink bars: grey = your money, black = earnings (see fund pages).

### Type
- **Inter Tight 500** — headlines and big numbers (letter-spacing about −0.02 to −0.045em).
- **Inter 400/500/600** — all other text.
- **JetBrains Mono 500** — small caps labels (`COMING UP`, 11px, +0.06em) and money figures in rows/metrics.
- Common sizes: big balance 46–52, screen title 28–40, section heading 21, row title 15, body 14, caption 12, label 11.

### Shape & spacing
- Screen side padding **24**. Vertical gap between sections **22** (18 on some sub-screens).
- Radii: cards **22**, big sky cards **26**, sky header bottom corners **32**, sheets **28** (top), everything pill-shaped **999**.
- Buttons: height **52–56**, pill. **Primary = black filled**, **secondary = white outlined** (1px `line-2`).
- **All bottom buttons sit 30 px above the bottom edge**; the nav pill also sits at bottom 30.
- Fund "monogram" badges: 40px black circle with a letter (`K`, `L`) or small text (`ETF`).
- Risk is always an 8pt round marker (with a 1pt white ring) + words: Lower / Medium / Medium to high / High risk.

### Imagery (in `images/`)
Soft, grainy, out-of-focus skies — part of the brand. Use as `cover` backgrounds.
| File | Used for |
|---|---|
| `sky-day.jpg` | Welcome, Home header, Real-world income, RWA Vault, Add money, result success sky |
| `sky-aura.jpg` | Tokenized ETFs, S&P 500 ETF |
| `sky-night.jpg` | RWA loops, ONyc Loop (text turns white on these) |
| `sky-dusk.jpg`, `sky-field.jpg` | Nav demo backgrounds |
| `cloud-left.png`, `cloud-right.png` | Transparent cloud layers for the fly-through animation |
| `storm-left.png`, `storm-right.png` | Grey cloud layers (in files, but hidden in the confirmed failure) |

Respect `prefers-reduced-motion` / the OS "Reduce motion" setting everywhere: skip or shorten animations.

---

## 3. Product rules (from the decisions log)

- Money is shown **only in dollars**. Stablecoins are handled by the platform; the **only** place USDC is named is Add money (and Withdraw's "You receive … USDC on Solana").
- The SIP section is called **Auto invest** (page title); its **nav tab label is "Invest"** (short, so the pill keeps its width). Its second tab is **Your plans**. The words "SIP" / "Start a SIP" stay in the other screens for now; they will be renamed after all screens are built.
- Auto invest offers **5 groups** (from the strategy sheet): **Core funds** (S&P 500, Nasdaq-100, Gold — lower risk), **Top companies** (NVIDIA, Alphabet, Microsoft, Amazon, Apple, McDonald's — medium to high; McDonald's medium), **Managed income** (3 Kamino vaults — medium), **Direct lending** (3 Kamino pools — medium to high), **Leveraged** (3× Nasdaq-100, PRIME loop — high).
- Never show "USDC" in strategy names (e.g. "RWA USDC (RockawayX)" is shown as "RockawayX RWA Vault").
- **Plans are paid from the in-app cash balance only** — no payment-method step.
- Sections: Home, Explore, Trade, Auto invest, Portfolio. **MVP builds Home and Auto invest**; Explore/Trade/Portfolio are tabs that exist but are not built yet.
- Sign-in: Google, or email + 6-digit one-time code.

---

## 4. Screens

| Screen file | What it is |
|---|---|
| `Main` | Welcome (day sky): Continue with Google / Continue with email |
| `Email`, `Code` | Email entry → 6-digit code |
| `Home` | Signed-in home (see §6.1) |
| `Home-New` | Home for a user with no money in yet: "Start small. Let it grow.", 3 steps, fund groups |
| `Activity` | History, grouped by week/month, filter chips All / SIP payments / Added / Withdrawn |
| `Funds` / `Funds-SIPs` | **Auto invest** with **Explore \| Your plans** switch (one screen, two states). Explore lists the 5 groups |
| `Group-Core`, `Group-Stocks`, `Group-Income`, `Group-Lending`, `Group-HighRisk` | The 5 group pages ("after tap"): Core funds, Top companies, Managed income, Direct lending, Leveraged. Each row: name + ticker/source, a data line (pool size and daily volume, or vault size and 30-day APY, or free-to-withdraw amount), APY or 1-year return, risk marker + word |
| `Fund-Etf`, `Fund-Vault`, `Fund-Loop` | Strategy page **before investing** (templates for: Core fund / Top company, Managed income / Direct lending, Leveraged): Estimate earnings card, details, Start a SIP |
| `Hold-*` | Fund page **after investing** — the layout for every fund once the user owns some (see §6.7). Five states: `Hold-Day1`, `Hold-Once`, `Hold-SIP`, `Hold-Paused`, `Hold-Stopped`. **Sell** + Invest extra at the bottom |
| `Fund-*-SIP` | Older after-investing pages. Use `Hold-*` for layout and text; keep only the Loop's "Room before auto-close" card from `Fund-Loop-SIP` (place it under the value chart) |
| `SIP-Amount` (+`-WeeklySheet`, `-Monthly`) | Start a SIP step 1: amount keypad + schedule pill → schedule sheet (Weekly Mon–Fri / Monthly calendar 1–28) |
| `SIP-Review` (+`-Monthly`) | Step 2: review + **Slide to start SIP** |
| `SIP-Result-Success` / `-Failure` (+`-Monthly`) | Fly-through result (see §7.3) |
| `Add-Money` (+`-Copied`) | Fixed screen: QR + address, Copy address, Share address, "Send only USDC on Solana" |
| `Inv-Explore`, `Inv-Invested`, `Inv-Recurring` | Auto invest section, 3 tabs (§6.10). Replace `Funds` / `Funds-SIPs` |
| `Home-Invest` | Home with **Your investments** (§6.10). Replaces `Home` |
| `Notif-Permission` | Our sheet before Android's prompt, on the "all set" screen after the first plan (§6.11) |
| `Alerts`, `Alerts-Empty`, `Alerts-Off` | In-app alert list, from the bell on Home (§6.11) |
| `Profile` | Profile: notification switches, wallet address (tap = copy), sign-in, help, Sign out (§6.11) |
| `Manage-B` (+`-Paused`, `-Missed`, `-Lowcash`) | Manage Auto invest — opened from the plan row on the fund page (§6.9) |
| `Sell-Amount` | Sell step 1: keypad, 25% · 50% · All, hint "~0.0732 shares" |
| `Sell-Review` | Sell step 2: review (~ values) + **Slide to sell** |
| `Sell-Result`, `Sell-Result-Failure` | Sky fly-through result: Sold + View transaction / Couldn't sell + reason |
| `Withdraw-Amount` (+`-Pasted`) | Withdraw step 1: keypad, Use max, Send to (Paste / Change) |
| `Withdraw-Review` | Step 2: review + **Slide to withdraw** |
| `Withdraw-Result-Success` / `-Failure` | Fly-through result; success has **View transaction** (Orb explorer) |
| `Nav-Motion` | Reference for the confirmed nav animation (tap the tabs, scroll) |
| `Login-Google-Button` (+`-Slow`, `-Error`) | Welcome screen while the app finishes Google sign-in after the browser hands back (see §7.5) |
| `Login-Email-Send` (+`-Slow`, `-Error`) | Email screen while the code is being sent |
| `Login-Code-Verify` (+`-Error`, `-Slow`) | Code screen while the code is checked (auto after the 6th digit) |
| `Tap-Feedback` | Reference for press states and haptics on every tappable thing (see §7.6) |

The `Login-*` boards play on a loop (welcome → tap → waiting → result) to show timing; the `ending`
Tweak in `data-props` picks Success / Slow / Error.

---

## 5. Flow map

```
Welcome ─┬─ Google ───────────────────────────────┐
         └─ Email → Code ─────────────────────────┤
                                                   ▼
                     Home (or Home-New if no money yet)
   ┌──────────────┬───────────────┬───────────────┼──────────────────┐
 Add money     Withdraw        Your SIPs        Activity         nav: Invest
 (back→Home)   amount→review   → Funds·Your SIPs (back→Home)         │
               →slide→result                                          ▼
               →Back to Home                     Funds  (Explore | Your SIPs)
                                                  │ Explore: fund group → fund page
                                                  │ Your SIPs: card → fund page (your SIP)
                                                  ▼
                       Fund page (before) ── Start a SIP ──► Amount → Review → Slide → Result
                       Fund page (your SIP) ◄── View my SIP ──────────────────────────┘
                                                Result → Back to Funds / Try again (→ Review)
```

Home-specific links: low-cash warning **Add** → Add money; loop alert → that loop's "your SIP" page;
"Worth a look" → its fund group. In the app, Home and Home-New are the same route; show Home-New until
the user has any balance or SIP.

**Prototype shortcuts to fix in the app:**
- Every fund's Start a SIP opens one shared flow whose chip reads "RWA Vault". In the app, pass the fund in.
- Switching Weekly → Monthly on the amount screen still continues to the weekly review in the prototype. In the app it's one flow; the schedule chosen decides the review text.
- "View my SIP" always opens the RWA Vault page; use the fund just started.

---

## 6. Screen behaviour notes

### 6.1 Home
Top to bottom: sky header (greeting, bell, profile; **Total value**, "You put in $X · +$Y earned") →
overlapping white card (**Cash for SIPs** + coverage note, then 4 shortcuts: **Add money** (black),
**Withdraw**, **Your SIPs** with count badge, **Activity**) → **low-cash warning** (black card, only when
cash won't cover the next payment) → **Coming up** (next 2 payments, each "Covered" or "Short $N") →
**loop alert** (only when a loop's room before auto-close is low) → **Worth a look** (one fund card).

### 6.2 Keypad screens (SIP amount, Withdraw amount)
Fixed screen, no scrolling. Custom keypad (1–9, ., 0, ⌫), max 2 decimals, max 6 digits.
Withdraw: hint line switches between "You'll receive N USDC", "You have $X in cash", "Withdraw at least $1";
Continue disabled until amount valid **and** an address is present. Use max fills the whole cash balance.

### 6.3 Slide to confirm
Track with a black knob; drag fully right to confirm; snap back if released early. Add a haptic on confirm.

### 6.4 Add money
Fixed screen. QR of the user's deposit address (USDC on Solana), full address in mono, black warning card.
Bottom: **Copy address** (row 1, black) → turns **pale sky** with a tick and "Copied" for ~2.2s and shows
an "Address copied" toast at the top. **Share address** (row 2, outlined) opens the OS share sheet.
Exit with the back arrow. Minimum deposit is a placeholder.

### 6.5 Activity
Groups: This week / Last week / month name. Each row: icon, title, sub-line, amount (money added in green).

### 6.6 Estimate earnings (fund pages, before investing)
Card: "Estimate earnings" + −/+ amount stepper → **Every week | Every month** switch → "Projected value · in 1 year",
big total (counts to new values), "You put in $X · earnings +$Y" → chart → period buttons **6M · 1Y · 3Y · 5Y** →
"Assumes today's N% APY…" footnote.
Chart: 132px tall, 40px y-axis column on the left (mono 10px labels **$0 / half / top**), dashed guide lines at
top and middle, solid baseline. Top of scale = total ×1.04 rounded up to 1/2/3/4/5/6/8 × 10ⁿ. 12 bars (gap 5px),
bar i = value after (i+1)/12 of the period: grey #D8D6D0 = money put in, black = earnings (radius 5 on top).
X labels: 6M "Now · 2 mo · 4 mo · 6 mo"; 1Y "Now · 3 mo · 6 mo · 9 mo · 1 yr"; 3Y "Now · 1 yr · 2 yr · 3 yr";
5Y "Now · 1 yr … 5 yr". Legend: Your money / Earnings.
Accessibility: chart has a label like "Projected value $2,678.74 in 1 year; scale up to $3K".

### 6.7 After investing (fund page once the user owns some) — `Hold-*`
Top to bottom: sky header → **Your investment** card → **Your value** chart card (only with data) → **Activity** → About this fund → note.

**Header:** back button (left), risk chip (right). **No gear/settings icon** — managing the plan is the plan row.
Logo: every fund uses the same 40px circle (32px in the collapsed bar). Real logos sit on a white circle with a
1px #E2E0DB border; funds without a logo (index funds, Gold, vaults, pools, loops) use our own icons (ink style).

**Your investment card** (label `YOUR INVESTMENT`, no status chip):
Current value (42px) → "You put in $X · +$Y (+Z%)" (gain green #2E7D4F when up, orange #B5532A when down, black at 0) →
**plan row** (grey #F4F3F0, radius 16, icon circle + title + one detail line + ›, whole row tappable, no button words):

| Plan state | Icon | Title | Detail (keep to one line) | Tap goes to |
|---|---|---|---|---|
| Active | repeat arrows | Auto invest is on | `$10 a week · next tomorrow` / `$40 a month · next 1 Jan` | Manage screen (later) |
| Paused | pause bars | Auto invest is paused | `$10 a week · paused 1 Dec` | Manage screen (later) |
| None (never had one, or stopped) | repeat arrows | Turn on Auto invest | `Every week or every month` | SIP amount flow |

A plan changed weekly → monthly just shows the new details. The history summary (since when, how many, missed)
is **not** on this page — it will live on the Manage screen.

**Your value chart:** shown only when there are **2+ days of prices**; otherwise the whole card is hidden.
One blue line (#3F86C8, 2.2px) with a soft fill (#7FB2E0 45% → 0) and an end dot with halo. **No "you put in" line**
(withdrawals would make it look like a loss). Y-axis: 3 labels, mono 10px, fitted to the visible values
(steps 1/1.5/2/2.5/3/4/5/6/8 × 10ⁿ; show cents when the step is under $1). X labels: start · middle · Today.
Header: "Your value" + "Since 19 Nov" / "Last month". Ranges 1M · 6M · 1Y · All in a grey pill tray, equal widths
(same component as Every week | Every month); ranges longer than the history are greyed and not tappable.
Range change: the line redraws left→right (0.7s) and labels fade in (0.6s).

**Activity** (newest first, 4 rows + "See all" when there are more):
| Event | Sub-line | Amount |
|---|---|---|
| plan payment | Weekly plan / Monthly plan | $10.00 |
| one-time buy | One-time | $50.00 |
| missed | **Missed · not enough cash** (orange) | struck through, grey |
| paused / resumed / stopped / changed | Plan paused · Plan resumed · Plan stopped · Changed to $40 a month | none |

### 6.8 Sell (fund page → cash) — `Sell-*`
Sell turns a fund back into **cash inside the app**. Withdraw (Home) is the only way money leaves the app.
- **Amount:** keypad + quick buttons **25% · 50% · All**. All = exact holding (no dust left). Hint under the amount:
  `~0.0732 shares`. Errors: `Max $115.43`, `Min $1`. Nothing else on this screen (Auto invest changes live in Manage).
- **Review:** "You're selling $50.00 of S&P 500"; rows You get `~$49.95` · Shares `~0.0732` · Price `$683.12` · Fee ·
  Left in S&P 500. One note: "Final amount may differ slightly." **Slide to sell.**
- **Result (same fly-through as Withdraw):** Selling… → **Sold.** "$49.95 added to your cash." + View transaction (Orb)
  + Back to <fund>. Failure: **Couldn't sell.** + one reason line + Try again:

| Error | Line |
|---|---|
| price moved past slippage | Price moved too fast. Try again. |
| not enough liquidity | Not enough buyers now. Try a smaller amount. |
| network / RPC busy | Network busy. Try again in a minute. |
| anything else | Something went wrong. Try again. |

### 6.9 Manage Auto invest — `Manage-B*`
Opened by tapping the plan row ("Auto invest is on / paused") on the fund page.
- **Status card:** sky gradient (grey when paused). "Auto invest is on/paused" · **$10 / week** · "Next: Mon, 14 Dec" /
  "Paused since 1 Dec". Two buttons: **Pause** (white) / **Resume** (black) + **Change** (opens the SIP amount flow).
  Pause asks once (sheet: "Pause Auto invest?" · "Resume anytime." · Pause / Cancel). Resume is instant.
- **Alert (only when needed, no dot):** "Last payment missed · Add money ›" or "Low cash for Monday · Add money ›"
  (low cash = cash < next payment, shown before the payment date).
- **Payments card:** "Payments · Last 10". One 20px dot per payment, last 10 + the next one, month labels under them.
  Paid = #7FB2E0 fill · Missed = white with 2.5px #D98A6A ring · Next = 1.5px dashed #B9B8B4 ring · Paused = short grey dash.
  Legend: "9 paid · 1 missed · Next". Dots are not tappable.
- **Recent activity:** 3 rows + See all (→ Activity). Title = event ("Paid", "Missed"), sub = date;
  missed sub adds " · Not enough cash" in #B5532A and the amount is struck through.
- **Stop Auto invest:** pinned to the bottom (always visible, content scrolls under a fade). White pill, 1px #E8C9B8 border,
  #B5532A text. Asks once (sheet: "Stop Auto invest?" · "Your $115.43 stays invested." · Stop / Keep it).

### 6.10 Where positions live — `Inv-*`, `Home-Invest`
**Auto invest switch:** Explore · **Invested** · **Recurring** (3 equal tabs, no count badges).
- **Invested** = every position the user holds (one-time, stopped plan, active, paused). Sky card "Invested · $520.05 ·
  +$10.05 · +2.0% all time", then one card with rows sorted by value: icon · name · plan line ("$10 a week", "Paused",
  or nothing) · value (mono) · gain "+$5.43 · +4.9%" (green up / #B5532A down). Row → fund page (Hold-*).
- **Recurring** = plans that are on or paused (the old "Your plans" layout). Sky card "Recurring · $404.33 · +$4.33 earned"
  + "Next: $10 into S&P 500 · Mon, 14 Dec". One card per plan: name + schedule, then Value · Earned · Next payment
  ("Paused" in grey when paused). Loops keep "Room before auto-close: 12%" (no dot). "New recurring plan" → Explore.
- **Home:** "Your investments" (top 3 by value, same rows) + See all → Invested tab, placed under Coming up.
  Quick action "Your SIPs" → **Recurring** (opens the Recurring tab). Cash label "Cash" (not "Cash for SIPs").

### 6.11 Notifications — `Notif-Permission`, `Alerts*`, `Profile`
**Push notifications (title · body):**

| Event | Title | Body | Default | Tap goes to |
|---|---|---|---|---|
| Plan payment went in | Paid | $10 into S&P 500 | On, **silent channel** | Manage |
| Missed: not enough cash | Payment missed | $10 into S&P 500 · not enough cash | On | Add money |
| Missed: buy failed | Payment missed | $10 into S&P 500 · couldn't buy. Cash is safe. | On | Manage |
| Missed: wallet not ready | Payment missed | Open the app to finish setup | On | Home |
| Missed: our service down | Payment missed | Our side had a problem. Cash is safe. | On | Manage |
| Low cash for next payment | Low cash for tomorrow | Add $5 for S&P 500 | On, **6 PM the day before** | Add money |
| Deposit landed | Money arrived | $25.35 added to your cash | On | Activity |
| One-time buy/sell failed | Couldn't buy / Couldn't sell | reason line (§6.8) | Only if the app is closed | fund page |
| Pause / resume / stop | — | none (the user did it) | — | — |

**Permission:** ask once, on the "all set" screen after the user's **first** plan starts. Our sheet first
(grain tile with bell · "Get payment alerts?" · "We'll tell you if a payment misses." · Turn on / Not now), then Android's
prompt on Turn on. If "Not now" or denied: ask again **once**, as a banner on Manage after the first missed payment.
Never nag otherwise.

**Alerts screen** (bell on Home; bell shows a #3F86C8 dot when there are unread alerts): last 30 days, grouped
Today / Yesterday / This week. White cards, each with a 48px grain tile + icon, title, body, time, unread dot.
Tiles: paid `tile-paid` (black icon) · money arrived `tile-money` · low cash `tile-low` · missed `tile-missed` (white icon).
Empty: tile with bell + "No alerts yet". Empty and notifications off: + "Notifications are off" + **Turn on**
(opens Android's prompt, or system settings if blocked).

**Profile:** Notifications switches: Missed & low cash ("Recommended") · Payments done · Money arrived (all on).
Account: Wallet address (tap copies; value turns into a pale blue "Copied" pill for 1.6s) · Sign-in (Google, not tappable).
Help: Help · Terms & privacy. **Sign out**: white pill, 1px #E8C9B8, #B5532A text.

**Android small icon:** white silhouette of the logo (pending logo), accent colour #3F86C8.

### 6.12 Solana Seeker — `Login-Seeker*`, `Add-*`, `Withdraw-Seeker*`, `Withdraw-AddAddress`
Show Seeker options **only on Seeker phones**. Other phones keep today's flows. Logo: `images/solana-mark.png`
(official Solana mark, black, untouched) in a white circle. Errors use the black top toast (same as "Address copied").
- **Login:** "Continue with Seeker" is the first (black) button; Google becomes outline. Tap → "Opening your wallet" →
  "Signing you in" → Home. No wallet → toast "No Seeker wallet found". Cancelled → toast "Sign-in cancelled". 3 s each.
- **Add money:** chooser screen: From Seeker wallet ("Approve in your wallet") / From another wallet (→ address + QR).
  From Seeker: keypad, quick $10 · $25 · $50 (no Max: we can't read the wallet balance), button **Confirm** →
  "Opening your wallet" → user approves → sky result (no loading steps): "Added." / "Couldn't add." + reason
  (Network busy · Not enough SOL for the network fee · Something went wrong). Rejected → no toast (designer removed it).
- **Withdraw "Send to"** (like GPay): one row under the amount: icon + "To Main wallet · 7Hc9…k2Qp · USDC" + **Change**.
  Nothing saved: "Choose where to send · No wallet added yet" + black **Choose**; Continue disabled.
  Sheet "Send to": Seeker wallet (tap = connect via wallet adapter; ✓ only once connected) · saved addresses (name +
  short address) · "+ Add wallet address" (paste field, Name optional, Save → selected).
  Default = last used. If last used is Seeker and not connected: main button **Connect Seeker** → approve → Review.
  Rejected anywhere → toast "Not connected"; previous choice stays.

### Activity rows (everywhere)
Title = what happened, sub-line = date (and reason if any). Same as the Activity page.

### Copy rule (whole app)
Short labels, one line max, no explaining sentences. Use `~` for estimates. If a line needs a second sentence, cut it.

---

## 7. Motion

All curves are CSS cubic-béziers; in React Native use Reanimated `withTiming(…, { easing: Easing.bezier(…) })`
or springs with a similar feel.

### 7.1 Collapsing header (Home, fund groups, all fund pages)
- The sky header is **sticky with a negative top**: it scrolls up normally until only a **108 pt strip** is left,
  then stays pinned. Collapse distance `T = headerHeight − 108` (Home 330→T=222, groups 360→252, fund 230→122).
- `p = clamp(scrollY / T, 0, 1)`.
- Big header content opacity `= max(0, 1 − 1.8·p)`.
- Slim row (bottom 12 of the strip, 56 tall) fades in: `q = clamp((p − 0.65)/0.35, 0, 1)`; opacity `q`,
  translateY `(1 − q)·10`. Only tappable when `q > 0.5`.
- Once pinned, the strip gets shadow `0 8 24 rgba(20,40,70,.14)` and sits above content.
- **Home only:** the white card overlaps the sky by 60. While collapsing, translate the content block down by
  `60·p` so the card ends exactly under the pinned strip (no overlap pop).
- Slim row contents — Home: total value + **Add money** pill (no bell). Fund group: back, name, fund count, risk tag.
  Fund page: back, monogram, name, "type · risk" (or "Your SIP · risk").

### 7.2 Bottom nav — floating black pill, **Stretch** + **hide on scroll**
- Pill: height 64, padding 8, gap 4, black, radius 999, shadow `0 10 30 rgba(11,11,12,.25)`, centred, bottom 30.
- Tabs: inactive 48 wide icon only (`#B9B8B4`); active shows icon + label (14/600, ink) with padding 16.
  Label widths used: Home 42, Explore 54, Trade 40, Funds 40, Portfolio 66.
- **Highlight** (`#F4F3F0` pill behind the active tab) moves with **Stretch**: animate its left and right edges
  separately over **0.5s**, easing `cubic-bezier(.3,1.25,.4,1)`; the **leading edge starts immediately and the
  trailing edge starts 0.12s later**, so it stretches toward the new tab and then catches up.
- Label opens with `max-width` + margin over 0.42s (same easing); old label closes.
- Active icon bounce: scale .7 → 1.12 → 1 over 0.45s `cubic-bezier(.3,1.6,.5,1)`. Light haptic on tap.
- **Hide on scroll:** if scroll delta > 6 pt downward and scrollY > 80 → translateY(120) (hidden); any upward
  delta > 6 → show. 0.45s `cubic-bezier(.2,.8,.2,1)`. Always show again when switching tabs.
- In the app the pill is persistent across tabs (unlike the prototype, which reloads each screen).

### 7.3 Result "fly-through" (Start a SIP and Withdraw)
- **Wait (default 7s while the request is pending):** sky fogged (opacity .35, blur 5, scale 1.3);
  three cloud layers stream toward the viewer on loop: scale .55 → 2.9, fade in by 25% then out, 3s linear,
  staggered 0 / 1 / 2s. Title "Starting your SIP…" / "Sending your money…", spinner + step list.
- **Success:** clouds burst outward (scale 1.2 → 3.2 while fading out; first layer 0.9s ease-in, second layer 1s starting 0.1s later) revealing
  clear **blue sky** (0.35/blur → full, 1.6s `cubic-bezier(.2,.7,.2,1)`); black **tick badge** pops at 1.2s
  (scale 0 → 1.08 → 1, 0.6s) and the tick draws at 1.6s (0.45s). Text rises in at 1.5s / 1.65s.
- **Failure:** the same burst reveals a **plain overcast** sky (ends at grayscale .85, brightness .86,
  contrast .92); **X badge** pops at 1.2s then shakes at 1.75s (0.45s).
- Footer: **Back to Funds** / **Back to Home** is always present. Success adds **View my SIP** (SIP) above it;
  failure adds **Try again** — these slide in at 1.7s. On Withdraw success, Back to Home turns black and a
  **View transaction** card links to `https://orbmarkets.io/tx/{signature}/history?cluster=mainnet-beta`.
- The prototype plays once; in the app, the wait lasts until the backend answers (keep looping the stream).

### 7.4 Small motion
- Screen content fade-up on tab change: 0.35s, translateY 8 → 0.
- Toasts drop in from the top: 0.35s `cubic-bezier(.2,.8,.2,1)`.
- Bottom sheets slide up 0.35s with a 40% black scrim.

### 7.5 Sign-in feedback
**General rule:** whenever we are waiting on the network, the thing the user tapped shows a spinner, stops
accepting taps, and everything else that could start a second request is dimmed (opacity .35). Spinner labels
have **no "…"** ("Signing you in", "Sending code", "Verifying").

**Google (after the browser returns to the app)** — the Welcome screen stays; the **Continue with Google**
button becomes the progress indicator:
- Immediately: spinner + "Signing you in"; after ~1.8s if still waiting: "Getting your account ready".
  Continue with email and the terms line dim and can't be tapped.
- Slow: at ~6s add a soft note above the email button ("Taking a little longer than usual…"); at ~9s
  change the note to "This is taking longer than usual. You can wait, or use email instead." and re-enable the
  email button labelled **Use email instead**.
- Success: tick + "You're in" (0.35s swap, tick pops), then the sky zooms 1 → 1.12 over 1.6s while the
  page fades out and a `paper` veil fades in → Home. Success haptic.
- Error: button returns to "Try Google again" (tapping restarts); black note "We couldn't finish signing you
  in with Google. Please try again."; email button reads **Use email instead**. Warning haptic.

**Email · Send code** (Email screen):
- Tap → button: spinner + "Sending code"; email field locks (background `#ECEAE5`, text `#6B6A66`). One spinner only.
- Success: tick + "Code sent", then slide to the Code screen (content moves left 30 and fades, 0.5s).
- Slow: white note above the button at ~5s ("This is taking a little longer than usual…"), then
  "Your connection seems slow. We'll keep trying — the code may take a minute to arrive."
- Error: black note "We couldn't send the code. Check your connection and try again."; field border `#C2541C`;
  button label becomes "Try again".

**Code · Verify** (Code screen):
- Verification starts automatically when the 6th digit is entered (no need to tap the button). Button shows
  spinner + "Verifying"; status line "Checking your code".
- **Wave:** each box moves up 6pt and back, 1.2s ease-in-out loop, staggered 0.1s per box.
- Success: boxes fill black with white digits one by one (0.07s stagger), button "Verified" with tick,
  status "Signed in. Taking you home…" → Home. Success haptic.
- Wrong code: boxes' border and text turn `#C2541C`, the row shakes (0.45s), message "That code didn't work.
  Check the email and try again."; after ~1.4s the boxes clear and the message becomes "Enter the code again,
  or resend a new one." Warning haptic.
- Slow: "Still verifying" on the button; status "Taking a little longer than usual…" then
  "Your connection seems slow. Hang on — we'll keep checking."
- Timings (6s / 9s / 5s) are starting points; tune them in the app.

### 7.6 Tap feedback (whole app)
Same rules on iOS and Android; no ripple, no sounds, no per-button colours.

| Element | Pressed state |
|---|---|
| Black button | scale .97, background `#26262A` |
| Outlined button | scale .97, border `ink`, background `#F9F8F6` |
| List row | background `#EFEDE8` |
| Sky card | scale .98 |
| Icon button | background `#E6E4DF`, scale .94 |
| Chip / choice | scale .95, then selected (black) |
| Keypad key | background `#E6E4DF` flash |

Press-in 80ms; release springs back over ~180ms with `cubic-bezier(.3,1.4,.5,1)`.
Slow actions (> ~0.3s): swap the label for a spinner and ignore further taps until done.

Haptics: **light** — primary/outlined buttons, nav tabs, keypad keys; **selection** — picking a day/option;
**firm** (impact medium) — slide-to-confirm reaching the end; **success** — SIP started, money sent, signed in;
**warning** — wrong code, payment failed; **none** — rows, cards, links, back, scrolling.

---

### 7.7 Estimate chart animation
On any change (amount, mode, period):
1. **Bars first** — each bar animates its height against the *current* scale, `0.5s cubic-bezier(.3,1.15,.4,1)`
   (slight overshoot), staggered 22ms left→right. Bars may go up to 110% of the chart; if the new total is
   above the current top, a 2px black line fades in at the top edge.
2. **Scale catches up after 420ms** — y labels switch to the new values with a fade + 8px slide-up (0.45s);
   the bars re-settle to the new scale with the same easing; the top line fades out.
3. **Number tween** — the big total (and earnings) count to the new value over 650ms, ease-out cubic.
4. Period change also fades the x labels in (0.4s).
A new change during the animation cancels the pending steps and starts again from the current values.
Reduce motion: no label animation (bars may snap).

## 8. Placeholders and sample data (replace before launch)
- The Altio logo is a placeholder mark (the name is final).
- Core funds and Top companies have no APY in the data: "1Y x.x%" is a placeholder for the past-year return.
- PRIME loop: 43.45% APY is from a screenshot and not verified; its liquidity is "not confirmed yet".
- Fund figures shown as `x.x%`, `$x,xxx` are placeholders; Home/Funds use sample numbers ($2,486.40 total,
  $50 cash, 3 SIPs: RWA Vault $50 weekly, S&P 500 ETF $200 monthly on the 20th, ONyc Loop $25 weekly).
- Deposit address, QR, withdrawal destination and transaction signature are fake samples.
- `$[min]` minimum deposit and `$[fee]` withdrawal fee.
- Copy may still change — always take the latest wording from the screen files.
