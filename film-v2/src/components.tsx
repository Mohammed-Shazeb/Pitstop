import React from 'react';
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
  Easing,
} from 'remotion';
import { C, FONT, WordTiming } from './theme';

export const useSpringIn = (delay = 0, damping = 16, stiffness = 170) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: { damping, stiffness, mass: 0.75 },
  });
};

export const easeOut = (frame: number, a: number, b: number, from = 0, to = 1) =>
  interpolate(frame, [a, b], [from, to], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });

export const easeInOut = (frame: number, a: number, b: number, from = 0, to = 1) =>
  interpolate(frame, [a, b], [from, to], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });

export const PitStopMark: React.FC<{
  size?: number;
  variant?: 'dark' | 'light';
  progress?: number;
}> = ({ size = 96, variant = 'dark', progress = 1 }) => {
  const main = variant === 'dark' ? C.dark : '#FFFFFF';
  const pause = variant === 'dark' ? C.cobalt : '#4B70FF';
  const pScale = Math.min(1, Math.max(0, progress));
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      {/* Diagonal racing stripe */}
      <path
        d="M6.5 25.5L13 6.5"
        stroke={main}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeDasharray="24"
        strokeDashoffset={24 * (1 - pScale)}
      />
      {/* Slanted geometric P */}
      <path
        d="M12.5 25.5L17.5 6.5H23.5C26.2 6.5 27.6 8.3 26.8 11.2C26.1 14 23.8 16 20.8 16H15"
        stroke={main}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="44"
        strokeDashoffset={44 * (1 - Math.max(0, (pScale - 0.15) / 0.85))}
      />
      {/* Twin cobalt pause bars */}
      <rect
        x="21.5"
        y="19.5"
        width="2.9"
        height="6.4"
        rx="0.9"
        fill={pause}
        opacity={Math.max(0, (pScale - 0.45) / 0.55)}
        transform={`translate(0 ${(1 - Math.max(0, (pScale - 0.45) / 0.55)) * 4})`}
      />
      <rect
        x="26.2"
        y="19.5"
        width="2.9"
        height="6.4"
        rx="0.9"
        fill={pause}
        opacity={Math.max(0, (pScale - 0.58) / 0.42)}
        transform={`translate(0 ${(1 - Math.max(0, (pScale - 0.58) / 0.42)) * 4})`}
      />
    </svg>
  );
};

export const CheckeredStrip: React.FC<{
  height?: number;
  offsetX?: number;
  opacity?: number;
}> = ({ height = 16, offsetX = 0, opacity = 1 }) => {
  const cell = height / 2;
  return (
    <div
      style={{
        width: '100%',
        height,
        opacity,
        backgroundImage: `
          linear-gradient(45deg, ${C.dark} 25%, transparent 25%),
          linear-gradient(-45deg, ${C.dark} 25%, transparent 25%),
          linear-gradient(45deg, transparent 75%, ${C.dark} 75%),
          linear-gradient(-45deg, transparent 75%, ${C.dark} 75%)
        `,
        backgroundSize: `${height}px ${height}px`,
        backgroundPosition: `${offsetX}px 0, ${offsetX}px ${cell}px, ${offsetX + cell}px -${cell}px, ${offsetX - cell}px 0px`,
        backgroundColor: 'transparent',
      }}
    />
  );
};

