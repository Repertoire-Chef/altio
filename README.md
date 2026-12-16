# Altio

Autopilot investing in tokenized real-world assets on Solana, built for Seeker.

**[Website](https://repertoire-chef.github.io/altio/)** · **[Demo video](https://youtu.be/LOGArwpkIPo)** · **[Download APK](https://github.com/Repertoire-Chef/altio/releases/latest)** · **[Developer setup](#local-development-setup)**

<p align="center"><img src="docs/assets/readme-screens.png" alt="Altio screens: Seeker sign-in, Home, Auto invest, recurring plans, withdraw to Seeker wallet" width="100%"></p>

## Using the APK

The APK runs on Solana mainnet with real money, so you need actual funds to try investing. I've set up a test account with a few dollars for you to try it:

- Email: `test-1332@privy.io`
- Code: `663451`

You can invest, sell and explore everything with it. Withdrawals are turned off for this account.

## My notes on the vision

### Why I want to build this app

Every month, I invest part of my salary in mutual funds and metal ETFs through SIPs (a common way to do it in India). With tokenized RWAs, I believe everyone can make regular investments in global assets. There's no good mutual fund option on-chain yet, but there are liquidity and lending yield strategies on these RWAs. They aren't a replacement for mutual funds, but they're a good start for long-term investing. This is my motivation for building Altio.

### Vision for Altio

One stop for automated, long-term investments. Altio should have diverse options without compromising the UX. I really don't want users to see a message that their gas (SOL) is not enough, or to be asked "Gold has different on-chain issuers, which one do you want to buy from?". Fees should be in dollars, and the on-chain complexity should be abstracted away.

Altio should have fine-tuned onboarding along with fund management. We shouldn't give users a generic list of 20+ chains and 100+ assets to deposit and withdraw. Instead we ask: where do you want to deposit your dollars from, a bank account or on-chain? The same goes for withdrawals. If we have users, they will mostly be salaried people across the globe, so we should also offer tax reporting.

All that said, my biggest inspiration is Groww, which gives Indian users a seamless SIP experience. This is how I want Altio to feel for global funds.

## Current status of Altio

- Sign in with Google, email, or the Seeker wallet (on Seeker phones)
- Explore funds and create investment plans in ETFs, stocks, gold and RWA yield strategies
- Manage your investment plans and invested assets
- Deposit dollars directly from the Seeker wallet, or from any Solana wallet via QR code
- Withdraw directly to the Seeker wallet or any Solana address

## Framework Stack

| Part | Tech |
|---|---|
| App (`/`) | Expo + React Native|
| Wallets | Privy (embedded wallets, sign-in), Seeker Connect |
| Server (`server/`) | Hono, Postgres |
| Data | CoinGecko RWA API, Helius RPC, Kamino, Titan swaps |

```
src/       mobile app screens (src/app) and features
server/    API, SIP scheduler, database
shared/    types shared by app and server
design/    design spec and screens
docs/      landing page (GitHub Pages)
```

## Local Development setup

Android only (the app needs a development build; iOS build is not tested).

### Prerequisites

- [Node 22+](https://nodejs.org/en/download)
- [Android Studio](https://developer.android.com/studio) (Android SDK + an emulator) and JDK 17: follow Expo's [Android setup](https://docs.expo.dev/get-started/set-up-your-environment/) (choose *Android device or emulator*, *Development build*)
- [Podman](https://podman.io/docs/installation) or [Docker](https://docs.docker.com/get-started/get-docker/), for Postgres (the `db:up` / `db:start` scripts call `podman`; with Docker, run the same command from `server/package.json` with `docker`)
- Accounts and keys:
  - [Privy](https://docs.privy.io) app (create one in the [dashboard](https://dashboard.privy.io))
  - [Helius](https://www.helius.dev/docs) API key
  - [CoinGecko Pro API](https://docs.coingecko.com) key: without it, stock, ETF and gold funds show no prices
  - optional: [Titan](https://titan.exchange) API key, for buys and sells (mainnet only)
- `google-services.json` in the repo root, for push notifications: ask the team, or [add an Android app in Firebase](https://firebase.google.com/docs/android/setup) for `com.altio.app` ([Expo's FCM guide](https://docs.expo.dev/push-notifications/fcm-credentials/))

### 1. Install mobile app and server

```bash
git clone https://github.com/Repertoire-Chef/altio.git
```

```bash
cd altio && npm install && (cd server && npm install)
```

### 2. Configure server environment

```bash
cp server/.env.example server/.env
```

Fill in `server/.env` (the server tells you which settings are missing). Keep `SOLANA_CLUSTER=devnet` at the start, so you don't accidentally execute mainnet transactions. On devnet you can sign in, deposit, withdraw and create plans; buying and selling funds (including plan payments) only works on mainnet.

```bash
cd server
npm run db:up        # first time only: Postgres in a container (db:start afterwards)
npm run db:migrate
npm run dev          # API on http://localhost:8787, with the SIP scheduler
```

The server automatically starts the scheduler responsible for executing automated investment plans. If you are just going to test the UI, you can execute `npm run dev:api` instead to run the server without the scheduler.

### 3. Starting the mobile app

```bash
cp .env.example .env.local
```

First fill in the two Privy public IDs from the Privy dashboard.

Then, with an emulator installed or a phone plugged in:

```bash
npx expo run:android            # builds and installs the app: first time, and after native package changes
adb reverse tcp:8081 tcp:8081 && adb reverse tcp:8787 tcp:8787
npx expo start --dev-client     # Metro: every time
```

### 4. Try the Seeker flow (optional)

"Continue with Seeker" needs a Mobile Wallet Adapter wallet on the device. On an emulator, use Solana Mobile's [mock wallet](https://github.com/solana-mobile/mock-mwa-wallet) and set a screen lock PIN (`adb shell locksettings set-pin 1234`).

Get devnet USDC at [faucet.circle.com](https://faucet.circle.com) to see Home with money.

## Checks

```bash
npm run typecheck && npm run lint
```

```bash
cd server && npm run typecheck && npm run smoke   # smoke needs the server running and Privy test accounts enabled
```

## Really thanks for reading till the end :)

We are at a very early stage of concept building and I'm actively collecting feedback on the user flow and experience from my connections and updating the workflow. If you’re a developer looking to contribute, I'm really sorry that I haven't written docs for humans yet. But we have [AGENTS.md](AGENTS.md) and [CLAUDE.md](CLAUDE.md), which contain the history from design to development and your agent should be able to work on this repo without much effort.

Please stay healthy while navigating the world with global warming and air pollution. And treat others kindly. And thanks for reading :) 
