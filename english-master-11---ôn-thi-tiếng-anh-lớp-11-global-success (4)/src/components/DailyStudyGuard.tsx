import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  Clock,
  Lock,
  Volume2,
  VolumeX,
  Coffee,
  Sparkles,
} from 'lucide-react';

export const DAILY_STUDY_LIMIT_SECONDS = 6 * 3600; // 6 tiếng/ngày (21,600 giây)
const DAILY_STUDY_STORAGE_KEY = 'em_daily_study_guard_v1';

export interface DailyStudyState {
  dateKey: string; // YYYY-MM-DD local date
  elapsedSeconds: number;
  alarmPlayed5h: boolean;
  lastUpdatedAt: string;
}

export interface StudyWarningMilestone {
  stage: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  hourMark: number;
  label: string;
  message: string;
  textColorClass: string;
  badgeText: string;
}

export const SIX_HOUR_WARNING_MILESTONES: StudyWarningMilestone[] = [
  {
    stage: 1,
    hourMark: 1,
    label: '1 tiếng',
    message: 'Bạn chỉ còn 5 tiếng nữa!',
    textColorClass: 'text-yellow-500',
    badgeText: 'Cảnh báo 1/6 (1h)',
  },
  {
    stage: 2,
    hourMark: 2,
    label: '2 tiếng',
    message: 'Bạn chỉ còn 4 tiếng nữa!',
    textColorClass: 'text-orange-500',
    badgeText: 'Cảnh báo 2/6 (2h)',
  },
  {
    stage: 3,
    hourMark: 3,
    label: '3 tiếng',
    message: 'Bạn chỉ còn 3 tiếng nữa!',
    textColorClass: 'text-red-500',
    badgeText: 'Cảnh báo 3/6 (3h)',
  },
  {
    stage: 4,
    hourMark: 4,
    label: '4 tiếng',
    message: 'Bạn chỉ còn 2 tiếng nữa!',
    textColorClass: 'text-red-800',
    badgeText: 'Cảnh báo 4/6 (4h)',
  },
  {
    stage: 5,
    hourMark: 5,
    label: '5 tiếng',
    message: 'Bạn chỉ còn 1 tiếng nữa!',
    textColorClass: 'text-red-900',
    badgeText: 'Cảnh báo 5/6 (5h • Báo động)',
  },
  {
    stage: 6,
    hourMark: 6,
    label: '6 tiếng (Khóa)',
    message:
      'bạn phải nghỉ ngơi, bạn học sẽ giảm khả năng bộ nhớ, hãy giải trí và nghỉ ngơi buồn ngủ đi rồi mai học sau',
    textColorClass: 'text-red-950',
    badgeText: 'Cảnh báo 6/6 (6h • Khóa)',
  },
];

