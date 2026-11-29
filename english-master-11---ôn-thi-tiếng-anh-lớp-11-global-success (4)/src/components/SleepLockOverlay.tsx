import React, { useEffect, useState } from 'react';
import { Moon, Lock, Clock } from 'lucide-react';

export const SLEEP_START_HOUR = 21; // 21h00
export const SLEEP_END_HOUR = 6; // 06h00

export function isWithinSleepHours(date: Date = new Date()): boolean {
  const hour = date.getHours();
  return hour >= SLEEP_START_HOUR || hour < SLEEP_END_HOUR;
}

export function getSleepLockTimingInfo(now: Date = new Date()): {
  isLocked: boolean;
  currentTimeStr: string;
  currentDateStr: string;
  countdownStr: string;
  targetLabel: string;
} {
  const isLocked = isWithinSleepHours(now);
  const pad = (n: number) => String(n).padStart(2, '0');
  const currentTimeStr = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  const currentDateStr = `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()}`;

  const target = new Date(now);
  if (isLocked) {
    if (now.getHours() >= SLEEP_START_HOUR) {
      target.setDate(target.getDate() + 1);
    }
    target.setHours(SLEEP_END_HOUR, 0, 0, 0);
  } else {
    target.setHours(SLEEP_START_HOUR, 0, 0, 0);
  }

  const diffMs = Math.max(0, target.getTime() - now.getTime());
  const totalSec = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  return {
    isLocked,
    currentTimeStr,
    currentDateStr,
    countdownStr: `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`,
    targetLabel: isLocked ? 'Mở lại lúc 06:00 sáng' : 'Khóa đi ngủ lúc 21:00 tối',
  };
}

interface SleepLockOverlayProps {
  siteCode?: string;
  versionTag?: string;
}

export const SleepLockOverlay: React.FC<SleepLockOverlayProps> = ({
  siteCode = 'K1500',
  versionTag = '3.5',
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

  const timing = getSleepLockTimingInfo(now);

  const swallowAllInteraction = (e: React.SyntheticEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label="Khóa trang web đi ngủ sớm từ 21h00 đến 06h00"
      onClick={swallowAllInteraction}
      onMouseDown={swallowAllInteraction}
      onTouchStart={swallowAllInteraction}
      onContextMenu={swallowAllInteraction}
      className="fixed inset-0 z-[999999] bg-slate-950 text-white flex items-center justify-center p-4 sm:p-6 select-none cursor-not-allowed pointer-events-auto overflow-hidden"
    >
      {/* Night sky ambient glow */}
      <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-indigo-900/30 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-purple-900/25 blur-3xl pointer-events-none" />

      <div className="relative z-10 max-w-xl w-full rounded-3xl bg-slate-900/95 border border-indigo-500/30 shadow-2xl p-6 sm:p-10 text-center space-y-6 pointer-events-none">
        <div className="flex items-center justify-center gap-3">
          <div className="w-16 h-16 rounded-2xl bg-indigo-950 border border-indigo-400/30 flex items-center justify-center shadow-inner">
            <Moon className="w-8 h-8 text-amber-300" />
          </div>
          <div className="w-16 h-16 rounded-2xl bg-rose-950/70 border border-rose-500/30 flex items-center justify-center shadow-inner">
            <Lock className="w-8 h-8 text-rose-400" />
          </div>
        </div>

        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/15 border border-rose-400/30 text-rose-300 text-xs font-black uppercase tracking-wider">
            <span>Khung giờ đi ngủ bắt buộc • 21:00 – 06:00 hàng ngày</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
            Trang web đã khóa để bạn đi ngủ sớm
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Từ <strong className="text-amber-300">21h00 tối đến 06h00 sáng</strong> mỗi ngày, toàn bộ tính năng học tập bị khóa hoàn toàn để bảo vệ sức khỏe và giấc ngủ.{' '}
            <strong className="text-rose-300">Mọi thao tác bấm/chạm lúc này đều không có tác dụng</strong> — hệ thống sẽ tự mở lại đúng <strong className="text-emerald-300">06h00 sáng</strong>.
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
              <Moon className="w-3.5 h-3.5 text-amber-300" />
              <span>Đếm ngược đến 06:00 sáng</span>
            </div>
            <div className="text-2xl font-black font-mono text-amber-300">
              {timing.countdownStr}
            </div>
            <div className="text-[11px] text-emerald-400 font-semibold">
              Tự động mở khóa khi đủ giờ
            </div>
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
