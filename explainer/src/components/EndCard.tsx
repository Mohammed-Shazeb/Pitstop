import { interpolate } from 'remotion';
import { COLORS, COPY } from '../timing';

export function EndCard({ frame }: { frame: number }) {
  const show = (start: number) =>
    interpolate(frame, [start, start + 8], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        background: COLORS.canvas,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
      }}
    >
      <div>
        <div style={{ fontFamily: 'IBM Plex Mono', fontSize: 28, letterSpacing: '0.18em', opacity: show(0) }}>{COPY.endMark}</div>
        <div style={{ fontFamily: 'Instrument Serif', fontSize: 108, marginTop: 8, opacity: show(4) }}>PitStop</div>
        <div style={{ fontSize: 36, marginTop: 16, opacity: show(10) }}>{COPY.endLine}</div>
        <div style={{ fontSize: 32, marginTop: 22, color: COLORS.cobalt, opacity: show(16) }}>{COPY.endCta}</div>
        <div style={{ fontSize: 28, marginTop: 16, color: COLORS.muted, opacity: show(22) }}>{COPY.endBuilt}</div>
      </div>
    </div>
  );
}
