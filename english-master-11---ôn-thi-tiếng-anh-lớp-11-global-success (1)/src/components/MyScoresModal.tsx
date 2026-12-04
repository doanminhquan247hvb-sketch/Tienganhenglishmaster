import React, { useState } from 'react';
import {
  X,
  Trophy,
  Award,
  Zap,
  BookOpen,
  Eye,
  Pencil,
  Check,
  TrendingUp,
  TrendingDown,
  Clock,
  CheckCircle2,
  Camera,
  FileText,
  Sparkles,
  Coins,
} from 'lucide-react';
import { StudentProfile, UserExamSubmission } from '../types';
import { getEloTier, getTierNameVi } from '../utils/elo';
import { saveStudentProfile } from '../services/storage';

interface MyScoresModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: StudentProfile;
  submissions: UserExamSubmission[];
  onViewSubmission: (submission: UserExamSubmission) => void;
  onRefreshProfile: () => void;
  onOpenExamGenerator?: () => void;
}

export const MyScoresModal: React.FC<MyScoresModalProps> = ({
  isOpen,
  onClose,
  profile,
  submissions,
  onViewSubmission,
  onRefreshProfile,
  onOpenExamGenerator,
}) => {
  const [filterKind, setFilterKind] = useState<'all' | 'mcq' | 'practice' | 'scanned'>('all');
  const [isEditingName, setIsEditingName] = useState<boolean>(false);
  const [nameDraft, setNameDraft] = useState<string>(profile.name);
  const [expandedScannedId, setExpandedScannedId] = useState<string | null>(null);

  if (!isOpen) return null;

  const studentElo = profile.elo ?? 1200;
  const studentTier = getEloTier(studentElo);
  const tierName = getTierNameVi(studentTier);

  // Chỉ giữ các bài thi có tính ELO trong lịch sử thành tích điểm
  const eloOnlySubmissions = submissions.filter((sub) => !sub.skipElo);

  const highestScore =
    eloOnlySubmissions.length > 0
      ? Math.max(...eloOnlySubmissions.map((s) => s.scoreOutOf10))
      : profile.averageScore;

  const filteredSubmissions = eloOnlySubmissions.filter((sub) => {
    if (filterKind === 'all') return true;
    const isScanned = !sub.questions || sub.questions.length === 0;
    if (filterKind === 'scanned') return isScanned;
    const isPractice =
      sub.mode === 'word_form' ||
      sub.mode === 'tenses' ||
      (sub.examCode || '').includes('K1173');
    if (filterKind === 'practice') return !isScanned && isPractice;
    return !isScanned && !isPractice;
  });

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameDraft.trim();
    if (!cleaned) return;
    saveStudentProfile({
      ...profile,
      name: cleaned,
    });
    setIsEditingName(false);
    onRefreshProfile();
  };

  const handleClickView = (sub: UserExamSubmission) => {
    if (sub.questions && sub.questions.length > 0) {
      onClose();
      onViewSubmission(sub);
    } else {
      setExpandedScannedId((prev) => (prev === sub.id ? null : sub.id));
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-indigo-200 overflow-hidden my-auto">
        {/* Header with Personal Identity ("Của Mình") */}
        <div className="bg-gradient-to-r from-indigo-900 via-purple-900 to-slate-900 text-white p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-amber-400 text-amber-950 font-black text-xl flex items-center justify-center shadow-lg shrink-0">
              {(profile.name || 'B').charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 space-y-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-amber-300 text-[11px] font-black">
                <Trophy className="w-3.5 h-3.5" />
                <span>THÀNH TÍCH ĐIỂM ELO CÁ NHÂN • K2000 (Update 2)</span>
              </div>

              {isEditingName ? (
                <form onSubmit={handleSaveName} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    placeholder="Nhập tên của bạn..."
                    className="px-2.5 py-1 rounded-lg bg-white text-slate-900 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-amber-400 w-48 sm:w-64"
                    autoFocus
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-black flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Lưu tên</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditingName(false);
                      setNameDraft(profile.name);
                    }}
                    className="px-2 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold"
                  >
                    Hủy
                  </button>
                </form>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg sm:text-xl font-black truncate">
                    Điểm Của Bạn: <span className="text-amber-300">{profile.name}</span>
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setNameDraft(profile.name);
                      setIsEditingName(true);
                    }}
                    className="px-2 py-0.5 rounded-lg bg-white/15 hover:bg-white/25 text-indigo-100 text-[11px] font-bold flex items-center gap-1 transition-colors"
                    title="Đổi tên thành tên của bạn"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>Đổi tên của mình</span>
                  </button>
                </div>
              )}

              <p className="text-xs text-indigo-200">
                {profile.grade} • Mã liên kết: <strong className="font-mono text-white">{profile.pairingCode}</strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white shrink-0"
            aria-label="Đóng bảng điểm của bạn"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-6 bg-slate-50 flex-1">
          {/* 4 Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-4 rounded-2xl bg-white border border-indigo-200 shadow-2xs space-y-1">
              <div className="text-[11px] font-bold text-slate-500 flex items-center justify-between">
                <span>Điểm trung bình</span>
                <Award className="w-4 h-4 text-indigo-600" />
              </div>
              <div className="text-2xl font-black text-indigo-700">
                {profile.averageScore}
                <span className="text-xs font-semibold text-slate-400">/10</span>
              </div>
              <div className="text-[10px] text-emerald-600 font-bold">
                Mục tiêu: {profile.targetScore}/10
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-amber-200 shadow-2xs space-y-1">
              <div className="text-[11px] font-bold text-slate-500 flex items-center justify-between">
                <span>Điểm cao nhất</span>
                <Trophy className="w-4 h-4 text-amber-500" />
              </div>
              <div className="text-2xl font-black text-amber-600">
                {highestScore}
                <span className="text-xs font-semibold text-slate-400">/10</span>
              </div>
              <div className="text-[10px] text-slate-500 font-medium">
                Thành tích tốt nhất của bạn
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-emerald-200 shadow-2xs space-y-1">
              <div className="text-[11px] font-bold text-slate-500 flex items-center justify-between">
                <span>Điểm ELO hiện tại</span>
                <Zap className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-2xl font-black text-emerald-700">
                {studentElo}
              </div>
              <div className="text-[10px] text-emerald-800 font-bold">
                Hạng {studentTier} ({tierName})
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-1">
              <div className="text-[11px] font-bold text-slate-500 flex items-center justify-between">
                <span>Số bài đã làm</span>
                <BookOpen className="w-4 h-4 text-purple-600" />
              </div>
              <div className="text-2xl font-black text-slate-900">
                {submissions.length}
                <span className="text-xs font-semibold text-slate-400"> bài</span>
              </div>
              <div className="text-[10px] text-purple-600 font-bold">
                {profile.totalStudyMinutes} phút ôn luyện
              </div>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              <span>Chi Tiết Các Bài Đã Chấm ({filteredSubmissions.length})</span>
            </h3>

            <div className="flex flex-wrap items-center gap-1.5">
              {([
                { id: 'all', label: 'Tất cả' },
                { id: 'mcq', label: 'Trắc nghiệm & Tổng hợp' },
                { id: 'practice', label: 'Word Form / Thì / K1183' },
                { id: 'scanned', label: 'Điểm quét AI' },
              ] as const).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilterKind(f.id)}
                  className={`px-3 py-1 rounded-xl text-[11px] font-bold border transition-colors ${
                    filterKind === f.id
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-indigo-50'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Submissions List with Interactive "Xem" Button */}
          {filteredSubmissions.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
              <p className="text-xs font-bold text-slate-700">
                Chưa có bài thi nào trong mục lọc này.
              </p>
              {onOpenExamGenerator && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenExamGenerator();
                  }}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black"
                >
                  Làm Đề Thi Thử Ngay
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredSubmissions.map((sub) => {
                const isScanned = !sub.questions || sub.questions.length === 0;
                const isExpanded = expandedScannedId === sub.id;
                const scoreColor =
                  sub.scoreOutOf10 >= 8.0
                    ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                    : sub.scoreOutOf10 >= 6.5
                    ? 'text-indigo-700 bg-indigo-50 border-indigo-200'
                    : sub.scoreOutOf10 >= 5.0
                    ? 'text-amber-700 bg-amber-50 border-amber-200'
                    : 'text-rose-700 bg-rose-50 border-rose-200';

                return (
                  <div
                    key={sub.id}
                    className="bg-white rounded-2xl border border-slate-200 hover:border-indigo-300 p-4 shadow-2xs transition-all space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {isScanned ? (
                            <span className="px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 text-[10px] font-black flex items-center gap-1">
                              <Camera className="w-3 h-3" /> Quét Ảnh AI
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[10px] font-black flex items-center gap-1">
                              <FileText className="w-3 h-3" /> {sub.examCode || 'Bài làm của bạn'}
                            </span>
                          )}
                          <span className="text-[11px] text-slate-400 font-medium flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {new Date(sub.timestamp).toLocaleString('vi-VN')}
                          </span>
                        </div>
                        <h4 className="text-sm font-extrabold text-slate-900 truncate">
                          {sub.examTitle}
                        </h4>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                          <span className="font-semibold flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            Đúng {sub.correctCount}/{sub.totalQuestions} câu
                          </span>
                          <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 font-bold border border-indigo-200 text-[10px]">
                            Lớp {sub.grade || 11}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-950 font-black border border-amber-300 text-[10px] inline-flex items-center gap-1 tabular-nums">
                            <Coins className="w-3 h-3 text-amber-600" />
                            +{(sub.goldEarned ?? Math.round(sub.scoreOutOf10 * 100)).toLocaleString('vi-VN')} xu
                          </span>
                          {sub.skipElo ? (
                            <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 font-bold border border-amber-200 text-[10px]">
                              Không tính ELO
                            </span>
                          ) : sub.eloChange ? (
                            <span
                              className={`px-2 py-0.5 rounded font-black text-[10px] flex items-center gap-0.5 ${
                                sub.eloChange.delta >= 0
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {sub.eloChange.delta >= 0 ? (
                                <TrendingUp className="w-3 h-3" />
                              ) : (
                                <TrendingDown className="w-3 h-3" />
                              )}
                              {sub.eloChange.delta >= 0
                                ? `+${sub.eloChange.delta}`
                                : sub.eloChange.delta}{' '}
                              ELO
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                        <div className={`px-3.5 py-1.5 rounded-xl border text-center ${scoreColor}`}>
                          <span className="text-lg font-black">{sub.scoreOutOf10}</span>
                          <span className="text-[11px] font-bold opacity-80">/10</span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleClickView(sub)}
                          className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black flex items-center gap-1.5 shadow-xs transition-colors"
                          title="Bấm để xem chi tiết điểm và bài làm của bạn"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{isScanned && isExpanded ? 'Thu gọn' : 'Xem'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Inline Scanned Details when clicking Xem on an AI-scanned result */}
                    {isScanned && isExpanded && (
                      <div className="p-3.5 rounded-xl bg-teal-50/70 border border-teal-200 text-xs text-teal-950 space-y-1.5">
                        <div className="font-black flex items-center justify-between">
                          <span>Phiếu Điểm Quét AI Của Bạn ({profile.name})</span>
                          <span className="font-mono">{sub.scoreOutOf10}/10 điểm</span>
                        </div>
                        <p className="text-teal-800">
                          Số câu đúng ghi nhận: <strong>{sub.correctCount}/{sub.totalQuestions}</strong> •{' '}
                          {sub.eloChange
                            ? `Biến động ELO: ${sub.eloChange.oldElo} → ${sub.eloChange.newElo} (${sub.eloChange.delta >= 0 ? '+' : ''}${sub.eloChange.delta})`
                            : 'Bài ôn tập Word Form / Chia thì (giữ nguyên ELO).'}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* ELO History Timeline */}
          {profile.eloHistory && profile.eloHistory.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-amber-500" />
                <span>Lịch Sử Biến Động Điểm ELO Của Bạn</span>
              </h4>
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {profile.eloHistory.slice(0, 8).map((entry, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-slate-800 truncate">{entry.examTitle}</div>
                      <div className="text-[10px] text-slate-500">
                        Điểm: <strong>{entry.score}/10</strong> • {new Date(entry.timestamp).toLocaleDateString('vi-VN')}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 font-mono">
                      <span
                        className={`px-2 py-0.5 rounded font-black text-[11px] ${
                          entry.delta >= 0
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {entry.delta >= 0 ? `+${entry.delta}` : entry.delta}
                      </span>
                      <span className="font-black text-indigo-800">{entry.newElo} ELO</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-slate-500 font-medium">
            Bấm chữ <strong>Xem</strong> ở bất kỳ bài thi nào để xem lại đáp án đúng/sai và nhờ AI giảng bài của chính bạn.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black"
          >
            Đóng bảng điểm
          </button>
        </div>
      </div>
    </div>
  );
};
