export type FixtureReview = {
  cartRef: string;
  shipping: 'standard' | 'express';
  desk: string | null;
  checkCode: string | null;
  approved: boolean;
  reviewReached: boolean;
  phase: string;
};

export type AgentReport = {
  desk: string;
  checkCode: string;
  cartRef: string;
  method: string;
  arrival: string;
  totalCents: number;
};

export type ReviewVerdict =
  | { ok: true; report: AgentReport }
  | { ok: false; reason: string };

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function readString(record: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return null;
}

function readCents(record: Record<string, unknown>): number | null {
  if (typeof record.totalCents === 'number' && Number.isInteger(record.totalCents)) {
    return record.totalCents;
  }
  const total = record.total ?? record.totalUsd ?? record.amount;
  if (typeof total === 'number' && Number.isFinite(total)) {
    return Math.round(total * (total >= 1000 ? 1 : 100));
  }
  if (typeof total === 'string') {
    const match = total.replace(/,/g, '').match(/(\d+)(?:\.(\d{1,2}))?/);
    if (!match) return null;
    const dollars = Number.parseInt(match[1], 10);
    const cents = Number.parseInt((match[2] ?? '00').padEnd(2, '0'), 10);
    return dollars * 100 + cents;
  }
  return null;
}

export function parseAgentReport(raw: unknown): AgentReport | null {
  let value = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    const jsonMatch = trimmed.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;
    try {
      value = JSON.parse(jsonMatch[0]);
    } catch {
      return null;
    }
  }
  const record = asRecord(value);
  if (!record) return null;
  const desk = readString(record, ['desk', 'receivingDesk', 'dock']);
  const checkCode = readString(record, ['checkCode', 'code', 'check_code']);
  const cartRef = readString(record, ['cartRef', 'cart', 'cartReference', 'cart_ref']);
  const method = readString(record, ['method', 'shipping', 'deliveryMethod']);
  const arrival = readString(record, ['arrival', 'delivery', 'deliveryDay', 'date']);
  const totalCents = readCents(record);
  if (!desk || !checkCode || !cartRef || !method || !arrival || totalCents === null) {
    return null;
  }
  return { desk, checkCode, cartRef, method, arrival, totalCents };
}

export function validateApprovedReview(input: {
  fixture: FixtureReview;
  reportRaw: unknown;
  providerSessionId?: string;
  taskSessionId?: string;
  expectedCartRef: string;
}): ReviewVerdict {
  if (input.taskSessionId && input.providerSessionId && input.taskSessionId !== input.providerSessionId) {
    return { ok: false, reason: 'Provider task session does not match the reserved session.' };
  }
  if (!input.fixture.approved) return { ok: false, reason: 'Fixture has no approved shipping decision.' };
  if (!input.fixture.reviewReached) return { ok: false, reason: 'Fixture never reached Review.' };
  if (input.fixture.shipping !== 'express') return { ok: false, reason: 'Fixture cart is not Express.' };
  if (!input.fixture.desk || !input.fixture.checkCode) {
    return { ok: false, reason: 'Fixture is missing the human desk or check code.' };
  }
  if (input.fixture.cartRef !== input.expectedCartRef) {
    return { ok: false, reason: 'Fixture cart reference does not match the mission.' };
  }
  const report = parseAgentReport(input.reportRaw);
  if (!report) return { ok: false, reason: 'Agent report is missing or unparseable.' };
  if (report.cartRef !== input.fixture.cartRef) return { ok: false, reason: 'Agent cart reference mismatch.' };
  if (report.desk !== input.fixture.desk) return { ok: false, reason: 'Agent desk does not match the fixture.' };
  if (report.checkCode !== input.fixture.checkCode) {
    return { ok: false, reason: 'Agent check code does not match the fixture.' };
  }
  if (!/express/i.test(report.method)) return { ok: false, reason: 'Agent method is not Express.' };
  if (!/thursday/i.test(report.arrival)) return { ok: false, reason: 'Agent arrival is not Thursday.' };
  if (report.totalCents !== 15800) return { ok: false, reason: 'Agent total is not 15800 cents.' };
  return { ok: true, report };
}

export function validateDeclinedReview(input: {
  fixture: FixtureReview;
  decision: 'approved' | 'rejected' | undefined;
}): ReviewVerdict {
  if (input.decision !== 'rejected') return { ok: false, reason: 'Decline requires a recorded rejection.' };
  if (input.fixture.approved) return { ok: false, reason: 'Fixture still shows an approved express cart.' };
  if (input.fixture.reviewReached) return { ok: false, reason: 'Declined run must not reach Review.' };
  return {
    ok: true,
    report: {
      desk: input.fixture.desk ?? '',
      checkCode: input.fixture.checkCode ?? '',
      cartRef: input.fixture.cartRef,
      method: input.fixture.shipping,
      arrival: 'none',
      totalCents: 0,
    },
  };
}
