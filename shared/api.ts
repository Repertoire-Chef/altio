/**
 * Types shared by the app and the server (server/). Types only, no runtime code, so both sides can
 * import this file without pulling in the other's dependencies.
 */

/** GET /me */
export type MeResponse = {
  userId: string;
  email: string | null;
  /** What Home greets the user by: their first name from Google, or a generated name like "Silver Heron". */
  name: string;
  /** The user's embedded Solana wallet; null until Privy has created it. */
  wallet: { id: string | null; address: string } | null;
  /**
   * The server signer the app should add to the wallet (Privy `addSigners`), and whether it is on it.
   * Null when the server has no signer policy set up yet or the user has no wallet.
   */
  signer: { signerId: string; policyId: string; attached: boolean } | null;
};

/**
 * GET /balance. Dollar amounts are decimal strings ("18.75") so nothing is lost to floating point;
 * the app formats them. The app never sees tokens, only dollars.
 */
export type BalanceResponse = {
  /** Cash plus every holding. */
  totalUsd: string;
  /** USDC in the wallet, at $1 each. SIPs are paid from it and withdrawals come out of it. */
  cash: { usd: string };
  /** Fund positions (tokenized ETFs, vaults, loops). Empty until SIPs exist. */
  holdings: { assetId: string; name: string; usd: string }[];
  /** Where the numbers came from: read from the chain, or CoinGecko's wallet balances (mainnet). */
  source: 'chain' | 'coingecko';
  /** ISO time the numbers are from. */
  asOf: string;
};

/** Risk marker levels (DESIGN.md §2): Lower, Medium, Medium to high, High. */
export type RiskLevel = 'low' | 'mid' | 'midhigh' | 'high';

/** The 5 Auto invest groups (DESIGN.md §3). */
export type StrategyGroup = 'core' | 'stocks' | 'income' | 'lending' | 'leveraged';

/** token: an xStocks token bought with dollars. vault: a Kamino vault. pool: one Kamino lending pool. loop: leveraged. */
export type StrategyKind = 'token' | 'vault' | 'pool' | 'loop';

/**
 * Live figures for a strategy, refreshed by the server every few minutes (mainnet data, from CoinGecko and
 * Kamino). Percentages are in percent (7.45 = 7.45%). Fields that don't apply to a kind are null.
 */
export type StrategyMetrics = {
  /** token: price of one token, its 1-year change, DEX pool size and dollars traded in 24 hours. */
  priceUsd: number | null;
  change1yPct: number | null;
  poolUsd: number | null;
  volume24hUsd: number | null;
  /** vault, pool, loop: yield now. vault: 30-day average and size. pool: share lent out and dollars free to withdraw. */
  apyPct: number | null;
  apy30dPct: number | null;
  tvlUsd: number | null;
  lentPct: number | null;
  freeUsd: number | null;
  /** ISO time of the last successful refresh. */
  asOf: string;
};

/** One thing a user can invest in (a "strategy" in the design's strategy sheet). */
export type Strategy = {
  /** Stable slug, e.g. "sp500", "rockawayx-vault". */
  id: string;
  group: StrategyGroup;
  kind: StrategyKind;
  name: string;
  /** List line under the name, e.g. "SPYx · 500 large US companies". */
  source: string;
  /** Line under the name on the strategy page. */
  byline: string;
  backedBy: string;
  risk: RiskLevel;
  /** Monogram text: "ETF", "NV", "K"… */
  mono: string;
  /** Replaces the usual data line detail, e.g. "thin, can be hard to exit". */
  note: string | null;
  /** False when the figures are not checked live (the PRIME loop, DESIGN.md §8). */
  verified: boolean;
  /** Null until the first refresh. */
  metrics: StrategyMetrics | null;
};

/** GET /strategies */
export type StrategiesResponse = { strategies: Strategy[] };

/**
 * Where a withdrawal goes. 'address' is any Solana wallet address the user pastes. 'wallet' (a wallet the
 * user connected, e.g. through Mobile Wallet Adapter) comes later.
 */
export type WithdrawalDestination = { kind: 'address'; address: string } | { kind: 'wallet'; walletId: string };

/** POST /withdrawals */
export type CreateWithdrawalRequest = {
  /** Dollars as a decimal string, e.g. "25" or "12.50". At least $1. */
  amount: string;
  to: WithdrawalDestination;
  /** Which wallet pays: the user's embedded wallet. 'external' (a connected wallet signing itself) comes later. */
  source: 'embedded' | 'external';
  /** Made by the app once per confirm; sending the same key again returns the same withdrawal. */
  idempotencyKey: string;
};

