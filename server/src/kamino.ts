/**
 * Kamino's public API (no key). Mainnet only. Rates come back as fractions (0.0745) and are turned into percent.
 * Docs: https://api.kamino.finance/documentation
 */
const BASE = 'https://api.kamino.finance';

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`Kamino ${path} failed: ${res.status}`);
  return (await res.json()) as T;
}

const num = (v: string | number | null | undefined) => {
  const n = Number(v);
  return v == null || !Number.isFinite(n) ? null : n;
};
const pct = (v: string | null | undefined) => {
  const n = num(v);
  return n === null ? null : n * 100;
};

/**
 * A vault's yield now (`apy`, before farm rewards, which are paid in other tokens), its 30-day average and its
 * size (lent out plus idle).
 */
export async function kaminoVault(vault: string) {
  const m = await get<{ apy: string; apy30d: string; tokensInvestedUsd: string; tokensAvailableUsd: string }>(
    `/kvaults/${vault}/metrics`,
  );
  const invested = num(m.tokensInvestedUsd);
  const idle = num(m.tokensAvailableUsd);
  return {
    apyPct: pct(m.apy),
    apy30dPct: pct(m.apy30d),
    tvlUsd: invested === null || idle === null ? null : invested + idle,
  };
}

type ReserveMetrics = { reserve: string; supplyApy: string; totalSupplyUsd: string; totalBorrowUsd: string };

/** Every reserve in a lending market: supply yield, share lent out and dollars free to withdraw. */
export async function kaminoMarketReserves(market: string) {
  const rows = await get<ReserveMetrics[]>(`/kamino-market/${market}/reserves/metrics`);
  return new Map(
    rows.map((r) => {
      const supply = num(r.totalSupplyUsd);
      const borrow = num(r.totalBorrowUsd);
      const ok = supply !== null && borrow !== null && supply > 0;
      return [
        r.reserve,
        {
          apyPct: pct(r.supplyApy),
          lentPct: ok ? Math.min(100, (borrow / supply) * 100) : null,
          freeUsd: ok ? Math.max(0, supply - borrow) : null,
        },
      ];
    }),
  );
}
