import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

const supplier = v.union(v.literal('Northstar'), v.literal('Paperline'), v.literal('Stockroom'));
const missionMode = v.union(v.literal('simulation'), v.literal('live'), v.literal('replay'), v.literal('smoke'));
const missionStatus = v.union(
  v.literal('reserved'),
  v.literal('provisioning'),
  v.literal('investigating'),
  v.literal('waiting_for_operator'),
  v.literal('human_controlling'),
  v.literal('returning_control'),
  v.literal('resumed'),
  v.literal('verifying'),
  v.literal('quote_verified'),
  v.literal('declined'),
  v.literal('late'),
  v.literal('interrupted'),
  v.literal('closed'),
  v.literal('failed'),
);

export default defineSchema({
  workspaces: defineTable({
    credentialHash: v.string(),
    createdAt: v.number(),
  }).index('by_credential', ['credentialHash']),

  missions: defineTable({
    workspaceId: v.id('workspaces'),
    ownerKey: v.string(),
    scenarioVersion: v.string(),
    mode: missionMode,
    status: missionStatus,
    rules: v.object({
      demand: v.number(),
      deadline: v.string(),
      shippingLimitCents: v.number(),
      timezone: v.string(),
      orderValueCents: v.number(),
    }),
    createdAt: v.number(),
    updatedAt: v.number(),
    deadlineAt: v.number(),
    result: v.optional(v.any()),
    decision: v.optional(
      v.union(
        v.literal('approved'),
        v.literal('rejected'),
        v.literal('human_takeover'),
        v.literal('auto_passed'),
      ),
    ),
    scenario: v.optional(v.string()),
  })
    .index('by_workspace', ['workspaceId'])
    .index('by_status', ['status']),

  agents: defineTable({
    missionId: v.id('missions'),
    supplier,
    status: v.string(),
    observedStep: v.string(),
    attemptGeneration: v.number(),
    quoteId: v.optional(v.id('quotes')),
    updatedAt: v.number(),
  }).index('by_mission', ['missionId']),

  quotes: defineTable({
    missionId: v.id('missions'),
    supplier,
    lotId: v.string(),
    stock: v.number(),
    units: v.number(),
    deliveryDay: v.optional(v.string()),
    itemCents: v.number(),
    freightCents: v.union(v.number(), v.null()),
    totalCents: v.union(v.number(), v.null()),
    currency: v.literal('USD'),
    version: v.number(),
    expiresAt: v.number(),
    verified: v.boolean(),
    evidence: v.string(),
  }).index('by_mission', ['missionId']),

  interventions: defineTable({
    missionId: v.id('missions'),
    requestRef: v.string(),
    reason: v.string(),
    thresholdCents: v.number(),
    feeCents: v.number(),
    decision: v.optional(v.union(v.literal('approved'), v.literal('rejected'))),
    ownerLease: v.optional(v.string()),
    leaseGeneration: v.number(),
    leaseExpiresAt: v.optional(v.number()),
    requestedAt: v.number(),
    operatorAt: v.optional(v.number()),
    handbackAt: v.optional(v.number()),
    resolvedAt: v.optional(v.number()),
    quoteVersion: v.number(),
  })
    .index('by_mission', ['missionId'])
    .index('by_request', ['requestRef']),

  events: defineTable({
    missionId: v.id('missions'),
    seq: v.number(),
    at: v.number(),
    actor: v.string(),
    type: v.string(),
    payload: v.string(),
  }).index('by_mission_seq', ['missionId', 'seq']),

  privateSessions: defineTable({
    missionId: v.id('missions'),
    supplier,
    providerSessionId: v.optional(v.string()),
    workflowId: v.optional(v.string()),
    readOnlyTokenId: v.optional(v.string()),
    interactiveTokenId: v.optional(v.string()),
    taskStarted: v.boolean(),
    cleanupState: v.string(),
    cleanupAttempts: v.optional(v.number()),
    idempotencyKey: v.string(),
    expiresAt: v.number(),
    fixtureCapability: v.optional(v.string()),
  })
    .index('by_mission', ['missionId'])
    .index('by_mission_supplier', ['missionId', 'supplier'])
    .index('by_idempotency', ['idempotencyKey']),

  capacity: defineTable({
    key: v.string(),
    activeSessions: v.number(),
    dailyStarts: v.number(),
    dayStamp: v.string(),
    smokeAttemptKey: v.optional(v.string()),
    liveAttemptKey: v.optional(v.string()),
    lastActionId: v.optional(v.string()),
  }).index('by_key', ['key']),

  startActions: defineTable({
    actionId: v.string(),
    workspaceId: v.id('workspaces'),
    missionId: v.id('missions'),
    createdAt: v.number(),
  }).index('by_action', ['actionId']),

  fixtureCarts: defineTable({
    runId: v.string(),
    supplier,
    cartRef: v.string(),
    capabilityHash: v.optional(v.string()),
    phase: v.string(),
    leaseGeneration: v.number(),
    lotId: v.string(),
    shipping: v.union(v.literal('standard'), v.literal('express')),
    desk: v.optional(v.union(v.literal('Dock A'), v.literal('Dock B'), v.literal('Dock C'))),
    checkCode: v.optional(v.string()),
    approved: v.boolean(),
    reviewReached: v.boolean(),
    updatedAt: v.number(),
  }).index('by_run_supplier', ['runId', 'supplier']),

  smokeRuns: defineTable({
    workspaceId: v.id('workspaces'),
    missionId: v.id('missions'),
    actionId: v.optional(v.string()),
    status: v.string(),
    cartRef: v.string(),
    interventionMessage: v.optional(v.string()),
    requestRef: v.optional(v.string()),
    answeredRequestRef: v.optional(v.string()),
    decision: v.optional(v.union(v.literal('approved'), v.literal('rejected'))),
    watchUrl: v.optional(v.string()),
    controlUrl: v.optional(v.string()),
    operatorLease: v.optional(v.string()),
    leaseGeneration: v.number(),
    leaseExpiresAt: v.optional(v.number()),
    review: v.optional(
      v.object({
        desk: v.optional(v.string()),
        checkCode: v.optional(v.string()),
        cartRef: v.optional(v.string()),
        method: v.optional(v.string()),
        arrival: v.optional(v.string()),
        total: v.optional(v.string()),
        agentReport: v.optional(v.string()),
      }),
    ),
    gate: v.optional(v.any()),
    lastTaskResult: v.optional(v.any()),
    pollFailures: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index('by_mission', ['missionId'])
    .index('by_workspace', ['workspaceId']),

  workspaceSettings: defineTable({
    workspaceId: v.id('workspaces'),
    workspaceName: v.string(),
    shippingLimitCents: v.number(),
    deadline: v.string(),
    updatedAt: v.number(),
  }).index('by_workspace', ['workspaceId']),

  liveGates: defineTable({
    key: v.string(),
    buildId: v.string(),
    passed: v.boolean(),
    checks: v.any(),
    updatedAt: v.number(),
  }).index('by_key', ['key']),
});
