import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { StudyDashboard } from './components/StudyDashboard';
import { ExamGenerator } from './components/ExamGenerator';
import { ExamRunner } from './components/ExamRunner';
import { PreExamExperienceCourse } from './components/PreExamExperienceCourse';
import { PreExamSetupScreen } from './components/PreExamSetupScreen';
import { ExamResultView } from './components/ExamResultView';
import { VocabularyHub } from './components/VocabularyHub';
import { GrammarHub } from './components/GrammarHub';
import { AITutorChat } from './components/AITutorChat';
import { MistakesAndRemediation } from './components/MistakesAndRemediation';
import { ParentDashboard } from './components/ParentDashboard';
import { UnitsMatrix } from './components/UnitsMatrix';
import { WordFormHub } from './components/WordFormHub';
import { QuestionBankManager } from './components/QuestionBankManager';
import { MiniGamesHub, MiniGameChildId } from './components/MiniGamesHub';
import { GoogleDriveHub } from './components/GoogleDriveHub';
import { AIScanResultScanner } from './components/AIScanResultScanner';
import { GoogleAuthBar } from './components/GoogleAuthBar';
import { PublicCodeFlyingFeed } from './components/PublicCodeFlyingFeed';
import { PhoneOtpAuthModal } from './components/PhoneOtpAuthModal';
import { SchoolMapLocator } from './components/SchoolMapLocator';
import { BackgroundMusicPlayer } from './components/BackgroundMusicPlayer';
import { UpdateHistoryHub } from './components/UpdateHistoryHub';
import { LessonVideoModal } from './components/LessonVideoModal';
import { WordExportHub } from './components/WordExportHub';
import {
  Windows10StartupScreen,
  StartupEditionMode,
} from './components/Windows10StartupScreen';
import { Windows7ShutdownScreen } from './components/Windows7ShutdownScreen';
import { AntiCrackLockOverlay } from './components/AntiCrackLockOverlay';
import {
  SleepLockOverlay,
  isWithinSleepHours,
  getOperatingScheduleForDate,
} from './components/SleepLockOverlay';
import {
  AntiCrackLockState,
  checkIntegrityAndUrlForCrack,
  getAntiCrackLockState,
  installAntiCrackConsoleTraps,
} from './utils/antiCrackGuard';
import {
  EnglishMasterProHub,
  canAccessOfficialChannel,
  getProMembershipState,
  getSiteBrandName,
  hasActiveProTier,
  hasActiveEducationTier,
  isOwnerProEmail,
  ProMembershipState,
} from './components/EnglishMasterProHub';
import { GoogleMeetHub } from './components/GoogleMeetHub';
import { InformaticsPythonHub } from './components/InformaticsPythonHub';
import { OfficialChannelHub } from './components/OfficialChannelHub';
import { NumberChallengeSeason3Hub } from './components/NumberChallengeSeason3Hub';
import { UsageGuideHub } from './components/UsageGuideHub';
import { TeacherEthicsHistoryHub } from './components/TeacherEthicsHistoryHub';
import { EnglishScoreHistoryHub } from './components/EnglishScoreHistoryHub';
import { auth, saveScannedSubmissionToFirestore } from './services/firebaseAuthService';
import { onAuthStateChanged } from 'firebase/auth';
import { useUiLanguage } from './utils/i18n';
import {
  DailyStudyState,
  DailyStudyWarningBanner,
  DailyStudyLockOverlay,
  DAILY_STUDY_LIMIT_SECONDS,
  getDailyStudyState,
  saveDailyStudyState,
  getStudyWarningStage,
  playStudyAlarmSound,
} from './components/DailyStudyGuard';

import {
  AppGrade,
  GradeLevel,
  StudentProfile,
  UserExamSubmission,
  Question,
  ExamCategoryMode,
} from './types';
import {
  getStudentProfile,
  saveStudentProfile,
  getExamSubmissions,
  saveExamSubmission,
  syncRealSubmissionToServer,
  clearAllUserData,
  DEFAULT_STUDENT_PROFILE,
  getStoredQuestionBank,
} from './services/storage';
import { PRESET_EXAMS } from './data/curriculum';
import { MIDTERM_STANDARD_40_QUESTIONS } from './data/midtermExamData';
import { WORD_FORM_QUIZ_QUESTIONS } from './data/wordFormBank';
import { UNIT4_COMPREHENSIVE_BANK } from './data/unit4ComprehensiveBank';
import { GRADE_8_K1190_50_QUESTIONS } from './data/grade8K1190PartsOfSpeechBank';
import { GRADE_8_K1190_5877_QUESTIONS } from './data/grade8K1190UpgradeBank';
import { K1190_5927_UNIT1_TO_12_BANK } from './data/k11905927Bank';
import { GRADE_9_12_WORDFORM_QUESTIONS } from './data/grade9And12WordFormBank';
import {
  generateRandomizedMidtermExam,
  generateK1173WordFormExam,
  generateK1183Unit4Exam,
  generateK1190WordForm60RandomExam,
  generateUnit4Mcq40Exam,
  generateUnit4WrittenExam,
  generateUnit4Mixed40Exam,
  shuffleExamQuestions,
  shuffleArray,
} from './utils/examEngine';
import {
  applyThemeVarsToDocument,
  getStoredThemeSettings,
  ThemeSettings,
} from './utils/themeManager';
import { ThemeCustomizerModal } from './components/ThemeCustomizerModal';
import { TranslateExampleHub } from './components/TranslateExampleHub';
import { CefrEloCalculatorModal } from './components/CefrEloCalculatorModal';
import { MyScoresModal } from './components/MyScoresModal';
import {
  buildK1183WordForm8QuestionsLectureScript,
  buildStressPronunciationPlural60sVideoScript,
  buildHowToLearnWithAI60sVideoScript,
  VideoLessonScript,
} from './utils/videoLessonBuilder';
import {
  getStoredUpdateConfig,
  checkAndRunAutoUpdateIfCodeReady,
  UpdateConfigState,
  VersionCheckResult,
  LATEST_SITE_CODE,
  LATEST_SITE_LABEL,
  LATEST_VERSION_TAG,
  OFFICIAL_STATUS_NOTICE,
} from './data/updateReleases';
import {
  CURRENT_OFFICIAL_WEEK,
  CURRENT_ROUND_STAGE_LABEL,
} from './data/numberChallengeSeason3';
import { SITE_LAUNCH_DATE_LABEL, useSiteUptime } from './utils/siteUptime';

