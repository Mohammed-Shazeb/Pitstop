import { COLORS } from '../timing';

export function UnitBar({ stockroom, paperline }: { stockroom: number; paperline: number }) {
  return (
    <div style={{ width: 1080 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'IBM Plex Mono', fontSize: 22, color: COLORS.muted }}>
        <span>0</span>
        <span>100 units</span>
      </div>
      <div style={{ display: 'flex', height: 28, marginTop: 8, background: '#E7E8E1', overflow: 'hidden' }}>
        <div style={{ width: `${stockroom * 50}%`, background: COLORS.cobalt }} />
        <div style={{ width: `${paperline * 50}%`, background: COLORS.ink }} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10, fontSize: 22 }}>
        <span style={{ color: COLORS.cobalt }}>Stockroom 50</span>
        <span>Paperline 50</span>
      </div>
    </div>
  );
}
