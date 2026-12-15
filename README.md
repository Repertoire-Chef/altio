# Altio

Autopilot investing in tokenized real-world assets on Solana, built for Seeker.

**[Website](https://repertoire-chef.github.io/altio/)** · **[Demo video](https://youtu.be/LOGArwpkIPo)** · **[Download APK](https://github.com/Repertoire-Chef/altio/releases/latest)**

- **Sign in with Seeker:** one tap with Seeker Connect, or Google / email.
- **Recurring plans:** weekly or monthly buys of tokenized stocks, ETFs, gold and yield vaults, paid in USDC.
- **One asset, best issuer:** you pick "Apple", Altio picks the token (xStocks, Backpack, …) on every buy.
- **Seeker deposits and withdrawals:** add USDC from your Seeker wallet, cash out back to it.

> Runs on **Solana mainnet with real money**. Use small amounts.

## Stack

| Part | Tech |
|---|---|
| App (`/`) | Expo + React Native, TypeScript, Expo Router, Reanimated |
| Wallets | Privy (embedded wallets, sign-in), Seeker Connect / Mobile Wallet Adapter |
| Server (`server/`) | Hono, Drizzle, Postgres |
| Data | CoinGecko RWA API, Helius RPC, Kamino, Titan swaps |

```
src/       app screens (src/app) and features
server/    API, SIP scheduler, database
shared/    types shared by app and server
design/    design spec and screens
docs/      landing page (GitHub Pages)
```

## Local setup

Android only (the app needs a development build; iOS needs a Mac).

### Prerequisites

- Node 22+
- Android Studio (Android SDK + an emulator), JDK 17
- Podman or Docker, for Postgres
- Accounts and keys: a [Privy](https://privy.io) app, [Helius](https://helius.dev) API key; optional: CoinGecko Pro, Titan
- `google-services.json` (Firebase, for push notifications) in the repo root: ask the team, or create a Firebase Android app for `com.altio.app`

### 1. Install

```bash
git clone https://github.com/Repertoire-Chef/altio.git
```

```bash
cd altio && npm install && (cd server && npm install)
```

### 2. Server

```bash
cp server/.env.example server/.env
```

Fill in `server/.env` (the server tells you which settings are missing). Keep `SOLANA_CLUSTER=devnet` to start.

```bash
cd server
npm run db:up        # first time only: Postgres in a container (db:start afterwards)
npm run db:migrate
npm run dev          # API on http://localhost:8787, with the SIP scheduler
```

Use `npm run dev:api` instead to run the API without the scheduler (it pays real plans).

### 3. App

```bash
cp .env.example .env.local
```

Fill in the two Privy IDs. Then, with an emulator running or a phone plugged in:

```bash
npx expo run:android                              # builds and installs the dev build (first time, or after native changes)
adb reverse tcp:8081 tcp:8081 && adb reverse tcp:8787 tcp:8787
npx expo start --dev-client                       # Metro
```

### 4. Try the Seeker flow (optional)

"Continue with Seeker" needs a Mobile Wallet Adapter wallet on the device. On an emulator, use Solana Mobile's [mock wallet](https://github.com/solana-mobile/mock-mwa-wallet) and set a screen lock PIN (`adb shell locksettings set-pin 1234`).

Get devnet USDC at [faucet.circle.com](https://faucet.circle.com) to see Home with money.

## Checks

```bash
npm run typecheck && npm run lint
```

```bash
cd server && npm run typecheck && npm run smoke   # smoke: server running, Privy test accounts enabled
```
