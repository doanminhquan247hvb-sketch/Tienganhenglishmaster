import React from 'react';

export const SEVEN_RAINBOW_STOPS = [
  { name: 'Đỏ', hex: '#ef4444', pct: 14 },
  { name: 'Cam', hex: '#f97316', pct: 28 },
  { name: 'Vàng', hex: '#eab308', pct: 43 },
  { name: 'Lục', hex: '#22c55e', pct: 57 },
  { name: 'Lam', hex: '#3b82f6', pct: 71 },
  { name: 'Chàm', hex: '#4f46e5', pct: 86 },
  { name: 'Tím', hex: '#9333ea', pct: 100 },
] as const;

interface RainbowProgressBarProps {
  percent: number;
  label?: string;
  subLabel?: string;
  showColorStops?: boolean;
  compact?: boolean;
}

export const RainbowProgressBar: React.FC<RainbowProgressBarProps> = ({
  percent,
  label,
  subLabel,
  showColorStops = true,
  compact = false,
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));

  const activeStage =
    SEVEN_RAINBOW_STOPS.find((s) => clamped <= s.pct) || SEVEN_RAINBOW_STOPS[SEVEN_RAINBOW_STOPS.length - 1];

  return (
    <div className="space-y-1.5">
      {(label || subLabel) && (
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="font-black text-slate-800 truncate">{label}</span>
          <span
            className="font-black tabular-nums shrink-0 px-2 py-0.5 rounded-md text-white shadow-2xs"
            style={{
              background:
                clamped > 0
                  ? 'linear-gradient(90deg, #ef4444, #f97316, #eab308, #22c55e, #3b82f6, #4f46e5, #9333ea)'
                  : '#64748b',
            }}
          >
            {clamped}% {subLabel ? `• ${subLabel}` : `(${activeStage.name})`}
          </span>
        </div>
      )}

      {/* 7-Color Rainbow Track */}
      <div
        className={`w-full ${
          compact ? 'h-2.5' : 'h-3.5'
        } rounded-full bg-slate-200/90 border border-slate-300/80 overflow-hidden relative shadow-inner`}
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full rounded-full transition-all duration-500 ease-out relative"
          style={{
            width: `${clamped}%`,
            background:
              'linear-gradient(90deg, #ef4444 0%, #f97316 16.6%, #eab308 33.3%, #22c55e 50%, #3b82f6 66.6%, #4f46e5 83.3%, #9333ea 100%)',
          }}
        />
        {/* 7-segment subtle dividers */}
        <div className="absolute inset-0 grid grid-cols-7 pointer-events-none">
          {SEVEN_RAINBOW_STOPS.map((stop, idx) => (
            <div
              key={stop.name}
              className={idx < 6 ? 'border-r border-white/40 h-full' : 'h-full'}
            />
          ))}
        </div>
      </div>

      {/* 7 sắc cầu vòng milestone chips */}
      {showColorStops && (
        <div className="grid grid-cols-7 gap-1 pt-0.5">
          {SEVEN_RAINBOW_STOPS.map((stop, idx) => {
            const threshold = Math.round(((idx + 1) / 7) * 100);
            const prevThreshold = Math.round((idx / 7) * 100);
            const reached = clamped >= threshold || (clamped > prevThreshold && clamped > 0);
            return (
              <div
                key={stop.name}
                className={`flex items-center justify-center gap-1 rounded-md py-0.5 px-1 text-[9px] font-black border transition-all ${
                  reached
                    ? 'text-white border-transparent shadow-2xs'
                    : 'bg-white text-slate-500 border-slate-200'
                }`}
                style={reached ? { backgroundColor: stop.hex } : undefined}
                title={`Mốc ${stop.name}: ${threshold}%`}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: reached ? '#ffffff' : stop.hex }}
                />
                <span className="truncate">{stop.name}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
