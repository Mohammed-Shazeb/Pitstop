import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion';
import { C, CaptionCue, FONT } from './theme';

export const easeOut = (f: number, a: number, b: number, from = 0, to = 1) =>
  interpolate(f, [a, b], [from, to], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });

export const easeInOut = (f: number, a: number, b: number, from = 0, to = 1) =>
  interpolate(f, [a, b], [from, to], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });

export const IvoryGround: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: C.ivory }} />
);

export const PitStopMark: React.FC<{ size?: number }> = ({ size = 64 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
    <path d="M6.5 25.5L13 6.5" stroke={C.dark} strokeWidth="3.1" strokeLinecap="round" />
    <path
      d="M12.5 25.5L17.5 6.5H23.5C26.2 6.5 27.6 8.3 26.8 11.2C26.1 14 23.8 16 20.8 16H15"
      stroke={C.dark}
      strokeWidth="3.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <rect x="21.5" y="19.5" width="2.9" height="6.4" rx="0.9" fill={C.cobalt} />
    <rect x="26.2" y="19.5" width="2.9" height="6.4" rx="0.9" fill={C.cobalt} />
  </svg>
);

export const SoftFade: React.FC<{ dur: number; inFrames?: number; outFrames?: number; children: React.ReactNode }> = ({
  dur,
  inFrames = 8,
  outFrames = 8,
  children,
}) => {
  const f = useCurrentFrame();
  const a = inFrames > 0 ? easeOut(f, 0, inFrames, 0, 1) : 1;
  const b = outFrames > 0 ? interpolate(f, [dur - outFrames, dur], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) : 1;
  return <AbsoluteFill style={{ opacity: Math.min(a, b) }}>{children}</AbsoluteFill>;
};

export const EditorialCursor: React.FC<{
  x: number;
  y: number;
  clicking?: boolean;
  label?: string;
  accent?: string;
}> = ({ x, y, clicking = false, label, accent = C.cobalt }) => (
  <div
    style={{
      position: 'absolute',
      left: x,
      top: y,
      zIndex: 80,
      pointerEvents: 'none',
    }}
  >
    {/* Click ripple ring */}
    {clicking && (
      <div
        style={{
          position: 'absolute',
          left: -26,
          top: -26,
          width: 52,
          height: 52,
          borderRadius: '50%',
          border: `3px solid ${accent}`,
          background: `${accent}22`,
        }}
      />
    )}
    <svg
      width="42"
      height="46"
      viewBox="0 0 24 28"
      fill="none"
      style={{
        transform: `scale(${clicking ? 0.88 : 1})`,
        transformOrigin: '3px 2px',
        filter: 'drop-shadow(0 6px 12px rgba(20,20,20,0.28))',
      }}
    >
      <path
        d="M3 2L20 14L12.2 15.6L9.4 23L3 2Z"
        fill={C.dark}
        stroke="#FFFFFF"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
    </svg>
    {label && (
      <div
        style={{
          position: 'absolute',
          left: 26,
          top: 26,
          padding: '5px 11px',
          borderRadius: 6,
          background: C.dark,
          color: '#FFFFFF',
          fontFamily: FONT.sans,
          fontSize: 15,
          fontWeight: 600,
          whiteSpace: 'nowrap',
          boxShadow: '0 8px 20px rgba(0,0,0,0.22)',
        }}
      >
        {label}
      </div>
    )}
  </div>
);

export const EditorialCaption: React.FC<{ captions: CaptionCue[]; currentSec: number }> = ({
  captions,
  currentSec,
}) => {
  const active = captions.find((c) => currentSec >= c.start && currentSec <= c.end);
  if (!active) return null;
  const age = currentSec - active.start;
  const rem = active.end - currentSec;
  const op = Math.min(1, age / 0.14, rem / 0.14);

  return (
    <div
      style={{
        position: 'absolute',
        bottom: 34,
        left: 0,
        right: 0,
        display: 'flex',
        justifyContent: 'center',
        zIndex: 120,
        pointerEvents: 'none',
        opacity: Math.max(0, op),
      }}
    >
      <div
        style={{
          padding: '12px 26px',
          borderRadius: 10,
          background: 'rgba(20,20,20,0.90)',
          color: '#FFFFFF',
          fontFamily: FONT.sans,
          fontSize: 28,
          fontWeight: 500,
          letterSpacing: '-0.01em',
          boxShadow: '0 14px 32px rgba(20,20,20,0.22)',
          maxWidth: 1480,
          textAlign: 'center',
          lineHeight: 1.25,
        }}
      >
        {active.text}
      </div>
    </div>
  );
};

export const TopAnchorBadge: React.FC<{ text: string; accent?: string }> = ({ text, accent = C.green }) => (
  <div
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 9,
      padding: '8px 16px',
      borderRadius: 8,
      background: '#FFFFFF',
      border: `1.5px solid ${C.borderStrong}`,
      boxShadow: '0 10px 24px rgba(20,20,20,0.06)',
      fontFamily: FONT.mono,
      fontSize: 15,
      fontWeight: 600,
      color: C.ink,
      letterSpacing: '0.04em',
    }}
  >
    <span style={{ width: 9, height: 9, borderRadius: '50%', background: accent }} />
    {text}
  </div>
);
