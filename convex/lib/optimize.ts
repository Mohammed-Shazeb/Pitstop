export type DayName = 'Thursday' | 'Friday' | 'Monday';

export type QuoteEvidence = {
  supplier: 'Northstar' | 'Paperline' | 'Stockroom';
  lotId: string;
  units: number;
  stock: number;
  itemCents: number;
  freightCents: number | null;
  deliveryDay: DayName | null;
  currency: 'USD';
  version: number;
  expiresAt: number;
  verified: boolean;
};

export type SolverRules = {
  demand: number;
  deadline: DayName;
  shippingLimitCents: number;
  now: number;
  expressApproved?: boolean;
};

export type PlanAllocation = {
  supplier: QuoteEvidence['supplier'];
  lotId: string;
  units: number;
  itemCents: number;
  freightCents: number;
  totalCents: number;
  deliveryDay: DayName;
};

export type SolverResult = {
  status: 'WAITING' | 'PARTIAL' | 'OPTIMAL' | 'FALLBACK_SINGLE' | 'INCOMPLETE' | 'NONE';
  allocations: PlanAllocation[];
  totalCents: number | null;
  totalUnits: number;
  singleSupplierAlternativeCents: number | null;
  potentialSavingsCents: number | null;
  meetsDeadline: boolean;
  missing: string[];
  note: string;
};

const DAY_ORDER: Record<DayName, number> = {
  Thursday: 1,
  Friday: 2,
  Monday: 3,
};

function arrivesBy(day: DayName, deadline: DayName): boolean {
  return DAY_ORDER[day] <= DAY_ORDER[deadline];
}

function quoteReady(quote: QuoteEvidence, now: number): boolean {
  return (
    quote.verified &&
    quote.freightCents !== null &&
    quote.deliveryDay !== null &&
    quote.expiresAt > now &&
    quote.stock >= quote.units
  );
}

function combinations<T>(items: T[]): T[][] {
  const out: T[][] = [[]];
  for (const item of items) {
    const next = out.map((combo) => [...combo, item]);
    out.push(...next);
  }
  return out;
}

export function solvePurchasePlan(quotes: QuoteEvidence[], rules: SolverRules): SolverResult {
  const pending = quotes.filter((q) => !quoteReady(q, rules.now));
  const ready = quotes.filter((q) => quoteReady(q, rules.now));
  const missing: string[] = [];

  if (ready.length === 0) {
    return {
      status: pending.length ? 'WAITING' : 'NONE',
      allocations: [],
      totalCents: null,
      totalUnits: 0,
      singleSupplierAlternativeCents: null,
      potentialSavingsCents: null,
      meetsDeadline: false,
      missing: pending.map((q) => `${q.supplier}:${q.lotId}`),
      note: pending.length ? 'Waiting for verified supplier quotes.' : 'No verified quotes are available.',
    };
  }

  const eligible = ready.filter((q) => {
    if (!arrivesBy(q.deliveryDay as DayName, rules.deadline)) return false;
    const freight = q.freightCents as number;
    if (freight > rules.shippingLimitCents && !rules.expressApproved) return false;
    return true;
  });
  const paperlineFull = eligible.find((q) => q.supplier === 'Paperline' && q.lotId === '100-full');
  const singleSupplierAlternativeCents = paperlineFull
    ? paperlineFull.itemCents + (paperlineFull.freightCents as number)
    : null;

  const feasible: PlanAllocation[][] = [];
  for (const combo of combinations(eligible)) {
    if (combo.length === 0) continue;
    const paperlineLots = combo.filter((q) => q.supplier === 'Paperline');
    if (paperlineLots.length > 1) continue;
    const units = combo.reduce((sum, q) => sum + q.units, 0);
    if (units !== rules.demand) continue;
    const suppliers = new Set(combo.map((q) => q.supplier));
    if (suppliers.size !== combo.length) continue;
    feasible.push(
      combo
        .map((q) => ({
          supplier: q.supplier,
          lotId: q.lotId,
          units: q.units,
          itemCents: q.itemCents,
          freightCents: q.freightCents as number,
          totalCents: q.itemCents + (q.freightCents as number),
          deliveryDay: q.deliveryDay as DayName,
        }))
        .sort((a, b) => a.supplier.localeCompare(b.supplier) || a.lotId.localeCompare(b.lotId)),
    );
  }

  feasible.sort((a, b) => {
    const costA = a.reduce((sum, row) => sum + row.totalCents, 0);
    const costB = b.reduce((sum, row) => sum + row.totalCents, 0);
    if (costA !== costB) return costA - costB;
    const keyA = a.map((row) => `${row.supplier}:${row.lotId}`).join('|');
    const keyB = b.map((row) => `${row.supplier}:${row.lotId}`).join('|');
    return keyA.localeCompare(keyB);
  });

  if (feasible.length === 0) {
    if (pending.length) {
      return {
        status: 'PARTIAL',
        allocations: [],
        totalCents: null,
        totalUnits: ready.reduce((sum, q) => sum + q.units, 0),
        singleSupplierAlternativeCents,
        potentialSavingsCents: null,
        meetsDeadline: false,
        missing: pending.map((q) => `${q.supplier}:${q.lotId}`),
        note: 'Verified quotes are incomplete. Unknown prices are not treated as zero.',
      };
    }
    const late = ready.filter((q) => q.deliveryDay && !arrivesBy(q.deliveryDay, rules.deadline));
    if (late.length) missing.push('deadline');
    if (ready.every((q) => q.stock < rules.demand) && !ready.some((q) => q.units < rules.demand)) {
      missing.push('stock');
    }
    return {
      status: 'INCOMPLETE',
      allocations: [],
      totalCents: null,
      totalUnits: 0,
      singleSupplierAlternativeCents,
      potentialSavingsCents: null,
      meetsDeadline: false,
      missing,
      note: 'No exact-quantity plan meets stock and deadline constraints.',
    };
  }

  const best = feasible[0];
  const totalCents = best.reduce((sum, row) => sum + row.totalCents, 0);
  const totalUnits = best.reduce((sum, row) => sum + row.units, 0);
  const potentialSavingsCents =
    singleSupplierAlternativeCents !== null ? Math.max(0, singleSupplierAlternativeCents - totalCents) : null;
  const single = best.length === 1 && best[0].lotId === '100-full';

  return {
    status: single ? 'FALLBACK_SINGLE' : pending.length ? 'PARTIAL' : 'OPTIMAL',
    allocations: best,
    totalCents,
    totalUnits,
    singleSupplierAlternativeCents,
    potentialSavingsCents,
    meetsDeadline: true,
    missing: pending.map((q) => `${q.supplier}:${q.lotId}`),
    note: single
      ? 'Single-supplier Thursday plan is the cheapest verified exact-quantity option.'
      : 'Cheapest verified exact-quantity plan. Savings are potential only.',
  };
}

export function formatUsdFromCents(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}
