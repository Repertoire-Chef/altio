# Altio — landing page (handoff for Claude Code)

One-screen download page for **Altio**, an Android app for automatic investing on Solana
(set a weekly amount, it buys real stocks, gold and yield products, paid in USDC).

`index.html` is the **approved design, already working**: plain HTML, CSS and JS, with no build step and no libraries.
Treat it as the source of truth. Port it to whatever stack this project uses, keeping the look and behaviour
identical. `assets/preview-desktop.png` and `assets/preview-mobile.png` show how it should look about 8 s after load.

## Must keep
- **One screen, never scrolls** (desktop and phone). Everything is pinned to the viewport.
- **Live dither background** (see "Sky animation"). It's the hero of the design: don't replace it with a video or image.
- **Copy, exactly as written:**
  - Brand: `Altio` (top left) · `ON SOLANA · 2026_` (top right; `_` blinks; "· 2026" is hidden on phones)
  - Eyebrow: `● NOW OPEN ON ANDROID` (colour #E8C29A)
  - Headline: `Wealth,` / `on autopilot.`
  - Line: `Real stocks, gold and yield. A set amount, every week. You sleep.`
  - Primary button: `Download APK`, which links to the APK file. Replace `APK_URL` in index.html.
  - Second button: `Solana dApp Store` + `SOON` tag. **Not a link yet** (`aria-disabled`); make it a link when the app is listed.
  - Ticker (bottom strip, scrolls left): fund names with returns. **The numbers are samples.** Feed real ones or remove them before launch.
- The page title and meta description are in `<head>`.

## Design tokens
| Token | Value |
|---|---|
| Night (background) | #0B0B0C |
| Indigo | #3B2F6B |
| Terracotta | #D98A6A |
| Sand | #E8C29A |
| Cream (text, primary button) | #F4F3F0 |
| Sky blue (ticker ▲) | #7FB2E0 |
| Fonts | Inter Tight 500/600 (headline, brand) · Inter 400–600 (body) · JetBrains Mono 400 (small caps labels, ticker) |
| Headline | Inter Tight 500, `clamp(56px, 11.7vw, 168px)`, letter-spacing −0.06em, line-height .84 (phone: up to 72px) |
| Buttons | 58px tall pills. Primary: cream on night. Secondary: 6% cream fill, 1px 22% cream border, 75% cream text |

## Layout
- **Desktop (>760px):** brand bar 44px from the top, 56px side margins. Headline bottom-left and the side column
  (line + 2 buttons, 300px wide) bottom-right, both 96px above the bottom. Ticker strip 44px tall at the very bottom.
- **Phone (≤760px):** same elements stacked at the bottom: eyebrow, headline, line, full-width buttons.
  Side margins 24px, safe-area aware.

## Sky animation (canvas)
- A `<canvas>` covers the viewport and is drawn at **¼ of the screen resolution**, scaled up with
  `image-rendering: pixelated`, so the pixels are visible on purpose.
- Every frame, each pixel gets a brightness value v (0–1), and v is mapped through the colour ramp
  **night → indigo → terracotta → sand → cream** using an **8×8 Bayer ordered dither**. The result is crisp 1-bit-style dots, never smooth gradients.
- **Sun:** it rises from below the horizon over ~7 s (ease-out cubic).
  - The core is cream.
  - The ring has scrolling horizontal gaps every 7 rows.
  - A soft glow spreads around it, and a faint, fading reflection sits below the horizon line (62% height on desktop, 50% on phone).
  - There's slow sine-wave shimmer across the whole sky.
- **Mouse:** the sun drifts ±6% horizontally toward the pointer.
- **Resize:** the canvas buffer re-sizes on window resize.
- **`prefers-reduced-motion`:** draw the finished sunrise once and stop. Text entrance, ticker and cursor blink are also off.

## Motion
- **Text entrance:** fade + rise 24px, 1.4 s, staggered 0.2 / 0.45 / 0.7 / 0.95 s (brand → eyebrow → headline → buttons).
- **Ticker:** a 40 s linear loop; the content is duplicated so it loops without a gap.

## Assets
- `assets/solana-mark.png`: the official Solana logo mark (black, from Solana Mobile's brand kit; shown inverted to white).
  Follow Solana's brand guidelines: don't recolour it (beyond the white inversion), stretch it, or crop it.

## Live
Served by GitHub Pages from `docs/` on `main`. Changes from the handoff: the APK button links to the v0.1.0 release
file, a small row under the buttons links to the source and the demo video and says the app is on mainnet, the line
reads "Invest in stocks, gold and yield while you sleep." (from a user review), and the ticker shows real fund names with no returns. Update the APK link and version on each release.

## Before launch (from the handoff)
- Set `APK_URL`, and add a checksum or version line for the APK if you like.
- Real ticker data, or remove the ticker.
- Favicon and social preview image (1200×630): suggest a still frame of the sunrise with "Altio".
- Turn on the dApp Store button when the listing is live.
