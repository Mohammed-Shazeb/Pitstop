import { describe, expect, it } from 'vitest';

type Lease = {
  owner: string | null;
  generation: number;
  expiresAt: number;
};

function claim(lease: Lease, actor: string, now: number, ttlMs: number): Lease {
  if (lease.owner && lease.owner !== actor) {
    throw new Error('Another operator is controlling this browser.');
  }
  return { owner: actor, generation: lease.generation + 1, expiresAt: now + ttlMs };
}

function approve(currentGeneration: number, presentedGeneration: number, alreadyApproved: boolean) {
  if (alreadyApproved) throw new Error('duplicate approval');
  if (presentedGeneration !== currentGeneration) throw new Error('stale lease');
  return true;
}

describe('operator lease', () => {
  it('rejects a second tab while the lease is active', () => {
    const first = claim({ owner: null, generation: 0, expiresAt: 0 }, 'tab-a', 1000, 30_000);
    expect(() => claim(first, 'tab-b', 1500, 30_000)).toThrow(/Another operator/);
  });

  it('does not grant a second control connection on timeout alone', () => {
    const first = claim({ owner: null, generation: 0, expiresAt: 0 }, 'tab-a', 1000, 10);
    expect(first.owner).toBe('tab-a');
    expect(() => claim({ ...first, expiresAt: 0 }, 'tab-b', 5000, 30_000)).toThrow(/Another operator/);
  });

  it('rejects stale and duplicate approvals', () => {
    expect(() => approve(2, 1, false)).toThrow(/stale/);
    expect(() => approve(2, 2, true)).toThrow(/duplicate/);
    expect(approve(2, 2, false)).toBe(true);
  });
});
