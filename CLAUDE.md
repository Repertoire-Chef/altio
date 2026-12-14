# [Brand] app — instructions for Claude Code

## What we're building
A mobile app (iOS + Android) for investing in real-world assets (tokenized ETFs, RWA vaults, RWA loops)
through recurring SIPs. Users only ever see dollars. MVP = sign-in, Home, Funds, fund pages, Start a SIP,
Add money, Withdraw, Activity. Explore / Trade / Portfolio tabs exist but are not built yet.

## Source of truth
- `design/DESIGN.md` — the written spec: tokens, product rules, flows, motion. **Read it first.**
- `design/screens/*.dc.html` — one file per screen (390×844). Match layout, copy, colours and spacing exactly.
  How to read them is explained in DESIGN.md §1. They are references; do not ship them.
- `design/screenshots/` — exported PNGs of the screens, if present. Use them for visual comparison.
- `design/images/` — sky and cloud images. Copy them into the app's assets.
- If the spec and a screen disagree on looks, the screen wins; on behaviour, DESIGN.md wins.
  If something is unclear, ask instead of guessing.

## Stack
- Expo (latest SDK) + React Native + TypeScript (strict), Expo Router (file-based routes).
- Reanimated for all motion (collapsing header, nav Stretch, hide on scroll, results); Gesture Handler
  for the slide-to-confirm; React Native Skia only where needed (grain, cloud layers).
- expo-haptics, expo-clipboard, expo-font (Inter, Inter Tight, JetBrains Mono), react-native-svg, a QR library.
- State: keep it simple (React Query for server data later; local state otherwise).

## Rules
- Put all colours, type styles, radii and spacing in one theme file (`src/theme.ts`) from DESIGN.md §2.
  No hard-coded hex values in screens.
- Build reusable components first: Button (primary / secondary), Card, SkyHeader (collapsing),
  NavPill, Keypad, SlideToConfirm, ResultFlyThrough, Row, RiskTag, Monogram.
- Use **sample data** from a `src/mock/` folder until the backend exists. Money is always formatted as
  dollars with 2 decimals.
- Respect the OS "Reduce motion" setting.
- Work one phase at a time (below). After each phase: run the app, screenshot each screen in the simulator,
  compare against `design/screenshots/` (or the screen file), fix differences, then stop and summarise.
- Don't add features, screens or copy that aren't in the design. Keep `[Brand]` placeholders as they are.

## Build order
1. Project setup, theme, fonts, images, NavPill (Stretch + hide on scroll), tab routes
2. Sign-in: Welcome → Email → Code (mock auth)
3. Home + Home-New, Activity, Add money (collapsing header)
4. Funds (Explore | Your SIPs), fund groups, fund pages before/after investing
5. Start a SIP: amount + schedule sheet → review → slide → result
6. Withdraw: amount → review → slide → result
7. Later, separately: real backend (auth + embedded wallets, SIP scheduler, deposits/withdrawals)

