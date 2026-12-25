import { v } from 'convex/values';
import { mutation, query } from './_generated/server';
import { envFlag } from './lib/auth';
import { reserveLiveMission } from './lib/liveReserve';

export const liveReadiness = query({
  args: {},
  handler: async (ctx) => {
    const gate = await ctx.db.query('liveGates').withIndex('by_key', (q) => q.eq('key', 'smoke')).unique();
    return {
      liveEnabled: envFlag('PITSTOP_LIVE_ENABLED'),
      gatePassed: !!gate?.passed,
      unlocked: envFlag('PITSTOP_LIVE_ENABLED') && !!gate?.passed,
    };
  },
});

export const startLiveMission = mutation({
  args: {
    credential: v.string(),
    invitation: v.string(),
    actionId: v.string(),
    confirm: v.optional(v.literal('START_LIVE_MISSION')),
    shippingLimitCents: v.optional(v.number()),
    deadline: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    if (args.confirm !== 'START_LIVE_MISSION') {
      throw new Error('Live mission start requires a separate manual confirmation after the gate.');
    }
    return await reserveLiveMission(ctx, args);
  },
});
