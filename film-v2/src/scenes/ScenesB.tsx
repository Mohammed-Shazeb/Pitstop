import React from 'react';
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { C, FONT } from '../theme';
import {
  Badge,
  BrowserWindow3D,
  CheckeredStrip,
  CursorArrow,
  PitStopMark,
  RegistrationBg,
  SceneFade,
  easeInOut,
  easeOut,
  useSpringIn,
} from '../components';

// S05 — HUMAN INTERVENTION (Real 4K alert capture + surgical laser callout)
export const Scene05Intervention: React.FC<{ dur: number }> = ({ dur }) => {
  const frame = useCurrentFrame();
  const winIn = useSpringIn(0, 15, 160);
  const zoom = easeInOut(frame, 18, 95, 1.0, 1.24);
  const boxIn = useSpringIn(28, 13, 210);
  const curP = easeInOut(frame, 95, 145, 0, 1);

  return (
    <SceneFade durationInFrames={dur}>
      <RegistrationBg label="ACT 05 // HUMAN INTERVENTION" accent={C.vermilion} />
      <AbsoluteFill style={{ padding: '74px 72px 124px', display: 'flex', flexDirection: 'column', gap: 22 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div>
            <Badge label="ONLY AGENT 02 PAUSES · OTHERS KEEP WORKING" bg={C.vermilionSoft} color={C.vermilion} border={C.vermilionBorder} dot={C.vermilion} size={14} />
            <div style={{ marginTop: 10, fontSize: 54, fontWeight: 700, letterSpacing: '-0.035em', color: C.dark }}>
              Approve, reject, or <span style={{ fontFamily: FONT.serif, fontStyle: 'italic', fontWeight: 400, color: C.cobalt, fontSize: 64 }}>take the wheel.</span>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 12 }}>
            <Badge label="✓ APPROVE $118" bg={C.dark} color="#FFFFFF" size={14} />
            <Badge label="✕ REJECT FEE" bg="#FFFFFF" color={C.ink} border={C.borderStrong} size={14} />
            <Badge label="↗ TAKE THE WHEEL" bg={C.cobalt} color="#FFFFFF" size={14} />
          </div>
        </div>

        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
          <BrowserWindow3D
            src={staticFile('assets/ui/03-approval.png')}
            width={1580}
            height={690}
            scale={0.89 + 0.11 * winIn}
            y={(1 - winIn) * 40}
            borderColor={C.vermilion}
            shadowColor="rgba(255,77,36,0.20)"
            imgStyle={{
              transform: `scale(${zoom})`,
              transformOrigin: '50% 34%',
            }}
          >
            {/* Surgical highlight bracket cleanly tracking the entire vermilion alert card */}
            <div
              style={{
                position: 'absolute',
                left: 112,
                top: 204,
                width: 1356,
                height: 234,
                borderRadius: 16,
                border: `4px solid ${C.vermilion}`,
                boxShadow: '0 0 0 9999px rgba(17,18,16,0.26)',
                opacity: boxIn * easeOut(frame, 18, 30, 0, 1) * (1 - 0.55 * easeOut(frame, 120, 150, 0, 1)),
                transform: `scale(${0.97 + 0.03 * boxIn})`,
                pointerEvents: 'none',
              }}
            />
            {frame > 90 && (
              <CursorArrow
                x={interpolate(curP, [0, 1], [620, 1138])}
                y={interpolate(curP, [0, 1], [490, 326])}
                tag="TAKE THE WHEEL"
                clicking={frame > 142 && frame < 160}
              />
            )}
          </BrowserWindow3D>
        </div>
      </AbsoluteFill>
    </SceneFade>
  );
};

