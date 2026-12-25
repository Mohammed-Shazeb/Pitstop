import React from 'react';
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { C, FONT } from '../theme';
import { EditorialCursor, IvoryGround, PitStopMark, SoftFade, TopAnchorBadge, easeInOut, easeOut } from '../components';

// Real measured boundingBox centers from meta.json (1920x1080 real viewport coordinates):
// takeBox center: (1378, 456)
// stdBox center:  (462, 636)
// expBox center:  (411, 580)
// confirmBox ctr: (1417, 697)

// 00:39–00:51 (frames 1170–1530): CONTINUOUS STEADY CHECKOUT — Take the wheel -> Standard -> Express -> Hand back!
export const Shot05Takeover: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  // Exact timeline inside Shot05 (0..360 = 39.0s..51.0s):
  //   0..22:   alert.png -> cursor clicks Take the wheel @ f=14 (39.46s)
  //  22..106:  takeover-express-init.png -> cursor moves to Standard Ground @ f=99 (42.30s)
  // 106..174:  takeover-standard.png -> cursor moves to Express Courier Air @ f=166 (44.53s)
  // 174..264:  takeover-express.png -> cursor moves to Confirm & hand back @ f=259 (47.63s)
  // 264..360:  handback.png held steady for 3.2s so viewer sees "Control returned to Agent 02."!
  let screen = 'assets/ui/alert.png';
  let stepIdx = 0;
  let cx = 1378;
  let cy = 456;
  let clicking = false;
  let cursorLabel = '';

  if (f < 22) {
    screen = 'assets/ui/alert.png';
    stepIdx = 0;
    const p = easeInOut(f, 0, 12, 0, 1);
    cx = interpolate(p, [0, 1], [1180, 1378]);
    cy = interpolate(p, [0, 1], [540, 456]);
    clicking = f >= 12 && f <= 20;
    cursorLabel = 'Take the wheel';
  } else if (f < 106) {
    screen = 'assets/ui/takeover-express-init.png';
    stepIdx = 1;
    const p = easeInOut(f, 34, 94, 0, 1);
    cx = interpolate(p, [0, 1], [1378, 462]);
    cy = interpolate(p, [0, 1], [456, 636]);
    clicking = f >= 96 && f <= 105;
    cursorLabel = 'Compare Standard ($0 · Friday)';
  } else if (f < 174) {
    screen = 'assets/ui/takeover-standard.png';
    stepIdx = 1;
    const p = easeInOut(f, 126, 162, 0, 1);
    cx = interpolate(p, [0, 1], [462, 411]);
    cy = interpolate(p, [0, 1], [636, 580]);
    clicking = f >= 164 && f <= 173;
    cursorLabel = 'Select Express ($118 · Thursday)';
  } else if (f < 266) {
    screen = 'assets/ui/takeover-express.png';
    stepIdx = 2;
    const p = easeInOut(f, 198, 254, 0, 1);
    cx = interpolate(p, [0, 1], [411, 1417]);
    cy = interpolate(p, [0, 1], [580, 697]);
    clicking = f >= 256 && f <= 265;
    cursorLabel = 'Approve & hand back';
  } else {
    screen = 'assets/ui/handback.png';
    stepIdx = 3;
    cx = 1417;
    cy = 697;
  }

  return (
    <SoftFade dur={dur} inFrames={4} outFrames={6}>
      <IvoryGround />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', padding: '14px 36px 86px' }}>
        <div
          style={{
            position: 'relative',
            width: 1848,
            height: 980,
            borderRadius: 16,
            overflow: 'hidden',
            border: `1.5px solid ${stepIdx === 3 ? C.green : C.borderStrong}`,
            boxShadow: '0 24px 60px rgba(20,20,20,0.09)',
            background: '#FFFFFF',
          }}
        >
          {/* Full crisp 1920x1080 real app frame scaled uniformly so cursor coords map 1:1 */}
          <div style={{ position: 'relative', width: 1920, height: 1080, transform: 'scale(0.9625)', transformOrigin: 'top left' }}>
            <Img src={staticFile(screen)} style={{ width: 1920, height: 1080, display: 'block' }} />
            {stepIdx < 3 && (
              <EditorialCursor
                x={cx}
                y={cy}
                clicking={clicking}
                label={cursorLabel}
                accent={stepIdx === 2 ? C.green : C.cobalt}
              />
            )}
          </div>

          {/* Quiet calm step breadcrumb at top-right */}
          <div style={{ position: 'absolute', top: 18, right: 20, display: 'flex', gap: 8 }}>
            {['1. Take wheel', '2. Review Express', '3. Hand back'].map((lbl, idx) => {
              const done = stepIdx > idx;
              const active = stepIdx === idx;
              return (
                <div
                  key={lbl}
                  style={{
                    padding: '7px 14px',
                    borderRadius: 8,
                    background: done ? C.green : active ? C.cobalt : '#FFFFFF',
                    color: done || active ? '#FFFFFF' : C.muted,
                    border: `1.5px solid ${done ? C.green : active ? C.cobalt : C.border}`,
                    fontFamily: FONT.mono,
                    fontSize: 13,
                    fontWeight: 600,
                    boxShadow: '0 6px 18px rgba(20,20,20,0.08)',
                  }}
                >
                  {done ? '✓ ' : ''}{lbl}
                </div>
              );
            })}
          </div>
        </div>
      </AbsoluteFill>
    </SoftFade>
  );
};

