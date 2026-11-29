import React from 'react';
import {
  Trophy,
  Flame,
  Clock,
  BookOpen,
  ArrowRight,
  Sparkles,
  BarChart3,
  Calendar,
  AlertCircle,
  CheckCircle2,
  Brain,
  HelpCircle,
  FileQuestion,
  Users,
  Camera,
  RefreshCw,
  Eye,
  History,
  Headphones,
  FileDown,
  Video,
  Crown,
  QrCode,
  Moon,
  Languages,
  Terminal,
  Coins,
} from 'lucide-react';
import { AppGrade, StudentProfile, UserExamSubmission, UnitInfo } from '../types';
import { GLOBAL_SUCCESS_UNITS, PRESET_EXAMS } from '../data/curriculum';
import { GRADE_8_UNITS, GRADE_9_UNITS, GRADE_12_UNITS } from '../data/multiGradeCurriculum';
import { LATEST_SITE_CODE } from '../data/updateReleases';
import { getEloTier, MAX_ELO } from '../utils/elo';
import { ProMembershipState, getProMembershipState, getSiteBrandName } from './EnglishMasterProHub';
import { useUiLanguage } from '../utils/i18n';
import {
  DailyStudyOverviewCard,
  formatDurationHms,
} from './DailyStudyGuard';

interface StudyDashboardProps {
  profile: StudentProfile;
  recentSubmissions: UserExamSubmission[];
  onNavigateTab: (tab: string) => void;
  onStartExam: (title: string, presetId: string) => void;
  onOpenMyScores?: () => void;
  onViewSubmission?: (sub: UserExamSubmission) => void;
  activeGrade?: AppGrade;
  onSwitchGrade?: (grade: AppGrade) => void;
  onOpenWordForm120s?: () => void;
  onOpenStressPlural60s?: () => void;
  onOpenHowToLearnAi60s?: () => void;
  onOpenUpdateHistory?: () => void;
  activeSiteCode?: string;
  proMembership?: ProMembershipState;
  dailyElapsedSeconds?: number;
}

