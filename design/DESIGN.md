# [Brand] — design spec for the MVP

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
| `risk-low` | `#2F6FB5` | Lower-risk dot |
| `risk-mid` | `#8A8985` | Medium-risk dot |
| `risk-high` | `#C2541C` | Higher-risk dot, "Short $25", loop room warning |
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
- Risk is always a dot + words ("Lower risk", "Medium risk", "Higher risk").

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
- Funds are **real-world assets only**: tokenized ETFs, RWA vaults, RWA loops (an RWA token as strategy asset, dollars as backing).
- SIPs are only for these RWA funds. **SIPs are paid from the in-app cash balance only** — no payment-method step.
- Sections: Home, Explore, Trade, Funds, Portfolio. **MVP builds Home and Funds**; Explore/Trade/Portfolio are tabs that exist but are not built yet.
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
| `Funds` / `Funds-SIPs` | Funds with **Explore \| Your SIPs** switch (one screen, two states) |
| `Collection-ETFs`, `-Income`, `-Loops` | Fund group pages ("after tap") with list of funds |
| `Fund-Etf`, `Fund-Vault`, `Fund-Loop` | Fund page **before investing**: Estimate earnings card, details, Start a SIP |
| `Fund-*-SIP` | Same fund page **after investing** ("your SIP"): simple *Your value* line chart, Withdraw + Invest extra. Loops keep the "Room before auto-close" card |
| `SIP-Amount` (+`-WeeklySheet`, `-Monthly`) | Start a SIP step 1: amount keypad + schedule pill → schedule sheet (Weekly Mon–Fri / Monthly calendar 1–28) |
| `SIP-Review` (+`-Monthly`) | Step 2: review + **Slide to start SIP** |
| `SIP-Result-Success` / `-Failure` (+`-Monthly`) | Fly-through result (see §7.3) |
| `Add-Money` (+`-Copied`) | Fixed screen: QR + address, Copy address, Share address, "Send only USDC on Solana" |
| `Withdraw-Amount` (+`-Pasted`) | Withdraw step 1: keypad, Use max, Send to (Paste / Change) |
| `Withdraw-Review` | Step 2: review + **Slide to withdraw** |
| `Withdraw-Result-Success` / `-Failure` | Fly-through result; success has **View transaction** (Orb explorer) |
| `Nav-Motion` | Reference for the confirmed nav animation (tap the tabs, scroll) |

---

## 5. Flow map

```
Welcome ─┬─ Google ───────────────────────────────┐
         └─ Email → Code ─────────────────────────┤
                                                   ▼
                     Home (or Home-New if no money yet)
   ┌──────────────┬───────────────┬───────────────┼──────────────────┐
 Add money     Withdraw        Your SIPs        Activity         nav: Funds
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

---

## 8. Placeholders and sample data (replace before launch)
- **[Brand]** name and logo everywhere.
- Fund figures shown as `x.x%`, `$x,xxx` are placeholders; Home/Funds use sample numbers ($2,486.40 total,
  $50 cash, 3 SIPs: RWA Vault $50 weekly, S&P 500 ETF $200 monthly on the 20th, ONyc Loop $25 weekly).
- Deposit address, QR, withdrawal destination and transaction signature are fake samples.
- `$[min]` minimum deposit and `$[fee]` withdrawal fee.
- Copy may still change — always take the latest wording from the screen files.