/**
 * Add money from a Seeker wallet. POST /deposits/prepare builds a USDC transfer from the user's Seeker wallet to their
 * Altio wallet (the Seeker wallet pays the network fee) and checks it would go through; the app has the wallet sign
 * and send it, then POST /deposits/confirm waits for it to land.
 */
export type PrepareDepositRequest = { from: string; amount: string };
export type PrepareDepositResponse = { transaction: string; cluster: 'devnet' | 'mainnet-beta' };
/** `reason` is set on a 409 from /prepare: the transfer would fail. */
export type DepositFailReason = 'low-usdc' | 'low-sol' | 'unknown';
export type ConfirmDepositRequest = { signature: string };
export type ConfirmDepositResponse = { status: 'confirmed' | 'failed' | 'pending'; cluster: 'devnet' | 'mainnet-beta' };

/** POST /withdrawals and GET /withdrawals/:id */
export type WithdrawalResponse = {
  id: string;
  /** 'sent' = broadcast, usually confirmed within seconds; 'confirmed' = on chain. */
  status: 'pending' | 'sent' | 'confirmed' | 'failed';
  amountUsd: string;
  toAddress: string;
  txHash: string | null;
  cluster: 'devnet' | 'mainnet-beta';
  createdAt: string;
};

/**
 * POST /investments: a one-off buy ("Invest once"). Stocks, ETFs and Gold for now; vaults and pools later.
 * Which issuer's token was bought is never part of the response: the user sees one total per strategy.
 */
export type CreateInvestmentRequest = {
  strategyId: string;
  /** Dollars as a decimal string, e.g. "50". */
  amount: string;
  /** Made by the app once per confirm; sending the same key again returns the same investment. */
  idempotencyKey: string;
};

/** POST /investments and GET /investments/:id */
export type InvestmentResponse = {
  id: string;
  strategyId: string;
  /** 'sent' = broadcast, usually confirmed within seconds; 'confirmed' = on chain. */
  status: 'pending' | 'sent' | 'confirmed' | 'failed';
  amountUsd: string;
  txHash: string | null;
  cluster: 'devnet' | 'mainnet-beta';
  createdAt: string;
};

/** A plan's schedule. Weekly: day = weekday, 1 = Monday … 5 = Friday. Monthly: day of the month, 1–28. */
export type PlanSchedule = { every: 'week' | 'month'; day: number };

/** POST /plans: start a SIP. If its first payment day is today, it is paid before this returns. */
export type CreatePlanRequest = {
  strategyId: string;
  /** Dollars per payment as a decimal string, e.g. "50". */
  amount: string;
  schedule: PlanSchedule;
  /** Made by the app once per confirm; sending the same key again returns the same plan. */
  idempotencyKey: string;
};

/**
 * POST /plans, GET /plans (a list), POST /plans/:id/pause|resume|stop. Payments run at 10:00 New York time.
 * Dates are New York dates, "YYYY-MM-DD". One total per plan: never which issuer's token was bought.
 */
export type PlanResponse = {
  id: string;
  strategyId: string;
  amountUsd: string;
  schedule: PlanSchedule;
  status: 'active' | 'paused';
  /** The first payment day. */
  startedOn: string;
  /** The next payment still to come (or being retried); null while paused. */
  nextPaymentOn: string | null;
  /** Dollars put in by paid payments, and what they are worth now. */
  putInUsd: string;
  valueUsd: string;
  paidOn: string[];
  /** Payment days that were missed (not enough cash until midnight New York, or paused). */
  missedOn: string[];
  /** The day the plan was last paused (New York date), while it's paused. */
  pausedOn: string | null;
  /**
   * Payment days that have happened, oldest first (Manage's dots and recent activity): paid, missed with the reason,
   * or skipped because the plan was paused. `amountUsd` is what was (or would have been) invested that day.
   */
  payments: { on: string; status: 'paid' | 'missed' | 'paused'; reason?: 'cash' | 'failed' | 'wallet' | 'offline'; amountUsd: string }[];
};

/** PATCH /plans/:id: Manage → Change. Applies from the next payment. */
export type UpdatePlanRequest = { amount: string; schedule: PlanSchedule };

