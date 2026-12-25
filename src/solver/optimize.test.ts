import { describe, expect, it } from 'vitest';
import { solvePurchasePlan, type QuoteEvidence } from './optimize';

const now = 1_000_000;
const future = now + 60_000;

function quote(partial: Partial<QuoteEvidence> & Pick<QuoteEvidence, 'supplier' | 'lotId' | 'units' | 'itemCents'>): QuoteEvidence {
  return {
    stock: partial.stock ?? partial.units,
    freightCents: 0,
    deliveryDay: 'Thursday',
    currency: 'USD',
    version: 1,
    expiresAt: future,
    verified: true,
    ...partial,
  };
}

const northstar = quote({
  supplier: 'Northstar',
  lotId: '100',
  units: 100,
  itemCents: 11800,
  freightCents: 2400,
  deliveryDay: 'Friday',
});

const paperlineFull = quote({
  supplier: 'Paperline',
  lotId: '100-full',
  units: 100,
  itemCents: 31000,
  freightCents: 0,
  deliveryDay: 'Thursday',
});

const paperlineExpress = quote({
  supplier: 'Paperline',
  lotId: '50-lot',
  units: 50,
  itemCents: 4000,
  freightCents: 11800,
  deliveryDay: 'Thursday',
});

const paperlineStandard = quote({
  supplier: 'Paperline',
  lotId: '50-lot',
  units: 50,
  itemCents: 4000,
  freightCents: 0,
  deliveryDay: 'Friday',
});

const stockroom = quote({
  supplier: 'Stockroom',
  lotId: '50',
  units: 50,
  itemCents: 4000,
  freightCents: 0,
  deliveryDay: 'Thursday',
});

const rules = { demand: 100, deadline: 'Thursday' as const, shippingLimitCents: 10000, now };

describe('solvePurchasePlan', () => {
  it('selects the $198 split and $112 potential savings', () => {
    const result = solvePurchasePlan([northstar, paperlineFull, paperlineExpress, stockroom], {
      ...rules,
      expressApproved: true,
    });
    expect(result.status).toBe('OPTIMAL');
    expect(result.totalCents).toBe(19800);
    expect(result.totalUnits).toBe(100);
    expect(result.singleSupplierAlternativeCents).toBe(31000);
    expect(result.potentialSavingsCents).toBe(11200);
    expect(result.allocations.map((row) => row.lotId).sort()).toEqual(['50', '50-lot']);
  });

  it('never treats unknown freight as zero', () => {
    const pending = { ...paperlineExpress, freightCents: null, verified: false };
    const result = solvePurchasePlan([northstar, paperlineFull, pending, stockroom], rules);
    expect(result.totalCents).toBe(31000);
    expect(result.allocations.some((row) => row.lotId === '50-lot')).toBe(false);
  });

  it('falls back to $310 when express is declined', () => {
    const result = solvePurchasePlan([northstar, paperlineFull, paperlineStandard, stockroom], rules);
    expect(result.status).toBe('FALLBACK_SINGLE');
    expect(result.totalCents).toBe(31000);
  });

  it('makes Northstar eligible on a Friday deadline', () => {
    const result = solvePurchasePlan([northstar, paperlineFull, paperlineExpress, stockroom], {
      ...rules,
      deadline: 'Friday',
      expressApproved: true,
    });
    expect(result.totalCents).toBe(14200);
  });

  it('rejects expired quotes', () => {
    const expired = { ...paperlineExpress, expiresAt: now - 1 };
    const result = solvePurchasePlan([northstar, paperlineFull, expired, stockroom], {
      ...rules,
      expressApproved: true,
    });
    expect(result.allocations.some((row) => row.lotId === '50-lot')).toBe(false);
  });

  it('allows an exact $100 fee and rejects $100.01 without approval', () => {
    const exact = { ...paperlineExpress, freightCents: 10000 };
    const over = { ...paperlineExpress, freightCents: 10001 };
    const allowed = solvePurchasePlan([northstar, paperlineFull, exact, stockroom], rules);
    const blocked = solvePurchasePlan([northstar, paperlineFull, over, stockroom], rules);
    expect(allowed.totalCents).toBe(18000);
    expect(blocked.totalCents).toBe(31000);
  });

  it('counts shipping once per lot and ignores duplicate quotes', () => {
    const duplicate = { ...stockroom, version: 2 };
    const result = solvePurchasePlan(
      [northstar, paperlineFull, paperlineExpress, stockroom, duplicate],
      { ...rules, expressApproved: true },
    );
    expect(result.totalCents).toBe(19800);
    expect(result.allocations).toHaveLength(2);
  });

  it('does not invent inventory when stock is short', () => {
    const short = { ...stockroom, stock: 20 };
    const result = solvePurchasePlan([northstar, paperlineFull, paperlineExpress, short], {
      ...rules,
      expressApproved: true,
    });
    expect(result.totalCents).toBe(31000);
  });

  it('falls back after a rejected express approval', () => {
    const result = solvePurchasePlan([northstar, paperlineFull, paperlineStandard, stockroom], rules);
    expect(result.status).toBe('FALLBACK_SINGLE');
    expect(result.totalCents).toBe(31000);
  });
});