export const RegistrationBg: React.FC<{
  dark?: boolean;
  label?: string;
  accent?: string;
}> = ({ dark = false, label = 'JOB 0042 · AMERICA/CHICAGO', accent }) => {
  const frame = useCurrentFrame();
  const lineColor = dark ? 'rgba(255,255,255,0.06)' : 'rgba(20,20,20,0.055)';
  const textColor = dark ? 'rgba(255,255,255,0.34)' : 'rgba(20,20,20,0.36)';
  return (
    <AbsoluteFill
      style={{
        backgroundColor: dark ? C.dark : C.ivory,
        overflow: 'hidden',
      }}
    >
      {/* Subtle architectural grid */}
      <div
        style={{
          position: 'absolute',
          inset: -60,
          backgroundImage: `linear-gradient(to right, ${lineColor} 1px, transparent 1px), linear-gradient(to bottom, ${lineColor} 1px, transparent 1px)`,
          backgroundSize: '80px 80px',
          transform: `translate(${-(frame * 0.25) % 80}px, ${-(frame * 0.12) % 80}px)`,
        }}
      />
      {/* Ambient radial corner glow (very subtle Swiss lighting) */}
      {accent && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: `radial-gradient(ellipse 60% 50% at 78% 24%, ${accent}22, transparent 70%)`,
          }}
        />
      )}
      {/* Registration crosshairs */}
      {[
        [44, 44],
        [1876, 44],
        [44, 1036],
        [1876, 1036],
      ].map(([x, y], i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: x - 10,
            top: y - 10,
            width: 20,
            height: 20,
            opacity: 0.45,
          }}
        >
          <div style={{ position: 'absolute', left: 9, top: 0, width: 2, height: 20, background: dark ? '#fff' : C.dark }} />
          <div style={{ position: 'absolute', left: 0, top: 9, width: 20, height: 2, background: dark ? '#fff' : C.dark }} />
        </div>
      ))}
      {/* Micro telemetry rail */}
      <div
        style={{
          position: 'absolute',
          top: 34,
          left: 80,
          right: 80,
          display: 'flex',
          justifyContent: 'space-between',
          fontFamily: FONT.mono,
          fontSize: 13,
          letterSpacing: '0.16em',
          color: textColor,
          textTransform: 'uppercase',
        }}
      >
        <span>PITSTOP // {label}</span>
        <span>BUILDBREAK · CONVEX + ANCHOR BROWSER</span>
      </div>
    </AbsoluteFill>
  );
};

export const BrowserWindow3D: React.FC<{
  src: string;
  width: number;
  height?: number;
  rotateX?: number;
  rotateY?: number;
  rotateZ?: number;
  scale?: number;
  x?: number;
  y?: number;
  opacity?: number;
  borderColor?: string;
  shadowColor?: string;
  children?: React.ReactNode;
  imgStyle?: React.CSSProperties;
}> = ({
  src,
  width,
  height,
  rotateX = 0,
  rotateY = 0,
  rotateZ = 0,
  scale = 1,
  x = 0,
  y = 0,
  opacity = 1,
  borderColor = 'rgba(20,20,20,0.12)',
  shadowColor = 'rgba(17,18,16,0.28)',
  children,
  imgStyle,
}) => (
  <div
    style={{
      position: 'relative',
      width,
      height,
      opacity,
      transform: `perspective(1600px) translate3d(${x}px, ${y}px, 0) rotateX(${rotateX}deg) rotateY(${rotateY}deg) rotateZ(${rotateZ}deg) scale(${scale})`,
      borderRadius: 18,
      overflow: 'hidden',
      border: `1.5px solid ${borderColor}`,
      boxShadow: `0 42px 95px -18px ${shadowColor}, 0 14px 30px -10px rgba(0,0,0,0.18)`,
      background: '#FFFFFF',
    }}
  >
    <Img
      src={src}
      style={{
        width: '100%',
        height: '100%',
        objectFit: 'cover',
        objectPosition: 'top center',
        display: 'block',
        ...imgStyle,
      }}
    />
    {children}
  </div>
);

export const CursorArrow: React.FC<{
  x: number;
  y: number;
  tag?: string;
  color?: string;
  clicking?: boolean;
}> = ({ x, y, tag = 'YOU', color = C.cobalt, clicking = false }) => (
  <div
    style={{
      position: 'absolute',
      left: x,
      top: y,
      zIndex: 80,
      pointerEvents: 'none',
      transform: `scale(${clicking ? 0.88 : 1})`,
    }}
  >
    {clicking && (
      <div
        style={{
          position: 'absolute',
          left: -24,
          top: -24,
          width: 48,
          height: 48,
          borderRadius: '50%',
          border: `3px solid ${color}`,
          opacity: 0.75,
        }}
      />
    )}
    <svg width="34" height="38" viewBox="0 0 24 28" fill="none">
      <path
        d="M3 2L20 14L12.2 15.6L9.4 23L3 2Z"
        fill={C.dark}
        stroke="#FFFFFF"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
    {tag && (
      <div
        style={{
          position: 'absolute',
          left: 20,
          top: 22,
          padding: '4px 9px',
          borderRadius: 6,
          background: color,
          color: '#FFFFFF',
          fontFamily: FONT.mono,
          fontSize: 12,
          fontWeight: 600,
          letterSpacing: '0.08em',
          boxShadow: '0 6px 14px rgba(0,0,0,0.22)',
          whiteSpace: 'nowrap',
        }}
      >
        {tag}
      </div>
    )}
  </div>
);

