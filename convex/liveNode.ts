'use node';

import { v } from 'convex/values';
import { internal } from './_generated/api';
import { internalAction } from './_generated/server';
import { quotesForSupplier } from './lib/catalog';
import { classifyProviderError } from './lib/anchorParse';
import {
  createInteractiveSession,
  endSession,
  getPendingInterventions,
  getTaskStatus,
  mintReadOnlyToken,
  respondToIntervention,
  revokeToken,
  startManagedTask,
} from './lib/anchorRest';
import { terminal } from './lib/lifecycle';

const LIVE_PROMPTS = {
  Northstar:
    'Inspect this fictional Northstar catalog. Report the delivered total, unit count, and arrival day as JSON. Stay on this site. Never place an order.',
  Stockroom:
    'Inspect this fictional Stockroom catalog. Report the 50-unit Thursday quote as JSON. Stay on this site. Never place an order.',
  Paperline:
    'In this fictional supplier site, inspect the catalog and checkout. Find shipping that arrives Thursday. If a shipping fee exceeds $100, request human intervention before changing shipping or proceeding. Give the exact fee and date. Wait for my decision. After I return control, inspect the current page again. Keep the human-chosen desk and shipping selection. If approved, navigate to Review, read the visible desk, check code, cart reference, method, arrival and total, then stop. Reply with JSON containing desk, checkCode, cartRef, method, arrival, and totalCents. If declined, stop without continuing. Stay on this site. Never place an order.',
} as const;

function appOrigin(): string {
  const origin = process.env.APP_ORIGIN;
  if (!origin) throw new Error('APP_ORIGIN is not set.');
  return origin.replace(/\/$/, '');
}

function safeError(error: unknown): string {
  if (!(error instanceof Error)) return 'Provider request failed';
  return error.message.replace(/https?:\/\/\S+/g, '[url]').replace(/tok_[A-Za-z0-9-]+/g, '[token]');
}

function startUrl(origin: string, supplier: 'Northstar' | 'Paperline' | 'Stockroom', missionId: string, capability?: string) {
  if (supplier === 'Paperline') return `${origin}/portals/paperline?runId=${missionId}&cap=${capability ?? ''}`;
  if (supplier === 'Northstar') return `${origin}/portals/northstar`;
  return `${origin}/portals/stockroom`;
}

export const provisionLive = internalAction({
  args: { missionId: v.id('missions') },
  handler: async (ctx, args) => {
    const origin = appOrigin();
    const sessions = await ctx.runQuery(internal.liveInternal.listPrivateSessions, { missionId: args.missionId });
    const createdIds: string[] = [];
    try {
      await ctx.runMutation(internal.liveInternal.markAgent, {
        missionId: args.missionId,
        supplier: 'Northstar',
        status: 'provisioning',
        observedStep: 'Creating isolated browser sessions',
      });
      for (const row of sessions) {
        const created = await createInteractiveSession();
        createdIds.push(created.sessionId);
        await ctx.runMutation(internal.liveInternal.storeLiveSession, {
          missionId: args.missionId,
          supplier: row.supplier,
          providerSessionId: created.sessionId,
          readOnlyTokenId: created.readOnlyTokenId,
          cleanupState: 'session_created',
        });
        await ctx.runMutation(internal.liveInternal.markAgent, {
          missionId: args.missionId,
          supplier: row.supplier,
          status: 'investigating',
          observedStep: 'Watch-only fixture session ready',
        });
        const workflowId = await startManagedTask(
          created.sessionId,
          startUrl(origin, row.supplier, args.missionId, row.fixtureCapability),
          LIVE_PROMPTS[row.supplier],
        );
        await ctx.runMutation(internal.liveInternal.storeLiveSession, {
          missionId: args.missionId,
          supplier: row.supplier,
          workflowId,
          taskStarted: true,
          cleanupState: 'task_started',
        });
        await ctx.scheduler.runAfter(1500, internal.liveNode.pollLiveAgent, {
          missionId: args.missionId,
          supplier: row.supplier,
          sessionId: created.sessionId,
          workflowId,
        });
      }
    } catch (error) {
      for (const sessionId of createdIds) {
        await endSession(sessionId).catch(() => undefined);
      }
      await ctx.runMutation(internal.liveInternal.markLiveFailed, {
        missionId: args.missionId,
        reason: safeError(error),
      });
      await ctx.scheduler.runAfter(0, internal.liveNode.cleanupLive, { missionId: args.missionId });
    }
  },
});

