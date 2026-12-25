import { describe, expect, it } from 'vitest';
import { createInteractiveSession } from '../../convex/lib/anchorRest';

describe('paid traffic guard', () => {
  it('blocks Anchor HTTP at the transport layer even if application flags are unset', async () => {
    const previous = process.env.PITSTOP_BLOCK_PAID_TRAFFIC;
    process.env.PITSTOP_BLOCK_PAID_TRAFFIC = '0';
    process.env.ANCHORBROWSER_API_KEY = 'test-not-a-real-key';
    await expect(createInteractiveSession()).rejects.toThrow(/blocked/i);
    process.env.PITSTOP_BLOCK_PAID_TRAFFIC = previous;
  });
});
