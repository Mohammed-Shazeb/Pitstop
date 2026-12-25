'use node';

import { terminal } from './lib/lifecycle';
import { v } from 'convex/values';
import { internal } from './_generated/api';
import { internalAction } from './_generated/server';
import {
  SMOKE_TASK_PROMPT,
  createInteractiveSession,
  endSession,
  getPendingInterventions,
  getTaskStatus,
  mintInteractiveToken,
  mintReadOnlyToken,
  respondToIntervention,
  revokeToken,
  startManagedTask,
} from './lib/anchorRest';
import { classifyProviderError } from './lib/anchorParse';

function appOrigin(): string {
  const origin = process.env.APP_ORIGIN;
  if (!origin) throw new Error('APP_ORIGIN is not set.');
  return origin.replace(/\/$/, '');
}

function safeError(error: unknown): string {
  if (!(error instanceof Error)) return 'Provider request failed';
  return error.message.replace(/https?:\/\/\S+/g, '[url]').replace(/tok_[A-Za-z0-9-]+/g, '[token]');
}

export const provisionSmoke = internalAction({
  args: { missionId: v.id('missions') },
  handler: async (ctx, args) => {
    const origin = appOrigin();
    const priv = await ctx.runQuery(internal.smokeInternal.getPrivateSession, { missionId: args.missionId });
    if (!priv?.fixtureCapability) {
      await ctx.runMutation(internal.smoke.markSmoke, {
        missionId: args.missionId,
        patch: { status: 'failed', gate: { error: 'Fixture capability missing before provision.' } },
      });
      return;
    }
    const startUrl = `${origin}/portals/paperline?runId=${args.missionId}&cap=${priv.fixtureCapability}`;
    let sessionId: string | undefined;
    try {
      await ctx.runMutation(internal.smoke.markSmoke, {
        missionId: args.missionId,
        patch: { status: 'provisioning' },
      });
      const created = await createInteractiveSession();
      sessionId = created.sessionId;
      await ctx.runMutation(internal.smoke.storePrivateSession, {
        missionId: args.missionId,
        providerSessionId: created.sessionId,
        readOnlyTokenId: created.readOnlyTokenId,
        cleanupState: 'session_created',
      });
      await ctx.runMutation(internal.smoke.markSmoke, {
        missionId: args.missionId,
        patch: { status: 'investigating', watchUrl: created.readOnlyUrl },
      });
      const workflowId = await startManagedTask(created.sessionId, startUrl, SMOKE_TASK_PROMPT);
      await ctx.runMutation(internal.smoke.storePrivateSession, {
        missionId: args.missionId,
        workflowId,
        taskStarted: true,
        cleanupState: 'task_started',
      });
      await ctx.scheduler.runAfter(1500, internal.smokeNode.pollSmoke, { missionId: args.missionId });
    } catch (error) {
      if (sessionId) {
        try {
          await endSession(sessionId);
        } catch {
          await ctx.runMutation(internal.smoke.storePrivateSession, {
            missionId: args.missionId,
            providerSessionId: sessionId,
            cleanupState: 'reconcile',
          });
        }
      } else {
        await ctx.runMutation(internal.smoke.storePrivateSession, {
          missionId: args.missionId,
          cleanupState: 'reconcile',
        });
      }
      await ctx.runMutation(internal.smoke.markSmoke, {
        missionId: args.missionId,
        patch: {
          status: 'failed',
          gate: { realIntervention: 'FAIL', error: safeError(error) },
        },
      });
    }
  },
});

