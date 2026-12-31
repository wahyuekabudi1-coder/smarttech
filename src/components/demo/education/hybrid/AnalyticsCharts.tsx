import React from 'react';

interface TrendPoint {
  label: string;
  score: number;
}

export const ScoreTrendChart: React.FC<{ points: TrendPoint[]; title?: string }> = ({
  points,
  title = 'Tren Nilai Ujian & Latihan',
}) => {
  const safePoints = points.length >= 2 ? points : [{ label: 'Awal', score: 70 }, ...points];
  const width = 520;
  const height = 190;
  const padX = 36;
  const padY = 24;
  const chartW = width - padX * 2;
  const chartH = height - padY * 2;

  const toX = (i: number) =>
    padX + (safePoints.length === 1 ? chartW / 2 : (i / (safePoints.length - 1)) * chartW);
  const toY = (v: number) => padY + chartH - (Math.min(100, Math.max(0, v)) / 100) * chartH;

  const linePath = safePoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(p.score).toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${toX(safePoints.length - 1).toFixed(1)} ${(padY + chartH).toFixed(1)} L ${toX(0).toFixed(1)} ${(padY + chartH).toFixed(1)} Z`;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        <span className="text-xs text-slate-500 tabular-nums">Skala 0–100</span>
      </div>
      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[300px] h-auto" role="img" aria-label={title}>
          {[0, 25, 50, 75, 100].map((tick) => {
            const y = toY(tick);
            return (
              <g key={tick}>
                <line
                  x1={padX}
                  x2={width - padX}
                  y1={y}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeDasharray={tick === 0 ? undefined : '4 4'}
                />
                <text
                  x={padX - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 text-[10px] font-mono"
                >
                  {tick}
                </text>
              </g>
            );
          })}
          <path d={areaPath} fill="#1D4ED8" fillOpacity="0.08" />
          <path d={linePath} fill="none" stroke="#1D4ED8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          {safePoints.map((p, i) => (
            <g key={`${p.label}-${i}`}>
              <circle cx={toX(i)} cy={toY(p.score)} r="4.5" fill="#FFFFFF" stroke="#1D4ED8" strokeWidth="2.5" />
              <text
                x={toX(i)}
                y={toY(p.score) - 10}
                textAnchor="middle"
                className="fill-slate-900 text-[10px] font-bold font-mono"
              >
                {p.score}
              </text>
              <text
                x={toX(i)}
                y={height - 4}
                textAnchor="middle"
                className="fill-slate-500 text-[10px]"
              >
                {p.label}
              </text>
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
};

export const SubjectMasteryBars: React.FC<{
  items: Array<{ subject: string; score: number; status: string }>;
  title?: string;
}> = ({ items, title = 'Penguasaan per Mata Pelajaran' }) => (
  <div className="space-y-3">
    <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
    <div className="space-y-3">
      {items.map((item) => {
        const barColor =
          item.score >= 85
            ? 'bg-emerald-600'
            : item.score >= 70
              ? 'bg-blue-700'
              : 'bg-amber-500';
        const textColor =
          item.score >= 85
            ? 'text-emerald-700'
            : item.score >= 70
              ? 'text-blue-700'
              : 'text-amber-700';
        return (
          <div key={item.subject} className="space-y-1">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="font-medium text-slate-800 truncate">{item.subject}</span>
              <span className="tabular-nums whitespace-nowrap">
                <strong className="text-slate-900">{item.score}%</strong>
                <span className={`ml-2 font-medium ${textColor}`}>{item.status}</span>
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                style={{ width: `${Math.min(100, Math.max(0, item.score))}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  </div>
);

export const AttendanceSummaryBar: React.FC<{
  present: number;
  late: number;
  excused: number;
  absent: number;
}> = ({ present, late, excused, absent }) => {
  const total = Math.max(1, present + late + excused + absent);
  const segments = [
    { label: 'Hadir', count: present, color: 'bg-emerald-600', text: 'text-emerald-700' },
    { label: 'Terlambat', count: late, color: 'bg-amber-500', text: 'text-amber-700' },
    { label: 'Izin', count: excused, color: 'bg-blue-600', text: 'text-blue-700' },
    { label: 'Tidak Hadir', count: absent, color: 'bg-rose-600', text: 'text-rose-700' },
  ];
  return (
    <div className="space-y-3">
      <div className="flex h-2.5 w-full rounded-full overflow-hidden bg-slate-100">
        {segments.map(
          (s) =>
            s.count > 0 && (
              <div
                key={s.label}
                className={s.color}
                style={{ width: `${(s.count / total) * 100}%` }}
              />
            )
        )}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        {segments.map((s) => (
          <div key={s.label} className="space-y-0.5">
            <div className={`font-semibold ${s.text}`}>{s.label}</div>
            <div className="text-base font-bold text-slate-900 tabular-nums">{s.count}</div>
          </div>
        ))}
      </div>
    </div>
  );
};
