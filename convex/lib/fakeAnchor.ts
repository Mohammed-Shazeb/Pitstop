import { parseAgentReport } from './review';

export type FakeSession = {
  sessionId: string;
  supplier: 'Northstar' | 'Paperline' | 'Stockroom';
  status: 'running' | 'paused' | 'completed' | 'failed' | 'ended';
  polls: number;
  requestId?: string;
  decision?: 'approved' | 'rejected';
  tokens: Array<{ id: string; scope: string; revoked: boolean }>;
};

export type FakeAnchorOptions = {
  failOnComplete?: boolean;
  timeoutOnPoll?: boolean;
  tamperCheckCode?: boolean;
};

export function createFakeAnchor(options: FakeAnchorOptions = {}) {
  const sessions = new Map<string, FakeSession>();
  let seq = 0;

  function nextId(prefix: string) {
    seq += 1;
    return `${prefix}-${seq}`;
  }

  return {
    sessions,
    createInteractiveSession(supplier: FakeSession['supplier']) {
      const sessionId = nextId('sess');
      const tokenId = nextId('tok');
      sessions.set(sessionId, {
        sessionId,
        supplier,
        status: 'running',
        polls: 0,
        tokens: [{ id: tokenId, scope: 'live_view_read_only', revoked: false }],
      });
      return {
        sessionId,
        readOnlyUrl: `https://fake.anchor.local/watch/${sessionId}`,
        readOnlyTokenId: tokenId,
      };
    },
    startManagedTask(sessionId: string) {
      const session = sessions.get(sessionId);
      if (!session || session.status === 'ended') throw new Error('Session missing.');
      return nextId('wf');
    },
    poll(sessionId: string) {
      const session = sessions.get(sessionId);
      if (!session) throw Object.assign(new Error('Anchor HTTP 404'), { status: 404 });
      if (options.timeoutOnPoll) throw Object.assign(new Error('provider timeout'), { status: 504 });
      session.polls += 1;
      if (session.supplier === 'Paperline' && session.status === 'running' && session.polls >= 2) {
        session.status = 'paused';
        session.requestId = nextId('req');
        return {
          pending: [{ requestId: session.requestId, message: 'Express shipping is $118 for Thursday. Approve?' }],
          task: { status: 'RUNNING' },
        };
      }
      if (session.supplier !== 'Paperline' && session.polls >= 2) {
        session.status = 'completed';
        return { pending: [], task: { status: 'COMPLETED', result: { supplier: session.supplier, verified: true } } };
      }
      if (session.status === 'paused') {
        return { pending: session.requestId ? [{ requestId: session.requestId, message: 'Waiting for operator.' }] : [], task: { status: 'RUNNING' } };
      }
      if (session.decision && session.status === 'running' && session.polls >= 4) {
        session.status = options.failOnComplete ? 'failed' : 'completed';
        const checkCode = options.tamperCheckCode ? 'ZZZZ' : 'AB12';
        return {
          pending: [],
          task: {
            status: session.status === 'failed' ? 'FAILED' : 'COMPLETED',
            result:
              session.decision === 'rejected'
                ? { declined: true }
                : {
                    desk: 'Dock B',
                    checkCode,
                    cartRef: 'PL-FAKE',
                    method: 'Express',
                    arrival: 'Thursday',
                    totalCents: 15800,
                  },
          },
        };
      }
      return { pending: [], task: { status: 'RUNNING' } };
    },
    mintInteractiveToken(sessionId: string) {
      const session = sessions.get(sessionId);
      if (!session) throw new Error('Session missing.');
      const id = nextId('tok');
      session.tokens.push({ id, scope: 'live_view', revoked: false });
      return { id, scope: 'live_view', url: `https://fake.anchor.local/control/${sessionId}/${id}` };
    },
    mintReadOnlyToken(sessionId: string) {
      const session = sessions.get(sessionId);
      if (!session) throw new Error('Session missing.');
      const id = nextId('tok');
      session.tokens.push({ id, scope: 'live_view_read_only', revoked: false });
      return { id, scope: 'live_view_read_only', url: `https://fake.anchor.local/watch/${sessionId}/${id}` };
    },
    revokeToken(sessionId: string, tokenId: string) {
      const session = sessions.get(sessionId);
      const token = session?.tokens.find((item) => item.id === tokenId);
      if (token) token.revoked = true;
    },
    respondToIntervention(sessionId: string, requestId: string, decision: 'approved' | 'rejected') {
      const session = sessions.get(sessionId);
      if (!session || session.requestId !== requestId) throw new Error('Unknown intervention request.');
      session.decision = decision;
      session.status = 'running';
      session.requestId = undefined;
    },
    endSession(sessionId: string) {
      const session = sessions.get(sessionId);
      if (session) session.status = 'ended';
    },
    parseReport: parseAgentReport,
  };
}

export type FakeAnchor = ReturnType<typeof createFakeAnchor>;
