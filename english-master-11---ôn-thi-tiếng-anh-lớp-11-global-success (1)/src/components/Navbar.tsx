import React, { useState, useRef } from 'react';
import {
  GraduationCap,
  BookOpen,
  FileQuestion,
  Sparkles,
  BarChart3,
  Users,
  Settings,
  Flame,
  Award,
  Trash2,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  Zap,
  Database,
  Sliders,
  Grid,
  HardDrive,
  Camera,
  Share2,
  Phone,
  ShieldCheck,
  MapPin,
  Gamepad2,
  History,
  ArrowUpCircle,
  RefreshCw,
  X,
  FileDown,
  Crown,
  Moon,
  Languages,
  Palette,
  Layers,
  Square,
  Check,
  Coins,
  Terminal,
  Globe,
  Video,
  Tv,
  Lock,
  Trophy,
  HelpCircle,
  ShieldAlert,
  ClipboardList,
} from 'lucide-react';
import {
  ProMembershipState,
  getProMembershipState,
  getSiteBrandName,
  hasActiveProTier,
  hasActiveEducationTier,
  getEducationRemainingDays,
  canAccessOfficialChannel,
} from './EnglishMasterProHub';
import { getOperatingScheduleForDate } from './SleepLockOverlay';
import { useUiLanguage } from '../utils/i18n';
import { AppGrade, StudentProfile } from '../types';
import { getEloTier, getTierColor } from '../utils/elo';
import {
  ThemeSettings,
  TEXT_COLOR_PRESETS,
  TextColorPresetId,
  UiStyleMode,
  getStoredThemeSettings,
  resolveEffectiveTextInk,
  saveThemeSettings,
} from '../utils/themeManager';
import {
  LATEST_SITE_CODE,
  LATEST_SITE_LABEL,
  LATEST_VERSION_TAG,
  OFFICIAL_STATUS_NOTICE,
  checkVersionStatusOnly,
  applyInstantDeltaUpgrade,
  isEligibleForPendingNextUpdate,
  queuePendingNextUpdate,
  VersionCheckResult,
} from '../data/updateReleases';
import {
  CURRENT_OFFICIAL_WEEK,
  CURRENT_AIMING_ROUND,
  NEXT_TRANSITION_ROUND,
} from '../data/numberChallengeSeason3';
import { useSiteUptime, SITE_LAUNCH_DATE_LABEL } from '../utils/siteUptime';

