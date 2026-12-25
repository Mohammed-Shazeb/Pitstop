import { expect, it } from 'vitest';
import { allowed, displayState, release, TTL, MINUTES } from '../../convex/lib/lifecycle';

it('shares the ten minute window', () => expect(TTL).toBe(MINUTES * 60000));
it('limits the run to 600 seconds', () => expect(TTL).toBe(600000));
it('keeps takeover when polling repeats', () => {
  for (const state of ['human_controlling', 'returning_control', 'resumed']) {
    expect(allowed(state, 'waiting_for_operator')).toBe(false);
  }
  expect(allowed('investigating', 'waiting_for_operator')).toBe(true);
});
it('blocks stale watchdog and poll results', () => {
  for (const state of ['failed', 'interrupted', 'quote_verified', 'closed', 'declined']) {
    for (const next of ['interrupted', 'failed', 'quote_verified', 'waiting_for_operator']) {
      expect(allowed(state, next)).toBe(false);
    }
  }
});
it('releases one slot only once and preserves other reservations', () => {
  const cap = { activeSessions: 2, smokeAttemptKey: 'mine' };
  expect(release(cap, 'other')).toBeNull();
  const after = release(cap, 'mine')!;
  expect(after).toEqual({ activeSessions: 1, smokeAttemptKey: undefined });
  expect(release(after, 'mine')).toBeNull();
});
it('maps operator-facing states', () => {
  expect(displayState('waiting_for_operator')).toBe('paused');
  expect(displayState('human_controlling')).toBe('controlling');
  expect(displayState('interrupted')).toBe('expired');
});
