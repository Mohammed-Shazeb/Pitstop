import { v } from 'convex/values';
import { internal } from './_generated/api';
import { internalMutation, mutation, query } from './_generated/server';
import { randomToken, sha256Hex } from './lib/auth';
import { asDayName, catalogQuotes, clampShippingLimitCents, quotesForSupplier } from './lib/catalog';
import { LEASE_MS } from './lib/lifecycle';
import { solvePurchasePlan, type QuoteEvidence } from './lib/optimize';
import { requireWorkspace } from './lib/workspace';

const STEP_MS = 350;
const DEMO_TTL_MS = 30 * 60 * 1000;

async function appendEvent(
  ctx: { db: any },
  missionId: string,
  actor: string,
  type: string,
  payload: string,
) {
  const last = await ctx.db
    .query('events')
    .withIndex('by_mission_seq', (q: any) => q.eq('missionId', missionId))
    .order('desc')
    .first();
  await ctx.db.insert('events', {
    missionId,
    seq: (last?.seq ?? 0) + 1,
    at: Date.now(),
    actor,
    type,
    payload,
  });
}

async function loadQuotes(ctx: { db: any }, missionId: string): Promise<QuoteEvidence[]> {
  const rows = await ctx.db
    .query('quotes')
    .withIndex('by_mission', (q: any) => q.eq('missionId', missionId))
    .collect();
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

async function insertQuote(ctx: { db: any }, missionId: string, quote: QuoteEvidence) {
  return await ctx.db.insert('quotes', {
    missionId,
    supplier: quote.supplier,
    lotId: quote.lotId,
    stock: quote.stock,
    units: quote.units,
    deliveryDay: quote.deliveryDay ?? undefined,
    itemCents: quote.itemCents,
    freightCents: quote.freightCents,
    totalCents: quote.freightCents === null ? null : quote.itemCents + quote.freightCents,
    currency: 'USD',
    version: quote.version,
    expiresAt: quote.expiresAt,
    verified: quote.verified,
    evidence: `fixture:${quote.supplier}:${quote.lotId}`,
  });
}

async function patchAgent(
  ctx: { db: any },
  missionId: string,
  supplier: QuoteEvidence['supplier'],
  patch: Record<string, unknown>,
) {
  const agent = await ctx.db
    .query('agents')
    .withIndex('by_mission', (q: any) => q.eq('missionId', missionId))
    .collect()
    .then((rows: any[]) => rows.find((row) => row.supplier === supplier));
  if (agent) await ctx.db.patch(agent._id, { ...patch, updatedAt: Date.now() });
}

async function finalizeMission(
  ctx: { db: any },
  mission: any,
  decision: 'approved' | 'rejected' | 'human_takeover' | 'auto_passed',
) {
  const quotes = await loadQuotes(ctx, mission._id);
  const solverQuotes = quotes.filter((quote) => quote.lotId !== '50-lot-standard' || decision === 'rejected');
  const expressApproved = decision === 'approved' || decision === 'human_takeover' || decision === 'auto_passed';
  const plan = solvePurchasePlan(solverQuotes, {
    demand: mission.rules.demand,
    deadline: asDayName(mission.rules.deadline),
    shippingLimitCents: mission.rules.shippingLimitCents,
    now: Date.now(),
    expressApproved,
  });
  const now = Date.now();
  const status = decision === 'rejected' ? 'declined' : 'quote_verified';
  await ctx.db.patch(mission._id, {
    status,
    decision,
    result: {
      plan,
      totalCents: plan.totalCents,
      savingsCents: plan.potentialSavingsCents,
      fallbackCents: plan.singleSupplierAlternativeCents,
      savingsRatio:
        plan.singleSupplierAlternativeCents && plan.potentialSavingsCents
          ? plan.potentialSavingsCents / plan.singleSupplierAlternativeCents
          : 0,
    },
    updatedAt: now,
  });
  const intervention = await ctx.db
    .query('interventions')
    .withIndex('by_mission', (q: any) => q.eq('missionId', mission._id))
    .unique();
  if (intervention && !intervention.resolvedAt) {
    await ctx.db.patch(intervention._id, {
      decision: decision === 'rejected' ? 'rejected' : 'approved',
      resolvedAt: now,
      ownerLease: undefined,
      leaseExpiresAt: undefined,
    });
  }
  await appendEvent(
    ctx,
    mission._id,
    'PitStop',
    'plan',
    `Verified plan ${plan.totalCents ?? 'none'} cents · decision ${decision}`,
  );
  return plan;
}

export const health = query({
  args: {},
  handler: async () => ({ ok: true, service: 'pitstop-demo', mode: 'simulated-persisted' }),
});

export const ensureWorkspace = mutation({
  args: { credential: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const credential = args.credential || randomToken();
    const credentialHash = await sha256Hex(credential);
    const existing = await ctx.db
      .query('workspaces')
      .withIndex('by_credential', (q) => q.eq('credentialHash', credentialHash))
      .unique();
    let workspaceId = existing?._id;
    if (!workspaceId) {
      workspaceId = await ctx.db.insert('workspaces', { credentialHash, createdAt: Date.now() });
    }
    const settings = await ctx.db
      .query('workspaceSettings')
      .withIndex('by_workspace', (q) => q.eq('workspaceId', workspaceId))
      .unique();
    if (!settings) {
      await ctx.db.insert('workspaceSettings', {
        workspaceId,
        workspaceName: 'Studio Supply Co.',
        shippingLimitCents: 10000,
        deadline: 'Thursday',
        updatedAt: Date.now(),
      });
    }
    return { credential };
  },
});

export const getSettings = query({
  args: { credential: v.string() },
  handler: async (ctx, args) => {
    const workspace = await requireWorkspace(ctx, args.credential);
    const settings = await ctx.db
      .query('workspaceSettings')
      .withIndex('by_workspace', (q) => q.eq('workspaceId', workspace._id))
      .unique();
    return (
      settings ?? {
        workspaceName: 'Studio Supply Co.',
        shippingLimitCents: 10000,
        deadline: 'Thursday',
      }
    );
  },
});

export const saveSettings = mutation({
  args: {
    credential: v.string(),
    workspaceName: v.optional(v.string()),
    shippingLimitCents: v.number(),
    deadline: v.string(),
  },
  handler: async (ctx, args) => {
    const workspace = await requireWorkspace(ctx, args.credential);
    const shippingLimitCents = clampShippingLimitCents(args.shippingLimitCents);
    const deadline = asDayName(args.deadline);
    const existing = await ctx.db
      .query('workspaceSettings')
      .withIndex('by_workspace', (q) => q.eq('workspaceId', workspace._id))
      .unique();
    const patch = {
      workspaceName: args.workspaceName?.trim() || 'Studio Supply Co.',
      shippingLimitCents,
      deadline,
      updatedAt: Date.now(),
    };
    if (existing) await ctx.db.patch(existing._id, patch);
    else await ctx.db.insert('workspaceSettings', { workspaceId: workspace._id, ...patch });
    return patch;
  },
});

export const startDemoMission = mutation({
  args: {
    credential: v.string(),
    shippingLimitCents: v.optional(v.number()),
    deadline: v.optional(v.string()),
    scenario: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const workspace = await requireWorkspace(ctx, args.credential);
    const settings = await ctx.db
      .query('workspaceSettings')
      .withIndex('by_workspace', (q) => q.eq('workspaceId', workspace._id))
      .unique();
    const shippingLimitCents = clampShippingLimitCents(
      args.shippingLimitCents ?? settings?.shippingLimitCents ?? 10000,
    );
    const deadline = asDayName(args.deadline ?? settings?.deadline ?? 'Thursday');
    const now = Date.now();
    const missionId = await ctx.db.insert('missions', {
      workspaceId: workspace._id,
      ownerKey: args.credential.slice(0, 8),
      scenarioVersion: 'supplier-rescue-v3',
      mode: 'simulation',
      status: 'investigating',
      rules: {
        demand: 100,
        deadline,
        shippingLimitCents,
        timezone: 'America/Chicago',
        orderValueCents: 90000,
      },
      createdAt: now,
      updatedAt: now,
      deadlineAt: now + DEMO_TTL_MS,
      scenario: args.scenario ?? 'custom',
    });
    for (const supplier of ['Northstar', 'Paperline', 'Stockroom'] as const) {
      await ctx.db.insert('agents', {
        missionId,
        supplier,
        status: 'investigating',
        observedStep: 'Opening supplier fixture',
        attemptGeneration: 1,
        updatedAt: now,
      });
    }
    await appendEvent(ctx, missionId, 'PitStop', 'dispatch', 'Dispatched 3 simulated fixture agents.');
    await ctx.scheduler.runAfter(STEP_MS, internal.demo.stepDemo, { missionId, step: 1 });
    return { missionId };
  },
});

export const stepDemo = internalMutation({
  args: { missionId: v.id('missions'), step: v.number() },
  handler: async (ctx, args) => {
    const mission = await ctx.db.get(args.missionId);
    if (!mission || mission.mode !== 'simulation') return;
    if (mission.status !== 'investigating') return;
    const now = Date.now();

    if (args.step === 1) {
      const quotes = quotesForSupplier('Northstar', now);
      for (const quote of quotes) {
        const quoteId = await insertQuote(ctx, mission._id, quote);
        await patchAgent(ctx, mission._id, 'Northstar', {
          status: quote.deliveryDay === 'Friday' && mission.rules.deadline === 'Thursday' ? 'late' : 'verified',
          observedStep: 'Northstar quote verified from fixture catalog',
          quoteId,
        });
      }
      await appendEvent(ctx, mission._id, 'Agent 01', 'quote', 'Northstar verified $142 Friday delivery.');
      await ctx.scheduler.runAfter(STEP_MS, internal.demo.stepDemo, { missionId: mission._id, step: 2 });
      return;
    }

    if (args.step === 2) {
      const quotes = quotesForSupplier('Stockroom', now);
      for (const quote of quotes) {
        const quoteId = await insertQuote(ctx, mission._id, quote);
        await patchAgent(ctx, mission._id, 'Stockroom', {
          status: 'verified',
          observedStep: 'Stockroom quote verified from fixture catalog',
          quoteId,
        });
      }
      await appendEvent(ctx, mission._id, 'Agent 03', 'quote', 'Stockroom verified 50 units for $40 Thursday.');
      await ctx.scheduler.runAfter(STEP_MS, internal.demo.stepDemo, { missionId: mission._id, step: 3 });
      return;
    }

    if (args.step === 3) {
      const quotes = quotesForSupplier('Paperline', now);
      let expressId;
      for (const quote of quotes) {
        const quoteId = await insertQuote(ctx, mission._id, quote);
        if (quote.lotId === '50-lot') expressId = quoteId;
      }
      const expressFee = 11800;
      const needsThursdayExpress = mission.rules.deadline !== 'Friday';
      if (needsThursdayExpress && expressFee > mission.rules.shippingLimitCents) {
        await patchAgent(ctx, mission._id, 'Paperline', {
          status: 'waiting_for_operator',
          observedStep: `Paused — $118 shipping exceeds $${mission.rules.shippingLimitCents / 100} limit`,
          quoteId: expressId,
        });
        await ctx.db.insert('interventions', {
          missionId: mission._id,
          requestRef: `demo-${mission._id}`,
          reason: `Express shipping costs $118, exceeding the $${mission.rules.shippingLimitCents / 100} approval rule.`,
          thresholdCents: mission.rules.shippingLimitCents,
          feeCents: expressFee,
          leaseGeneration: 0,
          requestedAt: now,
          quoteVersion: 1,
        });
        await ctx.db.patch(mission._id, { status: 'waiting_for_operator', updatedAt: now });
        await appendEvent(
          ctx,
          mission._id,
          'Agent 02',
          'intervention',
          'Paperline paused for human approval. Northstar and Stockroom quotes remain persisted.',
        );
        return;
      }
      await patchAgent(ctx, mission._id, 'Paperline', {
        status: 'verified',
        observedStep: 'Express shipping auto-passed the approval rule',
        quoteId: expressId,
      });
      await appendEvent(ctx, mission._id, 'Agent 02', 'quote', 'Paperline $118 express auto-passed the shipping rule.');
      await finalizeMission(ctx, { ...mission, status: 'investigating' }, 'auto_passed');
    }
  },
});

export const decideDemo = mutation({
  args: {
    credential: v.string(),
    missionId: v.id('missions'),
    decision: v.union(v.literal('approved'), v.literal('rejected'), v.literal('human_takeover')),
  },
  handler: async (ctx, args) => {
    const workspace = await requireWorkspace(ctx, args.credential);
    const mission = await ctx.db.get(args.missionId);
    if (!mission || mission.workspaceId !== workspace._id) throw new Error('Mission not found.');
    if (mission.status !== 'waiting_for_operator' && mission.status !== 'human_controlling') {
      throw new Error('No pending demo intervention.');
    }
    const plan = await finalizeMission(ctx, mission, args.decision);
    await patchAgent(ctx, mission._id, 'Paperline', {
      status: args.decision === 'rejected' ? 'declined' : 'verified',
      observedStep: args.decision === 'rejected' ? 'Express fee rejected' : 'Human decision recorded',
    });
    return { plan };
  },
});

export const takeWheelDemo = mutation({
  args: {
    credential: v.string(),
    missionId: v.id('missions'),
    operatorId: v.string(),
  },
  handler: async (ctx, args) => {
    const workspace = await requireWorkspace(ctx, args.credential);
    const mission = await ctx.db.get(args.missionId);
    if (!mission || mission.workspaceId !== workspace._id) throw new Error('Mission not found.');
    const intervention = await ctx.db
      .query('interventions')
      .withIndex('by_mission', (q) => q.eq('missionId', mission._id))
      .unique();
    if (!intervention) throw new Error('No intervention to control.');
    if (intervention.ownerLease && intervention.ownerLease !== args.operatorId) {
      throw new Error('Another operator is controlling this browser.');
    }
    if (mission.status !== 'waiting_for_operator' && !(mission.status === 'human_controlling' && intervention.ownerLease === args.operatorId)) {
      throw new Error('Takeover is only available while the agent is paused.');
    }
    const generation = intervention.leaseGeneration + (intervention.ownerLease === args.operatorId ? 0 : 1);
    const now = Date.now();
    await ctx.db.patch(intervention._id, {
      ownerLease: args.operatorId,
      leaseGeneration: generation,
      leaseExpiresAt: now + LEASE_MS,
      operatorAt: now,
    });
    await ctx.db.patch(mission._id, {
      status: 'human_controlling',
      decision: 'human_takeover',
      updatedAt: now,
    });
    await ctx.scheduler.runAfter(LEASE_MS, internal.demo.expireDemoLease, {
      missionId: mission._id,
      generation,
    });
    return { leaseGeneration: generation };
  },
});

export const heartbeatDemo = mutation({
  args: {
    credential: v.string(),
    missionId: v.id('missions'),
    operatorId: v.string(),
  },
  handler: async (ctx, args) => {
    const workspace = await requireWorkspace(ctx, args.credential);
    const mission = await ctx.db.get(args.missionId);
    if (!mission || mission.workspaceId !== workspace._id) return { ok: false };
    const intervention = await ctx.db
      .query('interventions')
      .withIndex('by_mission', (q) => q.eq('missionId', mission._id))
      .unique();
    if (!intervention || mission.status !== 'human_controlling' || intervention.ownerLease !== args.operatorId) {
      return { ok: false };
    }
    await ctx.db.patch(intervention._id, { leaseExpiresAt: Date.now() + LEASE_MS });
    return { ok: true };
  },
});

export const expireDemoLease = internalMutation({
  args: { missionId: v.id('missions'), generation: v.number() },
  handler: async (ctx, args) => {
    const mission = await ctx.db.get(args.missionId);
    if (!mission || mission.status !== 'human_controlling') return;
    const intervention = await ctx.db
      .query('interventions')
      .withIndex('by_mission', (q) => q.eq('missionId', args.missionId))
      .unique();
    if (!intervention || intervention.leaseGeneration !== args.generation) return;
    if (intervention.leaseExpiresAt && intervention.leaseExpiresAt > Date.now()) {
      await ctx.scheduler.runAfter(intervention.leaseExpiresAt - Date.now(), internal.demo.expireDemoLease, args);
      return;
    }
    const now = Date.now();
    await ctx.db.patch(intervention._id, {
      ownerLease: undefined,
      leaseExpiresAt: undefined,
      leaseGeneration: intervention.leaseGeneration + 1,
    });
    await ctx.db.patch(mission._id, { status: 'waiting_for_operator', updatedAt: now });
  },
});

export const getDashboard = query({
  args: { credential: v.string(), missionId: v.optional(v.id('missions')) },
  handler: async (ctx, args) => {
    const workspace = await requireWorkspace(ctx, args.credential);
    const mission = args.missionId
      ? await ctx.db.get(args.missionId)
      : await ctx.db
          .query('missions')
          .withIndex('by_workspace', (q) => q.eq('workspaceId', workspace._id))
          .order('desc')
          .first();
    if (!mission || mission.workspaceId !== workspace._id) {
      return { mission: null, agents: [], quotes: [], intervention: null, events: [] };
    }
    const [agents, quotes, intervention, events] = await Promise.all([
      ctx.db.query('agents').withIndex('by_mission', (q) => q.eq('missionId', mission._id)).collect(),
      ctx.db.query('quotes').withIndex('by_mission', (q) => q.eq('missionId', mission._id)).collect(),
      ctx.db.query('interventions').withIndex('by_mission', (q) => q.eq('missionId', mission._id)).unique(),
      ctx.db.query('events').withIndex('by_mission_seq', (q) => q.eq('missionId', mission._id)).collect(),
    ]);
    return { mission, agents, quotes, intervention, events };
  },
});

export const listMissions = query({
  args: { credential: v.string() },
  handler: async (ctx, args) => {
    const workspace = await requireWorkspace(ctx, args.credential);
    const missions = await ctx.db
      .query('missions')
      .withIndex('by_workspace', (q) => q.eq('workspaceId', workspace._id))
      .order('desc')
      .take(25);
    return missions.filter((mission) => mission.mode === 'simulation' || mission.mode === 'live');
  },
});

export const getInspector = query({
  args: { credential: v.string(), missionId: v.optional(v.id('missions')) },
  handler: async (ctx, args) => {
    const workspace = await requireWorkspace(ctx, args.credential);
    const dashboard = args.missionId ? await ctx.db.get(args.missionId) : null;
    const mission =
      dashboard && dashboard.workspaceId === workspace._id
        ? dashboard
        : await ctx.db
            .query('missions')
            .withIndex('by_workspace', (q) => q.eq('workspaceId', workspace._id))
            .order('desc')
            .first();
    const counts = {
      missions: (await ctx.db.query('missions').withIndex('by_workspace', (q) => q.eq('workspaceId', workspace._id)).collect()).length,
      agents: mission
        ? (await ctx.db.query('agents').withIndex('by_mission', (q) => q.eq('missionId', mission._id)).collect()).length
        : 0,
      quotes: mission
        ? (await ctx.db.query('quotes').withIndex('by_mission', (q) => q.eq('missionId', mission._id)).collect()).length
        : 0,
      interventions: mission
        ? (await ctx.db.query('interventions').withIndex('by_mission', (q) => q.eq('missionId', mission._id)).collect()).length
        : 0,
      events: mission
        ? (await ctx.db.query('events').withIndex('by_mission_seq', (q) => q.eq('missionId', mission._id)).collect()).length
        : 0,
    };
    const quotes = mission ? await loadQuotes(ctx, mission._id) : catalogQuotes(Date.now());
    const plan = mission?.result?.plan ?? null;
    return {
      missionId: mission?._id ?? null,
      status: mission?.status ?? null,
      decision: mission?.decision ?? null,
      counts,
      solver: {
        integerCents: quotes.every((quote) => Number.isInteger(quote.itemCents) && (quote.freightCents === null || Number.isInteger(quote.freightCents))),
        rejectedLate: quotes.filter((quote) => quote.deliveryDay === 'Friday').map((quote) => `${quote.supplier}:${quote.lotId}`),
        unverified: quotes.filter((quote) => !quote.verified).map((quote) => `${quote.supplier}:${quote.lotId}`),
        plan,
      },
      live: {
        enabled: false,
        note: 'Paid Anchor runs stay locked until the operator gate passes.',
      },
    };
  },
});
