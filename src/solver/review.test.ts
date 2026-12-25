import { describe, expect, it } from 'vitest';
import { parseAgentReport, validateApprovedReview, validateDeclinedReview } from '../../convex/lib/review';

const fixture = {
  cartRef: 'PL-TEST01',
  shipping: 'express' as const,
  desk: 'Dock B',
  checkCode: 'K7PM',
  approved: true,
  reviewReached: true,
  phase: 'review',
};

describe('review validation', () => {
  it('accepts an exact independent match', () => {
    const verdict = validateApprovedReview({
      fixture,
      expectedCartRef: 'PL-TEST01',
      reportRaw: {
        desk: 'Dock B',
        checkCode: 'K7PM',
        cartRef: 'PL-TEST01',
        method: 'Express',
        arrival: 'Thursday',
        totalCents: 15800,
      },
    });
    expect(verdict.ok).toBe(true);
  });

  it('rejects missing desk or code', () => {
    expect(parseAgentReport({ cartRef: 'PL-TEST01', method: 'Express', arrival: 'Thursday', totalCents: 15800 })).toBeNull();
    const verdict = validateApprovedReview({
      fixture: { ...fixture, checkCode: null },
      expectedCartRef: 'PL-TEST01',
      reportRaw: { desk: 'Dock B', checkCode: 'K7PM', cartRef: 'PL-TEST01', method: 'Express', arrival: 'Thursday', totalCents: 15800 },
    });
    expect(verdict.ok).toBe(false);
  });

  it('rejects a wrong cart, total, or provider success without fixture review', () => {
    expect(
      validateApprovedReview({
        fixture,
        expectedCartRef: 'PL-TEST01',
        reportRaw: { desk: 'Dock B', checkCode: 'K7PM', cartRef: 'PL-OTHER', method: 'Express', arrival: 'Thursday', totalCents: 15800 },
      }).ok,
    ).toBe(false);
    expect(
      validateApprovedReview({
        fixture,
        expectedCartRef: 'PL-TEST01',
        reportRaw: { desk: 'Dock B', checkCode: 'K7PM', cartRef: 'PL-TEST01', method: 'Express', arrival: 'Thursday', totalCents: 4000 },
      }).ok,
    ).toBe(false);
    expect(
      validateApprovedReview({
        fixture: { ...fixture, reviewReached: false },
        expectedCartRef: 'PL-TEST01',
        reportRaw: { desk: 'Dock B', checkCode: 'K7PM', cartRef: 'PL-TEST01', method: 'Express', arrival: 'Thursday', totalCents: 15800 },
      }).ok,
    ).toBe(false);
  });

  it('rejects a changed task session', () => {
    const verdict = validateApprovedReview({
      fixture,
      expectedCartRef: 'PL-TEST01',
      providerSessionId: 'session-a',
      taskSessionId: 'session-b',
      reportRaw: { desk: 'Dock B', checkCode: 'K7PM', cartRef: 'PL-TEST01', method: 'Express', arrival: 'Thursday', totalCents: 15800 },
    });
    expect(verdict.ok).toBe(false);
  });

  it('accepts a recorded rejection without a verified express quote', () => {
    const verdict = validateDeclinedReview({
      decision: 'rejected',
      fixture: { ...fixture, approved: false, reviewReached: false, shipping: 'standard' },
    });
    expect(verdict.ok).toBe(true);
  });
});
