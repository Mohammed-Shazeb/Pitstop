import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { solvePurchasePlan, type QuoteEvidence } from './solver/optimize';
import { usePitStopBackend } from './backend/PitStopBackend';
import {
  DecisionExport,
  InspectorDrawer,
  JudgeScenarios,
  LiveReceiptBanner,
  ModePills,
} from './backend/JudgeChrome';
import {
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Bell,
  Settings,
  ChevronDown,
  ChevronRight,
  ArrowUpRight,
  ArrowRight,
  Check,
  X,
  AlertTriangle,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Search,
  RefreshCw,
  ArrowLeft,
  ShieldCheck,
  Clock,
  Sliders,
  Download,
  FileText,
  History as HistoryIcon,
  Activity as ActivityIcon,
  Layers,
  Eye,
  Hand,
  SkipForward,
  Monitor,
  Trash2,
  CheckCircle2,
  XCircle,
  Truck,
  Package,
  ExternalLink,
} from 'lucide-react';

// ============================================================================
// 1. TYPED INTERFACES & DOMAIN MODEL
// ============================================================================

export type MissionStatus =
  | 'IDLE'
  | 'DISPATCHING'
  | 'RUNNING'
  | 'AWAITING_HUMAN'
  | 'HUMAN_CONTROL'
  | 'RESUMING'
  | 'EVALUATING'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELED';

export type AgentId = 'agent-01' | 'agent-02' | 'agent-03';

export type AgentStatus =
  | 'IDLE'
  | 'CONNECTING'
  | 'WORKING'
  | 'AWAITING_HUMAN'
  | 'HUMAN_CONTROL'
  | 'RESUMING'
  | 'VERIFIED'
  | 'REJECTED'
  | 'MISSED_DEADLINE';

export type NavTab = 'missions' | 'activity' | 'history' | 'replay';

export interface ApprovalRule {
  targetUnits: number;
  deadline: string;
  shippingLimit: number;
  suppliersCount: number;
}

export interface SupplierQuote {
  agentId: AgentId;
  supplierName: string;
  availableUnits: number;
  selectedUnits: number;
  merchandiseCost: number;
  shippingCost: number;
  totalCost: number;
  deliveryDay: string;
  meetsDeadline: boolean;
  fullOrderPrice?: number;
  shippingMethod?: 'express' | 'standard';
  lotMode?: '50-lot' | '100-full';
  approved?: boolean;
}

export interface BrowserSession {
  agentId: AgentId;
  code: string;
  supplierName: string;
  url: string;
  status: AgentStatus;
  step: number;
  maxSteps: number;
  progress: number;
  elapsedMs: number;
  actionLabel: string;
  cursor: { x: number; y: number; visible: boolean; clicking: boolean };
  searchText: string;
  quote: SupplierQuote | null;
  // Portal-specific interactive states
  paperlineLot: '50-lot' | '100-full';
  paperlineShipping: 'express' | 'standard';
  paperlineExpanded: boolean;
  paperlineInCart: boolean;
  stockroomQty: number;
  northstarInspected: boolean;
  actionsCount: number;
}

export interface Intervention {
  id: string;
  agentId: AgentId;
  supplierName: string;
  title: string;
  reason: string;
  amount: number;
  limit: number;
  overage: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  resolvedBy?: string;
  resolvedAt?: string;
}

export interface Decision {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  details: string;
  impact: string;
}

export interface ReplaySnapshot {
  missionStatus: MissionStatus;
  sessions: Record<AgentId, {
    status: AgentStatus;
    step: number;
    progress: number;
    actionLabel: string;
    cursor: { x: number; y: number; visible: boolean; clicking: boolean };
    searchText: string;
    paperlineLot: '50-lot' | '100-full';
    paperlineShipping: 'express' | 'standard';
    paperlineInCart: boolean;
    quote: SupplierQuote | null;
  }>;
  intervention: Intervention | null;
}

export interface TimelineEvent {
  id: string;
  timestamp: string;
  elapsedMs: number;
  actor: string;
  actorType: AgentId | 'system' | 'human';
  message: string;
  category: 'dispatch' | 'discovery' | 'shipping' | 'intervention' | 'decision' | 'resume' | 'complete';
  snapshot?: ReplaySnapshot;
}

export interface PurchaseAllocation {
  agentId: AgentId;
  supplierName: string;
  units: number;
  merchandise: number;
  shipping: number;
  shippingLabel: string;
  delivery: string;
  total: number;
}

export interface PurchasePlan {
  allocations: PurchaseAllocation[];
  totalCost: number;
  totalUnits: number;
  singleSupplierAlternative: number;
  potentialSavings: number;
  savingsPercent: number;
  meetsDeadline: boolean;
  status: 'WAITING' | 'PARTIAL' | 'OPTIMAL' | 'FALLBACK_SINGLE' | 'INCOMPLETE';
  note: string;
}

export interface MissionResult {
  id: string;
  jobCode: string;
  title: string;
  date: string;
  agentsCount: number;
  interventionsCount: number;
  durationMs: number;
  humanControlMs: number;
  actionsCount: number;
  potentialSavings: number;
  recommendedTotal: number;
  singleSupplierAlternative: number;
  status: 'COMPLETED' | 'CANCELED' | 'FAILED';
  plan: PurchasePlan;
  events: TimelineEvent[];
  decisions: Decision[];
  rule: ApprovalRule;
  isExample?: boolean;
}

export interface AppSettings {
  workspaceName: string;
  shippingLimit: number;
  soundEnabled: boolean;
  reducedMotion: boolean;
  playbackSpeed: 0.5 | 1 | 2;
  presentationMode: boolean;
}

// ============================================================================
// 2. CONSTANTS, SCENARIO DATA & UTILITIES
// ============================================================================

const STORAGE_KEYS = {
  HISTORY: 'pitstop_mission_history_v1',
  SETTINGS: 'pitstop_settings_v1',
};

const SCENARIO = {
  JOB_CODE: 'JOB 0042',
  TITLE: 'Rescue the print order.',
  CUSTOMER_ORDER_VALUE: 900,
  PAPER_STOCK_NAME: 'Mohawk Superfine 120lb Uncoated',
  PAPER_SKU: 'MSF-120-WHT',
  NORTHSTAR: {
    name: 'Northstar',
    url: 'northstar-dist.example/catalog/paper',
    units: 100,
    merchandise: 118,
    shipping: 24,
    total: 142,
    delivery: 'Friday',
  },
  PAPERLINE: {
    name: 'Paperline',
    url: 'paperline.example/checkout/shipping',
    fullUnits: 100,
    fullTotal: 310,
    lotUnits: 50,
    lotMerchandise: 40,
    expressShipping: 118,
    expressDelivery: 'Thursday',
    standardShipping: 0,
    standardDelivery: 'Friday',
  },
  STOCKROOM: {
    name: 'Stockroom',
    url: 'stockroom.example/wholesale/lots',
    units: 50,
    merchandise: 40,
    shipping: 0,
    total: 40,
    delivery: 'Thursday',
  },
};

function formatTimeOfDay(date: Date = new Date()): string {
  return date.toTimeString().slice(0, 8);
}

function formatElapsed(ms: number): string {
  const safe = Math.max(0, ms);
  const mins = Math.floor(safe / 60000);
  const secs = Math.floor((safe % 60000) / 1000);
  const tenths = Math.floor((safe % 1000) / 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

function formatCurrency(amount: number, decimals = 2): string {
  return `$${amount.toFixed(decimals)}`;
}

function safeStorageGet<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeStorageSet<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or sandbox restrictions
  }
}

// Web Audio API subtle mechanical sound synthesizer
let sharedAudioCtx: AudioContext | null = null;
function playMechanicalSound(
  type: 'dispatch' | 'tick' | 'intervention' | 'takeover' | 'handback' | 'complete',
  enabled: boolean
) {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioContextCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioContextCtor();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    const ctx = sharedAudioCtx;
    const now = ctx.currentTime;

    const tone = (freq: number, startOffset: number, dur: number, gainVal: number, wave: OscillatorType = 'sine') => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(gainVal, now + startOffset + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + dur + 0.02);
    };

    switch (type) {
      case 'dispatch':
        tone(320, 0, 0.06, 0.06, 'triangle');
        tone(480, 0.07, 0.09, 0.05, 'triangle');
        tone(640, 0.16, 0.12, 0.04, 'sine');
        break;
      case 'tick':
        tone(760, 0, 0.025, 0.02, 'triangle');
        break;
      case 'intervention':
        tone(520, 0, 0.14, 0.07, 'sine');
        tone(390, 0.16, 0.22, 0.07, 'sine');
        break;
      case 'takeover':
        tone(420, 0, 0.05, 0.05, 'triangle');
        tone(580, 0.06, 0.08, 0.05, 'sine');
        break;
      case 'handback':
        tone(480, 0, 0.06, 0.05, 'sine');
        tone(720, 0.07, 0.11, 0.05, 'sine');
        break;
      case 'complete':
        tone(523.25, 0, 0.14, 0.05, 'sine');
        tone(659.25, 0.11, 0.16, 0.05, 'sine');
        tone(783.99, 0.22, 0.28, 0.05, 'sine');
        break;
    }
  } catch {
    // Audio blocked or unavailable
  }
}

// ============================================================================
// 3. INITIAL SESSION FACTORY & RECOMMENDATION ENGINE
// ============================================================================

function createInitialSessions(): Record<AgentId, BrowserSession> {
  return {
    'agent-01': {
      agentId: 'agent-01',
      code: '01',
      supplierName: 'Northstar',
      url: 'northstar-dist.example',
      status: 'IDLE',
      step: 0,
      maxSteps: 5,
      progress: 0,
      elapsedMs: 0,
      actionLabel: 'Standby',
      cursor: { x: 18, y: 22, visible: false, clicking: false },
      searchText: '',
      quote: null,
      paperlineLot: '50-lot',
      paperlineShipping: 'express',
      paperlineExpanded: false,
      paperlineInCart: false,
      stockroomQty: 50,
      northstarInspected: false,
      actionsCount: 0,
    },
    'agent-02': {
      agentId: 'agent-02',
      code: '02',
      supplierName: 'Paperline',
      url: 'paperline.example',
      status: 'IDLE',
      step: 0,
      maxSteps: 7,
      progress: 0,
      elapsedMs: 0,
      actionLabel: 'Standby',
      cursor: { x: 20, y: 24, visible: false, clicking: false },
      searchText: '',
      quote: null,
      paperlineLot: '50-lot',
      paperlineShipping: 'express',
      paperlineExpanded: false,
      paperlineInCart: false,
      stockroomQty: 50,
      northstarInspected: false,
      actionsCount: 0,
    },
    'agent-03': {
      agentId: 'agent-03',
      code: '03',
      supplierName: 'Stockroom',
      url: 'stockroom.example',
      status: 'IDLE',
      step: 0,
      maxSteps: 5,
      progress: 0,
      elapsedMs: 0,
      actionLabel: 'Standby',
      cursor: { x: 22, y: 22, visible: false, clicking: false },
      searchText: '',
      quote: null,
      paperlineLot: '50-lot',
      paperlineShipping: 'express',
      paperlineExpanded: false,
      paperlineInCart: false,
      stockroomQty: 50,
      northstarInspected: false,
      actionsCount: 0,
    },
  };
}

function quotesFromSessions(
  sessions: Record<AgentId, BrowserSession>,
  intervention: Intervention | null,
): QuoteEvidence[] {
  const now = Date.now();
  const expiresAt = now + 60_000;
  const quotes: QuoteEvidence[] = [];
  const q1 = sessions['agent-01'].quote;
  const q2 = sessions['agent-02'].quote;
  const q3 = sessions['agent-03'].quote;
  if (q1) {
    quotes.push({
      supplier: 'Northstar',
      lotId: '100',
      units: q1.selectedUnits,
      stock: q1.availableUnits,
      itemCents: Math.round(q1.merchandiseCost * 100),
      freightCents: Math.round(q1.shippingCost * 100),
      deliveryDay: q1.deliveryDay === 'Friday' ? 'Friday' : 'Thursday',
      currency: 'USD',
      version: 1,
      expiresAt,
      verified: true,
    });
  }
  quotes.push({
    supplier: 'Paperline',
    lotId: '100-full',
    units: 100,
    stock: 100,
    itemCents: 31000,
    freightCents: 0,
    deliveryDay: 'Thursday',
    currency: 'USD',
    version: 1,
    expiresAt,
    verified: !!q2 || intervention?.status === 'REJECTED',
  });
  if (q2) {
    const rejected = intervention?.status === 'REJECTED';
    const standard = rejected || sessions['agent-02'].paperlineShipping === 'standard';
    quotes.push({
      supplier: 'Paperline',
      lotId: '50-lot',
      units: 50,
      stock: 50,
      itemCents: 4000,
      freightCents: standard ? 0 : 11800,
      deliveryDay: standard ? 'Friday' : 'Thursday',
      currency: 'USD',
      version: 1,
      expiresAt,
      verified: true,
    });
  }
  if (q3) {
    quotes.push({
      supplier: 'Stockroom',
      lotId: '50',
      units: q3.selectedUnits,
      stock: q3.availableUnits,
      itemCents: Math.round(q3.merchandiseCost * 100),
      freightCents: Math.round(q3.shippingCost * 100),
      deliveryDay: 'Thursday',
      currency: 'USD',
      version: 1,
      expiresAt,
      verified: true,
    });
  }
  return quotes;
}

function computePurchasePlan(
  sessions: Record<AgentId, BrowserSession>,
  intervention: Intervention | null,
  rule: ApprovalRule
): PurchasePlan {
  const quotes = quotesFromSessions(sessions, intervention);
  const expressApproved =
    intervention?.status === 'APPROVED' || rule.shippingLimit >= SCENARIO.PAPERLINE.expressShipping;
  const solved = solvePurchasePlan(quotes, {
    demand: rule.targetUnits,
    deadline: rule.deadline === 'Friday' ? 'Friday' : 'Thursday',
    shippingLimitCents: Math.round(rule.shippingLimit * 100),
    now: Date.now(),
    expressApproved,
  });
  const allocations: PurchaseAllocation[] = solved.allocations.map((row) => ({
    agentId: row.supplier === 'Northstar' ? 'agent-01' : row.supplier === 'Paperline' ? 'agent-02' : 'agent-03',
    supplierName: row.lotId === '100-full' ? 'Paperline (Full Order)' : row.supplier,
    units: row.units,
    merchandise: row.itemCents / 100,
    shipping: row.freightCents / 100,
    shippingLabel: row.freightCents === 0 ? 'Included' : row.freightCents === 11800 ? 'Express' : 'Freight',
    delivery: row.deliveryDay,
    total: row.totalCents / 100,
  }));
  const totalCost = (solved.totalCents ?? 0) / 100;
  const singleSupplierAlternative = (solved.singleSupplierAlternativeCents ?? SCENARIO.PAPERLINE.fullTotal * 100) / 100;
  const potentialSavings = (solved.potentialSavingsCents ?? 0) / 100;
  return {
    allocations,
    totalCost,
    totalUnits: solved.totalUnits,
    singleSupplierAlternative,
    potentialSavings,
    savingsPercent: singleSupplierAlternative > 0 ? (potentialSavings / singleSupplierAlternative) * 100 : 0,
    meetsDeadline: solved.meetsDeadline,
    status: solved.status === 'NONE' ? 'WAITING' : solved.status,
    note: solved.note,
  };
}

function createSampleHistoryMission(): MissionResult {
  const rule: ApprovalRule = {
    targetUnits: 100,
    deadline: 'Thursday',
    shippingLimit: 100,
    suppliersCount: 3,
  };
  const plan: PurchasePlan = {
    allocations: [
      {
        agentId: 'agent-02',
        supplierName: 'Paperline',
        units: 50,
        merchandise: 40,
        shipping: 118,
        shippingLabel: 'Express',
        delivery: 'Thursday',
        total: 158,
      },
      {
        agentId: 'agent-03',
        supplierName: 'Stockroom',
        units: 50,
        merchandise: 40,
        shipping: 0,
        shippingLabel: 'Included',
        delivery: 'Thursday',
        total: 40,
      },
    ],
    totalCost: 198,
    totalUnits: 100,
    singleSupplierAlternative: 310,
    potentialSavings: 112,
    savingsPercent: 36.129,
    meetsDeadline: true,
    status: 'OPTIMAL',
    note: 'Split order across Paperline and Stockroom meets Thursday deadline for $112 less than single-supplier.',
  };

  const makeSnap = (
    missionStatus: MissionStatus,
    s1: Partial<ReplaySnapshot['sessions']['agent-01']>,
    s2: Partial<ReplaySnapshot['sessions']['agent-02']>,
    s3: Partial<ReplaySnapshot['sessions']['agent-03']>,
    intervention: Intervention | null = null
  ): ReplaySnapshot => ({
    missionStatus,
    sessions: {
      'agent-01': {
        status: 'WORKING',
        step: 1,
        progress: 20,
        actionLabel: 'Opening catalog',
        cursor: { x: 24, y: 30, visible: true, clicking: false },
        searchText: 'Mohawk 120lb',
        paperlineLot: '50-lot',
        paperlineShipping: 'express',
        paperlineInCart: false,
        quote: null,
        ...s1,
      },
      'agent-02': {
        status: 'WORKING',
        step: 1,
        progress: 20,
        actionLabel: 'Opening marketplace',
        cursor: { x: 30, y: 28, visible: true, clicking: false },
        searchText: 'Mohawk 120lb',
        paperlineLot: '50-lot',
        paperlineShipping: 'express',
        paperlineInCart: false,
        quote: null,
        ...s2,
      },
      'agent-03': {
        status: 'WORKING',
        step: 1,
        progress: 20,
        actionLabel: 'Opening inventory',
        cursor: { x: 26, y: 32, visible: true, clicking: false },
        searchText: 'Mohawk 120lb',
        paperlineLot: '50-lot',
        paperlineShipping: 'express',
        paperlineInCart: false,
        quote: null,
        ...s3,
      },
    },
    intervention,
  });

  const q1: SupplierQuote = {
    agentId: 'agent-01',
    supplierName: 'Northstar',
    availableUnits: 100,
    selectedUnits: 100,
    merchandiseCost: 118,
    shippingCost: 24,
    totalCost: 142,
    deliveryDay: 'Friday',
    meetsDeadline: false,
  };
  const q3: SupplierQuote = {
    agentId: 'agent-03',
    supplierName: 'Stockroom',
    availableUnits: 50,
    selectedUnits: 50,
    merchandiseCost: 40,
    shippingCost: 0,
    totalCost: 40,
    deliveryDay: 'Thursday',
    meetsDeadline: true,
  };
  const q2: SupplierQuote = {
    agentId: 'agent-02',
    supplierName: 'Paperline',
    availableUnits: 100,
    selectedUnits: 50,
    merchandiseCost: 40,
    shippingCost: 118,
    totalCost: 158,
    deliveryDay: 'Thursday',
    meetsDeadline: true,
    fullOrderPrice: 310,
    shippingMethod: 'express',
    lotMode: '50-lot',
  };

  const pendingInt: Intervention = {
    id: 'int-sample',
    agentId: 'agent-02',
    supplierName: 'Paperline',
    title: 'Shipping exceeds your approval limit.',
    reason: 'Express shipping costs $118, exceeding your $100 approval rule.',
    amount: 118,
    limit: 100,
    overage: 18,
    status: 'PENDING',
  };

  const events: TimelineEvent[] = [
    {
      id: 'ex-1',
      timestamp: '10:14:00',
      elapsedMs: 0,
      actor: 'PitStop',
      actorType: 'system',
      message: 'Dispatched 3 browser agents in parallel.',
      category: 'dispatch',
      snapshot: makeSnap('RUNNING', {}, {}, {}),
    },
    {
      id: 'ex-2',
      timestamp: '10:14:03',
      elapsedMs: 3000,
      actor: 'Agent 02',
      actorType: 'agent-02',
      message: 'Found 50-unit lot ($40) and full-order option ($310) on Paperline.',
      category: 'discovery',
      snapshot: makeSnap(
        'RUNNING',
        { step: 3, progress: 60, actionLabel: 'Checking warehouse delivery' },
        { step: 4, progress: 55, actionLabel: 'Adding 50-unit lot to cart', paperlineInCart: true },
        { step: 3, progress: 65, actionLabel: 'Verifying wholesale stock' }
      ),
    },
    {
      id: 'ex-3',
      timestamp: '10:14:06',
      elapsedMs: 6000,
      actor: 'Agent 01',
      actorType: 'agent-01',
      message: 'Northstar ($142 delivered) arrives Friday — misses Thursday deadline.',
      category: 'discovery',
      snapshot: makeSnap(
        'RUNNING',
        { status: 'MISSED_DEADLINE', step: 5, progress: 100, actionLabel: 'Misses Thursday deadline', quote: q1, cursor: { x: 75, y: 76, visible: false, clicking: false } },
        { step: 5, progress: 70, actionLabel: 'Calculating express shipping', paperlineInCart: true },
        { step: 4, progress: 85, actionLabel: 'Confirming Thursday quote' }
      ),
    },
    {
      id: 'ex-4',
      timestamp: '10:14:07',
      elapsedMs: 7500,
      actor: 'Agent 03',
      actorType: 'agent-03',
      message: 'Stockroom confirmed 50 units for $40 delivered Thursday.',
      category: 'discovery',
      snapshot: makeSnap(
        'RUNNING',
        { status: 'MISSED_DEADLINE', step: 5, progress: 100, actionLabel: 'Misses Thursday deadline', quote: q1, cursor: { x: 75, y: 76, visible: false, clicking: false } },
        { step: 5, progress: 78, actionLabel: 'Reading shipping rates', paperlineInCart: true },
        { status: 'VERIFIED', step: 5, progress: 100, actionLabel: 'Quote verified: $40 delivered', quote: q3, cursor: { x: 72, y: 74, visible: false, clicking: false } }
      ),
    },
    {
      id: 'ex-5',
      timestamp: '10:14:10',
      elapsedMs: 10000,
      actor: 'PitStop',
      actorType: 'system',
      message: 'Human approval requested — Paperline express shipping is $118 (+$18 over limit).',
      category: 'intervention',
      snapshot: makeSnap(
        'AWAITING_HUMAN',
        { status: 'MISSED_DEADLINE', step: 5, progress: 100, actionLabel: 'Misses Thursday deadline', quote: q1, cursor: { x: 75, y: 76, visible: false, clicking: false } },
        { status: 'AWAITING_HUMAN', step: 6, progress: 85, actionLabel: 'Paused at $118 shipping gate', paperlineInCart: true, quote: q2, cursor: { x: 64, y: 62, visible: true, clicking: false } },
        { status: 'VERIFIED', step: 5, progress: 100, actionLabel: 'Quote verified: $40 delivered', quote: q3, cursor: { x: 72, y: 74, visible: false, clicking: false } },
        pendingInt
      ),
    },
    {
      id: 'ex-6',
      timestamp: '10:14:18',
      elapsedMs: 18000,
      actor: 'Operator',
      actorType: 'human',
      message: 'Approved $118 express shipping on Paperline.',
      category: 'decision',
      snapshot: makeSnap(
        'RESUMING',
        { status: 'MISSED_DEADLINE', step: 5, progress: 100, actionLabel: 'Misses Thursday deadline', quote: q1, cursor: { x: 75, y: 76, visible: false, clicking: false } },
        { status: 'RESUMING', step: 6, progress: 92, actionLabel: 'Resuming from checkout', paperlineInCart: true, quote: q2, cursor: { x: 64, y: 74, visible: true, clicking: true } },
        { status: 'VERIFIED', step: 5, progress: 100, actionLabel: 'Quote verified: $40 delivered', quote: q3, cursor: { x: 72, y: 74, visible: false, clicking: false } },
        { ...pendingInt, status: 'APPROVED', resolvedBy: 'Operator', resolvedAt: '10:14:18' }
      ),
    },
    {
      id: 'ex-7',
      timestamp: '10:14:21',
      elapsedMs: 21000,
      actor: 'PitStop',
      actorType: 'system',
      message: 'Recommended split-order plan prepared: $198 total ($112 potential savings).',
      category: 'complete',
      snapshot: makeSnap(
        'COMPLETED',
        { status: 'MISSED_DEADLINE', step: 5, progress: 100, actionLabel: 'Misses Thursday deadline', quote: q1, cursor: { x: 75, y: 76, visible: false, clicking: false } },
        { status: 'VERIFIED', step: 7, progress: 100, actionLabel: 'Order review prepared ($158)', paperlineInCart: true, quote: { ...q2, approved: true }, cursor: { x: 64, y: 74, visible: false, clicking: false } },
        { status: 'VERIFIED', step: 5, progress: 100, actionLabel: 'Quote verified: $40 delivered', quote: q3, cursor: { x: 72, y: 74, visible: false, clicking: false } },
        { ...pendingInt, status: 'APPROVED', resolvedBy: 'Operator', resolvedAt: '10:14:18' }
      ),
    },
  ];

  return {
    id: 'sample-job-0041',
    jobCode: 'JOB 0041',
    title: 'Rescue the print order (Sample)',
    date: 'Yesterday, 10:14',
    agentsCount: 3,
    interventionsCount: 1,
    durationMs: 21000,
    humanControlMs: 8000,
    actionsCount: 19,
    potentialSavings: 112,
    recommendedTotal: 198,
    singleSupplierAlternative: 310,
    status: 'COMPLETED',
    plan,
    events,
    decisions: [
      {
        id: 'dec-sample-1',
        timestamp: '10:14:18',
        actor: 'Operator',
        action: 'Approved $118 Express Shipping',
        details: 'Paperline 50-unit lot ($40 + $118 express)',
        impact: 'Unlocked $198 split order ($112 below $310 single-supplier)',
      },
    ],
    rule,
    isExample: true,
  };
}