export function getLocalDateKey(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function formatDurationHms(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

export function formatWebsiteClock(now: Date = new Date()): {
  timeStr: string;
  dateStr: string;
  countdownToTomorrowStr: string;
} {
  const pad = (n: number) => String(n).padStart(2, '0');
  const timeStr = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  const dateStr = `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()}`;

  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(0, 0, 0, 0);
  const diffSec = Math.max(0, Math.floor((tomorrow.getTime() - now.getTime()) / 1000));

  return {
    timeStr,
    dateStr,
    countdownToTomorrowStr: formatDurationHms(diffSec),
  };
}

export function getDailyStudyState(now: Date = new Date()): DailyStudyState {
  const todayKey = getLocalDateKey(now);
  try {
    const raw = localStorage.getItem(DAILY_STUDY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DailyStudyState>;
      if (parsed && parsed.dateKey === todayKey && typeof parsed.elapsedSeconds === 'number') {
        return {
          dateKey: todayKey,
          elapsedSeconds: Math.max(0, Math.min(DAILY_STUDY_LIMIT_SECONDS, parsed.elapsedSeconds)),
          alarmPlayed5h: Boolean(parsed.alarmPlayed5h),
          lastUpdatedAt: parsed.lastUpdatedAt || now.toISOString(),
        };
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return {
    dateKey: todayKey,
    elapsedSeconds: 0,
    alarmPlayed5h: false,
    lastUpdatedAt: now.toISOString(),
  };
}

export function saveDailyStudyState(state: DailyStudyState): void {
  try {
    localStorage.setItem(DAILY_STUDY_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage write errors
  }
}

export function getStudyWarningStage(elapsedSeconds: number): 0 | 1 | 2 | 3 | 4 | 5 | 6 {
  if (elapsedSeconds >= 6 * 3600) return 6;
  if (elapsedSeconds >= 5 * 3600) return 5;
  if (elapsedSeconds >= 4 * 3600) return 4;
  if (elapsedSeconds >= 3 * 3600) return 3;
  if (elapsedSeconds >= 2 * 3600) return 2;
  if (elapsedSeconds >= 1 * 3600) return 1;
  return 0;
}

export function getActiveStudyWarning(elapsedSeconds: number): StudyWarningMilestone {
  const stage = getStudyWarningStage(elapsedSeconds);
  if (stage === 0) {
    return {
      stage: 0,
      hourMark: 0,
      label: 'Dưới 1 tiếng',
      message: 'Nhắc nhở 6 tiếng/ngày: Học tập vừa sức, đủ 6 tiếng trang web sẽ tự khóa để bảo vệ trí nhớ.',
      textColorClass: 'text-yellow-500',
      badgeText: 'Theo dõi 6 tiếng/ngày',
    };
  }
  return SIX_HOUR_WARNING_MILESTONES[stage - 1];
}

/**
 * Plays an urgent 3-pulse Web Audio alarm sound when hitting 5h+ study limit.
 * Returns true if audio context started/resumed cleanly, false if autoplay was blocked.
 */
export function playStudyAlarmSound(): boolean {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;

    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
      if (ctx.state === 'suspended') {
        void ctx.close().catch(() => {});
        return false;
      }
    }

    const now = ctx.currentTime;
    const pulses = [0, 0.32, 0.64, 1.05, 1.37];
    pulses.forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(idx % 2 === 0 ? 880 : 660, now + offset);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.18, now + offset + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.25);
    });

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 2000);
    return true;
  } catch {
    return false;
  }
}

interface DailyStudyWarningBannerProps {
  elapsedSeconds: number;
  alarmMuted: boolean;
  isTimerActive?: boolean;
  onToggleMuteAlarm: () => void;
  onReplayAlarm: () => void;
}

