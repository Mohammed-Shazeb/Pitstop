import { v } from 'convex/values';
import { internalMutation, internalQuery } from './_generated/server';
import { LEASE_MS, terminal } from './lib/lifecycle';
import { asDayName } from './lib/catalog';
import { solvePurchasePlan, type QuoteEvidence } from './lib/optimize';
import { validateApprovedReview, validateDeclinedReview } from './lib/review';

async function loadQuotes(ctx: { db: any }, missionId: string): Promise<QuoteEvidence[]> {
  const rows = await ctx.db.query('quotes').withIndex('by_mission', (q: any) => q.eq('missionId', missionId)).collect();
  return rows.map((row: any) => ({
    supplier: row.supplier,
    lotId: row.lotId,
    units: row.units,
    stock: row.stock,
    itemCents: row.itemCents,
    freightCents: row.freightCents,
    deliveryDay: row.deliveryDay ?? null,
    currency: 'USD' as const,
    version: row.version,
    expiresAt: row.expiresAt,
    verified: row.verified,
  }));
}

export const getLiveMission = internalQuery({
  args: { missionId: v.id('missions') },
  handler: async (ctx, args) => ctx.db.get(args.missionId),
});

export const listPrivateSessions = internalQuery({
  args: { missionId: v.id('missions') },
  handler: async (ctx, args) =>
    ctx.db.query('privateSessions').withIndex('by_mission', (q) => q.eq('missionId', args.missionId)).collect(),
});

export const getPrivateBySupplier = internalQuery({
  args: {
    missionId: v.id('missions'),
    supplier: v.union(v.literal('Northstar'), v.literal('Paperline'), v.literal('Stockroom')),
  },
  handler: async (ctx, args) =>
    ctx.db
      .query('privateSessions')
      .withIndex('by_mission_supplier', (q) => q.eq('missionId', args.missionId).eq('supplier', args.supplier))
      .unique(),
});

export const getIntervention = internalQuery({
  args: { missionId: v.id('missions') },
  handler: async (ctx, args) =>
    ctx.db.query('interventions').withIndex('by_mission', (q) => q.eq('missionId', args.missionId)).unique(),
});

export const markAgent = internalMutation({
  args: {
    missionId: v.id('missions'),
    supplier: v.union(v.literal('Northstar'), v.literal('Paperline'), v.literal('Stockroom')),
    status: v.string(),
    observedStep: v.string(),
  },
  handler: async (ctx, args) => {
    const agents = await ctx.db.query('agents').withIndex('by_mission', (q) => q.eq('missionId', args.missionId)).collect();
    const agent = agents.find((row) => row.supplier === args.supplier);
    if (!agent) return;
    await ctx.db.patch(agent._id, { status: args.status, observedStep: args.observedStep, updatedAt: Date.now() });
  },
});

export const persistQuote = internalMutation({
  args: {
    missionId: v.id('missions'),
    supplier: v.union(v.literal('Northstar'), v.literal('Paperline'), v.literal('Stockroom')),
    lotId: v.string(),
    stock: v.number(),
    units: v.number(),
    deliveryDay: v.optional(v.string()),
    itemCents: v.number(),
    freightCents: v.union(v.number(), v.null()),
    verified: v.boolean(),
    evidence: v.string(),
  },
  handler: async (ctx, args) => {
    const mission = await ctx.db.get(args.missionId);
    if (!mission || terminal(mission.status)) return;
    const quoteId = await ctx.db.insert('quotes', {
      missionId: args.missionId,
      supplier: args.supplier,
      lotId: args.lotId,
      stock: args.stock,
      units: args.units,
      deliveryDay: args.deliveryDay,
      itemCents: args.itemCents,
      freightCents: args.freightCents,
      totalCents: args.freightCents === null ? null : args.itemCents + args.freightCents,
      currency: 'USD',
      version: 1,
      expiresAt: Date.now() + 60 * 60 * 1000,
      verified: args.verified,
      evidence: args.evidence,
    });
    const agents = await ctx.db.query('agents').withIndex('by_mission', (q) => q.eq('missionId', args.missionId)).collect();
    const agent = agents.find((row) => row.supplier === args.supplier);
    if (agent) {
      await ctx.db.patch(agent._id, {
        status: 'verified',
        observedStep: `${args.supplier} quote persisted`,
        quoteId,
        updatedAt: Date.now(),
      });
    }
    return quoteId;
  },
});