## Running locally (Linux, Android emulator)
- Start the emulator with `scripts/emulator.sh` (AVD `Altio_API_36`, standard 4 KB page image: on the 16 KB page-size
  image Android System WebView, which Privy uses, crashed the app every ~60 s; renders on the NVIDIA GPU; 4 GB RAM —
  at 2 GB Android's low-memory killer closed Expo Go).
- The app uses Privy, so it runs in a **development build**, not Expo Go. Build and install it with
  `npx expo run:android` (native folders are generated and git-ignored). After that, start Metro with
  `npx expo start --dev-client` and `adb reverse tcp:8081 tcp:8081`. Rebuild only when native packages change.
- iOS can't be tested from this machine; use a Mac or EAS.
- Before calling a phase done: `npx tsc --noEmit` and `npx expo lint`.
- Shared values: use `.get()` / `.set()` (React Compiler is on; `.value` writes fail lint).
- Android quirks: nested `<Text>` loses its underline after a re-render (use `TextLink`), and `TextInput`
  ignores horizontal padding (pad a wrapping `View` instead).
- Sign-in is Privy (Google, or email + code). Public IDs live in `.env.local`; server secrets in
  git-ignored `server/.env`. Privy keeps the session on the device; to see sign-in again on the emulator:
  `adb shell pm clear com.altio.app`.
- Backend (`server/`, its own package: Hono + Drizzle + Postgres, `@privy-io/node`): `cd server`, then
  `npm run db:start` (first time: `npm run db:up`, Postgres in podman), `npm run db:migrate`, `npm run dev`
  (port 8787). On a device/emulator also `adb reverse tcp:8787 tcp:8787`.
  Production runs on Railway (root `server/`, exactly 1 replica: the scheduler is in-process) with Postgres on Supabase
  (Session pooler, port 5432, `?sslmode=require`). Railway runs `npm start` (no `.env`; settings come from Railway
  Variables); `npm run start:local` / `npm run dev` read `server/.env`. Migrations: `npm run db:migrate:prod` with the
  production `DATABASE_URL` set. `npm run smoke` checks the API with a
  Privy test account. Types shared by app and server live in `shared/api.ts` (types only).
- Server signer: the app adds our key quorum to each user's wallet after sign-in (`src/api/signer.ts`), limited by
  the policy in `server/src/signer.ts`. Withdrawals and buys both go through `signTransaction`: the user's wallet signs, our fee-payer wallet
  (`FEE_PAYER_SECRET`) co-signs and pays the fee and any new recipient token account. No Privy gas sponsorship is used.
  `npm run withdraw:dry-run` (server) simulates the latest withdrawal's transfer, no money. After changing that policy, run `npm run policy:create` and put the new id in
  `server/.env` as `PRIVY_SIGNER_POLICY_ID`.
- After changing the DB schema: `npm run db:generate` then `npm run db:migrate` (in `server/`).
- Cash is real: `GET /balance` (server reads USDC from the chain; CoinGecko wallet balances lagged ~1 min). Home-New
  shows while there is no money, holding or SIP; fund devnet USDC at faucet.circle.com to see Home. Total value adds
  fund holdings (`GET /holdings`: confirmed buys × price, one total per fund; `GET /holdings/:id/history` gives a fund
  page its activity rows and value chart from CoinGecko's RWA price history). Activity is real (`GET /activity`;
  deposits are read from the chain into the `deposits` table). The greeting name comes from `GET /me` (`name`): Google's
  first name, else a generated one like "Silver Heron" (`server/src/names.ts`, picked from the user id, kept in `users`).
- Strategies are real: `GET /strategies`. The catalogue (names, risk, CoinGecko ids, Kamino addresses) is in
  `server/src/strategies/catalog.ts` and is synced into the DB on server start; live figures (mainnet, CoinGecko +
  Kamino) refresh every 5 minutes. The app's group copy and helpers are in `src/features/funds/strategies.ts`.
- SIPs are real plans on the server (`/plans`, `server/src/plans.ts`, app side `src/api/plans.ts`): payments run at
  10:00 New York time (weekends too), short cash retries every 2 hours until midnight New York then is missed, a plan
  starting on its payment day pays at once. Manage (`src/app/sip/manage.tsx`) pauses, resumes, stops and changes a plan
  (`PATCH /plans/:id`: from the next payment; each payment keeps the amount it came due with). The scheduler runs inside `npm run dev`,
  so payments only happen while the server runs. Tests: `scripts/test-plan-dates.ts`, `scripts/test-scheduler.ts`
  (no money), `scripts/plans-check.ts` (API, no money).
- Seeker sign-in (DESIGN.md §6.12, Android only): "Continue with Seeker" on Welcome (`src/auth/seeker.ts`,
  `signInWithSeeker` in `AuthProvider`) connects the wallet with `@solana-mobile/seeker-connect-react-native`, signs
  Privy's SIWS message and calls `loginWithSiws`; the user gets a Privy account of their own (not linked to Google or
  email) plus the usual embedded wallet. Shown when a Solana Mobile certified wallet is installed (in `__DEV__` any
  Mobile Wallet Adapter wallet counts). To test on the emulator: build `solana-mobile/mock-mwa-wallet` with a throwaway
  `privateKey=` (base64 32-byte seed) in its `local.properties`, set a screen-lock PIN on the emulator
  (`adb shell locksettings set-pin 1234`), and re-enter the PIN now and then (its keystore key needs a recent unlock).