// 00:51–01:04.5 (frames 1530–1935): Turn the two supplier cards into a receipt, line by line; hold $198 two full beats!
export const Shot06Receipt: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const l1 = easeOut(f, 22, 42, 0, 1);   // Paperline $158 @ 51.7s
  const l2 = easeOut(f, 146, 166, 0, 1); // Stockroom $40 @ 55.9s
  const tot = easeOut(f, 260, 282, 0, 1); // Total $198 @ 59.7s — holds crisp 4.1s!

  return (
    <SoftFade dur={dur} inFrames={6} outFrames={6}>
      <IvoryGround />
      <AbsoluteFill style={{ padding: '56px 76px 104px', display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 56 }}>
        {/* Left: Clean receipt built line by line */}
        <div
          style={{
            flex: 0.92,
            padding: '44px 46px',
            borderRadius: 20,
            background: '#FFFFFF',
            border: `1.5px solid ${C.borderStrong}`,
            boxShadow: '0 26px 64px rgba(20,20,20,0.09)',
            display: 'flex',
            flexDirection: 'column',
            gap: 24,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontFamily: FONT.mono, fontSize: 14, color: C.muted, letterSpacing: '0.14em' }}>
              PROPOSED RECEIPT · EXPRESS APPROVED
            </span>
            <span style={{ fontFamily: FONT.mono, fontSize: 13, fontWeight: 700, color: C.green, background: C.greenSoft, padding: '5px 12px', borderRadius: 6 }}>
              THURSDAY
            </span>
          </div>

          {/* Line 1: Paperline */}
          <div style={{ padding: '20px 22px', borderRadius: 12, background: C.ivory, border: `1.5px solid ${C.border}`, opacity: l1, transform: `translateY(${(1 - l1) * 18}px)` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span style={{ fontSize: 28, fontWeight: 700, color: C.ink }}>Paperline · 50 units</span>
              <span style={{ fontFamily: FONT.mono, fontSize: 34, fontWeight: 700, color: C.ink }}>$158</span>
            </div>
            <div style={{ marginTop: 6, fontFamily: FONT.mono, fontSize: 16, color: C.muted }}>
              $40 stock + <span style={{ color: C.vermilion, fontWeight: 600 }}>$118 express shipping</span> · Thursday
            </div>
          </div>

          {/* Line 2: Stockroom */}
          <div style={{ padding: '20px 22px', borderRadius: 12, background: C.ivory, border: `1.5px solid ${C.border}`, opacity: l2, transform: `translateY(${(1 - l2) * 18}px)` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span style={{ fontSize: 28, fontWeight: 700, color: C.ink }}>Stockroom · 50 units</span>
              <span style={{ fontFamily: FONT.mono, fontSize: 34, fontWeight: 700, color: C.ink }}>$40</span>
            </div>
            <div style={{ marginTop: 6, fontFamily: FONT.mono, fontSize: 16, color: C.muted }}>
              $40 stock + $0 included delivery · Thursday
            </div>
          </div>

          {/* Total — held cleanly for over two beats! */}
          <div
            style={{
              marginTop: 4,
              padding: '26px 26px',
              borderRadius: 14,
              background: C.dark,
              color: '#FFFFFF',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              opacity: tot,
              transform: `scale(${0.96 + 0.04 * tot})`,
            }}
          >
            <div>
              <div style={{ fontFamily: FONT.mono, fontSize: 14, color: '#8AE3B2', letterSpacing: '0.1em' }}>
                FULL ORDER · 100 UNITS · THURSDAY
              </div>
              <div style={{ marginTop: 4, fontFamily: FONT.sans, fontSize: 20, color: 'rgba(255,255,255,0.72)' }}>
                Split order ready for review
              </div>
            </div>
            <div style={{ fontFamily: FONT.mono, fontSize: 64, fontWeight: 700, color: '#FFFFFF', letterSpacing: '-0.03em' }}>
              $198
            </div>
          </div>
        </div>

        {/* Right: Real captured result-198.png backing up every single number */}
        <div style={{ flex: 1.08, borderRadius: 16, overflow: 'hidden', border: `1.5px solid ${C.border}`, boxShadow: '0 24px 58px rgba(20,20,20,0.09)', background: '#FFFFFF' }}>
          <Img src={staticFile('assets/ui/result-198.png')} style={{ width: '100%', display: 'block' }} />
        </div>
      </AbsoluteFill>
    </SoftFade>
  );
};

// 01:04.5–01:15 (frames 1935–2250): Real Reject $310 outcome -> side-by-side comparison ($198 vs $310 = $112 diff)
export const Shot07RejectCompare: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const split = f >= 122; // ~68.5s switches cleanly to side-by-side comparison!
  const rejIn = easeOut(f, 0, 14, 0, 1);
  const cmpIn = easeOut(f, 122, 142, 0, 1);

  return (
    <SoftFade dur={dur} inFrames={6} outFrames={6}>
      <IvoryGround />
      {!split ? (
        <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', padding: '26px 56px 90px' }}>
          <div
            style={{
              position: 'relative',
              width: '100%',
              height: '100%',
              borderRadius: 16,
              overflow: 'hidden',
              border: `1.5px solid ${C.borderStrong}`,
              boxShadow: '0 24px 56px rgba(20,20,20,0.09)',
              background: '#FFFFFF',
              opacity: rejIn,
            }}
          >
            <Img src={staticFile('assets/ui/reject-310-final.png')} style={{ width: '100%', height: '100%', objectFit: 'contain', background: C.ivory }} />
            <div style={{ position: 'absolute', top: 20, right: 24 }}>
              <TopAnchorBadge text="EXPRESS REJECTED → $310 FALLBACK" accent={C.dark} />
            </div>
          </div>
        </AbsoluteFill>
      ) : (
        <AbsoluteFill style={{ padding: '78px 96px 124px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 36, opacity: cmpIn }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontFamily: FONT.mono, fontSize: 15, color: C.muted, letterSpacing: '0.14em' }}>
              TWO OPTIONS · BOTH ARRIVE THURSDAY
            </div>
            <div style={{ marginTop: 10, fontFamily: FONT.serif, fontSize: 64, color: C.ink, lineHeight: 1 }}>
              Same deadline. Very different price.
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 260px 1fr', alignItems: 'center', gap: 28 }}>
            {/* Left: Approve Express -> $198 */}
            <div
              style={{
                padding: '44px 40px',
                borderRadius: 20,
                background: '#FFFFFF',
                border: `2.5px solid ${C.green}`,
                boxShadow: '0 26px 60px rgba(20,128,74,0.12)',
              }}
            >
              <div style={{ fontFamily: FONT.mono, fontSize: 15, fontWeight: 700, color: C.green, letterSpacing: '0.1em' }}>
                APPROVE EXPRESS · SPLIT
              </div>
              <div style={{ marginTop: 16, fontFamily: FONT.mono, fontSize: 88, fontWeight: 700, color: C.ink, lineHeight: 1 }}>
                $198
              </div>
              <div style={{ marginTop: 16, fontSize: 23, color: C.muted, lineHeight: 1.4 }}>
                Paperline 50 ($158) + Stockroom 50 ($40)
              </div>
              <div style={{ marginTop: 22, display: 'inline-block', padding: '8px 16px', borderRadius: 8, background: C.greenSoft, color: C.green, fontFamily: FONT.mono, fontSize: 16, fontWeight: 700 }}>
                100 units · Thursday ✓
              </div>
            </div>

            {/* Center: $112 difference */}
            <div style={{ textAlign: 'center', padding: '26px 18px', borderRadius: 16, background: C.dark, color: '#FFFFFF', boxShadow: '0 20px 44px rgba(20,20,20,0.2)' }}>
              <div style={{ fontFamily: FONT.mono, fontSize: 13, color: '#8AE3B2', letterSpacing: '0.12em' }}>DIFFERENCE</div>
              <div style={{ marginTop: 8, fontFamily: FONT.mono, fontSize: 58, fontWeight: 700, color: '#FFFFFF', lineHeight: 1 }}>$112</div>
              <div style={{ marginTop: 8, fontFamily: FONT.sans, fontSize: 17, color: 'rgba(255,255,255,0.75)' }}>36.1% lower</div>
            </div>

            {/* Right: Reject Express -> $310 */}
            <div
              style={{
                padding: '44px 40px',
                borderRadius: 20,
                background: '#FFFFFF',
                border: `1.5px solid ${C.borderStrong}`,
                boxShadow: '0 20px 44px rgba(20,20,20,0.06)',
              }}
            >
              <div style={{ fontFamily: FONT.mono, fontSize: 15, fontWeight: 700, color: C.muted, letterSpacing: '0.1em' }}>
                REJECT EXPRESS · BUNDLE
              </div>
              <div style={{ marginTop: 16, fontFamily: FONT.mono, fontSize: 88, fontWeight: 700, color: C.ink, lineHeight: 1 }}>
                $310
              </div>
              <div style={{ marginTop: 16, fontSize: 23, color: C.muted, lineHeight: 1.4 }}>
                Paperline full 100-unit bundle
              </div>
              <div style={{ marginTop: 22, display: 'inline-block', padding: '8px 16px', borderRadius: 8, background: C.greenSoft, color: C.green, fontFamily: FONT.mono, fontSize: 16, fontWeight: 700 }}>
                100 units · Thursday ✓
              </div>
            </div>
          </div>
        </AbsoluteFill>
      )}
    </SoftFade>
  );
};

// 01:15–01:24.3 (frames 2250–2529): Return to full board, highlight 3 places (quotes -> approval -> plan)
export const Shot08TeamSummary: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const s1 = f >= 18;
  const s2 = f >= 92;
  const s3 = f >= 164;

  return (
    <SoftFade dur={dur} inFrames={6} outFrames={6}>
      <IvoryGround />
      <AbsoluteFill style={{ padding: '36px 64px 92px', display: 'flex', flexDirection: 'column', gap: 22 }}>
        {/* Quiet 3-pillar question strip */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 18 }}>
          {[
            { num: '01', title: 'Supplier quotes', sub: 'What’s available & when it arrives', active: s1, col: C.cobalt },
            { num: '02', title: 'Approval decision', sub: 'Only the fee over limit pauses', active: s2, col: C.vermilion },
            { num: '03', title: 'Recommended plan', sub: 'What each Thursday choice costs', active: s3, col: C.green },
          ].map((p) => (
            <div
              key={p.num}
              style={{
                padding: '16px 22px',
                borderRadius: 14,
                background: '#FFFFFF',
                border: `2px solid ${p.active ? p.col : C.border}`,
                boxShadow: p.active ? '0 14px 32px rgba(20,20,20,0.08)' : 'none',
                opacity: p.active ? 1 : 0.45,
              }}
            >
              <div style={{ fontFamily: FONT.mono, fontSize: 13, fontWeight: 700, color: p.col }}>
                {p.num} · {p.title.toUpperCase()}
              </div>
              <div style={{ marginTop: 4, fontSize: 20, fontWeight: 600, color: C.ink }}>{p.sub}</div>
            </div>
          ))}
        </div>

        {/* Receipt + Approval board together — full uncropped views! */}
        <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 22, minHeight: 0, alignItems: 'center' }}>
          <div style={{ height: '100%', borderRadius: 16, overflow: 'hidden', border: `2px solid ${s2 ? C.vermilion : C.border}`, background: C.ivory, boxShadow: '0 20px 48px rgba(20,20,20,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 8 }}>
            <Img src={staticFile('assets/ui/alert.png')} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
          </div>
          <div style={{ height: '100%', borderRadius: 16, overflow: 'hidden', border: `2px solid ${s3 ? C.green : C.border}`, background: C.ivory, boxShadow: '0 20px 48px rgba(20,20,20,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 8 }}>
            <Img src={staticFile('assets/ui/result-198.png')} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
          </div>
        </div>
      </AbsoluteFill>
    </SoftFade>
  );
};

// 01:24.3–01:28 (frames 2529–2640): Calm held end card (no unverified public URL)
export const Shot09EndCard: React.FC<{ dur: number }> = ({ dur }) => {
  const f = useCurrentFrame();
  const inP = easeOut(f, 0, 14, 0, 1);

  return (
    <SoftFade dur={dur} inFrames={6} outFrames={0}>
      <IvoryGround />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', paddingBottom: 42, opacity: inP, transform: `translateY(${(1 - inP) * 16}px)` }}>
        <PitStopMark size={92} />
        <div style={{ marginTop: 22, fontFamily: FONT.sans, fontSize: 82, fontWeight: 700, letterSpacing: '0.08em', color: C.dark }}>
          PITSTOP
        </div>
        <div style={{ marginTop: 18, fontFamily: FONT.serif, fontSize: 48, color: C.cobalt }}>
          Try the interactive demo
        </div>
        <div style={{ marginTop: 34, padding: '12px 26px', borderRadius: 999, background: '#FFFFFF', border: `1.5px solid ${C.borderStrong}`, fontFamily: FONT.mono, fontSize: 18, fontWeight: 600, color: C.muted, letterSpacing: '0.06em' }}>
          Built with Convex + Anchor Browser
        </div>
      </AbsoluteFill>
    </SoftFade>
  );
};
