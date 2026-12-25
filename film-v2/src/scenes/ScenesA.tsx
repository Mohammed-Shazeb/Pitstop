import React from 'react';
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { C, FONT } from '../theme';
import {
  Badge,
  BrowserWindow3D,
  CursorArrow,
  PitStopMark,
  RegistrationBg,
  SceneFade,
  easeInOut,
  easeOut,
  useSpringIn,
} from '../components';

// S01 — THE PAIN HOOK (Dark, high tension, chaotic tabs vs blind bot)
export const Scene01Hook: React.FC<{ dur: number }> = ({ dur }) => {
  const frame = useCurrentFrame();
  const titleIn = useSpringIn(2, 15, 180);
  const stampIn = useSpringIn(26, 12, 260);
  const tab1 = useSpringIn(48, 14, 180);
  const tab2 = useSpringIn(62, 14, 180);
  const tab3 = useSpringIn(76, 14, 180);
  const warnIn = useSpringIn(115, 12, 220);
  const punchZoom = easeInOut(frame, 0, dur, 1.0, 1.045);

  return (
    <SceneFade durationInFrames={dur}>
      <RegistrationBg dark label="ACT 01 // THE BOTTLENECK" accent={C.vermilion} />
      <AbsoluteFill
        style={{
          padding: '95px 100px 130px',
          transform: `scale(${punchZoom})`,
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
          gap: 64,
        }}
      >
        {/* Left: Visceral Problem Typography */}
        <div style={{ flex: 1.05, zIndex: 10 }}>
          <div style={{ opacity: titleIn, transform: `translateY(${(1 - titleIn) * 32}px)` }}>
            <Badge label="$900 PRINT ORDER · JOB 0042" bg="rgba(255,77,36,0.16)" color="#FF8E72" border="rgba(255,77,36,0.45)" dot={C.vermilion} size={15} />
          </div>
          <div
            style={{
              marginTop: 28,
              fontFamily: FONT.sans,
              fontWeight: 700,
              fontSize: 96,
              lineHeight: 0.96,
              letterSpacing: '-0.04em',
              color: '#FFFFFF',
              opacity: titleIn,
              transform: `translateY(${(1 - titleIn) * 40}px)`,
            }}
          >
            100 units.
            <br />
            <span style={{ fontFamily: FONT.serif, fontWeight: 400, fontStyle: 'italic', color: '#FF7A59', fontSize: 108 }}>
              Due Thursday.
            </span>
          </div>

          {/* Usual supplier out-of-stock slam stamp */}
          <div
            style={{
              marginTop: 34,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 16,
              padding: '16px 26px',
              borderRadius: 12,
              background: '#271510',
              border: `2px solid ${C.vermilion}`,
              transform: `scale(${0.7 + 0.3 * stampIn}) rotate(${(1 - stampIn) * -8 - 1.5}deg)`,
              opacity: stampIn,
            }}
          >
            <span style={{ fontFamily: FONT.mono, fontSize: 22, fontWeight: 700, color: C.vermilion, letterSpacing: '0.08em' }}>
              ✕ USUAL SUPPLIER: OUT OF STOCK
            </span>
          </div>

          {/* Dual bad options */}
          <div style={{ marginTop: 42, display: 'flex', gap: 22, opacity: warnIn, transform: `translateY(${(1 - warnIn) * 24}px)` }}>
            <div style={{ flex: 1, padding: '20px 22px', borderRadius: 14, background: C.darkCard, border: `1.5px solid ${C.darkLine}` }}>
              <div style={{ fontFamily: FONT.mono, fontSize: 13, color: C.mutedLight, letterSpacing: '0.12em' }}>OPTION A // MANUAL</div>
              <div style={{ marginTop: 8, fontSize: 28, fontWeight: 700, color: '#FFFFFF' }}>Staff drown in tabs</div>
              <div style={{ marginTop: 4, fontSize: 17, color: C.mutedLight }}>Comparing stock, freight & cutoffs</div>
            </div>
            <div style={{ flex: 1, padding: '20px 22px', borderRadius: 14, background: '#2A1410', border: `1.5px solid ${C.vermilion}` }}>
              <div style={{ fontFamily: FONT.mono, fontSize: 13, color: '#FF8E72', letterSpacing: '0.12em' }}>OPTION B // BLIND BOT</div>
              <div style={{ marginTop: 8, fontSize: 28, fontWeight: 700, color: C.vermilion }}>$118 auto-spend?</div>
              <div style={{ marginTop: 4, fontSize: 17, color: '#FFD6CC' }}>Zero guardrails. Zero approval.</div>
            </div>
          </div>
        </div>

        {/* Right: Chaotic Supplier Tabs Stacking */}
        <div style={{ flex: 0.95, position: 'relative', height: 560 }}>
          {[
            { name: 'NORTHSTAR', sub: 'northstar-dist.example/catalog', tag: 'FREIGHT +$24?', color: '#3B82F6', s: tab1, top: 20, left: 20, rot: -5 },
            { name: 'PAPERLINE', sub: 'paperline.example/checkout', tag: 'EXPRESS $118!', color: C.vermilion, s: tab2, top: 185, left: 60, rot: 4 },
            { name: 'STOCKROOM', sub: 'stockroom.example/wholesale', tag: '50u PARTIAL LOT', color: C.mustard, s: tab3, top: 350, left: 10, rot: -3 },
          ].map((t, i) => (
            <div
              key={t.name}
              style={{
                position: 'absolute',
                top: t.top,
                left: t.left,
                width: 620,
                padding: '26px 30px',
                borderRadius: 18,
                background: '#1E201C',
                border: `1.5px solid ${i === 1 ? C.vermilion : 'rgba(255,255,255,0.14)'}`,
                boxShadow: '0 32px 65px rgba(0,0,0,0.45)',
                opacity: t.s,
                transform: `translate(${(1 - t.s) * 260}px, ${(1 - t.s) * -40}px) rotate(${t.rot}deg)`,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <span style={{ width: 11, height: 11, borderRadius: '50%', background: '#FF5F56' }} />
                  <span style={{ width: 11, height: 11, borderRadius: '50%', background: '#FFBD2E' }} />
                  <span style={{ width: 11, height: 11, borderRadius: '50%', background: '#27C93F' }} />
                  <span style={{ marginLeft: 12, fontFamily: FONT.mono, fontSize: 14, color: C.mutedLight }}>{t.sub}</span>
                </div>
                <Badge label={t.tag} bg={`${t.color}28`} color={t.color} size={13} />
              </div>
              <div style={{ marginTop: 18, fontFamily: FONT.sans, fontSize: 34, fontWeight: 700, color: '#FFFFFF', letterSpacing: '-0.02em' }}>
                {t.name}
              </div>
              <div style={{ marginTop: 12, display: 'flex', gap: 10 }}>
                <div style={{ height: 10, flex: 2, borderRadius: 5, background: 'rgba(255,255,255,0.12)' }} />
                <div style={{ height: 10, flex: 1, borderRadius: 5, background: `${t.color}66` }} />
                <div style={{ height: 10, flex: 1.5, borderRadius: 5, background: 'rgba(255,255,255,0.09)' }} />
              </div>
            </div>
          ))}
        </div>
      </AbsoluteFill>
    </SceneFade>
  );
};

// S02 — MEET PITSTOP (Ivory daylight, diagonal racing stripe, real 4K launcher in 3D!)
export const Scene02Reveal: React.FC<{ dur: number }> = ({ dur }) => {
  const frame = useCurrentFrame();
  const markP = easeOut(frame, 4, 34, 0, 1);
  const textIn = useSpringIn(16, 15, 165);
  const winIn = useSpringIn(42, 16, 130);
  const stripeX = easeOut(frame, 0, 22, -1600, 0);
  const floatY = Math.sin(frame / 18) * 6;
  const cursorP = easeInOut(frame, 100, 145, 0, 1);

  return (
    <SceneFade durationInFrames={dur}>
      <RegistrationBg label="ACT 02 // MEET PITSTOP" accent={C.cobalt} />
      {/* Racing stripe accent diagonal */}
      <div
        style={{
          position: 'absolute',
          top: -120,
          right: -180,
          width: 480,
          height: 1400,
          background: C.cobalt,
          opacity: 0.08,
          transform: `translateX(${stripeX}px) skewX(-16deg)`,
        }}
      />
      <AbsoluteFill style={{ padding: '92px 92px 128px', display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 58 }}>
        {/* Left brand reveal */}
        <div style={{ flex: 0.85 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
            <PitStopMark size={92} progress={markP} />
            <div style={{ opacity: textIn }}>
              <div style={{ fontFamily: FONT.mono, fontSize: 15, color: C.cobalt, letterSpacing: '0.2em', fontWeight: 600 }}>HUMAN-IN-THE-LOOP</div>
              <div style={{ fontFamily: FONT.sans, fontSize: 66, fontWeight: 700, letterSpacing: '-0.03em', color: C.dark, lineHeight: 0.95 }}>
                PitStop
              </div>
            </div>
          </div>

          <div
            style={{
              marginTop: 34,
              fontFamily: FONT.sans,
              fontSize: 62,
              fontWeight: 700,
              lineHeight: 1.04,
              letterSpacing: '-0.035em',
              color: C.dark,
              opacity: textIn,
              transform: `translateY(${(1 - textIn) * 32}px)`,
            }}
          >
            Your agents work.
            <br />
            <span style={{ fontFamily: FONT.serif, fontWeight: 400, fontStyle: 'italic', color: C.cobalt, fontSize: 72 }}>
              You make the calls.
            </span>
          </div>

          <div style={{ marginTop: 28, display: 'flex', flexDirection: 'column', gap: 14, opacity: textIn }}>
            {[
              ['PARALLEL SCOUTING', '3 browser agents check quotes at once'],
              ['POLICY GUARDRAIL', 'Pauses the exact second a fee breaks your rule'],
              ['ZERO BLIND SPEND', 'Quote review only — you approve every dollar'],
            ].map(([k, v], i) => (
              <div
                key={k}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  padding: '13px 18px',
                  borderRadius: 12,
                  background: '#FFFFFF',
                  border: `1.5px solid ${C.border}`,
                  boxShadow: '0 8px 20px rgba(17,18,16,0.05)',
                  transform: `translateX(${(1 - easeOut(frame, 30 + i * 10, 52 + i * 10)) * -30}px)`,
                }}
              >
                <span style={{ width: 9, height: 9, borderRadius: '50%', background: i === 1 ? C.vermilion : i === 2 ? C.emerald : C.cobalt }} />
                <span style={{ fontFamily: FONT.mono, fontSize: 13, fontWeight: 700, letterSpacing: '0.1em', color: C.dark, minWidth: 168 }}>{k}</span>
                <span style={{ fontSize: 18, color: C.muted }}>{v}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Real 4K Launcher UI in 3D */}
        <div style={{ flex: 1.15, position: 'relative', display: 'flex', justifyContent: 'center' }}>
          <BrowserWindow3D
            src={staticFile('assets/ui/01-launcher.png')}
            width={920}
            height={575}
            rotateY={-11 + cursorP * 5}
            rotateX={5 - cursorP * 3}
            scale={0.86 + 0.14 * winIn}
            y={(1 - winIn) * 65 + floatY}
            opacity={winIn}
            borderColor="rgba(36,75,255,0.22)"
          >
            {/* Spotlight pill on real Simulation badge */}
            <div style={{ position: 'absolute', top: 18, right: 18 }}>
              <Badge label="4K LIVE CAPTURE · SIMULATION" bg={C.cobalt} color="#FFFFFF" size={12} />
            </div>
            {/* Animated cursor flying to Dispatch 3 agents */}
            {frame > 95 && (
              <CursorArrow
                x={interpolate(cursorP, [0, 1], [320, 622])}
                y={interpolate(cursorP, [0, 1], [300, 412])}
                tag="DISPATCH"
                clicking={frame > 142 && frame < 156}
              />
            )}
          </BrowserWindow3D>
        </div>
      </AbsoluteFill>
    </SceneFade>
  );
};

// S03 — PARALLEL DISPATCH & 3-PANE LIVE BOARD
export const Scene03Parallel: React.FC<{ dur: number }> = ({ dur }) => {
  const frame = useCurrentFrame();
  const headIn = useSpringIn(0, 15, 175);
  const boardIn = useSpringIn(28, 16, 130);
  const p = easeOut(frame, 18, 95, 0, 1);
  const panScale = easeInOut(frame, 60, dur, 1.0, 1.06);

  return (
    <SceneFade durationInFrames={dur}>
      <RegistrationBg label="ACT 03 // PARALLEL DISPATCH" accent={C.cobalt} />
      <AbsoluteFill style={{ padding: '78px 72px 124px', display: 'flex', flexDirection: 'column', gap: 24 }}>
        {/* Header + 3 live SVG agent lane pills */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', opacity: headIn }}>
          <div>
            <Badge label="03 AGENTS DISPATCHED IN PARALLEL" bg={C.cobaltSoft} color={C.cobalt} border="rgba(36,75,255,0.28)" dot={C.cobalt} size={14} />
            <div style={{ marginTop: 12, fontSize: 56, fontWeight: 700, letterSpacing: '-0.035em', color: C.dark, lineHeight: 1 }}>
              Three suppliers. <span style={{ fontFamily: FONT.serif, fontWeight: 400, fontStyle: 'italic', color: C.cobalt, fontSize: 64 }}>One live board.</span>
            </div>
          </div>
          {/* Parallel lane racing meters */}
          <div style={{ display: 'flex', gap: 14 }}>
            {[
              { code: 'A01', name: 'Northstar', color: '#3B82F6', speed: 0.92 },
              { code: 'A02', name: 'Paperline', color: C.cobalt, speed: 0.78 },
              { code: 'A03', name: 'Stockroom', color: C.emerald, speed: 0.98 },
            ].map((a) => (
              <div
                key={a.code}
                style={{
                  width: 215,
                  padding: '13px 16px',
                  borderRadius: 12,
                  background: '#FFFFFF',
                  border: `1.5px solid ${C.border}`,
                  boxShadow: '0 8px 20px rgba(0,0,0,0.05)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: FONT.mono, fontSize: 12, fontWeight: 700, color: C.dark }}>
                  <span>{a.code} · {a.name}</span>
                  <span style={{ color: a.color }}>{Math.round(Math.min(100, p * a.speed * 112))}%</span>
                </div>
                <div style={{ marginTop: 8, height: 6, borderRadius: 3, background: C.subtle, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${Math.min(100, p * a.speed * 112)}%`, background: a.color, borderRadius: 3 }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Full-hero 4K dispatch board in crisp gentle 3D push */}
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
          <BrowserWindow3D
            src={staticFile('assets/ui/02-board.png')}
            width={1580}
            height={680}
            rotateX={4 * (1 - p * 0.6)}
            scale={0.88 + 0.12 * boardIn}
            y={(1 - boardIn) * 55}
            opacity={boardIn}
            imgStyle={{ transform: `scale(${panScale})`, transformOrigin: '50% 42%' }}
          >
            {/* Floating telemetry callouts */}
            {[
              { x: 185, y: 120, label: '0.5× / 1× / 2× SPEED', d: 55 },
              { x: 1120, y: 120, label: 'PAUSE / RESUME ANYTIME', d: 75 },
              { x: 645, y: 585, label: 'INTERACTIVE SIMULATION BADGED', d: 95 },
            ].map((c) => {
              const s = easeOut(frame, c.d, c.d + 16);
              return (
                <div
                  key={c.label}
                  style={{
                    position: 'absolute',
                    left: c.x,
                    top: c.y,
                    opacity: s,
                    transform: `translateY(${(1 - s) * 18}px)`,
                    padding: '9px 16px',
                    borderRadius: 999,
                    background: C.dark,
                    color: '#FFFFFF',
                    fontFamily: FONT.mono,
                    fontSize: 13,
                    fontWeight: 600,
                    letterSpacing: '0.09em',
                    boxShadow: '0 14px 30px rgba(0,0,0,0.28)',
                  }}
                >
                  ● {c.label}
                </div>
              );
            })}
          </BrowserWindow3D>
        </div>
      </AbsoluteFill>
    </SceneFade>
  );
};

// S04 — QUOTE TRADE-OFF & POLICY BREACH ($118 vs $100 = +$18 OVER!)
export const Scene04Tradeoff: React.FC<{ dur: number }> = ({ dur }) => {
  const frame = useCurrentFrame();
  const c1 = useSpringIn(18, 15, 175);
  const c2 = useSpringIn(132, 15, 175);
  const c3 = useSpringIn(208, 13, 195);
  const gaugeP = easeOut(frame, 238, 290, 0, 1);
  const overFlash = frame > 282 ? 0.5 + 0.5 * Math.sin((frame - 282) * 0.45) : 0;
  const gaugeDollar = Math.round(gaugeP * 118);

  return (
    <SceneFade durationInFrames={dur}>
      <RegistrationBg dark label="ACT 04 // QUOTE TRADE-OFF" accent={C.vermilion} />
      <AbsoluteFill style={{ padding: '86px 90px 132px', display: 'flex', flexDirection: 'column', gap: 34 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontSize: 58, fontWeight: 700, color: '#FFFFFF', letterSpacing: '-0.035em', lineHeight: 1 }}>
            Every quote has a <span style={{ fontFamily: FONT.serif, fontStyle: 'italic', fontWeight: 400, color: C.vermilion, fontSize: 66 }}>catch.</span>
          </div>
          <Badge label="POLICY LIMIT: $100 SHIPPING" bg="rgba(255,255,255,0.08)" color="#FFFFFF" border="rgba(255,255,255,0.2)" size={15} />
        </div>

        {/* 3 crisp supplier showdown cards */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1.15fr', gap: 28, flex: 1 }}>
          {/* Northstar */}
          <div
            style={{
              padding: '34px 32px',
              borderRadius: 20,
              background: C.darkCard,
              border: `1.5px solid rgba(245,176,65,0.45)`,
              opacity: c1,
              transform: `translateY(${(1 - c1) * 48}px)`,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontFamily: FONT.mono, fontSize: 15, color: '#7FB2FF', fontWeight: 600 }}>01 · NORTHSTAR</span>
                <Badge label="MISSES DEADLINE" bg="rgba(183,117,9,0.22)" color={C.amberBright} size={12} />
              </div>
              <div style={{ marginTop: 32, fontFamily: FONT.mono, fontSize: 82, fontWeight: 700, color: '#FFFFFF', letterSpacing: '-0.04em' }}>
                $142
              </div>
              <div style={{ marginTop: 8, fontFamily: FONT.mono, fontSize: 18, color: C.mutedLight }}>
                $118 merch + $24 freight
              </div>
            </div>
            <div style={{ padding: '16px 20px', borderRadius: 12, background: 'rgba(183,117,9,0.16)', color: C.amberBright, fontFamily: FONT.mono, fontSize: 18, fontWeight: 600 }}>
              100 units · Arrives FRIDAY ✕
            </div>
          </div>

          {/* Stockroom */}
          <div
            style={{
              padding: '34px 32px',
              borderRadius: 20,
              background: C.darkCard,
              border: `1.5px solid rgba(34,197,114,0.45)`,
              opacity: c2,
              transform: `translateY(${(1 - c2) * 48}px)`,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontFamily: FONT.mono, fontSize: 15, color: C.mustard, fontWeight: 600 }}>03 · STOCKROOM</span>
                <Badge label="VERIFIED" bg="rgba(20,128,74,0.28)" color={C.emeraldBright} size={12} />
              </div>
              <div style={{ marginTop: 32, fontFamily: FONT.mono, fontSize: 82, fontWeight: 700, color: '#FFFFFF', letterSpacing: '-0.04em' }}>
                $40
              </div>
              <div style={{ marginTop: 8, fontFamily: FONT.mono, fontSize: 18, color: C.mutedLight }}>
                50 units · $0 delivery
              </div>
            </div>
            <div style={{ padding: '16px 20px', borderRadius: 12, background: 'rgba(20,128,74,0.2)', color: C.emeraldBright, fontFamily: FONT.mono, fontSize: 18, fontWeight: 600 }}>
              Half the order · THURSDAY ✓
            </div>
          </div>

          {/* Paperline — Hero Exception Card */}
          <div
            style={{
              padding: '34px 34px',
              borderRadius: 20,
              background: '#241410',
              border: `2.5px solid ${C.vermilion}`,
              boxShadow: `0 0 ${24 + overFlash * 36}px rgba(255,77,36,0.28)`,
              opacity: c3,
              transform: `translateY(${(1 - c3) * 48}px) scale(${0.96 + 0.04 * c3})`,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontFamily: FONT.mono, fontSize: 15, color: '#FF9E87', fontWeight: 700 }}>02 · PAPERLINE</span>
                <Badge label="POLICY BREACH" bg={C.vermilion} color="#FFFFFF" size={12} />
              </div>
              <div style={{ marginTop: 24, display: 'flex', alignItems: 'baseline', gap: 16 }}>
                <span style={{ fontFamily: FONT.mono, fontSize: 86, fontWeight: 700, color: C.vermilion, letterSpacing: '-0.04em' }}>
                  ${gaugeDollar}
                </span>
                <span style={{ fontFamily: FONT.mono, fontSize: 22, color: '#FFD6CC' }}>express fee</span>
              </div>
              <div style={{ marginTop: 4, fontFamily: FONT.mono, fontSize: 18, color: C.mutedLight }}>
                50u lot ($40) + Express Courier Air = $158
              </div>

              {/* Animated Policy Threshold Gauge */}
              <div style={{ marginTop: 54, position: 'relative' }}>
                <div style={{ height: 22, borderRadius: 11, background: 'rgba(255,255,255,0.1)', overflow: 'hidden', position: 'relative' }}>
                  <div
                    style={{
                      height: '100%',
                      width: `${Math.min(100, (gaugeDollar / 135) * 100)}%`,
                      background: gaugeDollar > 100 ? `linear-gradient(90deg, ${C.cobalt}, ${C.vermilion})` : C.cobalt,
                      borderRadius: 11,
                    }}
                  />
                </div>
                {/* $100 Rule vertical marker */}
                <div style={{ position: 'absolute', left: `${(100 / 135) * 100}%`, top: -10, bottom: -10, width: 3, background: '#FFFFFF' }}>
                  <div style={{ position: 'absolute', top: -32, left: -46, fontFamily: FONT.mono, fontSize: 13, fontWeight: 700, color: '#FFFFFF', whiteSpace: 'nowrap', background: '#241410', padding: '2px 6px', borderRadius: 4 }}>
                    $100 LIMIT
                  </div>
                </div>
              </div>
            </div>

            <div style={{ padding: '16px 20px', borderRadius: 12, background: C.vermilion, color: '#FFFFFF', fontFamily: FONT.mono, fontSize: 20, fontWeight: 700, display: 'flex', justifyContent: 'space-between' }}>
              <span>50 units · THURSDAY</span>
              <span>+$18 OVER RULE ⚠</span>
            </div>
          </div>
        </div>
      </AbsoluteFill>
    </SceneFade>
  );
};
