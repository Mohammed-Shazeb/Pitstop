import { v } from 'convex/values';
import { internalQuery } from './_generated/server';

export const getSmokeInternal = internalQuery({
  args: { missionId: v.id('missions') },
  handler: async (ctx, args) => {
    return await ctx.db
      .query('smokeRuns')
      .withIndex('by_mission', (q) => q.eq('missionId', args.missionId))
      .unique();
  },
});

export const getPrivateSession = internalQuery({
  args: { missionId: v.id('missions') },
  handler: async (ctx, args) => {
    return await ctx.db
      .query('privateSessions')
      .withIndex('by_mission', (q) => q.eq('missionId', args.missionId))
      .unique();
  },
});

export const getFixtureInternal = internalQuery({
  args: { runId: v.string() },
  handler: async (ctx, args) => {
    const cart = await ctx.db
      .query('fixtureCarts')
      .withIndex('by_run_supplier', (q) => q.eq('runId', args.runId).eq('supplier', 'Paperline'))
      .unique();
    if (!cart) return null;
    return {
      cartRef: cart.cartRef,
      shipping: cart.shipping,
      desk: cart.desk ?? null,
      checkCode: cart.checkCode ?? null,
      approved: cart.approved,
      reviewReached: cart.reviewReached,
      phase: cart.phase,
    };
  },
});

export const listExpiredSessions = internalQuery({
  args: { now: v.number() },
  handler: async (ctx, args) => {
    const rows = await ctx.db.query('privateSessions').collect();
    return rows.filter((row) => row.expiresAt <= args.now && row.cleanupState !== 'closed');
  },
});

export const listOpenCleanups = internalQuery({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db.query('privateSessions').collect();
    return rows.filter((row) => row.cleanupState !== 'closed' && row.cleanupState !== 'reserved');
  },
});
