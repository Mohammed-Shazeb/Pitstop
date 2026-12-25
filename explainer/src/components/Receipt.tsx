import { interpolate } from 'remotion';
import { COLORS, COPY } from '../timing';

export function Receipt({ frame }: { frame: number }) {
  const paper = interpolate(frame, [18, 32], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const stock = interpolate(frame, [48, 62], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const total = interpolate(frame, [90, 106], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const compare = interpolate(frame, [150, 166], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <div style={{ width: 980, background: COLORS.card, border: `1px solid ${COLORS.line}`, padding: '36px 42px' }}>
      <div style={{ fontFamily: 'Instrument Serif', fontSize: 52 }}>Recommended split</div>
      <div style={{ opacity: paper, marginTop: 28, fontSize: 30, display: 'flex', justifyContent: 'space-between' }}>
        <span>Paperline · {COPY.paperlineReceipt.qty}</span>
        <span style={{ fontFamily: 'IBM Plex Mono' }}>
          {COPY.paperlineReceipt.merch} + {COPY.paperlineReceipt.ship} = {COPY.paperlineReceipt.total}
        </span>
      </div>
      <div style={{ opacity: stock, marginTop: 18, fontSize: 30, display: 'flex', justifyContent: 'space-between' }}>
        <span>Stockroom · {COPY.stockroomReceipt.qty} · Thursday</span>
        <span style={{ fontFamily: 'IBM Plex Mono' }}>{COPY.stockroomReceipt.total}</span>
      </div>
      <div
        style={{
          opacity: total,
          marginTop: 28,
          paddingTop: 22,
          borderTop: `1px solid ${COLORS.line}`,
          fontFamily: 'IBM Plex Mono',
          fontSize: 36,
        }}
      >
        {COPY.split}
      </div>
      <div style={{ opacity: compare, marginTop: 18, fontSize: 28, color: COLORS.muted }}>{COPY.single}</div>
      <div style={{ opacity: compare, marginTop: 8, fontFamily: 'IBM Plex Mono', fontSize: 34, color: COLORS.green }}>
        {COPY.savings}
      </div>
    </div>
  );
}