/**
 * GET /holdings: one entry per fund the user holds, SIP payments and Invest once together. Only confirmed buys.
 * One total per fund: never which issuer's token was bought.
 */
export type HoldingResponse = {
  strategyId: string;
  putInUsd: string;
  valueUsd: string;
  /** Newest first. `on` is a New York date, "YYYY-MM-DD". */
  buys: { id: string; on: string; amountUsd: string; kind: 'sip' | 'once' }[];
};

/**
 * GET /activity: one entry per thing that happened, newest first (at most 100). `at` is an ISO time.
 * - added: USDC arrived in the wallet (read from the chain). withdrawn: sent out (`toAddress`).
 * - sip-paid / invested: a buy (SIP payment / Invest once) into `strategyId`.
 * - sip-started: a SIP was started (`schedule`, `amountUsd` per payment).
 * Amounts are positive; the app shows money out with a minus.
 */
export type ActivityEntry = {
  id: string;
  kind: 'added' | 'withdrawn' | 'sip-paid' | 'invested' | 'sold' | 'sip-started';
  at: string;
  amountUsd: string;
  strategyId?: string;
  schedule?: PlanSchedule;
  toAddress?: string;
};

/**
 * One row of a fund page's activity list (DESIGN.md §6.7). `on` is a New York date.
 * - plan / once: a buy (SIP payment with its plan's `every`, or Invest once), `amountUsd`.
 * - missed: a SIP payment that didn't happen, `amountUsd` and `reason`: not enough cash, the buy kept failing,
 *   the wallet couldn't sign, or our server wasn't running that day.
 * - paused / resumed / stopped: the plan changed.
 */
export type FundHistoryRow = {
  id: string;
  kind: 'plan' | 'once' | 'sold' | 'missed' | 'paused' | 'resumed' | 'stopped';
  on: string;
  amountUsd?: string;
  every?: 'week' | 'month';
  reason?: 'cash' | 'failed' | 'wallet' | 'offline';
};

/**
 * GET /holdings/:strategyId/history: the fund page's activity list, newest first, and the value of what the user
 * held from their first buy to now (`at` ISO time; hourly up to 90 days, daily after). Empty series: nothing held.
 */
export type FundHistoryResponse = {
  rows: FundHistoryRow[];
  series: { at: string; valueUsd: string }[];
};

/** POST /sales/quote and POST /sales: sell `amount` dollars of a fund, or everything (`all`). */
export type SaleQuoteRequest = { strategyId: string; amount?: string; all?: boolean };
export type CreateSaleRequest = SaleQuoteRequest & {
  /** Made by the app once per slide; sending the same key again returns the same sale. */
  idempotencyKey: string;
};

/** POST /sales/quote: an estimate for the review screen ("~" values). */
export type SaleQuoteResponse = {
  /** Dollars being sold (the whole value for `all`). */
  amountUsd: string;
  /** USDC the user would get now. */
  getUsd: string;
  /** Shares (or ounces) being sold, as a decimal string. */
  shares: string;
  priceUsd: string | null;
  /** Value left in the fund after the sale. */
  leftUsd: string;
  all: boolean;
};

/**
 * POST /sales, GET /sales/:id. `receivedUsd`: cash that arrived (once confirmed). `reason` when failed:
 * price moved past slippage, not enough buyers, network busy, or anything else.
 */
export type SaleResponse = {
  id: string;
  strategyId: string;
  status: 'pending' | 'sent' | 'confirmed' | 'failed';
  amountUsd: string;
  receivedUsd: string | null;
  txHash: string | null;
  reason: 'price' | 'liquidity' | 'network' | 'other' | null;
  cluster: 'devnet' | 'mainnet-beta';
  createdAt: string;
};

export type ApiError = { error: string };

/** GET /alerts: the in-app Alerts list (last 30 days, newest first). DESIGN.md §6.11. */
export type AlertKind = 'paid' | 'missed' | 'lowcash' | 'money' | 'buyfail' | 'sellfail';
export type Alert = { id: string; kind: AlertKind; title: string; body: string; url: string | null; at: string; read: boolean };
export type AlertsResponse = { alerts: Alert[]; unread: number };

/** GET/PATCH /alerts/settings: Profile → Notifications switches (push only; Alerts lists everything). */
export type NotificationSettings = { missed: boolean; paid: boolean; money: boolean };
