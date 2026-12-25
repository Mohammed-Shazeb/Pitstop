import { envFlag, envInt, randomToken, sha256Hex } from './auth';
import { requireOperatorInvitation } from './operator';
import { TTL } from './lifecycle';
import { requireWorkspace } from './workspace';
import { internal } from '../_generated/api';

export async function reserveLiveMission(
  ctx: any,
  args: {
    credential: string;
    invitation: string;
    actionId: string;
    shippingLimitCents?: number;
    deadline?: string;
  },
) {
  if (!envFlag('PITSTOP_LIVE_ENABLED')) {
    throw new Error('Live three-agent execution stays locked until live mode is enabled.');
  }
  await requireOperatorInvitation(args.invitation);
  const gate = await ctx.db.query('liveGates').withIndex('by_key', (q: any) => q.eq('key', 'smoke')).unique();
  if (!gate?.passed) {
    throw new Error('Live three-agent execution stays locked until the single-session gate passes.');
  }
  if (!args.actionId.trim()) throw new Error('Start requires an explicit action id.');
  const workspace = await requireWorkspace(ctx, args.credential);

  const existingAction = await ctx.db
    .query('startActions')
    .withIndex('by_action', (q: any) => q.eq('actionId', args.actionId))
    .unique();
  if (existingAction) {
    if (existingAction.workspaceId !== workspace._id) throw new Error('That start action belongs to another workspace.');
    return { missionId: existingAction.missionId, reused: true };
  }

  const dayStamp = new Date().toISOString().slice(0, 10);
  let capacity = await ctx.db.query('capacity').withIndex('by_key', (q: any) => q.eq('key', 'global')).unique();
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
  if (capacity.liveAttemptKey || capacity.smokeAttemptKey) {
    throw new Error('A live or smoke attempt is already reserved. No automatic paid rerun.');
  }
  if (capacity.activeSessions + 3 > envInt('PITSTOP_MAX_SESSIONS', 3)) {
    throw new Error('Session capacity is full.');
  }
  if (capacity.dailyStarts + 3 > envInt('PITSTOP_DAILY_START_LIMIT', 12)) {
    throw new Error('Daily browser start limit reached.');
  }

  const now = Date.now();
  const cartRef = `PL-${randomToken(3).toUpperCase()}`;
  const capability = randomToken(18);
  const capabilityHash = await sha256Hex(capability);
  const missionId = await ctx.db.insert('missions', {
    workspaceId: workspace._id,
    ownerKey: args.credential.slice(0, 8),
    scenarioVersion: 'live-three-agent-v1',
    mode: 'live',
    status: 'reserved',
    rules: {
      demand: 100,
      deadline: args.deadline === 'Friday' ? 'Friday' : 'Thursday',
      shippingLimitCents: args.shippingLimitCents ?? 10000,
      timezone: 'America/Chicago',
      orderValueCents: 90000,
    },
    createdAt: now,
    updatedAt: now,
    deadlineAt: now + TTL,
  });
  for (const supplier of ['Northstar', 'Paperline', 'Stockroom'] as const) {
    await ctx.db.insert('agents', {
      missionId,
      supplier,
      status: 'reserved',
      observedStep: 'Waiting for provider session',
      attemptGeneration: 1,
      updatedAt: now,
    });
    await ctx.db.insert('privateSessions', {
      missionId,
      supplier,
      taskStarted: false,
      cleanupState: 'reserved',
      cleanupAttempts: 0,
      idempotencyKey: `live-${missionId}-${supplier}`,
      expiresAt: now + TTL,
      fixtureCapability: supplier === 'Paperline' ? capability : undefined,
    });
  }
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
  await ctx.db.insert('startActions', {
    actionId: args.actionId,
    workspaceId: workspace._id,
    missionId,
    createdAt: now,
  });
  await ctx.db.patch(capacity._id, {
    activeSessions: capacity.activeSessions + 3,
    dailyStarts: capacity.dailyStarts + 3,
    liveAttemptKey: String(missionId),
    lastActionId: args.actionId,
  });
  await ctx.scheduler.runAfter(0, internal.liveNode.provisionLive, { missionId });
  await ctx.scheduler.runAt(now + TTL, internal.liveNode.watchdogLive, { missionId });
  return { missionId, cartRef, reused: false };
}
