import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Cog,
  FileCheck2,
  HelpCircle,
  Play,
  ShieldCheck,
  ArrowLeft,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ExamCategoryMode } from '../types';
import { ExamMashupController, playExamStartupMashup } from '../utils/examStartupMashup';

interface PreExamSetupScreenProps {
  examTitle: string;
  questionCount: number;
  durationMinutes: number | null;
  configSummary: string;
  examCode?: string;
  mode?: ExamCategoryMode;
  skipElo?: boolean;
  siteLabel: string;
  versionTag: string;
  onSetupComplete: () => void;
  onCancel: () => void;
}

const SETUP_STEPS = [
  'Kiểm tra ngân hàng câu hỏi & chuẩn hóa định dạng bài thi',
  'Trộn ngẫu nhiên câu hỏi và đáp án A, B, C, D chống trùng lặp',
  'Khởi tạo đồng hồ đếm ngược & hệ thống chấm điểm thang 10',
];

export const PreExamSetupScreen: React.FC<PreExamSetupScreenProps> = ({
  examTitle,
  questionCount,
  durationMinutes,
  configSummary,
  examCode,
  mode,
  skipElo,
  siteLabel,
  versionTag,
  onSetupComplete,
  onCancel,
}) => {
  const [setupPhase, setSetupPhase] = useState<'idle' | 'black_setup' | 'done'>('idle');
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isFadingOut, setIsFadingOut] = useState<boolean>(false);

  const mashupRef = useRef<ExamMashupController | null>(null);
  const finishedRef = useRef<boolean>(false);

  // Windows 7 startup bắt đầu thi dài từ 5 - 8 giây tùy độ dài đề
  const setupDurationMs = questionCount >= 60 ? 7800 : questionCount >= 35 ? 6400 : 5400;

  const stopMashup = useCallback(() => {
    if (mashupRef.current) {
      mashupRef.current.stop();
      mashupRef.current = null;
    }
  }, []);

  const finishExamSetup = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    stopMashup();
    setIsFadingOut(true);
    window.setTimeout(() => {
      setSetupPhase('done');
      onSetupComplete();
    }, 260);
  }, [onSetupComplete, stopMashup]);

  // Cleanup mashup audio on unmount
  useEffect(() => {
    return () => {
      stopMashup();
    };
  }, [stopMashup]);

  // Single clean 5-8s timer without chaotic per-frame countdown or progress bars
  useEffect(() => {
    if (setupPhase !== 'black_setup') return;

    const timer = window.setTimeout(() => {
      finishExamSetup();
    }, setupDurationMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [setupPhase, setupDurationMs, finishExamSetup]);

  const handleStartSetup = () => {
    if (setupPhase !== 'idle') return;
    stopMashup();
    mashupRef.current = playExamStartupMashup();
    setIsFadingOut(false);
    setSetupPhase('black_setup');
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    mashupRef.current?.setMuted(nextMuted);
  };

  const modeLabel =
    mode === 'multiple_choice'
      ? 'Trắc nghiệm ABCD'
      : mode === 'word_form'
      ? 'Word Form (Từ loại)'
      : mode === 'tenses'
      ? 'Chia thì động từ'
      : 'Đề tổng hợp';

  // Full-screen Black Setup Screen: pure Startup only (NO seconds counter, NO progress bar, NO Skip button)
  if (setupPhase === 'black_setup' || setupPhase === 'done') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Màn hình đen Setup bài thi"
        className={`fixed inset-0 z-[9999] bg-black text-white flex flex-col items-center justify-between py-10 px-6 select-none transition-opacity duration-300 ${
          isFadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100 animate-fadeIn'
        }`}
      >
        <div className="w-full max-w-4xl flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400 font-mono">
          <span>WINDOWS 7 EXAM GOOD LUCK! • {siteLabel}</span>
          <span>PHIÊN BẢN {versionTag}</span>
        </div>

        <div className="flex flex-col items-center justify-center gap-8 my-auto text-center max-w-xl w-full">
          <div className="flex flex-col items-center gap-4">
            <svg
              viewBox="0 0 120 120"
              className="w-24 h-24 sm:w-28 sm:h-28 drop-shadow-[0_0_24px_rgba(0,173,239,0.4)]"
              aria-label="Windows Logo"
            >
              <polygon points="10,24 54,18 54,57 10,57" fill="#00ADEF" />
              <polygon points="60,17 110,10 110,57 60,57" fill="#00ADEF" />
              <polygon points="10,63 54,63 54,102 10,96" fill="#00ADEF" />
              <polygon points="60,63 110,63 110,110 60,103" fill="#00ADEF" />
            </svg>

            <div className="text-2xl sm:text-4xl tracking-tight flex items-baseline gap-2 flex-wrap justify-center">
              <span className="font-semibold text-[#00ADEF]">Windows 7</span>
              <span className="font-light text-white">Exam Good Luck!</span>
            </div>

            <div className="text-xs sm:text-sm text-zinc-300 font-medium px-4">
              {examTitle}
            </div>
          </div>

          <div className="flex flex-col items-center gap-4 w-full">
            <svg viewBox="0 0 64 64" className="w-11 h-11" aria-label="Đang setup bài thi">
              {[0, 1, 2, 3, 4].map((dotIdx) => (
                <g key={dotIdx}>
                  <circle cx="32" cy="8" r="3.4" fill="#FFFFFF" opacity={1 - dotIdx * 0.14} />
                  <animateTransform
                    attributeName="transform"
                    type="rotate"
                    from="0 32 32"
                    to="360 32 32"
                    dur="1.9s"
                    begin={`${dotIdx * 0.15}s`}
                    repeatCount="indefinite"
                    calcMode="spline"
                    keySplines="0.45 0.05 0.55 0.95"
                    keyTimes="0;1"
                  />
                </g>
              ))}
            </svg>

            <p className="text-sm sm:text-base font-medium text-zinc-100">
              Đang chuẩn bị phòng thi &amp; bắt đầu kiểm tra...
            </p>
          </div>
        </div>

        <div className="w-full max-w-4xl flex items-center justify-start text-xs">
          <button
            type="button"
            onClick={handleToggleMute}
            className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 font-semibold flex items-center gap-2 transition-colors cursor-pointer"
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4 text-rose-400" />
            ) : (
              <Volume2 className="w-4 h-4 text-emerald-400" />
            )}
            <span>{isMuted ? 'Bật âm thanh (Unmute)' : 'Tắt âm thanh (Mute)'}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-56px)] bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 flex items-center justify-center p-4 sm:p-6">
      <div className="max-w-2xl w-full bg-white rounded-3xl shadow-2xl border border-indigo-200/80 overflow-hidden">
        {/* Top Windows / Exam Setup Header */}
        <div className="bg-gradient-to-r from-indigo-700 via-indigo-600 to-sky-600 px-6 py-5 text-white">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 border border-white/30 text-xs font-black tracking-wide">
              <Cog className="w-3.5 h-3.5" />
              <span>Windows 7 Exam Good Luck! • {siteLabel} ({versionTag})</span>
            </span>
            {examCode && (
              <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black">
                Mã đề: {examCode}
              </span>
            )}
          </div>
          <div className="text-[11px] font-bold uppercase tracking-widest text-amber-300 mb-0.5">
            Setup Phòng Thi • Windows 7 Exam Good Luck!
          </div>
          <h1 className="text-xl sm:text-2xl font-black leading-snug">{examTitle}</h1>
          <p className="text-xs text-indigo-100 mt-1 leading-relaxed">{configSummary}</p>
        </div>

        {/* Body */}
        <div className="p-6 sm:p-7 space-y-6">
          {/* Exam Meta Pills */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-100">
              <div className="text-[11px] font-bold text-indigo-600 flex items-center gap-1">
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Số câu hỏi</span>
              </div>
              <div className="text-base font-black text-slate-900 mt-0.5">{questionCount} câu</div>
            </div>
            <div className="p-3 rounded-2xl bg-sky-50 border border-sky-100">
              <div className="text-[11px] font-bold text-sky-600 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                <span>Thời gian</span>
              </div>
              <div className="text-base font-black text-slate-900 mt-0.5">
                {durationMinutes ? `${durationMinutes} phút` : 'Tự do'}
              </div>
            </div>
            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-100">
              <div className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
                <FileCheck2 className="w-3.5 h-3.5" />
                <span>Dạng bài</span>
              </div>
              <div className="text-xs font-black text-slate-900 mt-1">{modeLabel}</div>
            </div>
            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-100">
              <div className="text-[11px] font-bold text-amber-700 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Tính điểm</span>
              </div>
              <div className="text-xs font-black text-slate-900 mt-1">
                {skipElo ? 'Không ELO' : 'Thang 10 + ELO'}
              </div>
            </div>
          </div>

          {/* Pre-exam Setup Checklist */}
          <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-4 sm:p-5 space-y-2.5">
            {SETUP_STEPS.map((label) => (
              <div
                key={label}
                className="flex items-center gap-2.5 text-xs font-semibold px-3 py-2 rounded-xl border bg-white border-slate-200 text-slate-700"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{label}</span>
              </div>
            ))}
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                stopMashup();
                onCancel();
              }}
              className="w-full sm:w-auto px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Quay lại</span>
            </button>

            <button
              type="button"
              onClick={handleStartSetup}
              className="w-full sm:flex-1 py-3.5 px-6 rounded-xl bg-gradient-to-r from-indigo-600 via-blue-600 to-emerald-600 hover:from-indigo-700 hover:to-emerald-700 text-white font-black text-sm shadow-lg shadow-indigo-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-white" />
              <span>Setup đang chạy — Bắt đầu kiểm tra</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
