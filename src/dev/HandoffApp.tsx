import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { ConvexProvider, ConvexReactClient, useMutation, useQuery } from 'convex/react';
import { api } from '../../convex/_generated/api';
import type { Id } from '../../convex/_generated/dataModel';

const convexUrl = import.meta.env.VITE_CONVEX_URL as string | undefined;
const CREDENTIAL_KEY = 'pitstop_workspace_credential';
const OPERATOR_KEY = 'pitstop_operator_id';
const INVITE_KEY = 'pitstop_operator_invitation';
const ACTION_KEY = 'pitstop_start_action';

function readOrCreate(key: string): string {
  const existing = window.sessionStorage.getItem(key);
  if (existing) return existing;
  const created = crypto.randomUUID();
  window.sessionStorage.setItem(key, created);
  return created;
}

function Harness() {
  const ensureWorkspace = useMutation(api.smoke.ensureWorkspace);
  const startSmoke = useMutation(api.smoke.startSmoke);
  const takeWheel = useMutation(api.smoke.takeWheel);
  const handBack = useMutation(api.smoke.handBack);
  const heartbeat = useMutation(api.smoke.heartbeat);
  const [credential, setCredential] = useState<string | null>(null);
  const [missionId, setMissionId] = useState<Id<'missions'> | null>(null);
  const [invitation, setInvitation] = useState(() => window.sessionStorage.getItem(INVITE_KEY) ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const operatorId = useMemo(() => readOrCreate(OPERATOR_KEY), []);

  useEffect(() => {
    const stored = window.localStorage.getItem(CREDENTIAL_KEY) || undefined;
    ensureWorkspace({ credential: stored })
      .then((result) => {
        window.localStorage.setItem(CREDENTIAL_KEY, result.credential);
        setCredential(result.credential);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Workspace setup failed'));
  }, [ensureWorkspace]);

  const ready = useQuery(api.smoke.readiness, credential ? { credential } : 'skip');
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (ready?.latest) setMissionId(ready.latest);
  }, [ready?.latest]);
  const smoke = useQuery(
    api.smoke.getSmoke,
    credential && missionId ? { credential, missionId, operatorId } : 'skip',
  );

  useEffect(() => {
    if (!credential || !missionId || smoke?.status !== 'human_controlling') return;
    const timer = window.setInterval(() => {
      void heartbeat({ credential, missionId, operatorId });
    }, 15000);
    return () => window.clearInterval(timer);
  }, [credential, missionId, smoke?.status, heartbeat, operatorId]);

  async function onStart(event: FormEvent) {
    event.preventDefault();
    if (!credential || !ready?.ready || busy || !invitation.trim()) return;
    if (!window.confirm('Start one new paid Anchor browser session? This uses your credits.')) return;
    setBusy(true);
    setError(null);
    const actionId = window.sessionStorage.getItem(ACTION_KEY) || crypto.randomUUID();
    window.sessionStorage.setItem(ACTION_KEY, actionId);
    window.sessionStorage.setItem(INVITE_KEY, invitation.trim());
    try {
      const result = await startSmoke({
        credential,
        invitation: invitation.trim(),
        actionId,
        confirm: 'START_LIVE_TEST',
      });
      setMissionId(result.missionId);
      window.sessionStorage.removeItem(ACTION_KEY);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Start failed');
    } finally {
      setBusy(false);
    }
  }

  const viewerUrl = smoke?.controlUrl || smoke?.watchUrl || null;
  const paused = smoke?.status === 'waiting_for_operator';
  const controlling = smoke?.status === 'human_controlling' && !!smoke.controlUrl;
  const seconds = Math.max(0, Math.ceil(((smoke?.deadlineAt ?? now) - now) / 1000));
  const terminal = smoke && ['failed', 'interrupted', 'quote_verified', 'closed', 'declined'].includes(smoke.status);
  const active = !!smoke && !terminal;

  return (
    <div style={{ fontFamily: 'Instrument Sans, sans-serif', background: '#F5F5F0', minHeight: '100vh', color: '#141414' }}>
      <header style={{ padding: '16px 24px', borderBottom: '1px solid #DDDFD7', background: '#fff' }}>
        <strong>PitStop development handoff harness</strong>
        <div style={{ fontSize: 13, color: '#656760' }}>Development only. One explicit live start. No automatic paid rerun.</div>
      </header>
      <main style={{ padding: 24, display: 'grid', gap: 16 }}>
        <form onSubmit={onStart} style={{ display: 'grid', gap: 8, maxWidth: 520 }}>
          <label>
            Operator invitation
            <input
              type="password"
              value={invitation}
              onChange={(event) => setInvitation(event.target.value)}
              autoComplete="off"
              style={{ display: 'block', width: '100%', marginTop: 4, padding: 8 }}
            />
          </label>
          <p style={{ fontSize: 13, color: '#656760', margin: 0 }}>
            Read the invitation from the local ignored file on this machine. It is not bundled into the app.
          </p>
          <button type="submit" disabled={!credential || busy || !ready?.ready || !invitation.trim()} style={{ padding: '10px 16px' }}>
            {ready?.retry ? 'Retry live test' : 'Start live test'}
          </button>
        </form>
        {!ready?.ready && <p>Harness is not ready for a new paid start. Cleanup, configuration, or an invitation hash may still be missing.</p>}
        {error && <p style={{ color: '#FF4D24' }}>{error}</p>}
        {smoke && (
          <section style={{ background: '#fff', border: '1px solid #DDDFD7', padding: 16 }}>
            <p>Status: {smoke.displayState} ({smoke.status})</p>
            {active && (
              <strong role="timer" style={{ fontSize: 24, fontVariantNumeric: 'tabular-nums' }}>
                {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')} remaining
              </strong>
            )}
            {paused && (
              <h2 role="alert" style={{ background: '#a72d12', color: 'white', padding: 16 }}>
                Needs human · Take the wheel now
              </h2>
            )}
            {smoke.status === 'human_controlling' && !controlling && <p>Waiting for exclusive controlling access…</p>}
            {smoke.status === 'returning_control' && <p>Handing control back to the same agent…</p>}
            {smoke.status === 'verifying' && <p>Checking the fixture review independently…</p>}
            <p>Cart reference: {smoke.cartRef}</p>
            {active && smoke.interventionMessage && <p>Agent request: {smoke.interventionMessage}</p>}
            {paused && (
              <p>
                The agent is paused. Click Take the wheel, choose Express and any receiving desk in the live browser,
                then click Approve $118 & hand back.
              </p>
            )}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                disabled={!paused || !credential || !missionId || !invitation.trim()}
                onClick={() =>
                  credential &&
                  missionId &&
                  takeWheel({ credential, invitation: invitation.trim(), missionId, operatorId }).catch((err: unknown) =>
                    setError(err instanceof Error ? err.message : 'Takeover failed'),
                  )
                }
              >
                Take the wheel
              </button>
              <button
                type="button"
                disabled={!controlling || !credential || !missionId || !invitation.trim()}
                onClick={() =>
                  credential &&
                  missionId &&
                  handBack({
                    credential,
                    invitation: invitation.trim(),
                    missionId,
                    operatorId,
                    decision: 'approved',
                  }).catch((err: unknown) => setError(err instanceof Error ? err.message : 'Handback failed'))
                }
              >
                Approve $118 & hand back
              </button>
              <button
                type="button"
                disabled={!controlling || !credential || !missionId || !invitation.trim()}
                onClick={() =>
                  credential &&
                  missionId &&
                  handBack({
                    credential,
                    invitation: invitation.trim(),
                    missionId,
                    operatorId,
                    decision: 'rejected',
                  }).catch((err: unknown) => setError(err instanceof Error ? err.message : 'Reject failed'))
                }
              >
                Reject & stop
              </button>
            </div>
            {smoke.gate?.error && <p style={{ color: '#FF4D24' }}>{String(smoke.gate.error)}</p>}
          </section>
        )}
        {viewerUrl ? (
          <iframe
            key={`${smoke?.leaseGeneration ?? 0}-${controlling ? 'control' : 'watch'}`}
            title={controlling ? 'Interactive Paperline session' : 'Watch-only Paperline session'}
            src={viewerUrl}
            style={{ width: '100%', height: 720, border: '1px solid #111210', background: '#fff' }}
            allow="clipboard-read; clipboard-write"
          />
        ) : (
          <p>No live viewer is mounted.</p>
        )}
        {smoke?.review?.agentReport && (
          <pre style={{ whiteSpace: 'pre-wrap', background: '#fff', padding: 16 }}>{smoke.review.agentReport}</pre>
        )}
      </main>
    </div>
  );
}

export default function HandoffApp() {
  if (!convexUrl) {
    return (
      <div style={{ padding: 24, fontFamily: 'sans-serif' }}>
        Set VITE_CONVEX_URL to the PitStop development deployment before using this harness.
      </div>
    );
  }
  const client = new ConvexReactClient(convexUrl);
  return (
    <ConvexProvider client={client}>
      <Harness />
    </ConvexProvider>
  );
}