interface NavbarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  profile: StudentProfile;
  isParentMode: boolean;
  onToggleParentMode: (isParent: boolean) => void;
  onResetData: () => void;
  onOpenThemeModal?: () => void;
  onOpenCefrModal?: () => void;
  onOpenPhoneModal?: () => void;
  onOpenMyScores?: () => void;
  activeGrade?: AppGrade;
  onSwitchGrade?: (grade: AppGrade) => void;
  activeSiteCode?: string;
  activeVersionTag?: string;
  pendingNextUpdate?: boolean;
  proMembership?: ProMembershipState;
  verifiedGoogleEmail?: string | null;
  themeSettings?: ThemeSettings;
  onUpdateThemeSettings?: (settings: ThemeSettings) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  onSelectTab,
  profile,
  isParentMode,
  onToggleParentMode,
  onResetData,
  onOpenThemeModal,
  onOpenCefrModal,
  onOpenPhoneModal,
  onOpenMyScores,
  activeGrade = 11,
  onSwitchGrade,
  activeSiteCode = LATEST_SITE_CODE,
  activeVersionTag = LATEST_VERSION_TAG,
  pendingNextUpdate = false,
  proMembership,
  verifiedGoogleEmail,
  themeSettings,
  onUpdateThemeSettings,
}) => {
  const effectivePro = proMembership || getProMembershipState();
  const hasOfficialAccess = canAccessOfficialChannel(effectivePro, verifiedGoogleEmail);
  const brandName = getSiteBrandName(effectivePro);
  const { lang, setLanguage, t } = useUiLanguage();
  const effectiveTheme = themeSettings || getStoredThemeSettings();
  const resolvedInk = resolveEffectiveTextInk(effectiveTheme);
  const siteUptime = useSiteUptime();
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showInkMenu, setShowInkMenu] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
  const [versionNotice, setVersionNotice] = useState<VersionCheckResult | null>(null);
  const navContainerRef = useRef<HTMLDivElement>(null);
  const mobileNavRef = useRef<HTMLDivElement>(null);
  const isDraggingRef = useRef<boolean>(false);
  const dragStartXRef = useRef<number>(0);
  const dragScrollLeftRef = useRef<number>(0);
  const [navScrollInfo, setNavScrollInfo] = useState<{ pos: number; max: number }>({ pos: 0, max: 0 });

  const studentElo = profile.elo ?? 1200;
  const studentTier = getEloTier(studentElo);
  const tierColor = getTierColor(studentTier);

  const commitHeaderTheme = (next: ThemeSettings) => {
    saveThemeSettings(next);
    onUpdateThemeSettings?.(next);
  };

  const handleToggleUiStyle = () => {
    const nextStyle: UiStyleMode = effectiveTheme.uiStyle === 'basic' ? 'aero' : 'basic';
    commitHeaderTheme({
      ...effectiveTheme,
      uiStyle: nextStyle,
    });
  };

  const handlePickInkPreset = (presetId: TextColorPresetId) => {
    commitHeaderTheme({
      ...effectiveTheme,
      textColorPreset: presetId,
    });
    setShowInkMenu(false);
  };

  const handlePickCustomInkHex = (hex: string) => {
    commitHeaderTheme({
      ...effectiveTheme,
      textColorPreset: 'custom',
      customTextColor: hex,
    });
  };

  const navItems = [
    { id: 'dashboard', label: t('Trang chủ', 'Dashboard'), icon: BarChart3 },
    { id: 'official_channel', label: t('Kênh chính thống', 'Official Channel'), icon: Tv },
    { id: 'number_challenge_s3', label: t('Thử thách số • Mùa 3', 'Number Challenge S3'), icon: Trophy },
    { id: 'google_meet', label: t('Google Meet (Hỏi thăm)', 'Google Meet'), icon: Video },
    { id: 'pro_strategy', label: t('Gói Eduction & Pro', 'Eduction & Pro Plans'), icon: Crown },
    { id: 'word_export', label: t('Tạo & In Word (.docx)', 'Word Export (.docx)'), icon: FileDown },
    { id: 'public_feed', label: t('CÔNG KHAI (CodeFlying ↔ AI Studio)', 'Public Feed (CodeFlying ↔ AI Studio)'), icon: Share2 },
    { id: 'school_map', label: t('Bản đồ trường THPT', 'School Map'), icon: MapPin },
    { id: 'ai_scan', label: t('Quét điểm AI', 'AI Score Scan'), icon: Camera },
    { id: 'exam_generator', label: t('Tạo đề thi thử', 'Exam Generator'), icon: FileQuestion },
    { id: 'question_bank', label: t('Ngân hàng câu hỏi', 'Question Bank'), icon: Database },
    { id: 'word_form', label: t('Word Form (GK I & K1173)', 'Word Form Lab'), icon: FileText },
    { id: 'units', label: t('Ôn theo Unit', 'Study Units'), icon: BookOpen },
    { id: 'vocabulary', label: t('Từ vựng & Flashcards', 'Vocabulary & Flashcards'), icon: Sparkles },
    { id: 'translate_examples', label: t('Dịch & Ví dụ', 'Translate & Examples'), icon: Languages },
    { id: 'grammar', label: t('Ngữ pháp', 'Grammar'), icon: GraduationCap },
    { id: 'ai_tutor', label: t('Chatbot', 'AI Chatbot'), icon: Sparkles },
    { id: 'minigames', label: t('Mini-game', 'Mini-Games'), icon: Gamepad2 },
    { id: 'informatics_python', label: t('Tin học Python', 'Python Coding'), icon: Terminal },
    { id: 'google_drive', label: t('Google Drive', 'Google Drive'), icon: HardDrive },
    { id: 'update_history', label: t('Lịch sử cập nhật', 'Updates & History'), icon: History },
    { id: 'teacher_ethics', label: t('Lịch sử GV vi phạm', 'Teacher Ethics'), icon: ShieldAlert },
    { id: 'english_scores', label: t('Lịch sử điểm Tiếng Anh', 'English Scores'), icon: ClipboardList },
    { id: 'help_guide', label: t('Hướng dẫn (Help)', 'Help & Guide'), icon: HelpCircle },
    { id: 'mistakes', label: t('Khóa Sửa Lỗi (+500 xu)', 'Mistake Course (+500 coins)'), icon: Award },
    { id: 'parent', label: t('Phụ huynh', 'Parent Portal'), icon: Users },
  ];

  const syncScrollState = () => {
    const el = navContainerRef.current;
    if (!el) return;
    const max = Math.max(0, el.scrollWidth - el.clientWidth);
    setNavScrollInfo({ pos: el.scrollLeft, max });
  };

  React.useEffect(() => {
    syncScrollState();
    window.addEventListener('resize', syncScrollState);
    return () => window.removeEventListener('resize', syncScrollState);
  }, []);

  const handleScrollLeft = () => {
    if (navContainerRef.current) {
      navContainerRef.current.scrollBy({ left: -240, behavior: 'smooth' });
    }
    if (mobileNavRef.current) {
      mobileNavRef.current.scrollBy({ left: -200, behavior: 'smooth' });
    }
  };

  const handleScrollRight = () => {
    if (navContainerRef.current) {
      navContainerRef.current.scrollBy({ left: 240, behavior: 'smooth' });
    }
    if (mobileNavRef.current) {
      mobileNavRef.current.scrollBy({ left: 200, behavior: 'smooth' });
    }
  };

  const handleDragMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = navContainerRef.current;
    if (!el) return;
    isDraggingRef.current = true;
    dragStartXRef.current = e.pageX - el.offsetLeft;
    dragScrollLeftRef.current = el.scrollLeft;
  };

  const handleDragMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = navContainerRef.current;
    if (!isDraggingRef.current || !el) return;
    e.preventDefault();
    const x = e.pageX - el.offsetLeft;
    const walk = (x - dragStartXRef.current) * 1.4;
    el.scrollLeft = dragScrollLeftRef.current - walk;
    syncScrollState();
  };

  const stopDragging = () => {
    isDraggingRef.current = false;
  };

  const isNavItemActive = (itemId: string) => {
    if (itemId === 'minigames') {
      return ['minigames', 'minigame', 'bingo', 'iq_arena'].includes(currentTab);
    }
    return currentTab === itemId;
  };

  const handleQuickCheckOrUpdate = async () => {
    setIsCheckingUpdate(true);
    try {
      if (activeSiteCode !== LATEST_SITE_CODE) {
        const checkOnly = await checkVersionStatusOnly(activeSiteCode);
        setVersionNotice(checkOnly);
      } else {
        const res = await checkVersionStatusOnly(activeSiteCode);
        setVersionNotice(res);
      }
    } finally {
      setIsCheckingUpdate(false);
    }
  };

  const handleConfirmDeltaUpgrade = async () => {
    setIsCheckingUpdate(true);
    try {
      const upgraded = await applyInstantDeltaUpgrade(activeSiteCode);
      setVersionNotice(upgraded);
    } finally {
      setIsCheckingUpdate(false);
    }
  };

  const hasNewerBuild = activeSiteCode !== LATEST_SITE_CODE;

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-indigo-100 shadow-xs font-segoe">
      {/* Top Banner Notice for AI & Global Success Alignment */}
      <div className="bg-gradient-to-r from-indigo-900 via-indigo-800 to-purple-900 text-indigo-100 px-4 py-1.5 text-xs flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 overflow-hidden text-ellipsis whitespace-nowrap">
          <span
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400 text-amber-950 font-black text-[11px] shadow-2xs shrink-0"
            title={t(
              'Kiểm tra Lớp 8-9-11-12: 1đ = 100 xu..10đ = 1000 xu • Khóa Sửa Lỗi Sai Tiếng Anh (≤120s): +500 xu • Tin học Python Kết nối dữ liệu: +100 vàng mỗi lần dạy.',
              'Grades 8-9-11-12 Exams: 1pt = 100 coins..10pt = 1000 coins • Mistake Repair Course (<=120s): +500 coins • Python Data Connection teaching: +100 gold per session.'
            )}
          >
            <Coins className="w-3.5 h-3.5" />
            <span>{t('Vàng', 'Gold')}: {(profile.goldCoins ?? 0).toLocaleString('vi-VN')} {t('xu', 'coins')}</span>
          </span>
          <span className="bg-indigo-700/80 text-white font-semibold px-2 py-0.5 rounded text-[10px] tracking-wide uppercase">
            Global Success {activeGrade === 8 || activeGrade === 9 ? `${activeGrade} (12U)` : activeGrade}
          </span>
          <span className="hidden sm:inline">
            {t('Mã trang web', 'Site code')}:{' '}
            <button
              type="button"
              onClick={() => onSelectTab('update_history')}
              className="underline decoration-amber-300/70 hover:text-amber-300 font-black cursor-pointer"
              title={t('Mở Lịch sử cập nhật & quản lý phiên bản', 'Open Update History & Version Manager')}
            >
              {activeSiteCode === LATEST_SITE_CODE ? LATEST_SITE_LABEL : activeSiteCode}
            </button>
            <span className="mx-1.5 opacity-60">•</span>
            <span>{t('Phiên bản', 'Version')}: <strong className="text-amber-300">{activeVersionTag}</strong></span>
            <span className="mx-1.5 opacity-60">•</span>
            <span className="px-2 py-0.5 rounded bg-amber-400/20 text-amber-200 border border-amber-300/30 text-[10px] font-bold">
              {OFFICIAL_STATUS_NOTICE}
            </span>
          </span>
          <button
            type="button"
            onClick={() => onSelectTab('number_challenge_s3')}
            className="hidden xl:inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/20 hover:bg-sky-500/30 text-sky-100 border border-sky-300/30 text-[10px] font-bold cursor-pointer shrink-0 tabular-nums"
            title={`Tuần ${CURRENT_OFFICIAL_WEEK} • Đang ngắm Vòng ${CURRENT_AIMING_ROUND} → đang chuyển sang Vòng ${NEXT_TRANSITION_ROUND}`}
          >
            <Trophy className="w-3 h-3 text-amber-300" />
            <span>Tuần {CURRENT_OFFICIAL_WEEK} • Vòng {CURRENT_AIMING_ROUND}→{NEXT_TRANSITION_ROUND}</span>
          </button>
          <span
            className="hidden 2xl:inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-100 border border-emerald-300/30 text-[10px] font-bold tabular-nums shrink-0"
            title={`Thời gian trang web đã hoạt động từ ${SITE_LAUNCH_DATE_LABEL}: ${siteUptime.formattedFull}`}
          >
            <span>Hoạt động: {siteUptime.formattedCompact}</span>
          </span>
          <button
            type="button"
            disabled={isCheckingUpdate}
            onClick={handleQuickCheckOrUpdate}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black transition-all cursor-pointer shrink-0 ${
              hasNewerBuild
                ? 'bg-emerald-400 hover:bg-emerald-300 text-emerald-950 shadow-2xs'
                : 'bg-white/15 hover:bg-white/25 text-indigo-100 border border-white/20'
            }`}
            title={
              hasNewerBuild
                ? `Bạn đang ở bản cũ ${activeSiteCode}. Bấm để cập nhật lên phiên bản mới ${LATEST_SITE_LABEL}`
                : 'Kiểm tra phiên bản mới hơn từ máy chủ'
            }
          >
            {isCheckingUpdate ? (
              <RefreshCw className="w-3 h-3 animate-spin" />
            ) : hasNewerBuild ? (
              <ArrowUpCircle className="w-3 h-3" />
            ) : (
              <RefreshCw className="w-3 h-3" />
            )}
            <span>{hasNewerBuild ? 'Cập nhật mới' : 'Kiểm tra cập nhật'}</span>
          </button>
          {pendingNextUpdate && isEligibleForPendingNextUpdate(activeSiteCode) && (
            <button
              type="button"
              onClick={() => onSelectTab('update_history')}
              className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-400/20 text-amber-200 border border-amber-300/40 text-[10px] font-bold whitespace-nowrap"
              title="Đang chờ cập nhật bản mới (chưa phát hành bản mới nhất) — tự động cập nhật khi code xong"
            >
              <span>⏳ Chờ bản mới</span>
            </button>
          )}
          <span className="sm:hidden">
            {activeSiteCode === LATEST_SITE_CODE ? LATEST_SITE_LABEL : activeSiteCode} • {OFFICIAL_STATUS_NOTICE} • {activeVersionTag} • Lớp {activeGrade}
          </span>
        </div>
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0 flex-wrap">
          {/* Language Switcher VI / EN */}
          <div
            className="inline-flex items-center gap-0.5 bg-white/10 p-0.5 rounded-full border border-white/25"
            title={t('Chuyển đổi ngôn ngữ giao diện (Tiếng Việt / English)', 'Switch UI Language (Tiếng Việt / English)')}
          >
            <Globe className="w-3 h-3 text-emerald-300 ml-1.5 mr-0.5" />
            <button
              type="button"
              onClick={() => setLanguage('vi')}
              className={`px-2 py-0.5 rounded-full text-[10px] font-black transition-all cursor-pointer ${
                lang === 'vi' ? 'bg-emerald-400 text-emerald-950 shadow-xs' : 'text-indigo-100 hover:bg-white/15'
              }`}
            >
              VI
            </button>
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`px-2 py-0.5 rounded-full text-[10px] font-black transition-all cursor-pointer ${
                lang === 'en' ? 'bg-emerald-400 text-emerald-950 shadow-xs' : 'text-indigo-100 hover:bg-white/15'
              }`}
            >
              EN
            </button>
          </div>

          {/* Header Basic / Aero Toggle & Readable Ink Color Picker */}
          <button
            type="button"
            onClick={handleToggleUiStyle}
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black border transition-all cursor-pointer ${
              effectiveTheme.uiStyle === 'basic'
                ? 'bg-white text-slate-900 border-white shadow-2xs'
                : 'bg-sky-400/25 text-sky-100 border-sky-300/50 hover:bg-sky-400/35'
            }`}
            title={t('Chuyển nhanh giữa giao diện Basic (nền đặc rõ nét) và Aero (kính mờ)', 'Switch between Basic and Aero UI')}
          >
            {effectiveTheme.uiStyle === 'basic' ? (
              <Square className="w-3 h-3" />
            ) : (
              <Layers className="w-3 h-3" />
            )}
            <span>{t('Giao diện', 'UI')}: {effectiveTheme.uiStyle === 'basic' ? 'Basic' : 'Aero'}</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowInkMenu((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/25 text-[10px] font-black transition-all cursor-pointer"
              title="Chọn màu chữ để nhìn rõ trên toàn trang"
            >
              <span
                className="w-2.5 h-2.5 rounded-full border border-white/80 shrink-0"
                style={{ backgroundColor: resolvedInk.primaryHex }}
              />
              <Palette className="w-3 h-3 text-amber-300" />
              <span>Màu chữ</span>
              <ChevronDown className="w-3 h-3" />
            </button>

            {showInkMenu && (
              <div className="absolute right-0 mt-2 w-60 bg-white rounded-2xl shadow-2xl border border-slate-200 p-3 z-50 text-slate-900 space-y-2">
                <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                  <span className="text-[11px] font-black text-slate-900">
                    Chọn Màu Chữ Dễ Nhìn
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowInkMenu(false)}
                    className="p-0.5 text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="space-y-1 max-h-80 overflow-y-auto pr-1">
                  {TEXT_COLOR_PRESETS.map((preset) => {
                    const active =
                      effectiveTheme.textColorPreset === preset.id ||
                      (preset.id === 'auto' && effectiveTheme.textColorPreset === 'slate-dark');
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handlePickInkPreset(preset.id)}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-colors ${
                          active
                            ? 'bg-indigo-50 text-indigo-900 border border-indigo-200'
                            : 'hover:bg-slate-50 text-slate-800'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span
                            className={`w-4 h-4 rounded-full border border-slate-300 ${preset.swatchClass}`}
                          />
                          <span>{preset.label}</span>
                        </span>
                        {active && <Check className="w-3.5 h-3.5 text-indigo-600" />}
                      </button>
                    );
                  })}
                  <label className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-[11px] font-bold hover:bg-slate-50 cursor-pointer border-t border-slate-100 pt-2 mt-1">
                    <span className="flex items-center gap-2">
                      <input
                        type="color"
                        value={effectiveTheme.customTextColor || '#0F172A'}
                        onChange={(e) => handlePickCustomInkHex(e.target.value)}
                        className="w-4 h-4 rounded border-0 p-0 bg-transparent cursor-pointer"
                      />
                      <span>Tự chọn màu (HEX)</span>
                    </span>
                    <span className="text-[10px] font-mono text-slate-500">
                      {resolvedInk.primaryHex}
                    </span>
                  </label>
                </div>
              </div>
            )}
          </div>

          {onSwitchGrade && (
            <div
              className="flex items-center gap-1 bg-white/10 px-1.5 py-0.5 rounded-full border border-white/15"
              title="Chuyển đổi nhanh Tiếng Anh 8, 9 (Mới), 11, 12 Global Success"
            >
              <span className="text-[10px] font-black text-amber-300 px-1 hidden md:inline">
                Chọn lớp:
              </span>
              {([8, 9, 11, 12] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => onSwitchGrade(g)}
                  className={`px-2 py-0.5 rounded-full text-[10px] font-black transition-all ${
                    activeGrade === g
                      ? 'bg-amber-400 text-amber-950 shadow-xs'
                      : 'text-indigo-100 hover:bg-white/15'
                  }`}
                >
                  {g === 8 ? 'Lớp 8' : g === 9 ? 'Lớp 9 (Mới)' : `Lớp ${g}`}
                </button>
              ))}
            </div>
          )}
          {onOpenMyScores && (
            <button
              type="button"
              onClick={onOpenMyScores}
              className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-400 hover:bg-emerald-300 text-emerald-950 font-black text-[11px] transition-all cursor-pointer shadow-2xs hover:scale-105 active:scale-95"
              title="Mở bảng điểm cá nhân và bấm Xem bài làm của bạn"
            >
              <Award className="w-3 h-3" />
              <span>Xem điểm của bạn ({profile.averageScore}/10)</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenCefrModal}
            className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/20 hover:bg-amber-400/35 text-amber-300 font-bold text-[11px] border border-amber-300/40 transition-all cursor-pointer shadow-2xs hover:scale-105 active:scale-95"
            title="Bảng Tra Cứu CEFR ELO CodeFlying (Click để mở thanh kéo quy đổi)"
          >
            <Zap className="w-3 h-3 text-amber-300 fill-amber-300" />
            <span>{studentElo} ELO • Hạng {studentTier}</span>
            <Sliders className="w-3 h-3 text-amber-200 ml-0.5" />
          </button>
          <div className="h-3 w-px bg-indigo-700 hidden sm:block"></div>
          <button
            type="button"
            onClick={() => onSelectTab('pro_strategy')}
            className={`hidden md:flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black transition-all cursor-pointer ${
              hasActiveProTier(effectivePro)
                ? 'bg-amber-400 text-amber-950 shadow-2xs'
                : hasActiveEducationTier(effectivePro)
                ? 'bg-emerald-400 text-emerald-950 shadow-2xs'
                : 'bg-white/15 hover:bg-white/25 text-amber-200 border border-amber-300/30'
            }`}
            title="Quyền tài khoản Pro > Eduction (Đăng ký Pro lấy luôn cả Eduction; đăng ký Eduction không gồm Pro)"
          >
            <Crown className="w-3 h-3" />
            <span>
              {hasActiveProTier(effectivePro)
                ? `Pro + Eduction (${effectivePro.expiresAt ? `${getEducationRemainingDays(effectivePro)}d` : 'VIP'} • 120p)`
                : hasActiveEducationTier(effectivePro)
                ? `Eduction (${getEducationRemainingDays(effectivePro)}d • Chưa Pro)`
                : 'Thường • Nâng Pro / Eduction'}
            </span>
          </button>
          {(() => {
            const todaySched = getOperatingScheduleForDate(new Date(), verifiedGoogleEmail);
            return (
              <span
                className="hidden xl:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-900/60 text-sky-200 border border-sky-400/30 text-[10px] font-bold"
                title={`Lịch (${todaySched.periodLabel}): Mở ${todaySched.hoursLabel} • Khóa ${todaySched.lockHoursLabel}`}
              >
                <Moon className="w-3 h-3 text-amber-300" />
                <span>Mở: {todaySched.hoursLabel}</span>
              </span>
            );
          })()}
          <div className="hidden md:flex items-center gap-1.5 text-amber-300 font-medium text-[11px]">
            <Flame className="w-3.5 h-3.5 fill-amber-300" />
            <span>Chuỗi 5 ngày học</span>
          </div>
          <div className="h-3 w-px bg-indigo-700 hidden sm:block"></div>
          <button
            onClick={() => onToggleParentMode(!isParentMode)}
            className={`text-[11px] px-2 py-0.5 rounded-full transition-colors flex items-center gap-1 font-medium ${
              isParentMode
                ? 'bg-amber-400 text-amber-950 font-bold'
                : 'bg-indigo-700/60 hover:bg-indigo-700 text-indigo-200'
            }`}
          >
            <Users className="w-3 h-3" />
            {isParentMode ? 'Đang ở Cổng Phụ huynh' : 'Chuyển sang Phụ huynh'}
          </button>
        </div>
      </div>

      {versionNotice && (
        <div
          className={`px-4 py-2 text-xs flex flex-wrap items-center justify-between gap-2 border-b ${
            versionNotice.status === 'already_latest' || versionNotice.status === 'upgraded'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
              : versionNotice.status === 'downgraded_mb'
              ? 'bg-amber-50 border-amber-200 text-amber-950'
              : 'bg-sky-50 border-sky-200 text-sky-950'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2 font-bold">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{versionNotice.headline}</span>
            <span className="font-medium text-slate-700">{versionNotice.detail}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {versionNotice.status === 'update_available' && (
              <button
                type="button"
                disabled={isCheckingUpdate}
                onClick={handleConfirmDeltaUpgrade}
                className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black flex items-center gap-1 shadow-xs"
              >
                <ArrowUpCircle className="w-3.5 h-3.5" />
                <span>Cập nhật ngay lên {LATEST_SITE_CODE} (0s chờ MB)</span>
              </button>
            )}
            {versionNotice.pendingNextVersion?.eligible &&
              !versionNotice.pendingNextVersion.isCodeFinished &&
              !versionNotice.pendingNextVersion.queued && (
                <button
                  type="button"
                  onClick={() => {
                    queuePendingNextUpdate(activeSiteCode);
                    setVersionNotice((prev) =>
                      prev && prev.pendingNextVersion
                        ? {
                            ...prev,
                            headline: `Đã bật hàng chờ cho ${activeSiteCode} • Chưa có bản mới nhất`,
                            detail:
                              'Đã thêm vào hàng chờ Phiên bản mới đang chờ cập nhật. Khi code hoàn tất, hệ thống sẽ tự động cập nhật!',
                            pendingNextVersion: { ...prev.pendingNextVersion, queued: true },
                          }
                        : prev
                    );
                  }}
                  className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-black shadow-xs"
                >
                  Thêm lên phiên bản mới (Đang chờ cập nhật)
                </button>
              )}
            <button
              type="button"
              onClick={() => {
                setVersionNotice(null);
                onSelectTab('update_history');
              }}
              className="text-[11px] font-bold text-indigo-700 hover:underline"
            >
              Mở Trung tâm Cập nhật &amp; Giảm MB
            </button>
            <button
              type="button"
              onClick={() => setVersionNotice(null)}
              className="p-0.5 rounded hover:bg-black/10 text-slate-500"
              aria-label="Đóng thông báo cập nhật"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          {/* Brand */}
          <div
            onClick={() => onSelectTab('dashboard')}
            className="flex items-center gap-3 cursor-pointer group shrink-0"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 via-purple-600 to-indigo-800 flex items-center justify-center text-white shadow-md shadow-indigo-200 group-hover:scale-105 transition-transform">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-lg sm:text-xl font-black bg-gradient-to-r from-indigo-700 to-purple-700 bg-clip-text text-transparent tracking-tight">
                  {brandName}
                </span>
                {hasActiveProTier(effectivePro) && (
                  <span className="px-2 py-0.5 rounded-md bg-amber-400 text-amber-950 text-[10px] font-black uppercase tracking-wider shadow-2xs">
                    PRO
                  </span>
                )}
                {hasActiveEducationTier(effectivePro) && (
                  <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-black uppercase tracking-wider shadow-2xs">
                    Eduction
                  </span>
                )}
              </div>
              <p className="text-[11px] text-gray-500 font-medium">
                {t(
                  'Tiếng Anh Global Success (Lớp 8 • 9 • 11 • 12) & Tin học Python',
                  'Global Success English (Grades 8 • 9 • 11 • 12) & Python Coding'
                )}
              </p>
            </div>
          </div>

          {/* Desktop Nav Items with Clearly Visible Draggable Horizontal Bar + Slider + Buttons */}
          <div className="hidden lg:flex flex-col flex-1 min-w-0 max-w-xl xl:max-w-2xl py-1">
            <div className="flex items-center gap-1">
              {/* Scroll Left Button */}
              <button
                type="button"
                onClick={handleScrollLeft}
                className="px-2 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 shadow-2xs shrink-0 flex items-center gap-0.5 text-[11px] font-bold"
                title="Kéo thanh sang trái"
                aria-label="Kéo thanh sang trái"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              {/* Scrollable Container with Visible Track & Drag Support */}
              <div
                ref={navContainerRef}
                onScroll={syncScrollState}
                onMouseDown={handleDragMouseDown}
                onMouseMove={handleDragMouseMove}
                onMouseUp={stopDragging}
                onMouseLeave={stopDragging}
                className="flex items-center space-x-1.5 overflow-x-auto py-1.5 px-1 visible-horizontal-scrollbar cursor-grab active:cursor-grabbing select-none flex-1"
              >
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = isNavItemActive(item.id);
                  const isLockedOfficial = item.id === 'official_channel' && !hasOfficialAccess;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={isLockedOfficial}
                      title={
                        isLockedOfficial
                          ? 'Kênh chính thống Marble Race chỉ dành cho Eduction & Pro (hoặc 3 Gmail miễn phí). Bạn mua mới mở được!'
                          : item.label
                      }
                      onClick={() => {
                        if (!isLockedOfficial) onSelectTab(item.id);
                      }}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
                        isLockedOfficial
                          ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed opacity-75'
                          : isActive
                          ? 'bg-indigo-600 text-white shadow-sm font-bold'
                          : 'text-gray-700 hover:text-indigo-700 hover:bg-indigo-50/70'
                      }`}
                    >
                      {isLockedOfficial ? (
                        <Lock className="w-3.5 h-3.5 text-rose-500" />
                      ) : (
                        <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-gray-400'}`} />
                      )}
                      <span>{item.label}</span>
                      {isLockedOfficial && (
                        <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-rose-100 text-rose-700">
                          Mua mở
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Scroll Right Button */}
              <button
                type="button"
                onClick={handleScrollRight}
                className="px-2 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 shadow-2xs shrink-0 flex items-center gap-0.5 text-[11px] font-bold"
                title="Kéo thanh sang phải"
                aria-label="Kéo thanh sang phải"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Interactive Horizontal Drag Scrubber Bar */}
            {navScrollInfo.max > 8 && (
              <div className="flex items-center gap-2 px-8 pt-0.5">
                <span className="text-[10px] font-bold text-indigo-600 whitespace-nowrap">
                  Thanh kéo ngang
                </span>
                <input
                  type="range"
                  min={0}
                  max={Math.round(navScrollInfo.max)}
                  value={Math.round(navScrollInfo.pos)}
                  onChange={(e) => {
                    const nextPos = Number(e.target.value);
                    if (navContainerRef.current) {
                      navContainerRef.current.scrollLeft = nextPos;
                    }
                    setNavScrollInfo((prev) => ({ ...prev, pos: nextPos }));
                  }}
                  aria-label="Thanh kéo ngang điều hướng"
                  className="w-full h-1.5 accent-indigo-600 bg-indigo-100 rounded-full cursor-ew-resize"
                />
              </div>
            )}
          </div>

          {/* User Profile / Quick Actions */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Help / Hướng dẫn sử dụng Button */}
            <button
              type="button"
              onClick={() => onSelectTab('help_guide')}
              className={`p-2 sm:px-3 sm:py-1.5 rounded-xl border transition-all flex items-center gap-1.5 shadow-2xs text-xs font-bold cursor-pointer ${
                currentTab === 'help_guide'
                  ? 'border-indigo-600 bg-indigo-600 text-white'
                  : 'border-sky-200 hover:border-sky-400 bg-sky-50 hover:bg-sky-100/80 text-sky-800'
              }`}
              title="Mở Hướng dẫn sử dụng (Help) • Hoặc nhập /help trong Chatbot"
            >
              <HelpCircle className={`w-4 h-4 ${currentTab === 'help_guide' ? 'text-white' : 'text-sky-600'}`} />
              <span className="hidden xl:inline">{t('Help', 'Help')}</span>
            </button>

            {/* Theme & Wallpaper Button */}
            {onOpenThemeModal && (
              <button
                type="button"
                onClick={onOpenThemeModal}
                className="p-2 sm:px-3 sm:py-1.5 rounded-xl border border-purple-200 hover:border-purple-400 bg-purple-50 hover:bg-purple-100/80 text-purple-700 transition-all flex items-center gap-1.5 shadow-2xs text-xs font-bold"
                title="Tùy chỉnh Basic / Aero, màu chữ & hình nền"
              >
                <Sliders className="w-4 h-4 text-purple-600" />
                <span className="hidden sm:inline">Giao diện &amp; Màu</span>
              </button>
            )}

            <div className="relative">
              <button
                onClick={() => setShowProfileMenu(!showProfileMenu)}
                className="flex items-center gap-2 p-1.5 pr-2.5 rounded-xl border border-gray-200 hover:border-indigo-300 bg-white hover:bg-indigo-50/40 transition-all text-left shadow-2xs"
              >
                <div className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm bg-indigo-100 text-indigo-700">
                  {profile.name.charAt(0)}
                </div>
                <div className="hidden sm:block text-xs">
                  <div className="font-semibold text-gray-800 leading-tight flex items-center gap-1">
                    <span>{profile.name}</span>
                  </div>
                  <div className="text-[10px] text-indigo-600 font-bold flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    <span>{studentElo} ELO • {studentTier}</span>
                  </div>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
              </button>

              {/* Profile Dropdown Menu */}
              {showProfileMenu && (
                <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl shadow-xl border border-gray-100 py-3 px-4 z-50 text-xs">
                  <div className="pb-3 border-b border-gray-100">
                    <div className="flex items-center justify-between">
                      <p className="font-bold text-gray-900 text-sm">{profile.name}</p>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-indigo-100 text-indigo-800">
                        {studentTier}
                      </span>
                    </div>
                    <p className="text-gray-500">
                      {profile.grade} • {studentElo} ELO (Thang 0-2500) • {(profile.goldCoins ?? 0).toLocaleString('vi-VN')} xu
                    </p>
                    <div className="mt-2 bg-indigo-50 text-indigo-800 p-2 rounded-lg flex items-center justify-between">
                      <span className="font-medium text-[11px]">Mã liên kết phụ huynh:</span>
                      <code className="font-bold bg-white px-2 py-0.5 rounded border border-indigo-200">
                        {profile.pairingCode}
                      </code>
                    </div>
                  </div>

                  <div className="py-2 space-y-1">
                    {/* Phone OTP Verification Button */}
                    {onOpenPhoneModal && (
                      <button
                        onClick={() => {
                          setShowProfileMenu(false);
                          onOpenPhoneModal();
                        }}
                        className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-indigo-50 flex items-center justify-between text-indigo-900 font-bold"
                      >
                        <span className="flex items-center gap-2">
                          <Phone className="w-4 h-4 text-indigo-600" />
                          <span>Xác thực SĐT (OTP 4 số)</span>
                        </span>
                        {profile.isPhoneVerified ? (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            Đã xác thực
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                            Chưa xác thực
                          </span>
                        )}
                      </button>
                    )}

                    {onOpenMyScores && (
                      <button
                        onClick={() => {
                          setShowProfileMenu(false);
                          onOpenMyScores();
                        }}
                        className="w-full text-left px-2 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 flex items-center justify-between text-emerald-900 font-bold"
                      >
                        <span className="flex items-center gap-2">
                          <Award className="w-4 h-4 text-emerald-600" />
                          <span>Xem điểm của bạn</span>
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-white text-emerald-800 border border-emerald-200 text-[10px] font-black">
                          {profile.averageScore}/10
                        </span>
                      </button>
                    )}

                    <button
                      onClick={() => {
                        setShowProfileMenu(false);
                        onSelectTab('dashboard');
                      }}
                      className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-gray-100 flex items-center gap-2 text-gray-700 font-medium"
                    >
                      <BarChart3 className="w-4 h-4 text-indigo-600" />
                      Tiến độ học tập cá nhân
                    </button>

                    <button
                      onClick={() => {
                        setShowProfileMenu(false);
                        onSelectTab('help_guide');
                      }}
                      className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-sky-50 flex items-center gap-2 text-sky-900 font-bold"
                    >
                      <HelpCircle className="w-4 h-4 text-sky-600" />
                      Hướng dẫn sử dụng (Help • /help)
                    </button>

                    <button
                      onClick={() => {
                        setShowProfileMenu(false);
                        onToggleParentMode(true);
                        onSelectTab('parent');
                      }}
                      className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-gray-100 flex items-center gap-2 text-gray-700 font-medium"
                    >
                      <Users className="w-4 h-4 text-purple-600" />
                      Mở Cổng theo dõi cho Phụ huynh
                    </button>
                  </div>

                  <div className="pt-2 border-t border-gray-100 space-y-1">
                    <button
                      onClick={() => {
                        setShowProfileMenu(false);
                        setShowResetConfirm(true);
                      }}
                      className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-red-50 text-red-600 flex items-center gap-2 font-medium"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Xóa dữ liệu & Đặt lại (Quyền riêng tư)
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Nav with Visible Horizontal Scrollbar & Left/Right Scroll Buttons */}
        <div className="lg:hidden flex items-center gap-1.5 py-2 border-t border-gray-100">
          <button
            type="button"
            onClick={handleScrollLeft}
            className="p-1.5 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 shrink-0"
            aria-label="Kéo menu sang trái"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <div
            ref={mobileNavRef}
            className="flex overflow-x-auto pb-1.5 space-x-1.5 visible-horizontal-scrollbar flex-1"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = isNavItemActive(item.id);
              const isLockedOfficial = item.id === 'official_channel' && !hasOfficialAccess;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={isLockedOfficial}
                  title={
                    isLockedOfficial
                      ? 'Bạn mua Eduction hoặc Pro mới mở được Kênh chính thống Marble Race!'
                      : item.label
                  }
                  onClick={() => {
                    if (!isLockedOfficial) onSelectTab(item.id);
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
                    isLockedOfficial
                      ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed opacity-75'
                      : isActive
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {isLockedOfficial ? (
                    <Lock className="w-3.5 h-3.5 text-rose-500" />
                  ) : (
                    <Icon className="w-3.5 h-3.5" />
                  )}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={handleScrollRight}
            className="p-1.5 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 shrink-0"
            aria-label="Kéo menu sang phải"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Reset Confirmation Modal */}
      {showResetConfirm && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="text-center space-y-1">
              <h3 className="text-lg font-bold text-gray-900">Xóa toàn bộ dữ liệu học tập?</h3>
              <p className="text-xs text-gray-500">
                Theo chính sách bảo mật quyền riêng tư của học sinh, hành động này sẽ xóa lịch sử bài thi, phân tích lỗi sai và đưa ứng dụng về trạng thái mặc định.
              </p>
            </div>
            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setShowResetConfirm(false)}
                className="flex-1 py-2.5 px-4 rounded-xl border border-gray-200 font-semibold text-gray-700 hover:bg-gray-50 text-xs"
              >
                Hủy bỏ
              </button>
              <button
                onClick={() => {
                  onResetData();
                  setShowResetConfirm(false);
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-700 font-semibold text-white text-xs shadow-md shadow-red-200"
              >
                Xác nhận xóa
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