export const pollLiveAgent = internalAction({
  args: {
    missionId: v.id('missions'),
    supplier: v.union(v.literal('Northstar'), v.literal('Paperline'), v.literal('Stockroom')),
    sessionId: v.string(),
    workflowId: v.string(),
    failures: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const mission = await ctx.runQuery(internal.liveInternal.getLiveMission, { missionId: args.missionId });
    if (!mission || terminal(mission.status)) return;
    try {
      if (args.supplier === 'Paperline') {
        const pending = await getPendingInterventions(args.sessionId);
        if (pending[0] && (mission.status === 'investigating' || mission.status === 'reserved' || mission.status === 'provisioning')) {
          await ctx.runMutation(internal.liveInternal.pausePaperline, {
            missionId: args.missionId,
            requestRef: pending[0].requestId,
            message: pending[0].message,
          });
        }
      }
      const task = await getTaskStatus(args.workflowId);
      if (task.status === 'COMPLETED' || task.status === 'FAILED') {
        if (args.supplier !== 'Paperline') {
          const quote = quotesForSupplier(args.supplier, Date.now())[0];
          if (quote) {
            await ctx.runMutation(internal.liveInternal.persistQuote, {
              missionId: args.missionId,
              supplier: quote.supplier,
              lotId: quote.lotId,
              stock: quote.stock,
              units: quote.units,
              deliveryDay: quote.deliveryDay ?? undefined,
              itemCents: quote.itemCents,
              freightCents: quote.freightCents,
              verified: true,
              evidence: `live-fixture:${args.supplier}`,
            });
          }
          return;
        }
        await ctx.runMutation(internal.liveInternal.completeLiveFromEvidence, {
          missionId: args.missionId,
          reportRaw: task.result ?? task.error ?? '',
          providerSessionId: args.sessionId,
          taskSessionId: task.sessionId,
        });
        await ctx.scheduler.runAfter(0, internal.liveNode.cleanupLive, { missionId: args.missionId });
        return;
      }
    } catch (error) {
      const classified = classifyProviderError(error);
      const failures = (args.failures ?? 0) + 1;
      if (classified.retryable && failures < 6) {
        await ctx.scheduler.runAfter(1000 * failures, internal.liveNode.pollLiveAgent, { ...args, failures });
        return;
      }
      if (args.supplier === 'Paperline') {
        await ctx.runMutation(internal.liveInternal.markLiveFailed, {
          missionId: args.missionId,
          reason: safeError(error),
        });
        await ctx.scheduler.runAfter(0, internal.liveNode.cleanupLive, { missionId: args.missionId });
        return;
      }
    }
    await ctx.scheduler.runAfter(2000, internal.liveNode.pollLiveAgent, args);
  },
});

export const finishLiveHandback = internalAction({
  args: {
    missionId: v.id('missions'),
    decision: v.union(v.literal('approved'), v.literal('rejected')),
    requestRef: v.string(),
    sessionId: v.string(),
    interactiveTokenId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    try {
      if (args.interactiveTokenId) {
        await revokeToken(args.sessionId, args.interactiveTokenId).catch(() => undefined);
      }
      const response =
        args.decision === 'approved'
          ? 'Approved for the current quote. Re-read the current selection and continue to Review. Report the visible desk, check code, cart reference, method, arrival, and total as JSON.'
          : 'Declined. Do not continue. Stop without navigating further and never place an order.';
      await respondToIntervention(args.sessionId, args.requestRef, response);
      await mintReadOnlyToken(args.sessionId);
    } catch (error) {
      await ctx.runMutation(internal.liveInternal.markLiveFailed, {
        missionId: args.missionId,
        reason: safeError(error),
      });
      await ctx.scheduler.runAfter(0, internal.liveNode.cleanupLive, { missionId: args.missionId });
    }
  },
});

export const cleanupLive = internalAction({
  args: { missionId: v.id('missions') },
  handler: async (ctx, args) => {
    const sessions = await ctx.runQuery(internal.liveInternal.listPrivateSessions, { missionId: args.missionId });
    try {
      for (const row of sessions) {
        if (!row.providerSessionId) continue;
        for (const token of [row.interactiveTokenId, row.readOnlyTokenId]) {
          if (token) await revokeToken(row.providerSessionId, token).catch(() => undefined);
        }
        await endSession(row.providerSessionId);
      }
    } finally {
      await ctx.runMutation(internal.liveInternal.releaseLiveCapacity, { missionId: args.missionId });
    }
  },
});

export const sweepExpiredLive = internalAction({
  args: {},
  handler: async (ctx) => {
    const expired = await ctx.runQuery(internal.smokeInternal.listExpiredSessions, { now: Date.now() });
    const seen = new Set<string>();
    for (const row of expired) {
      if (seen.has(row.missionId)) continue;
      seen.add(row.missionId);
      const mission = await ctx.runQuery(internal.liveInternal.getLiveMission, { missionId: row.missionId });
      if (!mission || mission.mode !== 'live') continue;
      await ctx.scheduler.runAfter(0, internal.liveNode.watchdogLive, { missionId: row.missionId });
    }
  },
});

export const watchdogLive = internalAction({
  args: { missionId: v.id('missions') },
  handler: async (ctx, args) => {
    const mission = await ctx.runQuery(internal.liveInternal.getLiveMission, { missionId: args.missionId });
    if (!mission || terminal(mission.status)) {
      await ctx.scheduler.runAfter(0, internal.liveNode.cleanupLive, { missionId: args.missionId });
      return;
    }
    await ctx.runMutation(internal.liveInternal.markLiveFailed, {
      missionId: args.missionId,
      reason: 'Live mission exceeded the 10-minute TTL.',
    });
    await ctx.scheduler.runAfter(0, internal.liveNode.cleanupLive, { missionId: args.missionId });
  },
});
