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
};

export type PayoffProjection = {
  months: number | null;
  perDebt: DebtProjection[];
  totalInterestCents: number;
  stalled: boolean;
};

const MAX_MONTHS = 600;

export function monthlyInterest(balanceCents: number, aprBps: number) {
  if (balanceCents <= 0 || aprBps <= 0) return 0;
  return Math.round((balanceCents * aprBps) / 10000 / 12);
}

export function sortForSnowball<T extends DebtInput>(debts: T[]) {
  return [...debts].sort((a, b) => {
    if (a.balanceCents !== b.balanceCents) return a.balanceCents - b.balanceCents;
    if (a.aprBps !== b.aprBps) return b.aprBps - a.aprBps;
    return a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
  });
}

type WorkingDebt = DebtInput & {
  balance: number;
  interestCents: number;
  payoffMonthIndex: number | null;
};

/**
 * Snowball: pay every minimum, then put Crush (plus any minimum freed by a
 * debt that is already gone) onto the smallest balance. Ties go to the
 * higher APR. Leftover from a debt that finishes mid-month rolls forward
 * in that same month.
 */
export function projectPayoff(
  debts: DebtInput[],
  extraCents: number,
  maxMonths = MAX_MONTHS,
): PayoffProjection {
  const open = debts.filter((debt) => debt.balanceCents > 0);
  const state: WorkingDebt[] = open.map((debt) => ({
    ...debt,
    minimumCents: Math.max(0, debt.minimumCents),
    balance: debt.balanceCents,
    interestCents: 0,
    payoffMonthIndex: null,
  }));

  if (state.length === 0) {
    return { months: 0, perDebt: [], totalInterestCents: 0, stalled: false };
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
      const active = state.filter((debt) => debt.balance > 0);
      if (active.length === 0) break;
      active.sort(
        (a, b) =>
          a.balance - b.balance ||
          b.aprBps - a.aprBps ||
          a.name.localeCompare(b.name) ||
          a.id.localeCompare(b.id),
      );
      const target = active[0];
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
  const perDebt = sortForSnowball(open).map((debt, index) => {
    const sim = state.find((item) => item.id === debt.id)!;
    return {
      id: debt.id,
      name: debt.name,
      payoffMonthIndex: sim.payoffMonthIndex,
      interestCents: sim.interestCents,
      order: index + 1,
    };
  });

  return {
    months: stillOwe ? null : Math.max(...perDebt.map((debt) => debt.payoffMonthIndex ?? 0)),
    perDebt,
    totalInterestCents: perDebt.reduce((total, debt) => total + debt.interestCents, 0),
    stalled: stillOwe,
  };
}
