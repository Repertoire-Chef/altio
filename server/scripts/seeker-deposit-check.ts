/**
 * Checks "Add money from Seeker" on the server without moving money: the failure reasons, and that a transfer from an
 * unfunded wallet is refused before any wallet is asked to sign. Reads the chain (simulation only).
 * Usage: npm run seeker-deposit:check
 */
import { classifySimulationError, DepositError, prepareSeekerDeposit } from '../src/seekerDeposits';

let failed = 0;
const check = (name: string, ok: boolean, extra = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${extra ? ` (${extra})` : ''}`);
  if (!ok) failed++;
};

// Reason classification.
check('USDC short → low-usdc', classifySimulationError({ InstructionError: [1, { Custom: 1 }] }) === 'low-usdc');
check('no fee money → low-sol', classifySimulationError('AccountNotFound') === 'low-sol');
check('fee short → low-sol', classifySimulationError('InsufficientFundsForFee') === 'low-sol');
check('fee payer has no SOL → low-sol', classifySimulationError('InvalidAccountForFee') === 'low-sol');
check('anything else → unknown', classifySimulationError('BlockhashNotFound') === 'unknown');

// Input checks (the mock wallet's throwaway address, and the user's wallet).
const from = '5nDyuk87xbvvi7ZyA756kPtvfXU6NWz8tjF2mMvMMcQm';
const to = '7Hc9xQ4mYkq8uQ5y8zWJ3nVbR1cT6dLpA2sXeF2mK8k2';
const rejects = async (args: Parameters<typeof prepareSeekerDeposit>[0]) => {
  try {
    await prepareSeekerDeposit(args);
    return null;
  } catch (e) {
    return e instanceof DepositError ? e : new Error(`unexpected: ${e}`);
  }
};
check('amount below $1 refused', (await rejects({ from, to, amount: '0.50' })) instanceof DepositError);
check('amount with 3 decimals refused', (await rejects({ from, to, amount: '1.234' })) instanceof DepositError);
check('bad address refused', (await rejects({ from: 'not-an-address', to, amount: '5.00' })) instanceof DepositError);
check('own wallet refused', (await rejects({ from: to, to, amount: '5.00' })) instanceof DepositError);

// An unfunded wallet: the simulation fails, and we say why.
const e = await rejects({ from, to, amount: '5.00' });
check('unfunded wallet refused before signing', e instanceof DepositError && e.reason === 'low-sol', e instanceof DepositError ? e.reason : String(e));

process.exit(failed ? 1 : 0);
