import React, { useState } from 'react';
import {
  X,
  Sliders,
  Zap,
  Award,
  CheckCircle2,
  Info,
  TrendingUp,
  TrendingDown,
  Sparkles,
  BarChart2,
} from 'lucide-react';
import { CefrLevel } from '../types';
import {
  CEFR_ELO_TABLES,
  CEFR_ELO_RANGES,
  calculateCefrEloDelta,
} from '../utils/elo';

interface CefrEloCalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CefrEloCalculatorModal: React.FC<CefrEloCalculatorModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [selectedLevel, setSelectedLevel] = useState<CefrLevel>('C1');
  const [examScore, setExamScore] = useState<number>(9.5);
  const [activeTab, setActiveTab] = useState<'single' | 'matrix'>('matrix');

  if (!isOpen) return null;

  const levels: CefrLevel[] = ['B1', 'B1+', 'B2', 'B2+', 'C1', 'C1+'];

  // Current calculated ELO delta
  const eloDelta = calculateCefrEloDelta(selectedLevel, examScore);

  // Active table intervals for selected level
  const activeTable = CEFR_ELO_TABLES[selectedLevel];

  // Matched interval for highlighting
  const matchedInterval =
    activeTable.find((row) => examScore <= row.maxScore) ||
    activeTable[activeTable.length - 1];

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto animate-fade-in">
      <div className="bg-white rounded-3xl max-w-4xl w-full p-5 sm:p-8 shadow-2xl border border-indigo-100 space-y-6 relative my-auto">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-indigo-600 to-purple-600 text-white flex items-center justify-center shadow-lg shadow-indigo-200 shrink-0">
            <Sliders className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg sm:text-xl font-black text-slate-900">
                Thang Điểm & Công Cụ Quy Đổi ELO Theo CEFR
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold text-[10px] border border-amber-200">
                Chuyên sâu CodeFlying
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Tra cứu và tính toán số điểm ELO cộng/trừ theo từng khoảng điểm thi (0–10) cho các cấp độ CEFR.
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center justify-between gap-2 bg-slate-100 p-1.5 rounded-2xl">
          <button
            type="button"
            onClick={() => setActiveTab('single')}
            className={`flex-1 py-2 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 ${
              activeTab === 'single'
                ? 'bg-white text-indigo-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sliders className="w-4 h-4" />
            <span>Thanh Kéo & Quy Đổi Chi Tiết</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('matrix')}
            className={`flex-1 py-2 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 ${
              activeTab === 'matrix'
                ? 'bg-white text-indigo-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BarChart2 className="w-4 h-4" />
            <span>Bảng So Sánh Cả 6 Cấp Độ (Tới C1+ 2500 ELO)</span>
          </button>
        </div>

        {activeTab === 'single' ? (
          <div className="space-y-6">
            {/* Step 1: Select CEFR Level */}
            <div className="space-y-2">
              <label className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <Award className="w-4 h-4 text-indigo-600" />
                <span>1. Chọn Mức Trình Độ CEFR (Thang 0 – 2500 ELO)</span>
              </label>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {levels.map((lvl) => {
                  const isSelected = selectedLevel === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setSelectedLevel(lvl)}
                      className={`py-3 px-2 rounded-2xl text-xs font-black border transition-all flex flex-col items-center gap-1 ${
                        isSelected
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-md ring-2 ring-indigo-200 scale-105'
                          : 'bg-slate-50 hover:bg-indigo-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      <span className="text-sm">{lvl}</span>
                      <span
                        className={`text-[9px] font-semibold ${
                          isSelected ? 'text-indigo-100' : 'text-slate-500'
                        }`}
                      >
                        {CEFR_ELO_RANGES[lvl]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Interactive Slider & Numeric Input */}
            <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-4">
              <div className="flex items-center justify-between">
                <label className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <Sliders className="w-4 h-4 text-purple-600" />
                  <span>2. Chọn Điểm Thi (Thang Điểm 0 – 10)</span>
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500 font-bold">Điểm số:</span>
                  <input
                    type="number"
                    min="0"
                    max="10"
                    step="0.1"
                    value={examScore}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      if (!isNaN(val)) {
                        setExamScore(Math.max(0, Math.min(10, val)));
                      }
                    }}
                    className="w-20 p-1.5 rounded-xl border border-indigo-300 font-mono text-center font-black text-sm text-indigo-900 bg-white focus:ring-2 focus:ring-indigo-400 focus:outline-none"
                  />
                  <span className="text-xs font-bold text-slate-400">/ 10</span>
                </div>
              </div>

              <input
                type="range"
                min="0"
                max="10"
                step="0.1"
                value={examScore}
                onChange={(e) => setExamScore(parseFloat(e.target.value))}
                className="w-full h-3 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
              />

              {/* Quick score buttons */}
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 pt-1">
                {[0, 2, 4, 5, 6, 7, 8, 9, 9.5, 10].map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    onClick={() => setExamScore(sc)}
                    className={`px-2 py-1 rounded-lg border transition-all ${
                      examScore === sc
                        ? 'bg-indigo-600 text-white border-indigo-600 font-black'
                        : 'bg-white hover:bg-indigo-50 border-slate-200'
                    }`}
                  >
                    {sc}
                  </button>
                ))}
              </div>
            </div>

            {/* Step 3: Result Display Card */}
            <div className="bg-gradient-to-r from-indigo-900 via-purple-900 to-indigo-950 rounded-2xl p-6 text-white shadow-xl flex flex-col sm:flex-row items-center justify-between gap-6 border border-indigo-800 relative overflow-hidden">
              <div className="space-y-1 text-center sm:text-left">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-amber-300 text-xs font-bold border border-white/20">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    Kết Quả Quy Đổi: {selectedLevel} • {examScore.toFixed(1)} / 10
                  </span>
                </div>
                <h3 className="text-xl font-black">
                  Mức ELO Tương Ứng Nhận Được
                </h3>
                <p className="text-xs text-indigo-200">
                  Khoảng đề xuất cho <strong>{selectedLevel}</strong>, điểm{' '}
                  <strong>{examScore.toFixed(1)}</strong>: Thuộc khoảng [
                  {matchedInterval.label}] (
                  {matchedInterval.minDelta > 0
                    ? `+${matchedInterval.minDelta}`
                    : matchedInterval.minDelta}{' '}
                  đến{' '}
                  {matchedInterval.maxDelta > 0
                    ? `+${matchedInterval.maxDelta}`
                    : matchedInterval.maxDelta}
                  )
                </p>
              </div>

              <div className="flex flex-col items-center shrink-0">
                <div
                  className={`px-6 py-3 rounded-2xl border text-2xl sm:text-3xl font-black font-mono shadow-2xl flex items-center gap-2 ${
                    eloDelta > 0
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                      : eloDelta < 0
                      ? 'bg-rose-500/20 border-rose-400 text-rose-300'
                      : 'bg-slate-500/20 border-slate-400 text-slate-200'
                  }`}
                >
                  {eloDelta > 0 ? (
                    <TrendingUp className="w-7 h-7 text-emerald-400" />
                  ) : eloDelta < 0 ? (
                    <TrendingDown className="w-7 h-7 text-rose-400" />
                  ) : (
                    <Zap className="w-7 h-7 text-slate-400" />
                  )}
                  <span>{eloDelta > 0 ? `+${eloDelta}` : eloDelta} ELO</span>
                </div>
              </div>
            </div>

            {/* Step 4: Active CEFR Level Table */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black uppercase text-slate-800 flex items-center gap-1.5">
                  <BarChart2 className="w-4 h-4 text-indigo-600" />
                  <span>Bảng Thang ELO Đề Xuất Cho {selectedLevel}</span>
                </h4>
                <span className="text-[11px] text-slate-500 font-medium">
                  (Dòng tô sáng xanh lá biểu thị điểm hiện tại)
                </span>
              </div>

              <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-xs bg-white">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-indigo-50/80 text-indigo-950 text-[11px] font-black uppercase border-b border-slate-200">
                      <th className="p-3">Điểm Thi</th>
                      <th className="p-3">Khoảng ELO Quy Đổi</th>
                      <th className="p-3 text-right">Trạng Thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {activeTable.map((row) => {
                      const isMatched = row.label === matchedInterval.label;
                      return (
                        <tr
                          key={row.label}
                          className={`transition-colors ${
                            isMatched
                              ? 'bg-emerald-50 text-emerald-950 font-bold border-l-4 border-l-emerald-500'
                              : 'hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <td className="p-3 font-mono font-bold">
                            {row.label}
                          </td>
                          <td className="p-3 font-mono">
                            {row.minDelta > 0 ? `+${row.minDelta}` : row.minDelta}{' '}
                            đến{' '}
                            {row.maxDelta > 0 ? `+${row.maxDelta}` : row.maxDelta}
                          </td>
                          <td className="p-3 text-right">
                            {isMatched ? (
                              <span className="inline-flex items-center gap-1 text-[10px] bg-emerald-600 text-white px-2.5 py-0.5 rounded-full font-bold shadow-xs">
                                <CheckCircle2 className="w-3 h-3" /> Đang chọn
                              </span>
                            ) : (
                              <span className="text-slate-300 text-[10px]">
                                —
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          /* Matrix View Across All 5 CEFR Levels */
          <div className="space-y-5">
            <div className="flex items-center justify-between bg-slate-50 p-4 rounded-2xl border border-slate-200">
              <span className="text-xs font-black uppercase text-slate-800">
                Điểm Thi Đang Chọn:
              </span>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min="0"
                  max="10"
                  step="0.1"
                  value={examScore}
                  onChange={(e) => setExamScore(parseFloat(e.target.value))}
                  className="w-48 h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                />
                <span className="text-sm font-black font-mono text-indigo-700 bg-white px-3 py-1 rounded-xl border border-indigo-200 shadow-2xs">
                  {examScore.toFixed(1)} / 10
                </span>
              </div>
            </div>

            <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-xs bg-white overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-900 text-white text-[11px] font-black uppercase">
                    <th className="p-3">Khoảng Điểm Thi</th>
                    {levels.map((lvl) => (
                      <th key={lvl} className="p-3 text-center">
                        <div>{lvl}</div>
                        <div className="text-[9px] font-normal text-amber-300 normal-case">
                          {CEFR_ELO_RANGES[lvl]}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {CEFR_ELO_TABLES['B1'].map((_, idx) => {
                    const label = CEFR_ELO_TABLES['B1'][idx].label;
                    const isMatchedRow =
                      examScore <= CEFR_ELO_TABLES['B1'][idx].maxScore &&
                      (idx === 0 || examScore > CEFR_ELO_TABLES['B1'][idx - 1].maxScore);

                    return (
                      <tr
                        key={label}
                        className={`transition-colors ${
                          isMatchedRow
                            ? 'bg-amber-50 font-bold border-l-4 border-l-amber-500'
                            : 'hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <td className="p-3 font-mono font-bold text-slate-900">
                          {label}
                        </td>
                        {levels.map((lvl) => {
                          const row = CEFR_ELO_TABLES[lvl][idx];
                          return (
                            <td key={lvl} className="p-3 text-center font-mono">
                              {row.minDelta > 0
                                ? `+${row.minDelta}`
                                : row.minDelta}{' '}
                              →{' '}
                              {row.maxDelta > 0
                                ? `+${row.maxDelta}`
                                : row.maxDelta}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Note Footer */}
        <div className="bg-indigo-50/70 p-4 rounded-2xl border border-indigo-100 flex items-start gap-3 text-xs text-indigo-950">
          <Info className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Lưu ý:</strong> Đây là thang điểm ELO tự thiết kế chuyên biệt
            cho <strong>CodeFlying</strong>, không phải thang điểm CEFR chính
            thức. Với các khoảng ELO có hai giá trị, hệ thống sử dụng quy tắc
            nội suy mượt theo điểm số thực tế từ 0–10 để tính ELO chính xác nhất.
          </p>
        </div>
      </div>
    </div>
  );
};
