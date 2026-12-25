import { COLORS, COPY } from '../timing';

export function DecisionCompare() {
  return (
    <div style={{ display: 'flex', gap: 28 }}>
      <div style={{ width: 700, background: COLORS.card, border: `1px solid ${COLORS.line}`, padding: '40px 42px' }}>
        <div style={{ fontSize: 28, color: COLORS.muted }}>Approve express</div>
        <div style={{ fontFamily: 'IBM Plex Mono', fontSize: 52, marginTop: 12 }}>{COPY.approveCol}</div>
        <div style={{ fontSize: 30, marginTop: 16, color: COLORS.green }}>100 units · Thursday</div>
      </div>
      <div style={{ width: 700, background: COLORS.card, border: `1px solid ${COLORS.line}`, padding: '40px 42px' }}>
        <div style={{ fontSize: 28, color: COLORS.muted }}>Reject express</div>
        <div style={{ fontFamily: 'IBM Plex Mono', fontSize: 52, marginTop: 12 }}>{COPY.rejectCol}</div>
        <div style={{ fontSize: 30, marginTop: 16, color: COLORS.green }}>100 units · Thursday</div>
      </div>
    </div>
  );
}