- Add money from Seeker (DESIGN.md §6.12): chooser `src/app/add.tsx` (Seeker phones only, via `useAddMoneyHref`),
  amount `src/app/add-seeker.tsx`, result `src/app/add-seeker-result.tsx`. The server builds the USDC transfer from the
  Seeker wallet to the user's embedded wallet and simulates it first (`POST /deposits/prepare`, `server/src/seekerDeposits.ts`;
  the Seeker wallet pays the fee, so a wallet without SOL is refused as "low-sol" before the wallet opens); the app has the
  Seeker sign and send it (`signAndSendTransactions`), then `POST /deposits/confirm` waits for it. Money arrival is read
  from the chain as for any deposit. `npm run seeker-deposit:check` (server, no money). To test an app flow against a local
  server without the SIP scheduler (which pays real plans): `npm run dev:api`, then Metro with
  `EXPO_PUBLIC_API_URL=http://127.0.0.1:8787` and `adb reverse tcp:8787 tcp:8787`.
- Notifications (DESIGN.md §6.11; Android, via Expo push → Firebase): app side `src/notifications/push.ts` (our
  permission sheet on the "all set" screen after the first plan, one re-ask banner on Manage after a missed payment, saves
  the token with `POST /push-tokens`, channels `default` + silent `quiet` for "Paid", opens a tapped notification's `url`);
  Alerts screen `src/app/alerts.tsx` (bell dot = unread), Profile `src/app/profile.tsx` (switches, copy wallet, Sign out).
  Server side `server/src/notifications.ts`: each scheduler tick sends paid / missed (per reason), low cash for tomorrow
  (from 18:00 New York), money arrived (syncs deposits for every wallet), failed one-time buy/sell (app shows those only
  when closed). Every event is a row in `notifications` (unique key, so sent once) and that table is the Alerts list
  (`GET /alerts`, `POST /alerts/read`); Profile switches (`/alerts/settings`, columns on `users`) mute the push only.
  All wording is in `COPY` there. `google-services.json` (Firebase project `altio-75f1e`) is git-ignored; the FCM key is
  stored with Expo (`eas credentials`). Test: `npm run push:test -- <email>`.
- Invest once is real, **mainnet only** (`POST /investments`, `server/src/investments.ts`): swaps through Titan
  (`TITAN_API_KEY`); the user's wallet signs via our signer, our fee-payer wallet (`FEE_PAYER_SECRET`, made by
  `npm run feepayer:create`, needs a little SOL) co-signs and pays fees and rent. Stocks, ETFs and Gold buy the best of
  several issuers (CoinGecko RWA ids; allowed issuers in `ENABLED_ISSUERS` in `catalog.ts`); tokens and their
  eligibility checks live in the `rwa_tokens` table (`server/src/strategies/tokens.ts`, `npm run tokens:sync`). Users only
  see totals, never which issuer. `npm run buy:dry-run -- apple,gold 50` tests a buy without money. After changing the
  signer policy or `SOLANA_CLUSTER`: `npm run policy:update`.
- Sell is real, **mainnet only** (`POST /sales`, `POST /sales/quote`, `server/src/sales.ts`, app `src/app/sell/`): Titan
  swaps each issuer token the user holds in a fund back to USDC, in proportion ("All" sells everything we bought);
  "You put in" drops by the sold share of cost. Holdings, fund history and Activity subtract confirmed sales, and the
  deposit sync skips our sale transactions. `npm run sell:dry-run -- <email> sp500 5` tests a sale without money.
