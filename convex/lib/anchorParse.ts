export function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

export function unwrapData(payload: unknown): Record<string, unknown> {
  const root = asRecord(payload) ?? {};
  const nested = asRecord(root.data);
  return nested ?? root;
}

export function readString(record: Record<string, unknown>, keys: string[]): string | undefined {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return undefined;
}

export function parseCreatedSession(payload: unknown): string {
  const data = unwrapData(payload);
  const sessionId = readString(data, ['id', 'sessionId', 'session_id']);
  if (!sessionId) throw new Error('Anchor session create returned no id.');
  return sessionId;
}

export function parseMintedToken(
  payload: unknown,
  scope: 'live_view' | 'live_view_read_only',
): { id: string; url: string } {
  const data = unwrapData(payload);
  const tokens = Array.isArray(data.tokens) ? data.tokens : [];
  const match = tokens
    .map((item) => asRecord(item))
    .find((item) => item && item.scope === scope);
  const urlKey = scope === 'live_view' ? 'live_view_url' : 'live_view_read_only_url';
  const id = match ? readString(match, ['id', 'tokenId', 'token_id']) : undefined;
  const url =
    (match ? readString(match, ['url', 'liveViewUrl']) : undefined) ||
    readString(data, [urlKey, 'url']);
  if (!id || !url) {
    throw new Error(scope === 'live_view' ? 'Failed to mint an interactive viewer token.' : 'Failed to mint a watch-only viewer token.');
  }
  return { id, url };
}

export function parseWorkflowId(payload: unknown): string {
  const data = unwrapData(payload);
  const workflowId = readString(data, ['workflow_id', 'workflowId', 'id']);
  if (!workflowId) throw new Error('Async task start returned no workflow id.');
  return workflowId;
}

export function parseTaskStatus(payload: unknown): {
  status: string;
  sessionId?: string;
  result?: unknown;
  error?: string;
} {
  const data = unwrapData(payload);
  const statusRaw = readString(data, ['status', 'state']) || 'UNKNOWN';
  const status = statusRaw.toUpperCase();
  const sessionId = readString(data, ['sessionId', 'session_id']);
  const error = readString(data, ['error', 'message']);
  const result = data.result ?? data.output ?? data.response ?? data.answer;
  return { status, sessionId, result, error };
}

export function parsePendingInterventions(payload: unknown): Array<{ requestId: string; message: string }> {
  const data = unwrapData(payload);
  const raw = Array.isArray(data.requests)
    ? data.requests
    : Array.isArray(data.interventions)
      ? data.interventions
      : Array.isArray(payload)
        ? payload
        : [];
  return raw
    .map((item) => asRecord(item))
    .filter((item): item is Record<string, unknown> => !!item)
    .map((item) => ({
      requestId: readString(item, ['requestId', 'request_id', 'id']) ?? '',
      message: readString(item, ['message', 'reason', 'text']) ?? '',
    }))
    .filter((item) => item.requestId && item.message);
}

export function classifyProviderError(error: unknown): {
  retryable: boolean;
  terminalSession: boolean;
  message: string;
} {
  const status = typeof error === 'object' && error && 'status' in error ? Number((error as { status: unknown }).status) : undefined;
  const message = error instanceof Error ? error.message : 'Provider request failed';
  const terminalSession = status === 404 || /status: completed/i.test(message) || /session.*(ended|closed|completed)/i.test(message);
  const retryable = !terminalSession && (status === 429 || status === 502 || status === 503 || status === 504 || /timeout|temporar|network/i.test(message));
  return { retryable, terminalSession, message };
}
