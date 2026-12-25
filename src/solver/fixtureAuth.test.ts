import { describe, expect, it } from 'vitest';
import { capabilityMatches } from '../../convex/lib/operator';
import { sha256Hex } from '../../convex/lib/auth';

describe('fixture capability', () => {
  it('rejects a public mission id without the scoped capability', async () => {
    const hash = await sha256Hex('cap-secret');
    expect(await capabilityMatches('', hash)).toBe(false);
    expect(await capabilityMatches('wrong', hash)).toBe(false);
    expect(await capabilityMatches('cap-secret', hash)).toBe(true);
  });
});
