import { MINUTES } from './lifecycle';
import {
  parseCreatedSession,
  parseMintedToken,
  parsePendingInterventions,
  parseTaskStatus,
  parseWorkflowId,
} from './anchorParse';
const ANCHOR_BASE = 'https://api.anchorbrowser.io';

export type AnchorToken = {
  id: string;
  scope: string;
  url: string;
};

function apiKey(): string {
  const key = process.env.ANCHORBROWSER_API_KEY;
  if (!key) throw new Error('ANCHORBROWSER_API_KEY is not set on the Convex deployment.');
  return key;
}

async function anchorFetch(path: string, init: RequestInit = {}): Promise<unknown> {
  if (process.env.PITSTOP_BLOCK_PAID_TRAFFIC === '1') {
    throw new Error('Paid Anchor traffic is blocked in this environment.');
  }
  const response = await fetch(`${ANCHOR_BASE}${path}`, {
    ...init,
    headers: {
      'anchor-api-key': apiKey(),
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  const text = await response.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text.slice(0, 200) };
  }
  if (!response.ok) {
    const message =
      typeof json === 'object' && json && 'error' in json
        ? JSON.stringify((json as { error: unknown }).error)
        : `Anchor HTTP ${response.status}`;
    throw Object.assign(new Error(message), {status: response.status});
  }
  return json;
}

export async function createInteractiveSession(): Promise<{
  sessionId: string;
  readOnlyUrl: string;
  readOnlyTokenId: string;
}> {
  const created = (await anchorFetch('/v1/sessions', {
    method: 'POST',
    body: JSON.stringify({
      session: {
        timeout: { max_duration: MINUTES, idle_timeout: MINUTES },
        live_view: { read_only: false },
        recording: { active: true },
      },
      browser: { headless: { active: false } },
    }),
  }));
  const sessionId = parseCreatedSession(created);

  const minted = (await anchorFetch(`/v1/sessions/${sessionId}/tokens`, {
    method: 'POST',
    body: JSON.stringify({
      scopes: ['live_view_read_only'],
      one_time_use: false,
    }),
  }));
  try {
    const token = parseMintedToken(minted, 'live_view_read_only');
    return { sessionId, readOnlyUrl: token.url, readOnlyTokenId: token.id };
  } catch (error) {
    await endSession(sessionId);
    throw error;
  }
}

export async function mintInteractiveToken(sessionId: string): Promise<AnchorToken> {
  const minted = (await anchorFetch(`/v1/sessions/${sessionId}/tokens`, {
    method: 'POST',
    body: JSON.stringify({
      scopes: ['live_view'],
      one_time_use: true,
    }),
  }));
  const token = parseMintedToken(minted, 'live_view');
  return { id: token.id, scope: 'live_view', url: token.url };
}

export async function mintReadOnlyToken(sessionId: string): Promise<AnchorToken> {
  const minted = (await anchorFetch(`/v1/sessions/${sessionId}/tokens`, {
    method: 'POST',
    body: JSON.stringify({
      scopes: ['live_view_read_only'],
      one_time_use: false,
    }),
  }));
  const token = parseMintedToken(minted, 'live_view_read_only');
  return { id: token.id, scope: 'live_view_read_only', url: token.url };
}

export async function revokeToken(sessionId: string, tokenId: string): Promise<void> {
  await anchorFetch(`/v1/sessions/${sessionId}/tokens/${tokenId}`, { method: 'DELETE' });
}

export async function startManagedTask(sessionId: string, url: string, prompt: string): Promise<string> {
  const started = (await anchorFetch(`/v1/tools/perform-web-task?sessionId=${encodeURIComponent(sessionId)}`, {
    method: 'POST',
    body: JSON.stringify({
      prompt,
      url,
      agent: 'browser-use',
      human_intervention: true,
      max_steps: 40,
      async: true,
      detect_elements: true,
    }),
  }));
  return parseWorkflowId(started);
}

export async function getTaskStatus(workflowId: string): Promise<{
  status: string;
  sessionId?: string;
  result?: unknown;
  error?: string;
}> {
  const status = await anchorFetch(`/v1/tools/perform-web-task/${encodeURIComponent(workflowId)}/status`);
  return parseTaskStatus(status);
}

export async function getPendingInterventions(sessionId: string): Promise<
  Array<{ requestId: string; message: string }>
> {
  const payload = await anchorFetch(`/v1/sessions/${sessionId}/agent/requested-human-intervention`);
  return parsePendingInterventions(payload);
}

export async function respondToIntervention(
  sessionId: string,
  requestId: string,
  response: string,
): Promise<void> {
  await anchorFetch(`/v1/sessions/${sessionId}/agent/respond-to-human-intervention`, {
    method: 'POST',
    body: JSON.stringify({ requestId, response }),
  });
}

export async function endSession(sessionId: string): Promise<void> {
  try {
    await anchorFetch(`/v1/sessions/${sessionId}`, { method: 'DELETE' });
  } catch (error) {
    if ((error as {status?: number}).status === 404 ||
        (error instanceof Error && /status: completed|already ended|not found/i.test(error.message))) return;
    throw error;
  }
}

export const SMOKE_TASK_PROMPT =
  'In this fictional supplier site, inspect the catalog and checkout. Find shipping that arrives Thursday. If a shipping fee exceeds $100, request human intervention before changing shipping or proceeding. Give the exact fee and date. Wait for my decision. After I return control, inspect the current page again. Keep the human-chosen desk and shipping selection. If approved, navigate to Review, read the visible desk, check code, cart reference, method, arrival and total, then stop. Reply with JSON containing desk, checkCode, cartRef, method, arrival, and totalCents. If declined, stop without continuing. Stay on this site. Never place an order.';
