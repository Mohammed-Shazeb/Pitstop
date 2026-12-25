import { interpolate, useCurrentFrame } from 'remotion';
import { CAPTIONS, COLORS } from '../timing';

export function Captions() {
  const frame = useCurrentFrame();
  const active = CAPTIONS.find((caption) => frame >= caption.from && frame < caption.from + caption.duration);
  if (!active) return null;
  const local = frame - active.from;
  const opacity = interpolate(local, [0, 4, active.duration - 4, active.duration], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      style={{
        position: 'absolute',
        left: 220,
        right: 220,
        bottom: 36,
        textAlign: 'center',
        opacity,
        fontFamily: 'Instrument Sans',
        fontSize: 32,
        lineHeight: 1.25,
        color: COLORS.ink,
        background: 'rgba(245,245,240,0.94)',
        padding: '10px 16px',
      }}
    >
      {active.text}
    </div>
  );
}
