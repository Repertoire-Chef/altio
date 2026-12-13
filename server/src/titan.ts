import { env } from './env';

/** Titan's swap program (V3). Every buy is a single instruction to it; the signer policy allows only this. */
export const TITAN_PROGRAM = 'T1TANpTeScyeqVzzgNViGDNrkQ6qHz9KrSBS4aNXvGT';

const API = 'https://portal.api.titan.exchange';

/** A Titan instruction: p = program, a = accounts ({ p: pubkey, s: signer, w: writable }), d = base64 data. */
export type TitanInstruction = { p: string; a: { p: string; s: boolean; w: boolean }[]; d: string };

export type TitanRoute = {
  inAmount: number;
  outAmount: number;
  slippageBps: number;
  instructions: TitanInstruction[];
  addressLookupTables: string[];
  computeUnitsSafe?: number;
};

export type TitanQuote = {
  route: TitanRoute;
  /** Lookup table address → its addresses, for the tables this route uses. */
  lookupTables: Record<string, string[]>;
  outputDecimals: number;
};

/** Titan answered, but without a usable route (or refused the request). */
export class TitanError extends Error {}

/**
 * A quote for selling `amount` base units of `inputMint` for `outputMint`, built for `user`'s token accounts,
 * with `payer` (if given) paying fees and rent. Only Titan's own router (not DART), so the signer policy can name
 * one program. Quotes expire within seconds: build and send straight away. `simulate: false` for price checks
 * from a wallet that doesn't hold the input.
 */
export async function titanQuote(input: {
  inputMint: string;
  outputMint: string;
  amount: bigint;
  user: string;
  payer?: string;
  slippageBps: number;
  simulate?: boolean;
}): Promise<TitanQuote> {
  if (!env.TITAN_API_KEY) throw new TitanError('TITAN_API_KEY is not set');
  const params = new URLSearchParams({
    inputMint: input.inputMint,
    outputMint: input.outputMint,
    amount: input.amount.toString(),
    userPublicKey: input.user,
    slippageBps: String(input.slippageBps),
    providers: 'Titan',
    numQuotes: '1',
    includeAltContents: 'true',
  });
  if (input.payer) params.set('payer', input.payer);
  if (input.simulate === false) params.set('simulate', 'false');
  const res = await fetch(`${API}/api/v1/quote/swap?${params}`, {
    headers: { 'x-api-key': env.TITAN_API_KEY, Accept: 'application/json' },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new TitanError(`Titan ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const body = (await res.json()) as {
    quotes?: Record<string, TitanRoute>;
    metadata?: { ExpectedWinner?: string; expectedWinner?: string; outputMintDecimals?: number };
    alts?: { p: string; a: string[] }[];
  };
  const winner = body.metadata?.ExpectedWinner ?? body.metadata?.expectedWinner;
  const route = winner ? body.quotes?.[winner] : undefined;
  if (!route || !route.instructions?.length) throw new TitanError('No route');
  if (body.metadata?.outputMintDecimals == null) throw new TitanError('No output decimals');

  const used = new Set(route.addressLookupTables);
  const lookupTables = Object.fromEntries((body.alts ?? []).filter((t) => used.has(t.p)).map((t) => [t.p, t.a]));
  if (Object.keys(lookupTables).length !== used.size) throw new TitanError('Missing lookup table contents');
  return { route, lookupTables, outputDecimals: body.metadata.outputMintDecimals };
}
