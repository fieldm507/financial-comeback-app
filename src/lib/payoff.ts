import { DEFAULT_SMALL_DEBT_CENTS } from "@/lib/constants";

export type DebtInput = {
  id: string;
  name: string;
  balanceCents: number;
  aprBps: number;
  minimumCents: number;
};

export type DebtProjection = {
  id: string;
  name: string;
  payoffMonthIndex: number | null;
  interestCents: number;
  order: number;
  small: boolean;
};

export type PayoffProjection = {
  months: number | null;
  perDebt: DebtProjection[];
  totalInterestCents: number;
  stalled: boolean;
  smallDebtCents: number;
};

const MAX_MONTHS = 600;

export function monthlyInterest(balanceCents: number, aprBps: number) {
  if (balanceCents <= 0 || aprBps <= 0) return 0;
  return Math.round((balanceCents * aprBps) / 10000 / 12);
}

export function normalizeSmallDebtCents(cents: number) {
  if (!Number.isFinite(cents) || cents < 0) return DEFAULT_SMALL_DEBT_CENTS;
  return Math.round(cents);
}

export function isSmallDebt(balanceCents: number, smallDebtCents = DEFAULT_SMALL_DEBT_CENTS) {
  return balanceCents <= normalizeSmallDebtCents(smallDebtCents);
}

function byName<T extends { name: string; id: string }>(a: T, b: T) {
  return a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
}

/** Small debts (balance at or under the cutoff) first, smallest balance first.
 *  After those are gone, highest APR down to lowest. */
export function sortPayoffOrder<T extends DebtInput>(
  debts: T[],
  smallDebtCents = DEFAULT_SMALL_DEBT_CENTS,
) {
  const threshold = normalizeSmallDebtCents(smallDebtCents);
  return [...debts].sort((a, b) => comparePayoff(a, b, threshold));
}

function comparePayoff(a: DebtInput, b: DebtInput, threshold: number) {
  const aSmall = isSmallDebt(a.balanceCents, threshold);
  const bSmall = isSmallDebt(b.balanceCents, threshold);
  if (aSmall !== bSmall) return aSmall ? -1 : 1;
  if (aSmall) {
    if (a.balanceCents !== b.balanceCents) return a.balanceCents - b.balanceCents;
    if (a.aprBps !== b.aprBps) return b.aprBps - a.aprBps;
    return byName(a, b);
  }
  if (a.aprBps !== b.aprBps) return b.aprBps - a.aprBps;
  if (a.balanceCents !== b.balanceCents) return a.balanceCents - b.balanceCents;
  return byName(a, b);
}

type WorkingDebt = DebtInput & {
  balance: number;
  interestCents: number;
  payoffMonthIndex: number | null;
};

function pickTarget(state: WorkingDebt[], threshold: number) {
  const active = state.filter((debt) => debt.balance > 0);
  const small = active.filter((debt) => isSmallDebt(debt.balanceCents, threshold));
  const pool = small.length > 0 ? small : active;
  const smallPhase = small.length > 0;
  pool.sort((a, b) => {
    if (smallPhase) {
      if (a.balance !== b.balance) return a.balance - b.balance;
      if (a.aprBps !== b.aprBps) return b.aprBps - a.aprBps;
    } else {
      if (a.aprBps !== b.aprBps) return b.aprBps - a.aprBps;
      if (a.balance !== b.balance) return a.balance - b.balance;
    }
    return byName(a, b);
  });
  return pool[0] ?? null;
}

/**
 * Pay every minimum, then put Crush (plus minimums freed by debts already
 * gone) on the next debt in Mark's order. A debt that finishes mid-month
 * rolls the unused part of its minimum that same month.
 * "Small" is fixed from the starting balance, so a large debt that falls
 * under the cutoff later still waits its turn by interest rate.
 */
export function projectPayoff(
  debts: DebtInput[],
  extraCents: number,
  smallDebtCents = DEFAULT_SMALL_DEBT_CENTS,
  maxMonths = MAX_MONTHS,
): PayoffProjection {
  const threshold = normalizeSmallDebtCents(smallDebtCents);
  const open = debts.filter((debt) => debt.balanceCents > 0);
  const state: WorkingDebt[] = open.map((debt) => ({
    ...debt,
    minimumCents: Math.max(0, debt.minimumCents),
    balance: debt.balanceCents,
    interestCents: 0,
    payoffMonthIndex: null,
  }));

  if (state.length === 0) {
    return { months: 0, perDebt: [], totalInterestCents: 0, stalled: false, smallDebtCents: threshold };
  }

  const extra = Math.max(0, extraCents);
  let month = 0;

  while (month < maxMonths && state.some((debt) => debt.balance > 0)) {
    month += 1;
    const before = state.reduce((total, debt) => total + debt.balance, 0);

    for (const debt of state) {
      if (debt.balance <= 0) continue;
      const interest = monthlyInterest(debt.balance, debt.aprBps);
      debt.balance += interest;
      debt.interestCents += interest;
    }

    const freed = state
      .filter((debt) => debt.balance <= 0)
      .reduce((total, debt) => total + debt.minimumCents, 0);
    let pool = extra + freed;

    for (const debt of state) {
      if (debt.balance <= 0) continue;
      const pay = Math.min(debt.minimumCents, debt.balance);
      debt.balance -= pay;
      if (debt.balance === 0 && debt.payoffMonthIndex == null) {
        debt.payoffMonthIndex = month;
        pool += debt.minimumCents - pay;
      }
    }

    while (pool > 0) {
      const target = pickTarget(state, threshold);
      if (!target) break;
      const pay = Math.min(pool, target.balance);
      target.balance -= pay;
      pool -= pay;
      if (target.balance === 0 && target.payoffMonthIndex == null) {
        target.payoffMonthIndex = month;
      }
    }

    const after = state.reduce((total, debt) => total + debt.balance, 0);
    if (after >= before && state.some((debt) => debt.balance > 0)) break;
  }

  const stillOwe = state.some((debt) => debt.balance > 0);
  const perDebt = sortPayoffOrder(open, threshold).map((debt, index) => {
    const sim = state.find((item) => item.id === debt.id)!;
    return {
      id: debt.id,
      name: debt.name,
      payoffMonthIndex: sim.payoffMonthIndex,
      interestCents: sim.interestCents,
      order: index + 1,
      small: isSmallDebt(debt.balanceCents, threshold),
    };
  });

  return {
    months: stillOwe ? null : Math.max(...perDebt.map((debt) => debt.payoffMonthIndex ?? 0)),
    perDebt,
    totalInterestCents: perDebt.reduce((total, debt) => total + debt.interestCents, 0),
    stalled: stillOwe,
    smallDebtCents: threshold,
  };
}
