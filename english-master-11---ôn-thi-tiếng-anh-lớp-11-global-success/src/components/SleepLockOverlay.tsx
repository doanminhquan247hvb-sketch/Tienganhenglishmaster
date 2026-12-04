import React, { useEffect, useState } from 'react';
import { Moon, Lock, Clock, Wrench, Calendar, Bell } from 'lucide-react';

export const SLEEP_START_HOUR = 21; // Default 21h00
export const SLEEP_END_HOUR = 6; // Default 06h00
export const MAINTENANCE_ADMIN_EMAIL = 'doanminhquan247hvb@gmail.com';

export interface OperatingScheduleWindow {
  periodId:
    | 'dec_01_15'
    | 'dec_16_23'
    | 'dec_24_28'
    | 'dec_29_31'
    | 'jan_01_07_maintenance'
    | 'jan_08_onward'
    | 'default';
  periodLabel: string;
  openHour: number;
  openMinute: number;
  closeHour: number;
  closeMinute: number;
  openMinutes: number;
  closeMinutes: number;
  hoursLabel: string;
  lockHoursLabel: string;
  isMaintenanceWindow: boolean;
  isMaintenanceLock: boolean;
  hasPostMaintenanceNotice: boolean;
  noticeText: string;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

export function formatMinutesAsHm(totalMinutes: number, separator: ':' | 'h' = ':'): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${pad2(h)}${separator}${pad2(m)}`;
}

export const OPERATING_SCHEDULE_ROWS: Array<{
  period: string;
  hours: string;
  note: string;
}> = [
  {
    period: '01/12/2026 – 15/12/2026',
    hours: '06h00 – 21h00',
    note: 'Giờ cũ • Khóa ngủ 21h00 – 06h00',
  },
  {
    period: '16/12/2026 – 23/12/2026',
    hours: '07h00 – 22h00',
    note: 'Mở lúc 07h00 sáng • Khóa lúc 22h00 tối',
  },
  {
    period: '24/12/2026 – 28/12/2026',
    hours: '06h00 – 22h30',
    note: 'Mở 06h00 sáng • Khóa lúc 22h30 tối',
  },
  {
    period: '29/12/2026 – 31/12/2026',
    hours: '06h00 – 19h00',
    note: 'Mở 06h00 sáng • Khóa sớm lúc 19h00 tối',
  },
  {
    period: '01/01/2027 – 07/01/2027',
    hours: 'Bảo trì Google (Khách & Admin dùng 06h00 – 21h00)',
    note: 'Khách & doanminhquan247hvb@gmail.com dùng bình thường; tài khoản đã đăng nhập Google khác bị khóa bảo trì',
  },
  {
    period: 'Từ 08/01/2027 trở đi',
    hours: '06h00 – 21h00',
    note: 'Mở lại cho toàn bộ người dùng từ 06h00 – 21h00 và có thông báo mới sau',
  },
];

export function isMaintenanceExemptAccount(verifiedGoogleEmail?: string | null): boolean {
  const clean = (verifiedGoogleEmail || '').trim().toLowerCase();
  return !clean || clean === MAINTENANCE_ADMIN_EMAIL;
}

export function getOperatingScheduleForDate(
  date: Date = new Date(),
  verifiedGoogleEmail?: string | null
): OperatingScheduleWindow {
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const ymd = y * 10000 + m * 100 + d;

  const makeWindow = (
    periodId: OperatingScheduleWindow['periodId'],
    periodLabel: string,
    openHour: number,
    openMinute: number,
    closeHour: number,
    closeMinute: number,
    opts?: {
      isMaintenanceWindow?: boolean;
      isMaintenanceLock?: boolean;
      hasPostMaintenanceNotice?: boolean;
      noticeText?: string;
    }
  ): OperatingScheduleWindow => {
    const openMinutes = openHour * 60 + openMinute;
    const closeMinutes = closeHour * 60 + closeMinute;
    return {
      periodId,
      periodLabel,
      openHour,
      openMinute,
      closeHour,
      closeMinute,
      openMinutes,
      closeMinutes,
      hoursLabel: `${formatMinutesAsHm(openMinutes, 'h')} – ${formatMinutesAsHm(closeMinutes, 'h')}`,
      lockHoursLabel: `${formatMinutesAsHm(closeMinutes, 'h')} – ${formatMinutesAsHm(openMinutes, 'h')}`,
      isMaintenanceWindow: Boolean(opts?.isMaintenanceWindow),
      isMaintenanceLock: Boolean(opts?.isMaintenanceLock),
      hasPostMaintenanceNotice: Boolean(opts?.hasPostMaintenanceNotice),
      noticeText: opts?.noticeText || '',
    };
  };

  if (ymd >= 20261201 && ymd <= 20261215) {
    return makeWindow('dec_01_15', '01/12/2026 – 15/12/2026', 6, 0, 21, 0, {
      noticeText: 'Áp dụng giờ cũ: mở 06h00 – 21h00 hàng ngày.',
    });
  }
  if (ymd >= 20261216 && ymd <= 20261223) {
    return makeWindow('dec_16_23', '16/12/2026 – 23/12/2026', 7, 0, 22, 0, {
      noticeText: 'Lịch đặc biệt 16/12 – 23/12/2026: trang web mở từ 07h00 – 22h00.',
    });
  }
  if (ymd >= 20261224 && ymd <= 20261228) {
    return makeWindow('dec_24_28', '24/12/2026 – 28/12/2026', 6, 0, 22, 30, {
      noticeText: 'Lịch Giáng Sinh 24/12 – 28/12/2026: trang web mở từ 06h00 – 22h30.',
    });
  }
  if (ymd >= 20261229 && ymd <= 20261231) {
    return makeWindow('dec_29_31', '29/12/2026 – 31/12/2026', 6, 0, 19, 0, {
      noticeText: 'Lịch cuối năm 29/12 – 31/12/2026: trang web mở từ 06h00 – 19h00.',
    });
  }
  if (ymd >= 20270101 && ymd <= 20270107) {
    const exempt = isMaintenanceExemptAccount(verifiedGoogleEmail);
    return makeWindow('jan_01_07_maintenance', '01/01/2027 – 07/01/2027', 6, 0, 21, 0, {
      isMaintenanceWindow: true,
      isMaintenanceLock: !exempt,
      noticeText: exempt
        ? 'Tuần bảo trì 01/01 – 07/01/2027: Tài khoản khách và doanminhquan247hvb@gmail.com dùng bình thường (06h00 – 21h00); tài khoản đã đăng nhập Google khác đang khóa bảo trì.'
        : 'Tuần bảo trì 01/01 – 07/01/2027: Tài khoản đã đăng nhập Google tạm khóa trang web để bảo trì đến 06h00 ngày 08/01/2027.',
    });
  }
  if (ymd >= 20270108) {
    return makeWindow('jan_08_onward', 'Từ 08/01/2027 trở đi', 6, 0, 21, 0, {
      hasPostMaintenanceNotice: true,
      noticeText:
        'Từ ngày 08/01/2027: Trang web mở cửa bình thường từ 06h00 – 21h00 hàng ngày. Thông báo mới sẽ được cập nhật thêm sau!',
    });
  }

  return makeWindow('default', 'Lịch chuẩn hàng ngày', SLEEP_END_HOUR, 0, SLEEP_START_HOUR, 0, {
    noticeText: 'Khung giờ học chuẩn hàng ngày: 06h00 – 21h00.',
  });
}

export function isWithinSleepHours(
  date: Date = new Date(),
  verifiedGoogleEmail?: string | null
): boolean {
  const schedule = getOperatingScheduleForDate(date, verifiedGoogleEmail);
  if (schedule.isMaintenanceLock) {
    return true;
  }
  const nowMinutes = date.getHours() * 60 + date.getMinutes();
  return nowMinutes < schedule.openMinutes || nowMinutes >= schedule.closeMinutes;
}

export function getSleepLockTimingInfo(
  now: Date = new Date(),
  verifiedGoogleEmail?: string | null
): {
  isLocked: boolean;
  lockReason: 'open' | 'sleep' | 'maintenance';
  currentTimeStr: string;
  currentDateStr: string;
  countdownStr: string;
  targetLabel: string;
  schedule: OperatingScheduleWindow;
} {
  const schedule = getOperatingScheduleForDate(now, verifiedGoogleEmail);
  const currentTimeStr = `${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())}`;
  const currentDateStr = `${pad2(now.getDate())}/${pad2(now.getMonth() + 1)}/${now.getFullYear()}`;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  let isLocked = false;
  let lockReason: 'open' | 'sleep' | 'maintenance' = 'open';
  const target = new Date(now);
  let targetLabel = '';

  if (schedule.isMaintenanceLock) {
    isLocked = true;
    lockReason = 'maintenance';
    target.setFullYear(2027, 0, 8);
    target.setHours(6, 0, 0, 0);
    targetLabel = 'Mở lại lúc 06:00 sáng ngày 08/01/2027';
  } else if (nowMinutes >= schedule.openMinutes && nowMinutes < schedule.closeMinutes) {
    isLocked = false;
    lockReason = 'open';
    target.setHours(schedule.closeHour, schedule.closeMinute, 0, 0);
    targetLabel = `Khóa đi ngủ lúc ${formatMinutesAsHm(schedule.closeMinutes, 'h')}`;
  } else if (nowMinutes < schedule.openMinutes) {
    isLocked = true;
    lockReason = 'sleep';
    target.setHours(schedule.openHour, schedule.openMinute, 0, 0);
    targetLabel = `Mở lại lúc ${formatMinutesAsHm(schedule.openMinutes, 'h')} sáng hôm nay`;
  } else {
    isLocked = true;
    lockReason = 'sleep';
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowSchedule = getOperatingScheduleForDate(tomorrow, verifiedGoogleEmail);

    if (tomorrowSchedule.isMaintenanceLock) {
      lockReason = 'maintenance';
      target.setFullYear(2027, 0, 8);
      target.setHours(6, 0, 0, 0);
      targetLabel = 'Mở lại lúc 06:00 sáng ngày 08/01/2027 (Bảo trì tài khoản Google)';
    } else {
      target.setDate(target.getDate() + 1);
      target.setHours(tomorrowSchedule.openHour, tomorrowSchedule.openMinute, 0, 0);
      targetLabel = `Mở lại lúc ${formatMinutesAsHm(tomorrowSchedule.openMinutes, 'h')} sáng ngày mai`;
    }
  }

  const diffMs = Math.max(0, target.getTime() - now.getTime());
  const totalSec = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  return {
    isLocked,
    lockReason,
    currentTimeStr,
    currentDateStr,
    countdownStr: `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`,
    targetLabel,
    schedule,
  };
}

interface SleepLockOverlayProps {
  siteCode?: string;
  versionTag?: string;
  verifiedGoogleEmail?: string | null;
}

export const SleepLockOverlay: React.FC<SleepLockOverlayProps> = ({
  siteCode = 'K2000 (Chính thức)',
  versionTag = '4.0',
  verifiedGoogleEmail = null,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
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
      // Ignore audio pause errors
    }

    const blockKeys = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('keydown', blockKeys, true);
    return () => {
      window.removeEventListener('keydown', blockKeys, true);
    };
  }, []);

  const timing = getSleepLockTimingInfo(now, verifiedGoogleEmail);
  const isMaintenance = timing.lockReason === 'maintenance';

  const swallowAllInteraction = (e: React.SyntheticEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label={
        isMaintenance
          ? 'Khóa trang web để bảo trì từ 01/01 đến 07/01/2027'
          : `Khóa trang web ngoài giờ sử dụng (${timing.schedule.hoursLabel})`
      }
      onClick={swallowAllInteraction}
      onMouseDown={swallowAllInteraction}
      onTouchStart={swallowAllInteraction}
      onContextMenu={swallowAllInteraction}
      className="fixed inset-0 z-[999999] bg-slate-950 text-white flex items-center justify-center p-4 sm:p-6 select-none cursor-not-allowed pointer-events-auto overflow-y-auto"
    >
      {/* Ambient glow */}
      <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-indigo-900/30 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-purple-900/25 blur-3xl pointer-events-none" />

      <div className="relative z-10 max-w-2xl w-full rounded-3xl bg-slate-900/95 border border-indigo-500/30 shadow-2xl p-6 sm:p-8 text-center space-y-5 pointer-events-none my-auto">
        <div className="flex items-center justify-center gap-3">
          <div className="w-14 h-14 rounded-2xl bg-indigo-950 border border-indigo-400/30 flex items-center justify-center shadow-inner">
            {isMaintenance ? (
              <Wrench className="w-7 h-7 text-amber-300" />
            ) : (
              <Moon className="w-7 h-7 text-amber-300" />
            )}
          </div>
          <div className="w-14 h-14 rounded-2xl bg-rose-950/70 border border-rose-500/30 flex items-center justify-center shadow-inner">
            <Lock className="w-7 h-7 text-rose-400" />
          </div>
        </div>

        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/15 border border-rose-400/30 text-rose-300 text-xs font-black uppercase tracking-wider">
            <span>
              {isMaintenance
                ? 'Khóa bảo trì hệ thống • 01/01/2027 – 07/01/2027'
                : `Giờ mở khóa (${timing.schedule.periodLabel}): ${timing.schedule.hoursLabel}`}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
            {isMaintenance
              ? 'Trang web đang khóa bảo trì cho tài khoản Google'
              : 'Trang web đã khóa ngoài giờ sử dụng'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            {isMaintenance ? (
              <>
                Từ <strong className="text-amber-300">01/01/2027 – 07/01/2027</strong>, tài khoản{' '}
                <strong className="text-emerald-300">Khách</strong> và{' '}
                <strong className="text-emerald-300">{MAINTENANCE_ADMIN_EMAIL}</strong> sử dụng bình thường; các tài khoản đã đăng nhập Google (
                <strong className="text-sky-300">{verifiedGoogleEmail}</strong>) tạm khóa để bảo trì. Hệ thống sẽ mở lại bình thường từ{' '}
                <strong className="text-emerald-300">06h00 ngày 08/01/2027</strong> (kèm thông báo mới sau).
              </>
            ) : (
              <>
                Trong giai đoạn <strong className="text-sky-300">{timing.schedule.periodLabel}</strong>, trang web chỉ mở sử dụng từ{' '}
                <strong className="text-amber-300">{timing.schedule.hoursLabel}</strong>.{' '}
                <strong className="text-rose-300">Mọi thao tác bấm/chạm lúc này đều không có tác dụng</strong> —{' '}
                <strong className="text-emerald-300">{timing.targetLabel}</strong>.
              </>
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
          <div className="p-4 rounded-2xl bg-slate-950/90 border border-slate-800 space-y-1">
            <div className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-sky-400" />
              <span>Giờ hiện tại trên máy</span>
            </div>
            <div className="text-2xl font-black font-mono text-sky-300">
              {timing.currentTimeStr}
            </div>
            <div className="text-[11px] text-slate-500">{timing.currentDateStr}</div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-950/90 border border-indigo-900/60 space-y-1">
            <div className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5 text-amber-300" />
              <span>{timing.targetLabel}</span>
            </div>
            <div className="text-2xl font-black font-mono text-amber-300">
              {timing.countdownStr}
            </div>
            <div className="text-[11px] text-emerald-400 font-semibold">
              Tự động mở khóa khi đến giờ
            </div>
          </div>
        </div>

        {/* Lịch mở khóa tháng 12/2026 – 01/2027 */}
        <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 text-left space-y-2">
          <div className="text-[11px] font-black text-amber-300 flex items-center gap-1.5 uppercase tracking-wider">
            <Calendar className="w-3.5 h-3.5" />
            <span>Lịch mở khóa trang web từ tháng 12/2026</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
            {OPERATING_SCHEDULE_ROWS.map((row) => (
              <div
                key={row.period}
                className="px-2.5 py-1.5 rounded-xl bg-slate-900/90 border border-slate-800/90 flex items-center justify-between gap-2"
              >
                <span className="text-slate-300 font-semibold">{row.period}</span>
                <span className="text-emerald-300 font-black font-mono text-right">{row.hours}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-800/70 border border-slate-700/80 text-xs text-slate-300 flex flex-wrap items-center justify-between gap-2">
          <span>
            Mã trang web: <strong className="text-white">{siteCode}</strong> • Phiên bản:{' '}
            <strong className="text-amber-300">{versionTag}</strong>
          </span>
          <span className="text-rose-300 font-bold">
            Chế độ khóa cứng • Không có nút bỏ qua
          </span>
        </div>
      </div>
    </div>
  );
};