// S06 — TAKE THE WHEEL & ZERO-RESTART HANDBACK
export const Scene06Takeover: React.FC<{ dur: number }> = ({ dur }) => {
  const frame = useCurrentFrame();
  const winIn = useSpringIn(0, 15, 165);
  const flipHandback = frame >= Math.round(dur * 0.58);
  const dockIn = useSpringIn(36, 14, 180);
  const hbIn = useSpringIn(Math.round(dur * 0.58), 14, 180);
  const curP = easeInOut(frame, 58, 108, 0, 1);

  return (
    <SceneFade durationInFrames={dur}>
      <RegistrationBg dark label="ACT 06 // EXCLUSIVE HUMAN TAKEOVER" accent={C.cobalt} />
      <AbsoluteFill style={{ padding: '74px 72px 124px', display: 'flex', flexDirection: 'column', gap: 22 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <Badge
              label={flipHandback ? 'CONTROL RETURNED TO AGENT 02' : 'YOU ARE IN CONTROL · EXCLUSIVE LEASE'}
              bg={flipHandback ? 'rgba(34,197,114,0.22)' : 'rgba(36,75,255,0.24)'}
              color={flipHandback ? C.emeraldBright : '#8CA6FF'}
              border={flipHandback ? 'rgba(34,197,114,0.5)' : 'rgba(36,75,255,0.55)'}
              dot={flipHandback ? C.emeraldBright : C.cobalt}
              size={14}
            />
            <div style={{ marginTop: 10, fontSize: 54, fontWeight: 700, color: '#FFFFFF', letterSpacing: '-0.035em' }}>
              {flipHandback ? (
                <>Same session. <span style={{ fontFamily: FONT.serif, fontStyle: 'italic', fontWeight: 400, color: C.emeraldBright, fontSize: 64 }}>Zero restarts.</span></>
              ) : (
                <>Step inside the <span style={{ fontFamily: FONT.serif, fontStyle: 'italic', fontWeight: 400, color: '#8CA6FF', fontSize: 64 }}>live checkout.</span></>
              )}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 12 }}>
            <Badge label="120s LEASE" bg={C.darkCard} color="#FFFFFF" border={C.darkLine} size={13} />
            <Badge label="ZERO LOST CARTS" bg={C.darkCard} color={C.emeraldBright} border="rgba(34,197,114,0.3)" size={13} />
          </div>
        </div>

        <div style={{ flex: 1, position: 'relative', display: 'flex', gap: 28, alignItems: 'center' }}>
          {/* Primary real 4K takeover / handback capture */}
          <div style={{ flex: 1.45 }}>
            <BrowserWindow3D
              src={staticFile(flipHandback ? 'assets/ui/handback-hd.png' : 'assets/ui/04-takeover.png')}
              width={1180}
              height={665}
              rotateY={flipHandback ? 3 : -4}
              scale={0.92 + 0.08 * (flipHandback ? hbIn : winIn)}
              borderColor={flipHandback ? C.emeraldBright : C.cobalt}
              shadowColor="rgba(0,0,0,0.5)"
            >
              {!flipHandback && (
                <CursorArrow
                  x={interpolate(curP, [0, 1], [320, 960])}
                  y={interpolate(curP, [0, 1], [340, 118])}
                  tag="HAND BACK"
                  clicking={frame > 106 && frame < 120}
                />
              )}
            </BrowserWindow3D>
          </div>

          {/* Right side: Live fixture Dock A/B/C spec card */}
          <div
            style={{
              flex: 0.55,
              padding: '28px 26px',
              borderRadius: 18,
              background: C.darkCard,
              border: `1.5px solid ${C.darkLine}`,
              opacity: dockIn,
              transform: `translateX(${(1 - dockIn) * 40}px)`,
              display: 'flex',
              flexDirection: 'column',
              gap: 18,
            }}
          >
            <div style={{ fontFamily: FONT.mono, fontSize: 12, color: C.mutedLight, letterSpacing: '0.14em' }}>
              LIVE HARNESS // PAPERLINE FIXTURE
            </div>
            <div style={{ fontSize: 28, fontWeight: 700, color: '#FFFFFF', lineHeight: 1.15 }}>
              Private Desk Verification
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              {['DOCK A', 'DOCK B', 'DOCK C'].map((d) => (
                <div
                  key={d}
                  style={{
                    flex: 1,
                    padding: '12px 0',
                    textAlign: 'center',
                    borderRadius: 10,
                    background: d === 'DOCK B' ? C.cobalt : '#252822',
                    border: d === 'DOCK B' ? '1.5px solid #6B8AFF' : `1px solid ${C.darkLine}`,
                    fontFamily: FONT.mono,
                    fontSize: 14,
                    fontWeight: 700,
                    color: '#FFFFFF',
                  }}
                >
                  {d}
                </div>
              ))}
            </div>
            <div style={{ padding: '14px 16px', borderRadius: 12, background: '#141612', border: `1px dashed ${C.darkLine}`, fontFamily: FONT.mono, fontSize: 14, color: C.mutedLight, lineHeight: 1.55 }}>
              <div>1. Mint single-use <span style={{ color: '#8CA6FF' }}>live_view</span> token</div>
              <div>2. Select Express + Desk code</div>
              <div>3. Revoke token → resume agent</div>
              <div style={{ color: C.emeraldBright }}>4. Server verifies cart independently</div>
            </div>
            <div style={{ fontFamily: FONT.mono, fontSize: 12, color: C.amberBright }}>
              * Illustrated live-harness rule (simulation uses Express toggle)
            </div>
          </div>
        </div>
      </AbsoluteFill>
    </SceneFade>
  );
};

