import type { DayName, QuoteEvidence } from './optimize';

export type SupplierName = QuoteEvidence['supplier'];

export const DEMO_EXPIRES_MS = 60 * 60 * 1000;

export function catalogQuotes(now: number): QuoteEvidence[] {
  const expiresAt = now + DEMO_EXPIRES_MS;
  return [
    {
      supplier: 'Northstar',
      lotId: '100-ns',
      units: 100,
      stock: 100,
      itemCents: 11800,
      freightCents: 2400,
      deliveryDay: 'Friday',
      currency: 'USD',
      version: 1,
      expiresAt,
      verified: true,
    },
    {
      supplier: 'Paperline',
      lotId: '100-full',
      units: 100,
      stock: 100,
      itemCents: 31000,
      freightCents: 0,
      deliveryDay: 'Thursday',
      currency: 'USD',
      version: 1,
      expiresAt,
      verified: true,
    },
    {
      supplier: 'Paperline',
      lotId: '50-lot',
      units: 50,
      stock: 50,
      itemCents: 4000,
      freightCents: 11800,
      deliveryDay: 'Thursday',
      currency: 'USD',
      version: 1,
      expiresAt,
      verified: true,
    },
    {
      supplier: 'Paperline',
      lotId: '50-lot-standard',
      units: 50,
      stock: 50,
      itemCents: 4000,
      freightCents: 0,
      deliveryDay: 'Friday',
      currency: 'USD',
      version: 1,
      expiresAt,
      verified: true,
    },
    {
      supplier: 'Stockroom',
      lotId: '50',
      units: 50,
      stock: 50,
      itemCents: 4000,
      freightCents: 0,
      deliveryDay: 'Thursday',
      currency: 'USD',
      version: 1,
      expiresAt,
      verified: true,
    },
  ];
}

export function quotesForSupplier(supplier: SupplierName, now: number): QuoteEvidence[] {
  return catalogQuotes(now).filter((quote) => quote.supplier === supplier);
}

export function catalogJson(supplier: SupplierName) {
  const quotes = quotesForSupplier(supplier, Date.now()).map((quote) => ({
    supplier: quote.supplier,
    lotId: quote.lotId,
    units: quote.units,
    stock: quote.stock,
    itemCents: quote.itemCents,
    freightCents: quote.freightCents,
    deliveryDay: quote.deliveryDay,
    currency: quote.currency,
  }));
  return { supplier, quotes, fictional: true };
}

export function asDayName(value: string): DayName {
  return value === 'Friday' ? 'Friday' : 'Thursday';
}

export function clampShippingLimitCents(cents: number): number {
  if (!Number.isFinite(cents)) return 10000;
  return Math.min(20000, Math.max(2000, Math.round(cents)));
}
