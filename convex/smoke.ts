import { allowed, displayState, LEASE_MS, release, terminal, TTL } from './lib/lifecycle';
import { v } from 'convex/values';
import { internal } from './_generated/api';
import { internalMutation, mutation, query } from './_generated/server';
import { envFlag, envInt, randomToken, sha256Hex } from './lib/auth';
import { requireOperatorInvitation } from './lib/operator';
import { validateApprovedReview, validateDeclinedReview } from './lib/review';

const RULES = {
  demand: 100,
  deadline: 'Thursday',
  shippingLimitCents: 10000,
  timezone: 'America/Chicago',
  orderValueCents: 90000,
};

async function requireWorkspace(ctx: { db: any }, credential: string) {
  const credentialHash = await sha256Hex(credential);
  const workspace = await ctx.db
    .query('workspaces')
    .withIndex('by_credential', (q: any) => q.eq('credentialHash', credentialHash))
    .unique();
  if (!workspace) throw new Error('Unknown workspace credential.');
  return workspace;
}

async function loadSmoke(ctx: { db: any }, missionId: string) {
  return await ctx.db
    .query('smokeRuns')
    .withIndex('by_mission', (q: any) => q.eq('missionId', missionId))
    .unique();
}

export const ensureWorkspace = mutation({
  args: { credential: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const credential = args.credential || randomToken();
    const credentialHash = await sha256Hex(credential);
    const existing = await ctx.db
      .query('workspaces')
      .withIndex('by_credential', (q) => q.eq('credentialHash', credentialHash))
      .unique();
    if (!existing) {
      await ctx.db.insert('workspaces', { credentialHash, createdAt: Date.now() });
    }
    return { credential };
  },
});

export const getSmoke = query({
  args: { credential: v.string(), missionId: v.id('missions'), operatorId: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const workspace = await requireWorkspace(ctx, args.credential);
    const mission = await ctx.db.get(args.missionId);
    if (!mission || mission.workspaceId !== workspace._id) throw new Error('Mission not found.');
    const smoke = await loadSmoke(ctx, args.missionId);
    if (!smoke) return null;
    const leaseHolder = !!args.operatorId && smoke.operatorLease === args.operatorId;
    return {
      missionId: mission._id,
      status: smoke.status,
      displayState: displayState(smoke.status),
      deadlineAt: mission.deadlineAt,
      cartRef: smoke.cartRef,
      interventionMessage: smoke.interventionMessage ?? null,
      requestRef: smoke.requestRef ?? null,
      watchUrl: smoke.watchUrl ?? null,
      controlUrl: leaseHolder ? smoke.controlUrl ?? null : null,
      leaseGeneration: smoke.leaseGeneration,
      leaseExpiresAt: smoke.leaseExpiresAt ?? null,
      review: smoke.review ?? null,
      gate: smoke.gate ?? null,
      decision: smoke.decision ?? null,
    };
  },
});