export const pausePaperline = internalMutation({
  args: {
    missionId: v.id('missions'),
    requestRef: v.string(),
    message: v.string(),
  },
  handler: async (ctx, args) => {
    const mission = await ctx.db.get(args.missionId);
    if (!mission || terminal(mission.status)) return;
    const existing = await ctx.db
      .query('interventions')
      .withIndex('by_mission', (q) => q.eq('missionId', args.missionId))
      .unique();
    if (!existing) {
      await ctx.db.insert('interventions', {
        missionId: args.missionId,
        requestRef: args.requestRef,
        reason: args.message,
        thresholdCents: mission.rules.shippingLimitCents,
        feeCents: 11800,
        leaseGeneration: 0,
        requestedAt: Date.now(),
        quoteVersion: 1,
      });
    }
    await ctx.db.patch(args.missionId, { status: 'waiting_for_operator', updatedAt: Date.now() });
    const agents = await ctx.db.query('agents').withIndex('by_mission', (q) => q.eq('missionId', args.missionId)).collect();
    const paperline = agents.find((row) => row.supplier === 'Paperline');
    if (paperline) {
      await ctx.db.patch(paperline._id, {
        status: 'waiting_for_operator',
        observedStep: 'Paused for human shipping approval',
        updatedAt: Date.now(),
      });
    }
  },
});

export async function applyTakeWheel(ctx: { db: any }, missionId: string, operatorId: string) {
  const mission = await ctx.db.get(missionId);
  const intervention = await ctx.db
    .query('interventions')
    .withIndex('by_mission', (q: any) => q.eq('missionId', missionId))
    .unique();
  if (!mission || !intervention) throw new Error('Live intervention missing.');
  if (intervention.ownerLease && intervention.ownerLease !== operatorId) {
    throw new Error('Another operator is controlling this browser.');
  }
  if (mission.status !== 'waiting_for_operator' && !(mission.status === 'human_controlling' && intervention.ownerLease === operatorId)) {
    throw new Error('Takeover is only available while the agent is paused.');
  }
  const generation = intervention.leaseGeneration + (intervention.ownerLease === operatorId ? 0 : 1);
  const now = Date.now();
  await ctx.db.patch(intervention._id, {
    ownerLease: operatorId,
    leaseGeneration: generation,
    leaseExpiresAt: now + LEASE_MS,
    operatorAt: now,
  });
  await ctx.db.patch(missionId, { status: 'human_controlling', updatedAt: now });
  return { leaseGeneration: generation };
}

export async function applyHeartbeat(ctx: { db: any }, missionId: string, operatorId: string) {
  const mission = await ctx.db.get(missionId);
  const intervention = await ctx.db
    .query('interventions')
    .withIndex('by_mission', (q: any) => q.eq('missionId', missionId))
    .unique();
  if (!mission || !intervention) return { ok: false };
  if (mission.status !== 'human_controlling' || intervention.ownerLease !== operatorId) return { ok: false };
  await ctx.db.patch(intervention._id, { leaseExpiresAt: Date.now() + LEASE_MS });
  return { ok: true };
}

export const takeWheelLive = internalMutation({
  args: {
    missionId: v.id('missions'),
    operatorId: v.string(),
  },
  handler: async (ctx, args) => applyTakeWheel(ctx, args.missionId, args.operatorId),
});

export const heartbeatLive = internalMutation({
  args: { missionId: v.id('missions'), operatorId: v.string() },
  handler: async (ctx, args) => applyHeartbeat(ctx, args.missionId, args.operatorId),
});

export const expireLiveLease = internalMutation({
  args: { missionId: v.id('missions') },
  handler: async (ctx, args) => {
    const mission = await ctx.db.get(args.missionId);
    const intervention = await ctx.db
      .query('interventions')
      .withIndex('by_mission', (q) => q.eq('missionId', args.missionId))
      .unique();
    if (!mission || !intervention || mission.status !== 'human_controlling') return;
    if (intervention.leaseExpiresAt && intervention.leaseExpiresAt > Date.now()) return;
    await ctx.db.patch(intervention._id, {
      ownerLease: undefined,
      leaseExpiresAt: undefined,
      leaseGeneration: intervention.leaseGeneration + 1,
    });
    await ctx.db.patch(args.missionId, { status: 'waiting_for_operator', updatedAt: Date.now() });
  },
});

export const recordHandback = internalMutation({
  args: {
    missionId: v.id('missions'),
    operatorId: v.string(),
    decision: v.union(v.literal('approved'), v.literal('rejected')),
  },
  handler: async (ctx, args) => {
    const mission = await ctx.db.get(args.missionId);
    const intervention = await ctx.db
      .query('interventions')
      .withIndex('by_mission', (q) => q.eq('missionId', args.missionId))
      .unique();
    if (!mission || !intervention) throw new Error('Live intervention missing.');
    if (intervention.ownerLease !== args.operatorId) throw new Error('Only the lease holder can hand back.');
    if (mission.status !== 'human_controlling') throw new Error('No active takeover to hand back.');
    const now = Date.now();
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
    return { requestRef: intervention.requestRef, generation: intervention.leaseGeneration + 1 };
  },
});

