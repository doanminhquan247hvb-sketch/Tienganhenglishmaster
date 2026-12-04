import React, { useEffect, useState } from 'react';
import { ShieldAlert, Lock, RotateCcw, Clock, Ban } from 'lucide-react';
import { AntiCrackLockState } from '../utils/antiCrackGuard';

interface AntiCrackLockOverlayProps {
  lockState: AntiCrackLockState;
  siteCode?: string;
}

function formatRemainingTime(msLeft: number): {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
} {
  const safe = Math.max(0, Math.floor(msLeft / 1000));
  const days = Math.floor(safe / 86400);
  const hours = Math.floor((safe % 86400) / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return { days, hours, minutes, seconds };
}

export const AntiCrackLockOverlay: React.FC<AntiCrackLockOverlayProps> = ({
  lockState,
  siteCode = 'K2000',
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const remainingMs = Math.max(0, lockState.lockedUntil - nowMs);
  const { days, hours, minutes, seconds } = formatRemainingTime(remainingMs);
  const unlockDateStr = new Date(lockState.lockedUntil).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label="Khóa tài khoản vi phạm bản quyền 14 ngày"
      className="fixed inset-0 z-[100050] bg-gradient-to-br from-slate-950 via-rose-950 to-black text-white flex items-center justify-center p-4 sm:p-6 select-none"
    >
      <div className="max-w-xl w-full rounded-3xl bg-slate-900/95 border-2 border-rose-500/80 shadow-2xl p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between gap-3 border-b border-rose-800/60 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-rose-600/20 border border-rose-500 flex items-center justify-center shrink-0">
              <Ban className="w-7 h-7 text-rose-400" />
            </div>
            <div>
              <div className="text-[11px] font-black uppercase tracking-wider text-rose-400">
                BẢO VỆ BẢN QUYỀN SỞ HỮU • {siteCode} (RTM)
              </div>
              <h1 className="text-lg sm:text-xl font-black text-white">
                Tài Khoản Đã Bị Khóa 14 Ngày Do Vi Phạm Crack
              </h1>
            </div>
          </div>
          <Lock className="w-6 h-6 text-rose-400 shrink-0" />
        </div>

        <div className="p-4 rounded-2xl bg-rose-950/70 border border-rose-700/70 space-y-2 text-xs sm:text-sm">
          <div className="font-bold text-rose-200 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
            <span>Lý do khóa vi phạm bản quyền:</span>
          </div>
          <p className="text-rose-100 leading-relaxed font-medium">
            {lockState.reason}
          </p>
        </div>

        <div className="grid grid-cols-4 gap-2.5 text-center tabular-nums">
          {[
            { label: 'Ngày', value: String(days).padStart(2, '0') },
            { label: 'Giờ', value: String(hours).padStart(2, '0') },
            { label: 'Phút', value: String(minutes).padStart(2, '0') },
            { label: 'Giây', value: String(seconds).padStart(2, '0') },
          ].map((box) => (
            <div
              key={box.label}
              className="p-3 rounded-2xl bg-slate-950 border border-rose-500/40 space-y-1"
            >
              <div className="text-2xl sm:text-3xl font-black text-rose-400">{box.value}</div>
              <div className="text-[11px] font-bold text-slate-400 uppercase">{box.label}</div>
            </div>
          ))}
        </div>

        <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700 space-y-2 text-xs text-slate-200">
          <div className="font-bold text-amber-300 flex items-center gap-2">
            <RotateCcw className="w-4 h-4 shrink-0" />
            <span>Đã Reset Toàn Bộ Tài Khoản Vi Phạm Về Điểm Mặc Định:</span>
          </div>
          <ul className="list-disc list-inside space-y-1 text-slate-300">
            <li>Hồ sơ bị đặt lại về mặc định: <strong>ADMIN</strong> • <strong>ELO 1200</strong> • <strong>0 xu vàng</strong>.</li>
            <li>Toàn bộ lịch sử điểm, bài làm, quyền Pro không hợp lệ đã bị hủy bỏ.</li>
            <li className="flex items-center gap-1.5 list-none pt-1 text-sky-300 font-semibold">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>Thời điểm hết hạn khóa (14 ngày): {unlockDateStr}</span>
            </li>
          </ul>
        </div>

        <div className="text-center text-[11px] text-slate-400">
          Hệ thống chống crack &amp; bảo vệ bản quyền sở hữu tự động • Không thể mở khóa trước thời hạn 14 ngày.
        </div>
      </div>
    </div>
  );
};