export const pollSmoke = internalAction({
  args: { missionId: v.id('missions'), failures: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const priv = await ctx.runQuery(internal.smokeInternal.getPrivateSession, { missionId: args.missionId });
    const run = await ctx.runQuery(internal.smokeInternal.getSmokeInternal, args);
    if (!run || terminal(run.status) || !priv?.providerSessionId) return;
    if (run.status === 'human_controlling') {
      await ctx.runMutation(internal.smoke.expireLease, { missionId: args.missionId });
    }
    if (['human_controlling', 'waiting_for_operator', 'returning_control'].includes(run.status)) {
      await ctx.scheduler.runAfter(2000, internal.smokeNode.pollSmoke, { missionId: args.missionId });
      return;
    }
    try {
      const pending = await getPendingInterventions(priv.providerSessionId);
      if (pending[0] && run.status === 'investigating') {
        await ctx.runMutation(internal.smoke.markSmoke, {
          missionId: args.missionId,
          patch: {
            status: 'waiting_for_operator',
            requestRef: pending[0].requestId,
            interventionMessage: pending[0].message,
            gate: { realIntervention: 'PASS' },
          },
        });
      }
      if (priv.workflowId && (run.status === 'resumed' || run.status === 'investigating' || run.status === 'verifying')) {
        let task;
        try {
          task = await getTaskStatus(priv.workflowId);
        } catch (error) {
          const classified = classifyProviderError(error);
          if (classified.terminalSession && run.lastTaskResult) {
            task = { status: 'COMPLETED', result: run.lastTaskResult, sessionId: priv.providerSessionId };
          } else {
            throw error;
          }
        }
        if (task.sessionId && task.sessionId !== priv.providerSessionId) {
          await endSession(task.sessionId);
          throw new Error('Provider started a second session.');
        }
        if (task.status === 'COMPLETED' || task.status === 'FAILED' || task.status === 'SUCCESS' || task.status === 'DONE') {
          const fixture = await ctx.runQuery(internal.smokeInternal.getFixtureInternal, { runId: args.missionId });
          if (run.decision === 'approved' && fixture && !fixture.reviewReached && (args.failures ?? 0) < 8) {
            await ctx.scheduler.runAfter(1500, internal.smokeNode.pollSmoke, {
              missionId: args.missionId,
              failures: (args.failures ?? 0) + 1,
            });
            return;
          }
          await ctx.runMutation(internal.smoke.markSmoke, {
            missionId: args.missionId,
            patch: { status: 'verifying', lastTaskResult: task.result ?? task.error ?? run.lastTaskResult ?? '' },
          });
          await ctx.runMutation(internal.smoke.completeFromEvidence, {
            missionId: args.missionId,
            reportRaw: task.result ?? task.error ?? run.lastTaskResult ?? '',
            providerSessionId: priv.providerSessionId,
            taskSessionId: task.sessionId,
          });
          return;
        }
        if (task.result) {
          await ctx.runMutation(internal.smoke.markSmoke, {
            missionId: args.missionId,
            patch: { lastTaskResult: task.result },
          });
        }
      }
    } catch (error) {
      const classified = classifyProviderError(error);
      const failures = (args.failures ?? 0) + 1;
      if ((classified.retryable || classified.terminalSession) && failures < 6) {
        await ctx.scheduler.runAfter(1000 * failures, internal.smokeNode.pollSmoke, {
          missionId: args.missionId,
          failures,
        });
        return;
      }
      await ctx.runMutation(internal.smoke.markSmoke, {
        missionId: args.missionId,
        patch: {
          status: 'failed',
          gate: { error: safeError(error) },
        },
      });
      return;
    }
    await ctx.scheduler.runAfter(2000, internal.smokeNode.pollSmoke, { missionId: args.missionId });
  },
});

export const issueInteractiveView = internalAction({
  args: {
    missionId: v.id('missions'),
    operatorId: v.string(),
    generation: v.number(),
  },
  handler: async (ctx, args) => {
    const priv = await ctx.runQuery(internal.smokeInternal.getPrivateSession, { missionId: args.missionId });
    const run = await ctx.runQuery(internal.smokeInternal.getSmokeInternal, { missionId: args.missionId });
    if (!priv?.providerSessionId || !run) throw new Error('No provider session.');
    if (run.status !== 'human_controlling' || run.operatorLease !== args.operatorId || run.leaseGeneration !== args.generation) {
      return;
    }
    const token = await mintInteractiveToken(priv.providerSessionId);
    const latest = await ctx.runQuery(internal.smokeInternal.getSmokeInternal, { missionId: args.missionId });
    if (!latest || latest.status !== 'human_controlling' || latest.operatorLease !== args.operatorId || latest.leaseGeneration !== args.generation) {
      await revokeToken(priv.providerSessionId, token.id).catch(() => undefined);
      return;
    }
    await ctx.runMutation(internal.smoke.storePrivateSession, {
      missionId: args.missionId,
      interactiveTokenId: token.id,
    });
    await ctx.runMutation(internal.smoke.markSmoke, {
      missionId: args.missionId,
      expectedGeneration: args.generation,
      expectedOperator: args.operatorId,
      patch: { controlUrl: token.url, status: 'human_controlling' },
    });
  },
});

export const revokeInteractive = internalAction({
  args: { missionId: v.id('missions') },
  handler: async (ctx, args) => {
    const priv = await ctx.runQuery(internal.smokeInternal.getPrivateSession, { missionId: args.missionId });
    if (priv?.providerSessionId && priv.interactiveTokenId) {
      await revokeToken(priv.providerSessionId, priv.interactiveTokenId).catch(() => undefined);
      await ctx.runMutation(internal.smoke.storePrivateSession, {
        missionId: args.missionId,
        interactiveTokenId: undefined,
      });
    }
  },
});