export default function App() {
  const [initialMeetRoomCode, setInitialMeetRoomCode] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    try {
      const params = new URLSearchParams(window.location.search);
      return (params.get('meet_room') || '').trim().toUpperCase();
    } catch {
      return '';
    }
  });
  const [currentTab, setCurrentTab] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      try {
        const params = new URLSearchParams(window.location.search);
        if (params.get('meet_room')) return 'google_meet';
      } catch {
        // ignore
      }
    }
    return 'dashboard';
  });
  const [translateQuery, setTranslateQuery] = useState<string>('');
  const [profile, setProfile] = useState<StudentProfile>(getStudentProfile());
  const [activeGrade, setActiveGrade] = useState<AppGrade>(() => {
    const saved = getStudentProfile().selectedGradeLevel;
    return saved === 8 || saved === 9 || saved === 11 || saved === 12 ? saved : 11;
  });
  const [submissions, setSubmissions] = useState<UserExamSubmission[]>(getExamSubmissions());
  const [isParentMode, setIsParentMode] = useState<boolean>(false);
  const [themeSettings, setThemeSettings] = useState<ThemeSettings>(() => getStoredThemeSettings());
  const [isThemeModalOpen, setIsThemeModalOpen] = useState<boolean>(false);
  const [isCefrModalOpen, setIsCefrModalOpen] = useState<boolean>(false);
  const [isPhoneModalOpen, setIsPhoneModalOpen] = useState<boolean>(false);
  const [isMyScoresOpen, setIsMyScoresOpen] = useState<boolean>(false);
  const [activeMiniGame, setActiveMiniGame] = useState<MiniGameChildId>('puzzle_6x6');
  const [updateConfig, setUpdateConfig] = useState<UpdateConfigState>(() => getStoredUpdateConfig());
  const [autoUpgradedBanner, setAutoUpgradedBanner] = useState<VersionCheckResult | null>(null);
  const [isWf120Open, setIsWf120Open] = useState<boolean>(false);
  const [wf120Script, setWf120Script] = useState<VideoLessonScript | null>(null);
  const [chatbotMistakesContext, setChatbotMistakesContext] = useState<Question[] | undefined>(undefined);
  const [showStartup, setShowStartup] = useState<boolean>(true);
  const [startupTestOverride, setStartupTestOverride] = useState<StartupEditionMode | null>(null);
  const [isBandicamModalOpen, setIsBandicamModalOpen] = useState<boolean>(false);
  const [isSleepLocked, setIsSleepLocked] = useState<boolean>(() => isWithinSleepHours());
  const [antiCrackLock, setAntiCrackLock] = useState<AntiCrackLockState | null>(() =>
    getAntiCrackLockState()
  );
  const [pendingShutdownResult, setPendingShutdownResult] =
    useState<UserExamSubmission | null>(null);
  const [proMembership, setProMembership] = useState<ProMembershipState>(() => getProMembershipState());
  const [verifiedGoogleEmail, setVerifiedGoogleEmail] = useState<string | null>(() => {
    const u = auth?.currentUser;
    return u && u.emailVerified !== false ? u.email || null : null;
  });
  const [dailyStudy, setDailyStudy] = useState<DailyStudyState>(() => getDailyStudyState());
  const [alarmMuted, setAlarmMuted] = useState<boolean>(false);
  const [alarmPendingUnlock, setAlarmPendingUnlock] = useState<boolean>(false);
  const [isPageActive, setIsPageActive] = useState<boolean>(() => {
    if (typeof document === 'undefined') return true;
    let inIframe = false;
    try {
      inIframe = window.self !== window.top;
    } catch {
      inIframe = true;
    }
    return (
      document.visibilityState === 'visible' &&
      (inIframe || document.hasFocus())
    );
  });
  const BANDICAM_VIDEO_URL = '/assets/aistudio/bandicam_2026-11-24_12-14-28-470_9e0d00da.mp4';

  const { lang, t } = useUiLanguage();
  const siteUptime = useSiteUptime();
  const siteBrandName = getSiteBrandName(proMembership);
  const activeSiteCode = updateConfig.activeCode || LATEST_SITE_CODE;
  const activeVersionTag = updateConfig.versionTag || LATEST_VERSION_TAG;

  useEffect(() => {
    const label = activeSiteCode === LATEST_SITE_CODE ? LATEST_SITE_LABEL : activeSiteCode;
    const eduTag = hasActiveEducationTier(proMembership) ? ' [Eduction]' : '';
    document.title = `${siteBrandName}${eduTag} | ${label} • ${t('Phiên bản', 'Version')} ${activeVersionTag}`;
  }, [siteBrandName, proMembership, activeSiteCode, activeVersionTag, lang, t]);

  useEffect(() => {
    installAntiCrackConsoleTraps();
    const initialViolation = checkIntegrityAndUrlForCrack();
    if (initialViolation) {
      setAntiCrackLock(initialViolation);
    }

    const syncAntiCrack = () => {
      const activeLock = getAntiCrackLockState();
      setAntiCrackLock(activeLock);
    };
    syncAntiCrack();
    const antiCrackTimer = window.setInterval(syncAntiCrack, 1000);

    const onAntiCrackLocked = (e: Event) => {
      const detail = (e as CustomEvent<AntiCrackLockState>).detail;
      if (detail) {
        setAntiCrackLock(detail);
        setActiveExam(null);
        setPendingShutdownResult(null);
        setActiveResult(null);
        refreshData();
      }
    };
    const onProChanged = (e: Event) => {
      const detail = (e as CustomEvent<ProMembershipState>).detail;
      if (detail) setProMembership(detail);
      else setProMembership(getProMembershipState());
    };
    const onProfileUpdated = () => {
      setProfile(getStudentProfile());
    };
    window.addEventListener('em_anticrack_locked', onAntiCrackLocked);
    window.addEventListener('em_pro_status_changed', onProChanged);
    window.addEventListener('em_profile_updated', onProfileUpdated);

    const unsubAuth = auth
      ? onAuthStateChanged(auth, (user) => {
          const email = user && user.emailVerified !== false ? user.email || null : null;
          setVerifiedGoogleEmail(email);
          setProMembership(getProMembershipState());
        })
      : () => {};

    return () => {
      window.clearInterval(antiCrackTimer);
      window.removeEventListener('em_anticrack_locked', onAntiCrackLocked);
      window.removeEventListener('em_pro_status_changed', onProChanged);
      window.removeEventListener('em_profile_updated', onProfileUpdated);
      unsubAuth();
    };
  }, []);

  useEffect(() => {
    const syncSleepLock = () => {
      setIsSleepLocked(isWithinSleepHours(new Date(), verifiedGoogleEmail));
    };
    syncSleepLock();
    const sleepTimer = window.setInterval(syncSleepLock, 1000);
    return () => window.clearInterval(sleepTimer);
  }, [verifiedGoogleEmail]);

  // Pause study timer whenever user leaves, switches tabs/windows, blurs, or exits the site
  useEffect(() => {
    const markActiveIfVisible = () => {
      const visible = typeof document === 'undefined' || document.visibilityState === 'visible';
      setIsPageActive(visible);
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible') {
        setIsPageActive(false);
      } else {
        let inIframe = false;
        try {
          inIframe = window.self !== window.top;
        } catch {
          inIframe = true;
        }
        setIsPageActive(document.hasFocus() || inIframe);
      }
    };
    const handleBlurOrLeave = () => {
      setIsPageActive(false);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', markActiveIfVisible);
    window.addEventListener('pageshow', markActiveIfVisible);
    window.addEventListener('pointerdown', markActiveIfVisible);
    window.addEventListener('keydown', markActiveIfVisible);
    window.addEventListener('blur', handleBlurOrLeave);
    window.addEventListener('pagehide', handleBlurOrLeave);
    window.addEventListener('beforeunload', handleBlurOrLeave);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', markActiveIfVisible);
      window.removeEventListener('pageshow', markActiveIfVisible);
      window.removeEventListener('pointerdown', markActiveIfVisible);
      window.removeEventListener('keydown', markActiveIfVisible);
      window.removeEventListener('blur', handleBlurOrLeave);
      window.removeEventListener('pagehide', handleBlurOrLeave);
      window.removeEventListener('beforeunload', handleBlurOrLeave);
    };
  }, []);

  // Track active daily study seconds ONLY when page is open, visible, focused, and past startup
  const isStudyTimerRunning = !showStartup && !isSleepLocked && isPageActive;

  useEffect(() => {
    if (!isStudyTimerRunning) return;

    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') {
        setIsPageActive(false);
        return;
      }
      const now = new Date();
      setDailyStudy((prev) => {
        const freshDay = getDailyStudyState(now);
        const base = freshDay.dateKey !== prev.dateKey ? freshDay : prev;
        if (base.elapsedSeconds >= DAILY_STUDY_LIMIT_SECONDS) {
          return base;
        }
        const nextElapsed = Math.min(DAILY_STUDY_LIMIT_SECONDS, base.elapsedSeconds + 1);
        const nextStage = getStudyWarningStage(nextElapsed);
        let nextAlarmPlayed = base.alarmPlayed5h;

        if (nextStage === 5 && !base.alarmPlayed5h && !alarmMuted) {
          const played = playStudyAlarmSound();
          if (played) {
            nextAlarmPlayed = true;
            setAlarmPendingUnlock(false);
          } else {
            setAlarmPendingUnlock(true);
          }
        }

        const updated: DailyStudyState = {
          dateKey: base.dateKey,
          elapsedSeconds: nextElapsed,
          alarmPlayed5h: nextAlarmPlayed,
          lastUpdatedAt: now.toISOString(),
        };
        saveDailyStudyState(updated);

        if (nextElapsed % 60 === 0) {
          const currentProfile = getStudentProfile();
          const nextProfile: StudentProfile = {
            ...currentProfile,
            totalStudyMinutes: currentProfile.totalStudyMinutes + 1,
          };
          saveStudentProfile(nextProfile);
          setProfile(nextProfile);
        }

        return updated;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isStudyTimerRunning, alarmMuted]);

  // Unlock 5-hour alarm on first user gesture if browser autoplay policy blocked AudioContext
  useEffect(() => {
    if (!alarmPendingUnlock || alarmMuted) return;
    const unlockHandler = () => {
      const played = playStudyAlarmSound();
      if (played) {
        setAlarmPendingUnlock(false);
        setDailyStudy((prev) => {
          const next = { ...prev, alarmPlayed5h: true };
          saveDailyStudyState(next);
          return next;
        });
      }
    };
    window.addEventListener('pointerdown', unlockHandler, { once: true });
    window.addEventListener('keydown', unlockHandler, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockHandler);
      window.removeEventListener('keydown', unlockHandler);
    };
  }, [alarmPendingUnlock, alarmMuted]);

  useEffect(() => {
    const onConfigChanged = (e: Event) => {
      const detail = (e as CustomEvent<UpdateConfigState>).detail;
      if (detail) setUpdateConfig(detail);
    };
    window.addEventListener('em11_update_config_changed', onConfigChanged);

    let cancelled = false;
    const runAutoCheck = async () => {
      const res = await checkAndRunAutoUpdateIfCodeReady();
      if (!cancelled && res && res.status === 'upgraded' && res.updatedConfig) {
        setUpdateConfig(res.updatedConfig);
        setAutoUpgradedBanner(res);
      }
    };
    void runAutoCheck();
    window.addEventListener('focus', runAutoCheck);

    return () => {
      cancelled = true;
      window.removeEventListener('em11_update_config_changed', onConfigChanged);
      window.removeEventListener('focus', runAutoCheck);
    };
  }, []);

  const handleOpenWordForm120s = () => {
    setWf120Script(buildK1183WordForm8QuestionsLectureScript());
    setIsWf120Open(true);
  };

  const handleOpenStressPlural60s = () => {
    setWf120Script(buildStressPronunciationPlural60sVideoScript());
    setIsWf120Open(true);
  };

  const handleOpenHowToLearnAi60s = () => {
    setWf120Script(buildHowToLearnWithAI60sVideoScript());
    setIsWf120Open(true);
  };

  const handleSwitchGrade = (nextGrade: AppGrade) => {
    setActiveGrade(nextGrade);
    const updatedProfile: StudentProfile = {
      ...profile,
      selectedGradeLevel: nextGrade,
      grade:
        nextGrade === 8
          ? 'Lớp 8 (THCS - 12 Unit)'
          : nextGrade === 9
          ? 'Lớp 9 (THCS - 12 Unit)'
          : nextGrade === 12
          ? 'Lớp 12 (THPT)'
          : 'Lớp 11 (THPT)',
    };
    saveStudentProfile(updatedProfile);
    setProfile(updatedProfile);
  };

  const navigateToTab = (tab: string, gradeOverride?: AppGrade) => {
    if (gradeOverride) {
      handleSwitchGrade(gradeOverride);
    }
    const normalizedTab =
      tab === 'exam'
        ? 'exam_generator'
        : tab === 'bank'
        ? 'question_bank'
        : tab === 'games'
        ? 'minigames'
        : tab === 'drive'
        ? 'google_drive'
        : tab === 'pro'
        ? 'pro_strategy'
        : tab === 'public'
        ? 'public_feed'
        : tab === 'help' || tab === 'guide' || tab === 'huong_dan'
        ? 'help_guide'
        : tab === 'python' || tab === 'informatics'
        ? 'informatics_python'
        : tab;

    if (
      normalizedTab === 'official_channel' &&
      !canAccessOfficialChannel(proMembership, verifiedGoogleEmail)
    ) {
      return;
    }

    if (normalizedTab === 'minigame') {
      setActiveMiniGame('puzzle_6x6');
      setCurrentTab('minigames');
      setIsParentMode(false);
      return;
    }
    if (normalizedTab === 'bingo') {
      setActiveMiniGame('bingo_3x3');
      setCurrentTab('minigames');
      setIsParentMode(false);
      return;
    }
    if (normalizedTab === 'iq_arena') {
      setActiveMiniGame('iq_arena');
      setCurrentTab('minigames');
      setIsParentMode(false);
      return;
    }
    if (normalizedTab === 'parent') setIsParentMode(true);
    else setIsParentMode(false);
    setCurrentTab(normalizedTab);
  };

  useEffect(() => {
    applyThemeVarsToDocument(themeSettings);
  }, [themeSettings]);

  useEffect(() => {
    const handleThemeUpdate = (e: any) => {
      if (e.detail) setThemeSettings(e.detail);
    };
    const handleUpdateConfigChange = (e: any) => {
      if (e.detail) setUpdateConfig(e.detail);
      else setUpdateConfig(getStoredUpdateConfig());
    };
    window.addEventListener('em11_theme_updated', handleThemeUpdate);
    window.addEventListener('em11_update_config_changed', handleUpdateConfigChange);
    return () => {
      window.removeEventListener('em11_theme_updated', handleThemeUpdate);
      window.removeEventListener('em11_update_config_changed', handleUpdateConfigChange);
    };
  }, []);

  // Active Exam state
  const [activeExam, setActiveExam] = useState<{
    isActive: boolean;
    lessonDone?: boolean;
    setupDone?: boolean;
    title: string;
    questions: Question[];
    durationMinutes: number | null;
    configSummary: string;
    mode?: ExamCategoryMode;
    examCode?: string;
    skipElo?: boolean;
    grade?: GradeLevel;
    instanceKey?: number;
  } | null>(null);

  // Active Completed Exam Result state
  const [activeResult, setActiveResult] = useState<UserExamSubmission | null>(null);

  const refreshData = () => {
    setProfile(getStudentProfile());
    setSubmissions(getExamSubmissions());
  };

  const handleViewSubmission = (sub: UserExamSubmission) => {
    if (sub.questions && sub.questions.length > 0) {
      setIsMyScoresOpen(false);
      setActiveResult(sub);
    } else {
      setIsMyScoresOpen(true);
    }
  };

  const handleStartExam = (
    title: string,
    questions: Question[],
    durationMinutes: number | null,
    configSummary: string,
    mode?: ExamCategoryMode,
    examCode?: string,
    skipElo?: boolean,
    explicitGrade?: GradeLevel
  ) => {
    const idCounts = new Map<string, number>();
    const safeQuestions = questions.map((q, idx) => {
      const count = (idCounts.get(q.id) || 0) + 1;
      idCounts.set(q.id, count);
      if (count === 1) return q;
      return {
        ...q,
        id: `${q.id}-dup-${count}-${idx}`,
      };
    });

    const inferredFromTitle = /\bLớp\s*(8|9|11|12)\b/i.exec(title) || /\bLớp\s*(8|9|11|12)\b/i.exec(configSummary);
    const resolvedGrade: GradeLevel =
      explicitGrade ||
      (inferredFromTitle ? (Number(inferredFromTitle[1]) as GradeLevel) : undefined) ||
      safeQuestions[0]?.grade ||
      activeGrade;

    setActiveResult(null);
    setActiveExam({
      isActive: true,
      lessonDone: false,
      setupDone: false,
      title,
      questions: safeQuestions,
      durationMinutes,
      configSummary,
      mode,
      examCode,
      skipElo,
      grade: resolvedGrade,
      instanceKey: Date.now(),
    });
  };

  const handlePresetExamLaunch = (title: string, presetId: string) => {
    if (presetId === 'exam-midterm-1') {
      const pool = getStoredQuestionBank();
      const randomizedMidterm = generateRandomizedMidtermExam(pool);
      handleStartExam(
        'Đề thi thử Giữa kì I (Chuẩn 40 câu ma trận mới - Ngẫu nhiên 100%)',
        randomizedMidterm.questions,
        45,
        '40 câu ngẫu nhiên 100% • 45 phút • 30 Trắc nghiệm (7.5đ) + 4 Thì (1.0đ) + 4 Word Form (1.0đ) + 2 Modal (0.5đ)',
        'combined',
        randomizedMidterm.examCode
      );
      return;
    }

    if (presetId === 'exam-wordform-8') {
      handleStartExam(
        'Word Form Giữa Kì I: 8 Từ Trọng Tâm (Danh - Động - Tính - Trạng)',
        shuffleExamQuestions(WORD_FORM_QUIZ_QUESTIONS, true),
        15,
        '8 câu Word Form Giữa Kì I (Đã đảo câu) • 15 phút',
        'word_form',
        'ENG-WF-GKI-8WORDS'
      );
      return;
    }

    if (presetId === 'exam-wordform-g9-g12-10') {
      handleStartExam(
        'Word Form Lớp 9 + 12: 10 Câu Trọng Tâm Mới (5 Lớp 9 + 5 Lớp 12)',
        shuffleExamQuestions(GRADE_9_12_WORDFORM_QUESTIONS, true),
        15,
        '10 câu Word Form chuẩn Global Success (5 Lớp 9 + 5 Lớp 12 • Đã đảo câu) • 15 phút',
        'word_form',
        'WF-9-12',
        false
      );
      return;
    }

    if (presetId === 'exam-wordform-k1173') {
      const k1173 = generateK1173WordFormExam();
      handleStartExam(
        k1173.title,
        k1173.questions,
        12,
        'Word Form K1173 Unit 4 • 7 câu từ mới trên vở • 12 phút',
        'word_form',
        'K1173',
        false
      );
      return;
    }

    if (presetId === 'exam-k1183' || presetId === 'exam-k1883') {
      const k1183 = generateK1183Unit4Exam();
      handleStartExam(
        k1183.title,
        k1183.questions,
        30,
        'Đổi đề K1183 • Unit 4 ASEAN • 20 câu (5 WF + 5 Chia thì + 5 Modal + 5 Chia thì) • Không cộng/trừ ELO',
        'combined',
        'K1183',
        true
      );
      return;
    }

    if (presetId === 'exam-k1190-wf-60') {
      const wf60 = generateK1190WordForm60RandomExam();
      handleStartExam(
        wf60.title,
        wf60.questions,
        45,
        'K1190: Wordform Ngẫu Nhiên Đủ 60 Câu Trộn Lộn Xộn (15 commune + 15 culture + 15 ethnicity + 15 population) • Không ELO',
        'word_form',
        'K1190',
        true
      );
      return;
    }

    if (presetId === 'exam-unit-4-mcq-40') {
      const pool = getStoredQuestionBank();
      const u4Mcq40 = generateUnit4Mcq40Exam(pool, activeGrade);
      handleStartExam(
        u4Mcq40.title,
        u4Mcq40.questions,
        45,
        `Đề Unit 4 Trắc Nghiệm 40 Câu (Lớp ${activeGrade}) • 4 lựa chọn A, B, C, D ngẫu nhiên • 0.25đ/câu • Thang điểm 10 & ELO`,
        'multiple_choice',
        u4Mcq40.examCode,
        false
      );
      return;
    }

    if (presetId === 'exam-unit-4-written-40') {
      const pool = getStoredQuestionBank();
      const u4Written = generateUnit4WrittenExam(pool, activeGrade, 40);
      handleStartExam(
        u4Written.title,
        u4Written.questions,
        45,
        `Đề Unit 4 Tự Luận ${u4Written.questions.length} Câu Ngẫu Nhiên (Word Form, Chia thì & Viết lại câu) • Lớp ${activeGrade}`,
        'combined',
        u4Written.examCode,
        false
      );
      return;
    }

    if (presetId === 'exam-unit-4-mixed-40') {
      const pool = getStoredQuestionBank();
      const u4Mixed = generateUnit4Mixed40Exam(pool, activeGrade);
      handleStartExam(
        u4Mixed.title,
        u4Mixed.questions,
        45,
        `Ôn Tập Unit 4 Tổng Hợp 40 Câu Ngẫu Nhiên (24 Trắc nghiệm ABCD + 16 Tự luận Word Form, Chia thì, Viết câu) • Lớp ${activeGrade}`,
        'combined',
        u4Mixed.examCode,
        false
      );
      return;
    }

    const pool = getStoredQuestionBank();
    const preset = PRESET_EXAMS.find((p) => p.id === presetId) || PRESET_EXAMS[0];

    let selected: Question[] = [];
    if (preset.id === 'exam-quick-tenses') {
      selected = shuffleArray(pool.filter((q) => q.questionType === 'tenses' || q.questionType === 'tense_form' || q.topic?.toLowerCase().includes('tense'))).slice(0, 15);
    } else if (preset.id === 'exam-quick-stress') {
      selected = shuffleArray(pool.filter((q) => q.questionType === 'stress' || q.questionType === 'pronunciation')).slice(0, 15);
    } else if (preset.id === 'exam-pron-stress-32') {
      const pr = shuffleArray(pool.filter((q) => q.questionType === 'pronunciation')).slice(0, 16);
      const st = shuffleArray(pool.filter((q) => q.questionType === 'stress')).slice(0, 16);
      selected = shuffleExamQuestions([...pr, ...st], true);
    } else if (preset.id === 'exam-modal-tenses-17') {
      const tn = shuffleArray(pool.filter((q) => q.questionType === 'tenses' || q.questionType === 'tense_form')).slice(0, 9);
      const mv = shuffleArray(pool.filter((q) => q.questionType === 'modal_verb_order' || q.topic?.toLowerCase().includes('modal'))).slice(0, 8);
      selected = shuffleExamQuestions([...tn, ...mv], true);
    } else if (preset.id === 'exam-midterm-2') {
      const u123 = pool.filter((q) => [1, 2, 3].includes(q.unit));
      selected = shuffleArray(u123).slice(0, 40);
    } else if (preset.id === 'exam-unit-4-full-103') {
      selected = shuffleExamQuestions(UNIT4_COMPREHENSIVE_BANK.filter((q) => q.id.startsWith('u4-q-')), true);
    } else if (preset.id === 'exam-unit-4-grammar-ii') {
      selected = shuffleExamQuestions(UNIT4_COMPREHENSIVE_BANK.filter((q) => q.id.startsWith('u4-ii-')), true);
    } else if (preset.id === 'exam-unit-4-reading-cloze') {
      selected = shuffleExamQuestions(
        UNIT4_COMPREHENSIVE_BANK.filter((q) =>
          q.id.startsWith('u4-ex4-') ||
          q.id.startsWith('u4-ex5-') ||
          q.id.startsWith('u4-ex6-') ||
          q.id.startsWith('u4-ex7-') ||
          q.id.startsWith('u4-ex9-') ||
          q.id.startsWith('u4-ex10-')
        ),
        false
      );
    } else if (preset.id === 'exam-unit-4-written') {
      selected = shuffleExamQuestions(
        UNIT4_COMPREHENSIVE_BANK.filter((q) =>
          q.id.startsWith('u4-vf-') ||
          q.id.startsWith('u4-rw-') ||
          q.id.startsWith('u4-iii-') ||
          q.id.startsWith('u4-ex2-') ||
          q.id.startsWith('u4-ex3-')
        ),
        true
      );
    } else if (preset.id === 'exam-unit-4-all-210') {
      selected = shuffleExamQuestions(UNIT4_COMPREHENSIVE_BANK, true);
    } else if (preset.id === 'exam-k1190-5927') {
      const priorityIds = new Set(K1190_5927_UNIT1_TO_12_BANK.map((q) => q.id));
      const stored5927 = pool.filter((q) => priorityIds.has(q.id));
      const base5927 = stored5927.length >= 20 ? stored5927 : K1190_5927_UNIT1_TO_12_BANK;
      selected = shuffleExamQuestions(shuffleArray(base5927).slice(0, preset.questionCount), true);
    } else if (preset.id === 'exam-k1190-5877') {
      const upgradePool = pool.filter((q) => q.id.startsWith('g8-k1190-5877-'));
      const sourcePool = upgradePool.length >= 20 ? upgradePool : GRADE_8_K1190_5877_QUESTIONS;
      selected = shuffleExamQuestions(shuffleArray(sourcePool).slice(0, 25), true);
    } else if (preset.id === 'exam-k1190-5873') {
      const k1190Pool = pool.filter((q) => q.id.startsWith('g8-k1190-'));
      const sourcePool = k1190Pool.length >= 25 ? k1190Pool : GRADE_8_K1190_50_QUESTIONS;
      selected = shuffleExamQuestions(shuffleArray(sourcePool).slice(0, 25), true);
    } else if (preset.id === 'exam-grade8-wordform-24') {
      selected = shuffleExamQuestions(pool.filter((q) => (q.grade || 11) === 8 && q.questionType === 'word_form'), true);
    } else if (preset.id === 'exam-grade8-tenses-24') {
      selected = shuffleExamQuestions(
        pool.filter((q) => (q.grade || 11) === 8 && (q.questionType === 'tenses' || q.questionType === 'tense_form')),
        true
      );
    } else if (preset.id === 'exam-grade8-rewrite-24') {
      selected = shuffleExamQuestions(
        pool.filter((q) => (q.grade || 11) === 8 && q.questionType === 'sentence_transformation'),
        true
      );
    } else if (preset.id === 'exam-grade8-12units') {
      const g8Pool = pool.filter((q) => (q.grade || 11) === 8);
      for (let u = 1; u <= 12; u++) {
        selected.push(...shuffleArray(g8Pool.filter((q) => q.unit === u)).slice(0, 2));
      }
      selected = shuffleExamQuestions(selected, true);
    } else if (preset.id === 'exam-grade12-k1186') {
      const g12Pool = pool.filter((q) => (q.grade || 11) === 12);
      const mcq = shuffleArray(g12Pool.filter((q) => q.options && q.options.length >= 2)).slice(0, 18);
      const wf = shuffleArray(g12Pool.filter((q) => q.questionType === 'word_form')).slice(0, 4);
      const tn = shuffleArray(g12Pool.filter((q) => q.questionType === 'tenses' || q.questionType === 'tense_form')).slice(0, 4);
      const rw = shuffleArray(g12Pool.filter((q) => q.questionType === 'sentence_transformation')).slice(0, 4);
      selected = shuffleExamQuestions([...mcq, ...wf, ...tn, ...rw], true);
    } else if (preset.id === 'exam-grade12-k1186-wf') {
      selected = shuffleArray(pool.filter((q) => (q.grade || 11) === 12 && q.questionType === 'word_form')).slice(0, 15);
    } else if (preset.id === 'exam-grade12-k1186-tenses') {
      selected = shuffleArray(
        pool.filter((q) => (q.grade || 11) === 12 && (q.questionType === 'tenses' || q.questionType === 'tense_form'))
      ).slice(0, 15);
    } else if (preset.id === 'exam-grade12-k1186-rw') {
      const g12Pool = pool.filter((q) => (q.grade || 11) === 12);
      const rw = shuffleArray(g12Pool.filter((q) => q.questionType === 'sentence_transformation')).slice(0, 10);
      const mcq = shuffleArray(g12Pool.filter((q) => q.options && q.options.length >= 2)).slice(0, 10);
      selected = shuffleExamQuestions([...mcq, ...rw], true);
    } else {
      const targetGrade = preset.grade;
      const eligible = shuffleArray(
        pool.filter((q) => preset.units.includes(q.unit) && (!targetGrade || (q.grade || 11) === targetGrade))
      );
      selected = eligible.length >= preset.questionCount ? eligible.slice(0, preset.questionCount) : eligible;
      if (selected.length < preset.questionCount) {
        const sameGradeOthers = shuffleArray(
          pool.filter((q) => !selected.some((s) => s.id === q.id) && (!targetGrade || (q.grade || 11) === targetGrade))
        );
        selected = [...selected, ...sameGradeOthers.slice(0, preset.questionCount - selected.length)];
      }
      selected = shuffleExamQuestions(selected, true);
    }

    const launchMode: ExamCategoryMode =
      preset.mode ||
      (preset.id === 'exam-grade8-wordform-24' || preset.id === 'exam-grade12-k1186-wf'
        ? 'word_form'
        : preset.id === 'exam-grade8-tenses-24' || preset.id === 'exam-grade12-k1186-tenses'
        ? 'tenses'
        : preset.id === 'exam-grade8-rewrite-24' || preset.id === 'exam-grade12-k1186' || preset.id === 'exam-grade12-k1186-rw'
        ? 'combined'
        : 'multiple_choice');

    handleStartExam(
      preset.title,
      selected,
      preset.durationMinutes,
      `${preset.title} • ${selected.length} câu • Đã đảo câu hỏi • ${preset.skipElo ? 'Ôn thi trước • Không ELO' : 'Thang điểm 10 & ELO'}`,
      launchMode,
      preset.examCode || preset.id.toUpperCase(),
      Boolean(preset.skipElo)
    );
  };

  const handleFinishExam = (submission: UserExamSubmission) => {
    const stampedSubmission: UserExamSubmission = {
      ...submission,
      studentEmail:
        submission.studentEmail ||
        (verifiedGoogleEmail ? verifiedGoogleEmail.trim().toLowerCase() : undefined),
      source: submission.source || 'exam_runner',
    };
    saveExamSubmission(stampedSubmission);
    if (auth?.currentUser && auth.currentUser.emailVerified !== false) {
      const currentUser = auth.currentUser;
      void saveScannedSubmissionToFirestore(currentUser.uid, stampedSubmission);
      void currentUser
        .getIdToken()
        .then((tok) =>
          syncRealSubmissionToServer(stampedSubmission, tok, currentUser.email || undefined)
        )
        .catch(() => {});
    }
    refreshData();
    setActiveExam(null);
    setPendingShutdownResult(stampedSubmission);
  };

  const handleRemediateMistakes = (wrongQuestions: Question[]) => {
    if (!wrongQuestions || wrongQuestions.length === 0) return;
    const seen = new Set<string>();
    const uniqueWrong = wrongQuestions.filter((q) => {
      if (seen.has(q.id)) return false;
      seen.add(q.id);
      return true;
    });
    const shuffledWrong = shuffleExamQuestions(uniqueWrong, true);
    const allWordForm = shuffledWrong.every((q) => q.questionType === 'word_form');
    const allTenses = shuffledWrong.every((q) => q.questionType === 'tenses' || q.questionType === 'tense_form');
    const detectedMode: ExamCategoryMode = allWordForm ? 'word_form' : allTenses ? 'tenses' : 'combined';

    handleStartExam(
      `Làm lại chỉ chỗ sai (${shuffledWrong.length} câu cần khắc phục • Đã đảo câu)`,
      shuffledWrong,
      Math.max(10, Math.ceil(shuffledWrong.length * 1.5)),
      `Ôn tập chỉ lỗi sai (đã đảo thứ tự) • ${shuffledWrong.length} câu • Không cộng/trừ ELO`,
      detectedMode,
      'ON-LOI-SAI',
      true
    );
  };

  const handleResetData = () => {
    clearAllUserData();
    refreshData();
    setActiveExam(null);
    setPendingShutdownResult(null);
    setActiveResult(null);
    setCurrentTab('dashboard');
  };

  // Mandatory 14-day Anti-Crack / Copyright Violation lockout
  if (antiCrackLock) {
    return <AntiCrackLockOverlay lockState={antiCrackLock} siteCode={activeSiteCode} />;
  }

  // Mandatory operating hours & maintenance lockout (blocks all interaction across all views)
  if (isSleepLocked) {
    return (
      <SleepLockOverlay
        siteCode={activeSiteCode === LATEST_SITE_CODE ? LATEST_SITE_LABEL : activeSiteCode}
        versionTag={activeVersionTag}
        verifiedGoogleEmail={verifiedGoogleEmail}
      />
    );
  }

  // Mandatory 6-hour daily study lockout to protect memory
  if (dailyStudy.elapsedSeconds >= DAILY_STUDY_LIMIT_SECONDS) {
    return (
      <DailyStudyLockOverlay
        elapsedSeconds={dailyStudy.elapsedSeconds}
        siteCode={activeSiteCode}
        versionTag={activeVersionTag}
      />
    );
  }

  // Windows 7 Aero Shutdown animation after finishing exam before showing result
  // 40 câu trở xuống: 9 - 11 giây (không chờ lâu); 80 câu: 12 - 15 giây
  if (pendingShutdownResult) {
    const finishedQCount =
      pendingShutdownResult.totalQuestions || pendingShutdownResult.questions?.length || 40;
    const shutdownDurationSeconds =
      finishedQCount >= 75 ? 14 : finishedQCount >= 55 ? 12.5 : finishedQCount >= 35 ? 10 : 9.2;
    return (
      <Windows7ShutdownScreen
        durationSeconds={shutdownDurationSeconds}
        siteLabel={activeSiteCode === LATEST_SITE_CODE ? LATEST_SITE_LABEL : activeSiteCode}
        versionTag={activeVersionTag}
        onComplete={() => {
          const done = pendingShutdownResult;
          setPendingShutdownResult(null);
          setActiveResult(done);
        }}
      />
    );
  }

  // If in an active exam, render the full-screen exam runner with top 6-hour guard banner
  if (activeExam?.isActive) {
    return (
      <div className="min-h-screen flex flex-col">
        <DailyStudyWarningBanner
          elapsedSeconds={dailyStudy.elapsedSeconds}
          alarmMuted={alarmMuted}
          isTimerActive={isStudyTimerRunning}
          onToggleMuteAlarm={() => setAlarmMuted((m) => !m)}
          onReplayAlarm={() => {
            setAlarmMuted(false);
            playStudyAlarmSound();
          }}
        />
        <div className="flex-1">
          {!activeExam.lessonDone ? (
            <PreExamExperienceCourse
              examTitle={activeExam.title}
              questionCount={activeExam.questions.length}
              durationMinutes={activeExam.durationMinutes}
              examCode={activeExam.examCode}
              mode={activeExam.mode}
              activeGrade={activeGrade}
              submissions={submissions}
              siteLabel={activeSiteCode === LATEST_SITE_CODE ? LATEST_SITE_LABEL : activeSiteCode}
              versionTag={activeVersionTag}
              onCompleteCourse={() =>
                setActiveExam((prev) => (prev ? { ...prev, lessonDone: true } : prev))
              }
              onCancel={() => setActiveExam(null)}
            />
          ) : !activeExam.setupDone ? (
            <PreExamSetupScreen
              examTitle={activeExam.title}
              questionCount={activeExam.questions.length}
              durationMinutes={activeExam.durationMinutes}
              configSummary={activeExam.configSummary}
              examCode={activeExam.examCode}
              mode={activeExam.mode}
              skipElo={activeExam.skipElo}
              siteLabel={activeSiteCode === LATEST_SITE_CODE ? LATEST_SITE_LABEL : activeSiteCode}
              versionTag={activeVersionTag}
              onSetupComplete={() =>
                setActiveExam((prev) => (prev ? { ...prev, setupDone: true } : prev))
              }
              onCancel={() => setActiveExam(null)}
            />
          ) : (
            <ExamRunner
              key={activeExam.instanceKey || 0}
              examTitle={activeExam.title}
              questions={activeExam.questions}
              durationMinutes={activeExam.durationMinutes}
              configSummary={activeExam.configSummary}
              examCode={activeExam.examCode}
              skipElo={activeExam.skipElo}
              grade={activeExam.grade}
              goldCoins={profile.goldCoins ?? 0}
              onFinishExam={handleFinishExam}
              onExit={() => setActiveExam(null)}
              onSwapK1183Exam={() => {
                const nextK1183 = generateK1183Unit4Exam();
                handleStartExam(
                  nextK1183.title,
                  nextK1183.questions,
                  30,
                  'Đổi đề K1183 • Unit 4 ASEAN • 20 câu (5 WF + 5 Chia thì + 5 Modal + 5 Chia thì) • Không cộng/trừ ELO',
                  'combined',
                  'K1183',
                  true
                );
              }}
            />
          )}
        </div>
      </div>
    );
  }

  // If viewing exam result
  if (activeResult) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
        <Navbar
          currentTab={currentTab}
          onSelectTab={(tab) => {
            setActiveResult(null);
            setCurrentTab(tab);
          }}
          profile={profile}
          isParentMode={isParentMode}
          onToggleParentMode={(isParent) => {
            setIsParentMode(isParent);
            if (isParent) {
              setActiveResult(null);
              setCurrentTab('parent');
            }
          }}
          onResetData={handleResetData}
          onOpenMyScores={() => setIsMyScoresOpen(true)}
          activeGrade={activeGrade}
          onSwitchGrade={handleSwitchGrade}
          activeSiteCode={activeSiteCode}
          activeVersionTag={activeVersionTag}
          proMembership={proMembership}
          themeSettings={themeSettings}
          onUpdateThemeSettings={(newSettings) => setThemeSettings(newSettings)}
        />
        <DailyStudyWarningBanner
          elapsedSeconds={dailyStudy.elapsedSeconds}
          alarmMuted={alarmMuted}
          isTimerActive={isStudyTimerRunning}
          onToggleMuteAlarm={() => setAlarmMuted((m) => !m)}
          onReplayAlarm={() => {
            setAlarmMuted(false);
            playStudyAlarmSound();
          }}
        />
        <main className="flex-1 pb-16">
          <ExamResultView
            submission={activeResult}
            studentName={profile.name}
            onOpenMyScores={() => setIsMyScoresOpen(true)}
            onRetakeExam={() => {
              const isK1883 =
                activeResult.examCode === 'K1883' ||
                activeResult.examTitle.includes('K1883') ||
                activeResult.examCode === 'K1183' ||
                activeResult.examTitle.includes('K1183');
              const isMidterm =
                !isK1883 &&
                (activeResult.examTitle.toLowerCase().includes('giữa kì') ||
                  activeResult.totalQuestions === 40);

              if (isK1883) {
                const k1183 = generateK1183Unit4Exam();
                handleStartExam(
                  k1183.title,
                  k1183.questions,
                  30,
                  'Đổi đề K1183 • Unit 4 ASEAN • 20 câu (5 WF + 5 Chia thì + 5 Modal + 5 Chia thì) • Không cộng/trừ ELO',
                  'combined',
                  'K1183',
                  true
                );
              } else if (isMidterm) {
                const pool = getStoredQuestionBank();
                const randomizedMidterm = generateRandomizedMidtermExam(pool);
                handleStartExam(
                  'Đề thi thử Giữa kì I (Chuẩn 40 câu ma trận mới - Ngẫu nhiên 100%)',
                  randomizedMidterm.questions,
                  45,
                  '40 câu ngẫu nhiên 100% • 45 phút • 30 Trắc nghiệm (7.5đ) + 4 Thì (1.0đ) + 4 Word Form (1.0đ) + 2 Modal (0.5đ)',
                  'combined',
                  randomizedMidterm.examCode
                );
              } else {
                handleStartExam(
                  activeResult.examTitle,
                  shuffleExamQuestions(activeResult.questions, true),
                  Math.round(activeResult.durationSecondsSpent / 60) || 45,
                  activeResult.examTitle,
                  undefined,
                  activeResult.examCode,
                  activeResult.skipElo
                );
              }
            }}
            onGoHome={() => {
              setActiveResult(null);
              setCurrentTab('dashboard');
            }}
            onRemediateMistakes={handleRemediateMistakes}
            onAskChatbotWithMistakes={(wrongQs) => {
              setChatbotMistakesContext(wrongQs);
              setActiveResult(null);
              navigateToTab('ai_tutor');
            }}
            onOpenPuzzle6x6={() => {
              setActiveResult(null);
              navigateToTab('minigame');
            }}
          />
        </main>
        <MyScoresModal
          isOpen={isMyScoresOpen}
          onClose={() => setIsMyScoresOpen(false)}
          profile={profile}
          submissions={submissions}
          onViewSubmission={handleViewSubmission}
          onRefreshProfile={refreshData}
          onOpenExamGenerator={() => {
            setActiveResult(null);
            setCurrentTab('exam_generator');
          }}
        />
      </div>
    );
  }

  const isWallpaperActive = themeSettings.wallpaperEnabled && !!themeSettings.wallpaperUrl;

  return (
    <div className={`min-h-screen flex flex-col font-segoe text-gray-900 relative ${isWallpaperActive ? 'bg-slate-950' : 'bg-slate-50'}`}>
      {/* Background Wallpaper with 80% opacity overlay */}
      {isWallpaperActive && (
        <div className="fixed inset-0 pointer-events-none z-0">
          <img
            src={themeSettings.wallpaperUrl}
            alt="Theme Wallpaper"
            className="w-full h-full object-cover"
          />
          {/* Mờ đi 5% lớp phủ nền */}
          <div className="absolute inset-0 bg-slate-950/5 backdrop-blur-[1px]" />
        </div>
      )}

      <GoogleAuthBar
        profile={profile}
        onRefreshProfile={refreshData}
        onOpenDriveHub={() => navigateToTab('google_drive')}
      />

      <Navbar
        currentTab={currentTab}
        onSelectTab={navigateToTab}
        profile={profile}
        isParentMode={isParentMode}
        onToggleParentMode={(isParent) => {
          setIsParentMode(isParent);
          if (isParent) setCurrentTab('parent');
          else setCurrentTab('dashboard');
        }}
        onResetData={handleResetData}
        onOpenThemeModal={() => setIsThemeModalOpen(true)}
        onOpenCefrModal={() => setIsCefrModalOpen(true)}
        onOpenPhoneModal={() => setIsPhoneModalOpen(true)}
        onOpenMyScores={() => setIsMyScoresOpen(true)}
        activeGrade={activeGrade}
        onSwitchGrade={handleSwitchGrade}
        activeSiteCode={activeSiteCode}
        activeVersionTag={activeVersionTag}
        pendingNextUpdate={Boolean(updateConfig.pendingNextUpdate)}
        proMembership={proMembership}
        verifiedGoogleEmail={verifiedGoogleEmail}
        themeSettings={themeSettings}
        onUpdateThemeSettings={(newSettings) => setThemeSettings(newSettings)}
      />

      <DailyStudyWarningBanner
        elapsedSeconds={dailyStudy.elapsedSeconds}
        alarmMuted={alarmMuted}
        isTimerActive={isStudyTimerRunning}
        onToggleMuteAlarm={() => setAlarmMuted((m) => !m)}
        onReplayAlarm={() => {
          setAlarmMuted(false);
          playStudyAlarmSound();
        }}
      />

      {(() => {
        const currentSchedule = getOperatingScheduleForDate(new Date(), verifiedGoogleEmail);
        if (!currentSchedule.hasPostMaintenanceNotice && !currentSchedule.isMaintenanceWindow) {
          return null;
        }
        return (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-950 px-4 py-2 text-xs font-bold flex flex-wrap items-center justify-center gap-2 relative z-20">
            <span>
              {currentSchedule.hasPostMaintenanceNotice
                ? '📢 Thông báo mới (Từ 08/01/2027): Trang web mở cửa sử dụng từ 06h00 – 21h00 hàng ngày. Thông báo mới sẽ được cập nhật tiếp sau.'
                : '🛠️ Tuần bảo trì 01/01 – 07/01/2027: Tài khoản Khách & doanminhquan247hvb@gmail.com dùng bình thường (06h00 – 21h00); tài khoản đã đăng nhập Google khác đang khóa bảo trì đến 08/01/2027.'}
            </span>
          </div>
        );
      })()}

      {autoUpgradedBanner && (
        <div className="bg-emerald-600 text-white px-4 py-2 text-xs font-bold flex flex-wrap items-center justify-between gap-2 relative z-20">
          <span>
            ✨ Code phiên bản mới đã hoàn tất — Hệ thống tự động cập nhật lên{' '}
            {autoUpgradedBanner.latestCode} ({autoUpgradedBanner.latestVersionTag})!
          </span>
          <button
            type="button"
            onClick={() => setAutoUpgradedBanner(null)}
            className="px-2.5 py-0.5 rounded bg-white/20 hover:bg-white/30 text-white text-[11px]"
          >
            Đóng
          </button>
        </div>
      )}

      <main className="flex-1 pb-16 relative z-10">
        {currentTab === 'dashboard' && (
          <StudyDashboard
            profile={profile}
            recentSubmissions={submissions}
            onNavigateTab={navigateToTab}
            onStartExam={handlePresetExamLaunch}
            onOpenMyScores={() => setIsMyScoresOpen(true)}
            onViewSubmission={handleViewSubmission}
            activeGrade={activeGrade}
            onSwitchGrade={handleSwitchGrade}
            onOpenWordForm120s={handleOpenWordForm120s}
            onOpenStressPlural60s={handleOpenStressPlural60s}
            onOpenHowToLearnAi60s={handleOpenHowToLearnAi60s}
            onOpenUpdateHistory={() => navigateToTab('update_history')}
            activeSiteCode={activeSiteCode}
            proMembership={proMembership}
            verifiedGoogleEmail={verifiedGoogleEmail}
            dailyElapsedSeconds={dailyStudy.elapsedSeconds}
          />
        )}

        {currentTab === 'pro_strategy' && (
          <EnglishMasterProHub
            studentName={profile.name}
            pairingCode={profile.pairingCode}
            onMembershipUpdated={setProMembership}
          />
        )}

        {currentTab === 'public_feed' && (
          <PublicCodeFlyingFeed
            profile={profile}
            onOpenMyScores={() => setIsMyScoresOpen(true)}
            onViewSubmission={handleViewSubmission}
          />
        )}

        {currentTab === 'school_map' && <SchoolMapLocator />}

        {currentTab === 'ai_scan' && (
          <AIScanResultScanner profile={profile} onRefreshProfile={refreshData} />
        )}

        {currentTab === 'exam_generator' && (
          <ExamGenerator
            onStartExam={handleStartExam}
            activeGrade={activeGrade}
            activeSiteCode={activeSiteCode}
            onSwitchGrade={handleSwitchGrade}
            onOpenWordExport={() => navigateToTab('word_export')}
          />
        )}

        {currentTab === 'question_bank' && (
          <QuestionBankManager
            onRefreshBank={refreshData}
            onOpenWordExportHub={() => navigateToTab('word_export')}
          />
        )}

        {currentTab === 'word_export' && (
          <WordExportHub
            activeGrade={activeGrade}
            onStartExam={handleStartExam}
            onOpenStressPlural60s={handleOpenStressPlural60s}
            onOpenHowToLearnAi60s={handleOpenHowToLearnAi60s}
            proMembership={proMembership}
            onNavigatePro={() => navigateToTab('pro_strategy')}
          />
        )}

        {currentTab === 'word_form' && (
          <WordFormHub
            onStartWordFormExam={(qs, customTitle, code) => {
              handleStartExam(
                customTitle || 'Word Form Giữa Kì I: 8 Từ Trọng Tâm (Danh - Động - Tính - Trạng)',
                qs,
                qs.length >= 60 ? 45 : 15,
                code === 'K1190'
                  ? 'K1190: Wordform Ngẫu Nhiên 60 Câu (commune, culture, ethnicity, population)'
                  : `${code === 'K1173' ? 'Bộ từ K1173 Unit 4' : 'Word Form Giữa Kì I'} • 15 phút`,
                'word_form',
                code || 'ENG-WF-GKI',
                code === 'K1190'
              );
            }}
            onStartK1183Exam={() => handlePresetExamLaunch('Kiểm Tra K1183', 'exam-k1183')}
            onOpenPuzzle6x6={() => setCurrentTab('minigame')}
            onOpenWordExport={() => navigateToTab('word_export')}
          />
        )}

        {currentTab === 'units' && (
          <UnitsMatrix
            onStartUnitExam={(unitNum, title, questions) => {
              handleStartExam(title, questions, 15, `Tiếng Anh ${activeGrade} - Kiểm tra Unit ${unitNum}`);
            }}
            onOpenVocabulary={() => setCurrentTab('vocabulary')}
            onOpenGrammar={() => setCurrentTab('grammar')}
            activeGrade={activeGrade}
            onSwitchGrade={handleSwitchGrade}
          />
        )}

        {currentTab === 'vocabulary' && (
          <VocabularyHub
            activeGrade={activeGrade}
            onSwitchGrade={handleSwitchGrade}
            onOpenTranslateExamples={(q) => {
              if (q) setTranslateQuery(q);
              navigateToTab('translate_examples');
            }}
          />
        )}

        {currentTab === 'translate_examples' && (
          <TranslateExampleHub
            activeGrade={activeGrade}
            initialQuery={translateQuery}
            onClearInitialQuery={() => setTranslateQuery('')}
            onSwitchGrade={handleSwitchGrade}
            onBackToVocab={() => navigateToTab('vocabulary')}
          />
        )}

        {currentTab === 'grammar' && (
          <GrammarHub activeGrade={activeGrade} onSwitchGrade={handleSwitchGrade} />
        )}

        {currentTab === 'ai_tutor' && (
          <AITutorChat
            profile={profile}
            submissions={submissions}
            activeGrade={activeGrade}
            initialMistakes={chatbotMistakesContext}
            onClearInitialMistakes={() => setChatbotMistakesContext(undefined)}
            onQuestionBankUpdated={refreshData}
            onOpenQuestionBank={() => navigateToTab('question_bank')}
            onOpenExamGenerator={() => navigateToTab('exam_generator')}
            onNavigateTab={navigateToTab}
          />
        )}

        {(currentTab === 'minigames' ||
          currentTab === 'minigame' ||
          currentTab === 'bingo' ||
          currentTab === 'iq_arena') && (
          <MiniGamesHub
            profile={profile}
            onRefreshProfile={refreshData}
            activeGame={activeMiniGame}
            onSelectGame={setActiveMiniGame}
            activeGrade={activeGrade}
          />
        )}

        {currentTab === 'informatics_python' && (
          <InformaticsPythonHub
            profile={profile}
            onRefreshProfile={refreshData}
          />
        )}

        {currentTab === 'google_meet' && (
          <GoogleMeetHub
            profile={profile}
            proMembership={proMembership}
            initialJoinRoomCode={initialMeetRoomCode}
            onClearInitialRoomCode={() => setInitialMeetRoomCode('')}
            onNavigateEducationUpgrade={() => navigateToTab('pro_strategy')}
          />
        )}

        {currentTab === 'official_channel' && (
          <OfficialChannelHub
            profile={profile}
            activeSiteCode={activeSiteCode}
            activeVersionTag={activeVersionTag}
            proMembership={proMembership}
            verifiedGoogleEmail={verifiedGoogleEmail}
            getFirebaseIdToken={async () =>
              auth?.currentUser ? auth.currentUser.getIdToken() : null
            }
            onNavigatePro={() => navigateToTab('pro_strategy')}
          />
        )}

        {currentTab === 'number_challenge_s3' && (
          <NumberChallengeSeason3Hub
            verifiedGoogleEmail={verifiedGoogleEmail}
            getFirebaseIdToken={async () =>
              auth?.currentUser ? auth.currentUser.getIdToken() : null
            }
          />
        )}

        {currentTab === 'teacher_ethics' && (
          <TeacherEthicsHistoryHub
            verifiedGoogleEmail={verifiedGoogleEmail}
            getFirebaseIdToken={async () =>
              auth?.currentUser ? auth.currentUser.getIdToken() : null
            }
          />
        )}

        {currentTab === 'english_scores' && (
          <EnglishScoreHistoryHub
            verifiedGoogleEmail={verifiedGoogleEmail}
            getFirebaseIdToken={async () =>
              auth?.currentUser ? auth.currentUser.getIdToken() : null
            }
            onViewSubmission={handleViewSubmission}
            onNavigateExamGenerator={() => navigateToTab('exam_generator')}
          />
        )}

        {currentTab === 'google_drive' && (
          <GoogleDriveHub profile={profile} onRefreshProfile={refreshData} />
        )}

        {currentTab === 'update_history' && (
          <UpdateHistoryHub
            onOpenWordForm120s={handleOpenWordForm120s}
            onConfigChanged={setUpdateConfig}
          />
        )}

        {currentTab === 'help_guide' && (
          <UsageGuideHub
            activeGrade={activeGrade}
            proMembership={proMembership}
            verifiedGoogleEmail={verifiedGoogleEmail}
            onNavigateTab={navigateToTab}
            onReplayStartup={(overrideMode) => {
              setStartupTestOverride(overrideMode || null);
              setShowStartup(true);
            }}
          />
        )}

        {currentTab === 'mistakes' && (
          <MistakesAndRemediation
            submissions={submissions}
            studentName={profile.name}
            activeGrade={activeGrade}
            goldCoins={profile.goldCoins ?? 0}
            completedCourseCount={profile.mistakeCourseCompletedCount ?? 0}
            onRefreshProfile={refreshData}
            onRemediateMistakes={handleRemediateMistakes}
          />
        )}

        {currentTab === 'parent' && (
          <ParentDashboard
            profile={profile}
            submissions={submissions}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 py-8 px-4 text-center text-xs text-gray-500 space-y-2 relative z-10">
        <div className="flex flex-wrap items-center justify-center gap-2 font-bold text-gray-700">
          <span>{siteBrandName}</span>
          {hasActiveProTier(proMembership) && (
            <span className="px-2 py-0.5 rounded-full bg-amber-400 text-amber-950 text-[10px] font-black uppercase">
              PRO
            </span>
          )}
          {hasActiveEducationTier(proMembership) && (
            <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black uppercase">
              Eduction
            </span>
          )}
          <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-black border border-indigo-200">
            {t('Phiên bản', 'Version')}: {activeVersionTag}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-[11px] font-black border border-emerald-200">
            {activeSiteCode === LATEST_SITE_CODE ? LATEST_SITE_LABEL : activeSiteCode}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[11px] font-bold border border-amber-200">
            {OFFICIAL_STATUS_NOTICE}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-900 text-[11px] font-bold border border-sky-200">
            Tuần {CURRENT_OFFICIAL_WEEK} • {CURRENT_ROUND_STAGE_LABEL}
          </span>
          <span
            className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-900 text-[11px] font-bold border border-emerald-200 tabular-nums"
            title={`Khởi chạy từ ${SITE_LAUNCH_DATE_LABEL}`}
          >
            Đã hoạt động: {siteUptime.formattedCompact}
          </span>
          <span>•</span>
          <span>{t('Hệ Thống Ôn Thi Tiếng Anh Global Success & Tin học Python', 'Global Success English & Simple English Python Learning System')}</span>
        </div>
        <p className="max-w-2xl mx-auto text-[11px] text-gray-400">
          {t(
            `Giao diện Basic / Aero & Ngôn ngữ Việt–Anh • Lớp 8, 9, 11, 12 • Đấu trường IQ (Dễ 14p / Khó 12p + Nhạc) • Tin học Python bằng tiếng Anh đơn giản • Cảnh báo học 6 tiếng/ngày & Mở cửa ${getOperatingScheduleForDate(new Date(), verifiedGoogleEmail).hoursLabel}.`,
            `Basic / Aero UI & Bilingual VI/EN • Grades 8, 9, 11, 12 • IQ Arena (Easy 14m / Hard 12m + Music) • Simple English Python Coding • 6h Study Guard & Open ${getOperatingScheduleForDate(new Date(), verifiedGoogleEmail).hoursLabel}.`
          )}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          {isOwnerProEmail(verifiedGoogleEmail) && activeSiteCode === LATEST_SITE_CODE ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setStartupTestOverride('standard');
                  setShowStartup(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-sky-300 text-[11px] font-bold border border-slate-700 transition-colors cursor-pointer"
              >
                <span>Thử Startup Chưa ĐK: Windows 7 H10 - 5 (Nhạc cũ ♪)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setStartupTestOverride('pro');
                  setShowStartup(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-amber-950 text-[11px] font-black border border-amber-300 transition-colors cursor-pointer"
              >
                <span>Thử Startup Pro/Edu: Windows 7 H10-5 Pro (YouTube 3:17–3:28 ♪)</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                setStartupTestOverride(null);
                setShowStartup(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-sky-300 text-[11px] font-bold border border-slate-700 transition-colors cursor-pointer"
            >
              <span>
                {activeSiteCode !== LATEST_SITE_CODE
                  ? 'Xem lại Windows Whistler Setup (Nhạc chuông cũ ♪)'
                  : hasActiveEducationTier(proMembership)
                  ? 'Xem lại Startup Windows 7 H10-5 Pro (YouTube 3:17–3:28 ♪)'
                  : 'Xem lại Startup Windows 7 H10 - 5 (Nhạc cũ ♪)'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => navigateToTab('help_guide')}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-900 text-[11px] font-bold border border-sky-200 transition-colors cursor-pointer"
          >
            <span>❓ Hướng dẫn sử dụng (Help • /help)</span>
          </button>
          <button
            type="button"
            onClick={() => setIsBandicamModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-950 hover:bg-emerald-900 text-emerald-200 text-[11px] font-bold border border-emerald-700 transition-colors"
          >
            <span>🎬 Xem Video Mẫu Bandicam</span>
          </button>
        </div>
      </footer>
      {/* Bandicam Reference Video Modal */}
      {isBandicamModalOpen && (
        <div className="fixed inset-0 z-[100000] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-slate-900 border border-white/20 rounded-2xl max-w-2xl w-full p-6 text-white shadow-2xl relative">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-emerald-300">Video Tham Khảo Mẫu (Bandicam)</h3>
              <button
                type="button"
                onClick={() => setIsBandicamModalOpen(false)}
                className="px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold"
              >
                Đóng (X)
              </button>
            </div>
            <div className="rounded-xl overflow-hidden bg-black aspect-video flex items-center justify-center border border-white/10">
              <video
                src={BANDICAM_VIDEO_URL}
                controls
                autoPlay
                className="w-full h-full object-contain"
              />
            </div>
            <p className="text-xs text-zinc-400 mt-3 text-center">
              Video tham khảo gốc (đã bỏ phần đăng nhập theo yêu cầu ở phiên bản K1725 (Chính thức) • 3.5).
            </p>
          </div>
        </div>
      )}
      {/* My Scores Personal Modal */}
      <MyScoresModal
        isOpen={isMyScoresOpen}
        onClose={() => setIsMyScoresOpen(false)}
        profile={profile}
        submissions={submissions}
        onViewSubmission={handleViewSubmission}
        onRefreshProfile={refreshData}
        onOpenExamGenerator={() => setCurrentTab('exam_generator')}
      />
      {/* Theme Customizer Modal */}
      <ThemeCustomizerModal
        isOpen={isThemeModalOpen}
        onClose={() => setIsThemeModalOpen(false)}
        currentSettings={themeSettings}
        onUpdateSettings={(newSettings) => setThemeSettings(newSettings)}
      />
      {/* CEFR ELO Calculator Modal */}
      <CefrEloCalculatorModal
        isOpen={isCefrModalOpen}
        onClose={() => setIsCefrModalOpen(false)}
      />
      {/* Phone OTP Verification Modal */}
      <PhoneOtpAuthModal
        isOpen={isPhoneModalOpen}
        onClose={() => setIsPhoneModalOpen(false)}
        profile={profile}
        onRefreshProfile={refreshData}
      />
      {/* Word Form 8 câu K1183 (<= 120s) Global Lecture Modal */}
      <LessonVideoModal
        isOpen={isWf120Open}
        onClose={() => setIsWf120Open(false)}
        script={wf120Script}
        isLoadingAi={false}
      />
      {/* Background Music Player (Split Free vs Pro) & Lyria AI Generator */}
      <BackgroundMusicPlayer
        proMembership={proMembership}
        onOpenProUpgrade={() => navigateToTab('pro_strategy')}
      />
      {/* Windows Startup Overlay */}
      {showStartup && (
        <Windows10StartupScreen
          siteLabel={activeSiteCode === LATEST_SITE_CODE ? LATEST_SITE_LABEL : activeSiteCode}
          versionTag={activeVersionTag}
          isDowngraded={activeSiteCode !== LATEST_SITE_CODE}
          isProOrEducationActive={hasActiveEducationTier(proMembership)}
          verifiedGoogleEmail={verifiedGoogleEmail}
          initialTestModeOverride={startupTestOverride}
          onComplete={() => {
            setShowStartup(false);
            setStartupTestOverride(null);
          }}
        />
      )}
    </div>
  );
}