export const completeLiveFromEvidence = internalMutation({
  args: {
    missionId: v.id('missions'),
    reportRaw: v.any(),
    providerSessionId: v.optional(v.string()),
    taskSessionId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const mission = await ctx.db.get(args.missionId);
    if (!mission || terminal(mission.status)) return { ok: false, reason: 'Run is already terminal.' };
    const cart = await ctx.db
      .query('fixtureCarts')
      .withIndex('by_run_supplier', (q) => q.eq('runId', args.missionId).eq('supplier', 'Paperline'))
      .unique();
    const intervention = await ctx.db
      .query('interventions')
      .withIndex('by_mission', (q) => q.eq('missionId', args.missionId))
      .unique();
    if (!cart) {
      await ctx.db.patch(args.missionId, { status: 'failed', updatedAt: Date.now() });
      return { ok: false, reason: 'Fixture cart missing.' };
    }
    const fixture = {
      cartRef: cart.cartRef,
      shipping: cart.shipping,
      desk: cart.desk ?? null,
      checkCode: cart.checkCode ?? null,
      approved: cart.approved,
      reviewReached: cart.reviewReached,
      phase: cart.phase,
    };
    const decision = intervention?.decision ?? mission.decision;
    if (decision === 'rejected') {
      const verdict = validateDeclinedReview({ fixture, decision: 'rejected' });
      await ctx.db.patch(args.missionId, {
        status: verdict.ok ? 'declined' : 'failed',
        updatedAt: Date.now(),
      });
      return verdict;
    }
    const verdict = validateApprovedReview({
      fixture,
      reportRaw: args.reportRaw,
      providerSessionId: args.providerSessionId,
      taskSessionId: args.taskSessionId,
      expectedCartRef: cart.cartRef,
    });
    if (!verdict.ok) {
      await ctx.db.patch(args.missionId, { status: 'failed', result: { error: verdict.reason }, updatedAt: Date.now() });
      return verdict;
    }
    const quotes = await loadQuotes(ctx, args.missionId);
    const plan = solvePurchasePlan(quotes, {
      demand: mission.rules.demand,
      deadline: asDayName(mission.rules.deadline),
      shippingLimitCents: mission.rules.shippingLimitCents,
      now: Date.now(),
      expressApproved: true,
    });
    await ctx.db.patch(args.missionId, {
      status: 'quote_verified',
      result: { plan, review: verdict.report },
      updatedAt: Date.now(),
    });
    return verdict;
  },
});

export const releaseLiveCapacity = internalMutation({
  args: { missionId: v.id('missions') },
  handler: async (ctx, args) => {
    const cap = await ctx.db.query('capacity').withIndex('by_key', (q) => q.eq('key', 'global')).unique();
    if (!cap || cap.liveAttemptKey !== String(args.missionId)) return { released: false };
    const sessions = await ctx.db
      .query('privateSessions')
      .withIndex('by_mission', (q) => q.eq('missionId', args.missionId))
      .collect();
    await ctx.db.patch(cap._id, {
      liveAttemptKey: undefined,
      activeSessions: Math.max(0, cap.activeSessions - sessions.length),
    });
    for (const session of sessions) {
      await ctx.db.patch(session._id, {
        cleanupState: 'closed',
        readOnlyTokenId: undefined,
        interactiveTokenId: undefined,
        fixtureCapability: undefined,
      });
    }
    return { released: true };
  },
});

export const storeLiveSession = internalMutation({
  args: {
    missionId: v.id('missions'),
    supplier: v.union(v.literal('Northstar'), v.literal('Paperline'), v.literal('Stockroom')),
    providerSessionId: v.optional(v.string()),
    workflowId: v.optional(v.string()),
    readOnlyTokenId: v.optional(v.string()),
    interactiveTokenId: v.optional(v.string()),
    taskStarted: v.optional(v.boolean()),
    cleanupState: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const row = await ctx.db
      .query('privateSessions')
      .withIndex('by_mission_supplier', (q) => q.eq('missionId', args.missionId).eq('supplier', args.supplier))
      .unique();
    if (!row || row.cleanupState === 'closed') return;
    const { missionId, supplier, ...patch } = args;
    void missionId;
    void supplier;
    await ctx.db.patch(row._id, patch);
  },
});

export const markLiveFailed = internalMutation({
  args: { missionId: v.id('missions'), reason: v.string() },
  handler: async (ctx, args) => {
    const mission = await ctx.db.get(args.missionId);
    if (!mission || terminal(mission.status)) return;
    await ctx.db.patch(args.missionId, {
      status: 'failed',
      result: { error: args.reason },
      updatedAt: Date.now(),
    });
  },
});