export const StudyDashboard: React.FC<StudyDashboardProps> = ({
  profile,
  recentSubmissions,
  onNavigateTab,
  onStartExam,
  onOpenMyScores,
  onViewSubmission,
  activeGrade = 11,
  onSwitchGrade,
  onOpenWordForm120s,
  onOpenStressPlural60s,
  onOpenHowToLearnAi60s,
  onOpenUpdateHistory,
  activeSiteCode = LATEST_SITE_CODE,
  proMembership,
  dailyElapsedSeconds = 0,
}) => {
  const effectivePro = proMembership || getProMembershipState();
  const brandName = getSiteBrandName(effectivePro);
  const { t } = useUiLanguage();
  const latestSubmission = recentSubmissions[0];
  const studyHours = (profile.totalStudyMinutes / 60).toFixed(1);

  const activeUnits: UnitInfo[] =
    activeGrade === 8
      ? GRADE_8_UNITS
      : activeGrade === 9
      ? GRADE_9_UNITS
      : activeGrade === 12
      ? GRADE_12_UNITS
      : GLOBAL_SUCCESS_UNITS;

  const displayedPresets = [...PRESET_EXAMS]
    .sort((a, b) => {
      const aMatch = (a.grade || 11) === activeGrade ? 0 : 1;
      const bMatch = (b.grade || 11) === activeGrade ? 0 : 1;
      return aMatch - bMatch;
    })
    .slice(0, 6);

  return (
    <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8 space-y-8">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-indigo-900 via-indigo-800 to-purple-900 text-white p-6 sm:p-10 shadow-xl">
        <div className="relative z-10 max-w-3xl space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md text-indigo-200 text-xs font-semibold border border-white/10">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>
                {brandName} • {t(
                  'Hệ thống luyện thi chuẩn Global Success (8 • 9 • 11 • 12) & Tin học Python',
                  'Global Success Exam Prep (Grades 8 • 9 • 11 • 12) & Python Coding'
                )}
              </span>
            </div>
          </div>

          <h1 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight">
            {t('Chào mừng trở lại', 'Welcome back')}, <span className="text-amber-300">{profile.name}</span>!
          </h1>

          <p className="text-xs sm:text-sm text-indigo-100 leading-relaxed">
            {t('Đang chọn hệ thống', 'Active curriculum:')}{' '}
            <strong className="text-white">
              Global Success {activeGrade === 8 || activeGrade === 9 ? `${activeGrade} (12 Unit THCS)` : `${activeGrade} (10 Unit THPT)`}
            </strong>
            . {t(
              'Dùng bộ chọn khối lớp bên dưới để đổi nhanh giữa Lớp 8, Lớp 9 (Mới • 12 Unit), Lớp 11 và Lớp 12.',
              'Use the grade selector below to switch quickly between Grade 8, Grade 9 (New • 12 Units), Grade 11, and Grade 12.'
            )}
          </p>

          {/* Chuyển Đổi Grade Switcher */}
          {onSwitchGrade && (
            <div className="pt-1 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-amber-300 flex items-center gap-1 bg-white/10 px-2.5 py-1.5 rounded-xl border border-white/15">
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{t('Chọn lớp:', 'Select Grade:')}</span>
              </span>
              {([
                { g: 8 as const, label: t('Lớp 8 (12 Unit)', 'Grade 8 (12 Units)') },
                { g: 9 as const, label: t('Lớp 9 (Mới • 12 Unit)', 'Grade 9 (New • 12 Units)') },
                { g: 11 as const, label: t('Lớp 11 (10 Unit)', 'Grade 11 (10 Units)') },
                { g: 12 as const, label: t('Lớp 12 (10 Unit)', 'Grade 12 (10 Units)') },
              ]).map((item) => (
                <button
                  key={item.g}
                  type="button"
                  onClick={() => onSwitchGrade(item.g)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all border ${
                    activeGrade === item.g
                      ? 'bg-amber-400 text-amber-950 border-amber-300 shadow-md scale-[1.02]'
                      : 'bg-white/10 hover:bg-white/20 text-white border-white/15'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}

          <div className="pt-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() =>
                onStartExam(
                  'Ôn tập Unit 4 (40 câu ngẫu nhiên)',
                  'exam-unit-4-mcq-40'
                )
              }
              className="py-3 px-5 rounded-2xl bg-gradient-to-r from-amber-300 via-yellow-300 to-emerald-300 hover:from-amber-200 hover:to-emerald-200 text-slate-950 font-black text-xs shadow-lg shadow-amber-400/25 ring-2 ring-white/60 transition-all flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4 text-indigo-800" />
              <span>Ôn tập Unit 4</span>
              <span className="px-2 py-0.5 rounded-full bg-indigo-900 text-white text-[10px] font-black">
                40 câu
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-900" />
            </button>

            <button
              type="button"
              onClick={() =>
                onStartExam(
                  'Ôn tập Unit 4: Trắc nghiệm + Tự luận (40 câu ngẫu nhiên)',
                  'exam-unit-4-mixed-40'
                )
              }
              className="py-3 px-5 rounded-2xl bg-cyan-300 hover:bg-cyan-200 text-cyan-950 font-black text-xs shadow-md transition-all flex items-center gap-2"
            >
              <BookOpen className="w-4 h-4" />
              <span>Unit 4 TN + Tự luận (40 câu)</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onStartExam(
                  'Đề Unit 4 Tự luận ngẫu nhiên (40 câu)',
                  'exam-unit-4-written-40'
                )
              }
              className="py-3 px-5 rounded-2xl bg-emerald-300 hover:bg-emerald-200 text-emerald-950 font-black text-xs shadow-md transition-all flex items-center gap-2"
            >
              <BookOpen className="w-4 h-4" />
              <span>Unit 4 Tự luận (40 câu)</span>
            </button>

            <button
              onClick={() => onNavigateTab('exam_generator')}
              className="py-3 px-5 rounded-2xl bg-white text-indigo-900 hover:bg-indigo-50 font-extrabold text-xs shadow-md transition-all flex items-center gap-2"
            >
              <FileQuestion className="w-4 h-4 text-indigo-600" />
              <span>Tạo Đề Thi Thử Ngay</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={() => onNavigateTab('word_export')}
              className="py-3 px-5 rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-emerald-950 font-black text-xs shadow-md transition-all flex items-center gap-2"
            >
              <FileDown className="w-4 h-4" />
              <span>
                {effectivePro.tier === 'pro'
                  ? 'Tạo & In Word (.docx) • Pro Max 80 câu'
                  : 'Tạo & In Word (.docx) • 60 Tổng hợp / 40 Đơn'}
              </span>
            </button>

            <button
              onClick={() =>
                onStartExam(
                  'Lớp 8 (Phiên bản 3.0): Unit 1–12 • 4 Từ Gốc Wordform, Chia Thì & Lượng Từ',
                  'exam-k1190-5927'
                )
              }
              className="py-3 px-5 rounded-2xl bg-amber-300 hover:bg-amber-200 text-amber-950 font-black text-xs shadow-md transition-all flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              <span>Đề Unit 1–12 • 4 Từ Gốc &amp; Lượng Từ</span>
            </button>

            <button
              onClick={() =>
                onStartExam(
                  'Đề Ngẫu Nhiên K1190.5877 — Lớp 8 (Word Form Unit 1,2,6,10: commune, culture, ethnicity, populate + Nhấn âm & -s/-es)',
                  'exam-k1190-5877'
                )
              }
              className="py-3 px-5 rounded-2xl bg-cyan-400 hover:bg-cyan-300 text-cyan-950 font-black text-xs shadow-md transition-all flex items-center gap-2"
            >
              <BookOpen className="w-4 h-4" />
              <span>Đề K1190.5877 Lớp 8 (WF + Nhấn âm + -s/-es)</span>
            </button>

            <button
              onClick={() =>
                onStartExam(
                  'Bài Kiểm Tra Đưa Sẵn K1190.5873 — Lớp 8 (Từ loại, Wh-, Đếm được/Không đếm được)',
                  'exam-k1190-5873'
                )
              }
              className="py-3 px-5 rounded-2xl bg-sky-300 hover:bg-sky-200 text-sky-950 font-black text-xs shadow-md transition-all flex items-center gap-2"
            >
              <BookOpen className="w-4 h-4" />
              <span>Đề Cầu Kiệu K1190.5873 (Lớp 8)</span>
            </button>

            <button
              onClick={() => onNavigateTab('question_bank')}
              className="py-3 px-5 rounded-2xl bg-teal-300 hover:bg-teal-200 text-teal-950 font-black text-xs shadow-md transition-all flex items-center gap-2"
            >
              <FileQuestion className="w-4 h-4" />
              <span>Ngân hàng câu hỏi &amp; Xem Word</span>
            </button>

            <button
              onClick={() =>
                onStartExam(
                  'Kiểm Tra K1183 — Unit 4 ASEAN (20 Câu: 5 WF + 5 Chia thì + 5 Modal + 5 Chia thì • Không ELO)',
                  'exam-k1183'
                )
              }
              className="py-3 px-5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-amber-950 font-extrabold text-xs shadow-md transition-all flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              <span>Đổi Đề K1183 (20 câu • Không ELO)</span>
            </button>

            <button
              onClick={() =>
                onStartExam(
                  'Đề Thi Giữa Kì I Tiếng Anh 9 (Global Success • Unit 1–3)',
                  'exam-g9-midterm-1'
                )
              }
              className="py-3 px-5 rounded-2xl bg-violet-300 hover:bg-violet-200 text-violet-950 font-black text-xs shadow-md transition-all flex items-center gap-2"
            >
              <BookOpen className="w-4 h-4" />
              <span>Đề Lớp 9 (Global Success)</span>
            </button>

            <button
              onClick={() =>
                onStartExam(
                  'Bộ Đề Có Sẵn Lớp 12 (Mã K1186): Tổng Ôn Full 10 Unit Global Success',
                  'exam-grade12-k1186'
                )
              }
              className="py-3 px-5 rounded-2xl bg-indigo-200 hover:bg-indigo-100 text-indigo-950 font-extrabold text-xs shadow-md transition-all flex items-center gap-2"
            >
              <Trophy className="w-4 h-4" />
              <span>Bộ Đề Lớp 12 (Mã K1186)</span>
            </button>

            <button
              onClick={() => onNavigateTab('minigame')}
              className="py-3 px-5 rounded-2xl bg-indigo-700/60 hover:bg-indigo-700 text-white font-bold text-xs backdrop-blur-md transition-all flex items-center gap-2 border border-white/10"
            >
              <span>Sắp Xếp Hình 6x6 (Ôn K1183)</span>
            </button>

            <button
              onClick={() => onNavigateTab('translate_examples')}
              className="py-3 px-5 rounded-2xl bg-sky-300 hover:bg-sky-200 text-sky-950 font-black text-xs shadow-md transition-all flex items-center gap-2"
            >
              <Languages className="w-4 h-4" />
              <span>{t('Dịch Việt → Anh & Xem Ví Dụ Chữ', 'VI → EN Translate & Word Examples')}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('mistakes')}
              className="py-3 px-5 rounded-2xl bg-gradient-to-r from-amber-300 via-orange-300 to-emerald-300 hover:from-amber-200 hover:to-emerald-200 text-slate-950 font-black text-xs shadow-md transition-all flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-800" />
              <span>{t('Khóa Sửa Lỗi Sai + Ví Dụ & Tự Làm (+500 xu)', 'Mistake Repair Course + Practice (+500 coins)')}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('informatics_python')}
              className="py-3 px-5 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-300 hover:from-emerald-300 hover:to-teal-200 text-slate-950 font-black text-xs shadow-md transition-all flex items-center gap-2"
            >
              <Terminal className="w-4 h-4" />
              <span>{t('Tin học Python: Kết nối dữ liệu (+100 vàng/lần dạy)', 'Python: Data Connection (+100 Gold)')}</span>
            </button>

            <button
              onClick={() => onNavigateTab('ai_tutor')}
              className="py-3 px-5 rounded-2xl bg-indigo-700/60 hover:bg-indigo-700 text-white font-bold text-xs backdrop-blur-md transition-all flex items-center gap-2 border border-white/10"
            >
              <Brain className="w-4 h-4 text-amber-300" />
              <span>Hỏi Chatbot &amp; Gửi Đề</span>
            </button>

            {onOpenStressPlural60s && (
              <button
                type="button"
                onClick={onOpenStressPlural60s}
                className="py-3 px-5 rounded-2xl bg-violet-400 hover:bg-violet-300 text-violet-950 font-black text-xs shadow-md transition-all flex items-center gap-2"
              >
                <Video className="w-4 h-4" />
                <span>Nhấn âm &amp; Số nhiều -s/-es (≤ 60s)</span>
              </button>
            )}

            {onOpenHowToLearnAi60s && (
              <button
                type="button"
                onClick={onOpenHowToLearnAi60s}
                className="py-3 px-5 rounded-2xl bg-rose-400 hover:bg-rose-300 text-rose-950 font-black text-xs shadow-md transition-all flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                <span>Dạy Cách Học AI (≤ 60s)</span>
              </button>
            )}

            {onOpenWordForm120s && (
              <button
                type="button"
                onClick={onOpenWordForm120s}
                className="py-3 px-5 rounded-2xl bg-cyan-400 hover:bg-cyan-300 text-cyan-950 font-black text-xs shadow-md transition-all flex items-center gap-2"
              >
                <Headphones className="w-4 h-4" />
                <span>Nghe giảng 8 câu Word Form K1183 (≤ 120s)</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => (onOpenUpdateHistory ? onOpenUpdateHistory() : onNavigateTab('update_history'))}
              className="py-3 px-5 rounded-2xl bg-white/15 hover:bg-white/25 text-white font-black text-xs backdrop-blur-md transition-all flex items-center gap-2 border border-white/20"
            >
              <History className="w-4 h-4 text-amber-300" />
              <span>Lịch sử cập nhật phiên bản ({activeSiteCode})</span>
            </button>

            {onOpenMyScores && (
              <button
                type="button"
                onClick={onOpenMyScores}
                className="py-3 px-5 rounded-2xl bg-teal-400 hover:bg-teal-300 text-teal-950 font-black text-xs shadow-md transition-all flex items-center gap-2"
              >
                <Eye className="w-4 h-4" />
                <span>Xem điểm của bạn ({profile.averageScore}/10)</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigateTab('pro_strategy')}
              className="py-3 px-5 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-300 hover:from-amber-300 hover:to-yellow-200 text-amber-950 font-black text-xs shadow-md transition-all flex items-center gap-2"
            >
              <Crown className="w-4 h-4" />
              <span>
                {effectivePro.tier === 'pro'
                  ? 'Chiến lược Pro (Đã kích hoạt)'
                  : 'Chiến lược Thường & Pro • QR Ngân hàng'}
              </span>
            </button>
          </div>
        </div>

        {/* Decorative background art */}
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-gradient-to-l from-purple-600/30 to-transparent pointer-events-none hidden md:block" />
        <div className="absolute -right-10 -bottom-10 w-80 h-80 bg-purple-500/20 rounded-full blur-3xl pointer-events-none" />
      </div>

      {/* Strategy Thường vs Pro & Daily Sleep Lockout Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-5 rounded-3xl bg-gradient-to-r from-amber-50 via-white to-indigo-50 border border-amber-300 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-black text-amber-900 uppercase">
              <Crown className="w-4 h-4 text-amber-500" />
              <span>Chiến lược English Master Thường &amp; Pro</span>
            </div>
            <p className="text-xs text-slate-600">
              {effectivePro.tier === 'pro'
                ? `Đã kích hoạt ${effectivePro.planName} (${effectivePro.linkedBankName}).`
                : 'Xem lộ trình Thường vs Pro, chọn giá để lấy mã QR chuyển khoản & liên kết ngân hàng.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('pro_strategy')}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs flex items-center gap-1.5 shadow-xs shrink-0"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>{effectivePro.tier === 'pro' ? 'Xem gói Pro & QR' : 'Mở QR & Liên kết Ngân hàng'}</span>
          </button>
        </div>

        <div className="p-5 rounded-3xl bg-slate-900 text-white border border-slate-700 flex items-center justify-between gap-3 shadow-2xs">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-black text-amber-300 uppercase">
              <Moon className="w-4 h-4 text-amber-300" />
              <span>Khóa đi ngủ sớm: 21h00 – 06h00 hàng ngày</span>
            </div>
            <p className="text-xs text-slate-300">
              Hệ thống tự động khóa toàn bộ trang web từ 21:00 tối đến 06:00 sáng hôm sau (mọi thao tác bấm đều không có tác dụng).
            </p>
          </div>
        </div>
      </div>

      {/* 6-Hour Daily Study Guard & 6 Yellow Progressive Warnings */}
      <DailyStudyOverviewCard elapsedSeconds={dailyElapsedSeconds} />

      {/* 4 Key Metrics Bar including ELO */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: ELO Rating */}
        <div className="p-5 rounded-3xl bg-white border border-indigo-200/90 shadow-2xs space-y-2 relative overflow-hidden">
          <div className="flex items-center justify-between text-gray-500 text-xs font-semibold">
            <span className="text-indigo-900 font-extrabold flex items-center gap-1">
              <span>Điểm ELO Học Lực</span>
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
              ⚡
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-gray-900 flex items-baseline gap-1.5">
            <span>{profile.elo ?? 1300}</span>
            <span className="text-xs font-extrabold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">
              Hạng {getEloTier(profile.elo ?? 1300)}
            </span>
          </div>
          <div className="text-[11px] text-gray-500 font-medium">
            Khởi điểm 1300 • Thang 0-{MAX_ELO} (C1+ 2300–2500)
          </div>
        </div>

        {/* Metric 2: Average Score */}
        <div className="p-5 rounded-3xl bg-white border border-gray-200/90 shadow-2xs space-y-2">
          <div className="flex items-center justify-between text-gray-500 text-xs font-semibold">
            <span>Điểm trung bình</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Trophy className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-gray-900">
            {profile.averageScore}
            <span className="text-xs font-normal text-gray-400">/10</span>
          </div>
          <div className="text-[11px] text-green-600 font-semibold flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Mục tiêu: {profile.targetScore}/10
          </div>
        </div>

        {/* Metric 3: Gold Coins (Lớp 8-9-11-12 Exam Rewards) */}
        <div className="p-5 rounded-3xl bg-white border border-amber-200/90 shadow-2xs space-y-2">
          <div className="flex items-center justify-between text-gray-500 text-xs font-semibold">
            <span className="text-amber-900 font-extrabold">Vàng &amp; Xu thưởng</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Coins className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-amber-700 tabular-nums">
            {(profile.goldCoins ?? 0).toLocaleString('vi-VN')}
            <span className="text-xs font-normal text-gray-500"> xu</span>
          </div>
          <div className="text-[11px] text-amber-800 font-semibold">
            Lớp 8–9–11–12: 1đ = 100 xu ... 10đ = 1.000 xu ({profile.completedTestsCount} đề)
          </div>
        </div>

        {/* Metric 4: Study Time */}
        <div className="p-5 rounded-3xl bg-white border border-gray-200/90 shadow-2xs space-y-2">
          <div className="flex items-center justify-between text-gray-500 text-xs font-semibold">
            <span>Thời gian học</span>
            <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-gray-900">
            {studyHours}
            <span className="text-xs font-normal text-gray-400"> giờ</span>
          </div>
          <div className="text-[11px] text-purple-700 font-bold font-mono">
            Hôm nay: {formatDurationHms(dailyElapsedSeconds)} / 06:00:00
          </div>
        </div>
      </div>

      {/* Special Highlights Bar: Midterm Exam, Word Form, AI Scan */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Banner 1: Đề thi Giữa Kì Chuẩn Ma Trận Mới */}
        <div className="p-6 rounded-3xl bg-gradient-to-r from-indigo-900 to-indigo-800 text-white flex flex-col justify-between space-y-4 shadow-md">
          <div className="space-y-2">
            <span className="px-2.5 py-1 rounded-full bg-amber-400 text-amber-950 font-black text-[10px] uppercase tracking-wider inline-block">
              Chuẩn Đề Giữa Kì 11 Mới (10 điểm)
            </span>
            <h3 className="text-base sm:text-lg font-black text-white">
              Đề Thi Giữa Kì I (40 câu - 45 phút)
            </h3>
            <p className="text-xs text-indigo-200 leading-relaxed">
              • 30 câu trắc nghiệm (7,5đ): 4 phát âm/nhấn âm, 18 câu thường, 3 câu sắp xếp, 3 câu bài đọc, 2 câu tư vấn<br />
              • 4 câu chia thì (1,0đ) + 4 câu Word Form 8 từ bảng (1,0đ) + 2 câu sắp xếp Modal Verbs (0,5đ).
            </p>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-white/10">
            <span className="text-xs text-amber-300 font-bold">
              ⚡ Tự động tính điểm ELO
            </span>
            <button
              onClick={() => onStartExam('Đề thi thử Giữa kì I (Chuẩn 40 câu ma trận mới)', 'exam-midterm-1')}
              className="py-2 px-4 rounded-xl bg-white text-indigo-950 hover:bg-indigo-50 font-extrabold text-xs flex items-center gap-1.5 transition-all shadow-sm"
            >
              <span>Vào thi ngay</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Banner 2: Word Form Giữa Kì I (8 Từ) & K1173 (Unit 4) */}
        <div className="p-6 rounded-3xl bg-gradient-to-r from-purple-900 to-slate-900 text-white flex flex-col justify-between space-y-4 shadow-md">
          <div className="space-y-2">
            <span className="px-2.5 py-1 rounded-full bg-purple-300 text-purple-950 font-black text-[10px] uppercase tracking-wider inline-block">
              Giữa Kì I (8 Từ) & K1173 (Unit 4)
            </span>
            <h3 className="text-base sm:text-lg font-black text-white">
              Word Form Giữa Kì I & Bộ Mới K1173
            </h3>
            <p className="text-xs text-purple-200 leading-relaxed">
              • <strong>Giữa Kì I:</strong> exhibition, efficient, sustain, renewable, interact, security, organize, advantage.<br />
              • <strong>K1173 (Unit 4):</strong> apply, contribute, volunteer, promote, qualify, select, participate.
            </p>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-white/10">
            <span className="text-xs text-purple-300 font-bold">
              Phiên bản 3.0 đồng bộ
            </span>
            <button
              onClick={() => onNavigateTab('word_form')}
              className="py-2 px-4 rounded-xl bg-purple-500 hover:bg-purple-400 text-white font-extrabold text-xs flex items-center gap-1.5 transition-all shadow-sm"
            >
              <span>Mở Giữa Kì I & K1173</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Banner 3: AI Quét Ảnh Kết Quả Bài Thi */}
        <div className="p-6 rounded-3xl bg-gradient-to-r from-emerald-900 to-teal-950 text-white flex flex-col justify-between space-y-4 shadow-md border border-emerald-800/40">
          <div className="space-y-2">
            <span className="px-2.5 py-1 rounded-full bg-emerald-400 text-emerald-950 font-black text-[10px] uppercase tracking-wider inline-block flex items-center gap-1 w-fit">
              <Camera className="w-3 h-3" /> AI Vision OCR Quét Phiếu Điểm
            </span>
            <h3 className="text-base sm:text-lg font-black text-white">
              Quét Ảnh Kết Quả Thi Bằng AI
            </h3>
            <p className="text-xs text-emerald-200 leading-relaxed">
              Tải hoặc chụp ảnh phiếu điểm bài thi Tiếng Anh 11. AI tự động đọc điểm, phân loại bài trắc nghiệm ABCD (Cộng/trừ ELO) hoặc Wordform/Chia thì (Không ELO).
            </p>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-white/10">
            <span className="text-xs text-emerald-300 font-bold">
              Tích hợp Đăng Nhập Google
            </span>
            <button
              onClick={() => onNavigateTab('ai_scan')}
              className="py-2 px-4 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-emerald-950 font-extrabold text-xs flex items-center gap-1.5 transition-all shadow-sm"
            >
              <span>Quét ảnh ngay</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Grid: Recommended Exam & Weak Topics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Quick Exam Cards (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base sm:text-lg font-extrabold text-gray-900 flex items-center gap-2">
              <FileQuestion className="w-5 h-5 text-indigo-600" />
              Đề Thi Trọng Tâm Bạn Nên Làm Ngay
            </h2>
            <button
              onClick={() => onNavigateTab('exam_generator')}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
            >
              Xem tất cả <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {displayedPresets.map((exam) => (
              <div
                key={exam.id}
                className="p-5 rounded-3xl bg-white border border-gray-200 hover:border-indigo-400 hover:shadow-md transition-all flex flex-col justify-between group"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                      {exam.examType === 'midterm'
                        ? 'Đề Giữa Kì'
                        : exam.examType === 'final'
                        ? 'Đề Cuối Kì'
                        : 'Kiểm tra nhanh'}
                    </span>
                    <span className="text-xs text-gray-500 font-medium flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> {exam.durationMinutes} phút
                    </span>
                  </div>

                  <h3 className="text-sm font-extrabold text-gray-900 group-hover:text-indigo-600 transition-colors">
                    {exam.title}
                  </h3>

                  <p className="text-xs text-gray-500 leading-relaxed line-clamp-2">
                    {exam.description}
                  </p>
                </div>

                <div className="pt-4 border-t border-gray-100 mt-4 flex items-center justify-between">
                  <span className="text-xs font-semibold text-gray-600">
                    {exam.questionCount} câu • Chuẩn THPT
                  </span>
                  <button
                    onClick={() => onStartExam(exam.title, exam.id)}
                    className="py-1.5 px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all flex items-center gap-1"
                  >
                    Bắt đầu thi
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Units Progress Matrix */}
          <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-2xs space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-gray-900">
                  Lộ Trình {activeUnits.length} Unit - Tiếng Anh {activeGrade} Global Success
                </h3>
                <p className="text-xs text-gray-500">
                  Chọn Unit để học từ vựng flashcards và lý thuyết ngữ pháp (Tiếng Anh Lớp {activeGrade})
                </p>
              </div>
              <button
                onClick={() => onNavigateTab('units')}
                className="text-xs font-bold text-indigo-600 hover:text-indigo-800"
              >
                Mở chi tiết ({activeUnits.length} Unit)
              </button>
            </div>

            <div className={`grid grid-cols-2 ${activeGrade === 8 || activeGrade === 9 ? 'sm:grid-cols-4 lg:grid-cols-6' : 'sm:grid-cols-5'} gap-2.5`}>
              {activeUnits.map((unit) => (
                <button
                  key={unit.number}
                  onClick={() => onNavigateTab('units')}
                  className="p-3 rounded-2xl border border-gray-200 hover:border-indigo-400 hover:bg-indigo-50/50 text-left transition-all group"
                >
                  <div className="text-xs font-black text-indigo-600 group-hover:scale-105 transition-transform">
                    Unit {unit.number}
                  </div>
                  <div className="text-[11px] font-bold text-gray-800 truncate mt-0.5">
                    {unit.title}
                  </div>
                  <div className="text-[10px] text-gray-500 mt-1 line-clamp-1">
                    {unit.vietnameseTitle}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: AI Analysis & Weak Topics (4 cols) */}
        <div className="lg:col-span-4 space-y-6">
          {/* AI Weak Topics Alert */}
          <div className="bg-gradient-to-br from-purple-50 via-indigo-50 to-white rounded-3xl border border-purple-200/80 p-6 shadow-2xs space-y-4">
            <div className="flex items-center gap-2 text-purple-900 font-extrabold text-xs uppercase tracking-wider">
              <Brain className="w-4 h-4 text-purple-600" />
              <span>Chatbot Phân Tích Điểm Yếu</span>
            </div>

            <p className="text-xs text-gray-600 leading-relaxed">
              Dựa vào các bài thi gần đây, đây là 3 chủ đề bạn hay bị nhầm lẫn nhất:
            </p>

            <div className="space-y-2">
              {profile.weakTopics.map((topic, i) => (
                <div
                  key={i}
                  className="p-3 rounded-xl bg-white border border-purple-100 shadow-2xs flex items-start gap-2.5"
                >
                  <span className="w-5 h-5 rounded-full bg-red-100 text-red-600 text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                    !
                  </span>
                  <div className="text-xs">
                    <div className="font-bold text-gray-900">{topic}</div>
                    <div className="text-[10px] text-gray-500 mt-0.5">Cần xem lại công thức & luyện 10 câu</div>
                  </div>
                </div>
              ))}
            </div>

            <button
              onClick={() => onNavigateTab('mistakes')}
              className="w-full py-2.5 px-4 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors shadow-xs"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>Tạo Lịch Ôn Tập Khắc Phục</span>
            </button>
          </div>

          {/* Recent Exam History */}
          <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-2xs space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold text-gray-900 uppercase tracking-wider flex items-center gap-1.5">
                <BarChart3 className="w-4 h-4 text-indigo-600" />
                Lịch Sử Làm Bài Gần Nhất
              </h3>
              {onOpenMyScores && (
                <button
                  type="button"
                  onClick={onOpenMyScores}
                  className="text-[11px] font-black text-indigo-600 hover:text-indigo-800 flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 transition-colors"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Xem điểm của bạn</span>
                </button>
              )}
            </div>

            <div className="space-y-3">
              {recentSubmissions.slice(0, 4).map((sub) => (
                <div
                  key={sub.id}
                  onClick={() => (onViewSubmission ? onViewSubmission(sub) : onOpenMyScores?.())}
                  className="p-3 rounded-2xl border border-gray-100 hover:border-indigo-300 bg-gray-50/70 hover:bg-indigo-50/40 flex items-center justify-between gap-2 text-xs cursor-pointer transition-all"
                >
                  <div className="space-y-0.5 min-w-0 flex-1">
                    <div className="font-bold text-gray-800 truncate">{sub.examTitle}</div>
                    <div className="text-[10px] text-gray-500">
                      {sub.correctCount}/{sub.totalQuestions} câu đúng • Của bạn: {profile.name}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <span className="text-sm font-black text-indigo-600">
                        {sub.scoreOutOf10}
                      </span>
                      <span className="text-[10px] text-gray-400">/10</span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (onViewSubmission) onViewSubmission(sub);
                        else onOpenMyScores?.();
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-black flex items-center gap-1 shadow-2xs transition-colors"
                      title="Xem chi tiết bài làm và đáp án của bạn"
                    >
                      <Eye className="w-3 h-3" />
                      <span>Xem</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Quick Parent Portal card */}
          <div className="p-5 rounded-3xl bg-indigo-900 text-white space-y-3 shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-indigo-200 flex items-center gap-1.5">
                <Users className="w-4 h-4" /> Dành Cho Phụ Huynh
              </span>
              <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded-full font-mono">
                {profile.pairingCode}
              </span>
            </div>
            <p className="text-xs text-indigo-100 leading-relaxed">
              Phụ huynh có thể theo dõi biểu đồ tiến bộ, thời gian học và nhận xét từ gia sư AI qua cổng phụ huynh an toàn.
            </p>
            <button
              onClick={() => onNavigateTab('parent')}
              className="w-full py-2 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-amber-950 font-bold text-xs transition-colors"
            >
              Mở Cổng Phụ Huynh
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
