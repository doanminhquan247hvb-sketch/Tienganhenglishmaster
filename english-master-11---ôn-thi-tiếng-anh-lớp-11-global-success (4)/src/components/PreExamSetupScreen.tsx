import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Cog,
  FileCheck2,
  HelpCircle,
  Loader2,
  Play,
  ShieldCheck,
  Sparkles,
  ArrowLeft,
} from 'lucide-react';
import { ExamCategoryMode } from '../types';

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
  const [setupPhase, setSetupPhase] = useState<'idle' | 'running' | 'done'>('idle');
  const [progress, setProgress] = useState<number>(0);
  const [activeStepIdx, setActiveStepIdx] = useState<number>(-1);

  useEffect(() => {
    if (setupPhase !== 'running') return;

    setProgress(18);
    setActiveStepIdx(0);

    const t1 = window.setTimeout(() => {
      setProgress(56);
      setActiveStepIdx(1);
    }, 450);

    const t2 = window.setTimeout(() => {
      setProgress(92);
      setActiveStepIdx(2);
    }, 920);

    const t3 = window.setTimeout(() => {
      setProgress(100);
      setSetupPhase('done');
      onSetupComplete();
    }, 1380);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [setupPhase, onSetupComplete]);

  const modeLabel =
    mode === 'multiple_choice'
      ? 'Trắc nghiệm ABCD'
      : mode === 'word_form'
      ? 'Word Form (Từ loại)'
      : mode === 'tenses'
      ? 'Chia thì động từ'
      : 'Đề tổng hợp';

  return (
    <div className="min-h-[calc(100vh-56px)] bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 flex items-center justify-center p-4 sm:p-6">
      <div className="max-w-2xl w-full bg-white rounded-3xl shadow-2xl border border-indigo-200/80 overflow-hidden">
        {/* Top Windows / Exam Setup Header */}
        <div className="bg-gradient-to-r from-indigo-700 via-indigo-600 to-sky-600 px-6 py-5 text-white">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 border border-white/30 text-xs font-black tracking-wide">
              <Cog className={`w-3.5 h-3.5 ${setupPhase === 'running' ? 'animate-spin' : ''}`} />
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

          {/* Pre-exam Setup Status Box */}
          <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-black text-slate-900">
                {setupPhase === 'running' ? (
                  <Loader2 className="w-4 h-4 text-indigo-600 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4 text-amber-500" />
                )}
                <span>
                  {setupPhase === 'idle'
                    ? 'Trạng thái: Chờ nhấn "Setup đang chạy" để bắt đầu kiểm tra'
                    : 'Trạng thái: Setup đang chạy... Đang nạp đề thi vào phòng kiểm tra'}
                </span>
              </div>
              <span className="text-xs font-black text-indigo-700">{progress}%</span>
            </div>

            {/* Progress Bar */}
            <div className="w-full h-3 rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-indigo-600 via-sky-500 to-emerald-500 transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>

            {/* Checklist Steps */}
            <div className="space-y-2 pt-1">
              {SETUP_STEPS.map((label, idx) => {
                const isDone = setupPhase === 'done' || activeStepIdx > idx;
                const isCurrent = setupPhase === 'running' && activeStepIdx === idx;
                return (
                  <div
                    key={label}
                    className={`flex items-center gap-2.5 text-xs font-semibold px-3 py-2 rounded-xl border transition-colors ${
                      isDone
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : isCurrent
                        ? 'bg-indigo-50 border-indigo-300 text-indigo-900'
                        : 'bg-white border-slate-200 text-slate-500'
                    }`}
                  >
                    {isDone ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : isCurrent ? (
                      <Loader2 className="w-4 h-4 text-indigo-600 animate-spin shrink-0" />
                    ) : (
                      <span className="w-4 h-4 rounded-full border-2 border-slate-300 inline-block shrink-0" />
                    )}
                    <span>{label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 pt-1">
            <button
              type="button"
              disabled={setupPhase === 'running'}
              onClick={onCancel}
              className="w-full sm:w-auto px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Quay lại</span>
            </button>

            <button
              type="button"
              disabled={setupPhase !== 'idle'}
              onClick={() => setSetupPhase('running')}
              className="w-full sm:flex-1 py-3.5 px-6 rounded-xl bg-gradient-to-r from-indigo-600 via-blue-600 to-emerald-600 hover:from-indigo-700 hover:to-emerald-700 disabled:opacity-80 text-white font-black text-sm shadow-lg shadow-indigo-500/25 transition-all flex items-center justify-center gap-2"
            >
              {setupPhase === 'running' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Setup đang chạy... Đang vào bài kiểm tra</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-white" />
                  <span>Setup đang chạy — Bắt đầu kiểm tra</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
