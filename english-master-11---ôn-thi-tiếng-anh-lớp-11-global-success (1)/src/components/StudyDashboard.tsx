import React from 'react';
import {
  Trophy,
  Clock,
  ArrowRight,
  Sparkles,
  BarChart3,
  CheckCircle2,
  Brain,
  FileQuestion,
  Users,
  Camera,
  RefreshCw,
  Eye,
  History,
  FileDown,
  Video,
  Crown,
  QrCode,
  Moon,
  Languages,
  Terminal,
  Coins,
  BookOpen,
  Tv,
  Lock,
  Calendar,
  HelpCircle,
  ShieldAlert,
  ClipboardList,
} from 'lucide-react';
import { AppGrade, StudentProfile, UserExamSubmission, UnitInfo } from '../types';
import { GLOBAL_SUCCESS_UNITS, PRESET_EXAMS } from '../data/curriculum';
import { GRADE_8_UNITS, GRADE_9_UNITS, GRADE_12_UNITS } from '../data/multiGradeCurriculum';
import { LATEST_SITE_CODE, LATEST_SITE_LABEL, OFFICIAL_STATUS_NOTICE } from '../data/updateReleases';
import { getEloTier, MAX_ELO } from '../utils/elo';
import {
  ProMembershipState,
  canAccessOfficialChannel,
  getProMembershipState,
  getSiteBrandName,
  hasActiveProTier,
  hasActiveEducationTier,
} from './EnglishMasterProHub';
import { useUiLanguage } from '../utils/i18n';
import {
  DailyStudyOverviewCard,
  formatDurationHms,
} from './DailyStudyGuard';
import {
  OPERATING_SCHEDULE_ROWS,
  getOperatingScheduleForDate,
} from './SleepLockOverlay';
import {
  CURRENT_OFFICIAL_WEEK,
  CURRENT_ROUND_STAGE_LABEL,
} from '../data/numberChallengeSeason3';
import { SITE_LAUNCH_DATE_LABEL, useSiteUptime } from '../utils/siteUptime';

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
  verifiedGoogleEmail?: string | null;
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
  onOpenUpdateHistory,
  activeSiteCode = LATEST_SITE_CODE,
  proMembership,
  verifiedGoogleEmail,
  dailyElapsedSeconds = 0,
}) => {
  const effectivePro = proMembership || getProMembershipState();
  const brandName = getSiteBrandName(effectivePro);
  const isProActive = hasActiveProTier(effectivePro);
  const isEduActive = hasActiveEducationTier(effectivePro);
  const hasOfficialAccess = canAccessOfficialChannel(effectivePro, verifiedGoogleEmail);
  const { t } = useUiLanguage();
  const siteUptime = useSiteUptime();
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
    <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8 space-y-8 font-segoe">
      {/* Clean Latest Header & 12 Quick Selection Items */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-indigo-900 via-indigo-800 to-purple-900 text-white p-6 sm:p-8 shadow-xl">
        <div className="relative z-10 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1.5">
              <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md text-indigo-100 text-xs font-bold border border-white/15">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>
                  {brandName} • {activeSiteCode === LATEST_SITE_CODE ? LATEST_SITE_LABEL : activeSiteCode} • {OFFICIAL_STATUS_NOTICE} • Global Success{' '}
                  {activeGrade === 8 || activeGrade === 9 ? `${activeGrade} (12 Unit)` : `${activeGrade} (10 Unit)`}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-indigo-100">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950/45 border border-emerald-400/35 text-emerald-200 font-semibold tabular-nums">
                  <Clock className="w-3.5 h-3.5 text-emerald-300" />
                  <span>Thời gian trang web đã hoạt động ({SITE_LAUNCH_DATE_LABEL}): <strong className="text-white">{siteUptime.formattedFull}</strong></span>
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-400/15 border border-amber-300/35 text-amber-200 font-semibold">
                  <Trophy className="w-3.5 h-3.5 text-amber-300" />
                  <span>Tuần {CURRENT_OFFICIAL_WEEK} • {CURRENT_ROUND_STAGE_LABEL}</span>
                </span>
              </div>
              <h1 className="text-xl sm:text-3xl font-black tracking-tight">
                {t('Chọn Nhanh 12 Mục Học Tập Mới Nhất', 'Quick Access — 12 Core Learning Tools')}
              </h1>
            </div>

            {/* Chuyển Đổi Grade Switcher */}
            {onSwitchGrade && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-black uppercase tracking-wider text-amber-300 flex items-center gap-1 bg-white/10 px-2.5 py-1.5 rounded-xl border border-white/15">
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{t('Lớp:', 'Grade:')}</span>
                </span>
                {([
                  { g: 8 as const, label: t('Lớp 8', 'Grade 8') },
                  { g: 9 as const, label: t('Lớp 9 (Mới)', 'Grade 9 (New)') },
                  { g: 11 as const, label: t('Lớp 11', 'Grade 11') },
                  { g: 12 as const, label: t('Lớp 12', 'Grade 12') },
                ]).map((item) => (
                  <button
                    key={item.g}
                    type="button"
                    onClick={() => onSwitchGrade(item.g)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all border ${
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
          </div>

          {/* 12 Mục Nút Chọn Trang Chủ */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
            {/* 1 */}
            <button
              type="button"
              onClick={() =>
                onStartExam('Ôn tập Unit 4 (40 câu ngẫu nhiên)', 'exam-unit-4-mcq-40')
              }
              className="py-3 px-4 rounded-2xl bg-gradient-to-r from-amber-300 via-yellow-300 to-emerald-300 hover:from-amber-200 hover:to-emerald-200 text-slate-950 font-black text-xs shadow-md transition-all flex items-center justify-between gap-2"
            >
              <span className="flex items-center gap-2 truncate">
                <Sparkles className="w-4 h-4 text-indigo-800 shrink-0" />
                <span className="truncate">1. Ôn tập Unit 4 (40 câu)</span>
              </span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>

            {/* 2 */}
            <button
              type="button"
              onClick={() => onNavigateTab('exam_generator')}
              className="py-3 px-4 rounded-2xl bg-white text-indigo-950 hover:bg-indigo-50 font-extrabold text-xs shadow-md transition-all flex items-center justify-between gap-2"
            >
              <span className="flex items-center gap-2 truncate">
                <FileQuestion className="w-4 h-4 text-indigo-600 shrink-0" />
                <span className="truncate">2. Tạo Đề Thi Thử</span>
              </span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>

            {/* 3 */}
            <button
              type="button"
              onClick={() => onNavigateTab('word_export')}
              className="py-3 px-4 rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-emerald-950 font-black text-xs shadow-md transition-all flex items-center justify-between gap-2"
            >
              <span className="flex items-center gap-2 truncate">
                <FileDown className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {isProActive ? '3. Tạo & In Word (Max 80 câu)' : '3. Tạo & In Word (60/40)'}
                </span>
              </span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>

            {/* 4 */}
            <button
              type="button"
              onClick={() => onNavigateTab('google_meet')}
              className="py-3 px-4 rounded-2xl bg-teal-300 hover:bg-teal-200 text-teal-950 font-black text-xs shadow-md transition-all flex items-center justify-between gap-2"
            >
              <span className="flex items-center gap-2 truncate">
                <Video className="w-4 h-4 shrink-0" />
                <span className="truncate">4. Google Meet (Hỏi thăm)</span>
              </span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>

            {/* 5 */}
            <button
              type="button"
              onClick={() => onNavigateTab('question_bank')}
              className="py-3 px-4 rounded-2xl bg-cyan-300 hover:bg-cyan-200 text-cyan-950 font-black text-xs shadow-md transition-all flex items-center justify-between gap-2"
            >
              <span className="flex items-center gap-2 truncate">
                <BookOpen className="w-4 h-4 shrink-0" />
                <span className="truncate">5. Ngân hàng câu hỏi</span>
              </span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>

            {/* 6 */}
            <button
              type="button"
              onClick={() => onNavigateTab('translate_examples')}
              className="py-3 px-4 rounded-2xl bg-sky-300 hover:bg-sky-200 text-sky-950 font-black text-xs shadow-md transition-all flex items-center justify-between gap-2"
            >
              <span className="flex items-center gap-2 truncate">
                <Languages className="w-4 h-4 shrink-0" />
                <span className="truncate">6. {t('Dịch Việt → Anh & Ví dụ', 'VI → EN & Examples')}</span>
              </span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>

            {/* 7 */}
            <button
              type="button"
              onClick={() => onNavigateTab('mistakes')}
              className="py-3 px-4 rounded-2xl bg-gradient-to-r from-amber-300 to-orange-300 hover:from-amber-200 hover:to-orange-200 text-slate-950 font-black text-xs shadow-md transition-all flex items-center justify-between gap-2"
            >
              <span className="flex items-center gap-2 truncate">
                <CheckCircle2 className="w-4 h-4 text-emerald-800 shrink-0" />
                <span className="truncate">7. Khóa Sửa Lỗi (+500 xu)</span>
              </span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>

            {/* 8 */}
            <button
              type="button"
              onClick={() => onNavigateTab('informatics_python')}
              className="py-3 px-4 rounded-2xl bg-gradient-to-r from-emerald-300 to-teal-300 hover:from-emerald-200 hover:to-teal-200 text-slate-950 font-black text-xs shadow-md transition-all flex items-center justify-between gap-2"
            >
              <span className="flex items-center gap-2 truncate">
                <Terminal className="w-4 h-4 shrink-0" />
                <span className="truncate">8. Tin học Python (+100 vàng)</span>
              </span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>

            {/* 9 */}
            <button
              type="button"
              onClick={() => onNavigateTab('ai_tutor')}
              className="py-3 px-4 rounded-2xl bg-indigo-700/80 hover:bg-indigo-700 text-white font-bold text-xs backdrop-blur-md transition-all flex items-center justify-between gap-2 border border-white/15"
            >
              <span className="flex items-center gap-2 truncate">
                <Brain className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="truncate">9. Hỏi Chatbot &amp; Gửi Đề</span>
              </span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>

            {/* 10 */}
            <button
              type="button"
              disabled={!hasOfficialAccess}
              title={
                hasOfficialAccess
                  ? 'Mở Kênh chính thống Marble Race'
                  : 'Bạn mua Eduction hoặc Pro mới mở được (trừ 3 Gmail miễn phí)'
              }
              onClick={() => {
                if (hasOfficialAccess) onNavigateTab('official_channel');
              }}
              className={`py-3 px-4 rounded-2xl font-black text-xs shadow-md transition-all flex items-center justify-between gap-2 ${
                hasOfficialAccess
                  ? 'bg-rose-400 hover:bg-rose-300 text-rose-950 cursor-pointer'
                  : 'bg-slate-800/80 text-slate-300 border border-rose-400/40 cursor-not-allowed opacity-85'
              }`}
            >
              <span className="flex items-center gap-2 truncate">
                {hasOfficialAccess ? (
                  <Tv className="w-4 h-4 shrink-0" />
                ) : (
                  <Lock className="w-4 h-4 text-rose-300 shrink-0" />
                )}
                <span className="truncate">
                  {hasOfficialAccess ? '10. Kênh chính thống' : '10. Kênh chính thống (Mua mới mở)'}
                </span>
              </span>
              {hasOfficialAccess ? (
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Lock className="w-3.5 h-3.5 text-rose-300 shrink-0" />
              )}
            </button>

            {/* 11 */}
            <button
              type="button"
              onClick={() => (onOpenUpdateHistory ? onOpenUpdateHistory() : onNavigateTab('update_history'))}
              className="py-3 px-4 rounded-2xl bg-white/15 hover:bg-white/25 text-white font-black text-xs backdrop-blur-md transition-all flex items-center justify-between gap-2 border border-white/20"
            >
              <span className="flex items-center gap-2 truncate">
                <History className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="truncate">11. Cập nhật ({activeSiteCode})</span>
              </span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>

            {/* 12 */}
            <button
              type="button"
              onClick={() => onNavigateTab('pro_strategy')}
              className="py-3 px-4 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-300 hover:from-amber-300 hover:to-yellow-200 text-amber-950 font-black text-xs shadow-md transition-all flex items-center justify-between gap-2"
            >
              <span className="flex items-center gap-2 truncate">
                <Crown className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {isProActive
                    ? '12. Pro (+ Eduction) • Đã mở'
                    : isEduActive
                    ? '12. Eduction (Chưa Pro) • Nâng Pro'
                    : '12. Tài khoản Pro > Eduction'}
                </span>
              </span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        </div>

        {/* Decorative background art */}
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-gradient-to-l from-purple-600/30 to-transparent pointer-events-none hidden md:block" />
        <div className="absolute -right-10 -bottom-10 w-80 h-80 bg-purple-500/20 rounded-full blur-3xl pointer-events-none" />
      </div>

      {/* Mục mới: Lịch sử giáo viên vi phạm đạo đức & Lịch sử điểm Tiếng Anh thực tế */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => onNavigateTab('teacher_ethics')}
          className="text-left p-5 rounded-3xl bg-white hover:bg-rose-50/50 border border-rose-200 shadow-2xs transition-all flex items-center justify-between gap-4 group cursor-pointer"
        >
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-black uppercase tracking-wider">
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Mục mới • Lịch sử giáo dục / giáo viên</span>
            </div>
            <h2 className="text-sm sm:text-base font-black text-slate-900 group-hover:text-rose-800">
              Lịch sử giáo viên vi phạm đạo đức
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Hiển thị nguyên bản Tên giáo viên, Ngày vi phạm, Nội dung &amp; Điểm bị trừ từ file Word gốc (hỗ trợ tìm kiếm &amp; lọc theo giáo viên).
            </p>
          </div>
          <span className="p-2.5 rounded-2xl bg-rose-600 text-white shrink-0 group-hover:translate-x-0.5 transition-transform">
            <ArrowRight className="w-4 h-4" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('english_scores')}
          className="text-left p-5 rounded-3xl bg-white hover:bg-indigo-50/50 border border-indigo-200 shadow-2xs transition-all flex items-center justify-between gap-4 group cursor-pointer"
        >
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[10px] font-black uppercase tracking-wider">
              <ClipboardList className="w-3.5 h-3.5" />
              <span>Mục mới • Phân quyền RBAC</span>
            </div>
            <h2 className="text-sm sm:text-base font-black text-slate-900 group-hover:text-indigo-800">
              Lịch sử điểm Tiếng Anh của người học
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Tài khoản <strong className="font-mono">doanminhquan247hvb@gmail.com</strong> • Môn Tiếng Anh • Điểm thực tế, điểm trung bình tự động, ngày giờ &amp; biểu đồ tiến bộ.
            </p>
          </div>
          <span className="p-2.5 rounded-2xl bg-indigo-600 text-white shrink-0 group-hover:translate-x-0.5 transition-transform">
            <ArrowRight className="w-4 h-4" />
          </span>
        </button>
      </div>

      {/* Thử thách số – Mùa 3 Announcement & Quick Entry */}
      <div className="rounded-3xl bg-gradient-to-r from-slate-950 via-indigo-950 to-purple-950 text-white p-5 sm:p-6 border border-amber-400/40 shadow-md flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-3xl">
          <div className="inline-flex flex-wrap items-center gap-2 px-2.5 py-0.5 rounded-full bg-amber-400 text-amber-950 text-[10px] font-black uppercase tracking-wider">
            <Trophy className="w-3.5 h-3.5" />
            <span>TUẦN {CURRENT_OFFICIAL_WEEK} • {CURRENT_ROUND_STAGE_LABEL.toUpperCase()} • PHẦN 2 (≥ 30 TUẦN)</span>
          </div>
          <h2 className="text-base sm:text-lg font-black text-white">
            Thử Thách Số – Mùa 3: Tuần {CURRENT_OFFICIAL_WEEK} • {CURRENT_ROUND_STAGE_LABEL}
          </h2>
          <p className="text-xs text-indigo-100 leading-relaxed">
            Đã khóa &amp; lưu trữ chung cuộc Phần 1 (08/01/2027). Hiện tại Phần 2 đang ở <strong>Tuần {CURRENT_OFFICIAL_WEEK}</strong>, <strong>{CURRENT_ROUND_STAGE_LABEL}</strong> với 12 người chơi, mốc 30 tuần vào 06/08/2027 (không tự kết thúc nếu quản trị viên chưa xác nhận). Xem Rank, Points, ELO, Weekly Points &amp; biến động hạng ▲/▼.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigateTab('number_challenge_s3')}
          className="px-4 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-amber-950 font-black text-xs flex items-center gap-2 shadow-sm shrink-0 cursor-pointer"
        >
          <Calendar className="w-4 h-4" />
          <span>Mở Thử Thách Số Mùa 3</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Strategy Thường vs Eduction vs Pro & Daily Sleep Lockout Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-5 rounded-3xl bg-gradient-to-r from-amber-50 via-white to-indigo-50 border border-amber-300 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-black text-amber-900 uppercase">
              <Crown className="w-4 h-4 text-amber-500" />
              <span>Quyền Tài khoản: Pro &gt; Eduction</span>
            </div>
            <p className="text-xs text-slate-600">
              {isProActive
                ? `Đã kích hoạt Pro (+ luôn cả Eduction): ${effectivePro.planName}.`
                : isEduActive
                ? 'Đang dùng gói Eduction (Meet 120p + Dạy người thân). Đăng ký Pro để lấy cả Pro + Eduction.'
                : 'Đăng ký Pro lấy luôn cả Eduction; đăng ký Eduction chỉ dùng quyền Eduction (không lấy Pro).'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('pro_strategy')}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs flex items-center gap-1.5 shadow-xs shrink-0"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>{isProActive ? 'Xem gói Pro + Eduction' : 'Mở QR Pro / Eduction'}</span>
          </button>
        </div>

        {(() => {
          const todaySched = getOperatingScheduleForDate(new Date(), verifiedGoogleEmail);
          return (
            <div className="p-5 rounded-3xl bg-slate-900 text-white border border-slate-700 space-y-2.5 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-black text-amber-300 uppercase">
                  <Moon className="w-4 h-4 text-amber-300" />
                  <span>Giờ mở cửa hôm nay: {todaySched.hoursLabel}</span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-black">
                  {todaySched.periodLabel}
                </span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                {todaySched.noticeText}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[10px] pt-1">
                {OPERATING_SCHEDULE_ROWS.map((row) => (
                  <div
                    key={row.period}
                    className="px-2.5 py-1 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-1.5"
                  >
                    <span className="text-slate-400 font-semibold truncate">{row.period}</span>
                    <span className="text-sky-300 font-black font-mono shrink-0">{row.hours}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}
      </div>

      {/* Help / Hướng dẫn sử dụng Quick Strip */}
      <div className="p-4 sm:p-5 rounded-3xl bg-sky-50 border border-sky-200 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-sky-600 text-white flex items-center justify-center shrink-0">
            <HelpCircle className="w-5 h-5" />
          </div>
          <div className="space-y-0.5">
            <div className="text-xs font-black text-sky-950 uppercase">
              Hướng Dẫn Sử Dụng (Help) • Hoặc gõ /help trong Chatbot
            </div>
            <p className="text-xs text-slate-700">
              Xem nhanh hướng dẫn cách học, lệnh <code className="font-black text-indigo-700">/help</code>, Startup Windows 7 H10 - 5 / Pro, Thử thách số Mùa 3 và Kênh chính thống.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigateTab('help_guide')}
          className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-black text-xs flex items-center gap-1.5 shadow-2xs shrink-0 cursor-pointer"
        >
          <HelpCircle className="w-3.5 h-3.5" />
          <span>Mở Hướng dẫn (Help)</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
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
