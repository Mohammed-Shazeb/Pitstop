import { Img, staticFile } from 'remotion';
import { COLORS } from '../timing';

export type Crop = { x: number; y: number; w: number; h: number };

function CaptureSlice({
  src,
  crop,
  width,
  height,
}: {
  src: string;
  crop: Crop;
  width: number;
  height: number;
}) {
  const scale = Math.min(width / crop.w, height / crop.h);
  return (
    <div style={{ position: 'relative', width, height, overflow: 'hidden', background: COLORS.card }}>
      <Img
        src={staticFile(src)}
        style={{
          position: 'absolute',
          width: 1920 * scale,
          height: 1080 * scale,
          left: -crop.x * scale,
          top: -crop.y * scale,
          maxWidth: 'none',
        }}
      />
    </div>
  );
}

export function ProductShot({
  src,
  crop,
  cursor,
  label,
}: {
  src: string;
  crop: Crop;
  cursor?: { x: number; y: number; visible: number };
  label?: string;
}) {
  const scale = Math.min(1760 / crop.w, 820 / crop.h);
  const viewW = crop.w * scale;
  const viewH = crop.h * scale;

  const left = (1920 - viewW) / 2;

  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <div
        style={{
          position: 'absolute',
          left,
          top: 22,
          border: `1px solid ${COLORS.line}`,
          background: COLORS.card,
        }}
      >
        <CaptureSlice src={src} crop={{ x: 188, y: 4, w: 560, h: 50 }} width={Math.min(viewW, 820)} height={64} />
      </div>
      <div
        style={{
          position: 'absolute',
          left,
          top: 100,
          width: viewW,
          height: viewH,
          overflow: 'hidden',
          border: `1px solid ${COLORS.line}`,
          background: COLORS.card,
        }}
      >
        <Img
          src={staticFile(src)}
          style={{
            position: 'absolute',
            width: 1920 * scale,
            height: 1080 * scale,
            left: -crop.x * scale,
            top: -crop.y * scale,
            maxWidth: 'none',
          }}
        />
        {cursor && cursor.visible > 0 && (
          <div
            style={{
              position: 'absolute',
              left: (cursor.x - crop.x) * scale,
              top: (cursor.y - crop.y) * scale,
              opacity: cursor.visible,
            }}
          >
            <svg viewBox="0 0 24 24" width="32" height="32">
              <path d="M4 2 L4 20 L9 15 L13 22 L16 21 L12 14 L20 14 Z" fill="#141414" stroke="#fff" strokeWidth="1.2" />
            </svg>
          </div>
        )}
      </div>
      {label && (
        <div
          style={{
            position: 'absolute',
            left: 80,
            bottom: 128,
            background: COLORS.ink,
            color: '#fff',
            fontFamily: 'Instrument Sans',
            fontSize: 28,
            padding: '12px 16px',
          }}
        >
          {label}
        </div>
      )}
    </div>
  );
}
