/// <reference types="vite/client" />
import { convexTest } from 'convex-test';
import { describe, expect, it, vi } from 'vitest';
import { api } from './_generated/api';
import schema from './schema';

const modules = import.meta.glob('./**/*.ts');

async function setup() {
  vi.useFakeTimers();
  const t = convexTest(schema, modules);
  const { credential } = await t.mutation(api.demo.ensureWorkspace, {});
  return { t, credential };
}

async function runDemo(
  t: ReturnType<typeof convexTest>,
  credential: string,
  shippingLimitCents: number,
  deadline: string,
) {
  const { missionId } = await t.mutation(api.demo.startDemoMission, {
    credential,
    shippingLimitCents,
    deadline,
  });
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  return missionId;
}

describe('convex demo runtime', () => {
  it('pauses Paperline at $118 while Northstar and Stockroom quotes persist', async () => {
    const { t, credential } = await setup();
    const missionId = await runDemo(t, credential, 10000, 'Thursday');
    const dashboard = await t.query(api.demo.getDashboard, { credential, missionId });
    expect(dashboard.mission?.status).toBe('waiting_for_operator');
    expect(dashboard.quotes.some((quote) => quote.supplier === 'Northstar')).toBe(true);
    expect(dashboard.quotes.some((quote) => quote.supplier === 'Stockroom')).toBe(true);
    expect(dashboard.agents.find((agent) => agent.supplier === 'Paperline')?.status).toBe('waiting_for_operator');
    expect(dashboard.agents.find((agent) => agent.supplier === 'Stockroom')?.status).toBe('verified');
    vi.useRealTimers();
  });

  it('approves the $198 split and rejects into the $310 fallback', async () => {
    const approved = await setup();
    const approvedId = await runDemo(approved.t, approved.credential, 10000, 'Thursday');
    const approvedPlan = await approved.t.mutation(api.demo.decideDemo, {
      credential: approved.credential,
      missionId: approvedId,
      decision: 'approved',
    });
    expect(approvedPlan.plan.totalCents).toBe(19800);
    expect(approvedPlan.plan.potentialSavingsCents).toBe(11200);

    const rejected = await setup();
    const rejectedId = await runDemo(rejected.t, rejected.credential, 10000, 'Thursday');
    const rejectedPlan = await rejected.t.mutation(api.demo.decideDemo, {
      credential: rejected.credential,
      missionId: rejectedId,
      decision: 'rejected',
    });
    expect(rejectedPlan.plan.totalCents).toBe(31000);
    vi.useRealTimers();
  });

  it('lets Northstar win on Friday and auto-passes a $150 limit', async () => {
    const friday = await setup();
    const fridayId = await runDemo(friday.t, friday.credential, 10000, 'Friday');
    const fridayDash = await friday.t.query(api.demo.getDashboard, {
      credential: friday.credential,
      missionId: fridayId,
    });
    expect(fridayDash.mission?.status).toBe('quote_verified');
    expect(fridayDash.mission?.result?.plan?.totalCents).toBe(14200);

    const autopass = await setup();
    const autopassId = await runDemo(autopass.t, autopass.credential, 15000, 'Thursday');
    const autopassDash = await autopass.t.query(api.demo.getDashboard, {
      credential: autopass.credential,
      missionId: autopassId,
    });
    expect(autopassDash.mission?.decision).toBe('auto_passed');
    expect(autopassDash.mission?.result?.plan?.totalCents).toBe(19800);
    expect(autopassDash.intervention).toBeNull();
    vi.useRealTimers();
  });

  it('rejects a second operator lease and restores the pause after expiry', async () => {
    const { t, credential } = await setup();
    const missionId = await runDemo(t, credential, 10000, 'Thursday');
    await t.mutation(api.demo.takeWheelDemo, { credential, missionId, operatorId: 'op-a' });
    await expect(
      t.mutation(api.demo.takeWheelDemo, { credential, missionId, operatorId: 'op-b' }),
    ).rejects.toThrow(/Another operator/);
    await t.mutation(api.demo.heartbeatDemo, { credential, missionId, operatorId: 'op-a' });
    vi.advanceTimersByTime(121000);
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const dashboard = await t.query(api.demo.getDashboard, { credential, missionId });
    expect(dashboard.mission?.status).toBe('waiting_for_operator');
    vi.useRealTimers();
  });
});
