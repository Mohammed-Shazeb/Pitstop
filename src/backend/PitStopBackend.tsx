import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { ConvexProvider, ConvexReactClient, useMutation, useQuery } from 'convex/react';
import { api } from '../../convex/_generated/api';
import type { Id } from '../../convex/_generated/dataModel';

export type BackendMode = 'convex' | 'fallback';

export type DashboardSnapshot = {
  missionId: string | null;
  status: string | null;
  decision: string | null;
  totalCents: number | null;
  savingsCents: number | null;
  agentCount: number;
  quoteCount: number;
  eventCount: number;
  interventionOpen: boolean;
};

export type PitStopBackend = {
  mode: BackendMode;
  modeLabel: string;
  secondaryLabel: string;
  credential: string | null;
  missionId: string | null;
  dashboard: DashboardSnapshot | null;
  inspector: unknown;
  startDemo: (input: { shippingLimit: number; deadline: string; scenario?: string }) => Promise<void>;
  decide: (decision: 'approved' | 'rejected' | 'human_takeover') => Promise<void>;
  takeWheel: () => Promise<string | null>;
  saveSettings: (input: { shippingLimit: number; deadline: string; workspaceName?: string }) => Promise<void>;
};

const CREDENTIAL_KEY = 'pitstop_workspace_credential';
const OPERATOR_KEY = 'pitstop_operator_id';

const fallbackBackend: PitStopBackend = {
  mode: 'fallback',
  modeLabel: 'LOCAL FALLBACK',
  secondaryLabel: 'INTERACTIVE SIMULATION',
  credential: null,
  missionId: null,
  dashboard: null,
  inspector: null,
  startDemo: async () => undefined,
  decide: async () => undefined,
  takeWheel: async () => null,
  saveSettings: async () => undefined,
};

const BackendContext = createContext<PitStopBackend>(fallbackBackend);

export function usePitStopBackend() {
  return useContext(BackendContext);
}

function readOrCreate(key: string, storage: Storage): string {
  const existing = storage.getItem(key);
  if (existing) return existing;
  const created = crypto.randomUUID();
  storage.setItem(key, created);
  return created;
}

function ConnectedBackend({ children }: { children: ReactNode }) {
  const ensureWorkspace = useMutation(api.demo.ensureWorkspace);
  const startDemoMission = useMutation(api.demo.startDemoMission);
  const decideDemo = useMutation(api.demo.decideDemo);
  const takeWheelDemo = useMutation(api.demo.takeWheelDemo);
  const heartbeatDemo = useMutation(api.demo.heartbeatDemo);
  const saveSettingsMutation = useMutation(api.demo.saveSettings);
  const [credential, setCredential] = useState<string | null>(null);
  const [missionId, setMissionId] = useState<Id<'missions'> | null>(null);
  const [connectError, setConnectError] = useState(false);
  const operatorId = useMemo(() => readOrCreate(OPERATOR_KEY, window.sessionStorage), []);

  useEffect(() => {
    const stored = window.localStorage.getItem(CREDENTIAL_KEY) || undefined;
    ensureWorkspace({ credential: stored })
      .then((result) => {
        window.localStorage.setItem(CREDENTIAL_KEY, result.credential);
        setCredential(result.credential);
      })
      .catch(() => setConnectError(true));
  }, [ensureWorkspace]);

  const health = useQuery(api.demo.health, credential ? {} : 'skip');
  const remote = useQuery(
    api.demo.getDashboard,
    credential ? { credential, missionId: missionId ?? undefined } : 'skip',
  );
  const inspector = useQuery(
    api.demo.getInspector,
    credential ? { credential, missionId: missionId ?? undefined } : 'skip',
  );

  useEffect(() => {
    if (health === undefined) return;
    if (!health?.ok) setConnectError(true);
  }, [health]);

  useEffect(() => {
    if (remote?.mission?._id) setMissionId(remote.mission._id);
  }, [remote?.mission?._id]);

  useEffect(() => {
    if (!credential || !missionId || remote?.mission?.status !== 'human_controlling') return;
    const timer = window.setInterval(() => {
      void heartbeatDemo({ credential, missionId, operatorId });
    }, 15000);
    return () => window.clearInterval(timer);
  }, [credential, missionId, remote?.mission?.status, heartbeatDemo, operatorId]);

  const startDemo = useCallback(
    async (input: { shippingLimit: number; deadline: string; scenario?: string }) => {
      if (!credential) return;
      try {
        const result = await startDemoMission({
          credential,
          shippingLimitCents: Math.round(input.shippingLimit * 100),
          deadline: input.deadline,
          scenario: input.scenario,
        });
        setMissionId(result.missionId);
      } catch {
        setConnectError(true);
      }
    },
    [credential, startDemoMission],
  );

  const decide = useCallback(
    async (decision: 'approved' | 'rejected' | 'human_takeover') => {
      if (!credential || !missionId) return;
      try {
        await decideDemo({ credential, missionId, decision });
      } catch {
        setConnectError(true);
      }
    },
    [credential, missionId, decideDemo],
  );

  const takeWheel = useCallback(async () => {
    if (!credential || !missionId) return null;
    try {
      await takeWheelDemo({ credential, missionId, operatorId });
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : 'Takeover failed.';
    }
  }, [credential, missionId, operatorId, takeWheelDemo]);

  const saveSettings = useCallback(
    async (input: { shippingLimit: number; deadline: string; workspaceName?: string }) => {
      if (!credential) return;
      await saveSettingsMutation({
        credential,
        shippingLimitCents: Math.round(input.shippingLimit * 100),
        deadline: input.deadline,
        workspaceName: input.workspaceName,
      });
    },
    [credential, saveSettingsMutation],
  );

  const value = useMemo<PitStopBackend>(() => {
    if (connectError || !health?.ok) return fallbackBackend;
    const plan = remote?.mission?.result?.plan;
    return {
      mode: 'convex',
      modeLabel: 'CONVEX REALTIME',
      secondaryLabel: 'SIMULATED · PERSISTED IN CONVEX',
      credential,
      missionId,
      dashboard: remote
        ? {
            missionId: remote.mission?._id ?? null,
            status: remote.mission?.status ?? null,
            decision: remote.mission?.decision ?? null,
            totalCents: plan?.totalCents ?? remote.mission?.result?.totalCents ?? null,
            savingsCents: plan?.potentialSavingsCents ?? remote.mission?.result?.savingsCents ?? null,
            agentCount: remote.agents.length,
            quoteCount: remote.quotes.length,
            eventCount: remote.events.length,
            interventionOpen: remote.mission?.status === 'waiting_for_operator',
          }
        : null,
      inspector: inspector ?? null,
      startDemo,
      decide,
      takeWheel,
      saveSettings,
    };
  }, [connectError, credential, missionId, remote, inspector, startDemo, decide, takeWheel, saveSettings]);

  return <BackendContext.Provider value={value}>{children}</BackendContext.Provider>;
}

export function PitStopBackendProvider({ children }: { children: ReactNode }) {
  const url = import.meta.env.VITE_CONVEX_URL as string | undefined;
  const client = useMemo(() => (url ? new ConvexReactClient(url) : null), [url]);
  if (!client) {
    return <BackendContext.Provider value={fallbackBackend}>{children}</BackendContext.Provider>;
  }
  return (
    <ConvexProvider client={client}>
      <ConnectedBackend>{children}</ConnectedBackend>
    </ConvexProvider>
  );
}
