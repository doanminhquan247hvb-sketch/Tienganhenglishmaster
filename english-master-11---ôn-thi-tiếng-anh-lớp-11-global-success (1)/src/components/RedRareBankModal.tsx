import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  Flame,
  RefreshCw,
  Search,
  Sparkles,
  X,
  XCircle,
  BookCheck,
  FileText,
} from 'lucide-react';
import { Question } from '../types';
import { exportQuestionsToCSV, exportQuestionsToJSON } from '../services/storage';
import { downloadQuestionsAsWordDocx } from '../utils/wordExporter';
import { getStandardAnswerDisplay } from '../utils/answerFormatter';
import { FormattedText } from './FormattedText';
import { RainbowProgressBar } from './RainbowProgressBar';
import {
  RedRareBankScope,
  getRedRareBankQuestions,
  getStoredRedRareCheckedIds,
  saveStoredRedRareCheckedIds,
} from '../utils/redRareBankProgress';

interface RedRareBankModalProps {
  isOpen: boolean;
  initialTab?: 'check' | 'download';
  onClose: () => void;
  onStartRedRareExam?: () => void;
}

function downloadBlobText(content: string, fileName: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const RedRareBankModal: React.FC<RedRareBankModalProps> = ({
  isOpen,
  initialTab = 'check',
  onClose,
  onStartRedRareExam,
}) => {
  const [activeTab, setActiveTab] = useState<'check' | 'download'>(initialTab);
  const [scope, setScope] = useState<RedRareBankScope>('core_103');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'unchecked' | 'checked' | 'mcq' | 'written'>('all');
  const [visibleCount, setVisibleCount] = useState<number>(20);

  const [checkedIds, setCheckedIds] = useState<string[]>(() => getStoredRedRareCheckedIds());
  const [userInputs, setUserInputs] = useState<Record<string, string>>({});
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [verifiedResults, setVerifiedResults] = useState<Record<string, boolean>>({});

  // Download by % state
  const [exportPercent, setExportPercent] = useState<number>(50);
  const [exportSourceMode, setExportSourceMode] = useState<'percent_slice' | 'checked_only'>('percent_slice');
  const [includeAnswerKey, setIncludeAnswerKey] = useState<boolean>(true);
  const [shuffleExport, setShuffleExport] = useState<boolean>(false);
  const [downloadProgressPct, setDownloadProgressPct] = useState<number>(0);
  const [downloadMessage, setDownloadMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setCheckedIds(getStoredRedRareCheckedIds());
    }
  }, [isOpen, initialTab]);

  const bankQuestions = useMemo(() => getRedRareBankQuestions(scope), [scope]);
  const checkedSet = useMemo(() => new Set(checkedIds), [checkedIds]);

  const checkedInScopeCount = useMemo(
    () => bankQuestions.filter((q) => checkedSet.has(q.id)).length,
    [bankQuestions, checkedSet]
  );

  const scopeProgressPct =
    bankQuestions.length > 0
      ? Math.round((checkedInScopeCount / bankQuestions.length) * 100)
      : 0;

  const filteredQuestions = useMemo(() => {
    const qText = searchTerm.trim().toLowerCase();
    return bankQuestions.filter((q) => {
      const isMcq = Array.isArray(q.options) && q.options.length >= 2;
      if (filterMode === 'checked' && !checkedSet.has(q.id)) return false;
      if (filterMode === 'unchecked' && checkedSet.has(q.id)) return false;
      if (filterMode === 'mcq' && !isMcq) return false;
      if (filterMode === 'written' && isMcq) return false;
      if (!qText) return true;
      return (
        q.question.toLowerCase().includes(qText) ||
        (q.topic || '').toLowerCase().includes(qText) ||
        (q.correctAnswer || '').toLowerCase().includes(qText)
      );
    });
  }, [bankQuestions, searchTerm, filterMode, checkedSet]);

  const markQuestionChecked = (qId: string) => {
    setCheckedIds((prev) => {
      if (prev.includes(qId)) return prev;
      return saveStoredRedRareCheckedIds([...prev, qId]);
    });
  };

  const handleSelectMcqOption = (q: Question, optKey: string) => {
    setUserInputs((prev) => ({ ...prev, [q.id]: optKey }));
    const std = getStandardAnswerDisplay(q);
    const targetLetter = (std.letter || q.correctAnswer || '').trim().toUpperCase();
    const isOk = optKey.toUpperCase() === targetLetter;
    setVerifiedResults((prev) => ({ ...prev, [q.id]: isOk }));
    setRevealedIds((prev) => ({ ...prev, [q.id]: true }));
    markQuestionChecked(q.id);
  };

  const handleCheckWrittenAnswer = (q: Question) => {
    const typed = (userInputs[q.id] || '').trim().toLowerCase();
    const std = getStandardAnswerDisplay(q);
    const candidates = [
      std.wordOnly,
      q.correctAnswer,
      q.expectedTextAnswer || '',
      ...(q.acceptableAnswers || []),
    ]
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    const isOk = typed.length > 0 && candidates.some((c) => c === typed);
    setVerifiedResults((prev) => ({ ...prev, [q.id]: isOk }));
    setRevealedIds((prev) => ({ ...prev, [q.id]: true }));
    markQuestionChecked(q.id);
  };

  const handleRevealOnly = (q: Question) => {
    setRevealedIds((prev) => ({ ...prev, [q.id]: true }));
    markQuestionChecked(q.id);
  };

  const handleMarkVisibleChecked = () => {
    const idsToAdd = filteredQuestions.slice(0, visibleCount).map((q) => q.id);
    const next = saveStoredRedRareCheckedIds([...checkedIds, ...idsToAdd]);
    setCheckedIds(next);
  };

  const handleResetProgress = () => {
    const next = saveStoredRedRareCheckedIds([]);
    setCheckedIds(next);
    setUserInputs({});
    setRevealedIds({});
    setVerifiedResults({});
  };

  const sliceQuestionCount = useMemo(() => {
    if (exportSourceMode === 'checked_only') {
      return checkedInScopeCount;
    }
    return Math.max(1, Math.ceil((Math.max(1, exportPercent) / 100) * bankQuestions.length));
  }, [exportSourceMode, checkedInScopeCount, exportPercent, bankQuestions.length]);

  const getQuestionsForExport = (): Question[] => {
    if (exportSourceMode === 'checked_only') {
      return bankQuestions.filter((q) => checkedSet.has(q.id));
    }
    return bankQuestions.slice(0, sliceQuestionCount);
  };

  const handleDownloadByPercent = (format: 'docx' | 'json' | 'csv') => {
    const subset = getQuestionsForExport();
    if (subset.length === 0) {
      setDownloadMessage('Bạn chưa kiểm tra câu nào trong mục này — hãy chuyển sang chế độ tải theo % ngân hàng!');
      window.setTimeout(() => setDownloadMessage(null), 3500);
      return;
    }

    const effectivePct =
      exportSourceMode === 'checked_only'
        ? scopeProgressPct
        : exportPercent;

    setDownloadProgressPct(25);
    window.setTimeout(() => setDownloadProgressPct(65), 140);
    window.setTimeout(() => {
      setDownloadProgressPct(100);
      const dateStr = new Date().toISOString().slice(0, 10);
      const scopeTag = scope === 'core_103' ? '103Cau' : '210Cau';

      if (format === 'docx') {
        downloadQuestionsAsWordDocx(subset, {
          title: `NGÂN HÀNG ĐỎ HIẾM UNIT 4 (${subset.length} CÂU • TIẾN ĐỘ ${effectivePct}%)`,
          subtitle: `Xuất theo tiến độ ${effectivePct}% từ kho Đỏ Hiếm (${scope === 'core_103' ? '103 câu trọng tâm' : '210 câu Unit 4'}) • K1999.2318 RTM`,
          fileName: `NganHang_DoHiem_Unit4_${scopeTag}_${effectivePct}pct_${dateStr}.docx`,
          shuffleQuestionsAndOptions: shuffleExport,
          includeAnswerKey,
          includeTeachingNotes: includeAnswerKey,
        });
      } else if (format === 'json') {
        downloadBlobText(
          exportQuestionsToJSON(subset),
          `NganHang_DoHiem_Unit4_${scopeTag}_${effectivePct}pct_${dateStr}.json`,
          'application/json;charset=utf-8'
        );
      } else {
        downloadBlobText(
          '\uFEFF' + exportQuestionsToCSV(subset),
          `NganHang_DoHiem_Unit4_${scopeTag}_${effectivePct}pct_${dateStr}.csv`,
          'text/csv;charset=utf-8'
        );
      }

      setDownloadMessage(
        `Đã tải thành công ${subset.length} câu (${effectivePct}% ngân hàng Đỏ Hiếm) định dạng .${format}!`
      );
      window.setTimeout(() => setDownloadMessage(null), 4000);
    }, 320);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl border-2 border-red-400 overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-red-700 via-rose-600 to-orange-600 px-5 sm:px-6 py-4 text-white flex items-start justify-between gap-3 shrink-0">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-white text-red-700 text-[11px] font-black uppercase shadow-xs">
                <Flame className="w-3.5 h-3.5 text-red-600" />
                <span>Đỏ Hiếm • Cháy Rất Rất Là Hiếm</span>
              </span>
              <span className="px-2.5 py-0.5 rounded-md bg-slate-950/40 text-amber-200 text-[11px] font-bold">
                Ngân hàng Unit 4 ({bankQuestions.length} câu)
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-black leading-snug">
              Kiểm Tra Đáp Án &amp; Tải File Ngân Hàng Theo Tiến Độ %
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white transition-colors shrink-0"
            aria-label="Đóng cửa sổ ngân hàng Đỏ Hiếm"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Rainbow 7-color Progress + Scope + Tabs */}
        <div className="px-5 sm:px-6 py-3.5 bg-slate-50 border-b border-slate-200 space-y-3 shrink-0">
          <RainbowProgressBar
            percent={scopeProgressPct}
            label={`Tiến độ 7 sắc cầu vòng • Kho ${scope === 'core_103' ? '103 câu trọng tâm' : '210 câu toàn phần'}`}
            subLabel={`${checkedInScopeCount}/${bankQuestions.length} câu đã kiểm tra`}
          />

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {/* Main Tabs */}
            <div className="inline-flex p-1 rounded-xl bg-slate-200/80 border border-slate-300/70 gap-1">
              <button
                type="button"
                onClick={() => setActiveTab('check')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-black flex items-center gap-1.5 transition-all ${
                  activeTab === 'check'
                    ? 'bg-red-600 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-white'
                }`}
              >
                <BookCheck className="w-3.5 h-3.5" />
                <span>Kiểm Tra Đáp Án ({bankQuestions.length} câu)</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('download')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-black flex items-center gap-1.5 transition-all ${
                  activeTab === 'download'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-white'
                }`}
              >
                <Download className="w-3.5 h-3.5" />
                <span>Tải File Theo Tiến Độ %</span>
              </button>
            </div>

            {/* Scope Toggle + Quick Exam Launch */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setScope('core_103');
                  setVisibleCount(20);
                }}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black border transition-all ${
                  scope === 'core_103'
                    ? 'bg-red-100 text-red-900 border-red-400'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                103 Câu Trọng Tâm
              </button>
              <button
                type="button"
                onClick={() => {
                  setScope('full_210');
                  setVisibleCount(20);
                }}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black border transition-all ${
                  scope === 'full_210'
                    ? 'bg-red-100 text-red-900 border-red-400'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                Full 210 Câu (TN + Tự luận)
              </button>
              {onStartRedRareExam && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onStartRedRareExam();
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-black transition-all"
                >
                  Vào Thi Thử 103 Câu →
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          {activeTab === 'check' ? (
            <>
              {/* Search & Filter Toolbar */}
              <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between bg-slate-50 p-3 rounded-2xl border border-slate-200">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Tìm câu hỏi, từ vựng, chủ điểm hoặc số câu (vd: Question 12)..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-400"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {([
                    { id: 'all', label: 'Tất cả' },
                    { id: 'unchecked', label: 'Chưa k.tra' },
                    { id: 'checked', label: 'Đã k.tra' },
                    { id: 'mcq', label: 'Trắc nghiệm' },
                    { id: 'written', label: 'Tự luận' },
                  ] as const).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFilterMode(f.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all ${
                        filterMode === f.id
                          ? 'bg-red-600 text-white'
                          : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Bulk Progress Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-600 font-semibold">
                  Tìm thấy <strong>{filteredQuestions.length}</strong> câu hỏi • Đã kiểm tra{' '}
                  <strong className="text-red-700">{checkedInScopeCount}/{bankQuestions.length}</strong> câu ({scopeProgressPct}%)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleMarkVisibleChecked}
                    className="px-3 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold text-[11px] flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Đánh dấu đã kiểm tra trang này</span>
                  </button>
                  {checkedInScopeCount > 0 && (
                    <button
                      type="button"
                      onClick={handleResetProgress}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] flex items-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Đặt lại %</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Questions Checker List */}
              <div className="space-y-3">
                {filteredQuestions.slice(0, visibleCount).map((q, idx) => {
                  const isMcq = Array.isArray(q.options) && q.options.length >= 2;
                  const isRevealed = Boolean(revealedIds[q.id]);
                  const isChecked = checkedSet.has(q.id);
                  const std = getStandardAnswerDisplay(q);
                  const verifyState = verifiedResults[q.id];

                  return (
                    <div
                      key={q.id}
                      className={`p-4 rounded-2xl border-2 transition-all space-y-2.5 ${
                        isChecked
                          ? 'bg-emerald-50/40 border-emerald-300'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white font-black">
                            #{idx + 1}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-red-50 text-red-800 border border-red-200 font-bold">
                            {q.topic || 'Unit 4 ASEAN'}
                          </span>
                          {isChecked && (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white font-black">
                              Đã kiểm tra ✓
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRevealOnly(q)}
                          className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-[11px] font-black flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{isRevealed ? 'Đã mở đáp án' : 'Kiểm tra đáp án'}</span>
                        </button>
                      </div>

                      {q.passage && (
                        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 max-h-28 overflow-y-auto whitespace-pre-line">
                          {q.passage}
                        </div>
                      )}

                      <div className="text-xs sm:text-sm font-bold text-slate-900 leading-relaxed">
                        <FormattedText text={q.question} />
                      </div>

                      {isMcq && q.options ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {q.options.map((opt, oIdx) => {
                            const letter = ['A', 'B', 'C', 'D'][oIdx] || opt.charAt(0);
                            const chosen = userInputs[q.id] === letter;
                            const isCorrectOpt = (std.letter || q.correctAnswer).toUpperCase() === letter;
                            let btnCls = 'bg-slate-50 hover:bg-indigo-50 border-slate-200 text-slate-800';
                            if (isRevealed && isCorrectOpt) {
                              btnCls = 'bg-emerald-600 text-white border-emerald-600 font-black';
                            } else if (chosen && verifyState === false) {
                              btnCls = 'bg-rose-600 text-white border-rose-600';
                            }
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => handleSelectMcqOption(q, letter)}
                                className={`px-3 py-2 rounded-xl border text-left text-xs font-semibold transition-all ${btnCls}`}
                              >
                                <FormattedText text={opt} />
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={userInputs[q.id] || ''}
                            onChange={(e) =>
                              setUserInputs((prev) => ({ ...prev, [q.id]: e.target.value }))
                            }
                            placeholder="Nhập đáp án của bạn để tự kiểm tra..."
                            className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-400"
                          />
                          <button
                            type="button"
                            onClick={() => handleCheckWrittenAnswer(q)}
                            className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-black shrink-0"
                          >
                            Kiểm tra đáp án
                          </button>
                        </div>
                      )}

                      {isRevealed && (
                        <div className="p-3 rounded-xl bg-white border border-emerald-300 space-y-1 text-xs">
                          <div className="flex items-center gap-1.5 font-black">
                            {verifyState === false ? (
                              <>
                                <XCircle className="w-4 h-4 text-rose-600" />
                                <span className="text-rose-700">Chưa chính xác!</span>
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                <span className="text-emerald-800">Đáp án chuẩn:</span>
                              </>
                            )}
                            <span className="text-emerald-900 bg-emerald-100 px-2 py-0.5 rounded-md">
                              {std.fullDisplay || q.correctAnswer}
                            </span>
                          </div>
                          {q.explanationVi && (
                            <p className="text-slate-700 leading-relaxed">{q.explanationVi}</p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {visibleCount < filteredQuestions.length && (
                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((c) => c + 25)}
                    className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black shadow-sm"
                  >
                    Xem thêm câu hỏi ({filteredQuestions.length - visibleCount} câu còn lại)
                  </button>
                </div>
              )}
            </>
          ) : (
            /* TAB 2: DOWNLOAD FROM BANK BY PROGRESS % WITH 7-COLOR RAINBOW BAR */
            <div className="space-y-5">
              <div className="p-5 rounded-2xl bg-gradient-to-br from-rose-50 via-amber-50 to-indigo-50 border-2 border-red-200 space-y-4">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-red-600" />
                      <span>Tải File Từ Ngân Hàng Đỏ Hiếm Theo Tiến Độ %</span>
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Chọn tỷ lệ % ngân hàng (hoặc đúng theo % câu bạn đã kiểm tra đáp án), thanh tiến độ hiển thị đủ 7 sắc cầu vòng.
                    </p>
                  </div>
                </div>

                {/* Source mode selector */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setExportSourceMode('percent_slice')}
                    className={`p-3 rounded-xl border-2 text-left transition-all ${
                      exportSourceMode === 'percent_slice'
                        ? 'bg-white border-red-500 shadow-xs'
                        : 'bg-white/60 border-slate-200 hover:bg-white'
                    }`}
                  >
                    <div className="text-xs font-black text-slate-900">
                      1. Tải theo mốc % ngân hàng ({exportPercent}%)
                    </div>
                    <div className="text-[11px] text-slate-600 mt-0.5">
                      Trích {Math.max(1, Math.ceil((exportPercent / 100) * bankQuestions.length))}/{bankQuestions.length} câu từ ngân hàng Đỏ Hiếm.
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setExportSourceMode('checked_only')}
                    className={`p-3 rounded-xl border-2 text-left transition-all ${
                      exportSourceMode === 'checked_only'
                        ? 'bg-white border-indigo-500 shadow-xs'
                        : 'bg-white/60 border-slate-200 hover:bg-white'
                    }`}
                  >
                    <div className="text-xs font-black text-slate-900">
                      2. Tải đúng các câu đã kiểm tra đáp án ({scopeProgressPct}%)
                    </div>
                    <div className="text-[11px] text-slate-600 mt-0.5">
                      Hiện có {checkedInScopeCount}/{bankQuestions.length} câu đã kiểm tra trong kho.
                    </div>
                  </button>
                </div>

                {/* % Selector + Slider */}
                {exportSourceMode === 'percent_slice' && (
                  <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs font-black text-slate-800">
                        Chọn phần trăm (%) ngân hàng cần tải:
                      </span>
                      <span className="text-xs font-black text-red-700 bg-red-50 px-2.5 py-1 rounded-lg border border-red-200 tabular-nums">
                        {exportPercent}% = {sliceQuestionCount} / {bankQuestions.length} câu
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {[10, 25, 50, 75, 100].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => setExportPercent(pct)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all ${
                            exportPercent === pct
                              ? 'bg-red-600 text-white shadow-xs'
                              : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                          }`}
                        >
                          {pct}%
                        </button>
                      ))}
                      {scopeProgressPct > 0 && (
                        <button
                          type="button"
                          onClick={() => setExportPercent(scopeProgressPct)}
                          className="px-3 py-1.5 rounded-lg text-xs font-black bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-300"
                        >
                          Khớp tiến độ của bạn ({scopeProgressPct}%)
                        </button>
                      )}
                    </div>

                    <input
                      type="range"
                      min={1}
                      max={100}
                      value={exportPercent}
                      onChange={(e) => setExportPercent(Number(e.target.value))}
                      className="w-full accent-red-600 cursor-pointer"
                      aria-label="Thanh chọn phần trăm tải file ngân hàng Đỏ Hiếm"
                    />
                  </div>
                )}

                {/* Live 7-Color Rainbow Export Preview Bar */}
                <div className="p-4 rounded-xl bg-white border border-slate-200">
                  <RainbowProgressBar
                    percent={
                      exportSourceMode === 'checked_only'
                        ? scopeProgressPct
                        : downloadProgressPct > 0
                        ? downloadProgressPct
                        : exportPercent
                    }
                    label="Thanh tiến độ tải file (7 sắc cầu vòng)"
                    subLabel={`${sliceQuestionCount} câu sẵn sàng`}
                  />
                </div>

                {/* Export Options */}
                <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-slate-700">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeAnswerKey}
                      onChange={(e) => setIncludeAnswerKey(e.target.checked)}
                      className="w-4 h-4 accent-red-600 rounded"
                    />
                    <span>Kèm bảng đáp án &amp; giải thích chi tiết</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={shuffleExport}
                      onChange={(e) => setShuffleExport(e.target.checked)}
                      className="w-4 h-4 accent-red-600 rounded"
                    />
                    <span>Trộn ngẫu nhiên câu hỏi khi xuất Word</span>
                  </label>
                </div>

                {downloadMessage && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-black flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{downloadMessage}</span>
                  </div>
                )}

                {/* Download Buttons */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => handleDownloadByPercent('docx')}
                    className="py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-sm transition-all flex items-center justify-center gap-1.5"
                  >
                    <FileText className="w-4 h-4" />
                    <span>
                      Tải Word (.docx) • {sliceQuestionCount} câu
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadByPercent('json')}
                    className="py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-black text-xs shadow-sm transition-all flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-4 h-4" />
                    <span>Tải dữ liệu (.json) • {sliceQuestionCount} câu</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadByPercent('csv')}
                    className="py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs shadow-sm transition-all flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-4 h-4" />
                    <span>Tải bảng (.csv) • {sliceQuestionCount} câu</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