// ============================================================================
// 4. BRAND MARK & CUSTOM SVG ILLUSTRATIONS
// ============================================================================

const PitStopLogo: React.FC<{ variant?: 'dark' | 'cobalt' | 'light'; size?: number }> = ({
  variant = 'dark',
  size = 26,
}) => {
  const fill = variant === 'cobalt' ? '#244BFF' : variant === 'light' ? '#FFFFFF' : '#111210';
  const accent = variant === 'light' ? '#FFFFFF' : '#244BFF';
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-label="PITSTOP Mark">
      {/* Diagonal racing stripes + geometric P + subtle pause bars */}
      <path d="M5 26L10.5 6H15L9.5 26H5Z" fill={fill} />
      <path d="M12.5 26L18 6H22.2C25.9 6 28 8.3 27.1 12.2C26.2 16.1 23.1 18.2 19.2 18.2H17.3L15.2 26H12.5ZM18.4 14.3H19.9C21.6 14.3 22.8 13.4 23.1 11.9C23.5 10.4 22.6 9.6 21 9.6H19.6L18.4 14.3Z" fill={fill} />
      {/* Subtle precision pause bars integrated bottom-right */}
      <rect x="22" y="20.5" width="2.4" height="5.5" rx="0.6" fill={accent} />
      <rect x="26" y="20.5" width="2.4" height="5.5" rx="0.6" fill={accent} />
    </svg>
  );
};

const LauncherIllustration: React.FC<{ reducedMotion?: boolean }> = ({ reducedMotion }) => {
  return (
    <div className="relative mx-auto w-full max-w-[460px] select-none">
      <svg viewBox="0 0 460 148" fill="none" className="w-full h-auto">
        {/* Technical subtle grid markings */}
        <pattern id="pit-grid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#DDDFD7" strokeWidth="0.6" />
        </pattern>
        <rect x="10" y="8" width="440" height="132" fill="url(#pit-grid)" opacity="0.55" />

        {/* Crosshair registration marks */}
        <path d="M10 14V8H16M444 8H450V14M10 134V140H16M444 140H450V134" stroke="#C7CAC0" strokeWidth="1" />

        {/* Connection telemetry lines from 3 windows to central human control node */}
        <path d="M92 66 V94 H230 V112" stroke="#141414" strokeWidth="1.1" strokeDasharray="3 3" />
        <path d="M230 66 V112" stroke="#141414" strokeWidth="1.2" />
        <path d="M368 66 V94 H230 V112" stroke="#141414" strokeWidth="1.1" strokeDasharray="3 3" />

        {/* Animated signal pulses */}
        {!reducedMotion && (
          <>
            <circle r="3" fill="#244BFF">
              <animateMotion dur="2.6s" repeatCount="indefinite" path="M92 66 V94 H230 V112" />
            </circle>
            <circle r="3" fill="#FF4D24">
              <animateMotion dur="2.0s" repeatCount="indefinite" path="M230 66 V112" />
            </circle>
            <circle r="3" fill="#244BFF">
              <animateMotion dur="2.9s" repeatCount="indefinite" path="M368 66 V94 H230 V112" />
            </circle>
          </>
        )}

        {/* Window 01 — Left */}
        <g transform="translate(36, 16)">
          <rect width="112" height="50" rx="5" fill="#FFFFFF" stroke="#141414" strokeWidth="1.15" />
          <line x1="0" y1="12" x2="112" y2="12" stroke="#DDDFD7" strokeWidth="1" />
          <circle cx="8" cy="6" r="1.8" fill="#244BFF" />
          <rect x="14" y="4.5" width="38" height="3" rx="1" fill="#ECEDE7" />
          <text x="95" y="8.5" fontFamily="IBM Plex Mono, monospace" fontSize="6.5" fill="#767970">01</text>
          <rect x="10" y="19" width="54" height="5" rx="1" fill="#ECEDE7" />
          <rect x="10" y="28" width="90" height="4" rx="1" fill="#F5F5F0" />
          <rect x="10" y="36" width="42" height="6" rx="1.5" fill="#E9EEFF" />
          {/* Moving cursor 01 */}
          <g className={reducedMotion ? '' : 'pit-float-1'}>
            <path d="M58 26 L58 37 L61.5 34 L65 38.5 L66.5 37.3 L63 32.8 L67 32.2 Z" fill="#244BFF" stroke="#FFFFFF" strokeWidth="0.7" />
          </g>
        </g>

        {/* Window 02 — Center (Intervention highlight) */}
        <g transform="translate(174, 16)">
          <rect width="112" height="50" rx="5" fill="#FFFFFF" stroke="#FF4D24" strokeWidth="1.35" />
          <line x1="0" y1="12" x2="112" y2="12" stroke="#FFD6CC" strokeWidth="1" />
          <circle cx="8" cy="6" r="2" fill="#FF4D24" />
          <rect x="14" y="4.5" width="44" height="3" rx="1" fill="#FFF0EA" />
          <text x="95" y="8.5" fontFamily="IBM Plex Mono, monospace" fontSize="6.5" fill="#FF4D24">02</text>
          <rect x="10" y="19" width="60" height="5" rx="1" fill="#ECEDE7" />
          <rect x="10" y="28" width="46" height="12" rx="2" fill="#FFF0EA" stroke="#FF4D24" strokeWidth="0.8" />
          <text x="16" y="36.5" fontFamily="IBM Plex Mono, monospace" fontSize="7" fontWeight="600" fill="#FF4D24">$118</text>
          <rect x="62" y="28" width="38" height="12" rx="2" fill="#F5F5F0" />
        </g>

        {/* Window 03 — Right */}
        <g transform="translate(312, 16)">
          <rect width="112" height="50" rx="5" fill="#FFFFFF" stroke="#141414" strokeWidth="1.15" />
          <line x1="0" y1="12" x2="112" y2="12" stroke="#DDDFD7" strokeWidth="1" />
          <circle cx="8" cy="6" r="1.8" fill="#14804A" />
          <rect x="14" y="4.5" width="38" height="3" rx="1" fill="#ECEDE7" />
          <text x="95" y="8.5" fontFamily="IBM Plex Mono, monospace" fontSize="6.5" fill="#767970">03</text>
          <rect x="10" y="19" width="48" height="5" rx="1" fill="#ECEDE7" />
          <rect x="10" y="28" width="88" height="4" rx="1" fill="#F5F5F0" />
          <rect x="10" y="36" width="52" height="6" rx="1.5" fill="#E9F5EE" />
          <g className={reducedMotion ? '' : 'pit-float-2'}>
            <path d="M68 24 L68 35 L71.5 32 L75 36.5 L76.5 35.3 L73 30.8 L77 30.2 Z" fill="#141414" stroke="#FFFFFF" strokeWidth="0.7" />
          </g>
        </g>

        {/* Central Human Control Point */}
        <g transform="translate(178, 108)">
          <rect width="104" height="24" rx="12" fill="#111210" />
          <circle cx="14" cy="12" r="3.5" fill="#FF4D24" />
          <text x="24" y="15" fontFamily="IBM Plex Mono, monospace" fontSize="8" fill="#FFFFFF" letterSpacing="0.06em">
            HUMAN GATE
          </text>
        </g>
      </svg>
    </div>
  );
};

