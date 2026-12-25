import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { Captions } from './components/Captions';
import { EndCard } from './components/EndCard';
import { OrderCard } from './components/OrderCard';
import { ProductShot, type Crop } from './components/ProductShot';
import { DecisionCompare } from './components/DecisionCompare';
import { Receipt } from './components/Receipt';
import { SupplierCard } from './components/SupplierCard';
import { Threshold } from './components/Threshold';
import { UnitBar } from './components/UnitBar';
import { loadBrandFonts } from './fonts';
import { COLORS, COPY, CURSORS, SCENES } from './timing';

loadBrandFonts();

const APPROVAL_CROP: Crop = { x: 230, y: 248, w: 1460, h: 530 };
const CHECKOUT_CROP: Crop = { x: 230, y: 186, w: 1460, h: 590 };
const RESULT_CROP: Crop = { x: 846, y: 748, w: 842, h: 300 };
const BOARD_CROP: Crop = { x: 150, y: 56, w: 1620, h: 960 };
const SETTINGS_CROP: Crop = { x: 1496, y: 0, w: 424, h: 700 };

function CursorMove(frame: number, from: number, to: number, a: { x: number; y: number }, b: { x: number; y: number }) {
  const t = interpolate(frame, [from, to], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

export function PitStopFilm({ captions = true }: { captions?: boolean }) {
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill style={{ background: COLORS.canvas, color: COLORS.ink, fontFamily: 'Instrument Sans' }}>
      {frame < SCENES.quotes.from && <DeadlineScene frame={frame} />}
      {frame >= SCENES.quotes.from && frame < SCENES.decision.from && <QuotesScene frame={frame - SCENES.quotes.from} />}
      {frame >= SCENES.decision.from && frame < SCENES.plan.from && <DecisionScene frame={frame - SCENES.decision.from} />}
      {frame >= SCENES.plan.from && frame < SCENES.reject.from && <PlanScene frame={frame - SCENES.plan.from} />}
      {frame >= SCENES.reject.from && frame < SCENES.why.from && <RejectScene frame={frame - SCENES.reject.from} />}
      {frame >= SCENES.why.from && frame < SCENES.end.from && <WhyScene frame={frame - SCENES.why.from} />}
      {frame >= SCENES.end.from && <EndCard frame={frame - SCENES.end.from} />}
      {captions && frame < 2550 && <Captions />}
    </AbsoluteFill>
  );
}

function DeadlineScene({ frame }: { frame: number }) {
  const quoteIn = interpolate(frame, [150, 168], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ display: 'flex', gap: 36, alignItems: 'stretch' }}>
        <OrderCard frame={frame} />
        <div
          style={{
            width: 520,
            opacity: quoteIn,
            border: `1px dashed ${COLORS.line}`,
            background: 'rgba(255,255,255,0.55)',
            padding: '36px 32px',
          }}
        >
          <div style={{ fontFamily: 'IBM Plex Mono', fontSize: 20, letterSpacing: '0.12em', color: COLORS.muted }}>QUOTE COMPARISON</div>
          <div style={{ marginTop: 28, fontSize: 30, color: COLORS.muted }}>No quotes yet</div>
          <div style={{ marginTop: 18, height: 1, background: COLORS.line }} />
          <div style={{ marginTop: 18, fontSize: 26, color: COLORS.muted }}>Northstar</div>
          <div style={{ marginTop: 12, fontSize: 26, color: COLORS.muted }}>Stockroom</div>
          <div style={{ marginTop: 12, fontSize: 26, color: COLORS.muted }}>Paperline</div>
        </div>
      </div>
    </AbsoluteFill>
  );
}

