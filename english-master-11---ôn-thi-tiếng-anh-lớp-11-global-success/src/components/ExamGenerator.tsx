import React, { useState, useEffect } from 'react';
import {
  FileText,
  Sparkles,
  Clock,
  Layers,
  CheckCircle,
  AlertCircle,
  BookOpen,
  ArrowRight,
  Zap,
  Target,
  RefreshCw,
  ShieldCheck,
  Award,
  Download,
  BookCheck,
  Play,
} from 'lucide-react';
import { AppGrade, Question, ExamCategoryMode, GradeLevel, BookSeries } from '../types';
import {
  getStoredQuestionBank,
  exportQuestionsToJSON,
  exportQuestionsToCSV,
} from '../services/storage';
import { getProMembershipState, getSiteBrandName } from './EnglishMasterProHub';
import { getStoredUpdateConfig, LATEST_SITE_CODE, LATEST_SITE_LABEL } from '../data/updateReleases';
import {
  RARITY_LEGEND_ITEMS,
  TopicRarityTier,
  getPresetExamRarityTier,
  getRarityCardVisuals,
  shouldShowRarityEffects,
} from '../utils/rarityStyles';
import {
  generateExamWithDeduplication,
  clearUsedQuestionFingerprints,
  getUsedQuestionFingerprints,
  generateRandomizedMidtermExam,
  generateBoard8WordFormExam,
  generateUnit123VocabularyExam,
  generateK1173WordFormExam,
  generateK1183Unit4Exam,
  generateK1190WordForm60RandomExam,
  generateUnit4Mcq40Exam,
  generateUnit4WrittenExam,
  generateUnit4Mixed40Exam,
  shuffleArray,
  shuffleExamQuestions,
} from '../utils/examEngine';
import { MIDTERM_STANDARD_40_QUESTIONS } from '../data/midtermExamData';
import { PRESET_EXAMS } from '../data/curriculum';
import { WORD_FORM_QUIZ_QUESTIONS } from '../data/wordFormBank';
import { UNIT4_COMPREHENSIVE_BANK } from '../data/unit4ComprehensiveBank';
import { GRADE_8_K1190_50_QUESTIONS } from '../data/grade8K1190PartsOfSpeechBank';
import { GRADE_8_K1190_5877_QUESTIONS } from '../data/grade8K1190UpgradeBank';
import { K1190_5927_UNIT1_TO_12_BANK } from '../data/k11905927Bank';
import { K1190_WORDFORM_60_BANK } from '../data/k1190Wordform60Bank';
import { downloadQuestionsAsWordDocx } from '../utils/wordExporter';
import { RedRareBankModal } from './RedRareBankModal';
import { RainbowProgressBar } from './RainbowProgressBar';
import { getRedRareProgressStats } from '../utils/redRareBankProgress';

interface ExamGeneratorProps {
  onStartExam: (
    title: string,
    questions: Question[],
    durationMinutes: number | null,
    configSummary: string,
    mode?: ExamCategoryMode,
    examCode?: string,
    skipElo?: boolean
  ) => void;
  activeGrade?: AppGrade;
  activeSiteCode?: string;
  onSwitchGrade?: (grade: AppGrade) => void;
  onOpenWordExport?: () => void;
}

