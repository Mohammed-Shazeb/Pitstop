import { interpolate } from 'remotion';
import { COLORS, COPY } from '../timing';

export function OrderCard({
  frame,
  compact = false,
}: {
  frame: number;
  compact?: boolean;
}) {
  const dueIn = interpolate(frame, [8, 22], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const usualIn = interpolate(frame, [70, 84], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const flip = interpolate(frame, [96, 112], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <div
      style={{
        width: compact ? 420 : 860,
        background: COLORS.card,
        border: `1px solid ${COLORS.line}`,
        padding: compact ? '22px 26px' : '48px 56px',
      }}
    >
      <div style={{ fontFamily: 'IBM Plex Mono', fontSize: compact ? 16 : 22, letterSpacing: '0.14em', color: COLORS.muted }}>
        ORDER
      </div>
      <div style={{ fontFamily: 'Instrument Serif', fontSize: compact ? 48 : 108, lineHeight: 0.92, marginTop: 8 }}>
        {COPY.units}
      </div>
      <div
        style={{
          fontFamily: 'Instrument Serif',
          fontSize: compact ? 36 : 72,
          color: COLORS.cobalt,
          opacity: compact ? 1 : dueIn,
          marginTop: 6,
        }}
      >
        {COPY.due}
      </div>
      {!compact && (
        <div style={{ marginTop: 36, opacity: usualIn }}>
          <div style={{ fontSize: 28, color: COLORS.muted }}>{COPY.usual}</div>
          <div style={{ position: 'relative', height: 52, marginTop: 6 }}>
            <div style={{ position: 'absolute', opacity: 1 - flip, fontSize: 36 }}>In stock</div>
            <div
              style={{
                position: 'absolute',
                opacity: flip,
                transform: `translateY(${(1 - flip) * 10}px)`,
                fontFamily: 'IBM Plex Mono',
                fontSize: 36,
                color: COLORS.vermilion,
              }}
            >
              {COPY.out}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
