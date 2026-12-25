import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { C, FONT } from '../theme';
import { IvoryGround, SoftFade, TopAnchorBadge, easeInOut, easeOut } from '../components';

// 00:00–00:09 (frames 0–270): Order card, 100 UNITS, DUE THURSDAY, OUT OF STOCK stamp, 3 tabs behind
export const Shot01Order: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const cardIn = easeOut(f, 0, 18, 0, 1);
  const stampP = easeOut(f, 98, 108, 0, 1); // @ ~3.3s right with stamp thud!
  const tabsP = easeOut(f, 146, 178, 0, 1); // @ ~5.0s three browser tabs open behind order

  const tabs = [
    { label: 'Northstar', url: 'northstar-dist.example', x: -420, y: -235, rot: -5, d: 148 },
    { label: 'Paperline', url: 'paperline.example', x: 420, y: -225, rot: 4.5, d: 160 },
    { label: 'Stockroom', url: 'stockroom.example', x: 0, y: -285, rot: -1, d: 172 },
  ];

  return (
    <SoftFade dur={dur} inFrames={0} outFrames={10}>
      <IvoryGround />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', paddingBottom: 70 }}>
        {/* Three supplier tabs opening behind the order card */}
        {tabs.map((t) => {
          const p = easeOut(f, t.d, t.d + 20, 0, 1);
          return (
            <div
              key={t.label}
              style={{
                position: 'absolute',
                width: 440,
                padding: '18px 24px',
                borderRadius: 14,
                background: '#FFFFFF',
                border: `1.5px solid ${C.borderStrong}`,
                boxShadow: '0 22px 46px rgba(20,20,20,0.09)',
                opacity: p,
                transform: `translate(${t.x * p}px, ${t.y * p + (1 - p) * 60}px) rotate(${t.rot * p}deg) scale(${0.9 + 0.1 * p})`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ width: 9, height: 9, borderRadius: '50%', background: C.borderStrong }} />
                <span style={{ fontFamily: FONT.mono, fontSize: 13, color: C.muted }}>{t.url}</span>
              </div>
              <div style={{ marginTop: 10, fontFamily: FONT.sans, fontSize: 24, fontWeight: 600, color: C.ink }}>
                {t.label}
              </div>
            </div>
          );
        })}

        {/* Clean foreground Order Card */}
        <div
          style={{
            position: 'relative',
            width: 820,
            padding: '54px 64px',
            borderRadius: 20,
            background: '#FFFFFF',
            border: `1.5px solid ${C.border}`,
            boxShadow: '0 30px 70px rgba(20,20,20,0.10)',
            opacity: cardIn,
            transform: `translateY(${(1 - cardIn) * 28 + tabsP * 24}px)`,
            zIndex: 10,
          }}
        >
          <div style={{ fontFamily: FONT.mono, fontSize: 15, letterSpacing: '0.14em', color: C.muted }}>
            ORDER SHEET · JOB 0042
          </div>
          <div style={{ marginTop: 22, display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 24 }}>
            <div style={{ fontFamily: FONT.sans, fontSize: 78, fontWeight: 700, letterSpacing: '-0.04em', color: C.ink, lineHeight: 1 }}>
              100 units
            </div>
            <div
              style={{
                padding: '10px 20px',
                borderRadius: 10,
                background: C.greenSoft,
                border: `1.5px solid ${C.greenBorder}`,
                fontFamily: FONT.mono,
                fontSize: 22,
                fontWeight: 600,
                color: C.green,
                whiteSpace: 'nowrap',
              }}
            >
              DUE THURSDAY
            </div>
          </div>

          <div style={{ marginTop: 16, fontFamily: FONT.sans, fontSize: 24, color: C.muted }}>
            Mohawk Superfine 120lb Uncoated
          </div>

          <div style={{ marginTop: 38, paddingTop: 28, borderTop: `1.5px solid ${C.border}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontFamily: FONT.mono, fontSize: 17, color: C.muted, letterSpacing: '0.06em' }}>
              USUAL SUPPLIER
            </span>
            <div
              style={{
                padding: '10px 22px',
                borderRadius: 8,
                background: stampP > 0.05 ? C.vermilionSoft : C.subtle,
                border: `2px solid ${stampP > 0.05 ? C.vermilion : C.border}`,
                fontFamily: FONT.mono,
                fontSize: 22,
                fontWeight: 700,
                color: stampP > 0.05 ? C.vermilion : C.muted,
                letterSpacing: '0.06em',
                transform: stampP > 0.05 ? `scale(${1.18 - 0.18 * stampP}) rotate(${-2.2 * stampP}deg)` : 'none',
              }}
            >
              {stampP > 0.05 ? 'OUT OF STOCK' : 'Checking…'}
            </div>
          </div>
        </div>
      </AbsoluteFill>
    </SoftFade>
  );
};

// 00:09–00:19 (frames 270–570): Real uninterrupted 3-pane PitStop board — ALL 3 PANES CHANGING LIVE!
export const Shot02ParallelBoard: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  // Map 300 frames smoothly across real captured sequence p-000.jpg .. p-023.jpg (all 3 panes moving live!)
  const idx = Math.min(23, Math.floor(interpolate(f, [10, dur - 12], [0, 23], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })));
  const file = `assets/seq/p-${String(idx).padStart(3, '0')}.jpg`;
  const frameIn = easeOut(f, 0, 14, 0, 1);

  return (
    <SoftFade dur={dur} inFrames={10} outFrames={6}>
      <IvoryGround />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', padding: '24px 52px 86px' }}>
        <div
          style={{
            width: '100%',
            height: '100%',
            borderRadius: 16,
            overflow: 'hidden',
            border: `1.5px solid ${C.border}`,
            boxShadow: '0 24px 60px rgba(20,20,20,0.09)',
            background: '#FFFFFF',
            transform: `scale(${0.985 + 0.015 * frameIn})`,
          }}
        >
          <Img src={staticFile(file)} style={{ width: '100%', height: '100%', objectFit: 'contain', background: C.ivory }} />
        </div>
      </AbsoluteFill>
    </SoftFade>
  );
};

// 00:19–00:29 (frames 570–870): Large result attached to each pane as it arrives; Thursday stays anchored!
export const Shot03Results: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  // Show real board progressing into completed Northstar/Stockroom states p-022..p-025
  const idx = Math.min(25, Math.floor(interpolate(f, [0, 180], [21, 25], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })));
  const file = `assets/seq/p-${String(idx).padStart(3, '0')}.jpg`;

  const c1 = easeOut(f, 8, 22, 0, 1);    // Northstar arrives @ 19.3s
  const c2 = easeOut(f, 88, 102, 0, 1);  // Stockroom arrives @ 21.9s
  const c3 = easeOut(f, 165, 180, 0, 1); // Paperline arrives @ 24.5s

  return (
    <SoftFade dur={dur} inFrames={6} outFrames={4}>
      <IvoryGround />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', padding: '24px 52px 86px' }}>
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            borderRadius: 16,
            overflow: 'hidden',
            border: `1.5px solid ${C.border}`,
            boxShadow: '0 24px 60px rgba(20,20,20,0.09)',
            background: C.ivory,
          }}
        >
          <Img src={staticFile(file)} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />

          {/* Persistent DUE THURSDAY anchor so viewer sees why Northstar drops out */}
          <div style={{ position: 'absolute', top: 20, right: 24 }}>
            <TopAnchorBadge text="DEADLINE: THURSDAY · 100 UNITS" accent={C.green} />
          </div>

          {/* Attached clean result callouts docked cleanly over the bottom strip of each real pane */}
          <div style={{ position: 'absolute', left: '16.5%', right: '16.5%', bottom: 108, display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 18 }}>
            {/* Northstar */}
            <div
              style={{
                padding: '16px 18px',
                borderRadius: 12,
                background: '#FFFFFF',
                border: `2px solid ${C.amber}`,
                boxShadow: '0 16px 32px rgba(20,20,20,0.12)',
                opacity: c1,
                transform: `translateY(${(1 - c1) * 20}px)`,
              }}
            >
              <div style={{ fontFamily: FONT.mono, fontSize: 12, color: C.amber, fontWeight: 700, letterSpacing: '0.06em' }}>
                NORTHSTAR · MISSES THU
              </div>
              <div style={{ marginTop: 6, fontFamily: FONT.mono, fontSize: 28, fontWeight: 700, color: C.ink, whiteSpace: 'nowrap' }}>
                $142 · <span style={{ color: C.amber }}>Friday</span>
              </div>
            </div>

            {/* Paperline */}
            <div
              style={{
                padding: '16px 18px',
                borderRadius: 12,
                background: '#FFFFFF',
                border: `2px solid ${C.vermilion}`,
                boxShadow: '0 16px 32px rgba(255,77,36,0.14)',
                opacity: c3,
                transform: `translateY(${(1 - c3) * 20}px)`,
              }}
            >
              <div style={{ fontFamily: FONT.mono, fontSize: 12, color: C.vermilion, fontWeight: 700, letterSpacing: '0.06em' }}>
                PAPERLINE · 50u · THU
              </div>
              <div style={{ marginTop: 6, fontFamily: FONT.mono, fontSize: 28, fontWeight: 700, color: C.vermilion, whiteSpace: 'nowrap' }}>
                $118 <span style={{ fontSize: 19, color: C.ink, fontWeight: 600 }}>express</span>
              </div>
            </div>

            {/* Stockroom */}
            <div
              style={{
                padding: '16px 18px',
                borderRadius: 12,
                background: '#FFFFFF',
                border: `2px solid ${C.green}`,
                boxShadow: '0 16px 32px rgba(20,20,20,0.12)',
                opacity: c2,
                transform: `translateY(${(1 - c2) * 20}px)`,
              }}
            >
              <div style={{ fontFamily: FONT.mono, fontSize: 12, color: C.green, fontWeight: 700, letterSpacing: '0.06em' }}>
                STOCKROOM · VERIFIED
              </div>
              <div style={{ marginTop: 6, fontFamily: FONT.mono, fontSize: 28, fontWeight: 700, color: C.ink, whiteSpace: 'nowrap' }}>
                50u · <span style={{ color: C.green }}>Thursday</span>
              </div>
            </div>
          </div>
        </div>
      </AbsoluteFill>
    </SoftFade>
  );
};

// 00:29–00:39 (frames 870–1170): HERO TURNING POINT — $118 Alert pauses Paperline while other quotes stay on board!
export const Shot04Alert: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const focusZoom = easeInOut(f, 0, 26, 1.0, 1.04);
  const compIn = easeOut(f, 22, 40, 0, 1);

  return (
    <SoftFade dur={dur} inFrames={3} outFrames={4}>
      <IvoryGround />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', padding: '24px 52px 88px' }}>
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            borderRadius: 16,
            overflow: 'hidden',
            border: `2px solid ${C.vermilion}`,
            boxShadow: '0 24px 64px rgba(255,77,36,0.14)',
            background: C.ivory,
          }}
        >
          {/* Real alert capture — Northstar & Stockroom stay visibly completed; Paperline says NEEDS HUMAN */}
          <Img
            src={staticFile('assets/ui/alert.png')}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              transform: `scale(${focusZoom})`,
              transformOrigin: '50% 35%',
            }}
          />

          {/* Clear silent-readable policy comparison card pinned below the alert header without hiding supplier statuses */}
          <div
            style={{
              position: 'absolute',
              left: '50%',
              bottom: 24,
              transform: `translate(-50%, ${(1 - compIn) * 26}px)`,
              opacity: compIn,
              background: '#FFFFFF',
              border: `2px solid ${C.vermilion}`,
              borderRadius: 16,
              padding: '22px 38px',
              boxShadow: '0 24px 56px rgba(20,20,20,0.16)',
              display: 'flex',
              alignItems: 'center',
              gap: 36,
            }}
          >
            <div>
              <div style={{ fontFamily: FONT.mono, fontSize: 13, color: C.muted, letterSpacing: '0.1em' }}>PAPERLINE EXPRESS</div>
              <div style={{ fontFamily: FONT.mono, fontSize: 48, fontWeight: 700, color: C.ink }}>$118</div>
            </div>
            <div style={{ width: 1.5, height: 56, background: C.border }} />
            <div>
              <div style={{ fontFamily: FONT.mono, fontSize: 13, color: C.muted, letterSpacing: '0.1em' }}>SHIPPING LIMIT</div>
              <div style={{ fontFamily: FONT.mono, fontSize: 48, fontWeight: 700, color: C.ink }}>$100</div>
            </div>
            <div style={{ width: 1.5, height: 56, background: C.border }} />
            <div style={{ padding: '10px 22px', borderRadius: 10, background: C.vermilionSoft, border: `1.5px solid ${C.vermilion}` }}>
              <div style={{ fontFamily: FONT.mono, fontSize: 13, color: C.vermilion, letterSpacing: '0.1em', fontWeight: 700 }}>OVER LIMIT</div>
              <div style={{ fontFamily: FONT.mono, fontSize: 44, fontWeight: 700, color: C.vermilion, lineHeight: 1.05 }}>$18 over</div>
            </div>
          </div>
        </div>
      </AbsoluteFill>
    </SoftFade>
  );
};