export const startSmoke = mutation({
  args: {
    credential: v.string(),
    invitation: v.string(),
    actionId: v.string(),
    confirm: v.literal('START_LIVE_TEST'),
  },
  handler: async (ctx, args) => {
    if (!envFlag('PITSTOP_SMOKE_ENABLED')) {
      throw new Error('Smoke starts are disabled. Set PITSTOP_SMOKE_ENABLED=true on the Convex deployment.');
    }
    await requireOperatorInvitation(args.invitation);
    if (!args.actionId.trim()) throw new Error('Start requires an explicit action id.');
    const workspace = await requireWorkspace(ctx, args.credential);

    const existingAction = await ctx.db
      .query('startActions')
      .withIndex('by_action', (q) => q.eq('actionId', args.actionId))
      .unique();
    if (existingAction) {
      if (existingAction.workspaceId !== workspace._id) {
        throw new Error('That start action belongs to another workspace.');
      }
      const smoke = await loadSmoke(ctx, existingAction.missionId);
      return { missionId: existingAction.missionId, cartRef: smoke?.cartRef ?? '', reused: true };
    }

    const dayStamp = new Date().toISOString().slice(0, 10);
    let capacity = await ctx.db
      .query('capacity')
      .withIndex('by_key', (q) => q.eq('key', 'global'))
      .unique();
    if (!capacity) {
      const id = await ctx.db.insert('capacity', {
        key: 'global',
        activeSessions: 0,
        dailyStarts: 0,
        dayStamp,
      });
      capacity = await ctx.db.get(id);
    }
    if (!capacity) throw new Error('Capacity record missing.');
    if (capacity.dayStamp !== dayStamp) {
      await ctx.db.patch(capacity._id, { dayStamp, dailyStarts: 0 });
      capacity = { ...capacity, dayStamp, dailyStarts: 0 };
    }
    if (capacity.smokeAttemptKey) {
      throw new Error('A smoke attempt is already reserved. No automatic paid rerun.');
    }
    if (capacity.activeSessions >= envInt('PITSTOP_MAX_SESSIONS', 3)) {
      throw new Error('Session capacity is full.');
    }
    if (capacity.dailyStarts >= envInt('PITSTOP_DAILY_START_LIMIT', 12)) {
      throw new Error('Daily browser start limit reached.');
    }

    const now = Date.now();
    const cartRef = `PL-${randomToken(3).toUpperCase()}`;
    const capability = randomToken(18);
    const capabilityHash = await sha256Hex(capability);
    const missionId = await ctx.db.insert('missions', {
      workspaceId: workspace._id,
      ownerKey: args.credential.slice(0, 8),
      scenarioVersion: 'paperline-handoff-v2',
      mode: 'smoke',
      status: 'reserved',
      rules: RULES,
      createdAt: now,
      updatedAt: now,
      deadlineAt: now + TTL,
    });
    await ctx.db.insert('fixtureCarts', {
      runId: missionId,
      supplier: 'Paperline',
      cartRef,
      capabilityHash,
      phase: 'agent_running',
      leaseGeneration: 0,
      lotId: '50-lot',
      shipping: 'standard',
      approved: false,
      reviewReached: false,
      updatedAt: now,
    });
    await ctx.db.insert('smokeRuns', {
      workspaceId: workspace._id,
      missionId,
      actionId: args.actionId,
      status: 'reserved',
      cartRef,
      leaseGeneration: 0,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.insert('privateSessions', {
      missionId,
      supplier: 'Paperline',
      taskStarted: false,
      cleanupState: 'reserved',
      cleanupAttempts: 0,
      idempotencyKey: `smoke-${missionId}`,
      expiresAt: now + TTL,
      fixtureCapability: capability,
    });
    await ctx.db.insert('startActions', {
      actionId: args.actionId,
      workspaceId: workspace._id,
      missionId,
      createdAt: now,
    });
    await ctx.db.patch(capacity._id, {
      activeSessions: capacity.activeSessions + 1,
      dailyStarts: capacity.dailyStarts + 1,
      smokeAttemptKey: String(missionId),
      lastActionId: args.actionId,
    });
    await ctx.scheduler.runAfter(0, internal.smokeNode.provisionSmoke, { missionId });
    await ctx.scheduler.runAt(now + TTL, internal.smokeNode.watchdog, { missionId });
    return { missionId, cartRef, reused: false };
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
    const smoke = await loadSmoke(ctx, args.missionId);
    if (!smoke || smoke.workspaceId !== workspace._id) throw new Error('Smoke run not found.');
    if (smoke.operatorLease && smoke.operatorLease !== args.operatorId) {
      throw new Error('Another operator is controlling this browser.');
    }
    if (smoke.status !== 'waiting_for_operator' && !(smoke.status === 'human_controlling' && smoke.operatorLease === args.operatorId)) {
      throw new Error('Takeover is only available while the agent is paused.');
    }
    const generation = smoke.leaseGeneration + (smoke.operatorLease === args.operatorId ? 0 : 1);
    const now = Date.now();
    await ctx.db.patch(smoke._id, {
      operatorLease: args.operatorId,
      leaseGeneration: generation,
      leaseExpiresAt: now + LEASE_MS,
      status: 'human_controlling',
      updatedAt: now,
    });
    await ctx.db.patch(args.missionId, { status: 'human_controlling', updatedAt: now });
    const cart = await ctx.db
      .query('fixtureCarts')
      .withIndex('by_run_supplier', (q) => q.eq('runId', args.missionId).eq('supplier', 'Paperline'))
      .unique();
    if (cart) {
      await ctx.db.patch(cart._id, {
        phase: 'human_controlling',
        leaseGeneration: generation,
        updatedAt: now,
      });
    }
    await ctx.scheduler.runAfter(0, internal.smokeNode.issueInteractiveView, {
      missionId: args.missionId,
      operatorId: args.operatorId,
      generation,
    });
    return { leaseGeneration: generation };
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
    const smoke = await loadSmoke(ctx, args.missionId);
    if (!smoke || smoke.workspaceId !== workspace._id) return { ok: false };
    if (smoke.status !== 'human_controlling' || smoke.operatorLease !== args.operatorId) return { ok: false };
    await ctx.db.patch(smoke._id, { leaseExpiresAt: Date.now() + LEASE_MS, updatedAt: Date.now() });
    return { ok: true };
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
    const smoke = await loadSmoke(ctx, args.missionId);
    if (!smoke || smoke.workspaceId !== workspace._id) throw new Error('Smoke run not found.');
    if (smoke.operatorLease !== args.operatorId) throw new Error('Only the lease holder can hand back.');
    if (smoke.status !== 'human_controlling') throw new Error('No active takeover to hand back.');
    const cart = await ctx.db
      .query('fixtureCarts')
      .withIndex('by_run_supplier', (q) => q.eq('runId', args.missionId).eq('supplier', 'Paperline'))
      .unique();
    if (!cart) throw new Error('Cart missing.');
    if (args.decision === 'approved') {
      if (cart.shipping !== 'express' || !cart.desk || !cart.checkCode) {
        throw new Error('Choose Express and a receiving desk in the live browser before approving.');
      }
    }
    const now = Date.now();
    await ctx.db.patch(cart._id, {
      approved: args.decision === 'approved',
      phase: args.decision === 'approved' ? 'returning_control' : 'declined',
      leaseGeneration: smoke.leaseGeneration + 1,
      updatedAt: now,
    });
    await ctx.db.patch(smoke._id, {
      status: 'returning_control',
      decision: args.decision,
      controlUrl: undefined,
      operatorLease: undefined,
      leaseExpiresAt: undefined,
      leaseGeneration: smoke.leaseGeneration + 1,
      updatedAt: now,
    });
    await ctx.db.patch(args.missionId, { status: 'returning_control', updatedAt: now });
    await ctx.scheduler.runAfter(0, internal.smokeNode.finishHandback, {
      missionId: args.missionId,
      decision: args.decision,
      generation: smoke.leaseGeneration + 1,
    });
    return { ok: true };
  },
});

export const markSmoke = internalMutation({
  args: {
    missionId: v.id('missions'),
    patch: v.any(),
    expectedGeneration: v.optional(v.number()),
    expectedOperator: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const smoke = await loadSmoke(ctx, args.missionId);
    if (!smoke) return;
    if (args.expectedGeneration !== undefined && smoke.leaseGeneration !== args.expectedGeneration) return;
    if (args.expectedOperator !== undefined && smoke.operatorLease !== args.expectedOperator) return;
    const next = args.patch.status ?? smoke.status;
    if (args.patch.status && !allowed(smoke.status, next)) return;
    const now = Date.now();
    await ctx.db.patch(smoke._id, {
      ...args.patch,
      updatedAt: now,
      ...(terminal(next) ? { watchUrl: undefined, controlUrl: undefined, operatorLease: undefined, leaseExpiresAt: undefined } : {}),
    });
    if (args.patch.status) {
      await ctx.db.patch(args.missionId, { status: next, updatedAt: now });
    }
    if (args.patch.status && terminal(next) && !terminal(smoke.status)) {
      await ctx.scheduler.runAfter(0, internal.smokeNode.cleanupSmoke, { missionId: args.missionId, attempt: 0 });
    }
  },
});

export const storePrivateSession = internalMutation({
  args: {
    missionId: v.id('missions'),
    providerSessionId: v.optional(v.string()),
    workflowId: v.optional(v.string()),
    readOnlyTokenId: v.optional(v.string()),
    interactiveTokenId: v.optional(v.string()),
    taskStarted: v.optional(v.boolean()),
    cleanupState: v.optional(v.string()),
    cleanupAttempts: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const row = await ctx.db
      .query('privateSessions')
      .withIndex('by_mission', (q) => q.eq('missionId', args.missionId))
      .unique();
    if (!row || row.cleanupState === 'closed') return;
    const { missionId, ...patch } = args;
    void missionId;
    await ctx.db.patch(row._id, patch);
  },
});

export const expireLease = internalMutation({
  args: { missionId: v.id('missions') },
  handler: async (ctx, args) => {
    const smoke = await loadSmoke(ctx, args.missionId);
    if (!smoke || smoke.status !== 'human_controlling') return;
    if (!smoke.leaseExpiresAt || smoke.leaseExpiresAt > Date.now()) return;
    const now = Date.now();
    await ctx.db.patch(smoke._id, {
      status: 'waiting_for_operator',
      operatorLease: undefined,
      controlUrl: undefined,
      leaseExpiresAt: undefined,
      leaseGeneration: smoke.leaseGeneration + 1,
      updatedAt: now,
    });
    await ctx.db.patch(args.missionId, { status: 'waiting_for_operator', updatedAt: now });
    const cart = await ctx.db
      .query('fixtureCarts')
      .withIndex('by_run_supplier', (q) => q.eq('runId', args.missionId).eq('supplier', 'Paperline'))
      .unique();
    if (cart) {
      await ctx.db.patch(cart._id, { phase: 'waiting_for_operator', updatedAt: now });
    }
    await ctx.scheduler.runAfter(0, internal.smokeNode.revokeInteractive, { missionId: args.missionId });
  },
});

export const completeFromEvidence = internalMutation({
  args: {
    missionId: v.id('missions'),
    reportRaw: v.any(),
    providerSessionId: v.optional(v.string()),
    taskSessionId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const smoke = await loadSmoke(ctx, args.missionId);
    if (!smoke || terminal(smoke.status)) return { ok: false, reason: 'Run is already terminal.' };
    const cart = await ctx.db
      .query('fixtureCarts')
      .withIndex('by_run_supplier', (q) => q.eq('runId', args.missionId).eq('supplier', 'Paperline'))
      .unique();
    if (!cart) {
      await ctx.db.patch(smoke._id, {
        status: 'failed',
        gate: { review: 'FAIL', error: 'Fixture cart missing.' },
        updatedAt: Date.now(),
      });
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
    if (smoke.decision === 'rejected') {
      const verdict = validateDeclinedReview({ fixture, decision: 'rejected' });
      const now = Date.now();
      await ctx.db.patch(smoke._id, {
        status: verdict.ok ? 'declined' : 'failed',
        review: { agentReport: typeof args.reportRaw === 'string' ? args.reportRaw : JSON.stringify(args.reportRaw ?? '') },
        gate: { review: verdict.ok ? 'PASS' : 'FAIL', error: verdict.ok ? undefined : verdict.reason },
        watchUrl: undefined,
        controlUrl: undefined,
        updatedAt: now,
      });
      await ctx.db.patch(args.missionId, { status: verdict.ok ? 'declined' : 'failed', updatedAt: now });
      await ctx.scheduler.runAfter(0, internal.smokeNode.cleanupSmoke, { missionId: args.missionId, attempt: 0 });
      return verdict;
    }
    const verdict = validateApprovedReview({
      fixture,
      reportRaw: args.reportRaw,
      providerSessionId: args.providerSessionId,
      taskSessionId: args.taskSessionId,
      expectedCartRef: smoke.cartRef,
    });
    const now = Date.now();
    if (!verdict.ok) {
      await ctx.db.patch(smoke._id, {
        status: 'failed',
        review: { agentReport: typeof args.reportRaw === 'string' ? args.reportRaw : JSON.stringify(args.reportRaw ?? '') },
        gate: { review: 'FAIL', error: verdict.reason },
        watchUrl: undefined,
        controlUrl: undefined,
        updatedAt: now,
      });
      await ctx.db.patch(args.missionId, { status: 'failed', updatedAt: now });
      await ctx.scheduler.runAfter(0, internal.smokeNode.cleanupSmoke, { missionId: args.missionId, attempt: 0 });
      return verdict;
    }
    await ctx.db.patch(smoke._id, {
      status: 'quote_verified',
      review: {
        desk: verdict.report.desk,
        checkCode: verdict.report.checkCode,
        cartRef: verdict.report.cartRef,
        method: verdict.report.method,
        arrival: verdict.report.arrival,
        total: String(verdict.report.totalCents),
        agentReport: typeof args.reportRaw === 'string' ? args.reportRaw : JSON.stringify(args.reportRaw ?? ''),
      },
      gate: { review: 'PASS' },
      watchUrl: undefined,
      controlUrl: undefined,
      updatedAt: now,
    });
    await ctx.db.patch(args.missionId, { status: 'quote_verified', updatedAt: now });
    await ctx.scheduler.runAfter(0, internal.smokeNode.cleanupSmoke, { missionId: args.missionId, attempt: 0 });
    return verdict;
  },
});

export const readiness = query({
  args: { credential: v.string() },
  handler: async (ctx, args) => {
    const workspace = await requireWorkspace(ctx, args.credential);
    const cap = await ctx.db.query('capacity').withIndex('by_key', (q) => q.eq('key', 'global')).unique();
    const latest = await ctx.db
      .query('smokeRuns')
      .withIndex('by_workspace', (q) => q.eq('workspaceId', workspace._id))
      .order('desc')
      .first();
    const gate = await ctx.db.query('liveGates').withIndex('by_key', (q) => q.eq('key', 'smoke')).unique();
    return {
      latest: latest?.missionId ?? null,
      retry: !!latest,
      ready:
        !cap?.smokeAttemptKey &&
        envFlag('PITSTOP_SMOKE_ENABLED') &&
        !!process.env.ANCHORBROWSER_API_KEY &&
        !!process.env.PITSTOP_OPERATOR_INVITE_HASH,
      invitationConfigured: !!process.env.PITSTOP_OPERATOR_INVITE_HASH,
      liveUnlocked: !!gate?.passed,
      operatorHint: 'Enter the local operator invitation. It is not bundled into this page.',
    };
  },
});

export const finalize = internalMutation({
  args: { missionId: v.id('missions'), confirmed: v.optional(v.boolean()) },
  handler: async (ctx, { missionId, confirmed }) => {
    const priv = await ctx.db.query('privateSessions').withIndex('by_mission', (q) => q.eq('missionId', missionId)).unique();
    const run = await loadSmoke(ctx, missionId);
    const mission = await ctx.db.get(missionId);
    if (!priv || !run || mission?.mode !== 'smoke' || !terminal(run.status)) throw new Error('Not terminal');
    if (!confirmed && priv.cleanupState !== 'closed') throw new Error('Missing prior closure evidence');
    const cap = await ctx.db.query('capacity').withIndex('by_key', (q) => q.eq('key', 'global')).unique();
    const patch = cap && release(cap, missionId);
    if (cap && patch) await ctx.db.patch(cap._id, patch);
    await ctx.db.patch(priv._id, {
      cleanupState: 'closed',
      readOnlyTokenId: undefined,
      interactiveTokenId: undefined,
      fixtureCapability: undefined,
    });
    await ctx.db.patch(run._id, { watchUrl: undefined, controlUrl: undefined, operatorLease: undefined, leaseExpiresAt: undefined });
    await ctx.db.patch(missionId, { status: run.status, updatedAt: run.updatedAt });
    return { released: !!patch, status: run.status };
  },
});
