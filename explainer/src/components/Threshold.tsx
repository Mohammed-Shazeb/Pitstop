import { interpolate } from 'remotion';
import { COLORS, COPY } from '../timing';

export function Threshold({ frame }: { frame: number }) {
  const over = interpolate(frame, [48, 64], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div style={{ fontFamily: 'Instrument Serif', fontSize: 48, marginBottom: 36, textAlign: 'center', width: 1400 }}>
        {COPY.question}
      </div>
      <div style={{ display: 'flex', gap: 28 }}>
        <div style={{ width: 560, background: COLORS.card, border: `1px solid ${COLORS.line}`, padding: '32px 34px' }}>
          <div style={{ fontSize: 26, color: COLORS.muted }}>Shipping rule</div>
          <div style={{ fontFamily: 'IBM Plex Mono', fontSize: 44, marginTop: 10, whiteSpace: 'nowrap' }}>{COPY.limit}</div>
        </div>
        <div style={{ width: 560, background: COLORS.card, border: `1px solid ${COLORS.vermilion}`, padding: '32px 34px' }}>
          <div style={{ fontSize: 26, color: COLORS.vermilion }}>Paperline Thursday</div>
          <div style={{ fontFamily: 'IBM Plex Mono', fontSize: 44, marginTop: 10, color: COLORS.vermilion, whiteSpace: 'nowrap' }}>
            {COPY.fee}
          </div>
        </div>
      </div>
      <div style={{ marginTop: 28, opacity: over, fontFamily: 'IBM Plex Mono', fontSize: 42, color: COLORS.vermilion }}>{COPY.over}</div>
    </div>
  );
}
