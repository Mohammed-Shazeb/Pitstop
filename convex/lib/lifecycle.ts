export const MINUTES = 10;
export const TTL = MINUTES * 60_000;
export const LEASE_MS = 120_000;

export const TERMINAL_STATUSES = [
  'quote_verified',
  'declined',
  'failed',
  'interrupted',
  'closed',
] as const;

export type TerminalStatus = (typeof TERMINAL_STATUSES)[number];

const TRANSITIONS: Record<string, string[]> = {
  reserved: ['provisioning', 'failed', 'interrupted'],
  provisioning: ['investigating', 'failed', 'interrupted'],
  investigating: ['waiting_for_operator', 'verifying', 'failed', 'interrupted'],
  waiting_for_operator: ['human_controlling', 'failed', 'interrupted'],
  human_controlling: ['returning_control', 'failed', 'interrupted'],
  returning_control: ['resumed', 'declined', 'failed', 'interrupted'],
  resumed: ['verifying', 'failed', 'interrupted'],
  verifying: ['quote_verified', 'declined', 'failed', 'interrupted'],
};

export function terminal(status: string): status is TerminalStatus {
  return (TERMINAL_STATUSES as readonly string[]).includes(status);
}

export function allowed(status: string, next: string): boolean {
  if (status === next) return !terminal(status);
  if (terminal(status)) return false;
  return (TRANSITIONS[status] ?? []).includes(next);
}

export function release(
  cap: { smokeAttemptKey?: string; activeSessions: number },
  id: string,
) {
  return cap.smokeAttemptKey === id
    ? { activeSessions: Math.max(0, cap.activeSessions - 1), smokeAttemptKey: undefined }
    : null;
}

export function displayState(status: string): string {
  switch (status) {
    case 'reserved':
    case 'provisioning':
      return 'provisioning';
    case 'investigating':
      return 'watching';
    case 'waiting_for_operator':
      return 'paused';
    case 'human_controlling':
      return 'controlling';
    case 'returning_control':
      return 'handing back';
    case 'resumed':
      return 'resumed';
    case 'verifying':
      return 'verifying';
    case 'quote_verified':
    case 'declined':
    case 'closed':
      return 'closed';
    case 'interrupted':
      return 'expired';
    case 'failed':
      return 'failed';
    default:
      return status;
  }
}
