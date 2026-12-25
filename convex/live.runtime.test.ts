/// <reference types="vite/client" />
import { convexTest } from 'convex-test';
import { describe, expect, it } from 'vitest';
import { internal } from './_generated/api';
import schema from './schema';
import { createFakeAnchor } from './lib/fakeAnchor';
import { validateApprovedReview } from './lib/review';
import { parseTaskStatus, parsePendingInterventions } from './lib/anchorParse';

const modules = import.meta.glob('./**/*.ts');

describe('fake Anchor provider and live isolation', () => {
  it('parses tolerant provider payloads', () => {
    expect(parseTaskStatus({ status: 'completed', result: { ok: true } }).status).toBe('COMPLETED');
    expect(
      parsePendingInterventions({
        data: { requests: [{ request_id: 'r1', message: 'Need approval' }] },
      }),
    ).toEqual([{ requestId: 'r1', message: 'Need approval' }]);
  });

  it('keeps Northstar and Stockroom running after Paperline pauses', async () => {
    const fake = createFakeAnchor();
    const northstar = fake.createInteractiveSession('Northstar');
    const paperline = fake.createInteractiveSession('Paperline');
    const stockroom = fake.createInteractiveSession('Stockroom');
    fake.startManagedTask(northstar.sessionId);
    fake.startManagedTask(paperline.sessionId);
    fake.startManagedTask(stockroom.sessionId);
    fake.poll(northstar.sessionId);
    fake.poll(paperline.sessionId);
    fake.poll(stockroom.sessionId);
    const ns = fake.poll(northstar.sessionId);
    const pl = fake.poll(paperline.sessionId);
    const sr = fake.poll(stockroom.sessionId);
    expect(ns.task.status).toBe('COMPLETED');
    expect(sr.task.status).toBe('COMPLETED');
    expect(pl.pending[0]?.message).toMatch(/\$118/);
    expect(fake.sessions.get(paperline.sessionId)?.status).toBe('paused');
  });

  it('revokes the interactive token on handback and rejects a tampered check code', () => {
    const fake = createFakeAnchor({ tamperCheckCode: true });
    const paperline = fake.createInteractiveSession('Paperline');
    fake.poll(paperline.sessionId);
    const paused = fake.poll(paperline.sessionId);
    const token = fake.mintInteractiveToken(paperline.sessionId);
    fake.revokeToken(paperline.sessionId, token.id);
    fake.respondToIntervention(paperline.sessionId, paused.pending[0].requestId, 'approved');
    fake.poll(paperline.sessionId);
    fake.poll(paperline.sessionId);
    const done = fake.poll(paperline.sessionId);
    const verdict = validateApprovedReview({
      fixture: {
        cartRef: 'PL-FAKE',
        shipping: 'express',
        desk: 'Dock B',
        checkCode: 'AB12',
        approved: true,
        reviewReached: true,
        phase: 'review',
      },
      reportRaw: done.task.result,
      expectedCartRef: 'PL-FAKE',
    });
    expect(fake.sessions.get(paperline.sessionId)?.tokens.find((item) => item.id === token.id)?.revoked).toBe(true);
    expect(verdict.ok).toBe(false);
  });

  it('accepts a matching fixture check code', () => {
    const verdict = validateApprovedReview({
      fixture: {
        cartRef: 'PL-FAKE',
        shipping: 'express',
        desk: 'Dock B',
        checkCode: 'AB12',
        approved: true,
        reviewReached: true,
        phase: 'review',
      },
      reportRaw: {
        desk: 'Dock B',
        checkCode: 'AB12',
        cartRef: 'PL-FAKE',
        method: 'Express',
        arrival: 'Thursday',
        totalCents: 15800,
      },
      expectedCartRef: 'PL-FAKE',
    });
    expect(verdict.ok).toBe(true);
  });

  it('releases live capacity after a failed reservation cleanup', async () => {
    const t = convexTest(schema, modules);
    const missionId = await t.run(async (ctx) => {
      const workspaceId = await ctx.db.insert('workspaces', {
        credentialHash: 'abc',
        createdAt: Date.now(),
      });
      const id = await ctx.db.insert('missions', {
        workspaceId,
        ownerKey: 'owner',
        scenarioVersion: 'live-three-agent-v1',
        mode: 'live',
        status: 'investigating',
        rules: {
          demand: 100,
          deadline: 'Thursday',
          shippingLimitCents: 10000,
          timezone: 'America/Chicago',
          orderValueCents: 90000,
        },
        createdAt: Date.now(),
        updatedAt: Date.now(),
        deadlineAt: Date.now() + 1000,
      });
      await ctx.db.insert('capacity', {
        key: 'global',
        activeSessions: 3,
        dailyStarts: 3,
        dayStamp: '2026-12-25',
        liveAttemptKey: String(id),
      });
      for (const supplier of ['Northstar', 'Paperline', 'Stockroom'] as const) {
        await ctx.db.insert('privateSessions', {
          missionId: id,
          supplier,
          taskStarted: true,
          cleanupState: 'task_started',
          idempotencyKey: `live-${id}-${supplier}`,
          expiresAt: Date.now() - 1,
        });
      }
      return id;
    });
    await t.mutation(internal.liveInternal.markLiveFailed, {
      missionId,
      reason: 'provider timeout',
    });
    const released = await t.mutation(internal.liveInternal.releaseLiveCapacity, { missionId });
    expect(released.released).toBe(true);
    const cap = await t.run(async (ctx) => ctx.db.query('capacity').unique());
    expect(cap?.activeSessions).toBe(0);
    expect(cap?.liveAttemptKey).toBeUndefined();
  });
});
