import { describe, expect, it } from 'vitest';
import { allowed, release, terminal } from './lib/lifecycle';
import { validateApprovedReview } from './lib/review';
import { capabilityMatches } from './lib/operator';
import { sha256Hex } from './lib/auth';

describe('convex gate invariants', () => {
  it('does not let polling revive a terminal mission', () => {
    expect(allowed('failed', 'investigating')).toBe(false);
    expect(allowed('quote_verified', 'waiting_for_operator')).toBe(false);
    expect(terminal('declined')).toBe(true);
  });

  it('releases capacity once', () => {
    const first = release({ activeSessions: 1, smokeAttemptKey: 'm1' }, 'm1');
    expect(first?.activeSessions).toBe(0);
    expect(release({ activeSessions: 0 }, 'm1')).toBeNull();
  });

  it('never verifies a completed provider task without fixture evidence', () => {
    const verdict = validateApprovedReview({
      fixture: {
        cartRef: 'PL-1',
        shipping: 'express',
        desk: 'Dock A',
        checkCode: 'ABCD',
        approved: true,
        reviewReached: false,
        phase: 'resumed',
      },
      expectedCartRef: 'PL-1',
      reportRaw: { desk: 'Dock A', checkCode: 'ABCD', cartRef: 'PL-1', method: 'Express', arrival: 'Thursday', totalCents: 15800 },
    });
    expect(verdict.ok).toBe(false);
  });

  it('rejects unauthorized fixture capability checks', async () => {
    const hash = await sha256Hex('scoped');
    expect(await capabilityMatches('public-mission-id', hash)).toBe(false);
  });
});