// S07 — DETERMINISTIC SOLVER & ROI PAYOFF ($310 -> $198 = $112 SAVED / 36.1%!)
export const Scene07Payoff: React.FC<{ dur: number }> = ({ dur }) => {
  const frame = useCurrentFrame();
  const bar1 = easeOut(frame, 18, 56, 0, 1);
  const bar2 = easeOut(frame, 42, 86, 0, 1);
  const numIn = useSpringIn(68, 13, 185);
  const saved = Math.round(easeOut(frame, 70, 125, 0, 112));
  const pct = easeOut(frame, 70, 125, 0, 36.1).toFixed(1);
  const branchIn = useSpringIn(155, 15, 170);

  return (
    <SceneFade durationInFrames={dur}>
      <RegistrationBg label="ACT 07 // INTEGER-CENT SOLVER & ROI" accent={C.emerald} />
      <AbsoluteFill style={{ padding: '74px 76px 128px', display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 52 }}>
        {/* Left: Bold Animated Receipt & Savings Race */}
        <div style={{ flex: 1.05, display: 'flex', flexDirection: 'column', gap: 22 }}>
          <Badge label="OPTIMAL PLAN · DETERMINISTIC SOLVER" bg={C.emeraldSoft} color={C.emerald} border="#B8DFC8" dot={C.emerald} size={14} />
          <div style={{ fontSize: 64, fontWeight: 700, color: C.dark, letterSpacing: '-0.04em', lineHeight: 0.98 }}>
            Deadline <span style={{ fontFamily: FONT.serif, fontStyle: 'italic', fontWeight: 400, color: C.emerald, fontSize: 74 }}>saved.</span>
          </div>

          {/* Comparison bars */}
          <div style={{ padding: '28px 30px', borderRadius: 20, background: '#FFFFFF', border: `1.5px solid ${C.border}`, boxShadow: '0 22px 50px rgba(17,18,16,0.08)', display: 'flex', flexDirection: 'column', gap: 22 }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: FONT.mono, fontSize: 17, color: C.muted, fontWeight: 600 }}>
                <span>Single-Supplier Fallback (Paperline 100u)</span>
                <span style={{ textDecoration: 'line-through' }}>$310.00</span>
              </div>
              <div style={{ marginTop: 10, height: 34, borderRadius: 10, background: C.subtle, overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${bar1 * 100}%`, background: '#9FA39A', borderRadius: 10 }} />
              </div>
            </div>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: FONT.mono, fontSize: 18, color: C.dark, fontWeight: 700 }}>
                <span>PitStop Split (50 Paperline + 50 Stockroom)</span>
                <span style={{ color: C.emerald }}>$198.00</span>
              </div>
              <div style={{ marginTop: 10, height: 34, borderRadius: 10, background: C.subtle, overflow: 'hidden', display: 'flex' }}>
                <div style={{ height: '100%', width: `${bar2 * (158 / 310) * 100}%`, background: C.cobalt }} />
                <div style={{ height: '100%', width: `${bar2 * (40 / 310) * 100}%`, background: C.emerald }} />
              </div>
              <div style={{ marginTop: 8, fontFamily: FONT.mono, fontSize: 13, color: C.muted, display: 'flex', gap: 20 }}>
                <span>■ Paperline $40 + $118 express = $158</span>
                <span style={{ color: C.emerald }}>■ Stockroom 50u = $40</span>
              </div>
            </div>
          </div>

          {/* Hero savings stamp */}
          <div
            style={{
              padding: '26px 32px',
              borderRadius: 20,
              background: C.dark,
              color: '#FFFFFF',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              transform: `scale(${0.92 + 0.08 * numIn})`,
              opacity: numIn,
              boxShadow: '0 24px 55px rgba(20,128,74,0.22)',
            }}
          >
            <div>
              <div style={{ fontFamily: FONT.mono, fontSize: 14, color: C.emeraldBright, letterSpacing: '0.14em' }}>POTENTIAL SAVINGS · 100/100 THU</div>
              <div style={{ marginTop: 4, fontFamily: FONT.mono, fontSize: 78, fontWeight: 700, color: '#FFFFFF', lineHeight: 1 }}>${saved}.00</div>
            </div>
            <div style={{ padding: '18px 26px', borderRadius: 14, background: C.emerald, textAlign: 'center' }}>
              <div style={{ fontFamily: FONT.mono, fontSize: 42, fontWeight: 700, color: '#FFFFFF', lineHeight: 1 }}>{pct}%</div>
              <div style={{ fontFamily: FONT.mono, fontSize: 12, color: '#D1F5E0', marginTop: 4, letterSpacing: '0.1em' }}>BELOW FALLBACK</div>
            </div>
          </div>

          {/* Dual policy branch pills */}
          <div style={{ display: 'flex', gap: 16, opacity: branchIn, transform: `translateY(${(1 - branchIn) * 18}px)` }}>
            <div style={{ flex: 1, padding: '13px 18px', borderRadius: 12, background: '#FFFFFF', border: `1.5px solid ${C.border}`, fontFamily: FONT.mono, fontSize: 14, color: C.dark }}>
              <strong>Reject fee</strong> → $310 fallback (Thu)
            </div>
            <div style={{ flex: 1, padding: '13px 18px', borderRadius: 12, background: '#FFFFFF', border: `1.5px solid ${C.border}`, fontFamily: FONT.mono, fontSize: 14, color: C.dark }}>
              <strong>$150 limit</strong> → auto-pass $118
            </div>
          </div>
        </div>

        {/* Right: Real 4K completed board capture */}
        <div style={{ flex: 0.95 }}>
          <BrowserWindow3D
            src={staticFile('assets/ui/06-results-198.png')}
            width={800}
            height={540}
            rotateY={-8}
            rotateX={3}
            scale={0.94 + 0.06 * bar2}
            borderColor={C.emerald}
            shadowColor="rgba(20,128,74,0.2)"
          />
        </div>
      </AbsoluteFill>
    </SceneFade>
  );
};

// S08 — FEATURES FAN + BUILD BREAK ARCHITECTURE GRAPH
export const Scene08Arch: React.FC<{ dur: number }> = ({ dur }) => {
  const frame = useCurrentFrame();
  const split = 170;
  const inA = useSpringIn(0, 15, 165);
  const inB = useSpringIn(split, 14, 175);
  const showArch = frame >= split;

  return (
    <SceneFade durationInFrames={dur}>
      <RegistrationBg dark label="ACT 08 // FEATURES & ARCHITECTURE" accent={C.cobalt} />
      <AbsoluteFill style={{ padding: '74px 78px 126px', display: 'flex', flexDirection: 'column', gap: 28 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <Badge label={showArch ? 'UNDER THE HOOD // BUILD BREAK STACK' : 'TEAM-READY WORKSPACE'} bg="rgba(36,75,255,0.22)" color="#8CA6FF" border="rgba(36,75,255,0.45)" size={14} />
            <div style={{ marginTop: 10, fontSize: 54, fontWeight: 700, color: '#FFFFFF', letterSpacing: '-0.035em' }}>
              {showArch ? (
                <>Built on <span style={{ fontFamily: FONT.serif, fontStyle: 'italic', fontWeight: 400, color: '#8CA6FF', fontSize: 64 }}>Convex + Anchor Browser.</span></>
              ) : (
                <>Audit, replay, and <span style={{ fontFamily: FONT.serif, fontStyle: 'italic', fontWeight: 400, color: C.emeraldBright, fontSize: 64 }}>printable plans.</span></>
              )}
            </div>
          </div>
          <Badge label="29 VITEST · 8 PLAYWRIGHT PASS" bg="rgba(20,128,74,0.25)" color={C.emeraldBright} border="rgba(34,197,114,0.45)" size={13} />
        </div>

        {!showArch ? (
          /* Part A: Fan of real UI features */
          <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 26, alignItems: 'center', opacity: inA }}>
            {[
              { title: 'Mission History', sub: 'localStorage persistence · Search & filter', img: 'assets/ui/07-history.png' },
              { title: '7-Frame Replay', sub: 'Step through cursors & intervention state', img: 'assets/ui/replay-hd.png' },
              { title: 'Policy & Settings', sub: '$20–$200 rule slider · PDF plan export', img: 'assets/ui/09-settings.png' },
            ].map((card, i) => (
              <div
                key={card.title}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                  transform: `translateY(${(1 - easeOut(frame, i * 10, i * 10 + 22)) * 45}px)`,
                }}
              >
                <BrowserWindow3D
                  src={staticFile(card.img)}
                  width={560}
                  height={380}
                  rotateY={i === 0 ? 7 : i === 2 ? -7 : 0}
                  borderColor="rgba(255,255,255,0.16)"
                />
                <div style={{ padding: '4px 6px' }}>
                  <div style={{ fontSize: 28, fontWeight: 700, color: '#FFFFFF' }}>{card.title}</div>
                  <div style={{ fontFamily: FONT.mono, fontSize: 15, color: C.mutedLight, marginTop: 4 }}>{card.sub}</div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          /* Part B: Clean animated Architecture Graph */
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 28, opacity: inB }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 80px 1.15fr 80px 1.15fr', alignItems: 'center' }}>
              {[
                {
                  tag: 'FRONTEND',
                  title: 'React 19 + Vite 8',
                  accent: '#61DAFB',
                  items: ['TypeScript 6.0 · Tailwind 4', 'Deterministic int-cent solver', 'Web Audio cues · Lucide UI', 'Interactive simulation @ /'],
                },
                null,
                {
                  tag: 'PARTNER · BACKEND',
                  title: 'Convex 1.52',
                  accent: '#F59E0B',
                  items: ['12 reactive database tables', 'HTTP portal & checkout fixtures', '1-min cron · 10-min TTL watchdog', 'Exclusive 120s operator lease'],
                },
                null,
                {
                  tag: 'PARTNER · CLOUD BROWSER',
                  title: 'Anchor Browser',
                  accent: C.cobalt,
                  items: ['Direct REST API (browser-use)', 'human_intervention: true', 'Single-use live_view tokens', 'Server-side cart verification'],
                },
              ].map((node, idx) =>
                node === null ? (
                  <div key={idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#8CA6FF', fontFamily: FONT.mono, fontSize: 34, fontWeight: 700 }}>
                    ⇄
                  </div>
                ) : (
                  <div
                    key={node.title}
                    style={{
                      padding: '32px 28px',
                      borderRadius: 20,
                      background: C.darkCard,
                      border: `2px solid ${node.accent}88`,
                      boxShadow: `0 22px 50px rgba(0,0,0,0.4)`,
                      transform: `translateY(${(1 - easeOut(frame, split + idx * 5, split + 20 + idx * 5)) * 36}px)`,
                    }}
                  >
                    <div style={{ fontFamily: FONT.mono, fontSize: 13, fontWeight: 700, color: node.accent, letterSpacing: '0.14em' }}>
                      {node.tag}
                    </div>
                    <div style={{ marginTop: 10, fontSize: 34, fontWeight: 700, color: '#FFFFFF', letterSpacing: '-0.02em' }}>
                      {node.title}
                    </div>
                    <div style={{ marginTop: 22, display: 'flex', flexDirection: 'column', gap: 12 }}>
                      {node.items.map((it) => (
                        <div key={it} style={{ fontFamily: FONT.mono, fontSize: 16, color: '#D6D9D1', display: 'flex', gap: 10, alignItems: 'center' }}>
                          <span style={{ color: node.accent }}>▸</span> {it}
                        </div>
                      ))}
                    </div>
                  </div>
                ),
              )}
            </div>
            <div style={{ textAlign: 'center', fontFamily: FONT.mono, fontSize: 15, color: C.mutedLight }}>
              Honest scope: interactive simulation live at `/` · live Anchor + Convex harness smoke-tested behind dev gates
            </div>
          </div>
        )}
      </AbsoluteFill>
    </SceneFade>
  );
};

// S09 — FINALE / CHECKERED FINISH LINE
export const Scene09Finale: React.FC<{ dur: number }> = ({ dur }) => {
  const frame = useCurrentFrame();
  const markP = easeOut(frame, 4, 30, 0, 1);
  const wordIn = useSpringIn(14, 15, 165);
  const pillsIn = useSpringIn(42, 14, 175);
  const stripX = frame * 1.4;

  return (
    <SceneFade durationInFrames={dur}>
      <RegistrationBg label="FINISH LINE // BUILDBREAK" accent={C.cobalt} />
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
        <CheckeredStrip height={20} offsetX={stripX} opacity={0.9} />
      </div>
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', paddingBottom: 80 }}>
        <div style={{ transform: `scale(${0.85 + 0.15 * wordIn})` }}>
          <PitStopMark size={132} progress={markP} />
        </div>
        <div
          style={{
            marginTop: 18,
            fontFamily: FONT.sans,
            fontSize: 112,
            fontWeight: 700,
            letterSpacing: '-0.045em',
            color: C.dark,
            lineHeight: 0.95,
            opacity: wordIn,
          }}
        >
          PitStop
        </div>
        <div
          style={{
            marginTop: 18,
            fontFamily: FONT.serif,
            fontStyle: 'italic',
            fontSize: 52,
            color: C.cobalt,
            opacity: wordIn,
          }}
        >
          Human approval for AI browser agents.
        </div>
        <div
          style={{
            marginTop: 16,
            fontFamily: FONT.sans,
            fontSize: 28,
            color: C.muted,
            opacity: wordIn,
          }}
        >
          Let agents scout. Keep spending calls with your team.
        </div>

        <div
          style={{
            marginTop: 48,
            display: 'flex',
            gap: 18,
            opacity: pillsIn,
            transform: `translateY(${(1 - pillsIn) * 24}px)`,
          }}
        >
          <Badge label="CONVEX" bg={C.dark} color="#FFFFFF" dot="#F59E0B" size={18} />
          <Badge label="ANCHOR BROWSER" bg={C.cobalt} color="#FFFFFF" dot="#FFFFFF" size={18} />
          <Badge label="BUILD BREAK" bg="#FFFFFF" color={C.dark} border={C.borderStrong} dot={C.emerald} size={18} />
        </div>
      </AbsoluteFill>
      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0 }}>
        <CheckeredStrip height={20} offsetX={-stripX} opacity={0.9} />
      </div>
    </SceneFade>
  );
};