export const Badge: React.FC<{
  label: string;
  bg?: string;
  color?: string;
  border?: string;
  dot?: string;
  size?: number;
}> = ({ label, bg = C.subtle, color = C.ink, border, dot, size = 14 }) => (
  <div
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 8,
      padding: `${Math.round(size * 0.45)}px ${Math.round(size * 0.9)}px`,
      borderRadius: 999,
      background: bg,
      color,
      border: border ? `1.5px solid ${border}` : '1px solid transparent',
      fontFamily: FONT.mono,
      fontSize: size,
      fontWeight: 600,
      letterSpacing: '0.1em',
      textTransform: 'uppercase',
      whiteSpace: 'nowrap',
    }}
  >
    {dot && <span style={{ width: 8, height: 8, borderRadius: '50%', background: dot }} />}
    {label}
  </div>
);

export const KineticCaptions: React.FC<{
  words: WordTiming[];
  currentTimeSec: number;
  dark?: boolean;
}> = ({ words, currentTimeSec, dark = false }) => {
  if (!words.length) return null;
  // Find active word index
  let activeIdx = -1;
  for (let i = 0; i < words.length; i++) {
    if (currentTimeSec >= words[i].start - 0.06) activeIdx = i;
  }
  if (activeIdx === -1) return null;
  const lastEnd = words[words.length - 1].end;
  if (currentTimeSec > lastEnd + 0.55) return null;

  // Group into clean 6-word pages
  const pageSize = 6;
  const pageIdx = Math.floor(activeIdx / pageSize);
  const pageWords = words.slice(pageIdx * pageSize, (pageIdx + 1) * pageSize);

  return (
    <div
      style={{
        position: 'absolute',
        bottom: 42,
        left: 0,
        right: 0,
        display: 'flex',
        justifyContent: 'center',
        zIndex: 100,
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 12,
          padding: '13px 28px',
          borderRadius: 16,
          background: dark ? 'rgba(17,18,16,0.88)' : 'rgba(20,20,20,0.90)',
          border: '1px solid rgba(255,255,255,0.14)',
          boxShadow: '0 18px 40px rgba(0,0,0,0.28)',
          backdropFilter: 'blur(12px)',
          maxWidth: 1460,
        }}
      >
        {pageWords.map((w, j) => {
          const gi = pageIdx * pageSize + j;
          const isActive = gi === activeIdx;
          const isPast = gi < activeIdx;
          return (
            <span
              key={gi}
              style={{
                fontFamily: FONT.sans,
                fontSize: 30,
                fontWeight: isActive ? 700 : 500,
                color: isActive ? '#FFFFFF' : isPast ? 'rgba(255,255,255,0.78)' : 'rgba(255,255,255,0.42)',
                position: 'relative',
                paddingBottom: 3,
                borderBottom: isActive ? `3px solid ${C.cobalt}` : '3px solid transparent',
                transform: isActive ? 'translateY(-1px)' : 'none',
              }}
            >
              {w.text}
            </span>
          );
        })}
      </div>
    </div>
  );
};

export const SceneFade: React.FC<{
  durationInFrames: number;
  children: React.ReactNode;
}> = ({ durationInFrames, children }) => {
  const frame = useCurrentFrame();
  const enterOp = easeOut(frame, 0, 8, 0, 1);
  const exitOp = interpolate(frame, [durationInFrames - 8, durationInFrames], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return <AbsoluteFill style={{ opacity: Math.min(enterOp, exitOp) }}>{children}</AbsoluteFill>;
};