export const finishHandback = internalAction({
  args: {
    missionId: v.id('missions'),
    decision: v.union(v.literal('approved'), v.literal('rejected')),
    generation: v.number(),
  },
  handler: async (ctx, args) => {
    const priv = await ctx.runQuery(internal.smokeInternal.getPrivateSession, { missionId: args.missionId });
    const smoke = await ctx.runQuery(internal.smokeInternal.getSmokeInternal, { missionId: args.missionId });
    if (!priv?.providerSessionId || !smoke) throw new Error('No provider session.');
    if (smoke.status !== 'returning_control' || smoke.leaseGeneration !== args.generation) return;
    if (smoke.answeredRequestRef && smoke.answeredRequestRef === smoke.requestRef) return;
    try {
    if (priv.interactiveTokenId) {
      await revokeToken(priv.providerSessionId, priv.interactiveTokenId).catch(() => undefined);
    }
    if (!smoke.requestRef) throw new Error('No pending intervention request id.');
    const response =
      args.decision === 'approved'
        ? 'Approved for the current quote. Re-read the current selection and continue to Review. Report the visible desk, check code, cart reference, method, arrival, and total as JSON.'
        : 'Declined. Do not continue. Stop without navigating further and never place an order.';
    await respondToIntervention(priv.providerSessionId, smoke.requestRef, response);
    if (args.decision === 'rejected') {
      await ctx.runMutation(internal.smoke.completeFromEvidence, {
        missionId: args.missionId,
        reportRaw: { declined: true },
        providerSessionId: priv.providerSessionId,
      });
      return;
    }
    await ctx.runMutation(internal.fixturesStore.markResumed, { runId: args.missionId });
    const watch = await mintReadOnlyToken(priv.providerSessionId);
    await ctx.runMutation(internal.smoke.storePrivateSession, {
      missionId: args.missionId,
      readOnlyTokenId: watch.id,
      interactiveTokenId: undefined,
    });
    await ctx.runMutation(internal.smoke.markSmoke, {
      missionId: args.missionId,
      expectedGeneration: args.generation,
      patch: {
        status: 'resumed',
        watchUrl: watch.url,
        controlUrl: undefined,
        answeredRequestRef: smoke.requestRef,
      },
    });
    await ctx.scheduler.runAfter(1500, internal.smokeNode.pollSmoke, { missionId: args.missionId });
    } catch (error) {
      await ctx.runMutation(internal.smoke.markSmoke, {
        missionId: args.missionId,
        patch: { status: 'failed', gate: { error: safeError(error) } },
      });
    }
  },
});

export const cleanupSmoke = internalAction({
  args: { missionId: v.id('missions'), attempt: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const attempt = args.attempt ?? 0;
    const priv = await ctx.runQuery(internal.smokeInternal.getPrivateSession, { missionId: args.missionId });
    const run = await ctx.runQuery(internal.smokeInternal.getSmokeInternal, args);
    if (!priv || !run || !terminal(run.status) || priv.cleanupState === 'closed') return;
    try {
      const id = priv.providerSessionId;
      if (id) {
        for (const token of [priv.interactiveTokenId, priv.readOnlyTokenId]) {
          if (token) await revokeToken(id, token).catch(() => undefined);
        }
        await endSession(id);
      }
      await ctx.runMutation(internal.smoke.finalize, { missionId: args.missionId, confirmed: true });
    } catch (error) {
      await ctx.runMutation(internal.smoke.storePrivateSession, {
        missionId: args.missionId,
        cleanupState: attempt >= 4 ? 'reconcile' : 'closing',
        cleanupAttempts: attempt + 1,
      });
      if (attempt < 4) {
        await ctx.scheduler.runAfter(1000 * 2 ** attempt, internal.smokeNode.cleanupSmoke, {
          missionId: args.missionId,
          attempt: attempt + 1,
        });
      } else {
        await ctx.runMutation(internal.smoke.markSmoke, {
          missionId: args.missionId,
          patch: { gate: { cleanup: 'BLOCKED', error: safeError(error) } },
        });
      }
    }
  },
});

export const sweepExpired = internalAction({
  args: {},
  handler: async (ctx) => {
    const expired = await ctx.runQuery(internal.smokeInternal.listExpiredSessions, { now: Date.now() });
    for (const row of expired) {
      const run = await ctx.runQuery(internal.smokeInternal.getSmokeInternal, { missionId: row.missionId });
      if (!run) continue;
      if (terminal(run.status)) {
        await ctx.scheduler.runAfter(0, internal.smokeNode.cleanupSmoke, { missionId: row.missionId, attempt: 0 });
      } else {
        await ctx.scheduler.runAfter(0, internal.smokeNode.watchdog, { missionId: row.missionId });
      }
    }
  },
});

export const watchdog = internalAction({
  args: { missionId: v.id('missions') },
  handler: async (ctx, args) => {
    await ctx.runMutation(internal.smoke.markSmoke, {
      missionId: args.missionId,
      patch: { status: 'interrupted' },
    });
  },
});