// Custom Vector Agent Cursor
const AgentCursor: React.FC<{
  x: number;
  y: number;
  visible: boolean;
  clicking: boolean;
  agentCode: string;
  color: string;
  reducedMotion?: boolean;
}> = ({ x, y, visible, clicking, agentCode, color, reducedMotion }) => {
  if (!visible) return null;
  return (
    <div
      className="pointer-events-none absolute z-30 select-none"
      style={{
        left: `${x}%`,
        top: `${y}%`,
        transition: reducedMotion
          ? 'none'
          : 'left 620ms cubic-bezier(0.22, 1, 0.36, 1), top 620ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      {/* Subtle click ripple */}
      {clicking && (
        <span
          className="absolute -left-2 -top-2 h-6 w-6 rounded-full animate-ping opacity-50"
          style={{ backgroundColor: color }}
        />
      )}
      <svg
        width="18"
        height="18"
        viewBox="0 0 20 20"
        fill="none"
        className="drop-shadow-sm"
        style={{
          transform: clicking ? 'scale(0.86)' : 'scale(1)',
          transition: 'transform 120ms ease',
        }}
      >
        <path
          d="M3 2L16.5 10.2L10.2 11.4L7.2 17.5L3 2Z"
          fill={color}
          stroke="#FFFFFF"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className="ml-2 -mt-1 inline-block rounded px-1 py-0.5 font-mono text-[9px] font-medium text-white shadow-sm"
        style={{ backgroundColor: color }}
      >
        A{agentCode}
      </span>
    </div>
  );
};

// ============================================================================
// 5. THREE DISTINCT MINIATURE SUPPLIER PORTALS
// ============================================================================

const NorthstarPortal: React.FC<{ session: BrowserSession; interactive?: boolean }> = ({
  session,
}) => {
  const showResults = session.step >= 2;
  const showDetail = session.step >= 3;
  const showShipping = session.step >= 4;
  const showVerdict = session.step >= 5;

  return (
    <div className="flex h-full flex-col bg-white text-[#141414] text-xs select-none">
      {/* Traditional Industrial Navy Header */}
      <div className="flex items-center justify-between bg-[#132238] px-3 py-2 text-white">
        <div className="flex items-center gap-1.5">
          <div className="h-3.5 w-3.5 rounded-sm bg-[#3B82F6] flex items-center justify-center font-mono text-[8px] font-bold">
            N
          </div>
          <span className="font-semibold tracking-tight text-[11px]">NORTHSTAR INDUSTRIAL</span>
        </div>
        <span className="font-mono text-[9px] text-slate-300">DIST-MIDWEST</span>
      </div>

      {/* Industrial Search Strip */}
      <div className="border-b border-slate-200 bg-slate-50 px-3 py-2">
        <div className="flex items-center gap-1.5 rounded border border-slate-300 bg-white px-2 py-1">
          <Search className="h-3 w-3 text-slate-400" />
          <span className="font-mono text-[10px] text-slate-700 truncate">
            {session.searchText || 'Search warehouse SKU...'}
            {session.status === 'WORKING' && session.step === 1 && (
              <span className="inline-block w-1 h-3 bg-[#244BFF] ml-0.5 animate-pulse align-middle" />
            )}
          </span>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {!showResults ? (
          <div className="space-y-2 pt-2">
            <div className="h-3 w-2/3 rounded bg-slate-100 animate-pulse" />
            <div className="h-10 w-full rounded bg-slate-100 animate-pulse" />
            <div className="h-10 w-full rounded bg-slate-100 animate-pulse" />
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <span className="font-mono text-[9px] uppercase tracking-wider text-slate-500">
                WAREHOUSE INVENTORY TABLE
              </span>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[9px] text-slate-600">
                1 MATCH
              </span>
            </div>

            {/* Compact Product Table */}
            <div className="rounded border border-slate-200 overflow-hidden">
              <div className="grid grid-cols-12 bg-slate-100 px-2 py-1 font-mono text-[9px] text-slate-600">
                <span className="col-span-5">SKU / STOCK</span>
                <span className="col-span-3 text-right">AVAIL</span>
                <span className="col-span-4 text-right">100-UNIT</span>
              </div>
              <div
                className={`grid grid-cols-12 items-center px-2 py-2 border-t border-slate-200 transition-colors ${
                  showDetail ? 'bg-blue-50/70' : 'bg-white'
                }`}
              >
                <div className="col-span-5">
                  <div className="font-semibold text-[11px] text-slate-900">Mohawk 120lb</div>
                  <div className="font-mono text-[9px] text-slate-500">MSF-120-WHT</div>
                </div>
                <div className="col-span-3 text-right font-mono text-[10px] text-emerald-700 font-medium">
                  100 u
                </div>
                <div className="col-span-4 text-right font-mono text-[11px] font-semibold text-slate-900">
                  $118.00
                </div>
              </div>
            </div>

            {showDetail && (
              <div className="rounded border border-slate-200 bg-slate-50 p-2.5 space-y-1.5">
                <div className="flex justify-between text-[10px]">
                  <span className="text-slate-500">100 units merchandise</span>
                  <span className="font-mono font-medium">$118.00</span>
                </div>
                <div className="flex justify-between text-[10px]">
                  <span className="text-slate-500">Regional freight</span>
                  <span className="font-mono font-medium">{showShipping ? '$24.00' : 'Calculating...'}</span>
                </div>
                {showShipping && (
                  <div className="flex justify-between border-t border-slate-200 pt-1.5 text-[11px] font-semibold">
                    <span>Delivered Total</span>
                    <span className="font-mono">$142.00</span>
                  </div>
                )}
              </div>
            )}

            {showVerdict && (
              <div className="rounded border border-amber-300 bg-[#FEF6E7] p-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-semibold text-[#B77509]">
                    EST. DELIVERY: FRIDAY
                  </span>
                  <span className="rounded bg-amber-200/70 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#8A5604]">
                    MISSES DEADLINE
                  </span>
                </div>
                <p className="mt-1 text-[10px] text-[#7A5008]">
                  Next warehouse dispatch leaves tomorrow. Cannot meet Thursday cutoff.
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

const PaperlinePortal: React.FC<{
  session: BrowserSession;
  interactive: boolean;
  onSelectLot?: (lot: '50-lot' | '100-full') => void;
  onSelectShipping?: (method: 'express' | 'standard') => void;
  onToggleExpand?: () => void;
  shippingLimit: number;
}> = ({
  session,
  interactive,
  onSelectLot,
  onSelectShipping,
  onToggleExpand,
  shippingLimit,
}) => {
  const showCatalog = session.step >= 2;
  const showCheckout = session.step >= 4 || interactive;
  const showShippingRates = session.step >= 5 || interactive;

  const is50Lot = session.paperlineLot === '50-lot';
  const isExpress = session.paperlineShipping === 'express';

  const merchCost = is50Lot ? 40 : 310;
  const shipCost = is50Lot ? (isExpress ? 118 : 0) : 0;
  const deliveredTotal = merchCost + shipCost;
  const deliveryDay = is50Lot ? (isExpress ? 'Thursday' : 'Friday') : 'Thursday';
  const exceedsLimit = shipCost > shippingLimit;

  return (
    <div className="flex h-full flex-col bg-[#FCFDFB] text-[#141414] text-xs">
      {/* Editorial Deep Green Stationery Header */}
      <div className="flex items-center justify-between border-b border-[#E4E9E4] bg-white px-3.5 py-2">
        <div className="flex items-center gap-2">
          <div className="h-4 w-4 rounded-full bg-[#174432] flex items-center justify-center">
            <div className="h-1.5 w-1.5 rounded-full bg-[#D9E8DE]" />
          </div>
          <span className="font-semibold tracking-tight text-[12px] text-[#174432]">Paperline</span>
        </div>
        <div className="flex items-center gap-2 font-mono text-[9px] text-[#5B6B62]">
          <span>CART ({session.paperlineInCart || interactive ? (is50Lot ? '50u' : '100u') : '0'})</span>
          {interactive && (
            <span className="rounded bg-[#E9EEFF] px-1.5 py-0.5 text-[#244BFF] font-semibold">
              LIVE DOM
            </span>
          )}
        </div>
      </div>

      <div className={`flex-1 overflow-y-auto ${interactive ? 'p-5 space-y-4' : 'p-3 space-y-2.5'}`}>
        {!showCatalog ? (
          <div className="space-y-2.5 pt-2">
            <div className="flex items-center gap-2 rounded-md border border-[#E4E9E4] bg-white px-2.5 py-1.5">
              <Search className="h-3 w-3 text-[#174432]" />
              <span className="font-mono text-[10px] text-[#5B6B62]">
                {session.searchText || 'Searching fine paper stock...'}
              </span>
            </div>
            <div className="h-16 rounded-md bg-[#F0F4F1] animate-pulse" />
            <div className="h-16 rounded-md bg-[#F0F4F1] animate-pulse" />
          </div>
        ) : (
          <>
            {/* Editorial Product Card with bespoke paper stock SVG */}
            <div className="flex items-center gap-3 rounded-lg border border-[#DCE4DE] bg-white p-2.5">
              <svg
                width={interactive ? 56 : 40}
                height={interactive ? 56 : 40}
                viewBox="0 0 48 48"
                fill="none"
                className="shrink-0 rounded-md border border-[#E6ECE8] bg-[#F4F6F3]"
              >
                <rect x="9" y="13" width="30" height="24" rx="2" fill="#FFFFFF" stroke="#174432" strokeWidth="1.2" />
                <rect x="12" y="10" width="24" height="24" rx="1.5" fill="#F9FAF8" stroke="#174432" strokeWidth="1.2" />
                <line x1="16" y1="18" x2="32" y2="18" stroke="#C5D4CA" strokeWidth="1.2" />
                <line x1="16" y1="22" x2="28" y2="22" stroke="#C5D4CA" strokeWidth="1.2" />
                <rect x="16" y="26" width="10" height="4" rx="1" fill="#174432" />
              </svg>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <div className={`font-semibold text-[#141414] truncate ${interactive ? 'text-sm' : 'text-[11px]'}`}>
                    Mohawk Superfine 120lb
                  </div>
                  <span className="shrink-0 rounded bg-[#E9F5EE] px-1.5 py-0.5 font-mono text-[9px] text-[#14804A]">
                    100 IN STOCK
                  </span>
                </div>
                <div className="text-[10px] text-[#656760] mt-0.5">
                  Uncoated Eggshell White · Press-Ready Reams
                </div>
              </div>
            </div>

            {/* Lot Selector (interactive in Take the Wheel) */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!interactive}
                onClick={() => interactive && onSelectLot?.('50-lot')}
                className={`rounded-lg border p-2 text-left transition-all ${
                  is50Lot
                    ? 'border-[#174432] bg-[#F1F6F3] ring-1 ring-[#174432]/20'
                    : 'border-[#E2E6E3] bg-white hover:border-[#B6C5BC]'
                } ${interactive ? 'cursor-pointer' : 'cursor-default'}`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9px] uppercase text-[#5B6B62]">50-UNIT LOT</span>
                  {is50Lot && <Check className="h-3 w-3 text-[#174432]" />}
                </div>
                <div className="mt-0.5 font-mono text-sm font-semibold text-[#141414]">$40.00</div>
                <div className="text-[9px] text-[#656760]">+ carrier shipping</div>
              </button>

              <button
                type="button"
                disabled={!interactive}
                onClick={() => interactive && onSelectLot?.('100-full')}
                className={`rounded-lg border p-2 text-left transition-all ${
                  !is50Lot
                    ? 'border-[#174432] bg-[#F1F6F3] ring-1 ring-[#174432]/20'
                    : 'border-[#E2E6E3] bg-white hover:border-[#B6C5BC]'
                } ${interactive ? 'cursor-pointer' : 'cursor-default'}`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9px] uppercase text-[#5B6B62]">100-UNIT FULL</span>
                  {!is50Lot && <Check className="h-3 w-3 text-[#174432]" />}
                </div>
                <div className="mt-0.5 font-mono text-sm font-semibold text-[#141414]">$310.00</div>
                <div className="text-[9px] text-[#656760]">Thursday incl.</div>
              </button>
            </div>

            {/* Shipping Selector */}
            {showCheckout && is50Lot && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9px] uppercase tracking-wider text-[#5B6B62]">
                    SHIPPING METHOD
                  </span>
                  {interactive && (
                    <span className="font-mono text-[9px] text-[#244BFF]">Click to switch</span>
                  )}
                </div>

                {!showShippingRates ? (
                  <div className="h-12 rounded-lg bg-[#F0F4F1] animate-pulse" />
                ) : (
                  <div className="space-y-1.5">
                    {/* Express Option */}
                    <button
                      type="button"
                      disabled={!interactive}
                      onClick={() => interactive && onSelectShipping?.('express')}
                      className={`w-full rounded-lg border p-2.5 text-left transition-all ${
                        isExpress
                          ? exceedsLimit
                            ? 'border-[#FF4D24] bg-[#FFF0EA]/70'
                            : 'border-[#174432] bg-[#F1F6F3]'
                          : 'border-[#E2E6E3] bg-white hover:border-[#B6C5BC]'
                      } ${interactive ? 'cursor-pointer' : 'cursor-default'}`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span
                            className={`h-3.5 w-3.5 rounded-full border flex items-center justify-center ${
                              isExpress ? 'border-[#174432]' : 'border-slate-300'
                            }`}
                          >
                            {isExpress && <span className="h-2 w-2 rounded-full bg-[#174432]" />}
                          </span>
                          <div>
                            <div className="font-semibold text-[11px] text-[#141414]">
                              Express Courier Air
                            </div>
                            <div className="text-[10px] text-[#14804A] font-medium">
                              Guaranteed Delivery: Thursday
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div
                            className={`font-mono text-xs font-semibold ${
                              exceedsLimit && isExpress ? 'text-[#FF4D24]' : 'text-[#141414]'
                            }`}
                          >
                            $118.00
                          </div>
                          {exceedsLimit && isExpress && (
                            <div className="font-mono text-[8px] font-semibold text-[#FF4D24]">
                              OVER ${shippingLimit} RULE
                            </div>
                          )}
                        </div>
                      </div>
                    </button>

                    {/* Standard Option */}
                    <button
                      type="button"
                      disabled={!interactive}
                      onClick={() => interactive && onSelectShipping?.('standard')}
                      className={`w-full rounded-lg border p-2.5 text-left transition-all ${
                        !isExpress
                          ? 'border-[#B77509] bg-[#FEF6E7]/70'
                          : 'border-[#E2E6E3] bg-white hover:border-[#B6C5BC]'
                      } ${interactive ? 'cursor-pointer' : 'cursor-default'}`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span
                            className={`h-3.5 w-3.5 rounded-full border flex items-center justify-center ${
                              !isExpress ? 'border-[#B77509]' : 'border-slate-300'
                            }`}
                          >
                            {!isExpress && <span className="h-2 w-2 rounded-full bg-[#B77509]" />}
                          </span>
                          <div>
                            <div className="font-semibold text-[11px] text-[#141414]">
                              Standard Ground Freight
                            </div>
                            <div className="text-[10px] text-[#B77509]">
                              Estimated Delivery: Friday (Misses Thursday deadline)
                            </div>
                          </div>
                        </div>
                        <div className="font-mono text-xs font-semibold text-[#141414]">$0.00</div>
                      </div>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Order Summary */}
            {showShippingRates && (
              <div className="rounded-lg border border-[#DCE4DE] bg-white p-2.5 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9px] uppercase text-[#5B6B62]">ORDER SUMMARY</span>
                  {interactive && (
                    <button
                      type="button"
                      onClick={onToggleExpand}
                      className="font-mono text-[9px] text-[#174432] underline cursor-pointer"
                    >
                      {session.paperlineExpanded ? 'Hide breakdown' : 'Inspect details'}
                    </button>
                  )}
                </div>
                <div className="flex justify-between text-[10px]">
                  <span className="text-[#656760]">{is50Lot ? '50-unit lot' : '100-unit full order'}</span>
                  <span className="font-mono">{formatCurrency(merchCost)}</span>
                </div>
                <div className="flex justify-between text-[10px]">
                  <span className="text-[#656760]">
                    {is50Lot ? (isExpress ? 'Express shipping' : 'Standard shipping') : 'Priority delivery'}
                  </span>
                  <span className={`font-mono ${exceedsLimit ? 'text-[#FF4D24] font-semibold' : ''}`}>
                    {shipCost === 0 ? 'Included' : formatCurrency(shipCost)}
                  </span>
                </div>
                {interactive && session.paperlineExpanded && (
                  <div className="border-t border-[#E6ECE8] pt-1.5 mt-1 text-[10px] text-[#656760] space-y-0.5">
                    <div className="flex justify-between">
                      <span>Carrier cutoff</span>
                      <span className="font-mono text-[#141414]">Today 18:00 CST</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Arrival guarantee</span>
                      <span className="font-mono text-[#141414]">{deliveryDay} by 14:00</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Lot SKU</span>
                      <span className="font-mono text-[#141414]">PL-MSF120-{is50Lot ? '50' : '100'}</span>
                    </div>
                  </div>
                )}
                <div className="flex justify-between border-t border-[#E6ECE8] pt-1.5 text-[11px] font-semibold">
                  <span>Paperline Total ({deliveryDay})</span>
                  <span className="font-mono">{formatCurrency(deliveredTotal)}</span>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

const StockroomPortal: React.FC<{ session: BrowserSession }> = ({ session }) => {
  const showGrid = session.step >= 2;
  const showSelected = session.step >= 3;
  const showVerified = session.step >= 5;

  return (
    <div className="flex h-full flex-col bg-[#FAFAF8] text-[#141414] text-xs select-none">
      {/* Charcoal Header with Muted Mustard Accent */}
      <div className="flex items-center justify-between bg-[#1E201E] px-3 py-2 text-white">
        <div className="flex items-center gap-1.5">
          <div className="h-3 w-3 rounded-[2px] bg-[#C89B2B]" />
          <span className="font-mono text-[10px] font-semibold tracking-wider">STOCKROOM</span>
        </div>
        <span className="font-mono text-[9px] text-[#C89B2B]">WHOLESALE LIVE</span>
      </div>

      {/* Filter Bar */}
      <div className="flex items-center justify-between border-b border-[#E5E4DE] bg-[#F3F2EC] px-3 py-1.5">
        <span className="font-mono text-[9px] text-[#656760] truncate">
          {session.searchText || 'Querying surplus lots...'}
        </span>
        <span className="font-mono text-[9px] text-[#141414]">ZONE A</span>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {!showGrid ? (
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div className="h-20 rounded bg-[#ECEBE4] animate-pulse" />
            <div className="h-20 rounded bg-[#ECEBE4] animate-pulse" />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2">
              <div
                className={`rounded border p-2 transition-all ${
                  showSelected
                    ? 'border-[#C89B2B] bg-white ring-1 ring-[#C89B2B]/30'
                    : 'border-[#E2E1DA] bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[8px] font-semibold text-[#8A6A18] bg-[#FAF1D6] px-1 py-0.5 rounded">
                    50 UNITS
                  </span>
                  <span className="h-1.5 w-1.5 rounded-full bg-[#14804A]" />
                </div>
                <div className="mt-1.5 font-semibold text-[10px] leading-tight">
                  Mohawk 120lb Lot
                </div>
                <div className="mt-1 font-mono text-xs font-semibold text-[#141414]">$40.00</div>
                <div className="text-[9px] text-[#656760]">Delivered Thu</div>
              </div>

              <div className="rounded border border-[#E6E5DF] bg-[#F5F4EE] p-2 opacity-60">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[8px] text-[#767970]">0 UNITS</span>
                  <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />
                </div>
                <div className="mt-1.5 font-semibold text-[10px] leading-tight">
                  Mohawk 100lb Cover
                </div>
                <div className="mt-1 font-mono text-xs text-[#767970]">$52.00</div>
                <div className="text-[9px] text-[#767970]">Out of stock</div>
              </div>
            </div>

            {showSelected && (
              <div className="rounded border border-[#E2E1DA] bg-white p-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-[#656760]">Selected Quantity</span>
                  <span className="font-mono font-semibold text-[#141414]">50 / 50 avail</span>
                </div>
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-[#656760]">Wholesale Delivery</span>
                  <span className="font-mono text-[#14804A]">Included (Thursday)</span>
                </div>
                <div className="flex items-center justify-between border-t border-[#ECEBE4] pt-1.5 text-[11px] font-semibold">
                  <span>Delivered Total</span>
                  <span className="font-mono">$40.00</span>
                </div>
              </div>
            )}

            {showVerified && (
              <div className="rounded border border-[#B8DFC8] bg-[#E9F5EE] px-2.5 py-2 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-[#14804A] font-mono text-[10px] font-semibold">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  QUOTE VERIFIED
                </div>
                <span className="font-mono text-[9px] text-[#14804A]">PARTIAL · 50u</span>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 6. AGENT BROWSER PANEL COMPONENT
// ============================================================================

const AgentBrowserPanel: React.FC<{
  session: BrowserSession;
  shippingLimit: number;
  reducedMotion: boolean;
  onExpand: (agentId: AgentId) => void;
  onTakeControl?: () => void;
  compact?: boolean;
}> = ({ session, shippingLimit, reducedMotion, onExpand, onTakeControl, compact }) => {
  const isIntervention = session.status === 'AWAITING_HUMAN';
  const isVerified = session.status === 'VERIFIED';
  const isMissed = session.status === 'MISSED_DEADLINE';
  const isRejected = session.status === 'REJECTED';
  const isWorking = session.status === 'WORKING' || session.status === 'CONNECTING' || session.status === 'RESUMING';

  const statusBadge = () => {
    switch (session.status) {
      case 'AWAITING_HUMAN':
        return (
          <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold bg-[#FFF0EA] text-[#FF4D24] border border-[#FF4D24]/30">
            <span className="h-1.5 w-1.5 rounded-full bg-[#FF4D24] animate-pulse" />
            NEEDS HUMAN
          </span>
        );
      case 'HUMAN_CONTROL':
        return (
          <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold bg-[#111210] text-white">
            <span className="h-1.5 w-1.5 rounded-full bg-[#FF4D24]" />
            HUMAN CTRL
          </span>
        );
      case 'VERIFIED':
        return (
          <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold bg-[#E9F5EE] text-[#14804A]">
            <Check className="h-2.5 w-2.5" />
            VERIFIED
          </span>
        );
      case 'MISSED_DEADLINE':
        return (
          <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold bg-[#FEF6E7] text-[#B77509]">
            MISSES DEADLINE
          </span>
        );
      case 'REJECTED':
        return (
          <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold bg-[#ECEDE7] text-[#656760]">
            FEE REJECTED
          </span>
        );
      case 'RESUMING':
        return (
          <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold bg-[#E9EEFF] text-[#244BFF]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#244BFF] animate-pulse" />
            RESUMING
          </span>
        );
      case 'WORKING':
      case 'CONNECTING':
        return (
          <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold bg-[#E9EEFF] text-[#244BFF]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#244BFF] animate-pulse" />
            ACTIVE
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] bg-[#ECEDE7] text-[#767970]">
            STANDBY
          </span>
        );
    }
  };

  const cursorColor = isIntervention ? '#FF4D24' : '#244BFF';

  return (
    <div
      className={`flex flex-col rounded-[12px] bg-white transition-all duration-300 overflow-hidden ${
        isIntervention
          ? 'border-2 border-[#FF4D24] shadow-[0_0_0_4px_rgba(255,77,36,0.10),0_12px_28px_-12px_rgba(255,77,36,0.22)]'
          : isVerified
          ? 'border border-[#C7CAC0] shadow-[0_2px_10px_-4px_rgba(20,20,20,0.06)]'
          : 'border border-[#DDDFD7] shadow-[0_2px_10px_-4px_rgba(20,20,20,0.05)]'
      }`}
    >
      {/* Panel Header */}
      <div className="flex items-center justify-between border-b border-[#DDDFD7] bg-[#FAFAF7] px-3 py-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded ${
              isIntervention
                ? 'bg-[#FF4D24] text-white'
                : isWorking
                ? 'bg-[#111210] text-white'
                : 'bg-[#ECEDE7] text-[#141414]'
            }`}
          >
            {session.code}
          </span>
          <span className="font-semibold text-[13px] text-[#141414] truncate">
            {session.supplierName}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {statusBadge()}
          <button
            type="button"
            onClick={() => (isIntervention && onTakeControl ? onTakeControl() : onExpand(session.agentId))}
            title={isIntervention ? 'Take control of browser' : 'Expand session'}
            className="rounded p-1 text-[#656760] hover:bg-[#ECEDE7] hover:text-[#141414] transition-colors cursor-pointer"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Browser Address Toolbar */}
      <div className="flex items-center gap-2 border-b border-[#ECEDE7] bg-white px-2.5 py-1.5">
        <div className="flex items-center gap-1 text-[#767970]">
          <ArrowLeft className="h-3 w-3 opacity-50" />
          <RefreshCw className={`h-2.5 w-2.5 ${isWorking ? 'animate-spin text-[#244BFF]' : 'opacity-50'}`} />
        </div>
        <div className="flex-1 flex items-center justify-between rounded bg-[#F5F5F0] px-2 py-0.5 font-mono text-[10px] text-[#656760] truncate">
          <span className="truncate">{session.url}</span>
          <span
            className={`ml-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
              isIntervention
                ? 'bg-[#FF4D24]'
                : isVerified
                ? 'bg-[#14804A]'
                : isMissed
                ? 'bg-[#B77509]'
                : 'bg-[#244BFF]'
            }`}
          />
        </div>
        <span className="hidden sm:inline-block rounded border border-[#DDDFD7] px-1.5 py-0.5 font-mono text-[9px] text-[#767970]">
          WATCH
        </span>
      </div>

      {/* Live Browser Viewport */}
      <div className={`relative overflow-hidden bg-white ${compact ? 'h-[230px]' : 'h-[310px]'}`}>
        {session.agentId === 'agent-01' && <NorthstarPortal session={session} />}
        {session.agentId === 'agent-02' && (
          <PaperlinePortal
            session={session}
            interactive={false}
            shippingLimit={shippingLimit}
          />
        )}
        {session.agentId === 'agent-03' && <StockroomPortal session={session} />}

        {/* Simulated Vector Agent Cursor */}
        <AgentCursor
          x={session.cursor.x}
          y={session.cursor.y}
          visible={session.cursor.visible}
          clicking={session.cursor.clicking}
          agentCode={session.code}
          color={cursorColor}
          reducedMotion={reducedMotion}
        />

        {/* Subtle Intervention Overlay Prompt on Panel */}
        {isIntervention && onTakeControl && (
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#FFF0EA] via-[#FFF0EA]/95 to-transparent px-3 pt-6 pb-2.5">
            <button
              type="button"
              onClick={onTakeControl}
              className="w-full flex items-center justify-center gap-1.5 rounded-[8px] bg-[#111210] px-3 py-1.5 text-[11px] font-medium text-white hover:bg-[#244BFF] transition-colors cursor-pointer"
            >
              <Hand className="h-3.5 w-3.5" />
              Take the wheel
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Panel Footer: Segmented Telemetry Progress */}
      <div className="border-t border-[#DDDFD7] bg-[#FAFAF7] px-3 py-2">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span
            className={`truncate font-medium ${
              isIntervention
                ? 'text-[#FF4D24]'
                : isVerified
                ? 'text-[#14804A]'
                : isMissed
                ? 'text-[#B77509]'
                : isRejected
                ? 'text-[#656760]'
                : 'text-[#141414]'
            }`}
          >
            {session.actionLabel}
          </span>
          <span className="font-mono text-[10px] text-[#767970] shrink-0">
            {formatElapsed(session.elapsedMs)}
          </span>
        </div>
        {/* 8-segment F1-inspired progress bar */}
        <div className="mt-1.5 grid grid-cols-8 gap-1">
          {Array.from({ length: 8 }).map((_, idx) => {
            const threshold = ((idx + 1) / 8) * 100;
            const filled = session.progress >= threshold - 6;
            const barColor = isIntervention
              ? 'bg-[#FF4D24]'
              : isVerified
              ? 'bg-[#14804A]'
              : isMissed
              ? 'bg-[#B77509]'
              : 'bg-[#244BFF]';
            return (
              <div
                key={idx}
                className={`h-1 rounded-full transition-colors duration-300 ${
                  filled ? barColor : 'bg-[#DDDFD7]'
                }`}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 7. MAIN APPLICATION COMPONENT
// ============================================================================

export default function App() {
  const backend = usePitStopBackend();
  // Navigation & Settings
  const [activeTab, setActiveTab] = useState<NavTab>('missions');
  const [settings, setSettings] = useState<AppSettings>(() =>
    safeStorageGet<AppSettings>(STORAGE_KEYS.SETTINGS, {
      workspaceName: 'Studio Supply Co.',
      shippingLimit: 100,
      soundEnabled: true,
      reducedMotion: false,
      playbackSpeed: 1,
      presentationMode: false,
    })
  );

  // Mission Rule (editable in launcher & synced with settings)
  const [rule, setRule] = useState<ApprovalRule>({
    targetUnits: 100,
    deadline: 'Thursday',
    shippingLimit: settings.shippingLimit,
    suppliersCount: 3,
  });

  // Core Mission State Machine
  const [missionStatus, setMissionStatus] = useState<MissionStatus>('IDLE');
  const [dispatchStage, setDispatchStage] = useState<string>('Preparing mission');
  const [sessions, setSessions] = useState<Record<AgentId, BrowserSession>>(createInitialSessions);
  const [intervention, setIntervention] = useState<Intervention | null>(null);
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [decisions, setDecisions] = useState<Decision[]>([]);
  const [missionElapsedMs, setMissionElapsedMs] = useState<number>(0);
  const [humanControlMs, setHumanControlMs] = useState<number>(0);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [handbackToast, setHandbackToast] = useState<string | null>(null);

  // UI Overlays & Modals
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [showNotifications, setShowNotifications] = useState<boolean>(false);
  const [showMoreMenu, setShowMoreMenu] = useState<boolean>(false);
  const [showPlanModal, setShowPlanModal] = useState<boolean>(false);
  const [showResetConfirm, setShowResetConfirm] = useState<boolean>(false);
  const [expandedReadOnlyAgent, setExpandedReadOnlyAgent] = useState<AgentId | null>(null);
  const [mobileCarouselAgent, setMobileCarouselAgent] = useState<AgentId>('agent-02');
  const [activityFilter, setActivityFilter] = useState<'all' | 'intervention' | 'decision' | 'discovery'>('all');

  // History & Replay
  const [history, setHistory] = useState<MissionResult[]>(() => {
    const saved = safeStorageGet<MissionResult[]>(STORAGE_KEYS.HISTORY, []);
    return saved.length > 0 ? saved : [createSampleHistoryMission()];
  });
  const [historySearch, setHistorySearch] = useState('');
  const [historyStatusFilter, setHistoryStatusFilter] = useState<'ALL' | 'COMPLETED' | 'CANCELED'>('ALL');
  const [selectedHistoryMission, setSelectedHistoryMission] = useState<MissionResult | null>(null);

  // Replay State
  const [replayMission, setReplayMission] = useState<MissionResult | null>(null);
  const [replayIndex, setReplayIndex] = useState<number>(0);
  const [replayPlaying, setReplayPlaying] = useState<boolean>(false);
  const [replaySpeed, setReplaySpeed] = useState<0.5 | 1 | 2>(1);

  // Presentation Scene Selector (only visible in Presentation Mode)
  const [activeScene, setActiveScene] = useState<number>(1);

  // Refs for deterministic simulation without stale closures
  const simTimeRef = useRef<number>(0);
  const firedStepsRef = useRef<Set<string>>(new Set());
  const missionStatusRef = useRef<MissionStatus>(missionStatus);
  const sessionsRef = useRef<Record<AgentId, BrowserSession>>(sessions);
  const ruleRef = useRef<ApprovalRule>(rule);
  const settingsRef = useRef<AppSettings>(settings);
  const interventionRef = useRef<Intervention | null>(intervention);
  const eventsRef = useRef<TimelineEvent[]>(events);
  const decisionsRef = useRef<Decision[]>(decisions);
  const humanControlMsRef = useRef<number>(humanControlMs);
  const missionSavedRef = useRef<boolean>(false);

  missionStatusRef.current = missionStatus;
  sessionsRef.current = sessions;
  ruleRef.current = rule;
  settingsRef.current = settings;
  interventionRef.current = intervention;
  eventsRef.current = events;
  decisionsRef.current = decisions;
  humanControlMsRef.current = humanControlMs;

  // Persist settings
  useEffect(() => {
    safeStorageSet(STORAGE_KEYS.SETTINGS, settings);
    setRule((prev) => ({ ...prev, shippingLimit: settings.shippingLimit }));
    void backend.saveSettings({
      shippingLimit: settings.shippingLimit,
      deadline: rule.deadline,
      workspaceName: settings.workspaceName,
    });
  }, [settings, backend, rule.deadline]);

  // Persist history
  useEffect(() => {
    safeStorageSet(STORAGE_KEYS.HISTORY, history);
  }, [history]);

  // Derived purchase plan (always mathematically consistent)
  const purchasePlan = useMemo(
    () => computePurchasePlan(sessions, intervention, rule),
    [sessions, intervention, rule]
  );

  // Helper to capture replay snapshot
  const captureSnapshot = useCallback(
    (
      nextStatus: MissionStatus,
      nextSessions: Record<AgentId, BrowserSession>,
      nextIntervention: Intervention | null
    ): ReplaySnapshot => ({
      missionStatus: nextStatus,
      sessions: {
        'agent-01': {
          status: nextSessions['agent-01'].status,
          step: nextSessions['agent-01'].step,
          progress: nextSessions['agent-01'].progress,
          actionLabel: nextSessions['agent-01'].actionLabel,
          cursor: { ...nextSessions['agent-01'].cursor },
          searchText: nextSessions['agent-01'].searchText,
          paperlineLot: nextSessions['agent-01'].paperlineLot,
          paperlineShipping: nextSessions['agent-01'].paperlineShipping,
          paperlineInCart: nextSessions['agent-01'].paperlineInCart,
          quote: nextSessions['agent-01'].quote ? { ...nextSessions['agent-01'].quote } : null,
        },
        'agent-02': {
          status: nextSessions['agent-02'].status,
          step: nextSessions['agent-02'].step,
          progress: nextSessions['agent-02'].progress,
          actionLabel: nextSessions['agent-02'].actionLabel,
          cursor: { ...nextSessions['agent-02'].cursor },
          searchText: nextSessions['agent-02'].searchText,
          paperlineLot: nextSessions['agent-02'].paperlineLot,
          paperlineShipping: nextSessions['agent-02'].paperlineShipping,
          paperlineInCart: nextSessions['agent-02'].paperlineInCart,
          quote: nextSessions['agent-02'].quote ? { ...nextSessions['agent-02'].quote } : null,
        },
        'agent-03': {
          status: nextSessions['agent-03'].status,
          step: nextSessions['agent-03'].step,
          progress: nextSessions['agent-03'].progress,
          actionLabel: nextSessions['agent-03'].actionLabel,
          cursor: { ...nextSessions['agent-03'].cursor },
          searchText: nextSessions['agent-03'].searchText,
          paperlineLot: nextSessions['agent-03'].paperlineLot,
          paperlineShipping: nextSessions['agent-03'].paperlineShipping,
          paperlineInCart: nextSessions['agent-03'].paperlineInCart,
          quote: nextSessions['agent-03'].quote ? { ...nextSessions['agent-03'].quote } : null,
        },
      },
      intervention: nextIntervention ? { ...nextIntervention } : null,
    }),
    []
  );

  const appendEvent = useCallback(
    (
      actor: string,
      actorType: TimelineEvent['actorType'],
      message: string,
      category: TimelineEvent['category'],
      snapshotOverride?: ReplaySnapshot
    ) => {
      const evt: TimelineEvent = {
        id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: formatTimeOfDay(),
        elapsedMs: Math.round(simTimeRef.current),
        actor,
        actorType,
        message,
        category,
        snapshot:
          snapshotOverride ||
          captureSnapshot(missionStatusRef.current, sessionsRef.current, interventionRef.current),
      };
      setEvents((prev) => [...prev, evt]);
    },
    [captureSnapshot]
  );

  // Save completed mission to history
  const finalizeMission = useCallback(
    (finalSessions: Record<AgentId, BrowserSession>, finalIntervention: Intervention | null) => {
      if (missionSavedRef.current) return;
      missionSavedRef.current = true;

      const finalPlan = computePurchasePlan(finalSessions, finalIntervention, ruleRef.current);
      const totalActions =
        finalSessions['agent-01'].actionsCount +
        finalSessions['agent-02'].actionsCount +
        finalSessions['agent-03'].actionsCount;

      const completionMsg =
        finalPlan.status === 'OPTIMAL'
          ? `Recommended split-order plan prepared: ${formatCurrency(finalPlan.totalCost)} (${formatCurrency(finalPlan.potentialSavings)} potential savings).`
          : finalPlan.status === 'FALLBACK_SINGLE'
          ? `Fallback single-supplier plan prepared: ${formatCurrency(finalPlan.totalCost)} (express fee rejected).`
          : `Mission complete. Review required for deadline constraints.`;

      const completionEvt: TimelineEvent = {
        id: `evt-complete-${Date.now()}`,
        timestamp: formatTimeOfDay(),
        elapsedMs: Math.round(simTimeRef.current),
        actor: 'PitStop',
        actorType: 'system',
        message: completionMsg,
        category: 'complete',
        snapshot: captureSnapshot('COMPLETED', finalSessions, finalIntervention),
      };

      const nextEvents = [...eventsRef.current, completionEvt];
      setEvents(nextEvents);
      setMissionStatus('COMPLETED');
      playMechanicalSound('complete', settingsRef.current.soundEnabled);

      const newRecord: MissionResult = {
        id: `mission-${Date.now()}`,
        jobCode: SCENARIO.JOB_CODE,
        title: SCENARIO.TITLE,
        date: `Today, ${formatTimeOfDay().slice(0, 5)}`,
        agentsCount: 3,
        interventionsCount: finalIntervention ? 1 : 0,
        durationMs: Math.round(simTimeRef.current),
        humanControlMs: Math.round(humanControlMsRef.current),
        actionsCount: totalActions,
        potentialSavings: finalPlan.potentialSavings,
        recommendedTotal: finalPlan.totalCost,
        singleSupplierAlternative: finalPlan.singleSupplierAlternative,
        status: 'COMPLETED',
        plan: finalPlan,
        events: nextEvents,
        decisions: decisionsRef.current,
        rule: { ...ruleRef.current },
      };

      setHistory((prev) => [newRecord, ...prev]);
    },
    [captureSnapshot]
  );

  // ============================================================================
  // 8. DETERMINISTIC SIMULATION ENGINE
  // ============================================================================

  const startMission = useCallback(() => {
    if (missionStatusRef.current === 'DISPATCHING') return;
    playMechanicalSound('dispatch', settingsRef.current.soundEnabled);

    simTimeRef.current = 0;
    firedStepsRef.current = new Set();
    missionSavedRef.current = false;

    const fresh = createInitialSessions();
    setSessions(fresh);
    setIntervention(null);
    setEvents([]);
    setDecisions([]);
    setMissionElapsedMs(0);
    setHumanControlMs(0);
    setIsPaused(false);
    setHandbackToast(null);
    setExpandedReadOnlyAgent(null);
    setActiveTab('missions');
    setMissionStatus('DISPATCHING');
    setDispatchStage('Preparing mission');

    const speed = settingsRef.current.playbackSpeed;
    const baseDelay = settingsRef.current.reducedMotion ? 120 : 220 / speed;

    window.setTimeout(() => setDispatchStage('Opening browser sessions'), baseDelay);
    window.setTimeout(() => setDispatchStage('Connecting suppliers'), baseDelay * 2);
    window.setTimeout(() => setDispatchStage('Agents dispatched'), baseDelay * 3);
    void backend.startDemo({
      shippingLimit: ruleRef.current.shippingLimit,
      deadline: ruleRef.current.deadline,
    });

    window.setTimeout(() => {
      const started: Record<AgentId, BrowserSession> = {
        'agent-01': {
          ...fresh['agent-01'],
          status: 'CONNECTING',
          url: SCENARIO.NORTHSTAR.url,
          actionLabel: 'Opening Northstar catalog',
          cursor: { x: 24, y: 22, visible: true, clicking: false },
          progress: 10,
          actionsCount: 1,
        },
        'agent-02': {
          ...fresh['agent-02'],
          status: 'CONNECTING',
          url: 'paperline.example/search',
          actionLabel: 'Opening Paperline marketplace',
          cursor: { x: 28, y: 24, visible: true, clicking: false },
          progress: 10,
          actionsCount: 1,
        },
        'agent-03': {
          ...fresh['agent-03'],
          status: 'CONNECTING',
          url: SCENARIO.STOCKROOM.url,
          actionLabel: 'Opening Stockroom wholesale',
          cursor: { x: 22, y: 24, visible: true, clicking: false },
          progress: 10,
          actionsCount: 1,
        },
      };
      setSessions(started);
      setMissionStatus('RUNNING');
      appendEvent(
        'PitStop',
        'system',
        `Dispatched 3 browser agents · ${ruleRef.current.targetUnits} units by ${ruleRef.current.deadline} ($${ruleRef.current.shippingLimit} shipping limit).`,
        'dispatch',
        captureSnapshot('RUNNING', started, null)
      );
    }, baseDelay * 3.8);
  }, [appendEvent, backend, captureSnapshot]);

  // Main deterministic simulation loop for RUNNING state
  useEffect(() => {
    if (missionStatus !== 'RUNNING' || isPaused) return;

    const interval = window.setInterval(() => {
      const dt = 100 * settingsRef.current.playbackSpeed;
      simTimeRef.current += dt;
      const t = simTimeRef.current;
      setMissionElapsedMs(t);

      // Update per-agent elapsed timers for active agents
      setSessions((prev) => {
        const next = { ...prev };
        (['agent-01', 'agent-02', 'agent-03'] as AgentId[]).forEach((id) => {
          if (
            next[id].status === 'WORKING' ||
            next[id].status === 'CONNECTING' ||
            next[id].status === 'RESUMING'
          ) {
            next[id] = { ...next[id], elapsedMs: next[id].elapsedMs + dt };
          }
        });
        return next;
      });

      const fireOnce = (key: string, triggerAtMs: number, fn: () => void) => {
        if (t >= triggerAtMs && !firedStepsRef.current.has(key)) {
          firedStepsRef.current.add(key);
          fn();
        }
      };

      // 1.0s — Agents focus search inputs
      fireOnce('s1-all', 1000, () => {
        playMechanicalSound('tick', settingsRef.current.soundEnabled);
        setSessions((prev) => ({
          'agent-01': {
            ...prev['agent-01'],
            status: 'WORKING',
            step: 1,
            progress: 24,
            searchText: 'Mohawk Superfine 120lb',
            actionLabel: 'Searching warehouse catalog',
            cursor: { x: 42, y: 22, visible: true, clicking: true },
            actionsCount: prev['agent-01'].actionsCount + 1,
          },
          'agent-02': {
            ...prev['agent-02'],
            status: 'WORKING',
            step: 1,
            progress: 20,
            searchText: 'Mohawk Superfine 120lb',
            actionLabel: 'Searching premium paper stock',
            cursor: { x: 38, y: 20, visible: true, clicking: true },
            actionsCount: prev['agent-02'].actionsCount + 1,
          },
          'agent-03': {
            ...prev['agent-03'],
            status: 'WORKING',
            step: 1,
            progress: 24,
            searchText: 'Mohawk 120lb surplus',
            actionLabel: 'Filtering wholesale inventory',
            cursor: { x: 35, y: 21, visible: true, clicking: true },
            actionsCount: prev['agent-03'].actionsCount + 1,
          },
        }));
        appendEvent('Agent 01', 'agent-01', 'Opened Northstar and queried Mohawk 120lb.', 'discovery');
      });

      // 2.2s — Product listings appear
      fireOnce('s2-all', 2200, () => {
        setSessions((prev) => ({
          'agent-01': {
            ...prev['agent-01'],
            step: 2,
            progress: 45,
            actionLabel: 'Inspecting 100-unit SKU listing',
            cursor: { x: 52, y: 46, visible: true, clicking: false },
            actionsCount: prev['agent-01'].actionsCount + 1,
          },
          'agent-02': {
            ...prev['agent-02'],
            step: 2,
            progress: 38,
            actionLabel: 'Found full order ($310) & 50-unit lot ($40)',
            cursor: { x: 30, y: 44, visible: true, clicking: true },
            actionsCount: prev['agent-02'].actionsCount + 1,
          },
          'agent-03': {
            ...prev['agent-03'],
            step: 2,
            progress: 48,
            actionLabel: 'Inspecting wholesale lot availability',
            cursor: { x: 28, y: 42, visible: true, clicking: false },
            actionsCount: prev['agent-03'].actionsCount + 1,
          },
        }));
        appendEvent('Agent 02', 'agent-02', 'Found 50-unit lot ($40) and full-order option ($310) on Paperline.', 'discovery');
      });

      // 3.8s — Detailed inspection & cart additions
      fireOnce('s3-all', 3800, () => {
        playMechanicalSound('tick', settingsRef.current.soundEnabled);
        setSessions((prev) => ({
          'agent-01': {
            ...prev['agent-01'],
            step: 3,
            progress: 68,
            northstarInspected: true,
            actionLabel: 'Calculating freight & delivery date',
            cursor: { x: 64, y: 62, visible: true, clicking: true },
            actionsCount: prev['agent-01'].actionsCount + 1,
          },
          'agent-02': {
            ...prev['agent-02'],
            step: 4,
            progress: 56,
            url: SCENARIO.PAPERLINE.url,
            paperlineInCart: true,
            actionLabel: 'Added 50-unit lot ($40) to cart',
            cursor: { x: 26, y: 48, visible: true, clicking: true },
            actionsCount: prev['agent-02'].actionsCount + 2,
          },
          'agent-03': {
            ...prev['agent-03'],
            step: 3,
            progress: 72,
            actionLabel: 'Selecting 50 available wholesale units',
            cursor: { x: 32, y: 52, visible: true, clicking: true },
            actionsCount: prev['agent-03'].actionsCount + 1,
          },
        }));
        appendEvent('Agent 03', 'agent-03', 'Confirmed 50 available units on Stockroom.', 'discovery');
      });

      // 5.2s — Northstar calculates shipping ($142)
      fireOnce('s4-northstar', 5200, () => {
        setSessions((prev) => ({
          ...prev,
          'agent-01': {
            ...prev['agent-01'],
            step: 4,
            progress: 85,
            actionLabel: 'Total $142 — checking arrival window',
            cursor: { x: 68, y: 74, visible: true, clicking: false },
            actionsCount: prev['agent-01'].actionsCount + 1,
          },
        }));
      });

      // 6.0s — Northstar finishes: MISSES DEADLINE (Friday)
      fireOnce('s5-northstar-done', 6000, () => {
        const q1: SupplierQuote = {
          agentId: 'agent-01',
          supplierName: 'Northstar',
          availableUnits: 100,
          selectedUnits: 100,
          merchandiseCost: 118,
          shippingCost: 24,
          totalCost: 142,
          deliveryDay: 'Friday',
          meetsDeadline: false,
        };
        setSessions((prev) => {
          const next = {
            ...prev,
            'agent-01': {
              ...prev['agent-01'],
              status: 'MISSED_DEADLINE' as AgentStatus,
              step: 5,
              progress: 100,
              quote: q1,
              actionLabel: 'Delivery Friday — misses Thursday deadline',
              cursor: { x: 68, y: 78, visible: false, clicking: false },
              actionsCount: prev['agent-01'].actionsCount + 1,
            },
          };
          appendEvent(
            'Agent 01',
            'agent-01',
            'Northstar ($142 delivered) arrives Friday — misses Thursday deadline.',
            'discovery',
            captureSnapshot('RUNNING', next, null)
          );
          return next;
        });
      });

      // 7.5s — Stockroom finishes: QUOTE VERIFIED ($40 delivered Thursday)
      fireOnce('s5-stockroom-done', 7500, () => {
        playMechanicalSound('tick', settingsRef.current.soundEnabled);
        const q3: SupplierQuote = {
          agentId: 'agent-03',
          supplierName: 'Stockroom',
          availableUnits: 50,
          selectedUnits: 50,
          merchandiseCost: 40,
          shippingCost: 0,
          totalCost: 40,
          deliveryDay: 'Thursday',
          meetsDeadline: true,
        };
        setSessions((prev) => {
          const next = {
            ...prev,
            'agent-03': {
              ...prev['agent-03'],
              status: 'VERIFIED' as AgentStatus,
              step: 5,
              progress: 100,
              quote: q3,
              actionLabel: 'Quote verified: 50 units · $40 Thursday',
              cursor: { x: 66, y: 78, visible: false, clicking: false },
              actionsCount: prev['agent-03'].actionsCount + 2,
            },
          };
          appendEvent(
            'Agent 03',
            'agent-03',
            'Quote verified: 50 units for $40 delivered Thursday.',
            'discovery',
            captureSnapshot('RUNNING', next, null)
          );
          return next;
        });
      });

      // 9.0s — Paperline reaches shipping selector & discovers $118 express fee
      fireOnce('s5-paperline-shipping', 9000, () => {
        const q2: SupplierQuote = {
          agentId: 'agent-02',
          supplierName: 'Paperline',
          availableUnits: 100,
          selectedUnits: 50,
          merchandiseCost: 40,
          shippingCost: 118,
          totalCost: 158,
          deliveryDay: 'Thursday',
          meetsDeadline: true,
          fullOrderPrice: 310,
          shippingMethod: 'express',
          lotMode: '50-lot',
        };
        setSessions((prev) => ({
          ...prev,
          'agent-02': {
            ...prev['agent-02'],
            step: 5,
            progress: 78,
            quote: q2,
            actionLabel: 'Found $118 express shipping (Thursday)',
            cursor: { x: 66, y: 60, visible: true, clicking: true },
            actionsCount: prev['agent-02'].actionsCount + 2,
          },
        }));
        appendEvent('Agent 02', 'agent-02', 'Found $118 express shipping for Thursday delivery on Paperline.', 'shipping');
      });

      // 10.0s — Evaluate shipping rule ($118 vs configured shippingLimit)
      fireOnce('s6-paperline-gate', 10000, () => {
        const limit = ruleRef.current.shippingLimit;
        const expressFee = SCENARIO.PAPERLINE.expressShipping; // $118

        if (ruleRef.current.deadline !== 'Friday' && expressFee > limit) {
          // Trigger signature human intervention!
          playMechanicalSound('intervention', settingsRef.current.soundEnabled);
          const newInt: Intervention = {
            id: `int-${Date.now()}`,
            agentId: 'agent-02',
            supplierName: 'Paperline',
            title: 'Shipping exceeds your approval limit.',
            reason: `Express shipping costs $${expressFee}, exceeding your $${limit} approval rule.`,
            amount: expressFee,
            limit,
            overage: expressFee - limit,
            status: 'PENDING',
          };
          setIntervention(newInt);
          setMobileCarouselAgent('agent-02');
          setMissionStatus('AWAITING_HUMAN');
          setSessions((prev) => {
            const next = {
              ...prev,
              'agent-02': {
                ...prev['agent-02'],
                status: 'AWAITING_HUMAN' as AgentStatus,
                step: 6,
                progress: 85,
                actionLabel: `Paused — $${expressFee} shipping exceeds $${limit} limit`,
                cursor: { x: 66, y: 60, visible: true, clicking: false },
              },
            };
            appendEvent(
              'PitStop',
              'system',
              `Human approval requested — $${expressFee} express shipping (+$${expressFee - limit} above $${limit} rule).`,
              'intervention',
              captureSnapshot('AWAITING_HUMAN', next, newInt)
            );
            return next;
          });
        } else {
          // Threshold >= $118: No automatic intervention! Complete smoothly for user review.
          setSessions((prev) => {
            const next: Record<AgentId, BrowserSession> = {
              ...prev,
              'agent-02': {
                ...prev['agent-02'],
                status: 'VERIFIED',
                step: 7,
                progress: 100,
                actionLabel: `Express $${expressFee} within $${limit} limit — ready for review`,
                cursor: { x: 66, y: 76, visible: false, clicking: false },
                actionsCount: prev['agent-02'].actionsCount + 2,
              },
            };
            appendEvent(
              'Agent 02',
              'agent-02',
              `Express shipping ($${expressFee}) is within your $${limit} approval rule. Order prepared for review.`,
              'shipping',
              captureSnapshot('EVALUATING', next, null)
            );
            window.setTimeout(() => finalizeMission(next, null), 700);
            return next;
          });
        }
      });
    }, 100);

    return () => window.clearInterval(interval);
  }, [missionStatus, isPaused, appendEvent, captureSnapshot, finalizeMission]);

  // Human control timer
  useEffect(() => {
    if (missionStatus !== 'HUMAN_CONTROL') return;
    const interval = window.setInterval(() => {
      setHumanControlMs((prev) => prev + 100);
      simTimeRef.current += 100;
      setMissionElapsedMs(simTimeRef.current);
    }, 100);
    return () => window.clearInterval(interval);
  }, [missionStatus]);

  // ============================================================================
  // 9. HUMAN INTERVENTION, TAKEOVER & HANDBACK ACTIONS
  // ============================================================================

  const resumeAgentAfterDecision = useCallback(
    (approved: boolean, viaTakeover: boolean) => {
      const currentSession = sessionsRef.current['agent-02'];
      const is50Lot = currentSession.paperlineLot === '50-lot';
      const isExpress = currentSession.paperlineShipping === 'express';

      setMissionStatus('RESUMING');
      setHandbackToast('Control returned to Agent 02.');
      playMechanicalSound('handback', settingsRef.current.soundEnabled);

      const updatedInt: Intervention | null = interventionRef.current
        ? {
            ...interventionRef.current,
            status: approved ? 'APPROVED' : 'REJECTED',
            resolvedBy: 'Operator',
            resolvedAt: formatTimeOfDay(),
          }
        : null;
      setIntervention(updatedInt);

      const resumeLabel = !approved
        ? 'Fee rejected — recalculating fallback'
        : is50Lot
        ? isExpress
          ? 'Confirming $118 express & Thursday delivery'
          : 'Validating standard shipping selection'
        : 'Confirming 100-unit full order ($310)';

      setSessions((prev) => {
        const next: Record<AgentId, BrowserSession> = {
          ...prev,
          'agent-02': {
            ...prev['agent-02'],
            status: 'RESUMING',
            progress: 92,
            actionLabel: resumeLabel,
            cursor: { x: 64, y: 74, visible: true, clicking: true },
            actionsCount: prev['agent-02'].actionsCount + 1,
          },
        };
        appendEvent(
          'Agent 02',
          'agent-02',
          viaTakeover
            ? 'Resumed from human checkout state.'
            : approved
            ? 'Resumed checkout with approved $118 express shipping.'
            : 'Respecting fee rejection — evaluating fallback supplier plan.',
          'resume',
          captureSnapshot('RESUMING', next, updatedInt)
        );
        return next;
      });

      const stepDelay = settingsRef.current.reducedMotion ? 350 : 1200 / settingsRef.current.playbackSpeed;
      window.setTimeout(() => {
        setHandbackToast(null);
        setMissionStatus('EVALUATING');
        setSessions((prev) => {
          const s2 = prev['agent-02'];
          const merch = s2.paperlineLot === '50-lot' ? 40 : 310;
          const ship = s2.paperlineLot === '50-lot' ? (s2.paperlineShipping === 'express' ? 118 : 0) : 0;
          const delivery = s2.paperlineLot === '50-lot' ? (s2.paperlineShipping === 'express' ? 'Thursday' : 'Friday') : 'Thursday';

          const finalSessions: Record<AgentId, BrowserSession> = {
            ...prev,
            'agent-02': {
              ...s2,
              status: approved ? 'VERIFIED' : 'REJECTED',
              step: 7,
              progress: 100,
              quote: {
                agentId: 'agent-02',
                supplierName: 'Paperline',
                availableUnits: 100,
                selectedUnits: s2.paperlineLot === '50-lot' ? 50 : 100,
                merchandiseCost: merch,
                shippingCost: ship,
                totalCost: merch + ship,
                deliveryDay: delivery,
                meetsDeadline: delivery === 'Thursday',
                fullOrderPrice: 310,
                shippingMethod: s2.paperlineShipping,
                lotMode: s2.paperlineLot,
                approved,
              },
              actionLabel: approved
                ? `Order review ready (${formatCurrency(merch + ship)} · ${delivery})`
                : 'Express fee rejected — fallback prepared',
              cursor: { x: 64, y: 78, visible: false, clicking: false },
              actionsCount: s2.actionsCount + 2,
            },
          };

          window.setTimeout(() => {
            finalizeMission(finalSessions, updatedInt);
          }, stepDelay * 0.7);

          return finalSessions;
        });
      }, stepDelay);
    },
    [appendEvent, captureSnapshot, finalizeMission]
  );

  const handleDirectApprove = useCallback(() => {
    const dec: Decision = {
      id: `dec-${Date.now()}`,
      timestamp: formatTimeOfDay(),
      actor: 'Operator',
      action: 'Approved $118 Express Shipping',
      details: 'Paperline 50-unit lot ($40 + $118 express)',
      impact: 'Unlocks $198 split order ($112 below $310 single-supplier)',
    };
    setDecisions((prev) => [...prev, dec]);
    appendEvent('Operator', 'human', 'Approved $118 express shipping on Paperline.', 'decision');
    void backend.decide('approved');
    resumeAgentAfterDecision(true, false);
  }, [appendEvent, backend, resumeAgentAfterDecision]);

  const handleRejectFee = useCallback(() => {
    const dec: Decision = {
      id: `dec-${Date.now()}`,
      timestamp: formatTimeOfDay(),
      actor: 'Operator',
      action: 'Rejected $118 Express Fee',
      details: 'Declined shipping overage on Paperline 50-unit lot',
      impact: 'Recalculated to $310 single-supplier Thursday fallback',
    };
    setDecisions((prev) => [...prev, dec]);
    appendEvent('Operator', 'human', 'Rejected $118 express shipping fee.', 'decision');
    void backend.decide('rejected');
    resumeAgentAfterDecision(false, false);
  }, [appendEvent, backend, resumeAgentAfterDecision]);

  const handleTakeTheWheel = useCallback(() => {
    playMechanicalSound('takeover', settingsRef.current.soundEnabled);
    void backend.takeWheel();
    setMissionStatus('HUMAN_CONTROL');
    setSessions((prev) => {
      const next: Record<AgentId, BrowserSession> = {
        ...prev,
        'agent-02': {
          ...prev['agent-02'],
          status: 'HUMAN_CONTROL',
          actionLabel: 'Human operator in control',
          cursor: { ...prev['agent-02'].cursor, visible: false },
        },
      };
      appendEvent(
        'Operator',
        'human',
        'Took interactive control of Agent 02 (Paperline).',
        'decision',
        captureSnapshot('HUMAN_CONTROL', next, interventionRef.current)
      );
      return next;
    });
  }, [appendEvent, backend, captureSnapshot]);

  const handleHandBackToAI = useCallback(() => {
    const s2 = sessionsRef.current['agent-02'];
    const summaryAction =
      s2.paperlineLot === '100-full'
        ? 'Selected 100-unit full order ($310)'
        : s2.paperlineShipping === 'express'
        ? 'Confirmed $118 Express Shipping (Thursday)'
        : 'Selected $0 Standard Shipping (Friday)';

    const dec: Decision = {
      id: `dec-${Date.now()}`,
      timestamp: formatTimeOfDay(),
      actor: 'Operator',
      action: summaryAction,
      details: `Handed control back after ${formatElapsed(humanControlMsRef.current)}`,
      impact:
        s2.paperlineLot === '50-lot' && s2.paperlineShipping === 'express'
          ? 'Combined split order $198 ($112 savings)'
          : s2.paperlineLot === '100-full'
          ? 'Single-supplier order $310 (Thursday)'
          : 'Standard shipping arrives Friday and misses Thursday',
    };
    setDecisions((prev) => [...prev, dec]);
    appendEvent('Operator', 'human', `${summaryAction} and handed control back to Agent 02.`, 'decision');
    void backend.decide(s2.paperlineShipping === 'express' && s2.paperlineLot === '50-lot' ? 'human_takeover' : 'rejected');
    resumeAgentAfterDecision(true, true);
  }, [appendEvent, backend, resumeAgentAfterDecision]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (event.code === 'Space' && missionStatusRef.current === 'RUNNING') {
        event.preventDefault();
        setIsPaused((paused) => !paused);
      }
      if (event.key.toLowerCase() === 'a' && missionStatusRef.current === 'AWAITING_HUMAN') {
        handleDirectApprove();
      }
      if (event.key.toLowerCase() === 'r' && missionStatusRef.current === 'AWAITING_HUMAN') {
        handleRejectFee();
      }
      if (event.key.toLowerCase() === 't' && missionStatusRef.current === 'AWAITING_HUMAN') {
        handleTakeTheWheel();
      }
      if (event.key === 'Escape') {
        setShowSettings(false);
        setShowNotifications(false);
        setShowMoreMenu(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleDirectApprove, handleRejectFee, handleTakeTheWheel]);

  // Interactive handlers inside Paperline during HUMAN_CONTROL
  const handlePaperlineSelectLot = useCallback((lot: '50-lot' | '100-full') => {
    playMechanicalSound('tick', settingsRef.current.soundEnabled);
    setSessions((prev) => {
      const s2 = prev['agent-02'];
      const merch = lot === '50-lot' ? 40 : 310;
      const ship = lot === '50-lot' ? (s2.paperlineShipping === 'express' ? 118 : 0) : 0;
      const delivery = lot === '50-lot' ? (s2.paperlineShipping === 'express' ? 'Thursday' : 'Friday') : 'Thursday';
      return {
        ...prev,
        'agent-02': {
          ...s2,
          paperlineLot: lot,
          quote: {
            agentId: 'agent-02',
            supplierName: 'Paperline',
            availableUnits: 100,
            selectedUnits: lot === '50-lot' ? 50 : 100,
            merchandiseCost: merch,
            shippingCost: ship,
            totalCost: merch + ship,
            deliveryDay: delivery,
            meetsDeadline: delivery === 'Thursday',
            fullOrderPrice: 310,
            shippingMethod: s2.paperlineShipping,
            lotMode: lot,
          },
        },
      };
    });
  }, []);

  const handlePaperlineSelectShipping = useCallback((method: 'express' | 'standard') => {
    playMechanicalSound('tick', settingsRef.current.soundEnabled);
    setSessions((prev) => {
      const s2 = prev['agent-02'];
      const ship = method === 'express' ? 118 : 0;
      const delivery = method === 'express' ? 'Thursday' : 'Friday';
      return {
        ...prev,
        'agent-02': {
          ...s2,
          paperlineLot: '50-lot',
          paperlineShipping: method,
          quote: {
            agentId: 'agent-02',
            supplierName: 'Paperline',
            availableUnits: 100,
            selectedUnits: 50,
            merchandiseCost: 40,
            shippingCost: ship,
            totalCost: 40 + ship,
            deliveryDay: delivery,
            meetsDeadline: method === 'express',
            fullOrderPrice: 310,
            shippingMethod: method,
            lotMode: '50-lot',
          },
        },
      };
    });
  }, []);

  const handleTogglePaperlineDetails = useCallback(() => {
    setSessions((prev) => ({
      ...prev,
      'agent-02': {
        ...prev['agent-02'],
        paperlineExpanded: !prev['agent-02'].paperlineExpanded,
      },
    }));
  }, []);

  const resetToLauncher = useCallback(() => {
    simTimeRef.current = 0;
    firedStepsRef.current = new Set();
    missionSavedRef.current = false;
    setMissionStatus('IDLE');
    setSessions(createInitialSessions());
    setIntervention(null);
    setEvents([]);
    setDecisions([]);
    setMissionElapsedMs(0);
    setHumanControlMs(0);
    setIsPaused(false);
    setHandbackToast(null);
    setActiveTab('missions');
  }, []);

  // ============================================================================
  // 10. MISSION REPLAY ENGINE
  // ============================================================================

  const openReplay = useCallback((mission: MissionResult) => {
    setReplayMission(mission);
    setReplayIndex(0);
    setReplayPlaying(false);
    setActiveTab('replay');
  }, []);

  useEffect(() => {
    if (activeTab !== 'replay' || !replayPlaying || !replayMission) return;
    const total = replayMission.events.length;
    if (replayIndex >= total - 1) {
      setReplayPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setReplayIndex((i) => Math.min(total - 1, i + 1));
    }, 1500 / replaySpeed);
    return () => window.clearTimeout(timer);
  }, [activeTab, replayPlaying, replayIndex, replayMission, replaySpeed]);

  // ============================================================================
  // 11. DEVELOPER SCENE SELECTOR (PRESENTATION MODE 01-09)
  // ============================================================================

  const applyPresentationScene = useCallback(
    (sceneNum: number) => {
      setActiveScene(sceneNum);
      setActiveTab('missions');
      setIsPaused(true);
      const base = createInitialSessions();

      const q1: SupplierQuote = {
        agentId: 'agent-01',
        supplierName: 'Northstar',
        availableUnits: 100,
        selectedUnits: 100,
        merchandiseCost: 118,
        shippingCost: 24,
        totalCost: 142,
        deliveryDay: 'Friday',
        meetsDeadline: false,
      };
      const q2: SupplierQuote = {
        agentId: 'agent-02',
        supplierName: 'Paperline',
        availableUnits: 100,
        selectedUnits: 50,
        merchandiseCost: 40,
        shippingCost: 118,
        totalCost: 158,
        deliveryDay: 'Thursday',
        meetsDeadline: true,
        fullOrderPrice: 310,
        shippingMethod: 'express',
        lotMode: '50-lot',
      };
      const q3: SupplierQuote = {
        agentId: 'agent-03',
        supplierName: 'Stockroom',
        availableUnits: 50,
        selectedUnits: 50,
        merchandiseCost: 40,
        shippingCost: 0,
        totalCost: 40,
        deliveryDay: 'Thursday',
        meetsDeadline: true,
      };
      const pendingInt: Intervention = {
        id: 'scene-int',
        agentId: 'agent-02',
        supplierName: 'Paperline',
        title: 'Shipping exceeds your approval limit.',
        reason: `Express shipping costs $118, exceeding your $${rule.shippingLimit} approval rule.`,
        amount: 118,
        limit: rule.shippingLimit,
        overage: Math.max(0, 118 - rule.shippingLimit),
        status: 'PENDING',
      };

      if (sceneNum === 1) {
        resetToLauncher();
        return;
      }
      if (sceneNum === 2) {
        setMissionStatus('DISPATCHING');
        setDispatchStage('Agents dispatched');
        return;
      }
      if (sceneNum === 3) {
        setMissionStatus('RUNNING');
        setMissionElapsedMs(3800);
        setIntervention(null);
        setSessions({
          'agent-01': { ...base['agent-01'], status: 'WORKING', step: 3, progress: 62, elapsedMs: 3800, url: SCENARIO.NORTHSTAR.url, searchText: 'Mohawk Superfine 120lb', actionLabel: 'Calculating regional freight', cursor: { x: 58, y: 58, visible: true, clicking: false } },
          'agent-02': { ...base['agent-02'], status: 'WORKING', step: 4, progress: 56, elapsedMs: 3800, url: SCENARIO.PAPERLINE.url, searchText: 'Mohawk Superfine 120lb', paperlineInCart: true, actionLabel: 'Added 50-unit lot ($40) to cart', cursor: { x: 30, y: 48, visible: true, clicking: true } },
          'agent-03': { ...base['agent-03'], status: 'WORKING', step: 3, progress: 70, elapsedMs: 3800, url: SCENARIO.STOCKROOM.url, searchText: 'Mohawk 120lb surplus', actionLabel: 'Confirming 50 available units', cursor: { x: 34, y: 52, visible: true, clicking: false } },
        });
        return;
      }
      if (sceneNum === 4 || sceneNum === 5) {
        setMissionStatus('AWAITING_HUMAN');
        setMissionElapsedMs(10000);
        setIntervention(pendingInt);
        setSessions({
          'agent-01': { ...base['agent-01'], status: 'MISSED_DEADLINE', step: 5, progress: 100, elapsedMs: 6000, url: SCENARIO.NORTHSTAR.url, searchText: 'Mohawk Superfine 120lb', quote: q1, actionLabel: 'Delivery Friday — misses Thursday deadline', cursor: { x: 68, y: 78, visible: false, clicking: false } },
          'agent-02': { ...base['agent-02'], status: 'AWAITING_HUMAN', step: 6, progress: 85, elapsedMs: 10000, url: SCENARIO.PAPERLINE.url, searchText: 'Mohawk Superfine 120lb', paperlineInCart: true, quote: q2, actionLabel: 'Paused — $118 shipping exceeds limit', cursor: { x: 66, y: 60, visible: true, clicking: false } },
          'agent-03': { ...base['agent-03'], status: 'VERIFIED', step: 5, progress: 100, elapsedMs: 7500, url: SCENARIO.STOCKROOM.url, searchText: 'Mohawk 120lb surplus', quote: q3, actionLabel: 'Quote verified: 50 units · $40 Thursday', cursor: { x: 66, y: 78, visible: false, clicking: false } },
        });
        return;
      }
      if (sceneNum === 6) {
        setMissionStatus('HUMAN_CONTROL');
        setMissionElapsedMs(14200);
        setHumanControlMs(4200);
        setIntervention(pendingInt);
        setSessions({
          'agent-01': { ...base['agent-01'], status: 'MISSED_DEADLINE', step: 5, progress: 100, elapsedMs: 6000, url: SCENARIO.NORTHSTAR.url, quote: q1, actionLabel: 'Misses Thursday deadline', cursor: { x: 68, y: 78, visible: false, clicking: false } },
          'agent-02': { ...base['agent-02'], status: 'HUMAN_CONTROL', step: 6, progress: 85, elapsedMs: 10000, url: SCENARIO.PAPERLINE.url, paperlineInCart: true, quote: q2, actionLabel: 'Human operator in control', cursor: { x: 66, y: 60, visible: false, clicking: false } },
          'agent-03': { ...base['agent-03'], status: 'VERIFIED', step: 5, progress: 100, elapsedMs: 7500, url: SCENARIO.STOCKROOM.url, quote: q3, actionLabel: 'Quote verified: $40 Thursday', cursor: { x: 66, y: 78, visible: false, clicking: false } },
        });
        return;
      }
      if (sceneNum === 7 || sceneNum === 8) {
        setMissionStatus('RESUMING');
        setMissionElapsedMs(17800);
        setHumanControlMs(7200);
        setHandbackToast('Control returned to Agent 02.');
        setIntervention({ ...pendingInt, status: 'APPROVED', resolvedBy: 'Operator' });
        setSessions({
          'agent-01': { ...base['agent-01'], status: 'MISSED_DEADLINE', step: 5, progress: 100, elapsedMs: 6000, url: SCENARIO.NORTHSTAR.url, quote: q1, actionLabel: 'Misses Thursday deadline', cursor: { x: 68, y: 78, visible: false, clicking: false } },
          'agent-02': { ...base['agent-02'], status: 'RESUMING', step: 6, progress: 94, elapsedMs: 17800, url: SCENARIO.PAPERLINE.url, paperlineInCart: true, quote: q2, actionLabel: 'Confirming $118 express & Thursday delivery', cursor: { x: 64, y: 74, visible: true, clicking: true } },
          'agent-03': { ...base['agent-03'], status: 'VERIFIED', step: 5, progress: 100, elapsedMs: 7500, url: SCENARIO.STOCKROOM.url, quote: q3, actionLabel: 'Quote verified: $40 Thursday', cursor: { x: 66, y: 78, visible: false, clicking: false } },
        });
        return;
      }
      if (sceneNum === 9) {
        setHandbackToast(null);
        setMissionStatus('COMPLETED');
        setMissionElapsedMs(19600);
        setHumanControlMs(7200);
        setIntervention({ ...pendingInt, status: 'APPROVED', resolvedBy: 'Operator' });
        setSessions({
          'agent-01': { ...base['agent-01'], status: 'MISSED_DEADLINE', step: 5, progress: 100, elapsedMs: 6000, url: SCENARIO.NORTHSTAR.url, quote: q1, actionLabel: 'Misses Thursday deadline', actionsCount: 6 },
          'agent-02': { ...base['agent-02'], status: 'VERIFIED', step: 7, progress: 100, elapsedMs: 19600, url: SCENARIO.PAPERLINE.url, paperlineInCart: true, quote: { ...q2, approved: true }, actionLabel: 'Order review prepared ($158)', actionsCount: 8 },
          'agent-03': { ...base['agent-03'], status: 'VERIFIED', step: 5, progress: 100, elapsedMs: 7500, url: SCENARIO.STOCKROOM.url, quote: q3, actionLabel: 'Quote verified: $40 Thursday', actionsCount: 5 },
        });
      }
    },
    [resetToLauncher, rule.shippingLimit]
  );

  // ============================================================================
  // 12. TELEMETRY COUNTS
  // ============================================================================

  const telemetry = useMemo(() => {
    const list = Object.values(sessions);
    const working = list.filter((s) => ['CONNECTING', 'WORKING', 'RESUMING'].includes(s.status)).length;
    const attention = list.filter((s) => ['AWAITING_HUMAN', 'HUMAN_CONTROL'].includes(s.status)).length;
    const completed = list.filter((s) => ['VERIFIED', 'MISSED_DEADLINE', 'REJECTED'].includes(s.status)).length;
    return {
      dispatched: missionStatus === 'IDLE' ? 0 : 3,
      working,
      attention,
      completed,
    };
  }, [sessions, missionStatus]);

  const filteredHistory = useMemo(() => {
    return history.filter((m) => {
      const matchQuery =
        m.title.toLowerCase().includes(historySearch.toLowerCase()) ||
        m.jobCode.toLowerCase().includes(historySearch.toLowerCase());
      const matchStatus = historyStatusFilter === 'ALL' || m.status === historyStatusFilter;
      return matchQuery && matchStatus;
    });
  }, [history, historySearch, historyStatusFilter]);

  const filteredActivity = useMemo(() => {
    const sourceEvents = events.length > 0 ? events : history[0]?.events || [];
    if (activityFilter === 'all') return sourceEvents;
    return sourceEvents.filter((e) => e.category === activityFilter);
  }, [events, history, activityFilter]);

  // ============================================================================
  // 13. RENDER HELPERS
  // ============================================================================

  const renderGlobalStyles = () => (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=Instrument+Sans:wght@400;500;600;700&family=Instrument+Serif:ital@0;1&display=swap');
      :root {
        --font-sans: 'Instrument Sans', -apple-system, BlinkMacSystemFont, sans-serif;
        --font-mono: 'IBM Plex Mono', ui-monospace, SFMono-Regular, monospace;
        --font-serif: 'Instrument Serif', Georgia, serif;
      }
      body {
        font-family: var(--font-sans);
        background-color: #F5F5F0;
        color: #141414;
        -webkit-font-smoothing: antialiased;
      }
      .font-mono-tech {
        font-family: var(--font-mono);
        font-variant-numeric: tabular-nums;
      }
      .font-editorial {
        font-family: var(--font-serif);
      }
      .checkered-micro {
        background-image:
          linear-gradient(45deg, #141414 25%, transparent 25%),
          linear-gradient(-45deg, #141414 25%, transparent 25%),
          linear-gradient(45deg, transparent 75%, #141414 75%),
          linear-gradient(-45deg, transparent 75%, #141414 75%);
        background-size: 6px 6px;
        background-position: 0 0, 0 3px, 3px -3px, -3px 0;
        opacity: 0.14;
      }
      @keyframes pitFloat1 {
        0%, 100% { transform: translate(0px, 0px); }
        50% { transform: translate(12px, -5px); }
      }
      @keyframes pitFloat2 {
        0%, 100% { transform: translate(0px, 0px); }
        50% { transform: translate(-10px, 6px); }
      }
      .pit-float-1 { animation: pitFloat1 3.4s ease-in-out infinite; }
      .pit-float-2 { animation: pitFloat2 3.8s ease-in-out infinite; }
      @media print {
        .no-print { display: none !important; }
        body { background: #FFFFFF !important; }
      }
    `}</style>
  );

  // System status pill in header
  const systemIndicator = () => {
    if (missionStatus === 'AWAITING_HUMAN') {
      return (
        <div className="hidden md:flex items-center gap-1.5 rounded-full border border-[#FF4D24]/30 bg-[#FFF0EA] px-2.5 py-1 font-mono-tech text-[11px] font-medium text-[#FF4D24]">
          <span className="h-2 w-2 rounded-full bg-[#FF4D24] animate-pulse" />
          INTERVENTION
        </div>
      );
    }
    if (missionStatus === 'HUMAN_CONTROL') {
      return (
        <div className="hidden md:flex items-center gap-1.5 rounded-full bg-[#111210] px-2.5 py-1 font-mono-tech text-[11px] font-medium text-white">
          <span className="h-2 w-2 rounded-full bg-[#FF4D24] animate-pulse" />
          HUMAN CONTROL
        </div>
      );
    }
    if (missionStatus === 'RUNNING' || missionStatus === 'DISPATCHING' || missionStatus === 'RESUMING') {
      return (
        <div className="hidden md:flex items-center gap-1.5 rounded-full border border-[#244BFF]/25 bg-[#E9EEFF] px-2.5 py-1 font-mono-tech text-[11px] font-medium text-[#244BFF]">
          <span className="h-2 w-2 rounded-full bg-[#244BFF] animate-pulse" />
          3 AGENTS LIVE
        </div>
      );
    }
    return (
      <div className="hidden md:flex items-center gap-1.5 rounded-full border border-[#DDDFD7] bg-white px-2.5 py-1 font-mono-tech text-[11px] text-[#656760]">
        <span className="h-1.5 w-1.5 rounded-full bg-[#14804A]" />
        READY
      </div>
    );
  };

  // ============================================================================
  // 14. MAIN SHELL RENDER
  // ============================================================================

  return (
    <div
      className={`min-h-screen bg-[#F5F5F0] text-[#141414] flex flex-col ${
        settings.presentationMode ? 'max-w-[1600px] mx-auto aspect-video' : ''
      }`}
    >
      {renderGlobalStyles()}

      {/* TOP NAVIGATION SHELL (Hidden in Presentation Mode) */}
      {!settings.presentationMode && (
        <header className="no-print sticky top-0 z-40 border-b border-[#DDDFD7] bg-[#F5F5F0]/95 backdrop-blur-sm">
          <div className="mx-auto flex min-h-[64px] max-w-[1440px] flex-wrap items-center justify-between gap-x-2 gap-y-1 px-3 py-2 sm:h-[64px] sm:flex-nowrap sm:px-8 sm:py-0 lg:px-11">
            {/* Left: Brand + Workspace */}
            <div className="flex min-w-0 items-center gap-2 sm:gap-3.5">
              <button
                type="button"
                onClick={() => setActiveTab('missions')}
                className="flex items-center gap-2 cursor-pointer group"
              >
                <PitStopLogo size={24} />
                <span className="text-[15px] font-bold tracking-[0.12em] text-[#111210] sm:text-[16px]">
                  PITSTOP
                </span>
              </button>

              <span className="hidden h-5 w-[1px] bg-[#C7CAC0] sm:block" />

              <div className="hidden sm:flex items-center gap-1.5 text-[13px] font-medium text-[#141414]">
                <span>{settings.workspaceName}</span>
                <ModePills />
              </div>
              <div className="sm:hidden">
                <ModePills />
              </div>
            </div>

            {/* Center Navigation */}
            <nav className="order-3 flex w-full items-center justify-center gap-1 sm:order-none sm:w-auto sm:gap-2">
              {(
                [
                  { id: 'missions', label: 'Missions' },
                  { id: 'activity', label: 'Activity' },
                  { id: 'history', label: 'History' },
                ] as { id: NavTab; label: string }[]
              ).map((item) => {
                const isActive = activeTab === item.id || (activeTab === 'replay' && item.id === 'history');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`relative px-2 py-2 text-[12px] transition-colors cursor-pointer sm:px-3 sm:text-[13px] ${
                      isActive
                        ? 'font-semibold text-[#141414]'
                        : 'font-medium text-[#656760] hover:text-[#141414]'
                    }`}
                  >
                    {item.label}
                    {isActive && (
                      <span className="absolute inset-x-2 -bottom-[10px] h-[2px] bg-[#111210] sm:inset-x-3 sm:-bottom-[14px]" />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Right Controls */}
            <div className="flex items-center gap-1 sm:gap-2">
              {systemIndicator()}

              <button
                type="button"
                onClick={() => setSettings((s) => ({ ...s, soundEnabled: !s.soundEnabled }))}
                title={settings.soundEnabled ? 'Mute mechanical cues' : 'Enable mechanical cues'}
                className="rounded-[6px] p-2 text-[#656760] hover:bg-[#ECEDE7] hover:text-[#141414] transition-colors cursor-pointer"
              >
                {settings.soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowNotifications((v) => !v)}
                  title="Notifications"
                  className="relative rounded-[6px] p-2 text-[#656760] hover:bg-[#ECEDE7] hover:text-[#141414] transition-colors cursor-pointer"
                >
                  <Bell className="h-4 w-4" />
                  {missionStatus === 'AWAITING_HUMAN' && (
                    <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#FF4D24]" />
                  )}
                </button>
                {showNotifications && (
                  <div className="absolute right-0 mt-2 w-72 rounded-[10px] border border-[#DDDFD7] bg-white p-3 shadow-lg z-50">
                    <div className="flex items-center justify-between pb-2 border-b border-[#ECEDE7]">
                      <span className="font-mono-tech text-[11px] font-semibold uppercase text-[#656760]">
                        ALERTS
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowNotifications(false)}
                        className="text-[#767970] hover:text-[#141414] cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="mt-2 space-y-2 text-xs">
                      {intervention?.status === 'PENDING' ? (
                        <div className="rounded-[8px] border border-[#FF4D24]/30 bg-[#FFF0EA] p-2.5">
                          <div className="font-mono-tech text-[10px] font-semibold text-[#FF4D24]">
                            AGENT 02 · PAPERLINE
                          </div>
                          <div className="mt-0.5 font-medium text-[#141414]">
                            $118 express shipping exceeds your ${intervention.limit} approval rule.
                          </div>
                        </div>
                      ) : (
                        <div className="py-3 text-center text-[#767970]">
                          No pending interventions.
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowSettings(true)}
                title="Settings & Approval Rules"
                aria-label="Settings"
                className="rounded-[6px] p-2 text-[#656760] hover:bg-[#ECEDE7] hover:text-[#141414] transition-colors cursor-pointer"
              >
                <Settings className="h-4 w-4" />
              </button>

              {/* Original Geometric User Avatar */}
              <div
                title="Operator · Operations Lead"
                className="ml-0.5 flex h-7 w-7 items-center justify-center rounded-full bg-[#111210] text-white font-mono-tech text-xs font-semibold border border-[#C7CAC0] sm:ml-1 sm:h-8 sm:w-8"
              >
                O
              </div>
            </div>
          </div>
        </header>
      )}

      {/* MAIN VIEWPORT */}
      <main className="flex-1 mx-auto w-full max-w-[1440px] px-4 pb-24 sm:px-8 sm:py-8 lg:px-11 py-6">
        <LiveReceiptBanner />
        <InspectorDrawer />
        {/* ================================================================ */}
        {/* TAB 1: MISSIONS                                                  */}
        {/* ================================================================ */}
        {activeTab === 'missions' && (
          <>
            {/* SCREEN ONE — MISSION LAUNCHER */}
            {missionStatus === 'IDLE' && (
              <div className="mx-auto max-w-[780px] pt-2 sm:pt-6 pb-12">
                <LauncherIllustration reducedMotion={settings.reducedMotion} />

                <div className="mt-6 text-center">
                  <h1 className="text-[36px] sm:text-[50px] font-semibold tracking-[-0.03em] leading-[1.06] text-[#141414]">
                    Your agents work.
                    <br />
                    <span className="font-editorial italic font-normal text-[40px] sm:text-[56px]">
                      You make the calls.
                    </span>
                  </h1>
                  <p className="mx-auto mt-3.5 max-w-[480px] text-[15px] sm:text-[16px] text-[#656760] leading-relaxed">
                    Send browser agents to work in parallel. Step in when a decision needs you.
                  </p>
                </div>

                {/* Premium Mission Composer */}
                <div className="mt-8 rounded-[14px] border border-[#DDDFD7] bg-white shadow-[0_8px_30px_-14px_rgba(20,20,20,0.09)] overflow-hidden">
                  <div className="flex items-center justify-between border-b border-[#ECEDE7] bg-[#FAFAF7] px-5 py-2.5">
                    <div className="flex items-center gap-2 font-mono-tech text-[11px] text-[#656760]">
                      <span className="h-2 w-2 rounded-full bg-[#244BFF]" />
                      MISSION COMPOSER · {SCENARIO.JOB_CODE}
                    </div>
                    <span className="font-mono-tech text-[10px] text-[#767970]">
                      INTERACTIVE SIMULATION
                    </span>
                  </div>

                  <div className="p-5 sm:p-6">
                    <p className="text-[16px] sm:text-[18px] leading-[1.55] text-[#141414]">
                      Our supplier is out of stock. Find{' '}
                      <span className="rounded bg-[#F5F5F0] border border-[#DDDFD7] px-1.5 py-0.5 font-mono-tech text-[14px] font-medium">
                        {rule.targetUnits} units
                      </span>{' '}
                      of premium paper that can arrive by{' '}
                      <span className="rounded bg-[#F5F5F0] border border-[#DDDFD7] px-1.5 py-0.5 font-mono-tech text-[14px] font-medium">
                        {rule.deadline}
                      </span>
                      . Compare three suppliers and ask me before approving shipping over{' '}
                      <span className="rounded bg-[#FFF0EA] border border-[#FF4D24]/30 px-1.5 py-0.5 font-mono-tech text-[14px] font-semibold text-[#FF4D24]">
                        ${rule.shippingLimit}
                      </span>
                      .
                    </p>

                    {/* Structured Inline Constraint Controls */}
                    <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-2.5 border-t border-[#ECEDE7] pt-5">
                      <div className="rounded-[8px] border border-[#DDDFD7] bg-[#FAFAF7] px-3 py-2">
                        <label className="block font-mono-tech text-[10px] uppercase text-[#767970]">
                          Quantity
                        </label>
                        <div className="mt-1 flex items-center justify-between font-mono-tech text-[13px] font-semibold text-[#141414]">
                          <span>{rule.targetUnits} units</span>
                          <span className="text-[10px] text-[#767970]">fixed</span>
                        </div>
                      </div>

                      <div className="rounded-[8px] border border-[#DDDFD7] bg-[#FAFAF7] px-3 py-2">
                        <label className="block font-mono-tech text-[10px] uppercase text-[#767970]">
                          Deadline
                        </label>
                        <select
                          aria-label="Delivery deadline"
                          value={rule.deadline}
                          onChange={(e) => setRule((r) => ({ ...r, deadline: e.target.value }))}
                          className="mt-1 w-full bg-transparent font-mono-tech text-[13px] font-semibold text-[#141414] focus:outline-none"
                        >
                          <option value="Thursday">Thursday</option>
                          <option value="Friday">Friday</option>
                        </select>
                      </div>

                      <div className="rounded-[8px] border border-[#C7CAC0] bg-white px-3 py-2">
                        <label
                          htmlFor="launcher-limit"
                          className="block font-mono-tech text-[10px] uppercase text-[#656760]"
                        >
                          Approval Limit
                        </label>
                        <div className="mt-0.5 flex items-center gap-1">
                          <span className="font-mono-tech text-[13px] text-[#656760]">$</span>
                          <input
                            id="launcher-limit"
                            type="number"
                            min={20}
                            max={200}
                            step={10}
                            value={rule.shippingLimit}
                            onChange={(e) => {
                              const val = Math.min(200, Math.max(20, Number(e.target.value) || 20));
                              setRule((r) => ({ ...r, shippingLimit: val }));
                              setSettings((s) => ({ ...s, shippingLimit: val }));
                            }}
                            className="w-full bg-transparent font-mono-tech text-[13px] font-semibold text-[#141414] focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="rounded-[8px] border border-[#DDDFD7] bg-[#FAFAF7] px-3 py-2">
                        <label className="block font-mono-tech text-[10px] uppercase text-[#767970]">
                          Suppliers
                        </label>
                        <div className="mt-1 font-mono-tech text-[13px] font-semibold text-[#141414]">
                          3 portals
                        </div>
                      </div>
                    </div>

                    {/* Primary Dispatch Action */}
                    <div className="mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="text-[12px] text-[#767970]">
                        Northstar · Paperline · Stockroom
                        {rule.shippingLimit >= 118 && (
                          <span className="ml-2 text-[#14804A] font-mono-tech text-[11px]">
                            (Auto-approves $118 express)
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={startMission}
                        className="inline-flex items-center justify-center gap-2 rounded-[8px] bg-[#111210] px-5 py-3 text-[14px] font-medium text-white hover:bg-[#244BFF] active:scale-[0.99] transition-all cursor-pointer shadow-sm"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        Dispatch 3 agents
                      </button>
                    </div>
                  </div>
                </div>

                <JudgeScenarios
                  onPick={(scenario) => {
                    setRule((r) => ({ ...r, shippingLimit: scenario.shippingLimit, deadline: scenario.deadline }));
                    setSettings((s) => ({ ...s, shippingLimit: scenario.shippingLimit }));
                    window.setTimeout(() => startMission(), 0);
                  }}
                />

                <div className="mt-4 text-center">
                  <button
                    type="button"
                    onClick={startMission}
                    className="font-mono-tech text-[12px] text-[#656760] hover:text-[#141414] underline underline-offset-4 cursor-pointer"
                  >
                    Try the supplier rescue demo
                  </button>
                </div>
              </div>
            )}

            {/* DISPATCHING TRANSITION */}
            {missionStatus === 'DISPATCHING' && (
              <div className="mx-auto max-w-[900px] py-16 text-center space-y-6">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#244BFF]/30 bg-[#E9EEFF] px-3.5 py-1.5 font-mono-tech text-xs font-medium text-[#244BFF]">
                  <span className="h-2 w-2 rounded-full bg-[#244BFF] animate-ping" />
                  {dispatchStage.toUpperCase()}
                </div>
                <h2 className="text-[32px] font-semibold tracking-[-0.025em]">
                  {SCENARIO.TITLE}
                </h2>
                <div className="grid grid-cols-3 gap-4 max-w-[640px] mx-auto pt-4">
                  {['01 · Northstar', '02 · Paperline', '03 · Stockroom'].map((label, idx) => (
                    <div
                      key={label}
                      className="rounded-[10px] border border-[#DDDFD7] bg-white p-4 text-left shadow-sm transition-all duration-500"
                      style={{ transform: `translateY(${idx === 1 ? -4 : 0}px)` }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono-tech text-[11px] font-semibold text-[#141414]">
                          {label}
                        </span>
                        <span className="h-2 w-2 rounded-full bg-[#244BFF] animate-pulse" />
                      </div>
                      <div className="mt-3 h-1.5 w-full rounded-full bg-[#ECEDE7] overflow-hidden">
                        <div className="h-full w-2/3 bg-[#244BFF] rounded-full animate-pulse" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ACTIVE MISSION DASHBOARD, INTERVENTION, HUMAN CONTROL & COMPLETION */}
            {missionStatus !== 'IDLE' && missionStatus !== 'DISPATCHING' && (
              <div className="space-y-5">
                {/* MISSION HEADER */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <div className="flex items-center gap-2 font-mono-tech text-[11px] uppercase tracking-wider text-[#767970]">
                      <span>MISSIONS</span>
                      <span>/</span>
                      <span className="text-[#141414] font-medium">{SCENARIO.JOB_CODE}</span>
                      {missionStatus === 'COMPLETED' && (
                        <span className="ml-1 rounded bg-[#E9F5EE] px-1.5 py-0.5 text-[10px] font-semibold text-[#14804A]">
                          COMPLETED
                        </span>
                      )}
                    </div>
                    <h1 className="mt-1 text-[28px] sm:text-[36px] font-semibold tracking-[-0.025em] leading-tight text-[#141414]">
                      {SCENARIO.TITLE}
                    </h1>
                    <p className="mt-1 font-mono-tech text-[12px] text-[#656760]">
                      {rule.targetUnits} units · Delivery by {rule.deadline} · ${rule.shippingLimit} shipping limit
                    </p>
                  </div>

                  {/* Right Header Controls */}
                  <div className="no-print flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-2 rounded-[8px] border border-[#DDDFD7] bg-white px-3 py-1.5">
                      <Clock className="h-3.5 w-3.5 text-[#767970]" />
                      <span className="font-mono-tech text-[13px] font-medium text-[#141414]">
                        {formatElapsed(missionElapsedMs)}
                      </span>
                    </div>

                    {/* Demo Speed Control */}
                    <div className="flex items-center rounded-[8px] border border-[#DDDFD7] bg-white p-0.5 font-mono-tech text-[11px]">
                      {([0.5, 1, 2] as const).map((spd) => (
                        <button
                          key={spd}
                          type="button"
                          onClick={() => setSettings((s) => ({ ...s, playbackSpeed: spd }))}
                          className={`rounded-[6px] px-2 py-1 transition-colors cursor-pointer ${
                            settings.playbackSpeed === spd
                              ? 'bg-[#111210] text-white'
                              : 'text-[#656760] hover:text-[#141414]'
                          }`}
                        >
                          {spd}x
                        </button>
                      ))}
                    </div>

                    {missionStatus === 'RUNNING' && (
                      <button
                        type="button"
                        onClick={() => setIsPaused((p) => !p)}
                        className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#C7CAC0] bg-white px-3 py-1.5 text-[12px] font-medium text-[#141414] hover:bg-[#ECEDE7] transition-colors cursor-pointer"
                      >
                        {isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                        {isPaused ? 'Resume' : 'Pause'}
                      </button>
                    )}

                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setShowMoreMenu((v) => !v)}
                        className="rounded-[8px] border border-[#DDDFD7] bg-white p-2 text-[#656760] hover:bg-[#ECEDE7] hover:text-[#141414] cursor-pointer"
                        title="Mission options"
                        aria-label="Mission options"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                      {showMoreMenu && (
                        <div className="absolute right-0 mt-1.5 w-48 rounded-[10px] border border-[#DDDFD7] bg-white py-1 shadow-lg z-40 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setShowMoreMenu(false);
                              startMission();
                            }}
                            className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-[#F5F5F0] cursor-pointer"
                          >
                            <RotateCcw className="h-3.5 w-3.5" /> Restart mission
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setShowMoreMenu(false);
                              resetToLauncher();
                            }}
                            className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-[#F5F5F0] cursor-pointer"
                          >
                            <ArrowLeft className="h-3.5 w-3.5" /> Back to launcher
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setShowMoreMenu(false);
                              setSettings((s) => ({ ...s, presentationMode: !s.presentationMode }));
                            }}
                            className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-[#F5F5F0] cursor-pointer"
                          >
                            <Monitor className="h-3.5 w-3.5" /> Presentation mode
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* HANDBACK CONFIRMATION BANNER */}
                {handbackToast && (
                  <div className="flex items-center justify-between rounded-[10px] border border-[#244BFF]/30 bg-[#E9EEFF] px-4 py-2.5 text-[13px] text-[#244BFF] font-medium">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-[#244BFF] animate-pulse" />
                      {handbackToast}
                    </div>
                    <span className="font-mono-tech text-[11px]">PRESERVING CHECKOUT STATE</span>
                  </div>
                )}

                {/* CONNECTED TELEMETRY STRIP */}
                {missionStatus !== 'HUMAN_CONTROL' && missionStatus !== 'COMPLETED' && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#DDDFD7] rounded-[12px] border border-[#DDDFD7] bg-white overflow-hidden">
                    <div className="px-5 py-3">
                      <div className="font-mono-tech text-[24px] font-semibold leading-none text-[#141414]">
                        {String(telemetry.dispatched).padStart(2, '0')}
                      </div>
                      <div className="mt-1 text-[12px] text-[#656760]">Agents dispatched</div>
                    </div>
                    <div className="px-5 py-3">
                      <div className="font-mono-tech text-[24px] font-semibold leading-none text-[#244BFF]">
                        {String(telemetry.working).padStart(2, '0')}
                      </div>
                      <div className="mt-1 text-[12px] text-[#656760]">Working</div>
                    </div>
                    <div
                      className={`px-5 py-3 transition-colors ${
                        telemetry.attention > 0 ? 'bg-[#FFF0EA]/70' : ''
                      }`}
                    >
                      <div
                        className={`font-mono-tech text-[24px] font-semibold leading-none ${
                          telemetry.attention > 0 ? 'text-[#FF4D24]' : 'text-[#141414]'
                        }`}
                      >
                        {String(telemetry.attention).padStart(2, '0')}
                      </div>
                      <div
                        className={`mt-1 text-[12px] ${
                          telemetry.attention > 0 ? 'text-[#FF4D24] font-medium' : 'text-[#656760]'
                        }`}
                      >
                        Needs attention
                      </div>
                    </div>
                    <div className="px-5 py-3">
                      <div
                        className={`font-mono-tech text-[24px] font-semibold leading-none ${
                          telemetry.completed > 0 ? 'text-[#14804A]' : 'text-[#141414]'
                        }`}
                      >
                        {String(telemetry.completed).padStart(2, '0')}
                      </div>
                      <div className="mt-1 text-[12px] text-[#656760]">Completed</div>
                    </div>
                  </div>
                )}

                {/* ========================================================== */}
                {/* SIGNATURE INTERVENTION PANEL (AWAITING_HUMAN)              */}
                {/* ========================================================== */}
                {missionStatus === 'AWAITING_HUMAN' && intervention && (
                  <div className="rounded-[12px] border-2 border-[#FF4D24] bg-white shadow-[0_14px_34px_-16px_rgba(255,77,36,0.28)] overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FFF0EA] border-b border-[#FF4D24]/25 px-5 py-2.5">
                      <div className="flex items-center gap-2 font-mono-tech text-[11px] font-semibold text-[#FF4D24]">
                        <span className="h-2 w-2 rounded-full bg-[#FF4D24] animate-pulse" />
                        NEEDS HUMAN · AGENT 02 — PAPERLINE
                      </div>
                      <span className="font-mono-tech text-[11px] text-[#656760]">
                        CHECKOUT PAUSED · OTHER AGENTS INDEPENDENT
                      </span>
                    </div>

                    <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
                      {/* Left: Context & Explanation */}
                      <div className="lg:col-span-5 space-y-2">
                        <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[#141414]">
                          {intervention.title}
                        </h2>
                        <p className="text-[13px] text-[#656760] leading-relaxed">
                          Approving express delivery allows a split order that arrives Thursday and
                          costs <strong className="text-[#141414] font-semibold">$112 less</strong>{' '}
                          than the fastest single-supplier option.
                        </p>
                      </div>

                      {/* Center: Numerical Comparison */}
                      <div className="lg:col-span-4 grid grid-cols-3 divide-x divide-[#DDDFD7] rounded-[10px] border border-[#DDDFD7] bg-[#FAFAF7] py-2.5">
                        <div className="px-3">
                          <div className="font-mono-tech text-[18px] font-semibold text-[#141414]">
                            {formatCurrency(intervention.amount)}
                          </div>
                          <div className="text-[11px] text-[#656760]">Express delivery</div>
                        </div>
                        <div className="px-3">
                          <div className="font-mono-tech text-[18px] font-semibold text-[#656760]">
                            {formatCurrency(intervention.limit)}
                          </div>
                          <div className="text-[11px] text-[#656760]">Approval limit</div>
                        </div>
                        <div className="px-3">
                          <div className="font-mono-tech text-[18px] font-semibold text-[#FF4D24]">
                            +{formatCurrency(intervention.overage)}
                          </div>
                          <div className="text-[11px] text-[#FF4D24]">Above limit</div>
                        </div>
                      </div>

                      {/* Right: Recommended Total + Actions */}
                      <div className="lg:col-span-3 flex flex-col gap-2">
                        <div className="flex items-baseline justify-between text-[12px] px-0.5">
                          <span className="text-[#656760]">Recommended total</span>
                          <span className="font-mono-tech text-[18px] font-semibold text-[#141414]">
                            $198.00
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={handleDirectApprove}
                          className="w-full inline-flex items-center justify-center gap-1.5 rounded-[8px] bg-[#111210] px-4 py-2.5 text-[13px] font-medium text-white hover:bg-[#14804A] transition-colors cursor-pointer"
                        >
                          <Check className="h-4 w-4" />
                          Approve $118 shipping
                        </button>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={handleTakeTheWheel}
                            className="inline-flex items-center justify-center gap-1 rounded-[8px] bg-[#244BFF] px-3 py-2 text-[12px] font-medium text-white hover:bg-[#1A3BD6] transition-colors cursor-pointer"
                          >
                            Take the wheel
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={handleRejectFee}
                            className="inline-flex items-center justify-center gap-1 rounded-[8px] border border-[#C7CAC0] bg-white px-3 py-2 text-[12px] font-medium text-[#656760] hover:bg-[#ECEDE7] hover:text-[#141414] transition-colors cursor-pointer"
                          >
                            Reject fee
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* ========================================================== */}
                {/* SCREEN THREE — TAKE THE WHEEL (72% / 28% HUMAN CONTROL)    */}
                {/* ========================================================== */}
                {missionStatus === 'HUMAN_CONTROL' && (
                  <div className="space-y-4">
                    {/* Prominent Human Control Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] bg-[#111210] px-5 py-3 text-white shadow-md">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF4D24]/20 border border-[#FF4D24]/50 px-2.5 py-1 font-mono-tech text-[11px] font-semibold text-[#FF7A59]">
                          <span className="h-2 w-2 rounded-full bg-[#FF4D24] animate-pulse" />
                          YOU ARE IN CONTROL
                        </span>
                        <span className="text-[14px] font-medium">
                          Agent 02 — Paperline
                        </span>
                        <span className="hidden sm:inline font-mono-tech text-[12px] text-neutral-400">
                          Session: {formatElapsed(humanControlMs)}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={handleHandBackToAI}
                        className="inline-flex items-center gap-2 rounded-[8px] bg-[#244BFF] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#3A5DFF] transition-colors cursor-pointer"
                      >
                        Hand back to AI
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>

                    {/* 72% Interactive Browser Workspace + 28% Decision Sidebar */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                      {/* 72% (~8.5 cols -> 8 cols) Expanded Interactive Browser */}
                      <div className="lg:col-span-8 flex flex-col gap-4">
                        <div className="rounded-[12px] border-2 border-[#111210] bg-white overflow-hidden shadow-sm">
                          <div className="flex items-center justify-between border-b border-[#DDDFD7] bg-[#FAFAF7] px-4 py-2">
                            <div className="flex items-center gap-2">
                              <span className="rounded bg-[#111210] px-1.5 py-0.5 font-mono-tech text-[10px] font-semibold text-white">
                                02
                              </span>
                              <span className="font-mono-tech text-[11px] text-[#656760]">
                                https://{sessions['agent-02'].url}
                              </span>
                            </div>
                            <span className="font-mono-tech text-[10px] font-semibold text-[#244BFF]">
                              INTERACTIVE SESSION · CLICK OPTIONS BELOW
                            </span>
                          </div>
                          <div className="min-h-[430px]">
                            <PaperlinePortal
                              session={sessions['agent-02']}
                              interactive={true}
                              shippingLimit={rule.shippingLimit}
                              onSelectLot={handlePaperlineSelectLot}
                              onSelectShipping={handlePaperlineSelectShipping}
                              onToggleExpand={handleTogglePaperlineDetails}
                            />
                          </div>
                        </div>

                        {/* Compact Monitoring Rail for Agent 01 & Agent 03 */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {(['agent-01', 'agent-03'] as AgentId[]).map((id) => {
                            const s = sessions[id];
                            return (
                              <div
                                key={id}
                                className="flex items-center justify-between rounded-[10px] border border-[#DDDFD7] bg-white px-4 py-3"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span className="rounded bg-[#ECEDE7] px-1.5 py-0.5 font-mono-tech text-[10px] font-semibold">
                                    {s.code}
                                  </span>
                                  <div className="min-w-0">
                                    <div className="text-[13px] font-semibold text-[#141414]">
                                      {s.supplierName}
                                    </div>
                                    <div className="text-[11px] text-[#656760] truncate">
                                      {s.actionLabel}
                                    </div>
                                  </div>
                                </div>
                                <span
                                  className={`shrink-0 rounded px-1.5 py-0.5 font-mono-tech text-[10px] font-semibold ${
                                    s.status === 'VERIFIED'
                                      ? 'bg-[#E9F5EE] text-[#14804A]'
                                      : 'bg-[#FEF6E7] text-[#B77509]'
                                  }`}
                                >
                                  {s.status === 'VERIFIED' ? '$40 THU' : 'FRI · MISS'}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* 28% (~4 cols) Decision Sidebar */}
                      <aside className="lg:col-span-4 rounded-[12px] border border-[#DDDFD7] bg-white divide-y divide-[#ECEDE7]">
                        <div className="p-4">
                          <div className="font-mono-tech text-[10px] font-semibold uppercase tracking-wider text-[#FF4D24]">
                            WHY I PAUSED
                          </div>
                          <p className="mt-1.5 text-[13px] text-[#141414] leading-relaxed">
                            Express shipping costs $118, exceeding your ${rule.shippingLimit} approval rule.
                          </p>
                        </div>

                        <div className="p-4">
                          <div className="font-mono-tech text-[10px] font-semibold uppercase tracking-wider text-[#656760]">
                            WHAT I FOUND (PAPERLINE)
                          </div>
                          <ul className="mt-2 space-y-1.5 text-[13px] text-[#141414]">
                            <li className="flex justify-between">
                              <span className="text-[#656760]">Selected lot</span>
                              <span className="font-mono-tech font-medium">
                                {sessions['agent-02'].paperlineLot === '50-lot' ? '50 units' : '100 units'}
                              </span>
                            </li>
                            <li className="flex justify-between">
                              <span className="text-[#656760]">Product cost</span>
                              <span className="font-mono-tech font-medium">
                                {sessions['agent-02'].paperlineLot === '50-lot' ? '$40.00' : '$310.00'}
                              </span>
                            </li>
                            <li className="flex justify-between">
                              <span className="text-[#656760]">Delivery</span>
                              <span
                                className={`font-mono-tech font-medium ${
                                  sessions['agent-02'].paperlineLot === '50-lot' &&
                                  sessions['agent-02'].paperlineShipping === 'standard'
                                    ? 'text-[#B77509]'
                                    : 'text-[#14804A]'
                                }`}
                              >
                                {sessions['agent-02'].paperlineLot === '50-lot' &&
                                sessions['agent-02'].paperlineShipping === 'standard'
                                  ? 'Friday (Misses)'
                                  : 'Thursday'}
                              </span>
                            </li>
                            <li className="flex justify-between border-t border-[#ECEDE7] pt-1.5">
                              <span className="font-medium">Paperline total</span>
                              <span className="font-mono-tech font-semibold">
                                {formatCurrency(
                                  sessions['agent-02'].paperlineLot === '50-lot'
                                    ? 40 + (sessions['agent-02'].paperlineShipping === 'express' ? 118 : 0)
                                    : 310
                                )}
                              </span>
                            </li>
                          </ul>
                        </div>

                        <div className="p-4 bg-[#FAFAF7]">
                          <div className="font-mono-tech text-[10px] font-semibold uppercase tracking-wider text-[#656760]">
                            IMPACT ON MISSION (LIVE)
                          </div>
                          <div className="mt-2.5 flex items-baseline justify-between">
                            <span className="text-[12px] text-[#656760]">Combined order</span>
                            <span className="font-mono-tech text-[24px] font-semibold text-[#141414]">
                              {formatCurrency(purchasePlan.totalCost)}
                            </span>
                          </div>
                          <div className="mt-2 space-y-1 text-[12px]">
                            <div className="flex justify-between">
                              <span className="text-[#656760]">Units fulfilled</span>
                              <span className="font-mono-tech font-medium">
                                {purchasePlan.totalUnits} / {rule.targetUnits}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-[#656760]">Thursday deadline</span>
                              <span
                                className={`font-mono-tech font-semibold ${
                                  purchasePlan.meetsDeadline ? 'text-[#14804A]' : 'text-[#FF4D24]'
                                }`}
                              >
                                {purchasePlan.meetsDeadline ? 'MET' : 'MISSED'}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-[#656760]">vs. $310 single supplier</span>
                              <span className="font-mono-tech font-semibold text-[#14804A]">
                                {purchasePlan.meetsDeadline
                                  ? `-$${purchasePlan.potentialSavings.toFixed(0)} potential`
                                  : 'Deadline risk'}
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={handleHandBackToAI}
                            className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-[8px] bg-[#111210] px-4 py-2.5 text-[13px] font-medium text-white hover:bg-[#244BFF] transition-colors cursor-pointer"
                          >
                            Confirm & hand back to AI
                            <ArrowRight className="h-4 w-4" />
                          </button>
                        </div>
                      </aside>
                    </div>
                  </div>
                )}

                {/* ========================================================== */}
                {/* THREE SIDE-BY-SIDE BROWSER PANELS (RUNNING / INTERVENTION) */}
                {/* ========================================================== */}
                {(missionStatus === 'RUNNING' ||
                  missionStatus === 'AWAITING_HUMAN' ||
                  missionStatus === 'RESUMING' ||
                  missionStatus === 'EVALUATING') && (
                  <>
                    {/* Mobile Supplier Carousel Switcher */}
                    <div className="flex md:hidden items-center gap-1.5 rounded-[10px] border border-[#DDDFD7] bg-white p-1">
                      {(['agent-01', 'agent-02', 'agent-03'] as AgentId[]).map((id) => {
                        const s = sessions[id];
                        const active = mobileCarouselAgent === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => setMobileCarouselAgent(id)}
                            className={`flex-1 rounded-[7px] px-2.5 py-1.5 text-[12px] font-medium transition-colors cursor-pointer ${
                              active
                                ? s.status === 'AWAITING_HUMAN'
                                  ? 'bg-[#FF4D24] text-white'
                                  : 'bg-[#111210] text-white'
                                : 'text-[#656760]'
                            }`}
                          >
                            {s.code} {s.supplierName}
                          </button>
                        );
                      })}
                    </div>

                    {/* Desktop 3-column grid / Mobile single focused panel */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {(['agent-01', 'agent-02', 'agent-03'] as AgentId[]).map((id) => (
                        <div
                          key={id}
                          className={mobileCarouselAgent === id ? 'block' : 'hidden md:block'}
                        >
                          <AgentBrowserPanel
                            session={sessions[id]}
                            shippingLimit={rule.shippingLimit}
                            reducedMotion={settings.reducedMotion}
                            onExpand={(agentId) => setExpandedReadOnlyAgent(agentId)}
                            onTakeControl={
                              id === 'agent-02' && missionStatus === 'AWAITING_HUMAN'
                                ? handleTakeTheWheel
                                : undefined
                            }
                          />
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {/* ========================================================== */}
                {/* SCREEN FIVE — MISSION COMPLETE                             */}
                {/* ========================================================== */}
                {missionStatus === 'COMPLETED' && (
                  <div className="rounded-[14px] border border-[#C7CAC0] bg-white overflow-hidden shadow-[0_10px_32px_-16px_rgba(20,20,20,0.10)]">
                    {/* Subtle F1 checkered micro-strip */}
                    <div className="h-2 w-full checkered-micro" />

                    <div className="p-6 sm:p-8">
                      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6 pb-6 border-b border-[#ECEDE7]">
                        <div>
                          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#E9F5EE] px-2.5 py-1 font-mono-tech text-[11px] font-semibold text-[#14804A]">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            PLAN PREPARED · READY FOR REVIEW
                          </div>
                          <h2 className="mt-3 text-[34px] sm:text-[42px] font-semibold tracking-[-0.03em] leading-none text-[#141414]">
                            {purchasePlan.meetsDeadline ? 'Deadline saved.' : 'Plan requires adjustment.'}
                          </h2>
                          <p className="mt-2 text-[15px] text-[#656760]">
                            {purchasePlan.meetsDeadline
                              ? `${purchasePlan.totalUnits} units secured in the proposed plan for ${rule.deadline}.`
                              : purchasePlan.note}
                          </p>
                        </div>

                        {/* Large Receipt Total */}
                        <div className="lg:text-right">
                          <div className="font-mono-tech text-[11px] uppercase tracking-wider text-[#767970]">
                            RECOMMENDED TOTAL
                          </div>
                          <div className="mt-1 font-mono-tech text-[44px] sm:text-[54px] font-semibold tracking-[-0.03em] leading-none text-[#141414]">
                            {formatCurrency(purchasePlan.totalCost)}
                          </div>
                          <DecisionExport
                            missionId={backend.missionId}
                            total={purchasePlan.totalCost}
                            savings={purchasePlan.potentialSavings}
                            decision={intervention?.status ?? 'auto_passed'}
                          />
                          {purchasePlan.potentialSavings > 0 && (
                            <div className="mt-1.5 inline-flex items-center gap-1.5 font-mono-tech text-[13px] font-semibold text-[#14804A]">
                              Potential savings: {formatCurrency(purchasePlan.potentialSavings)} (
                              {purchasePlan.savingsPercent.toFixed(1)}%)
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Receipt Breakdown + Visual Comparison Chart */}
                      <div className="py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 border-b border-[#ECEDE7]">
                        {/* Allocation Breakdown */}
                        <div className="lg:col-span-7 space-y-3">
                          <div className="font-mono-tech text-[11px] uppercase tracking-wider text-[#767970]">
                            PROPOSED SUPPLIER ALLOCATION
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {purchasePlan.allocations.map((alloc) => (
                              <div
                                key={alloc.supplierName}
                                className="rounded-[10px] border border-[#DDDFD7] bg-[#FAFAF7] p-4"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="font-semibold text-[14px] uppercase tracking-tight text-[#141414]">
                                    {alloc.supplierName}
                                  </span>
                                  <span className="font-mono-tech text-[11px] font-semibold text-[#14804A]">
                                    {alloc.delivery}
                                  </span>
                                </div>
                                <div className="mt-3 space-y-1 text-[12px] text-[#656760]">
                                  <div className="flex justify-between">
                                    <span>Quantity</span>
                                    <span className="font-mono-tech text-[#141414]">{alloc.units} units</span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span>Merchandise</span>
                                    <span className="font-mono-tech text-[#141414]">
                                      {formatCurrency(alloc.merchandise)}
                                    </span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span>Shipping ({alloc.shippingLabel})</span>
                                    <span className="font-mono-tech text-[#141414]">
                                      {alloc.shipping === 0 ? 'Included' : formatCurrency(alloc.shipping)}
                                    </span>
                                  </div>
                                  <div className="flex justify-between border-t border-[#DDDFD7] pt-1.5 font-semibold text-[#141414]">
                                    <span>Subtotal</span>
                                    <span className="font-mono-tech">{formatCurrency(alloc.total)}</span>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Visual Cost Comparison Chart */}
                        <div className="lg:col-span-5 flex flex-col justify-between rounded-[10px] border border-[#DDDFD7] bg-[#FAFAF7] p-4">
                          <div>
                            <div className="font-mono-tech text-[11px] uppercase tracking-wider text-[#767970]">
                              COST COMPARISON
                            </div>
                            <div className="mt-4 space-y-3.5">
                              <div>
                                <div className="flex justify-between text-[12px] mb-1">
                                  <span className="text-[#656760]">Single-supplier alternative</span>
                                  <span className="font-mono-tech font-medium text-[#656760]">
                                    {formatCurrency(purchasePlan.singleSupplierAlternative)}
                                  </span>
                                </div>
                                <div className="h-6 w-full rounded-[4px] bg-[#DDDFD7]" />
                              </div>

                              <div>
                                <div className="flex justify-between text-[12px] mb-1">
                                  <span className="font-medium text-[#141414]">Proposed plan</span>
                                  <span className="font-mono-tech font-semibold text-[#141414]">
                                    {formatCurrency(purchasePlan.totalCost)}
                                  </span>
                                </div>
                                <div className="h-6 w-full rounded-[4px] bg-[#ECEDE7] overflow-hidden flex">
                                  <div
                                    className="h-full bg-[#111210] transition-all duration-500"
                                    style={{
                                      width: `${Math.min(
                                        100,
                                        (purchasePlan.totalCost / purchasePlan.singleSupplierAlternative) * 100
                                      )}%`,
                                    }}
                                  />
                                  {purchasePlan.potentialSavings > 0 && (
                                    <div className="flex-1 flex items-center justify-center bg-[#E9F5EE] font-mono-tech text-[10px] font-semibold text-[#14804A]">
                                      -${purchasePlan.potentialSavings.toFixed(0)}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>

                          <div className="mt-4 pt-3 border-t border-[#DDDFD7] grid grid-cols-2 gap-2 text-[12px]">
                            <div>
                              <span className="text-[#767970]">Delivery:</span>{' '}
                              <span className="font-mono-tech font-medium text-[#141414]">
                                {purchasePlan.meetsDeadline ? rule.deadline : 'Missed'}
                              </span>
                            </div>
                            <div className="text-right">
                              <span className="text-[#767970]">Quantity:</span>{' '}
                              <span className="font-mono-tech font-medium text-[#141414]">
                                {purchasePlan.totalUnits} / {rule.targetUnits}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Measured Operational Metrics (No invented percentages) */}
                      <div className="py-5 grid grid-cols-2 sm:grid-cols-5 gap-4 border-b border-[#ECEDE7]">
                        <div>
                          <div className="font-mono-tech text-[18px] font-semibold text-[#141414]">03</div>
                          <div className="text-[11px] text-[#767970]">Agents dispatched</div>
                        </div>
                        <div>
                          <div className="font-mono-tech text-[18px] font-semibold text-[#141414]">
                            {intervention ? '01' : '00'}
                          </div>
                          <div className="text-[11px] text-[#767970]">Human interventions</div>
                        </div>
                        <div>
                          <div className="font-mono-tech text-[18px] font-semibold text-[#141414]">
                            {formatElapsed(humanControlMs)}
                          </div>
                          <div className="text-[11px] text-[#767970]">Measured human control</div>
                        </div>
                        <div>
                          <div className="font-mono-tech text-[18px] font-semibold text-[#141414]">
                            {formatElapsed(missionElapsedMs)}
                          </div>
                          <div className="text-[11px] text-[#767970]">Elapsed mission time</div>
                        </div>
                        <div>
                          <div className="font-mono-tech text-[18px] font-semibold text-[#141414]">
                            {sessions['agent-01'].actionsCount +
                              sessions['agent-02'].actionsCount +
                              sessions['agent-03'].actionsCount}
                          </div>
                          <div className="text-[11px] text-[#767970]">Browser actions</div>
                        </div>
                      </div>

                      {/* Action Footer */}
                      <div className="no-print pt-5 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setShowPlanModal(true)}
                            className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#111210] px-4 py-2.5 text-[13px] font-medium text-white hover:bg-[#244BFF] transition-colors cursor-pointer"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            Review purchase plan
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const latest = history[0];
                              if (latest) openReplay(latest);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#C7CAC0] bg-white px-4 py-2.5 text-[13px] font-medium text-[#141414] hover:bg-[#ECEDE7] transition-colors cursor-pointer"
                          >
                            <Play className="h-3.5 w-3.5" />
                            Replay mission
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const summary = [
                                'PitStop decision summary',
                                'Mode: Interactive simulation',
                                `Plan: ${purchasePlan.status}`,
                                `Total: ${formatCurrency(purchasePlan.totalCost)}`,
                                `Units: ${purchasePlan.totalUnits}/${rule.targetUnits}`,
                                `Deadline met: ${purchasePlan.meetsDeadline ? 'yes' : 'no'}`,
                                `Alternate single-supplier: ${formatCurrency(purchasePlan.singleSupplierAlternative)}`,
                                `Potential savings: ${formatCurrency(purchasePlan.potentialSavings)}`,
                                purchasePlan.note,
                                ...purchasePlan.allocations.map(
                                  (row) =>
                                    `${row.supplierName}: ${row.units} units, ${formatCurrency(row.total)}, ${row.delivery}`,
                                ),
                              ].join('\n');
                              void navigator.clipboard.writeText(summary);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#C7CAC0] bg-white px-4 py-2.5 text-[13px] font-medium text-[#141414] hover:bg-[#ECEDE7] transition-colors cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Copy decision summary
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={resetToLauncher}
                          className="inline-flex items-center gap-1.5 rounded-[8px] px-3 py-2 text-[13px] font-medium text-[#656760] hover:text-[#141414] hover:bg-[#ECEDE7] transition-colors cursor-pointer"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Start new mission
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* ========================================================== */}
                {/* TWO-COLUMN LIVE ACTIVITY & RECOMMENDED PLAN                */}
                {/* ========================================================== */}
                {missionStatus !== 'HUMAN_CONTROL' && (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                    {/* LEFT: LIVE ACTIVITY TIMELINE */}
                    <section className="lg:col-span-5 rounded-[12px] border border-[#DDDFD7] bg-white overflow-hidden">
                      <div className="flex items-center justify-between border-b border-[#ECEDE7] bg-[#FAFAF7] px-4 py-2.5">
                        <span className="font-mono-tech text-[11px] font-semibold uppercase tracking-wider text-[#656760]">
                          LIVE ACTIVITY
                        </span>
                        <span className="font-mono-tech text-[10px] text-[#767970]">
                          {events.length} EVENTS
                        </span>
                      </div>
                      <div className="max-h-[260px] overflow-y-auto divide-y divide-[#F2F3EE] px-4 py-1">
                        {events.length === 0 ? (
                          <div className="py-8 text-center text-xs text-[#767970]">
                            Awaiting agent telemetry...
                          </div>
                        ) : (
                          events.map((evt) => {
                            const dotColor =
                              evt.category === 'intervention'
                                ? 'bg-[#FF4D24]'
                                : evt.actorType === 'human'
                                ? 'bg-[#111210]'
                                : evt.category === 'complete'
                                ? 'bg-[#14804A]'
                                : 'bg-[#244BFF]';
                            return (
                              <div key={evt.id} className="flex items-start gap-2.5 py-2 text-[12px]">
                                <span className="font-mono-tech text-[11px] text-[#767970] shrink-0 pt-0.5">
                                  {evt.timestamp}
                                </span>
                                <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${dotColor}`} />
                                <div className="min-w-0 flex-1">
                                  <span className="font-mono-tech text-[11px] font-semibold text-[#141414] mr-1.5">
                                    {evt.actor}
                                  </span>
                                  <span className="text-[#656760]">{evt.message}</span>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </section>

                    {/* RIGHT: LIVE RECOMMENDED PLAN ENGINE */}
                    <section className="lg:col-span-7 rounded-[12px] border border-[#DDDFD7] bg-white overflow-hidden">
                      <div className="flex items-center justify-between border-b border-[#ECEDE7] bg-[#FAFAF7] px-4 py-2.5">
                        <span className="font-mono-tech text-[11px] font-semibold uppercase tracking-wider text-[#656760]">
                          RECOMMENDED PLAN
                        </span>
                        <span className="font-mono-tech text-[10px] text-[#767970]">
                          {purchasePlan.status}
                        </span>
                      </div>

                      <div className="p-4">
                        {purchasePlan.status === 'WAITING' ? (
                          <div className="py-10 text-center">
                            <p className="text-[14px] text-[#656760]">Waiting for supplier quotes.</p>
                            <p className="mt-1 font-mono-tech text-[11px] text-[#767970]">
                              Evaluating Northstar, Paperline, and Stockroom in parallel
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-4">
                            {/* Structured Quote Table */}
                            <div className="overflow-x-auto">
                              <table className="w-full text-left text-[12px]">
                                <thead>
                                  <tr className="border-b border-[#ECEDE7] font-mono-tech text-[10px] uppercase text-[#767970]">
                                    <th className="pb-2 font-medium">Supplier</th>
                                    <th className="pb-2 font-medium text-right">Qty</th>
                                    <th className="pb-2 font-medium text-right">Merch</th>
                                    <th className="pb-2 font-medium text-right">Ship</th>
                                    <th className="pb-2 font-medium text-right">Delivery</th>
                                    <th className="pb-2 font-medium text-right">Total</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-[#F2F3EE]">
                                  {purchasePlan.allocations.map((a) => (
                                    <tr key={a.supplierName}>
                                      <td className="py-2 font-semibold text-[#141414]">{a.supplierName}</td>
                                      <td className="py-2 text-right font-mono-tech">{a.units}</td>
                                      <td className="py-2 text-right font-mono-tech">
                                        {formatCurrency(a.merchandise, 0)}
                                      </td>
                                      <td className="py-2 text-right font-mono-tech">
                                        {a.shipping === 0 ? '$0' : formatCurrency(a.shipping, 0)}
                                      </td>
                                      <td className="py-2 text-right font-mono-tech text-[#14804A]">
                                        {a.delivery}
                                      </td>
                                      <td className="py-2 text-right font-mono-tech font-semibold text-[#141414]">
                                        {formatCurrency(a.total)}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>

                            {/* Split Quantity Visual Bar */}
                            <div>
                              <div className="flex justify-between font-mono-tech text-[10px] text-[#656760] mb-1">
                                <span>
                                  {purchasePlan.allocations.length === 2
                                    ? '50 Paperline + 50 Stockroom = 100 units'
                                    : `${purchasePlan.totalUnits} / ${rule.targetUnits} units allocated`}
                                </span>
                                <span>
                                  {Math.round((purchasePlan.totalUnits / rule.targetUnits) * 100)}%
                                </span>
                              </div>
                              <div className="flex h-2 w-full overflow-hidden rounded-full bg-[#ECEDE7] gap-0.5">
                                {purchasePlan.allocations.map((a, idx) => (
                                  <div
                                    key={a.supplierName}
                                    className={`h-full transition-all duration-500 ${
                                      idx === 0 ? 'bg-[#174432]' : 'bg-[#C89B2B]'
                                    }`}
                                    style={{ width: `${(a.units / rule.targetUnits) * 100}%` }}
                                  />
                                ))}
                              </div>
                            </div>

                            {/* Financial Totals Row */}
                            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[#DDDFD7] bg-[#FAFAF7] px-3.5 py-2.5">
                              <div className="flex items-center gap-4 text-[12px]">
                                <div>
                                  <span className="text-[#767970]">Single supplier:</span>{' '}
                                  <span className="font-mono-tech line-through text-[#767970]">
                                    $310.00
                                  </span>
                                </div>
                                <div>
                                  <span className="text-[#767970]">Split order:</span>{' '}
                                  <span className="font-mono-tech font-semibold text-[#141414]">
                                    {formatCurrency(purchasePlan.totalCost)}
                                  </span>
                                </div>
                              </div>
                              <div className="font-mono-tech text-[13px] font-semibold text-[#14804A]">
                                Potential savings: {formatCurrency(purchasePlan.potentialSavings)}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </section>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* ================================================================ */}
        {/* TAB 2: ACTIVITY & AUDIT STREAM                                   */}
        {/* ================================================================ */}
        {activeTab === 'activity' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <div className="font-mono-tech text-[11px] uppercase tracking-wider text-[#767970]">
                  AUDIT LOG
                </div>
                <h1 className="mt-1 text-[32px] font-semibold tracking-[-0.025em]">
                  Activity & Decisions
                </h1>
              </div>
              <div className="flex items-center gap-1.5 rounded-[8px] border border-[#DDDFD7] bg-white p-1 font-mono-tech text-[11px]">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'intervention', label: 'Interventions' },
                    { id: 'decision', label: 'Decisions' },
                    { id: 'discovery', label: 'Discoveries' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActivityFilter(tab.id)}
                    className={`rounded-[6px] px-2.5 py-1 transition-colors cursor-pointer ${
                      activityFilter === tab.id
                        ? 'bg-[#111210] text-white'
                        : 'text-[#656760] hover:text-[#141414]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-[12px] border border-[#DDDFD7] bg-white overflow-hidden">
              <div className="divide-y divide-[#ECEDE7]">
                {filteredActivity.length === 0 ? (
                  <div className="p-10 text-center text-sm text-[#767970]">
                    No events match this filter yet.
                  </div>
                ) : (
                  filteredActivity.map((evt) => (
                    <div
                      key={evt.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 py-3.5 text-[13px]"
                    >
                      <div className="flex items-start sm:items-center gap-3">
                        <span className="font-mono-tech text-[12px] text-[#767970] w-16 shrink-0">
                          {evt.timestamp}
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 font-mono-tech text-[10px] font-semibold uppercase ${
                            evt.category === 'intervention'
                              ? 'bg-[#FFF0EA] text-[#FF4D24]'
                              : evt.actorType === 'human'
                              ? 'bg-[#111210] text-white'
                              : evt.category === 'complete'
                              ? 'bg-[#E9F5EE] text-[#14804A]'
                              : 'bg-[#E9EEFF] text-[#244BFF]'
                          }`}
                        >
                          {evt.actor}
                        </span>
                        <span className="text-[#141414]">{evt.message}</span>
                      </div>
                      <span className="font-mono-tech text-[11px] text-[#767970]">
                        +{formatElapsed(evt.elapsedMs)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* TAB 3: MISSION HISTORY                                           */}
        {/* ================================================================ */}
        {activeTab === 'history' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <div className="font-mono-tech text-[11px] uppercase tracking-wider text-[#767970]">
                  PERSISTED SESSIONS
                </div>
                <h1 className="mt-1 text-[32px] font-semibold tracking-[-0.025em]">
                  Mission History
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-2 rounded-[8px] border border-[#DDDFD7] bg-white px-3 py-1.5">
                  <Search className="h-3.5 w-3.5 text-[#767970]" />
                  <input
                    type="text"
                    value={historySearch}
                    onChange={(e) => setHistorySearch(e.target.value)}
                    placeholder="Search missions..."
                    className="bg-transparent text-[13px] text-[#141414] placeholder:text-[#767970] focus:outline-none w-44"
                  />
                </div>
                <div className="flex items-center rounded-[8px] border border-[#DDDFD7] bg-white p-0.5 font-mono-tech text-[11px]">
                  {(['ALL', 'COMPLETED', 'CANCELED'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setHistoryStatusFilter(st)}
                      className={`rounded-[6px] px-2.5 py-1 cursor-pointer ${
                        historyStatusFilter === st
                          ? 'bg-[#111210] text-white'
                          : 'text-[#656760] hover:text-[#141414]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="rounded-[12px] border border-[#DDDFD7] bg-white overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[#DDDFD7] bg-[#FAFAF7] font-mono-tech text-[10px] uppercase tracking-wider text-[#767970]">
                      <th className="px-5 py-3 font-medium">Mission</th>
                      <th className="px-4 py-3 font-medium">Date</th>
                      <th className="px-4 py-3 font-medium text-right">Agents</th>
                      <th className="px-4 py-3 font-medium text-right">Interventions</th>
                      <th className="px-4 py-3 font-medium text-right">Duration</th>
                      <th className="px-4 py-3 font-medium text-right">Potential savings</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-5 py-3 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECEDE7]">
                    {filteredHistory.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-5 py-12 text-center text-[#767970]">
                          No recorded missions match your search. Dispatch a mission to populate history.
                        </td>
                      </tr>
                    ) : (
                      filteredHistory.map((m) => (
                        <tr
                          key={m.id}
                          className="hover:bg-[#FAFAF7] transition-colors"
                        >
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-2">
                              <span className="font-mono-tech text-[11px] text-[#767970]">
                                {m.jobCode}
                              </span>
                              <span className="font-semibold text-[#141414]">{m.title}</span>
                              {m.isExample && (
                                <span className="rounded bg-[#ECEDE7] px-1.5 py-0.5 font-mono-tech text-[9px] text-[#656760]">
                                  PRELOADED EXAMPLE
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 font-mono-tech text-[12px] text-[#656760]">
                            {m.date}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono-tech">{m.agentsCount}</td>
                          <td className="px-4 py-3.5 text-right font-mono-tech">
                            {m.interventionsCount}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono-tech text-[#656760]">
                            {formatElapsed(m.durationMs)}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono-tech font-semibold text-[#14804A]">
                            {formatCurrency(m.potentialSavings)}
                          </td>
                          <td className="px-4 py-3.5">
                            <span className="inline-flex items-center gap-1 rounded bg-[#E9F5EE] px-2 py-0.5 font-mono-tech text-[10px] font-semibold text-[#14804A]">
                              {m.status}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedHistoryMission(m)}
                                className="rounded-[6px] border border-[#DDDFD7] bg-white px-2.5 py-1 text-[12px] font-medium text-[#141414] hover:bg-[#ECEDE7] cursor-pointer"
                              >
                                Details
                              </button>
                              <button
                                type="button"
                                onClick={() => openReplay(m)}
                                className="inline-flex items-center gap-1 rounded-[6px] bg-[#111210] px-2.5 py-1 text-[12px] font-medium text-white hover:bg-[#244BFF] cursor-pointer"
                              >
                                <Play className="h-3 w-3 fill-current" />
                                Replay
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Selected Mission Details Drawer */}
            {selectedHistoryMission && (
              <div className="rounded-[12px] border border-[#C7CAC0] bg-white p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-[#ECEDE7] pb-3">
                  <div>
                    <div className="font-mono-tech text-[11px] text-[#767970]">
                      {selectedHistoryMission.jobCode} · {selectedHistoryMission.date}
                    </div>
                    <h3 className="text-[18px] font-semibold text-[#141414]">
                      {selectedHistoryMission.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedHistoryMission(null)}
                    className="rounded p-1.5 text-[#656760] hover:bg-[#ECEDE7] cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <div className="font-mono-tech text-[10px] uppercase text-[#767970] mb-2">
                      DECISION HISTORY
                    </div>
                    {selectedHistoryMission.decisions.length === 0 ? (
                      <p className="text-xs text-[#767970]">No manual interventions required.</p>
                    ) : (
                      selectedHistoryMission.decisions.map((d) => (
                        <div key={d.id} className="rounded-[8px] border border-[#DDDFD7] bg-[#FAFAF7] p-3 text-xs space-y-1">
                          <div className="flex justify-between font-mono-tech text-[11px]">
                            <span className="font-semibold text-[#141414]">{d.actor}</span>
                            <span className="text-[#767970]">{d.timestamp}</span>
                          </div>
                          <div className="font-medium text-[#141414]">{d.action}</div>
                          <div className="text-[#656760]">{d.impact}</div>
                        </div>
                      ))
                    )}
                  </div>
                  <div>
                    <div className="font-mono-tech text-[10px] uppercase text-[#767970] mb-2">
                      RECORDED EVENTS ({selectedHistoryMission.events.length})
                    </div>
                    <div className="max-h-40 overflow-y-auto space-y-1.5 text-xs">
                      {selectedHistoryMission.events.map((e) => (
                        <div key={e.id} className="flex gap-2">
                          <span className="font-mono-tech text-[#767970]">{e.timestamp}</span>
                          <span className="font-medium text-[#141414]">{e.actor}:</span>
                          <span className="text-[#656760]">{e.message}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================================================================ */}
        {/* TAB 4: MISSION REPLAY                                            */}
        {/* ================================================================ */}
        {activeTab === 'replay' && replayMission && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 font-mono-tech text-[11px] uppercase tracking-wider text-[#767970]">
                  <button
                    type="button"
                    onClick={() => setActiveTab('history')}
                    className="hover:text-[#141414] cursor-pointer"
                  >
                    HISTORY
                  </button>
                  <span>/</span>
                  <span className="text-[#244BFF] font-semibold">REPLAY · {replayMission.jobCode}</span>
                </div>
                <h1 className="mt-1 text-[28px] font-semibold tracking-[-0.025em]">
                  {replayMission.title}
                </h1>
              </div>

              {/* Playback Controls */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setReplayPlaying((p) => !p)}
                  className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#111210] px-3.5 py-2 text-[12px] font-medium text-white hover:bg-[#244BFF] cursor-pointer"
                >
                  {replayPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 fill-current" />}
                  {replayPlaying ? 'Pause' : 'Play'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReplayPlaying(false);
                    setReplayIndex(0);
                  }}
                  className="inline-flex items-center gap-1 rounded-[8px] border border-[#C7CAC0] bg-white px-3 py-2 text-[12px] font-medium text-[#141414] hover:bg-[#ECEDE7] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restart
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const idx = replayMission.events.findIndex((e) => e.category === 'intervention');
                    if (idx >= 0) {
                      setReplayPlaying(false);
                      setReplayIndex(idx);
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-[8px] border border-[#FF4D24]/40 bg-[#FFF0EA] px-3 py-2 text-[12px] font-medium text-[#FF4D24] hover:bg-[#FF4D24] hover:text-white transition-colors cursor-pointer"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  Jump to intervention
                </button>
                <div className="flex items-center rounded-[8px] border border-[#DDDFD7] bg-white p-0.5 font-mono-tech text-[11px]">
                  {([0.5, 1, 2] as const).map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => setReplaySpeed(spd)}
                      className={`rounded-[6px] px-2 py-1 cursor-pointer ${
                        replaySpeed === spd ? 'bg-[#111210] text-white' : 'text-[#656760]'
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Interactive Playback Scrubber Timeline */}
            <div className="rounded-[12px] border border-[#DDDFD7] bg-white p-4 space-y-3">
              <div className="flex items-center justify-between text-[12px]">
                <div className="flex items-center gap-2">
                  <span className="font-mono-tech font-semibold text-[#141414]">
                    FRAME {String(replayIndex + 1).padStart(2, '0')} /{' '}
                    {String(replayMission.events.length).padStart(2, '0')}
                  </span>
                  <span className="text-[#656760]">
                    {replayMission.events[replayIndex]?.message}
                  </span>
                </div>
                <span className="font-mono-tech text-[#767970]">
                  {formatElapsed(replayMission.events[replayIndex]?.elapsedMs || 0)}
                </span>
              </div>

              {/* Event Markers Bar */}
              <div className="grid grid-cols-7 gap-1.5" style={{ gridTemplateColumns: `repeat(${replayMission.events.length}, minmax(0, 1fr))` }}>
                {replayMission.events.map((evt, idx) => {
                  const isCurrent = idx === replayIndex;
                  const isInt = evt.category === 'intervention';
                  return (
                    <button
                      key={evt.id}
                      type="button"
                      onClick={() => {
                        setReplayPlaying(false);
                        setReplayIndex(idx);
                      }}
                      className={`group flex flex-col gap-1 text-left cursor-pointer`}
                    >
                      <div
                        className={`h-2 rounded-full transition-all ${
                          isCurrent
                            ? isInt
                              ? 'bg-[#FF4D24]'
                              : 'bg-[#111210]'
                            : idx < replayIndex
                            ? 'bg-[#244BFF]/60'
                            : 'bg-[#DDDFD7]'
                        }`}
                      />
                      <span
                        className={`font-mono-tech text-[9px] uppercase truncate ${
                          isCurrent
                            ? isInt
                              ? 'text-[#FF4D24] font-semibold'
                              : 'text-[#141414] font-semibold'
                            : 'text-[#767970]'
                        }`}
                      >
                        {evt.category}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Reconstructed 3 Browser Sessions */}
            {(() => {
              const snap = replayMission.events[replayIndex]?.snapshot;
              if (!snap) return null;
              const base = createInitialSessions();
              const reconstructed: Record<AgentId, BrowserSession> = {
                'agent-01': { ...base['agent-01'], ...snap.sessions['agent-01'], url: SCENARIO.NORTHSTAR.url, elapsedMs: replayMission.events[replayIndex].elapsedMs },
                'agent-02': { ...base['agent-02'], ...snap.sessions['agent-02'], url: SCENARIO.PAPERLINE.url, elapsedMs: replayMission.events[replayIndex].elapsedMs },
                'agent-03': { ...base['agent-03'], ...snap.sessions['agent-03'], url: SCENARIO.STOCKROOM.url, elapsedMs: replayMission.events[replayIndex].elapsedMs },
              };
              return (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {(['agent-01', 'agent-02', 'agent-03'] as AgentId[]).map((id) => (
                    <AgentBrowserPanel
                      key={id}
                      session={reconstructed[id]}
                      shippingLimit={replayMission.rule.shippingLimit}
                      reducedMotion={settings.reducedMotion}
                      onExpand={() => {}}
                    />
                  ))}
                </div>
              );
            })()}
          </div>
        )}
      </main>

      {/* ================================================================== */}
      {/* READ-ONLY EXPANDED BROWSER MODAL                                   */}
      {/* ================================================================== */}
      {expandedReadOnlyAgent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-[720px] rounded-[14px] border border-[#C7CAC0] bg-white overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#DDDFD7] bg-[#FAFAF7] px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="rounded bg-[#111210] px-1.5 py-0.5 font-mono-tech text-[11px] font-semibold text-white">
                  {sessions[expandedReadOnlyAgent].code}
                </span>
                <span className="font-semibold text-[14px]">
                  {sessions[expandedReadOnlyAgent].supplierName} — Expanded Session
                </span>
              </div>
              <button
                type="button"
                onClick={() => setExpandedReadOnlyAgent(null)}
                className="rounded p-1.5 text-[#656760] hover:bg-[#ECEDE7] cursor-pointer"
              >
                <Minimize2 className="h-4 w-4" />
              </button>
            </div>
            <div className="h-[420px]">
              {expandedReadOnlyAgent === 'agent-01' && (
                <NorthstarPortal session={sessions['agent-01']} />
              )}
              {expandedReadOnlyAgent === 'agent-02' && (
                <PaperlinePortal
                  session={sessions['agent-02']}
                  interactive={false}
                  shippingLimit={rule.shippingLimit}
                />
              )}
              {expandedReadOnlyAgent === 'agent-03' && (
                <StockroomPortal session={sessions['agent-03']} />
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* REVIEW PURCHASE PLAN MODAL                                         */}
      {/* ================================================================== */}
      {showPlanModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-[540px] rounded-[14px] border border-[#C7CAC0] bg-white overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#ECEDE7] bg-[#FAFAF7] px-5 py-3.5">
              <span className="font-mono-tech text-[11px] font-semibold uppercase tracking-wider text-[#141414]">
                PROPOSED PURCHASE PLAN · {SCENARIO.JOB_CODE}
              </span>
              <button
                type="button"
                onClick={() => setShowPlanModal(false)}
                className="rounded p-1 text-[#656760] hover:bg-[#ECEDE7] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-[13px] text-[#656760]">
                Prototype simulation notice: no real purchases or financial transactions are executed.
                This summary reflects your verified supplier quotes and decisions.
              </p>
              <div className="divide-y divide-[#ECEDE7] rounded-[10px] border border-[#DDDFD7] bg-[#FAFAF7]">
                {purchasePlan.allocations.map((a) => (
                  <div key={a.supplierName} className="flex items-center justify-between px-4 py-3 text-[13px]">
                    <div>
                      <div className="font-semibold text-[#141414]">{a.supplierName}</div>
                      <div className="font-mono-tech text-[11px] text-[#656760]">
                        {a.units} units · Merch {formatCurrency(a.merchandise)} · Ship{' '}
                        {a.shipping === 0 ? 'Incl.' : formatCurrency(a.shipping)} · {a.delivery}
                      </div>
                    </div>
                    <div className="font-mono-tech font-semibold text-[#141414]">
                      {formatCurrency(a.total)}
                    </div>
                  </div>
                ))}
                <div className="flex items-center justify-between px-4 py-3 bg-white font-semibold">
                  <span>Proposed Combined Total</span>
                  <span className="font-mono-tech text-[18px]">
                    {formatCurrency(purchasePlan.totalCost)}
                  </span>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#C7CAC0] px-4 py-2 text-[13px] font-medium text-[#141414] hover:bg-[#ECEDE7] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Print / Save PDF
                </button>
                <button
                  type="button"
                  onClick={() => setShowPlanModal(false)}
                  className="rounded-[8px] bg-[#111210] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#244BFF] cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* SETTINGS & APPROVAL RULES DRAWER                                   */}
      {/* ================================================================== */}
      {showSettings && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-[1px]"
          onClick={() => setShowSettings(false)}
        >
          <div
            className="flex h-full w-full max-w-[420px] flex-col bg-white border-l border-[#C7CAC0] shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#ECEDE7] px-5 py-4">
              <div>
                <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[#767970]">
                  CONFIGURATION
                </div>
                <h2 className="text-[18px] font-semibold text-[#141414]">
                  Settings & Approval Rules
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                aria-label="Close settings"
                className="rounded p-1.5 text-[#656760] hover:bg-[#ECEDE7] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-6 text-[13px]">
              {/* Workspace */}
              <div className="space-y-2">
                <div className="font-mono-tech text-[10px] font-semibold uppercase tracking-wider text-[#767970]">
                  WORKSPACE
                </div>
                <input
                  type="text"
                  value={settings.workspaceName}
                  onChange={(e) => setSettings((s) => ({ ...s, workspaceName: e.target.value }))}
                  className="w-full rounded-[8px] border border-[#C7CAC0] px-3 py-2 text-[13px] text-[#141414] focus:border-[#244BFF] focus:outline-none"
                />
              </div>

              {/* Approval Rules */}
              <div className="space-y-3 border-t border-[#ECEDE7] pt-5">
                <div className="font-mono-tech text-[10px] font-semibold uppercase tracking-wider text-[#767970]">
                  APPROVAL RULES
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <label className="font-medium text-[#141414]">
                      Shipping fee approval threshold
                    </label>
                    <span className="font-mono-tech font-semibold text-[#FF4D24]">
                      ${settings.shippingLimit}
                    </span>
                  </div>
                  <p className="mt-1 text-[12px] text-[#656760]">
                    Agents pause for approval whenever a single shipping fee exceeds this limit.
                    Try $150 to see Agent 02 proceed without pausing at $118, or $50 to trigger it.
                  </p>
                  <input
                    type="range"
                    min={20}
                    max={200}
                    step={10}
                    value={settings.shippingLimit}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, shippingLimit: Number(e.target.value) }))
                    }
                    className="mt-3 w-full accent-[#111210] cursor-pointer"
                  />
                  <div className="mt-1.5 flex justify-between font-mono-tech text-[10px] text-[#767970]">
                    <button
                      type="button"
                      onClick={() => setSettings((s) => ({ ...s, shippingLimit: 50 }))}
                      className="hover:text-[#141414] cursor-pointer"
                    >
                      $50 (Strict)
                    </button>
                    <button
                      type="button"
                      onClick={() => setSettings((s) => ({ ...s, shippingLimit: 100 }))}
                      className="hover:text-[#141414] cursor-pointer"
                    >
                      $100 (Default)
                    </button>
                    <button
                      type="button"
                      onClick={() => setSettings((s) => ({ ...s, shippingLimit: 150 }))}
                      className="hover:text-[#141414] cursor-pointer"
                    >
                      $150 (Auto-pass $118)
                    </button>
                  </div>
                </div>
              </div>

              {/* Notifications & Demo Preferences */}
              <div className="space-y-3 border-t border-[#ECEDE7] pt-5">
                <div className="font-mono-tech text-[10px] font-semibold uppercase tracking-wider text-[#767970]">
                  NOTIFICATIONS & DEMO PREFERENCES
                </div>

                <label className="flex items-center justify-between cursor-pointer">
                  <div>
                    <div className="font-medium text-[#141414]">Sound notifications</div>
                    <div className="text-[12px] text-[#767970]">
                      Subtle mechanical clicks & intervention cues
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.soundEnabled}
                    onChange={(e) => setSettings((s) => ({ ...s, soundEnabled: e.target.checked }))}
                    className="h-4 w-4 accent-[#111210]"
                  />
                </label>

                <label className="flex items-center justify-between cursor-pointer">
                  <div>
                    <div className="font-medium text-[#141414]">Reduced motion</div>
                    <div className="text-[12px] text-[#767970]">Minimize cursor & panel transitions</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.reducedMotion}
                    onChange={(e) => setSettings((s) => ({ ...s, reducedMotion: e.target.checked }))}
                    className="h-4 w-4 accent-[#111210]"
                  />
                </label>

                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-medium text-[#141414]">Playback speed</div>
                    <div className="text-[12px] text-[#767970]">Agent simulation cadence</div>
                  </div>
                  <div className="flex rounded-[6px] border border-[#DDDFD7] p-0.5 font-mono-tech text-[11px]">
                    {([0.5, 1, 2] as const).map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => setSettings((s) => ({ ...s, playbackSpeed: spd }))}
                        className={`rounded px-2 py-0.5 cursor-pointer ${
                          settings.playbackSpeed === spd ? 'bg-[#111210] text-white' : 'text-[#656760]'
                        }`}
                      >
                        {spd}x
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-center justify-between cursor-pointer pt-2 border-t border-[#ECEDE7]">
                  <div>
                    <div className="font-medium text-[#141414]">Presentation mode (16:9)</div>
                    <div className="text-[12px] text-[#767970]">
                      Clean launch-film frame + scene selector (01–09)
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.presentationMode}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setSettings((s) => ({ ...s, presentationMode: next }));
                      if (next) setShowSettings(false);
                    }}
                    className="h-4 w-4 accent-[#244BFF]"
                  />
                </label>
              </div>

              {/* Reset Demo Data */}
              <div className="border-t border-[#ECEDE7] pt-5">
                {!showResetConfirm ? (
                  <button
                    type="button"
                    onClick={() => setShowResetConfirm(true)}
                    className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#FF4D24]/40 bg-[#FFF0EA] px-3.5 py-2 text-[12px] font-medium text-[#FF4D24] hover:bg-[#FF4D24] hover:text-white transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Reset demo data
                  </button>
                ) : (
                  <div className="rounded-[8px] border border-[#FF4D24]/40 bg-[#FFF0EA] p-3 space-y-2">
                    <div className="text-[12px] font-medium text-[#141414]">
                      Reset all saved mission history and restore default $100 approval rule?
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setHistory([createSampleHistoryMission()]);
                          setSettings({
                            workspaceName: 'Studio Supply Co.',
                            shippingLimit: 100,
                            soundEnabled: true,
                            reducedMotion: false,
                            playbackSpeed: 1,
                            presentationMode: false,
                          });
                          resetToLauncher();
                          setShowResetConfirm(false);
                          setShowSettings(false);
                        }}
                        className="rounded-[6px] bg-[#FF4D24] px-3 py-1.5 text-[12px] font-medium text-white cursor-pointer"
                      >
                        Confirm reset
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowResetConfirm(false)}
                        className="rounded-[6px] border border-[#C7CAC0] bg-white px-3 py-1.5 text-[12px] font-medium text-[#141414] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* DEVELOPER-ONLY PRESENTATION SCENE SELECTOR (HIDDEN NORMALLY)       */}
      {/* ================================================================== */}
      {settings.presentationMode && (
        <div className="no-print fixed bottom-4 right-4 z-50 flex items-center gap-1.5 rounded-full border border-[#C7CAC0] bg-[#111210]/95 px-3 py-1.5 text-white shadow-xl backdrop-blur">
          <span className="font-mono-tech text-[10px] text-neutral-400 mr-1">SCENE</span>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => applyPresentationScene(n)}
              className={`h-6 w-6 rounded-full font-mono-tech text-[10px] font-semibold transition-colors cursor-pointer ${
                activeScene === n ? 'bg-[#FF4D24] text-white' : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
              }`}
              title={`Jump to Scene 0${n}`}
            >
              0{n}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setSettings((s) => ({ ...s, presentationMode: false }))}
            className="ml-2 rounded-full bg-neutral-800 px-2.5 py-1 font-mono-tech text-[10px] text-neutral-200 hover:bg-neutral-700 cursor-pointer"
          >
            Exit 16:9
          </button>
        </div>
      )}
    </div>
  );
}