function QuotesScene({ frame }: { frame: number }) {
  const north = interpolate(frame, [20, 36], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const drop = interpolate(frame, [70, 96], [0, 46], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const stock = interpolate(frame, [120, 150], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const paper = interpolate(frame, [200, 230], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const fee = interpolate(frame, [250, 268], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 80, top: 48 }}>
        <OrderCard frame={200} compact />
      </div>
      <div style={{ position: 'absolute', left: 80, right: 80, top: 250, height: 2, background: COLORS.cobalt }} />
      <div style={{ position: 'absolute', left: 80, top: 214, fontFamily: 'IBM Plex Mono', fontSize: 22, color: COLORS.cobalt }}>
        Thursday deadline
      </div>
      <div style={{ position: 'absolute', left: 80, top: 290, display: 'flex', gap: 28 }}>
        <div style={{ opacity: north }}>
          <SupplierCard name={COPY.northstar.name} line={COPY.northstar.line} note={COPY.northstar.note} accent={COLORS.vermilion} offsetY={drop} dimmed={drop > 20} />
        </div>
        <div style={{ opacity: stock }}>
          <SupplierCard name={COPY.stockroom.name} line={COPY.stockroom.line} note={COPY.stockroom.note} accent={COLORS.cobalt} />
        </div>
        <div style={{ opacity: paper }}>
          <SupplierCard
            name={COPY.paperline.name}
            line={COPY.paperline.line}
            note={fee > 0.5 ? COPY.paperline.note : 'Thursday delivery'}
            accent={fee > 0.5 ? COLORS.vermilion : COLORS.ink}
          />
        </div>
      </div>
      <div style={{ position: 'absolute', left: 420, top: 760, opacity: Math.max(stock, paper) }}>
        <UnitBar stockroom={stock} paperline={paper} />
      </div>
    </AbsoluteFill>
  );
}

function DecisionScene({ frame }: { frame: number }) {
  if (frame < 120) {
    return (
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
        <Threshold frame={frame} />
      </AbsoluteFill>
    );
  }

  const local = frame - 120;
  if (local < 100) {
    const cursor = CursorMove(local, 10, 52, { x: 1180, y: 320 }, CURSORS.takeTheWheel);
    return <ProductShot src="captures/03-approval.png" crop={APPROVAL_CROP} cursor={{ ...cursor, visible: 1 }} label="Take the wheel" />;
  }
  if (local < 190) {
    const onExpress = local >= 150;
    const cursor = onExpress
      ? CursorMove(local, 150, 176, CURSORS.standard, CURSORS.express)
      : CursorMove(local, 108, 140, { x: 640, y: 520 }, CURSORS.standard);
    const src = onExpress ? 'captures/06-express.png' : 'captures/05-standard.png';
    return (
      <ProductShot
        src={src}
        crop={CHECKOUT_CROP}
        cursor={{ ...cursor, visible: 1 }}
        label={onExpress ? 'Express selected · $118' : 'Review the shipping option'}
      />
    );
  }
  const cursor = CursorMove(local, 200, 248, CURSORS.express, CURSORS.confirm);
  const handedBack = local >= 280;
  return (
    <ProductShot
      src={handedBack ? 'captures/07-result-198.png' : 'captures/06-express.png'}
      crop={handedBack ? RESULT_CROP : CHECKOUT_CROP}
      cursor={{ ...cursor, visible: handedBack ? 0 : 1 }}
      label={handedBack ? 'Sample result after handback' : 'Confirm and hand back'}
    />
  );
}

function PlanScene({ frame }: { frame: number }) {
  if (frame < 54) {
    return <ProductShot src="captures/07-result-198.png" crop={RESULT_CROP} label="Sample quote after handback" />;
  }
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
      <Receipt frame={frame - 54} />
    </AbsoluteFill>
  );
}

function RejectScene({ frame }: { frame: number }) {
  if (frame < 180) {
    return <ProductShot src="captures/08-reject-310.png" crop={RESULT_CROP} label="Reject express · sample fallback" />;
  }
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
      <DecisionCompare />
    </AbsoluteFill>
  );
}

function WhyScene({ frame }: { frame: number }) {
  const shots = [
    { until: 80, src: 'captures/03-approval.png', crop: BOARD_CROP, callout: COPY.callouts[0] },
    { until: 160, src: 'captures/03-approval.png', crop: APPROVAL_CROP, callout: COPY.callouts[1] },
    { until: 230, src: 'captures/07-result-198.png', crop: RESULT_CROP, callout: COPY.callouts[2] },
  ];
  const shot = shots.find((item) => frame < item.until) ?? shots[2];
  if (frame >= 230) {
    return <ProductShot src="captures/09-settings.png" crop={SETTINGS_CROP} label="$100 shipping limit" />;
  }
  return <ProductShot src={shot.src} crop={shot.crop} label={shot.callout} />;
}
