import { useMemo, useState } from 'react';
import { usePitStopBackend } from './PitStopBackend';

export function ModePills() {
  const backend = usePitStopBackend();
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="rounded bg-[#ECEDE7] border border-[#DDDFD7] px-1.5 py-0.5 font-mono-tech text-[9px] uppercase tracking-wider text-[#656760]">
        {backend.secondaryLabel}
      </span>
      <span
        className={`rounded px-1.5 py-0.5 font-mono-tech text-[9px] uppercase tracking-wider ${
          backend.mode === 'convex'
            ? 'bg-[#E9EEFF] border border-[#244BFF]/30 text-[#244BFF]'
            : 'bg-[#FFF0EA] border border-[#FF4D24]/30 text-[#FF4D24]'
        }`}
      >
        {backend.modeLabel}
      </span>
    </div>
  );
}

export function JudgeScenarios({
  onPick,
}: {
  onPick: (scenario: { id: string; shippingLimit: number; deadline: string }) => void;
}) {
  const scenarios = [
    { id: 'thursday', label: 'Thursday Rescue', detail: '$100 limit', shippingLimit: 100, deadline: 'Thursday' },
    { id: 'cfo', label: 'Strict CFO', detail: '$50 limit', shippingLimit: 50, deadline: 'Thursday' },
    { id: 'friday', label: 'Friday Flexible', detail: 'Northstar $142', shippingLimit: 100, deadline: 'Friday' },
    { id: 'autopass', label: 'Auto-Pass', detail: '$150 limit', shippingLimit: 150, deadline: 'Thursday' },
  ];
  return (
    <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {scenarios.map((scenario) => (
        <button
          key={scenario.id}
          type="button"
          onClick={() => onPick(scenario)}
          className="rounded-[8px] border border-[#DDDFD7] bg-white px-3 py-2 text-left hover:border-[#244BFF] cursor-pointer"
        >
          <div className="text-[12px] font-semibold text-[#141414]">{scenario.label}</div>
          <div className="font-mono-tech text-[10px] text-[#656760]">{scenario.detail}</div>
        </button>
      ))}
    </div>
  );
}

export function LiveReceiptBanner() {
  const backend = usePitStopBackend();
  const total = backend.dashboard?.totalCents;
  if (backend.mode !== 'convex' || total == null) return null;
  return (
    <div className="mb-4 rounded-[10px] border border-[#14804A]/30 bg-[#EAF6EF] px-4 py-3 text-[13px] text-[#145C38]">
      Convex receipt synced · mission {backend.dashboard?.missionId} · ${(total / 100).toFixed(0)}
      {backend.dashboard?.decision ? ` · ${backend.dashboard.decision}` : ''}
    </div>
  );
}

export function InspectorDrawer() {
  const backend = usePitStopBackend();
  const [open, setOpen] = useState(false);
  const inspector = backend.inspector as
    | {
        missionId?: string | null;
        status?: string | null;
        counts?: Record<string, number>;
        solver?: { integerCents?: boolean; rejectedLate?: string[]; plan?: { totalCents?: number | null } };
      }
    | null;
  return (
    <div className="no-print">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="fixed bottom-4 right-4 z-50 rounded-full border border-[#DDDFD7] bg-white px-3 py-2 font-mono-tech text-[11px] shadow-sm cursor-pointer"
      >
        {open ? 'Hide inspector' : 'Judge inspector'}
      </button>
      {open && (
        <aside className="fixed bottom-16 right-4 z-50 w-[min(92vw,360px)] rounded-[12px] border border-[#DDDFD7] bg-white p-4 shadow-lg">
          <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[#656760]">
            {backend.mode === 'convex' ? 'Convex inspector' : 'Local fallback inspector'}
          </div>
          <dl className="mt-3 space-y-1.5 text-[12px]">
            <div className="flex justify-between gap-3">
              <dt className="text-[#656760]">Mode</dt>
              <dd className="font-mono-tech">{backend.modeLabel}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[#656760]">Mission</dt>
              <dd className="font-mono-tech">{inspector?.missionId ?? backend.missionId ?? 'local'}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[#656760]">Status</dt>
              <dd className="font-mono-tech">{inspector?.status ?? 'idle'}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[#656760]">Quotes</dt>
              <dd className="font-mono-tech">{inspector?.counts?.quotes ?? 0}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[#656760]">Integer cents</dt>
              <dd className="font-mono-tech">{inspector?.solver?.integerCents === false ? 'no' : 'yes'}</dd>
            </div>
          </dl>
          <p className="mt-3 text-[11px] leading-relaxed text-[#656760]">
            Paperline can pause while Northstar and Stockroom keep their quotes. Live Anchor stays locked until the
            operator gate passes.
          </p>
        </aside>
      )}
    </div>
  );
}

export function DecisionExport({
  missionId,
  total,
  savings,
  decision,
}: {
  missionId: string | null;
  total: number;
  savings: number;
  decision: string;
}) {
  const summary = useMemo(
    () =>
      JSON.stringify(
        {
          missionId,
          total,
          savings,
          decision,
          provenance: 'PitStop integer-cent solver',
        },
        null,
        2,
      ),
    [missionId, total, savings, decision],
  );
  const markdown = useMemo(
    () =>
      [
        '# PitStop decision summary',
        '',
        `- Mission: ${missionId ?? 'local'}`,
        `- Decision: ${decision}`,
        `- Total: $${total.toFixed(2)}`,
        `- Potential savings: $${savings.toFixed(2)}`,
        '- Provenance: integer-cent solver',
      ].join('\n'),
    [missionId, total, savings, decision],
  );

  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <button
        type="button"
        className="rounded-[8px] border border-[#DDDFD7] bg-white px-3 py-1.5 text-[12px] cursor-pointer"
        onClick={() => void navigator.clipboard.writeText(summary)}
      >
        Copy decision JSON
      </button>
      <button
        type="button"
        className="rounded-[8px] border border-[#DDDFD7] bg-white px-3 py-1.5 text-[12px] cursor-pointer"
        onClick={() => void navigator.clipboard.writeText(markdown)}
      >
        Copy decision Markdown
      </button>
      <button
        type="button"
        className="rounded-[8px] border border-[#DDDFD7] bg-white px-3 py-1.5 text-[12px] cursor-pointer"
        onClick={() => window.print()}
      >
        Print PO review
      </button>
    </div>
  );
}