export const DailyStudyWarningBanner: React.FC<DailyStudyWarningBannerProps> = ({
  elapsedSeconds,
  alarmMuted,
  isTimerActive = true,
  onToggleMuteAlarm,
  onReplayAlarm,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const stage = getStudyWarningStage(elapsedSeconds);
  const warning = getActiveStudyWarning(elapsedSeconds);
  const clock = formatWebsiteClock(now);
  const remainingSec = Math.max(0, DAILY_STUDY_LIMIT_SECONDS - elapsedSeconds);
  const countdownText = formatDurationHms(remainingSec);

  const stageTheme =
    stage <= 1
      ? {
          wrapper: 'bg-slate-900 border-yellow-400',
          badge: 'bg-yellow-400 text-slate-950',
          countdownBox: 'bg-yellow-400/15 border-yellow-400 text-yellow-400',
          msgColor: 'text-yellow-300',
          statusColor: 'text-yellow-200',
        }
      : stage === 2
      ? {
          wrapper: 'bg-amber-50 border-orange-500',
          badge: 'bg-orange-500 text-white',
          countdownBox: 'bg-orange-100 border-orange-500 text-orange-600',
          msgColor: 'text-orange-600',
          statusColor: 'text-orange-800',
        }
      : stage === 3
      ? {
          wrapper: 'bg-red-50 border-red-500',
          badge: 'bg-red-600 text-white',
          countdownBox: 'bg-red-100 border-red-500 text-red-600',
          msgColor: 'text-red-600',
          statusColor: 'text-red-800',
        }
      : {
          wrapper: 'bg-yellow-50 border-red-800',
          badge: 'bg-red-800 text-yellow-300',
          countdownBox: 'bg-red-100 border-red-800 text-red-900',
          msgColor: 'text-red-900',
          statusColor: 'text-red-950',
        };

  return (
    <div
      className={`border-b-2 px-4 py-2 transition-colors relative z-20 ${stageTheme.wrapper}`}
      role="status"
      aria-live="polite"
    >
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          {/* Real-time 6-hour countdown clock */}
          <div
            className={`inline-flex items-center gap-2 px-3 py-1 rounded-xl border-2 font-mono font-black tracking-wider shadow-xs shrink-0 ${
              stageTheme.countdownBox
            } ${stage >= 5 ? 'animate-pulse' : ''}`}
            title="Đồng hồ đếm ngược thời gian học tối đa 6 giờ/ngày"
          >
            <Clock className="w-4 h-4 shrink-0" />
            <span className="text-[11px] uppercase font-sans font-bold opacity-85">Đếm ngược 6h:</span>
            <span className="text-sm sm:text-base tabular-nums">{countdownText}</span>
          </div>

          <span
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black shrink-0 ${stageTheme.badge}`}
          >
            {stage >= 5 ? (
              <BellRing className="w-3.5 h-3.5 animate-pulse" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5" />
            )}
            <span>{warning.badgeText}</span>
          </span>

          <span className={`font-black text-xs sm:text-sm ${stageTheme.msgColor}`}>
            {warning.message}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span
            className={`px-2 py-0.5 rounded-lg text-[10px] font-black border ${
              isTimerActive
                ? stage <= 1
                  ? 'bg-emerald-950 text-emerald-300 border-emerald-700'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-300'
                : 'bg-slate-200 text-slate-700 border-slate-300'
            }`}
          >
            {isTimerActive ? '● Đang đếm' : '❚❚ Tạm dừng (Rời trang)'}
          </span>

          <span
            className={`px-2.5 py-0.5 rounded-lg font-mono text-[11px] font-bold border ${
              stage <= 1
                ? 'bg-slate-800 text-yellow-300 border-yellow-400/50'
                : 'bg-white text-slate-900 border-slate-300'
            }`}
          >
            Đã học: {formatDurationHms(elapsedSeconds)} / 06:00:00
          </span>

          <span
            className={`px-2.5 py-0.5 rounded-lg font-mono text-[11px] font-black flex items-center gap-1 border ${
              stage >= 5
                ? 'bg-red-900 text-yellow-300 border-red-700'
                : stage <= 1
                ? 'bg-slate-800 text-sky-300 border-slate-700'
                : 'bg-white text-slate-800 border-slate-300'
            }`}
          >
            <Clock className="w-3 h-3" />
            <span>
              Giờ trang web: {clock.timeStr} • {clock.dateStr}
            </span>
          </span>

          {stage >= 5 && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onReplayAlarm}
                className="px-2 py-0.5 rounded-lg bg-red-800 hover:bg-red-900 text-white text-[11px] font-bold flex items-center gap-1"
              >
                <BellRing className="w-3 h-3" />
                <span>Báo động</span>
              </button>
              <button
                type="button"
                onClick={onToggleMuteAlarm}
                className="px-2 py-0.5 rounded-lg bg-white border border-red-300 text-red-900 text-[11px] font-bold flex items-center gap-1"
                title={alarmMuted ? 'Bật lại tiếng báo động' : 'Tắt tạm tiếng báo động'}
              >
                {alarmMuted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface DailyStudyOverviewCardProps {
  elapsedSeconds: number;
}

export const DailyStudyOverviewCard: React.FC<DailyStudyOverviewCardProps> = ({
  elapsedSeconds,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const stage = getStudyWarningStage(elapsedSeconds);
  const clock = formatWebsiteClock(now);
  const progressPct = Math.min(100, Math.round((elapsedSeconds / DAILY_STUDY_LIMIT_SECONDS) * 100));

  return (
    <div className="rounded-3xl bg-yellow-50/90 border-2 border-yellow-400 p-5 sm:p-6 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-yellow-400 text-slate-950 text-xs font-black uppercase">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Hệ Thống Cảnh Báo Học Tập 6 Tiếng / Ngày (6 Mốc Cảnh Báo Vàng)</span>
          </div>
          <h3 className="text-base sm:text-lg font-black text-slate-900">
            Bảo Vệ Trí Nhớ: Tự Động Khóa Trang Web Khi Đạt 6 Tiếng / Ngày
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="px-3 py-1.5 rounded-xl bg-slate-900 text-yellow-300 font-mono font-black flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-yellow-400" />
            <span>
              Thời gian trang web: {clock.timeStr} ({clock.dateStr})
            </span>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-white border border-yellow-400 text-slate-900 font-mono font-black">
            Hôm nay: {formatDurationHms(elapsedSeconds)} / 06:00:00
          </div>
        </div>
      </div>

      {/* Progress bar */}
      <div className="w-full h-3 rounded-full bg-yellow-200/80 overflow-hidden border border-yellow-300">
        <svg
          viewBox="0 0 100 6"
          preserveAspectRatio="none"
          className="w-full h-full block"
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <rect
            x="0"
            y="0"
            width={progressPct}
            height="6"
            className={
              stage >= 4
                ? 'fill-red-800'
                : stage === 3
                ? 'fill-red-500'
                : stage === 2
                ? 'fill-orange-500'
                : 'fill-yellow-500'
            }
          />
        </svg>
      </div>

      {/* 6 Distinct Yellow-Themed Alert Milestones */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
        {SIX_HOUR_WARNING_MILESTONES.map((item) => {
          const isReached = stage >= item.stage;
          const isCurrent = stage === item.stage;
          const cardBg =
            item.stage === 1
              ? 'bg-slate-900 border-yellow-400'
              : 'bg-white border-yellow-400';

          return (
            <div
              key={item.stage}
              className={`p-3 rounded-2xl border-2 transition-all space-y-1 ${cardBg} ${
                isCurrent ? 'ring-2 ring-yellow-500 shadow-md' : isReached ? 'opacity-100' : 'opacity-90'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="px-2 py-0.5 rounded-md bg-yellow-400 text-slate-950 font-black text-[10px] uppercase">
                  {item.badgeText}
                </span>
                <span
                  className={`text-[10px] font-bold ${
                    item.stage === 1 ? 'text-yellow-200' : 'text-slate-500'
                  }`}
                >
                  {isCurrent ? 'Đang kích hoạt' : isReached ? 'Đã qua mốc' : `Mốc ${item.label}`}
                </span>
              </div>

              <div
                className={`font-black leading-snug ${
                  item.stage === 1
                    ? 'text-yellow-400'
                    : item.stage === 2
                    ? 'text-orange-500'
                    : item.stage === 3
                    ? 'text-red-500'
                    : item.stage === 4
                    ? 'text-red-800'
                    : item.stage === 5
                    ? 'text-red-900'
                    : 'text-red-950'
                }`}
              >
                {item.stage === 6
                  ? `"${item.message}"`
                  : item.message}
              </div>

              {item.stage === 5 && (
                <div className="text-[10px] font-bold text-red-800 flex items-center gap-1">
                  <BellRing className="w-3 h-3" />
                  <span>Kèm tiếng báo động + Hiển thị thời gian trang web</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface DailyStudyLockOverlayProps {
  elapsedSeconds: number;
  siteCode?: string;
  versionTag?: string;
}

export const DailyStudyLockOverlay: React.FC<DailyStudyLockOverlayProps> = ({
  elapsedSeconds,
  siteCode = 'K1500',
  versionTag = '3.5',
}) => {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      document.querySelectorAll('audio').forEach((audioEl) => {
        audioEl.pause();
      });
    } catch {
      // Ignore audio cleanup errors
    }

    const blockKeys = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('keydown', blockKeys, true);
    return () => window.removeEventListener('keydown', blockKeys, true);
  }, []);

  const clock = formatWebsiteClock(now);

  const swallowInteraction = (e: React.SyntheticEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label="Khóa trang web sau 6 tiếng học mỗi ngày"
      onClick={swallowInteraction}
      onMouseDown={swallowInteraction}
      onTouchStart={swallowInteraction}
      onContextMenu={swallowInteraction}
      className="fixed inset-0 z-[999998] bg-slate-950 text-white flex items-center justify-center p-4 sm:p-6 select-none cursor-not-allowed pointer-events-auto overflow-hidden"
    >
      <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-red-900/30 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-amber-800/20 blur-3xl pointer-events-none" />

      <div className="relative z-10 max-w-2xl w-full rounded-3xl bg-slate-900/95 border-2 border-yellow-400/60 shadow-2xl p-6 sm:p-10 text-center space-y-6 pointer-events-none">
        <div className="flex items-center justify-center gap-3">
          <div className="w-16 h-16 rounded-2xl bg-yellow-400/15 border border-yellow-400/40 flex items-center justify-center">
            <Coffee className="w-8 h-8 text-yellow-400" />
          </div>
          <div className="w-16 h-16 rounded-2xl bg-red-950 border border-red-500/40 flex items-center justify-center">
            <Lock className="w-8 h-8 text-red-400" />
          </div>
        </div>

        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-yellow-400 text-slate-950 text-xs font-black uppercase tracking-wider">
            <AlertTriangle className="w-4 h-4" />
            <span>Đã đạt giới hạn 6 tiếng/ngày • Tự động khóa trang web</span>
          </div>

          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-yellow-300 leading-snug">
            &ldquo;bạn phải nghỉ ngơi, bạn học sẽ giảm khả năng bộ nhớ, hãy giải trí và nghỉ ngơi buồn ngủ đi rồi mai học sau&rdquo;
          </h1>

          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Hệ thống đã ghi nhận đủ <strong className="text-yellow-300">6 tiếng học tập trong ngày hôm nay</strong>. Để não bộ ghi nhớ hiệu quả và không bị quá tải, mọi thao tác trên trang web tạm thời bị khóa cho đến ngày mai.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-left">
          <div className="p-4 rounded-2xl bg-slate-950/90 border border-slate-800 space-y-1">
            <div className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-yellow-400" />
              <span>Thời gian học hôm nay</span>
            </div>
            <div className="text-xl font-black font-mono text-yellow-400">
              {formatDurationHms(elapsedSeconds)}
            </div>
            <div className="text-[11px] text-red-400 font-bold">Đã đạt 6 tiếng/ngày</div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-950/90 border border-slate-800 space-y-1">
            <div className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-sky-400" />
              <span>Thời gian trang web</span>
            </div>
            <div className="text-xl font-black font-mono text-sky-300">{clock.timeStr}</div>
            <div className="text-[11px] text-slate-400">{clock.dateStr}</div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-950/90 border border-slate-800 space-y-1">
            <div className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-emerald-400" />
              <span>Mở khóa vào ngày mai</span>
            </div>
            <div className="text-xl font-black font-mono text-emerald-300">
              {clock.countdownToTomorrowStr}
            </div>
            <div className="text-[11px] text-emerald-400 font-semibold">Reset lúc 00:00 hôm sau</div>
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-800/70 border border-slate-700/80 text-xs text-slate-300 flex flex-wrap items-center justify-between gap-2">
          <span>
            Mã trang web: <strong className="text-white">{siteCode}</strong> • Phiên bản:{' '}
            <strong className="text-yellow-300">{versionTag}</strong>
          </span>
          <span className="text-red-300 font-bold">
            Khóa bảo vệ trí nhớ • Hẹn gặp bạn ngày mai
          </span>
        </div>
      </div>
    </div>
  );
};