function triggerFileDownload(content: string, fileName: string, mimeType: string) {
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

export const ExamGenerator: React.FC<ExamGeneratorProps> = ({
  onStartExam,
  activeGrade = 11,
  activeSiteCode,
  onSwitchGrade,
  onOpenWordExport,
}) => {
  const [liveSiteCode, setLiveSiteCode] = useState<string>(
    () => activeSiteCode || getStoredUpdateConfig().activeCode || LATEST_SITE_CODE
  );

  useEffect(() => {
    if (activeSiteCode) {
      setLiveSiteCode(activeSiteCode);
    }
  }, [activeSiteCode]);

  useEffect(() => {
    const syncSite = () => {
      setLiveSiteCode(getStoredUpdateConfig().activeCode || LATEST_SITE_CODE);
    };
    window.addEventListener('em11_update_config_changed', syncSite);
    return () => window.removeEventListener('em11_update_config_changed', syncSite);
  }, []);

  const rarityEnabled = shouldShowRarityEffects(liveSiteCode);
  const cardVisual = (tier: TopicRarityTier) => getRarityCardVisuals(tier, rarityEnabled);

  const [redRareModalState, setRedRareModalState] = useState<{
    isOpen: boolean;
    tab: 'check' | 'download';
  }>({ isOpen: false, tab: 'check' });
  const [redRareProgress, setRedRareProgress] = useState(() => getRedRareProgressStats('core_103'));

  useEffect(() => {
    const syncRedProgress = () => {
      setRedRareProgress(getRedRareProgressStats('core_103'));
    };
    window.addEventListener('em11_red_rare_progress_changed', syncRedProgress);
    return () => window.removeEventListener('em11_red_rare_progress_changed', syncRedProgress);
  }, []);

  // Top-level View: 'presets' (Kho đề có sẵn) vs 'custom' (Tạo đề theo yêu cầu)
  const [activeView, setActiveView] = useState<'presets' | 'custom'>('presets');
  const [presetFilter, setPresetFilter] = useState<'all' | 'midterm' | 'unit_test' | 'topic'>('all');

  // Practice Mode selection (3 independent modes + combined)
  const [selectedMode, setSelectedMode] = useState<ExamCategoryMode>('multiple_choice');

  // Education Level & Grade
  const [grade, setGrade] = useState<GradeLevel>(activeGrade);
  const [bookSeries, setBookSeries] = useState<BookSeries>('Global Success');

  useEffect(() => {
    setGrade(activeGrade);
  }, [activeGrade]);

  // Question Count depending on mode
  // Trắc nghiệm: 20, 25, 40, 50
  // Word Form: 5, 7, 10, 12
  // Chia thì: 10, 12, 15, 20
  // Combined: 40
  const [mcqCount, setMcqCount] = useState<number>(20);
  const [wordFormCount, setWordFormCount] = useState<number>(5);
  const [tensesCount, setTensesCount] = useState<number>(10);
  const [combinedCount, setCombinedCount] = useState<number>(40);
  const [k5927Count, setK5927Count] = useState<number>(25);

  // Time limit (minutes, or null for untimed)
  const [durationMinutes, setDurationMinutes] = useState<number | null>(45);

  // Difficulty & Unit scope
  const [difficulty, setDifficulty] = useState<'basic' | 'medium' | 'advanced' | 'mixed'>('mixed');
  const [unitScope, setUnitScope] = useState<'all' | 'unit4' | 'u123'>('all');

  // Deduplication toggle
  const [deduplicate, setDeduplicate] = useState<boolean>(true);

  // Empty pool warning modal state
  const [poolDepletedModal, setPoolDepletedModal] = useState<{
    show: boolean;
    availableCount: number;
    requestedCount: number;
    pendingAction: () => void;
  } | null>(null);

  // AI generation loading
  const [isGeneratingAI, setIsGeneratingAI] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [resetNotice, setResetNotice] = useState<string | null>(null);

  // Stats on used fingerprints
  const usedCount = getUsedQuestionFingerprints().size;

  const getActiveQuestionCount = (): number => {
    switch (selectedMode) {
      case 'multiple_choice':
        return mcqCount;
      case 'word_form':
        return wordFormCount;
      case 'tenses':
        return tensesCount;
      case 'combined':
        return combinedCount;
    }
  };

  const handleLaunchPreset = (presetId: string) => {
    if (presetId === 'exam-midterm-1') {
      const pool = getStoredQuestionBank();
      const generated = generateRandomizedMidtermExam(pool);
      const summary = `Đề thi Giữa kì I Chuẩn ma trận mới • 40 câu ngẫu nhiên 100% • 45 phút • 30 Trắc nghiệm (7.5đ) + 4 Thì (1.0đ) + 4 Word Form (1.0đ) + 2 Modal Verbs (0.5đ) • Tính điểm ELO`;
      onStartExam(
        'Đề thi thử Giữa kì I (Chuẩn 40 câu ma trận mới - Ngẫu nhiên 100%)',
        generated.questions,
        45,
        summary,
        'combined',
        generated.examCode
      );
      return;
    }

    if (presetId === 'exam-wordform-8') {
      onStartExam(
        'Word Form Giữa Kì I: 8 Từ Trọng Tâm (Danh - Động - Tính - Trạng)',
        shuffleExamQuestions(WORD_FORM_QUIZ_QUESTIONS, true),
        15,
        '8 câu Word Form Giữa Kì I (Đã đảo câu) • 15 phút • Trừ điểm ký tự chuẩn',
        'word_form',
        'ENG-WF-GKI-8WORDS'
      );
      return;
    }

    if (presetId === 'exam-wordform-k1173') {
      const generated = generateK1173WordFormExam();
      onStartExam(
        generated.title,
        generated.questions,
        12,
        'Word Form K1173 Unit 4 (apply, contribute, volunteer, promote, qualify, select, participate) • 7 câu • 12 phút',
        'word_form',
        'K1173',
        false
      );
      return;
    }

    if (presetId === 'exam-k1183' || presetId === 'exam-k1883') {
      const generated = generateK1183Unit4Exam();
      onStartExam(
        generated.title,
        generated.questions,
        30,
        'Đổi đề K1183 Unit 4 ASEAN • 20 câu (5 Word Form không gợi ý + 5 Chia thì + 5 Modal + 5 Chia thì) • Không cộng/trừ ELO',
        'combined',
        'K1183',
        true
      );
      return;
    }

    if (presetId === 'exam-k1190-wf-60') {
      const generated = generateK1190WordForm60RandomExam();
      onStartExam(
        generated.title,
        generated.questions,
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
      const generated = generateUnit4Mcq40Exam(pool, grade);
      onStartExam(
        generated.title,
        generated.questions,
        45,
        `Đề Unit 4 Trắc Nghiệm 40 Câu (Lớp ${grade}) • 4 lựa chọn A, B, C, D ngẫu nhiên • 0.25đ/câu • Thang điểm 10 & ELO`,
        'multiple_choice',
        generated.examCode,
        false
      );
      return;
    }

    if (presetId === 'exam-unit-4-written-40') {
      const pool = getStoredQuestionBank();
      const generated = generateUnit4WrittenExam(pool, grade, 40);
      onStartExam(
        generated.title,
        generated.questions,
        45,
        `Đề Unit 4 Tự Luận ${generated.questions.length} Câu Ngẫu Nhiên (Word Form, Chia thì & Viết câu) • Lớp ${grade}`,
        'combined',
        generated.examCode,
        false
      );
      return;
    }

    if (presetId === 'exam-unit-4-mixed-40') {
      const pool = getStoredQuestionBank();
      const generated = generateUnit4Mixed40Exam(pool, grade);
      onStartExam(
        generated.title,
        generated.questions,
        45,
        `Ôn Tập Unit 4 Tổng Hợp 40 Câu Ngẫu Nhiên (24 Trắc nghiệm ABCD + 16 Tự luận) • Lớp ${grade}`,
        'combined',
        generated.examCode,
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
    } else if (presetId === 'exam-k1190-5927') {
      const targetCount = Math.max(1, Math.min(40, Math.round(k5927Count || 25)));
      const g8Extra = pool.filter((q) => (q.grade || 11) === 8 && !q.id.startsWith('k5927-'));
      const coreWf = shuffleArray(K1190_5927_UNIT1_TO_12_BANK.filter((q) => q.questionType === 'word_form'));
      const coreTenses = shuffleArray(K1190_5927_UNIT1_TO_12_BANK.filter((q) => q.questionType === 'tenses' || q.questionType === 'tense_form'));
      const coreRewrite = shuffleArray(K1190_5927_UNIT1_TO_12_BANK.filter((q) => q.questionType === 'sentence_transformation'));
      const coreOther = shuffleArray(
        K1190_5927_UNIT1_TO_12_BANK.filter(
          (q) => q.questionType !== 'word_form' && q.questionType !== 'tenses' && q.questionType !== 'tense_form' && q.questionType !== 'sentence_transformation'
        )
      );
      const interleaved: Question[] = [];
      const maxLen = Math.max(coreWf.length, coreTenses.length, coreRewrite.length, coreOther.length);
      for (let i = 0; i < maxLen; i++) {
        if (coreWf[i]) interleaved.push(coreWf[i]);
        if (coreTenses[i]) interleaved.push(coreTenses[i]);
        if (coreRewrite[i]) interleaved.push(coreRewrite[i]);
        if (coreOther[i]) interleaved.push(coreOther[i]);
      }
      const merged = [...interleaved, ...shuffleArray(g8Extra)];
      const picked = shuffleExamQuestions(merged.slice(0, targetCount), true);
      onStartExam(
        `Đề Lớp 8 (Phiên bản 3.0): Unit 1–12 • 4 Từ Gốc WF, Chia Thì & Lượng Từ (${picked.length} câu)`,
        picked,
        Math.max(10, Math.round(picked.length * 1.2)),
        `Unit 1–12 • ${picked.length} câu ngẫu nhiên (1–40) • Đã đảo câu & đáp án`,
        'combined',
        'K1200-UNIT1-12',
        false
      );
      return;
    } else if (presetId === 'exam-k1190-5877') {
      const upgradePool = pool.filter((q) => q.id.startsWith('g8-k1190-5877-'));
      const sourcePool = upgradePool.length >= 20 ? upgradePool : GRADE_8_K1190_5877_QUESTIONS;
      selected = shuffleExamQuestions(shuffleArray(sourcePool).slice(0, 25), true);
    } else if (presetId === 'exam-k1190-5873') {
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

    onStartExam(
      preset.title,
      selected,
      preset.durationMinutes,
      `${preset.title} • ${selected.length} câu • Đã đảo câu hỏi • ${preset.skipElo ? 'Ôn thi trước • Không ELO' : 'Thang điểm 10 & ELO'}`,
      launchMode,
      preset.examCode || preset.id.toUpperCase(),
      Boolean(preset.skipElo)
    );
  };

  const handleLaunchExam = (forceAllowRecycle = false) => {
    setAiError(null);
    const count = getActiveQuestionCount();

    // If Standard Midterm 40 questions is requested in combined mode (when not Unit 4)
    if (selectedMode === 'combined' && count === 40 && grade === 11 && unitScope !== 'unit4') {
      const pool = getStoredQuestionBank();
      const generated = generateRandomizedMidtermExam(pool);
      const summary = `Đề thi Giữa kì I Chuẩn ma trận mới • 40 câu ngẫu nhiên 100% • ${
        durationMinutes ? `${durationMinutes} phút` : 'Không giới hạn thời gian'
      } • 30 Trắc nghiệm (7.5đ) + 4 Thì (1.0đ) + 4 Word Form (1.0đ) + 2 Modal Verbs (0.5đ) • Tính điểm ELO`;
      onStartExam(
        'Đề thi thử Giữa kì I (Chuẩn 40 câu ma trận mới - Ngẫu nhiên 100%)',
        generated.questions,
        durationMinutes,
        summary,
        'combined',
        generated.examCode
      );
      return;
    }

    if (selectedMode === 'combined' && unitScope === 'unit4') {
      const pool = getStoredQuestionBank();
      const generated = generateUnit4Mixed40Exam(pool, grade);
      onStartExam(
        generated.title,
        generated.questions,
        durationMinutes,
        `Ôn Tập Unit 4 Tổng Hợp 40 Câu Ngẫu Nhiên (24 Trắc nghiệm ABCD + 16 Tự luận) • Lớp ${grade}`,
        'combined',
        generated.examCode
      );
      return;
    }

    if (selectedMode === 'multiple_choice' && count === 40 && unitScope === 'unit4') {
      const pool = getStoredQuestionBank();
      const generated = generateUnit4Mcq40Exam(pool, grade);
      const summary = `Đề Unit 4 Trắc Nghiệm 40 Câu • Lớp ${grade} (${bookSeries}) • ${
        durationMinutes ? `${durationMinutes} phút` : 'Không giới hạn thời gian'
      } • 0.25đ/câu • Chấm điểm thang điểm 10 & ELO`;
      onStartExam(
        generated.title,
        generated.questions,
        durationMinutes,
        summary,
        'multiple_choice',
        generated.examCode
      );
      return;
    }

    const pool = getStoredQuestionBank();
    const unitsFilter = unitScope === 'unit4' ? [4] : unitScope === 'u123' ? [1, 2, 3] : [];
    const result = generateExamWithDeduplication({
      mode: selectedMode,
      questionCount: count,
      grade,
      bookSeries,
      units: unitsFilter,
      difficulty,
      deduplicate: forceAllowRecycle ? false : deduplicate,
      pool,
    });

    if (result.isPoolDepleted && deduplicate && !forceAllowRecycle) {
      // Prompt user with option to reuse or clear memory
      setPoolDepletedModal({
        show: true,
        availableCount: result.availableCount,
        requestedCount: count,
        pendingAction: () => handleLaunchExam(true),
      });
      return;
    }

    let modeNameVi = 'Trắc nghiệm ABCD';
    if (selectedMode === 'word_form') modeNameVi = 'Word Form (Biến đổi từ loại)';
    else if (selectedMode === 'tenses') modeNameVi = 'Chia thì tiếng Anh';
    else if (selectedMode === 'combined') modeNameVi = 'Đề kết hợp các dạng bài';

    const summary = `${modeNameVi} • Lớp ${grade} (${bookSeries}) • ${result.questions.length} câu • ${
      durationMinutes ? `${durationMinutes} phút` : 'Không giới hạn thời gian'
    } • Chấm điểm theo thang điểm 10 & ELO`;

    onStartExam(
      result.title,
      result.questions,
      durationMinutes,
      summary,
      selectedMode,
      result.examCode
    );
  };

  const handleLaunchBoard8WordForm = (count: number) => {
    const generated = generateBoard8WordFormExam(count);
    const duration = count <= 7 ? 10 : 15;
    const summary = `Chuyên đề 8 từ Word Form bảng lớp học • ${count} câu • ${duration} phút • Thang điểm 10 • Áp dụng thuật toán trừ lỗi ký tự`;
    onStartExam(
      generated.title,
      generated.questions,
      duration,
      summary,
      'word_form',
      generated.examCode
    );
  };

  const handleLaunchUnit123Vocab = (count: number) => {
    const pool = getStoredQuestionBank();
    const generated = generateUnit123VocabularyExam(count, pool);
    const duration = count <= 20 ? 15 : count <= 30 ? 25 : 40;
    const summary = `Chuyên đề Trắc nghiệm Từ vựng Unit 1, 2, 3 • ${count} câu • ${duration} phút • Thang điểm 10 • Xáo trộn 100% ABCD`;
    onStartExam(
      generated.title,
      generated.questions,
      duration,
      summary,
      'multiple_choice',
      generated.examCode
    );
  };

  const handleResetDeduplication = () => {
    clearUsedQuestionFingerprints();
    setResetNotice('Đã xóa lịch sử câu hỏi đã làm! Bạn có thể làm lại toàn bộ kho đề mà không bị trùng lặp lại.');
    setPoolDepletedModal(null);
    window.setTimeout(() => setResetNotice(null), 3500);
  };

  const topicScrollRef = React.useRef<HTMLDivElement>(null);

  const scrollTopics = (direction: 'left' | 'right') => {
    if (topicScrollRef.current) {
      const amount = direction === 'left' ? -350 : 350;
      topicScrollRef.current.scrollBy({ left: amount, behavior: 'smooth' });
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-8">
      {/* Page Title & K1186 Switcher */}
      <div className="text-center space-y-3">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
          <Target className="w-3.5 h-3.5" />
          <span>
            {getSiteBrandName(getProMembershipState())} • Lớp 8, 9, 11, 12 •{' '}
            {liveSiteCode === LATEST_SITE_CODE ? LATEST_SITE_LABEL : liveSiteCode} • Phiên bản 3.7
          </span>
        </div>
        {resetNotice && (
          <div className="max-w-xl mx-auto px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
            {resetNotice}
          </div>
        )}
        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
          Tạo Đề Thi &amp; Bài Tập Tự Luyện
        </h1>
        <p className="text-sm text-slate-600 max-w-xl mx-auto">
          Hỗ trợ Tiếng Anh 8 (Unit 1–12), Tiếng Anh 9 (Mới • 12 Unit Global Success), Tiếng Anh 11 (K1183, K1173, Giữa kì I) và Tiếng Anh 12 (Mã K1186). Tự động chấm điểm thang 10 và phát hiện lỗi ký tự.
        </p>
        <div className="inline-flex flex-wrap items-center justify-center gap-1.5 p-1.5 rounded-2xl bg-white border-2 border-indigo-200 shadow-xs">
          <span className="text-[11px] font-black text-indigo-900 px-2 flex items-center gap-1">
            <RefreshCw className="w-3.5 h-3.5 text-indigo-600" />
            <span>Chọn khối lớp:</span>
          </span>
          {([
            { g: 8 as const, label: 'Lớp 8 (12 Unit)' },
            { g: 9 as const, label: 'Lớp 9 (Mới • 12 Unit)' },
            { g: 11 as const, label: 'Lớp 11 (10 Unit)' },
            { g: 12 as const, label: 'Lớp 12 (10 Unit)' },
          ]).map((opt) => (
            <button
              key={opt.g}
              type="button"
              onClick={() => {
                setGrade(opt.g);
                onSwitchGrade?.(opt.g);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                grade === opt.g
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700'
              }`}
            >
              {opt.label}
            </button>
          ))}
          {onOpenWordExport && (
            <button
              type="button"
              onClick={onOpenWordExport}
              className="px-3 py-1.5 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-all"
            >
              Mở Tạo &amp; In Word (.docx)
            </button>
          )}
        </div>
      </div>

      {/* Top View Selector: Kho Đề Tuyển Chọn vs Tự Tạo Đề */}
      <div className="flex items-center justify-center">
        <div className="p-1 rounded-2xl bg-slate-200/80 border border-slate-300/80 inline-flex gap-1.5 shadow-2xs">
          <button
            type="button"
            onClick={() => setActiveView('presets')}
            className={`px-5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold flex items-center gap-2 transition-all ${
              activeView === 'presets'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-700 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Kho Đề Tuyển Chọn ({PRESET_EXAMS.length} Đề Có Sẵn)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveView('custom')}
            className={`px-5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold flex items-center gap-2 transition-all ${
              activeView === 'custom'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-700 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Tự Tạo Đề Theo Dạng Bài (ABCD / Word Form / Thì)</span>
          </button>
        </div>
      </div>

      {/* THANH KÉO NGANG CHỦ ĐỀ LUYỆN THI (HORIZONTAL TOPIC CAROUSEL) */}
      <div className="bg-white/85 backdrop-blur-md rounded-2xl border border-indigo-100 p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5 flex-wrap">
              <span>Chủ đề &amp; Chuyên đề trọng tâm</span>
              <span className="text-[10px] text-indigo-600 font-semibold lowercase bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-200">
                kéo thanh ngang để xem thêm
              </span>
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => scrollTopics('left')}
              className="p-1.5 rounded-lg border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50 text-slate-600 transition-colors"
              title="Kéo sang trái"
            >
              <ArrowRight className="w-3.5 h-3.5 rotate-180" />
            </button>
            <button
              type="button"
              onClick={() => scrollTopics('right')}
              className="p-1.5 rounded-lg border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50 text-slate-600 transition-colors"
              title="Kéo sang phải"
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Rarity Legend (Visible ONLY on K1846 BETA; disappears when downgraded!) */}
        {rarityEnabled ? (
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="text-[11px] font-black text-slate-800">
              Hệ thống độ hiếm {liveSiteCode === LATEST_SITE_CODE ? LATEST_SITE_LABEL : liveSiteCode}:
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              {RARITY_LEGEND_ITEMS.map((item) => (
                <div
                  key={item.tier}
                  className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2 py-1"
                >
                  <span className={`w-3 h-3 rounded-sm shrink-0 ${item.swatchClass}`} />
                  <span className="font-bold text-slate-900">{item.colorName}:</span>
                  <span className="text-slate-600">{item.meaning}</span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600">
            Đang ở phiên bản hạ cấp <strong>{liveSiteCode}</strong> — Hiệu ứng độ hiếm chủ đề đã tự động ẩn (chuyển về <strong>{LATEST_SITE_LABEL}</strong> trong Lịch sử cập nhật để hiển thị lại).
          </div>
        )}

        {/* Horizontal Scroll Track */}
        <div
          ref={topicScrollRef}
          className="flex gap-3 overflow-x-auto pb-2 scroll-smooth scrollbar-thin scrollbar-thumb-indigo-200 scrollbar-track-transparent snap-x"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          {/* 1. HIỆU ỨNG XANH DƯƠNG + TÍM: Ôn Tập Unit 4 Trắc Nghiệm & Tự Luận (40 Câu Ngẫu Nhiên) + Tải file dữ liệu */}
          {(() => {
            const v = cardVisual('dual_blue_purple');
            return (
              <div
                className={`min-w-[345px] sm:min-w-[420px] p-4 rounded-xl shrink-0 snap-start flex flex-col justify-between ${v.cardClass}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold mb-1.5 flex-wrap">
                    {rarityEnabled ? (
                      <span className={`px-2 py-0.5 rounded-md ${v.tagClass}`}>
                        {v.tagLabel}
                      </span>
                    ) : (
                      <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                        Unit 4 • 40 Câu
                      </span>
                    )}
                    <span className={v.headerTintClass}>ko / đề của sở • 40 Câu</span>
                  </div>
                  <h4
                    onClick={() => handleLaunchPreset('exam-unit-4-mixed-40')}
                    className="text-sm font-black text-slate-900 leading-snug cursor-pointer hover:text-indigo-700 transition-colors"
                    title="Bấm để mở bài thi Ôn Tập Unit 4 (40 câu ngẫu nhiên)"
                  >
                    Ôn Tập Unit 4: Trắc Nghiệm &amp; Tự Luận (40 Câu Ngẫu Nhiên)
                  </h4>
                  <p className="text-[11px] text-slate-700 mt-1">
                    Thi giữa kì, cuối kì &amp; tuyển sinh rất hiếm: 40 câu Trắc nghiệm ABCD, Tự luận hoặc Tổng hợp TN + TL ngẫu nhiên kèm tải file dữ liệu.
                  </p>
                </div>
                <div className="mt-3 space-y-1.5">
                  <button
                    type="button"
                    onClick={() => handleLaunchPreset('exam-unit-4-mixed-40')}
                    className="w-full py-2 px-3 rounded-lg bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white text-xs font-black shadow-sm transition-all flex items-center justify-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5 fill-white" />
                    <span>Vào Mở Làm Bài Ngay (40 Câu Tổng Hợp)</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleLaunchPreset('exam-unit-4-mcq-40')}
                      className="flex-1 py-1.5 px-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-black shadow-2xs transition-all whitespace-nowrap"
                    >
                      Trắc nghiệm (40)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLaunchPreset('exam-unit-4-written-40')}
                      className="flex-1 py-1.5 px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-black shadow-2xs transition-all whitespace-nowrap"
                    >
                      Tự luận (40)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLaunchPreset('exam-unit-4-mixed-40')}
                      className="flex-1 py-1.5 px-2.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-[11px] font-black shadow-2xs transition-all whitespace-nowrap"
                    >
                      TN + TL (40)
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const pool = getStoredQuestionBank();
                        const generated = generateUnit4Mixed40Exam(pool, grade);
                        downloadQuestionsAsWordDocx(generated.questions, {
                          title: `ĐỀ ÔN TẬP UNIT 4 (TRẮC NGHIỆM & TỰ LUẬN) — 40 CÂU LỚP ${grade}`,
                          subtitle:
                            '24 câu Trắc nghiệm ABCD + 16 câu Tự luận Word Form, Chia thì & Viết câu • Đã trộn ngẫu nhiên • Kèm đáp án',
                          fileName: `De_Unit4_TN_TuLuan_40Cau_Lop${grade}_${new Date().toISOString().slice(0, 10)}.docx`,
                          shuffleQuestionsAndOptions: true,
                          includeAnswerKey: true,
                          includeTeachingNotes: true,
                        });
                      }}
                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black shadow-2xs transition-all whitespace-nowrap flex items-center justify-center gap-1"
                    >
                      <Download className="w-3 h-3" />
                      <span>Tải Word (.docx)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const pool = getStoredQuestionBank();
                        const generated = generateUnit4Mixed40Exam(pool, grade);
                        const json = exportQuestionsToJSON(generated.questions);
                        triggerFileDownload(
                          json,
                          `DuLieu_Unit4_40Cau_Lop${grade}_${new Date().toISOString().slice(0, 10)}.json`,
                          'application/json;charset=utf-8'
                        );
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-[11px] font-black shadow-2xs transition-all whitespace-nowrap flex items-center gap-1"
                      title="Tải file dữ liệu JSON 40 câu Unit 4 ngẫu nhiên"
                    >
                      <Download className="w-3 h-3" />
                      <span>Tải dữ liệu (.json)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const pool = getStoredQuestionBank();
                        const generated = generateUnit4Mixed40Exam(pool, grade);
                        const csv = exportQuestionsToCSV(generated.questions);
                        triggerFileDownload(
                          '\uFEFF' + csv,
                          `DuLieu_Unit4_40Cau_Lop${grade}_${new Date().toISOString().slice(0, 10)}.csv`,
                          'text/csv;charset=utf-8'
                        );
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-800 text-white text-[11px] font-black shadow-2xs transition-all whitespace-nowrap"
                      title="Tải bảng dữ liệu CSV 40 câu Unit 4"
                    >
                      .csv
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* 2. ĐỎ (CHÁY RẤT RẤT LÀ HIẾM): Đề Tuyển Chọn Chuyên Sâu Unit 4 Full 103 Câu + Kiểm tra đáp án + Tải theo tiến độ % 7 sắc cầu vòng */}
          {(() => {
            const v = cardVisual('ultra_fire_red');
            return (
              <div
                className={`min-w-[330px] sm:min-w-[385px] p-4 rounded-xl shrink-0 snap-start flex flex-col justify-between ${v.cardClass}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold mb-1.5">
                    {rarityEnabled ? (
                      <span className={`px-2 py-0.5 rounded-md ${v.tagClass}`}>
                        {v.tagLabel}
                      </span>
                    ) : (
                      <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                        Unit 4 Full
                      </span>
                    )}
                    <span className={v.headerTintClass}>103 Câu Sát Hạch</span>
                  </div>
                  <h4
                    onClick={() => handleLaunchPreset('exam-unit-4-full-103')}
                    className="text-sm font-black text-slate-900 leading-snug cursor-pointer hover:text-red-700 transition-colors"
                  >
                    Siêu Đề Unit 4 Full 103 Câu &amp; Nâng Cao Tuyển Sinh
                  </h4>
                  <p className="text-[11px] text-slate-700 mt-1">
                    Bộ tổng lực 103 câu phân loại C1–C1+: làm bài, kiểm tra đáp án từng câu &amp; tải file ngân hàng theo tiến độ % (7 sắc cầu vòng).
                  </p>
                  <div className="mt-2.5 p-2 rounded-lg bg-white/85 border border-red-200/80">
                    <RainbowProgressBar
                      percent={redRareProgress.percent}
                      label="Tiến độ Đỏ Hiếm (7 sắc)"
                      subLabel={`${redRareProgress.checkedCount}/${redRareProgress.totalCount}`}
                      showColorStops={true}
                      compact={true}
                    />
                  </div>
                </div>
                <div className="mt-3 space-y-1.5">
                  <button
                    type="button"
                    onClick={() => handleLaunchPreset('exam-unit-4-full-103')}
                    className="w-full py-1.5 px-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-black shadow-2xs transition-all flex items-center justify-center gap-1"
                  >
                    <Play className="w-3.5 h-3.5 fill-white" />
                    <span>Vào Mở Làm Bài (103 câu)</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setRedRareModalState({ isOpen: true, tab: 'check' })}
                      className="flex-1 py-1.5 px-2.5 rounded-lg bg-white hover:bg-red-50 text-red-800 border border-red-300 text-[11px] font-black shadow-2xs transition-all flex items-center justify-center gap-1 whitespace-nowrap"
                    >
                      <BookCheck className="w-3.5 h-3.5" />
                      <span>Kiểm tra đáp án</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRedRareModalState({ isOpen: true, tab: 'download' })}
                      className="flex-1 py-1.5 px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-black shadow-2xs transition-all flex items-center justify-center gap-1 whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Tải file theo %</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* 3. VÀNG (QUÁ VIP ÔN THI TUYỂN SINH): Đổi Đề K1183 (Unit 4 • 20 câu) */}
          {(() => {
            const v = cardVisual('super_vip_gold');
            return (
              <div
                className={`min-w-[290px] sm:min-w-[330px] p-4 rounded-xl shrink-0 snap-start flex flex-col justify-between ${v.cardClass}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold mb-1.5">
                    {rarityEnabled ? (
                      <span className={`px-2 py-0.5 rounded-md ${v.tagClass}`}>
                        {v.tagLabel}
                      </span>
                    ) : (
                      <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                        K1183 • Unit 4
                      </span>
                    )}
                    <span className={v.headerTintClass}>Không ELO</span>
                  </div>
                  <h4 className="text-sm font-black text-slate-900 leading-snug">
                    Đổi Đề K1183 (Unit 4 • 20 câu)
                  </h4>
                  <p className="text-[11px] text-slate-600 mt-1">
                    Kho 59 câu đổi câu &amp; đổi đề mỗi lần nhấn: 5 Word Form (không gợi ý) + 5 Chia thì + 5 Modal + 5 Chia thì.
                  </p>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleLaunchPreset('exam-k1183')}
                    className="flex-1 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-black shadow-2xs transition-all flex items-center justify-center gap-1"
                  >
                    <span>Đổi đề K1183 ngay</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLaunchPreset('exam-wordform-k1173')}
                    className="px-2.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-black shadow-2xs transition-all"
                  >
                    WF K1173
                  </button>
                </div>
              </div>
            );
          })()}

          {/* 4. TÍM (VIP): Giữa kì I Ngẫu Nhiên 100% */}
          {(() => {
            const v = cardVisual('vip_purple');
            return (
              <div
                className={`min-w-[270px] sm:min-w-[300px] p-4 rounded-xl shrink-0 snap-start flex flex-col justify-between ${v.cardClass}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold mb-1.5">
                    {rarityEnabled ? (
                      <span className={`px-2 py-0.5 rounded-md ${v.tagClass}`}>
                        {v.tagLabel}
                      </span>
                    ) : (
                      <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                        Chuẩn Ma Trận
                      </span>
                    )}
                    <span className={v.headerTintClass}>Ngẫu Nhiên 100%</span>
                  </div>
                  <h4 className="text-sm font-black text-slate-900 leading-snug">
                    Giữa kì I Ngẫu Nhiên 100% (40 câu)
                  </h4>
                  <p className="text-[11px] text-slate-600 mt-1">
                    30 ABCD (7.5đ) + 4 Thì (1.0đ) + 4 Word Form (1.0đ) + 2 Modal (0.5đ).
                  </p>
                </div>
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() => handleLaunchPreset('exam-midterm-1')}
                    className="w-full py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-black shadow-2xs transition-all flex items-center justify-center gap-1"
                  >
                    <span>Làm đề Giữa Kì I (40 câu)</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })()}

          {/* 5. TÍM (VIP): Bộ Đề Có Sẵn Lớp 12 (Mã K1186) */}
          {(() => {
            const v = cardVisual('vip_purple');
            return (
              <div
                className={`min-w-[290px] sm:min-w-[330px] p-4 rounded-xl shrink-0 snap-start flex flex-col justify-between ${v.cardClass}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold mb-1.5">
                    {rarityEnabled ? (
                      <span className={`px-2 py-0.5 rounded-md ${v.tagClass}`}>
                        {v.tagLabel}
                      </span>
                    ) : (
                      <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                        Lớp 12 • K1186
                      </span>
                    )}
                    <span className={v.headerTintClass}>Full 10 Unit</span>
                  </div>
                  <h4 className="text-sm font-black text-slate-900 leading-snug">
                    Bộ Đề Có Sẵn Lớp 12 (Mã K1186)
                  </h4>
                  <p className="text-[11px] text-slate-600 mt-1">
                    80 câu Tiếng Anh 12 (Word Form, Chia thì, Thể sai khiến AI, Phrasal Verbs, Viết câu) kèm giải thích chi tiết.
                  </p>
                </div>
                <div className="mt-3 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleLaunchPreset('exam-grade12-k1186')}
                    className="flex-1 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-black shadow-2xs transition-all flex items-center justify-center gap-1"
                  >
                    <span>Làm Đề K1186 (30 câu)</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLaunchPreset('exam-grade12-k1186-wf')}
                    className="px-2.5 py-1.5 rounded-lg bg-fuchsia-600 hover:bg-fuchsia-700 text-white text-xs font-black shadow-2xs transition-all"
                  >
                    15 WF
                  </button>
                </div>
              </div>
            );
          })()}

          {/* 6. XANH DƯƠNG (HIẾM): K1190 Wordform Ngẫu Nhiên 60 Câu */}
          {(() => {
            const v = cardVisual('rare_blue');
            return (
              <div
                className={`min-w-[300px] sm:min-w-[355px] p-4 rounded-xl shrink-0 snap-start flex flex-col justify-between ${v.cardClass}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold mb-1.5">
                    {rarityEnabled ? (
                      <span className={`px-2 py-0.5 rounded-md ${v.tagClass}`}>
                        {v.tagLabel}
                      </span>
                    ) : (
                      <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                        K1190 • 60 Câu WF
                      </span>
                    )}
                    <span className={v.headerTintClass}>Trộn lộn xộn 100%</span>
                  </div>
                  <h4 className="text-sm font-black text-slate-900 leading-snug">
                    K1190: Wordform Ngẫu Nhiên 60 Câu (commune, culture, ethnicity, population)
                  </h4>
                  <p className="text-[11px] text-slate-700 mt-1">
                    Đủ 60 câu riêng biệt (15 câu/từ gốc, không lặp lại) được đảo lộn xộn để làm bài hoặc xuất Word (.docx).
                  </p>
                </div>
                <div className="mt-3 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleLaunchPreset('exam-k1190-wf-60')}
                    className="flex-1 py-1.5 px-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-2xs transition-all flex items-center justify-center gap-1"
                  >
                    <span>Làm Đủ 60 Câu WF</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadQuestionsAsWordDocx(shuffleArray(K1190_WORDFORM_60_BANK), {
                        title: 'K1190 — WORDFORM NGẪU NHIÊN ĐỦ 60 CÂU (COMMUNE, CULTURE, ETHNICITY, POPULATION)',
                        subtitle: 'Trộn lộn xộn đủ 60 câu (15 commune + 15 culture + 15 ethnicity + 15 population) • Kèm đáp án & giải thích',
                        fileName: `K1190_WordForm_60Cau_TronLonXon_${new Date().toISOString().slice(0, 10)}.docx`,
                        shuffleQuestionsAndOptions: true,
                        includeAnswerKey: true,
                        includeTeachingNotes: true,
                      })
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-black shadow-2xs transition-all whitespace-nowrap"
                  >
                    Xuất 60 .docx
                  </button>
                </div>
              </div>
            );
          })()}

          {/* 7. XANH DƯƠNG (HIẾM): Bài Kiểm Tra Đưa Sẵn K1190.5873 (Lớp 8) */}
          {(() => {
            const v = cardVisual('rare_blue');
            return (
              <div
                className={`min-w-[300px] sm:min-w-[345px] p-4 rounded-xl shrink-0 snap-start flex flex-col justify-between ${v.cardClass}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold mb-1.5">
                    {rarityEnabled ? (
                      <span className={`px-2 py-0.5 rounded-md ${v.tagClass}`}>
                        {v.tagLabel}
                      </span>
                    ) : (
                      <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                        Lớp 8 • K1190.5873
                      </span>
                    )}
                    <span className={v.headerTintClass}>Cầu Kiệu • 50 câu</span>
                  </div>
                  <h4 className="text-sm font-black text-slate-900 leading-snug">
                    Bài Kiểm Tra Đưa Sẵn K1190.5873 (Lớp 8)
                  </h4>
                  <p className="text-[11px] text-slate-600 mt-1">
                    Kho 50 câu Từ loại Lớp 8 (Wh-questions, Countable/Uncountable, some/any/a lot of, /k/-/g/). Có trộn lộn xộn &amp; xuất Word (.docx).
                  </p>
                </div>
                <div className="mt-3 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleLaunchPreset('exam-k1190-5873')}
                    className="flex-1 py-1.5 px-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-2xs transition-all flex items-center justify-center gap-1"
                  >
                    <span>Làm Đề K1190.5873 (25 câu)</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadQuestionsAsWordDocx(GRADE_8_K1190_50_QUESTIONS, {
                        title: 'ĐỀ LUYỆN TỪ LOẠI LỚP 8 — MÃ K1190.5873 (50 CÂU TRỘN LỘN XỘN)',
                        subtitle: 'Trường THCS Cầu Kiệu (2026–2027) • Trang 28–30 • Đã đảo câu & đáp án A/B/C/D để in A4',
                        fileName: `De_Lop8_K1190_5873_50Cau_Tron_${new Date().toISOString().slice(0, 10)}.docx`,
                        shuffleQuestionsAndOptions: true,
                        includeAnswerKey: true,
                        includeTeachingNotes: true,
                      })
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-2xs transition-all whitespace-nowrap"
                  >
                    Xuất 50 câu .docx
                  </button>
                </div>
              </div>
            );
          })()}

          {/* 8. XANH DƯƠNG (HIẾM): Đề Ngẫu Nhiên K1190.5877 (Lớp 8) */}
          {(() => {
            const v = cardVisual('rare_blue');
            return (
              <div
                className={`min-w-[300px] sm:min-w-[345px] p-4 rounded-xl shrink-0 snap-start flex flex-col justify-between ${v.cardClass}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold mb-1.5">
                    {rarityEnabled ? (
                      <span className={`px-2 py-0.5 rounded-md ${v.tagClass}`}>
                        {v.tagLabel}
                      </span>
                    ) : (
                      <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                        Lớp 8 • K1190.5877
                      </span>
                    )}
                    <span className={v.headerTintClass}>WF U1,2,6,10 · Stress</span>
                  </div>
                  <h4 className="text-sm font-black text-slate-900 leading-snug">
                    Đề Ngẫu Nhiên K1190.5877 (Lớp 8)
                  </h4>
                  <p className="text-[11px] text-slate-600 mt-1">
                    Lọc từ Unit 1, 2, 6, 10 (commune, culture, ethnicity, populate), Tìm Nhấn âm &amp; Phát âm số nhiều -s/-es.
                  </p>
                </div>
                <div className="mt-3 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleLaunchPreset('exam-k1190-5877')}
                    className="flex-1 py-1.5 px-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-2xs transition-all flex items-center justify-center gap-1"
                  >
                    <span>Làm Đề 5877 (25 câu)</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadQuestionsAsWordDocx(GRADE_8_K1190_5877_QUESTIONS, {
                        title: 'ĐỀ LỚP 8 K1190.5877 — WORD FORM UNIT 1,2,6,10 + NHẤN ÂM + SỐ NHIỀU -S/-ES',
                        subtitle: 'commune, culture, ethnicity, populate • Nhấn âm & /s/-/z/-/ɪz/ • Đã trộn ngẫu nhiên A4',
                        fileName: `De_Lop8_K1190_5877_36Cau_${new Date().toISOString().slice(0, 10)}.docx`,
                        shuffleQuestionsAndOptions: true,
                        includeAnswerKey: true,
                        includeTeachingNotes: true,
                      })
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-black shadow-2xs transition-all whitespace-nowrap"
                  >
                    Xuất .docx
                  </button>
                </div>
              </div>
            );
          })()}

          {/* 9. XANH DƯƠNG (HIẾM): Đề Unit 1–12 (4 Từ gốc WF, Chia thì & Lượng từ) */}
          {(() => {
            const v = cardVisual('rare_blue');
            return (
              <div
                className={`min-w-[320px] sm:min-w-[375px] p-4 rounded-xl shrink-0 snap-start flex flex-col justify-between ${v.cardClass}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold mb-1.5">
                    {rarityEnabled ? (
                      <span className={`px-2 py-0.5 rounded-md ${v.tagClass}`}>
                        {v.tagLabel}
                      </span>
                    ) : (
                      <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                        Unit 1–12
                      </span>
                    )}
                    <span className={v.headerTintClass}>1–40 Câu Ngẫu Nhiên</span>
                  </div>
                  <h4 className="text-sm font-black text-slate-900 leading-snug">
                    Đề Unit 1–12 (4 Từ gốc WF, Chia thì &amp; Lượng từ)
                  </h4>
                  <p className="text-[11px] text-slate-700 mt-1">
                    4 từ gốc (<em>peace, celebrate, major, commune</em>), chia thì Unit 1–12 &amp; viết lại câu lượng từ (<em>much, many, a few, a little</em>).
                  </p>
                  <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] font-black text-slate-700">Số câu (1–40):</span>
                    {[10, 20, 25, 40].map((presetNum) => (
                      <button
                        key={presetNum}
                        type="button"
                        onClick={() => setK5927Count(presetNum)}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-black transition-all ${
                          k5927Count === presetNum
                            ? 'bg-blue-700 text-white'
                            : 'bg-white/80 text-slate-700 border border-slate-200 hover:bg-blue-100'
                        }`}
                      >
                        {presetNum}
                      </button>
                    ))}
                    <input
                      type="number"
                      min={1}
                      max={40}
                      value={k5927Count}
                      onChange={(e) => {
                        const n = parseInt(e.target.value, 10);
                        if (!Number.isNaN(n)) setK5927Count(Math.max(1, Math.min(40, n)));
                      }}
                      className="w-12 px-1.5 py-0.5 rounded-md border border-blue-300 bg-white text-[11px] font-black text-center text-blue-950"
                      aria-label="Số câu Unit 1-12 từ 1 đến 40"
                    />
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleLaunchPreset('exam-k1190-5927')}
                    className="flex-1 py-1.5 px-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-2xs transition-all flex items-center justify-center gap-1"
                  >
                    <span>Làm Đề ({Math.max(1, Math.min(40, k5927Count))} câu)</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const cnt = Math.max(1, Math.min(40, k5927Count || 25));
                      const pool5927 = shuffleArray(K1190_5927_UNIT1_TO_12_BANK).slice(0, cnt);
                      downloadQuestionsAsWordDocx(pool5927, {
                        title: `ĐỀ UNIT 1–12 (PHIÊN BẢN 3.0) — ${cnt} CÂU CHỌN LỌC`,
                        subtitle: '4 từ gốc Word Form (peace, celebrate, major, commune) • Chia thì & Viết lại câu lượng từ • Kèm đáp án & giải thích chi tiết',
                        fileName: `De_Unit1_12_K1320_3.0_${cnt}Cau_${new Date().toISOString().slice(0, 10)}.docx`,
                        shuffleQuestionsAndOptions: true,
                        includeAnswerKey: true,
                        includeTeachingNotes: true,
                      });
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-black shadow-2xs transition-all whitespace-nowrap"
                  >
                    Xuất .docx
                  </button>
                </div>
              </div>
            );
          })()}

          {/* 10. XANH LÁ (BÌNH THƯỜNG): Trắc Nghiệm Từ Vựng Unit 1, 2, 3 */}
          {(() => {
            const v = cardVisual('normal_green');
            return (
              <div
                className={`min-w-[280px] sm:min-w-[320px] p-4 rounded-xl shrink-0 snap-start flex flex-col justify-between ${v.cardClass}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold mb-1.5">
                    {rarityEnabled ? (
                      <span className={`px-2 py-0.5 rounded-md ${v.tagClass}`}>
                        {v.tagLabel}
                      </span>
                    ) : (
                      <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                        Từ Vựng Cốt Lõi
                      </span>
                    )}
                    <span className={v.headerTintClass}>Unit 1, 2, 3</span>
                  </div>
                  <h4 className="text-sm font-black text-slate-900 leading-snug">
                    Trắc Nghiệm Từ Vựng Unit 1, 2, 3
                  </h4>
                  <p className="text-[11px] text-slate-600 mt-1">
                    Bộ từ vựng phong phú: thế hệ, thành phố thông minh, sức khỏe.
                  </p>
                </div>
                <div className="mt-3 flex items-center gap-1.5 flex-wrap">
                  {[15, 20, 25, 30, 40].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => handleLaunchUnit123Vocab(cnt)}
                      className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-2xs transition-all"
                    >
                      {cnt} câu
                    </button>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* 11. XANH LÁ (BÌNH THƯỜNG): Word Form Giữa Kì I (5, 7, 10, 12 câu) */}
          {(() => {
            const v = cardVisual('normal_green');
            return (
              <div
                className={`min-w-[280px] sm:min-w-[310px] p-4 rounded-xl shrink-0 snap-start flex flex-col justify-between ${v.cardClass}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold mb-1.5">
                    {rarityEnabled ? (
                      <span className={`px-2 py-0.5 rounded-md ${v.tagClass}`}>
                        {v.tagLabel}
                      </span>
                    ) : (
                      <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                        Giữa Kì I
                      </span>
                    )}
                    <span className={v.headerTintClass}>8 Từ Trong Bảng</span>
                  </div>
                  <h4 className="text-sm font-black text-slate-900 leading-snug">
                    Word Form Giữa Kì I (5, 7, 10, 12 câu)
                  </h4>
                  <p className="text-[11px] text-slate-600 mt-1">
                    Biến đổi Danh - Động - Tính - Trạng chuẩn thang 10 &amp; trừ lỗi ký tự.
                  </p>
                </div>
                <div className="mt-3 flex items-center gap-1.5 flex-wrap">
                  {[5, 7, 10, 12].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => handleLaunchBoard8WordForm(cnt)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-2xs transition-all"
                    >
                      {cnt} câu
                    </button>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* 12. TRẮNG (MẶC ĐỊNH): 9 Câu Thì + 8 Modal Verbs */}
          {(() => {
            const v = cardVisual('default_white');
            return (
              <div
                className={`min-w-[260px] sm:min-w-[280px] p-4 rounded-xl shrink-0 snap-start flex flex-col justify-between ${v.cardClass}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold mb-1.5">
                    {rarityEnabled ? (
                      <span className={`px-2 py-0.5 rounded-md ${v.tagClass}`}>
                        {v.tagLabel}
                      </span>
                    ) : (
                      <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                        17 Câu Ngữ Pháp
                      </span>
                    )}
                    <span className={v.headerTintClass}>Tenses &amp; Modal</span>
                  </div>
                  <h4 className="text-sm font-black text-slate-900 leading-snug">
                    9 Câu Thì + 8 Modal Verbs
                  </h4>
                  <p className="text-[11px] text-slate-600 mt-1">
                    Rèn luyện must, have to, should, ought to và thì quá khứ/hoàn thành.
                  </p>
                </div>
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() => handleLaunchPreset('exam-modal-tenses-17')}
                    className="w-full py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-black shadow-2xs transition-all flex items-center justify-center gap-1"
                  >
                    <span>Bắt đầu thi (17 câu)</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })()}

          {/* 13. TRẮNG (MẶC ĐỊNH): 16 Câu Phát Âm + 16 Trọng Âm */}
          {(() => {
            const v = cardVisual('default_white');
            return (
              <div
                className={`min-w-[260px] sm:min-w-[280px] p-4 rounded-xl shrink-0 snap-start flex flex-col justify-between ${v.cardClass}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold mb-1.5">
                    {rarityEnabled ? (
                      <span className={`px-2 py-0.5 rounded-md ${v.tagClass}`}>
                        {v.tagLabel}
                      </span>
                    ) : (
                      <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                        32 Câu Chuẩn
                      </span>
                    )}
                    <span className={v.headerTintClass}>Pronunciation</span>
                  </div>
                  <h4 className="text-sm font-black text-slate-900 leading-snug">
                    16 Câu Phát Âm + 16 Trọng Âm
                  </h4>
                  <p className="text-[11px] text-slate-600 mt-1">
                    Đề luyện ngữ âm toàn diện Unit 1, 2, 3 với gạch chân từ khác biệt.
                  </p>
                </div>
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() => handleLaunchPreset('exam-pron-stress-32')}
                    className="w-full py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-black shadow-2xs transition-all flex items-center justify-center gap-1"
                  >
                    <span>Bắt đầu thi (32 câu)</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* VIEW 1: PRESET EXAMS CATALOG */}
      {activeView === 'presets' && (
        <div className="space-y-6">
          {/* BANNER ĐẶC BIỆT: ĐỔI ĐỀ K1883 (UNIT 4 • KHÔNG ELO) & BỘ ĐỀ LỚP 12 K1186 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-gradient-to-r from-amber-50 via-orange-50 to-teal-50 rounded-2xl border-2 border-amber-300/90 p-5 shadow-sm flex flex-col justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-amber-200 text-amber-950 uppercase">
                    Đổi Đề Unit 4 • K1183
                  </span>
                  <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-white text-amber-800 border border-amber-300">
                    Không ELO • Kho 59 câu Unit 4
                  </span>
                </div>
                <h3 className="text-base font-black text-slate-900">
                  Kiểm Tra K1183 (Đổi Đề Unit 4 ASEAN — 20 Câu Chuẩn 4 Phần)
                </h3>
                <p className="text-xs text-slate-700 leading-relaxed">
                  <strong>5 Word Form</strong> (5 từ gốc khác nhau, không hiện tên từ gợi ý) + <strong>5 Chia thì</strong> (Nhóm 1, không HTHTTD/QKHTTD) + <strong>5 Modal Verb</strong> + <strong>5 Chia thì</strong> (Nhóm 2, không trùng Nhóm 1), đổi câu & đổi đề mỗi lần thi.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleLaunchPreset('exam-k1183')}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-xs shadow-sm transition-all flex items-center gap-1.5"
                >
                  <span>Đổi Đề K1183 (20 câu)</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleLaunchPreset('exam-k1190-wf-60')}
                  className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-black text-xs shadow-sm transition-all flex items-center gap-1.5"
                >
                  <span>K1190: 60 Câu WF Trộn (commune, culture, ethnicity, population)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleLaunchPreset('exam-unit-4-mcq-40')}
                  className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs shadow-sm transition-all flex items-center gap-1.5"
                >
                  <span>Unit 4 Trắc Nghiệm (40)</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleLaunchPreset('exam-unit-4-written-40')}
                  className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-black text-xs shadow-sm transition-all flex items-center gap-1.5"
                >
                  <span>Unit 4 Tự Luận (40)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleLaunchPreset('exam-unit-4-mixed-40')}
                  className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs shadow-sm transition-all flex items-center gap-1.5"
                >
                  <span>Unit 4 TN + Tự Luận (40)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleLaunchPreset('exam-wordform-k1173')}
                  className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-black text-xs shadow-sm transition-all flex items-center gap-1.5"
                >
                  <span>Luyện WF K1173</span>
                </button>
              </div>
            </div>

            <div className="bg-gradient-to-r from-emerald-50 via-teal-50 to-sky-50 rounded-2xl border-2 border-emerald-400/90 p-5 shadow-sm flex flex-col justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-emerald-200 text-emerald-950 uppercase">
                    Bộ Đề Có Sẵn Lớp 12 • Mã K1186
                  </span>
                  <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-white text-emerald-800 border border-emerald-300">
                    Global Success 12 • 10 Units
                  </span>
                </div>
                <h3 className="text-base font-black text-slate-900">
                  Kho Đề Có Sẵn Lớp 12 (Mã K1186) — Full Chuyên Đề THPTQG
                </h3>
                <p className="text-xs text-slate-700 leading-relaxed">
                  Đầy đủ bộ đề Lớp 12 mã <strong>K1186</strong>: Tổng ôn 30 câu 10 Unit, 15 câu Word Form 12, 15 câu Chia thì & Thể sai khiến AI, và 20 câu Viết lại câu nâng cao (So sánh kép, Unless, So/Such...that).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleLaunchPreset('exam-grade12-k1186')}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-sm transition-all flex items-center gap-1.5"
                >
                  <span>Tổng Ôn K1186 (30 câu)</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleLaunchPreset('exam-grade12-k1186-rw')}
                  className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-black text-xs shadow-sm transition-all"
                >
                  Viết Câu 12 (20 câu)
                </button>
              </div>
            </div>
          </div>

          {/* HAI KHỐI CHUYÊN ĐỀ ĐẶC BIỆT THEO YÊU CẦU: WORD FORM GIỮA KÌ I (8 TỪ) & TRẮC NGHIỆM TỪ VỰNG UNIT 1,2,3 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* CARD 1: WORD FORM GIỮA KÌ I (8 TỪ ĐÃ HỌC) */}
            <div className="bg-white/90 backdrop-blur-md rounded-2xl border-2 border-emerald-400/80 p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                    Word Form Giữa Kì I (8 Từ Đã Học)
                  </span>
                  <span className="text-xs text-slate-500 font-bold flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    10 - 15 phút
                  </span>
                </div>
                <h3 className="text-base font-extrabold text-slate-900 leading-snug">
                  Word Form Giữa Kì I (8 Từ Trên Bảng)
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Luyện tập các dạng Danh từ, Động từ, Tính từ, Trạng từ của 8 từ Giữa Kì I: <em>exhibit, efficient, sustain, renewable, interact, security, organize, advantage</em>. Chấm điểm theo thang điểm 10, phát hiện và trừ điểm lỗi từng ký tự.
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 space-y-2">
                <div className="text-xs font-bold text-slate-700">
                  Chọn số lượng câu làm bài:
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {[5, 7, 10, 12].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => handleLaunchBoard8WordForm(cnt)}
                      className="py-2 px-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white font-extrabold text-xs transition-all border border-emerald-200 text-center shadow-2xs hover:shadow-emerald-200"
                    >
                      {cnt} câu
                    </button>
                  ))}
                </div>
                <div className="text-[11px] text-slate-500 italic">
                  * 5-7 câu: sai 1 chữ trừ 0.3đ • 10-12 câu: sai 1 chữ trừ 0.15đ
                </div>
              </div>
            </div>

            {/* CARD 2: ĐỀ THI TRẮC NGHIỆM TỪ VỰNG UNIT 1, 2, 3 */}
            <div className="bg-white/90 backdrop-blur-md rounded-2xl border-2 border-indigo-400/80 p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800">
                    Chuyên Đề Trắc Nghiệm Từ Vựng
                  </span>
                  <span className="text-xs text-slate-500 font-bold flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    15 - 40 phút
                  </span>
                </div>
                <h3 className="text-base font-extrabold text-slate-900 leading-snug">
                  Đề Thi Trắc Nghiệm Từ Vựng Unit 1, 2, 3
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Ngân hàng câu hỏi trắc nghiệm từ vựng đa dạng bao gồm Unit 1 (Healthy Life), Unit 2 (Generation Gap), và Unit 3 (Smart Cities). Mỗi câu đúng 10/N điểm, tự động xáo trộn câu và đáp án.
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 space-y-2">
                <div className="text-xs font-bold text-slate-700">
                  Chọn số lượng câu làm bài:
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {[15, 20, 25, 30, 40].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => handleLaunchUnit123Vocab(cnt)}
                      className="py-2 px-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-600 text-indigo-700 hover:text-white font-extrabold text-xs transition-all border border-indigo-200 text-center shadow-2xs hover:shadow-indigo-200"
                    >
                      {cnt} câu
                    </button>
                  ))}
                </div>
                <div className="text-[11px] text-slate-500 italic">
                  * 4 lựa chọn A, B, C, D • Đảo ngẫu nhiên 100% • Thang điểm 10
                </div>
              </div>
            </div>
          </div>

          {/* Preset Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
            <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Lọc theo thể loại đề thi:
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all', label: 'Tất cả đề thi' },
                { id: 'midterm', label: 'Đề Giữa Kì I' },
                { id: 'unit_test', label: 'Chuyên đề Unit (K1183, K1186 & Unit 1–12)' },
                { id: 'topic', label: 'Kiểm tra 15p, Word Form & K1186' },
              ].map((filter) => (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => setPresetFilter(filter.id as any)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    presetFilter === filter.id
                      ? 'bg-indigo-600 text-white shadow-2xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </div>

          {/* Preset Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[...PRESET_EXAMS]
              .sort((a, b) => {
                const aMatch = (a.grade || 11) === grade ? 0 : 1;
                const bMatch = (b.grade || 11) === grade ? 0 : 1;
                return aMatch - bMatch;
              })
              .filter((exam) => {
                if (presetFilter === 'all') return true;
                return exam.examType === presetFilter;
              })
              .map((exam) => {
                const presetVisual = cardVisual(getPresetExamRarityTier(exam.id));
                return (
              <div
                key={exam.id}
                className={`${presetVisual.cardClass} rounded-2xl hover:border-indigo-400 p-5 hover:shadow-md transition-all flex flex-col justify-between group space-y-4`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {rarityEnabled && presetVisual.tagLabel && (
                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-md ${presetVisual.tagClass}`}>
                          {presetVisual.tagLabel}
                        </span>
                      )}
                      <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                        Lớp {exam.grade || 11} • {exam.examType === 'midterm'
                          ? 'Giữa Kì'
                          : exam.examType === 'final'
                          ? 'Tổng Ôn'
                          : exam.examType === 'unit_test'
                          ? 'Chuyên Đề'
                          : 'Chuyên Sâu'}
                      </span>
                      {exam.examCode && (
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                          {exam.examCode}
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-slate-500 font-semibold flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      {exam.durationMinutes ? `${exam.durationMinutes} phút` : 'Tự do'}
                    </span>
                  </div>

                  <h3 className="text-sm font-extrabold text-slate-900 group-hover:text-indigo-600 transition-colors leading-snug">
                    {exam.title}
                  </h3>

                  <p className="text-xs text-slate-500 leading-relaxed line-clamp-3">
                    {exam.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-600">
                    {exam.questionCount} câu • {exam.skipElo ? 'Không ELO' : 'Chuẩn thang 10'}
                  </span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {exam.id === 'exam-unit-4-full-103' && (
                      <>
                        <button
                          type="button"
                          onClick={() => setRedRareModalState({ isOpen: true, tab: 'check' })}
                          className="py-2 px-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-800 border border-red-300 font-extrabold text-xs transition-all"
                          title="Kiểm tra đáp án ngân hàng Đỏ Hiếm"
                        >
                          K.tra đáp án
                        </button>
                        <button
                          type="button"
                          onClick={() => setRedRareModalState({ isOpen: true, tab: 'download' })}
                          className="py-2 px-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs transition-all"
                          title="Tải file ngân hàng Đỏ Hiếm theo tiến độ %"
                        >
                          Tải %
                        </button>
                      </>
                    )}
                    {(exam.id === 'exam-k1190-5927' || exam.id === 'exam-k1190-5873' || exam.id === 'exam-k1190-5877') && (
                      <button
                        type="button"
                        onClick={() => {
                          if (exam.id === 'exam-k1190-5927') {
                            const cnt = Math.max(1, Math.min(40, k5927Count || 25));
                            downloadQuestionsAsWordDocx(shuffleArray(K1190_5927_UNIT1_TO_12_BANK).slice(0, cnt), {
                              title: `ĐỀ UNIT 1–12 (PHIÊN BẢN 3.0) — ${cnt} CÂU CHỌN LỌC`,
                              subtitle:
                                '4 từ gốc Word Form (peace, celebrate, major, commune) • Chia thì & Viết lại câu lượng từ • Kèm đáp án & giải thích',
                              fileName: `De_Unit1_12_K1320_3.0_${cnt}Cau_${new Date().toISOString().slice(0, 10)}.docx`,
                              shuffleQuestionsAndOptions: true,
                              includeAnswerKey: true,
                              includeTeachingNotes: true,
                            });
                          } else if (exam.id === 'exam-k1190-5877') {
                            downloadQuestionsAsWordDocx(GRADE_8_K1190_5877_QUESTIONS, {
                              title: 'ĐỀ LỚP 8 K1190.5877 — WORD FORM UNIT 1,2,6,10 + NHẤN ÂM + SỐ NHIỀU -S/-ES',
                              subtitle:
                                'commune, culture, ethnicity, populate • Tìm nhấn âm & phát âm /s/-/z/-/ɪz/ • Đã trộn ngẫu nhiên',
                              fileName: `De_Lop8_K1190_5877_${new Date().toISOString().slice(0, 10)}.docx`,
                              shuffleQuestionsAndOptions: true,
                              includeAnswerKey: true,
                              includeTeachingNotes: true,
                            });
                          } else {
                            downloadQuestionsAsWordDocx(GRADE_8_K1190_50_QUESTIONS, {
                              title: 'ĐỀ LUYỆN TỪ LOẠI LỚP 8 — MÃ K1190.5873 (50 CÂU TRỘN LỘN XỘN)',
                              subtitle:
                                'Trường THCS Cầu Kiệu (2026–2027) • Trang 28–30 • Đã đảo câu & đáp án A/B/C/D để in A4',
                              fileName: `De_Lop8_K1190_5873_50Cau_Tron_${new Date().toISOString().slice(0, 10)}.docx`,
                              shuffleQuestionsAndOptions: true,
                              includeAnswerKey: true,
                              includeTeachingNotes: true,
                            });
                          }
                        }}
                        className="py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs transition-all"
                        title="Trộn ngẫu nhiên và xuất Bản Word (.docx) chính thức để in"
                      >
                        Xuất .docx
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleLaunchPreset(exam.id)}
                      className={`py-2 px-4 rounded-xl text-white font-extrabold text-xs transition-all flex items-center gap-1.5 shadow-2xs ${
                        exam.skipElo
                          ? 'bg-amber-600 hover:bg-amber-700 group-hover:shadow-amber-200'
                          : 'bg-indigo-600 hover:bg-indigo-700 group-hover:shadow-indigo-200'
                      }`}
                    >
                      <span>Làm bài ngay</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
                );
              })}
          </div>
        </div>
      )}

      {/* VIEW 2: CUSTOM GENERATOR CARD */}
      {activeView === 'custom' && (
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-8 space-y-8">
        {/* Step 1: Mode Selection */}
        <div>
          <label className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 block">
            Bước 1: Chọn dạng bài tập luyện thi
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Mode 1: Trắc nghiệm ABCD */}
            <button
              type="button"
              onClick={() => setSelectedMode('multiple_choice')}
              className={`p-4 rounded-xl border text-left transition-all relative ${
                selectedMode === 'multiple_choice'
                  ? 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-500/20'
                  : 'border-slate-200 hover:border-indigo-200 hover:bg-slate-50'
              }`}
            >
              <div className="w-9 h-9 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center mb-3">
                <FileText className="w-5 h-5" />
              </div>
              <div className="font-bold text-sm text-slate-900">1. Trắc nghiệm ABCD</div>
              <div className="text-xs text-slate-500 mt-1">
                4 lựa chọn A, B, C, D • Tự động đảo thứ tự • Không lộ đáp án • 20, 25, 40, 50 câu.
              </div>
              {selectedMode === 'multiple_choice' && (
                <div className="absolute top-3 right-3 text-indigo-600">
                  <CheckCircle className="w-4 h-4 fill-indigo-600 text-white" />
                </div>
              )}
            </button>

            {/* Mode 2: Word Form */}
            <button
              type="button"
              onClick={() => setSelectedMode('word_form')}
              className={`p-4 rounded-xl border text-left transition-all relative ${
                selectedMode === 'word_form'
                  ? 'border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-500/20'
                  : 'border-slate-200 hover:border-emerald-200 hover:bg-slate-50'
              }`}
            >
              <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center mb-3">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="font-bold text-sm text-slate-900">2. Word Form (Từ loại)</div>
              <div className="text-xs text-slate-500 mt-1">
                Danh - Động - Tính - Trạng • Nhóm từ CARE, DEVELOP, PLEASE, SAFE... • Trừ 0.3đ hoặc 0.15đ/lỗi.
              </div>
              {selectedMode === 'word_form' && (
                <div className="absolute top-3 right-3 text-emerald-600">
                  <CheckCircle className="w-4 h-4 fill-emerald-600 text-white" />
                </div>
              )}
            </button>

            {/* Mode 3: Chia thì */}
            <button
              type="button"
              onClick={() => setSelectedMode('tenses')}
              className={`p-4 rounded-xl border text-left transition-all relative ${
                selectedMode === 'tenses'
                  ? 'border-sky-600 bg-sky-50/70 ring-2 ring-sky-500/20'
                  : 'border-slate-200 hover:border-sky-200 hover:bg-slate-50'
              }`}
            >
              <div className="w-9 h-9 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center mb-3">
                <Clock className="w-5 h-5" />
              </div>
              <div className="font-bold text-sm text-slate-900">3. Chia thì tiếng Anh</div>
              <div className="text-xs text-slate-500 mt-1">
                Hiện tại, Quá khứ, Tương lai, Hoàn thành • Nhận diện dấu hiệu • 10, 12, 15, 20 câu.
              </div>
              {selectedMode === 'tenses' && (
                <div className="absolute top-3 right-3 text-sky-600">
                  <CheckCircle className="w-4 h-4 fill-sky-600 text-white" />
                </div>
              )}
            </button>

            {/* Mode 4: Combined */}
            <button
              type="button"
              onClick={() => setSelectedMode('combined')}
              className={`p-4 rounded-xl border text-left transition-all relative ${
                selectedMode === 'combined'
                  ? 'border-purple-600 bg-purple-50/70 ring-2 ring-purple-500/20'
                  : 'border-slate-200 hover:border-purple-200 hover:bg-slate-50'
              }`}
            >
              <div className="w-9 h-9 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center mb-3">
                <Layers className="w-5 h-5" />
              </div>
              <div className="font-bold text-sm text-slate-900">4. Đề kết hợp / Giữa kì</div>
              <div className="text-xs text-slate-500 mt-1">
                Chuẩn 40 câu (30 TN 7.5đ + 4 Thì 1.0đ + 4 Word Form 1.0đ + 2 Modal 0.5đ).
              </div>
              {selectedMode === 'combined' && (
                <div className="absolute top-3 right-3 text-purple-600">
                  <CheckCircle className="w-4 h-4 fill-purple-600 text-white" />
                </div>
              )}
            </button>
          </div>
        </div>

        {/* Step 2: Grade & Book Series */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2 border-t border-slate-100">
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 block">
              Khối lớp & Cấp học
            </label>
            <div className="grid grid-cols-7 gap-1.5">
              {[6, 7, 8, 9, 10, 11, 12].map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGrade(g as GradeLevel)}
                  className={`py-2 rounded-lg text-xs font-bold transition-all ${
                    grade === g
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
            <div className="text-[11px] text-slate-500 mt-1.5">
              {grade <= 9 ? 'Cấp Trung học Cơ sở (THCS)' : 'Cấp Trung học Phổ thông (THPT)'}
            </div>
          </div>

          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 block">
              Bộ sách giáo khoa
            </label>
            <select
              value={bookSeries}
              onChange={(e) => setBookSeries(e.target.value as BookSeries)}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            >
              <option value="Global Success">Global Success (Bộ Giáo dục & Đào tạo)</option>
              <option value="Friends Plus">Friends Plus</option>
              <option value="i-Learn Smart World">i-Learn Smart World</option>
              <option value="Chung">Bộ sách Chung / Tổng hợp</option>
            </select>
          </div>
        </div>

        {/* Step 3: Question Count depending on selected mode */}
        <div className="pt-2 border-t border-slate-100">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 block">
            Bước 2: Chọn số lượng câu hỏi
          </label>

          {selectedMode === 'multiple_choice' && (
            <div className="space-y-3">
              <div className="grid grid-cols-4 gap-3">
                {[20, 25, 40, 50].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setMcqCount(num)}
                    className={`p-3 rounded-xl border text-center transition-all ${
                      mcqCount === num
                        ? 'border-indigo-600 bg-indigo-50 font-bold text-indigo-900 ring-1 ring-indigo-500'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-lg font-extrabold">{num} câu</div>
                    <div className="text-[11px] text-slate-500">{(10 / num).toFixed(2)}đ / câu</div>
                  </button>
                ))}
              </div>

              {/* Phạm vi Unit (cho phép chọn nhanh Unit 4 Trắc nghiệm 40 câu) */}
              <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="space-y-1">
                  <div className="text-xs font-extrabold text-indigo-950">
                    Phạm vi Unit cho đề Trắc nghiệm ABCD:
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {([
                      { id: 'all', label: 'Tất cả Unit' },
                      { id: 'unit4', label: 'Chỉ Unit 4 (ASEAN)' },
                      { id: 'u123', label: 'Unit 1, 2, 3' },
                    ] as const).map((uOpt) => (
                      <button
                        key={uOpt.id}
                        type="button"
                        onClick={() => setUnitScope(uOpt.id)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                          unitScope === uOpt.id
                            ? 'bg-indigo-600 text-white shadow-2xs'
                            : 'bg-white text-slate-700 border border-indigo-200 hover:bg-indigo-100'
                        }`}
                      >
                        {uOpt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleLaunchPreset('exam-unit-4-mcq-40')}
                  className="px-3.5 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-black shadow-xs transition-all flex items-center justify-center gap-1.5 shrink-0"
                >
                  <span>Tạo nhanh Đề Unit 4 Trắc nghiệm 40 câu</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {selectedMode === 'word_form' && (
            <div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                {[5, 7, 10, 12, 20, 60].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setWordFormCount(num)}
                    className={`p-3 rounded-xl border text-center transition-all ${
                      wordFormCount === num
                        ? 'border-emerald-600 bg-emerald-50 font-bold text-emerald-900 ring-1 ring-emerald-500'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-lg font-extrabold">{num} câu</div>
                    <div className="text-[11px] text-slate-500">{(10 / num).toFixed(2)}đ / câu</div>
                  </button>
                ))}
              </div>
              <div className="mt-2.5 p-3 rounded-lg bg-emerald-50/70 border border-emerald-200 text-[11px] text-emerald-900 leading-relaxed">
                <strong>Quy tắc chấm điểm Word Form:</strong>
                {wordFormCount === 5 || wordFormCount === 7 ? (
                  <span> Đề {wordFormCount} câu: mỗi câu {(10 / wordFormCount).toFixed(2)}đ. Sai 1 chữ cái trừ 0.3đ. Sai từ 2 chữ cái trở lên: trừ 0.3đ × số chữ cái sai.</span>
                ) : (
                  <span> Đề {wordFormCount} câu: mỗi câu {(10 / wordFormCount).toFixed(2)}đ. Sai 1 chữ cái trừ 0.15đ. Sai từ 2 chữ cái trở lên: trừ 0.15đ × số chữ cái sai.</span>
                )}
                <span> Không cho điểm âm từng câu.</span>
              </div>
            </div>
          )}

          {selectedMode === 'tenses' && (
            <div className="grid grid-cols-4 gap-3">
              {[10, 12, 15, 20].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setTensesCount(num)}
                  className={`p-3 rounded-xl border text-center transition-all ${
                    tensesCount === num
                      ? 'border-sky-600 bg-sky-50 font-bold text-sky-900 ring-1 ring-sky-500'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-lg font-extrabold">{num} câu</div>
                  <div className="text-[11px] text-slate-500">{(10 / num).toFixed(2)}đ / câu</div>
                </button>
              ))}
            </div>
          )}

          {selectedMode === 'combined' && (
            <div className="p-4 rounded-xl bg-purple-50/70 border border-purple-200 text-xs text-purple-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="font-bold text-sm block">
                  {unitScope === 'unit4'
                    ? 'Đề Ôn Tập Unit 4 Tổng Hợp 40 Câu Ngẫu Nhiên (Trắc nghiệm + Tự luận)'
                    : 'Đề thi chuẩn ma trận 40 câu (Thang điểm 10)'}
                </span>
                <span className="text-purple-700">
                  {unitScope === 'unit4'
                    ? '24 câu Trắc nghiệm ABCD Unit 4 (6.0đ) + 16 câu Tự luận Word Form, Chia thì & Viết lại câu Unit 4 (4.0đ) — Ngẫu nhiên 100%.'
                    : '30 câu trắc nghiệm (7.5đ) + 4 câu chia thì (1.0đ) + 4 câu Word Form 8 từ (1.0đ) + 2 câu sắp xếp Modal verbs (0.5đ).'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setUnitScope(unitScope === 'unit4' ? 'all' : 'unit4')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black border transition-all ${
                    unitScope === 'unit4'
                      ? 'bg-indigo-600 text-white border-indigo-700'
                      : 'bg-white text-indigo-800 border-indigo-300 hover:bg-indigo-50'
                  }`}
                >
                  {unitScope === 'unit4' ? 'Đang chọn: Unit 4 TN + Tự luận' : 'Chuyển sang Unit 4 (TN + Tự luận)'}
                </button>
                <button
                  type="button"
                  onClick={() => handleLaunchPreset('exam-unit-4-written-40')}
                  className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold text-xs"
                >
                  Làm Unit 4 Tự luận (40 câu)
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Step 4: Duration & Deduplication */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2 border-t border-slate-100">
          {/* Duration */}
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 block">
              Thời gian làm bài
            </label>
            <div className="grid grid-cols-5 gap-2">
              {[
                { label: '15p', val: 15 },
                { label: '20p', val: 20 },
                { label: '30p', val: 30 },
                { label: '45p', val: 45 },
                { label: 'Không hẹn', val: null },
              ].map((t, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setDurationMinutes(t.val)}
                  className={`py-2 px-1 rounded-lg text-xs font-semibold transition-all ${
                    durationMinutes === t.val
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Deduplication Switch */}
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 block">
              Tính năng chống trùng lặp câu hỏi
            </label>
            <div className="flex items-center justify-between p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <div>
                  <div className="text-xs font-bold text-slate-800">Không lặp lại câu đã thi</div>
                  <div className="text-[11px] text-slate-500">Đã lưu {usedCount} câu hỏi trong bộ nhớ</div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={deduplicate}
                onChange={(e) => setDeduplicate(e.target.checked)}
                className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500"
              />
            </div>
          </div>
        </div>

        {/* Launch Button */}
        <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Zap className="w-4 h-4 text-amber-500 fill-amber-500" />
            <span>Kết quả bài làm sẽ tự động cộng/trừ điểm ELO theo bảng chuẩn</span>
          </div>

          <button
            type="button"
            onClick={() => handleLaunchExam(false)}
            className="w-full sm:w-auto px-8 py-3.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white rounded-xl font-bold text-sm shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2"
          >
            <span>Bắt đầu làm bài thi</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
      )}

      {/* Empty Pool Warning Modal */}
      {poolDepletedModal?.show && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Thông báo kho câu hỏi</h3>
                <p className="text-xs text-slate-500">Tính năng chống trùng lặp đang được bật</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Bạn yêu cầu tạo đề gồm <strong>{poolDepletedModal.requestedCount} câu</strong>, nhưng trong kho chỉ còn{' '}
              <strong>{poolDepletedModal.availableCount} câu hỏi mới chưa làm</strong>.
            </p>

            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs space-y-1 text-slate-700">
              <div className="font-semibold text-slate-800">Bạn muốn tiếp tục thế nào?</div>
              <p>• <strong>Làm lại cả câu đã từng làm:</strong> Hệ thống sẽ trộn câu mới với các câu cũ để đủ số lượng.</p>
              <p>• <strong>Xóa lịch sử trùng lặp:</strong> Làm mới lại toàn bộ kho đề từ đầu.</p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={handleResetDeduplication}
                className="w-full sm:w-auto px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors flex items-center justify-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Xóa lịch sử & Làm mới
              </button>
              <button
                type="button"
                onClick={() => {
                  poolDepletedModal.pendingAction();
                  setPoolDepletedModal(null);
                }}
                className="w-full sm:w-auto px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors"
              >
                Tiếp tục tạo đề
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Red Rare Answer Checker + % Bank Downloader Modal */}
      <RedRareBankModal
        isOpen={redRareModalState.isOpen}
        initialTab={redRareModalState.tab}
        onClose={() => setRedRareModalState((prev) => ({ ...prev, isOpen: false }))}
        onStartRedRareExam={() => handleLaunchPreset('exam-unit-4-full-103')}
      />
    </div>
  );
};
