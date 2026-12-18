import { cn } from './ui';

export function BarChart({
  labels,
  values,
  className,
  accent = '#1d70e6',
}: {
  labels: string[];
  values: number[];
  className?: string;
  accent?: string;
}) {
  const max = Math.max(1, ...values);
  return (
    <div className={cn('flex h-48 items-end gap-2', className)}>
      {values.map((value, index) => (
        <div key={`${labels[index]}-${index}`} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
          <span className="text-[10px] font-bold text-slate-500">{value}</span>
          <div className="relative flex w-full flex-1 items-end overflow-hidden rounded-lg bg-slate-100">
            <div
              className="w-full rounded-lg transition-all duration-700"
              style={{ height: `${Math.max(5, (value / max) * 100)}%`, backgroundColor: accent }}
            />
          </div>
          <span className="text-[10px] font-semibold text-slate-400">{labels[index]}</span>
        </div>
      ))}
    </div>
  );
}

const severityColors: Record<string, string> = {
  critical: '#e11d48',
  high: '#f97316',
  moderate: '#f59e0b',
  low: '#0d9488',
};

export function DonutChart({
  data,
  size = 150,
  stroke = 18,
  centerLabel,
}: {
  data: { label: string; value: number; key: string }[];
  size?: number;
  stroke?: number;
  centerLabel?: string;
}) {
  const total = Math.max(1, data.reduce((sum, item) => sum + item.value, 0));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  return (
    <div className="flex flex-wrap items-center gap-5">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#eef2f7" strokeWidth={stroke} />
          {data.map((item) => {
            const length = (item.value / total) * circumference;
            const dash = `${length} ${circumference - length}`;
            const currentOffset = offset;
            offset += length;
            return (
              <circle
                key={item.key}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={severityColors[item.key] || '#94a3b8'}
                strokeWidth={stroke}
                strokeDasharray={dash}
                strokeDashoffset={-currentOffset}
                strokeLinecap="butt"
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <div className="text-2xl font-extrabold text-ink">{total}</div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{centerLabel || 'Total'}</div>
          </div>
        </div>
      </div>
      <div className="space-y-2">
        {data.map((item) => (
          <div key={item.key} className="flex items-center gap-2 text-xs">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: severityColors[item.key] || '#94a3b8' }} />
            <span className="font-semibold capitalize text-slate-600">{item.label}</span>
            <span className="ml-auto font-bold text-ink">{item.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function LineChart({
  labels,
  values,
  className,
  accent = '#0d9488',
}: {
  labels: string[];
  values: number[];
  className?: string;
  accent?: string;
}) {
  const width = 520;
  const height = 170;
  const padding = 20;
  const max = Math.max(1, ...values);
  const points = values.map((value, index) => {
    const x = padding + (index / Math.max(1, values.length - 1)) * (width - padding * 2);
    const y = height - padding - (value / max) * (height - padding * 2);
    return [x, y] as const;
  });
  const path = points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point[0]} ${point[1]}`).join(' ');
  return (
    <div className={cn('w-full', className)}>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-44 w-full">
        {[0.25, 0.5, 0.75].map((ratio) => (
          <line
            key={ratio}
            x1={padding}
            y1={padding + ratio * (height - padding * 2)}
            x2={width - padding}
            y2={padding + ratio * (height - padding * 2)}
            stroke="#eef2f7"
            strokeWidth="1"
          />
        ))}
        <path d={path} fill="none" stroke={accent} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        {points.map((point, index) => (
          <circle key={index} cx={point[0]} cy={point[1]} r="4" fill="white" stroke={accent} strokeWidth="2" />
        ))}
      </svg>
      <div className="flex justify-between px-2 text-[10px] font-semibold text-slate-400">
        {labels.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
    </div>
  );
}
