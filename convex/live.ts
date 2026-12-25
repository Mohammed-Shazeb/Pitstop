import { v } from 'convex/values';
import { mutation, query } from './_generated/server';
import { requireOperatorInvitation } from './lib/operator';
import { requireWorkspace } from './lib/workspace';
import { applyHeartbeat, applyTakeWheel } from './liveInternal';
import { reserveLiveMission } from './lib/liveReserve';
import { internal } from './_generated/api';

export const startLiveMission = mutation({
  args: {
    credential: v.string(),
    invitation: v.string(),
    actionId: v.string(),
    confirm: v.literal('START_LIVE_MISSION'),
    shippingLimitCents: v.optional(v.number()),
    deadline: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    return await reserveLiveMission(ctx, args);
  },
});

export const takeWheel = mutation({
  args: {
    credential: v.string(),
    invitation: v.string(),
    missionId: v.id('missions'),
    operatorId: v.string(),
  },
  handler: async (ctx, args) => {
    await requireOperatorInvitation(args.invitation);
    const workspace = await requireWorkspace(ctx, args.credential);
    const mission = await ctx.db.get(args.missionId);
    if (!mission || mission.workspaceId !== workspace._id || mission.mode !== 'live') {
      throw new Error('Live mission not found.');
    }
    return await applyTakeWheel(ctx, args.missionId, args.operatorId);
  },
});

export const heartbeat = mutation({
  args: {
    credential: v.string(),
    missionId: v.id('missions'),
    operatorId: v.string(),
  },
  handler: async (ctx, args) => {
    const workspace = await requireWorkspace(ctx, args.credential);
    const mission = await ctx.db.get(args.missionId);
    if (!mission || mission.workspaceId !== workspace._id) return { ok: false };
    return await applyHeartbeat(ctx, args.missionId, args.operatorId);
  },
});

export const handBack = mutation({
  args: {
    credential: v.string(),
    invitation: v.string(),
    missionId: v.id('missions'),
    operatorId: v.string(),
    decision: v.union(v.literal('approved'), v.literal('rejected')),
  },
  handler: async (ctx, args) => {
    await requireOperatorInvitation(args.invitation);
    const workspace = await requireWorkspace(ctx, args.credential);
    const mission = await ctx.db.get(args.missionId);
    if (!mission || mission.workspaceId !== workspace._id || mission.mode !== 'live') {
      throw new Error('Live mission not found.');
    }
    const intervention = await ctx.db
      .query('interventions')
      .withIndex('by_mission', (q) => q.eq('missionId', args.missionId))
      .unique();
    if (!intervention || intervention.ownerLease !== args.operatorId) {
      throw new Error('Only the lease holder can hand back.');
    }
    if (mission.status !== 'human_controlling') throw new Error('No active takeover to hand back.');
    const cart = await ctx.db
      .query('fixtureCarts')
      .withIndex('by_run_supplier', (q) => q.eq('runId', args.missionId).eq('supplier', 'Paperline'))
      .unique();
    if (!cart) throw new Error('Cart missing.');
    if (args.decision === 'approved' && (cart.shipping !== 'express' || !cart.desk || !cart.checkCode)) {
      throw new Error('Choose Express and a receiving desk in the live browser before approving.');
    }
    const now = Date.now();
    await ctx.db.patch(cart._id, {
      approved: args.decision === 'approved',
      phase: args.decision === 'approved' ? 'returning_control' : 'declined',
      leaseGeneration: intervention.leaseGeneration + 1,
      updatedAt: now,
    });
    await ctx.db.patch(intervention._id, {
      decision: args.decision,
      handbackAt: now,
      ownerLease: undefined,
      leaseExpiresAt: undefined,
      leaseGeneration: intervention.leaseGeneration + 1,
    });
    await ctx.db.patch(args.missionId, {
      status: 'returning_control',
      decision: args.decision,
      updatedAt: now,
    });
    const session = await ctx.db
      .query('privateSessions')
      .withIndex('by_mission_supplier', (q) => q.eq('missionId', args.missionId).eq('supplier', 'Paperline'))
      .unique();
    if (session?.providerSessionId) {
      await ctx.scheduler.runAfter(0, internal.liveNode.finishLiveHandback, {
        missionId: args.missionId,
        decision: args.decision,
        requestRef: intervention.requestRef,
        sessionId: session.providerSessionId,
        interactiveTokenId: session.interactiveTokenId,
      });
    }
    return { ok: true };
  },
});

export const getLive = query({
  args: { credential: v.string(), missionId: v.id('missions') },
  handler: async (ctx, args) => {
    const workspace = await requireWorkspace(ctx, args.credential);
    const mission = await ctx.db.get(args.missionId);
    if (!mission || mission.workspaceId !== workspace._id) throw new Error('Mission not found.');
    const agents = await ctx.db.query('agents').withIndex('by_mission', (q) => q.eq('missionId', mission._id)).collect();
    const intervention = await ctx.db
      .query('interventions')
      .withIndex('by_mission', (q) => q.eq('missionId', mission._id))
      .unique();
    return { mission, agents, intervention };
  },
});
