import { COLORS } from '../timing';

export function SupplierCard({
  name,
  line,
  note,
  accent,
  dimmed = false,
  offsetY = 0,
}: {
  name: string;
  line: string;
  note: string;
  accent: string;
  dimmed?: boolean;
  offsetY?: number;
}) {
  return (
    <div
      style={{
        width: 520,
        background: COLORS.card,
        border: `1px solid ${dimmed ? COLORS.line : accent}`,
        padding: '28px 30px 32px',
        transform: `translateY(${offsetY}px)`,
        opacity: dimmed ? 0.45 : 1,
      }}
    >
      <div style={{ width: 42, height: 4, background: accent, marginBottom: 18 }} />
      <div style={{ fontFamily: 'Instrument Sans', fontSize: 28, color: COLORS.muted }}>{name}</div>
      <div style={{ fontFamily: 'IBM Plex Mono', fontSize: 40, marginTop: 10, color: COLORS.ink }}>{line}</div>
      <div style={{ fontFamily: 'Instrument Sans', fontSize: 26, marginTop: 12, color: accent }}>{note}</div>
    </div>
  );
}
