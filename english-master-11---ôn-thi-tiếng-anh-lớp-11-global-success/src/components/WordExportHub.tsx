import React, { useState, useMemo, useEffect } from 'react';
import {
  FileDown,
  Shuffle,
  Printer,
  Copy,
  CheckCircle2,
  Play,
  Video,
  Sparkles,
  BookOpen,
  Filter,
  Volume2,
  Layers,
  Crown,
} from 'lucide-react';
import { AppGrade, Question, ExamCategoryMode } from '../types';
import { getStoredQuestionBank } from '../services/storage';
import { shuffleArray, shuffleExamQuestions } from '../utils/examEngine';
import {
  buildShuffledWordDocHtml,
  downloadQuestionsAsWordDocx,
  downloadQuestionsAsWordDoc,
  printQuestionsDirectly,
  buildPlainWordClipboardText,
  classifyWordExportCategory,
  WordExportSectionKey,
} from '../utils/wordExporter';
import {
  GRADE_8_STRESS_PLURAL_AI_GUIDE,
  GRADE_8_FILTERED_WORDFORM_ENTRIES,
  GRADE_8_K1190_5877_QUESTIONS,
} from '../data/grade8K1190UpgradeBank';
import { K1883_POOL_QUESTIONS, K1173_QUIZ_QUESTIONS } from '../data/k1173WordFormBank';
import { K1190_5927_UNIT1_TO_12_BANK } from '../data/k11905927Bank';
import { K1190_WORDFORM_60_BANK } from '../data/k1190Wordform60Bank';
import { speakEnglish } from '../utils/speech';
import { getSynchronizedVersionMeta } from '../data/updateReleases';
import {
  getProMembershipState,
  hasActiveProTier,
  ProMembershipState,
} from './EnglishMasterProHub';

export const MAX_WORD_EXPORT_QUESTIONS = 60;
export const MAX_FREE_COMBINED_QUESTIONS = 60;
export const MAX_FREE_SINGLE_QUESTIONS = 40;
export const MAX_PRO_WORD_EXPORT_QUESTIONS = 80;

export type WordExportScopeMode = 'combined' | 'single';

export interface WordSectionCounts {
  word_form: number;
  tenses: number;
  rewrite: number;
  countable_uncountable: number;
  mcq_reading: number;
}

interface WordExportHubProps {
  activeGrade?: AppGrade;
  onStartExam: (
    title: string,
    questions: Question[],
    durationMinutes: number | null,
    configSummary: string,
    mode?: ExamCategoryMode,
    examCode?: string,
    skipElo?: boolean
  ) => void;
  onOpenStressPlural60s?: () => void;
  onOpenHowToLearnAi60s?: () => void;
  proMembership?: ProMembershipState;
  onNavigatePro?: () => void;
}

type UnitGroupFilter =
  | 'all'
  | 'u1_12'
  | 'u1_2_6_10'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '10'
  | '11'
  | '12';

type RootWordFilter =
  | 'all'
  | 'cc_ep'
  | 'top4_5927'
  | 'peace'
  | 'celebrate'
  | 'major'
  | 'commune'
  | 'culture'
  | 'ethnicity'
  | 'populate'
  | 'represent'
  | 'encourage';

const CORE_4_ROOTS_KEYWORDS = [
  'peace',
  'peaceful',
  'peacefully',
  'celebrate',
  'celebration',
  'major',
  'majority',
  'commune',
  'communal',
  'community',
  'communicate',
];

/**
 * Picks `targetCount` questions from an MCQ/Reading pool while prioritizing reading passages
 * when requested and keeping questions belonging to the same reading passage grouped together.
 */
export function pickMcqWithReading(
  pool: Question[],
  targetCount: number,
  prioritizeReading: boolean
): Question[] {
  if (targetCount <= 0 || pool.length === 0) return [];
  const cap = Math.min(targetCount, pool.length);

  const passageGroups = new Map<string, Question[]>();
  const nonReading: Question[] = [];

  pool.forEach((q) => {
    const p = (q.passage || '').trim();
    if (p) {
      if (!passageGroups.has(p)) passageGroups.set(p, []);
      passageGroups.get(p)!.push(q);
    } else {
      nonReading.push(q);
    }
  });

  const shuffledPassageGroups = shuffleArray(Array.from(passageGroups.values()));
  const shuffledNonReading = shuffleArray(nonReading);

  const picked: Question[] = [];

  if (prioritizeReading && shuffledPassageGroups.length > 0) {
    for (const grp of shuffledPassageGroups) {
      if (picked.length >= cap) break;
      const remaining = cap - picked.length;
      picked.push(...grp.slice(0, remaining));
    }
    if (picked.length < cap) {
      picked.push(...shuffledNonReading.slice(0, cap - picked.length));
    }
  } else {
    // Mix non-reading and reading passages while still keeping shared passages together
    const units: Question[][] = [
      ...shuffledNonReading.map((q) => [q]),
      ...shuffledPassageGroups,
    ];
    for (const unit of shuffleArray(units)) {
      if (picked.length >= cap) break;
      const remaining = cap - picked.length;
      picked.push(...unit.slice(0, remaining));
    }
  }

  return picked.slice(0, cap).map((q) => shuffleExamQuestions([q], true)[0]);
}

export const WordExportHub: React.FC<WordExportHubProps> = ({
  onStartExam,
  onOpenStressPlural60s,
  onOpenHowToLearnAi60s,
  proMembership: propProMembership,
  onNavigatePro,
}) => {
  const [bank] = useState<Question[]>(() => getStoredQuestionBank());
  const [localPro, setLocalPro] = useState<ProMembershipState>(() => getProMembershipState());
  const effectivePro = propProMembership || localPro;
  const isPro = hasActiveProTier(effectivePro);

  useEffect(() => {
    const syncPro = (e: Event) => {
      const detail = (e as CustomEvent<ProMembershipState>).detail;
      setLocalPro(detail || getProMembershipState());
    };
    window.addEventListener('em_pro_status_changed', syncPro);
    return () => window.removeEventListener('em_pro_status_changed', syncPro);
  }, []);

  const [exportScopeMode, setExportScopeMode] = useState<WordExportScopeMode>('combined');
  const [singleSectionKey, setSingleSectionKey] = useState<WordExportSectionKey>('word_form');

  const activeMaxLimit = isPro
    ? MAX_PRO_WORD_EXPORT_QUESTIONS
    : exportScopeMode === 'single'
    ? MAX_FREE_SINGLE_QUESTIONS
    : MAX_FREE_COMBINED_QUESTIONS;

  const [gradeFilter, setGradeFilter] = useState<'8' | '9' | '11' | '12' | 'all'>('all');
  const [unitFilter, setUnitFilter] = useState<UnitGroupFilter>('u1_12');
  const [rootFilter, setRootFilter] = useState<RootWordFilter>('all');

  // 5 separate section counts (Free: 60 tổng hợp / 40 bài đơn; Pro: 80 tổng hợp & 80 bài đơn)
  const [sectionCounts, setSectionCounts] = useState<WordSectionCounts>({
    word_form: 10,
    tenses: 10,
    rewrite: 10,
    countable_uncountable: 10,
    mcq_reading: 10,
  });
  const [prioritizeReadingInMcq, setPrioritizeReadingInMcq] = useState<boolean>(true);
  const [wordformPresetMode, setWordformPresetMode] = useState<
    'none' | 'k1183_4' | 'k1190_4' | 'k1190_wf60'
  >('none');
  const [wordformPresetSeed, setWordformPresetSeed] = useState<number>(1);
  const [includeAnswerKey, setIncludeAnswerKey] = useState<boolean>(true);
  const [shuffleSeed, setShuffleSeed] = useState<number>(1);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [showCheatSheet, setShowCheatSheet] = useState<boolean>(true);

  const flashStatus = (msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => setStatusMessage(null), 4500);
  };

  // Base pool filtered by grade, unit & optional root word
  const filteredPool = useMemo(() => {
    return bank.filter((q) => {
      const qGrade = q.grade ?? 11;
      if (gradeFilter !== 'all' && qGrade !== Number(gradeFilter)) {
        return false;
      }

      if (unitFilter === 'u1_12') {
        if (q.unit < 1 || q.unit > 12) return false;
      } else if (unitFilter === 'u1_2_6_10') {
        if (![1, 2, 6, 10].includes(q.unit)) {
          const txt = `${q.targetWord || ''} ${q.topic || ''} ${q.question || ''}`.toLowerCase();
          const hasTargetRoot = [
            'commune',
            'communal',
            'community',
            'culture',
            'cultural',
            'ethnic',
            'ethnicity',
            'populate',
            'population',
          ].some((k) => txt.includes(k));
          if (!hasTargetRoot) return false;
        }
      } else if (unitFilter !== 'all' && q.unit !== Number(unitFilter)) {
        return false;
      }

      if (rootFilter !== 'all') {
        const haystack = `${q.targetWord || ''} ${q.topic || ''} ${q.question || ''} ${q.correctAnswer || ''}`.toLowerCase();
        if (rootFilter === 'top4_5927') {
          if (!CORE_4_ROOTS_KEYWORDS.some((kw) => haystack.includes(kw))) return false;
        } else {
          const rootMap: Record<Exclude<RootWordFilter, 'all' | 'top4_5927'>, string[]> = {
            cc_ep: [
              'commune',
              'communes',
              'communal',
              'community',
              'communities',
              'communally',
              'communicate',
              'communication',
              'communicative',
              'communicator',
              'uncommunicative',
              'culture',
              'cultures',
              'cultural',
              'culturally',
              'cultured',
              'uncultured',
              'subculture',
              'multicultural',
              'multiculturalism',
              'ethnic',
              'ethnicity',
              'ethnicities',
              'ethnically',
              'multi-ethnic',
              'populate',
              'populates',
              'population',
              'populations',
              'populated',
              'populous',
              'overpopulation',
              'overpopulated',
              'depopulation',
              'unpopulated',
              'repopulate',
            ],
            peace: ['peace', 'peaceful', 'peacefully'],
            celebrate: ['celebrate', 'celebration', 'celebratory'],
            major: ['major', 'majority'],
            commune: [
              'commune',
              'communes',
              'communal',
              'community',
              'communities',
              'communally',
              'communicate',
              'communication',
              'communicative',
              'communicator',
              'uncommunicative',
            ],
            culture: [
              'culture',
              'cultures',
              'cultural',
              'culturally',
              'cultured',
              'uncultured',
              'subculture',
              'multicultural',
              'multiculturalism',
            ],
            ethnicity: ['ethnic', 'ethnicity', 'ethnicities', 'ethnically', 'multi-ethnic'],
            populate: [
              'populate',
              'populates',
              'population',
              'populations',
              'populated',
              'populous',
              'overpopulation',
              'overpopulated',
              'depopulation',
              'unpopulated',
              'repopulate',
            ],
            represent: ['represent', 'representative', 'representation', 'representatively'],
            encourage: ['encourage', 'encouragement', 'encouraging', 'encouraged'],
          };
          if (!rootMap[rootFilter].some((kw) => haystack.includes(kw))) {
            return false;
          }
        }
      }

      return true;
    });
  }, [bank, gradeFilter, unitFilter, rootFilter]);

  // Split pool into the 5 dedicated categories
  const categorizedPools = useMemo(() => {
    const map: Record<WordExportSectionKey, Question[]> = {
      word_form: [],
      tenses: [],
      rewrite: [],
      countable_uncountable: [],
      mcq_reading: [],
    };
    filteredPool.forEach((q) => {
      map[classifyWordExportCategory(q)].push(q);
    });
    return map;
  }, [filteredPool]);

  const readingQuestionsCount = useMemo(
    () => categorizedPools.mcq_reading.filter((q) => Boolean((q.passage || '').trim())).length,
    [categorizedPools.mcq_reading]
  );

  const totalSelectedCount =
    exportScopeMode === 'single'
      ? Math.min(sectionCounts[singleSectionKey], activeMaxLimit)
      : sectionCounts.word_form +
        sectionCounts.tenses +
        sectionCounts.rewrite +
        sectionCounts.countable_uncountable +
        sectionCounts.mcq_reading;

  // Clamp counts if account tier or scope mode limit drops below current sum
  useEffect(() => {
    if (exportScopeMode === 'single') {
      setSectionCounts((prev) => {
        const clamped = Math.min(prev[singleSectionKey] || 20, activeMaxLimit);
        const alreadySynced =
          prev[singleSectionKey] === clamped &&
          (['word_form', 'tenses', 'rewrite', 'countable_uncountable', 'mcq_reading'] as WordExportSectionKey[])
            .filter((k) => k !== singleSectionKey)
            .every((k) => prev[k] === 0);
        if (alreadySynced) return prev;
        return {
          word_form: singleSectionKey === 'word_form' ? clamped : 0,
          tenses: singleSectionKey === 'tenses' ? clamped : 0,
          rewrite: singleSectionKey === 'rewrite' ? clamped : 0,
          countable_uncountable: singleSectionKey === 'countable_uncountable' ? clamped : 0,
          mcq_reading: singleSectionKey === 'mcq_reading' ? clamped : 0,
        };
      });
    } else {
      const sum =
        sectionCounts.word_form +
        sectionCounts.tenses +
        sectionCounts.rewrite +
        sectionCounts.countable_uncountable +
        sectionCounts.mcq_reading;
      if (sum > activeMaxLimit) {
        let excess = sum - activeMaxLimit;
        const keys: WordExportSectionKey[] = [
          'mcq_reading',
          'countable_uncountable',
          'rewrite',
          'tenses',
          'word_form',
        ];
        const next = { ...sectionCounts };
        for (const k of keys) {
          if (excess <= 0) break;
          const cut = Math.min(next[k], excess);
          next[k] -= cut;
          excess -= cut;
        }
        setSectionCounts(next);
      }
    }
  }, [exportScopeMode, singleSectionKey, activeMaxLimit]);

  // Pick per-section questions keeping sections cleanly ordered & reading passages together
  const sectionSelection = useMemo(() => {
    void shuffleSeed;
    if (exportScopeMode === 'single') {
      const target = Math.min(sectionCounts[singleSectionKey], activeMaxLimit);
      const singlePicked =
        singleSectionKey === 'mcq_reading'
          ? pickMcqWithReading(categorizedPools.mcq_reading, target, prioritizeReadingInMcq)
          : shuffleExamQuestions(
              shuffleArray(categorizedPools[singleSectionKey]).slice(0, target),
              true
            );
      return singlePicked.slice(0, activeMaxLimit);
    }

    const wfPicked = shuffleExamQuestions(
      shuffleArray(categorizedPools.word_form).slice(0, sectionCounts.word_form),
      true
    );
    const tensePicked = shuffleExamQuestions(
      shuffleArray(categorizedPools.tenses).slice(0, sectionCounts.tenses),
      true
    );
    const rewritePicked = shuffleExamQuestions(
      shuffleArray(categorizedPools.rewrite).slice(0, sectionCounts.rewrite),
      true
    );
    const countableUncountablePicked = shuffleExamQuestions(
      shuffleArray(categorizedPools.countable_uncountable).slice(
        0,
        sectionCounts.countable_uncountable
      ),
      true
    );
    const mcqPicked = pickMcqWithReading(
      categorizedPools.mcq_reading,
      sectionCounts.mcq_reading,
      prioritizeReadingInMcq
    );

    return [
      ...wfPicked,
      ...tensePicked,
      ...rewritePicked,
      ...countableUncountablePicked,
      ...mcqPicked,
    ].slice(0, activeMaxLimit);
  }, [
    categorizedPools,
    sectionCounts,
    prioritizeReadingInMcq,
    shuffleSeed,
    exportScopeMode,
    singleSectionKey,
    activeMaxLimit,
  ]);

  // Wordform presets: 4-question K1183/K1190 or single-topic K1190 WF (40 Free / 60 Pro)
  const presetWordform4 = useMemo(() => {
    void wordformPresetSeed;
    if (wordformPresetMode === 'none') return [];
    if (wordformPresetMode === 'k1190_wf60') {
      const k1190SingleCap = isPro ? 60 : MAX_FREE_SINGLE_QUESTIONS;
      return shuffleExamQuestions(shuffleArray(K1190_WORDFORM_60_BANK), true).slice(0, k1190SingleCap);
    }
    if (wordformPresetMode === 'k1183_4') {
      const merged = Array.from(
        new Map([...K1883_POOL_QUESTIONS, ...K1173_QUIZ_QUESTIONS, ...bank].map((q) => [q.id, q])).values()
      ).filter(
        (q) =>
          q.questionType === 'word_form' &&
          ((q.grade ?? 11) === 11 ||
            q.id.includes('k1183') ||
            q.id.includes('k1173') ||
            q.id.includes('k1883'))
      );
      return shuffleExamQuestions(shuffleArray(merged).slice(0, 4), true);
    }
    const mergedK1190 = Array.from(
      new Map(
        [...K1190_5927_UNIT1_TO_12_BANK, ...GRADE_8_K1190_5877_QUESTIONS, ...bank].map((q) => [q.id, q])
      ).values()
    ).filter(
      (q) =>
        q.questionType === 'word_form' &&
        ((q.grade ?? 11) === 8 || q.id.startsWith('k5927-') || q.id.startsWith('g8-k1190'))
    );
    return shuffleExamQuestions(shuffleArray(mergedK1190).slice(0, 4), true);
  }, [bank, wordformPresetMode, wordformPresetSeed, isPro]);

  const activeSelection = wordformPresetMode !== 'none' ? presetWordform4 : sectionSelection;

  const versionMeta = getSynchronizedVersionMeta();
  const safeVerSlug = versionMeta.activeVersionTag.replace(/[^\w.-]+/g, '_');

  // Review-only document title (NO exam codes, NO scores)
  const docTitle = useMemo(() => {
    if (wordformPresetMode === 'k1190_wf60') {
      return `PHIẾU ÔN TẬP WORDFORM K1190 TRỘN NGẪU NHIÊN 60 CÂU (COMMUNE · CULTURE · ETHNICITY · POPULATION)`;
    }
    if (wordformPresetMode === 'k1183_4') {
      return `PHIẾU ÔN TẬP WORDFORM 4 CÂU CHỌN LỌC (UNIT 4 ASEAN)`;
    }
    if (wordformPresetMode === 'k1190_4') {
      return `PHIẾU ÔN TẬP WORDFORM 4 CÂU CHỌN LỌC (UNIT 1–12)`;
    }
    const gradeText = gradeFilter === 'all' ? 'ĐA KHỐI (8-9-11-12)' : `TIẾNG ANH LỚP ${gradeFilter}`;
    const unitText =
      unitFilter === 'u1_12'
        ? ' • UNIT 1–12'
        : unitFilter === 'u1_2_6_10'
        ? ' • UNIT 1, 2, 6, 10'
        : unitFilter !== 'all'
        ? ` • UNIT ${unitFilter}`
        : '';
    return `PHIẾU ÔN TẬP WORD (.DOCX) ${gradeText}${unitText} (${activeSelection.length} CÂU)`;
  }, [wordformPresetMode, gradeFilter, unitFilter, activeSelection.length]);

  const docSubtitle = `English Master • ${versionMeta.wordHeaderLabel} • Ôn tập tách mục (Không tính điểm)`;

  const presetSlug =
    wordformPresetMode === 'k1190_wf60'
      ? 'K1190_WF60_TronNgauNhien'
      : wordformPresetMode === 'k1183_4'
      ? 'OnTap_WF_4Cau_A'
      : wordformPresetMode === 'k1190_4'
      ? 'OnTap_WF_4Cau_B'
      : `Khoi${gradeFilter}_OnTap`;

  const wordPreview = useMemo(() => {
    return buildShuffledWordDocHtml(activeSelection, {
      title: docTitle,
      subtitle: docSubtitle,
      shuffleQuestionsAndOptions: false,
      includeAnswerKey,
      includeTeachingNotes: includeAnswerKey,
      groupBySection: true,
    });
  }, [activeSelection, docTitle, docSubtitle, includeAnswerKey]);

  const handleSectionCountChange = (key: WordExportSectionKey, rawVal: number) => {
    if (!Number.isFinite(rawVal)) return;
    setWordformPresetMode('none');
    const cleanVal = Math.max(0, Math.round(rawVal));

    if (exportScopeMode === 'single') {
      setSingleSectionKey(key);
      const clamped = Math.min(cleanVal, activeMaxLimit);
      if (cleanVal > activeMaxLimit) {
        flashStatus(
          isPro
            ? `Gói Pro cho phép xuất tối đa ${MAX_PRO_WORD_EXPORT_QUESTIONS} câu cho 1 bài đơn!`
            : `Tài khoản miễn phí xuất tối đa ${MAX_FREE_SINGLE_QUESTIONS} câu cho 1 bài đơn (nâng cấp Pro để mở tối đa 80 câu)!`
        );
      }
      setSectionCounts({
        word_form: key === 'word_form' ? clamped : 0,
        tenses: key === 'tenses' ? clamped : 0,
        rewrite: key === 'rewrite' ? clamped : 0,
        countable_uncountable: key === 'countable_uncountable' ? clamped : 0,
        mcq_reading: key === 'mcq_reading' ? clamped : 0,
      });
      setShuffleSeed((s) => s + 1);
      return;
    }

    const othersTotal = totalSelectedCount - sectionCounts[key];
    const remainingBudget = Math.max(0, activeMaxLimit - othersTotal);
    const clamped = Math.min(cleanVal, remainingBudget);

    if (cleanVal > remainingBudget) {
      flashStatus(
        isPro
          ? `Gói Pro xuất tối đa ${MAX_PRO_WORD_EXPORT_QUESTIONS} câu tổng hợp! Đã giữ mức tối đa còn lại (${remainingBudget} câu).`
          : `Miễn phí xuất tối đa ${MAX_FREE_COMBINED_QUESTIONS} câu tổng hợp! Đã giữ mức còn lại (${remainingBudget} câu — lên Pro để xuất 80 câu).`
      );
    }

    setSectionCounts((prev) => ({
      ...prev,
      [key]: clamped,
    }));
    setShuffleSeed((s) => s + 1);
  };

  const applyQuickSectionPreset = (
    counts: WordSectionCounts,
    label: string,
    targetScope: WordExportScopeMode = 'combined',
    targetSingleKey?: WordExportSectionKey
  ) => {
    setWordformPresetMode('none');
    setExportScopeMode(targetScope);
    if (targetScope === 'single' && targetSingleKey) {
      setSingleSectionKey(targetSingleKey);
    }
    setSectionCounts(counts);
    setShuffleSeed((s) => s + 1);
    const sum =
      counts.word_form +
      counts.tenses +
      counts.rewrite +
      counts.countable_uncountable +
      counts.mcq_reading;
    const presetCap = isPro
      ? MAX_PRO_WORD_EXPORT_QUESTIONS
      : targetScope === 'single'
      ? MAX_FREE_SINGLE_QUESTIONS
      : MAX_FREE_COMBINED_QUESTIONS;
    flashStatus(`Đã áp dụng "${label}" (${sum}/${presetCap} câu ôn tập)!`);
  };

  const handleDownloadWordDocx = () => {
    if (activeSelection.length === 0) {
      flashStatus('Chưa có câu hỏi nào được chọn để xuất Word (.docx). Hãy tăng số câu ở ít nhất 1 mục!');
      return;
    }
    downloadQuestionsAsWordDocx(activeSelection, {
      title: docTitle,
      subtitle: docSubtitle,
      shuffleQuestionsAndOptions: false,
      includeAnswerKey,
      includeTeachingNotes: includeAnswerKey,
      groupBySection: true,
      fileName: `OnTapWord_${versionMeta.activeCode}_${safeVerSlug}_${presetSlug}_${activeSelection.length}Cau.docx`,
    });
    flashStatus(
      `Đã tải file Word (.docx) ôn tập (${versionMeta.activeLabel}) gồm ${activeSelection.length} câu tách riêng từng mục!`
    );
  };

  const handleDownloadWordDocLegacy = () => {
    if (activeSelection.length === 0) {
      flashStatus('Chưa có câu hỏi nào để xuất Word. Hãy tăng số câu ở ít nhất 1 mục!');
      return;
    }
    downloadQuestionsAsWordDoc(activeSelection, {
      title: docTitle,
      subtitle: docSubtitle,
      shuffleQuestionsAndOptions: false,
      includeAnswerKey,
      includeTeachingNotes: includeAnswerKey,
      groupBySection: true,
      fileName: `OnTapWord_${versionMeta.activeCode}_${safeVerSlug}_${presetSlug}_${activeSelection.length}Cau.doc`,
    });
    flashStatus(`Đã tải bản Word phụ (.doc A4 • ${versionMeta.activeLabel}) gồm ${activeSelection.length} câu!`);
  };

  const handleCopyWordText = async () => {
    if (activeSelection.length === 0) return;
    const text = buildPlainWordClipboardText(activeSelection, {
      title: docTitle,
      subtitle: docSubtitle,
      includeAnswerKey,
      includeTeachingNotes: includeAnswerKey,
      groupBySection: true,
    });
    try {
      await navigator.clipboard.writeText(text);
      flashStatus(
        `Đã sao chép toàn bộ ${activeSelection.length} câu bản Word ôn tập vào bộ nhớ tạm! Bạn chỉ cần Ctrl+V vào Microsoft Word.`
      );
    } catch {
      flashStatus('Trình duyệt không cho copy tự động — bạn có thể bấm "Tải Word (.docx)" hoặc "In Giấy A4".');
    }
  };

  const handlePrintA4 = () => {
    if (activeSelection.length === 0) return;
    printQuestionsDirectly(activeSelection, {
      title: docTitle,
      subtitle: docSubtitle,
      shuffleQuestionsAndOptions: false,
      includeAnswerKey,
      includeTeachingNotes: includeAnswerKey,
      groupBySection: true,
    });
    flashStatus(`Đang mở hộp thoại in A4 cho ${activeSelection.length} câu ôn tập!`);
  };

  const handleRunRandomExamNow = () => {
    if (activeSelection.length === 0) {
      flashStatus('Chưa có câu hỏi nào được chọn để ôn tập!');
      return;
    }
    const mode: ExamCategoryMode =
      wordformPresetMode !== 'none' ? 'word_form' : 'combined';
    onStartExam(
      wordformPresetMode === 'k1190_wf60'
        ? 'K1190: Ôn Đủ 60 Câu Wordform Trộn Ngẫu Nhiên (commune, culture, ethnicity, population)'
        : wordformPresetMode === 'k1183_4'
        ? 'Ôn 4 Câu Wordform (Từ Xưởng Word)'
        : wordformPresetMode === 'k1190_4'
        ? 'Ôn 4 Câu Wordform Lớp 8 (Từ Xưởng Word)'
        : `Ôn Tập 5 Mục Tách Riêng (${activeSelection.length} câu)`,
      activeSelection,
      null,
      `Ôn tập từ Tạo & In Word (.docx) • ${activeSelection.length} câu (Không tính điểm)`,
      mode,
      wordformPresetMode === 'k1190_wf60' ? 'K1190' : undefined,
      true
    );
  };

  const sectionControls: Array<{
    key: WordExportSectionKey;
    title: string;
    subtitle: string;
    available: number;
    badge: string;
    accentClass: string;
  }> = [
    {
      key: 'word_form',
      title: 'Mục 1: Wordform',
      subtitle: 'Biến đổi từ loại (represent, encourage, apply, peace...)',
      available: categorizedPools.word_form.length,
      badge: 'WF',
      accentClass: 'border-indigo-200 bg-indigo-50/70',
    },
    {
      key: 'tenses',
      title: 'Mục 2: Chia thì',
      subtitle: 'Chia động từ trong ngoặc (Past, Present, Perfect...)',
      available: categorizedPools.tenses.length,
      badge: 'THÌ',
      accentClass: 'border-sky-200 bg-sky-50/70',
    },
    {
      key: 'rewrite',
      title: 'Mục 3: Viết câu',
      subtitle: 'Viết lại câu giữ nguyên nghĩa, Modal Verbs & Sắp xếp câu',
      available: categorizedPools.rewrite.length,
      badge: 'VIẾT',
      accentClass: 'border-amber-200 bg-amber-50/70',
    },
    {
      key: 'countable_uncountable',
      title: 'Mục 4: Danh từ đếm được & không đếm được',
      subtitle: 'a/an, many/much, a few/a little, some/any/a lot of, How many/How much',
      available: categorizedPools.countable_uncountable.length,
      badge: 'ĐẾM/KĐ',
      accentClass: 'border-violet-200 bg-violet-50/70',
    },
    {
      key: 'mcq_reading',
      title: 'Mục 5: Trắc nghiệm (tính từ bài đọc)',
      subtitle: `ABCD tổng hợp + ${readingQuestionsCount} câu Đọc hiểu kèm đoạn văn`,
      available: categorizedPools.mcq_reading.length,
      badge: 'ABCD+ĐỌC',
      accentClass: 'border-emerald-200 bg-emerald-50/70',
    },
  ];

  return (
    <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8 space-y-6">
      {/* Header Banner */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 sm:p-8 border border-slate-800 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-amber-300">
              <span>{versionMeta.wordHeaderLabel} · Phiếu Ôn Tập Word (.docx) (Bỏ mã đề &amp; bỏ điểm)</span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-black flex items-center gap-1 ${
                  isPro ? 'bg-amber-400 text-amber-950' : 'bg-white/15 text-slate-100'
                }`}
              >
                {isPro && <Crown className="w-3 h-3" />}
                <span>
                  {isPro
                    ? 'English Master Pro: Max 80 câu (Tổng hợp & Bài đơn)'
                    : 'Miễn phí: Max 60 câu Tổng hợp • 40 câu 1 Bài đơn'}
                </span>
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Tạo &amp; In Word (.docx) Ôn Tập — {isPro ? 'Tối Đa 80 Câu (Pro)' : '60 Câu Tổng Hợp / 40 Câu Bài Đơn'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Xuất file <strong className="text-emerald-300">Microsoft Word (.docx)</strong> chỉ giữ{' '}
              <strong className="text-white">Tên trang + Phiên bản</strong> (bỏ mã đề &amp; điểm).{' '}
              {isPro ? (
                <>
                  Tài khoản <strong className="text-amber-300">English Master Pro</strong> xuất tối đa{' '}
                  <strong className="text-white">80 câu</strong> cho cả bài <strong className="text-amber-300">Tổng hợp</strong> lẫn <strong className="text-amber-300">1 Bài đơn</strong>.
                </>
              ) : (
                <>
                  Tài khoản <strong className="text-white">Miễn phí / Chỉ Eduction</strong> xuất tối đa{' '}
                  <strong className="text-amber-300">60 câu Tổng hợp</strong> hoặc{' '}
                  <strong className="text-amber-300">40 câu 1 Bài đơn</strong> (đăng ký <strong className="text-emerald-300">Pro</strong> để lấy luôn cả Eduction &amp; mở tối đa <strong className="text-emerald-300">80 câu</strong>).
                </>
              )}
            </p>
          </div>

          {/* Direct Create Word (.docx) & Print A4 + 60s Videos */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadWordDocx}
              disabled={activeSelection.length === 0}
              className="px-4 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 text-emerald-950 font-black text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors shadow-sm"
            >
              <FileDown className="w-4 h-4" />
              <span>Tải Word (.docx) ({activeSelection.length} câu)</span>
            </button>
            <button
              type="button"
              onClick={handlePrintA4}
              disabled={activeSelection.length === 0}
              className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 disabled:opacity-50 text-slate-900 font-black text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors shadow-sm"
            >
              <Printer className="w-4 h-4" />
              <span>In Giấy A4</span>
            </button>
            {!isPro && onNavigatePro && (
              <button
                type="button"
                onClick={onNavigatePro}
                className="px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 hover:from-amber-300 hover:to-yellow-200 text-amber-950 font-black text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors shadow-sm"
              >
                <Crown className="w-4 h-4" />
                <span>Lên Pro (80 câu)</span>
              </button>
            )}
            {onOpenHowToLearnAi60s && (
              <button
                type="button"
                onClick={onOpenHowToLearnAi60s}
                className="px-3.5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <Video className="w-4 h-4" />
                <span>Cách Học AI (≤ 60s)</span>
              </button>
            )}
            {onOpenStressPlural60s && (
              <button
                type="button"
                onClick={onOpenStressPlural60s}
                className="px-3.5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <Sparkles className="w-4 h-4" />
                <span>Nhấn Âm &amp; -s/-es (≤ 60s)</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {statusMessage && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Main 2-Zone Sandbox: Controls Left (5 cols) + Live Word A4 Preview Right (7 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT CONTROL DECK */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-5 shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Filter className="w-4 h-4 text-indigo-600" />
              <span>Chọn Chế Độ &amp; Xuất Word (.docx)</span>
            </h2>
            <span
              className={`text-xs font-mono tabular-nums font-bold px-2.5 py-1 rounded-lg ${
                wordformPresetMode !== 'none'
                  ? 'bg-indigo-100 text-indigo-800'
                  : totalSelectedCount >= activeMaxLimit
                  ? 'bg-amber-100 text-amber-900'
                  : 'bg-emerald-100 text-emerald-900'
              }`}
            >
              {wordformPresetMode === 'k1190_wf60'
                ? `${isPro ? 60 : 40} câu WF K1190`
                : wordformPresetMode !== 'none'
                ? '4 câu Wordform'
                : `${totalSelectedCount} / ${activeMaxLimit} câu tối đa`}
            </span>
          </div>

          {/* Scope Mode Switcher: Tổng hợp vs 1 Bài đơn */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-slate-800">
              <span>Chế độ bài xuất ({isPro ? 'Tài khoản Pro' : 'Tài khoản Miễn phí'}):</span>
              <span className="text-[11px] font-mono text-indigo-700">Max {activeMaxLimit} câu</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setWordformPresetMode('none');
                  setExportScopeMode('combined');
                  flashStatus(
                    `Đã chọn Bài Tổng Hợp (tối đa ${isPro ? MAX_PRO_WORD_EXPORT_QUESTIONS : MAX_FREE_COMBINED_QUESTIONS} câu).`
                  );
                }}
                className={`py-2 px-3 rounded-xl text-xs font-black border transition-all ${
                  exportScopeMode === 'combined'
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300'
                }`}
              >
                Bài Tổng Hợp (Max {isPro ? 80 : 60} câu)
              </button>
              <button
                type="button"
                onClick={() => {
                  setWordformPresetMode('none');
                  setExportScopeMode('single');
                  flashStatus(
                    `Đã chọn 1 Bài Đơn (tối đa ${isPro ? MAX_PRO_WORD_EXPORT_QUESTIONS : MAX_FREE_SINGLE_QUESTIONS} câu).`
                  );
                }}
                className={`py-2 px-3 rounded-xl text-xs font-black border transition-all ${
                  exportScopeMode === 'single'
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300'
                }`}
              >
                1 Bài Đơn (Max {isPro ? 80 : 40} câu)
              </button>
            </div>
            {exportScopeMode === 'single' && (
              <div className="text-[11px] text-emerald-800 font-semibold">
                Đang xuất 1 chuyên đề duy nhất: chọn 1 mục bên dưới (tối đa {isPro ? '80 câu Pro' : '40 câu Miễn phí'}).
              </div>
            )}
          </div>

          {/* 5 Separate Section Count Selectors */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs font-bold text-slate-800">
              <span className="flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-indigo-600" />
                <span>
                  {exportScopeMode === 'single'
                    ? `Chọn 1 Bài Đơn (Tối đa ${activeMaxLimit} câu):`
                    : `Tách riêng 5 mục Tổng Hợp (Tối đa ${activeMaxLimit} câu):`}
                </span>
              </span>
              <span className="text-[11px] font-normal text-slate-500">Ôn tập (không điểm)</span>
            </div>

            <div className="space-y-2.5">
              {sectionControls.map((sec) => {
                const isSingleActive = exportScopeMode === 'single' && singleSectionKey === sec.key;
                const isSingleInactive = exportScopeMode === 'single' && singleSectionKey !== sec.key;
                const currentVal = exportScopeMode === 'single' ? (isSingleActive ? sectionCounts[sec.key] : 0) : sectionCounts[sec.key];
                const othersTotal = exportScopeMode === 'single' ? 0 : totalSelectedCount - currentVal;
                const maxAllowed = Math.max(0, activeMaxLimit - othersTotal);
                const effectiveMax = Math.min(maxAllowed, sec.available);

                return (
                  <div
                    key={sec.key}
                    className={`p-3 rounded-xl border ${sec.accentClass} space-y-1.5`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded bg-white/90 border border-slate-200 text-[10px] font-mono">
                            {sec.badge}
                          </span>
                          <span>{sec.title}</span>
                        </div>
                        <div className="text-[11px] text-slate-600 truncate">{sec.subtitle}</div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <input
                          type="number"
                          min={0}
                          max={maxAllowed}
                          value={currentVal}
                          onChange={(e) => handleSectionCountChange(sec.key, Number(e.target.value))}
                          aria-label={`Số câu ${sec.title}`}
                          className="w-14 px-2 py-1 rounded-lg border border-slate-300 bg-white text-center font-mono tabular-nums text-slate-900 font-black text-xs"
                        />
                        <span className="text-[10px] font-mono text-slate-500">
                          / {sec.available}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {isSingleInactive ? (
                        <button
                          type="button"
                          onClick={() => handleSectionCountChange(sec.key, Math.min(20, activeMaxLimit))}
                          className="w-full py-1.5 px-3 rounded-lg bg-white hover:bg-emerald-50 border border-slate-300 text-xs font-bold text-slate-700"
                        >
                          Chọn làm 1 Bài Đơn ({Math.min(activeMaxLimit, sec.available)} câu max)
                        </button>
                      ) : (
                        <>
                          <input
                            type="range"
                            min={0}
                            max={Math.max(0, maxAllowed)}
                            value={currentVal}
                            onChange={(e) => handleSectionCountChange(sec.key, Number(e.target.value))}
                            aria-label={`Thanh chọn số câu ${sec.title}`}
                            className="flex-1 h-1.5 accent-indigo-600 bg-white rounded-lg cursor-pointer"
                          />
                          <div className="flex items-center gap-1 shrink-0">
                            {[0, 10, 20, 40].map((presetNum) => (
                              <button
                                key={presetNum}
                                type="button"
                                onClick={() => handleSectionCountChange(sec.key, presetNum)}
                                disabled={presetNum > maxAllowed}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border transition-colors ${
                                  currentVal === presetNum
                                    ? 'bg-slate-900 text-white border-slate-900'
                                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400 disabled:opacity-40'
                                }`}
                              >
                                {presetNum}
                              </button>
                            ))}
                            {effectiveMax > 15 && (
                              <button
                                type="button"
                                onClick={() => handleSectionCountChange(sec.key, effectiveMax)}
                                className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-white text-indigo-700 border border-indigo-200 hover:bg-indigo-50"
                              >
                                Max
                              </button>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Prioritize Reading passages inside MCQ */}
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer pt-0.5">
              <input
                type="checkbox"
                checked={prioritizeReadingInMcq}
                onChange={(e) => {
                  setPrioritizeReadingInMcq(e.target.checked);
                  setShuffleSeed((s) => s + 1);
                }}
                className="w-4 h-4 rounded accent-emerald-600"
              />
              <span>Ưu tiên lấy câu Bài đọc (Reading Passage) vào Mục Trắc nghiệm</span>
            </label>

            {/* Quick Combinations (60/40 Free vs 80 Pro) */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {isPro && (
                <button
                  type="button"
                  onClick={() =>
                    applyQuickSectionPreset(
                      {
                        word_form: 16,
                        tenses: 16,
                        rewrite: 16,
                        countable_uncountable: 16,
                        mcq_reading: 16,
                      },
                      'Gói Pro: Đủ 5 mục Tổng hợp 80 câu (16×5)',
                      'combined'
                    )
                  }
                  className="px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-amber-950 text-[11px] font-black"
                >
                  Pro: 80 câu tổng hợp (16×5)
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  applyQuickSectionPreset(
                    {
                      word_form: 12,
                      tenses: 12,
                      rewrite: 12,
                      countable_uncountable: 12,
                      mcq_reading: 12,
                    },
                    'Tổng hợp 60 câu (12×5)',
                    'combined'
                  )
                }
                className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold"
              >
                60 câu tổng hợp (12×5)
              </button>
              <button
                type="button"
                onClick={() =>
                  applyQuickSectionPreset(
                    {
                      word_form: 0,
                      tenses: 0,
                      rewrite: 0,
                      countable_uncountable: 0,
                      mcq_reading: Math.min(
                        isPro ? 80 : 40,
                        Math.max(1, categorizedPools.mcq_reading.length)
                      ),
                    },
                    `1 Bài đơn Trắc nghiệm & Bài đọc (${isPro ? 80 : 40} câu)`,
                    'single',
                    'mcq_reading'
                  )
                }
                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
              >
                1 Bài đơn: {isPro ? '80 câu (Pro)' : '40 câu (Miễn phí)'}
              </button>
              <button
                type="button"
                onClick={() =>
                  applyQuickSectionPreset(
                    {
                      word_form: 10,
                      tenses: 10,
                      rewrite: 10,
                      countable_uncountable: 10,
                      mcq_reading: 10,
                    },
                    'Cân đối 50 câu (10×5)',
                    'combined'
                  )
                }
                className="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 text-[11px] font-bold"
              >
                50 câu (10×5)
              </button>
              <button
                type="button"
                onClick={() =>
                  applyQuickSectionPreset(
                    {
                      word_form: 0,
                      tenses: 0,
                      rewrite: 0,
                      countable_uncountable: Math.min(
                        isPro ? 80 : 25,
                        Math.max(0, categorizedPools.countable_uncountable.length)
                      ),
                      mcq_reading: 0,
                    },
                    '1 Bài đơn: Danh từ đếm được & không đếm được',
                    'single',
                    'countable_uncountable'
                  )
                }
                className="px-2.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-[11px] font-bold"
              >
                Chỉ Đếm được / Không đếm được
              </button>
              <button
                type="button"
                onClick={() => {
                  setWordformPresetMode('k1190_wf60');
                  setWordformPresetSeed((s) => s + 1);
                  flashStatus(
                    `Đã chọn ${isPro ? 60 : 40} câu Wordform K1190 trộn ngẫu nhiên (${isPro ? 'Pro' : 'giới hạn 40 câu 1 bài đơn Miễn phí'})!`
                  );
                }}
                className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold"
              >
                {isPro ? '60 câu WF K1190' : '40 câu WF K1190'}
              </button>
            </div>
          </div>

          {/* Preset Wordform Selector (K1190 / K1183) */}
          <div className="p-3.5 rounded-xl bg-indigo-50/80 border border-indigo-200 space-y-2">
            <div className="flex items-center justify-between text-xs font-black text-indigo-950">
              <span>Chọn nhanh bộ Wordform để ôn &amp; in Word (.docx):</span>
              {wordformPresetMode !== 'none' && (
                <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-600 text-white">
                  {wordformPresetMode === 'k1190_wf60'
                    ? `Đang chọn ${isPro ? 60 : 40} câu K1190`
                    : wordformPresetMode === 'k1183_4'
                    ? 'Đang chọn Nhóm ASEAN'
                    : 'Đang chọn Nhóm Lớp 8'}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setWordformPresetMode('k1190_wf60');
                setWordformPresetSeed((s) => s + 1);
                flashStatus(
                  `Đã nạp ${isPro ? 60 : 40} câu Wordform K1190 trộn ngẫu nhiên (${isPro ? 'tài khoản Pro' : 'tối đa 40 câu 1 bài đơn miễn phí'})!`
                );
              }}
              className={`w-full py-2.5 px-3 rounded-xl text-xs font-black border transition-all ${
                wordformPresetMode === 'k1190_wf60'
                  ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                  : 'bg-white text-rose-900 border-rose-200 hover:bg-rose-50'
              }`}
            >
              K1190: {isPro ? '60' : '40'} câu WF Trộn (commune, culture, ethnicity, population)
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setWordformPresetMode('k1183_4');
                  setWordformPresetSeed((s) => s + 1);
                  flashStatus('Đã chọn 4 câu Wordform K1183 (gồm represent, encourage...) sẵn sàng xuất Word!');
                }}
                className={`py-2 px-3 rounded-xl text-xs font-black border transition-all ${
                  wordformPresetMode === 'k1183_4'
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                    : 'bg-white text-indigo-900 border-indigo-200 hover:bg-indigo-100'
                }`}
              >
                4 câu WF K1183 (represent, encourage)
              </button>
              <button
                type="button"
                onClick={() => {
                  setWordformPresetMode('k1190_4');
                  setWordformPresetSeed((s) => s + 1);
                  flashStatus('Đã chọn 4 câu Wordform K1190 sẵn sàng xuất Word (.docx) & In A4!');
                }}
                className={`py-2 px-3 rounded-xl text-xs font-black border transition-all ${
                  wordformPresetMode === 'k1190_4'
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                    : 'bg-white text-emerald-900 border-emerald-200 hover:bg-emerald-100'
                }`}
              >
                4 câu Wordform K1190
              </button>
            </div>
            {wordformPresetMode !== 'none' && (
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setWordformPresetSeed((s) => s + 1);
                    flashStatus(
                      wordformPresetMode === 'k1190_wf60'
                        ? `Đã xáo trộn lại thứ tự ngẫu nhiên ${isPro ? 60 : 40} câu Wordform K1190!`
                        : 'Đã đổi 4 câu Wordform mới!'
                    );
                  }}
                  className="px-3 py-1.5 rounded-lg bg-white border border-indigo-200 text-indigo-800 text-[11px] font-bold hover:bg-indigo-100"
                >
                  {wordformPresetMode === 'k1190_wf60' ? `Xáo trộn lại ${isPro ? 60 : 40} câu` : 'Đổi 4 câu khác'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWordformPresetMode('none');
                    flashStatus(`Đã quay về chế độ chọn câu (tối đa ${activeMaxLimit} câu)!`);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 text-white text-[11px] font-bold hover:bg-slate-900"
                >
                  Quay về chọn mục (≤ {activeMaxLimit} câu)
                </button>
              </div>
            )}
          </div>

          {/* 1. Grade (Optional independent filter) */}
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-slate-700">1. Lọc theo khối (không bắt buộc theo lớp học)</div>
            <div className="grid grid-cols-5 gap-1.5 bg-slate-100 p-1 rounded-xl">
              {(
                [
                  { id: 'all' as const, label: 'Tất cả' },
                  { id: '8' as const, label: 'Lớp 8' },
                  { id: '9' as const, label: 'Lớp 9' },
                  { id: '11' as const, label: 'Lớp 11' },
                  { id: '12' as const, label: 'Lớp 12' },
                ] as const
              ).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    setWordformPresetMode('none');
                    setGradeFilter(g.id);
                    setShuffleSeed((s) => s + 1);
                  }}
                  className={`py-1.5 px-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    gradeFilter === g.id && wordformPresetMode === 'none'
                      ? 'bg-white text-indigo-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>

          {/* 2. Lọc Unit 1–12 */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-700">
              2. Lọc theo Unit (Đầy đủ Unit 1 → Unit 12)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'u1_12' as const, label: 'Unit 1–12 (Đầy đủ)' },
                  { id: 'u1_2_6_10' as const, label: 'Unit 1, 2, 6, 10' },
                  { id: 'all' as const, label: 'Tất cả' },
                ] as const
              ).map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => {
                    setUnitFilter(u.id);
                    setShuffleSeed((s) => s + 1);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                    unitFilter === u.id
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-indigo-300'
                  }`}
                >
                  {u.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-6 gap-1">
              {Array.from({ length: 12 }, (_, idx) => String(idx + 1) as UnitGroupFilter).map(
                (unitNum) => (
                  <button
                    key={unitNum}
                    type="button"
                    onClick={() => {
                      setUnitFilter(unitNum);
                      setShuffleSeed((s) => s + 1);
                    }}
                    className={`py-1 px-1.5 rounded-lg text-[11px] font-mono tabular-nums font-bold border transition-colors ${
                      unitFilter === unitNum
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300'
                    }`}
                  >
                    U{unitNum}
                  </button>
                )
              )}
            </div>
          </div>

          {/* 3. Lọc từ gốc Word Form (bao gồm represent, encourage) */}
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-slate-700">
              3. Lọc theo từ gốc Word Form (tùy chọn)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all' as const, label: 'Tất cả từ' },
                  { id: 'cc_ep' as const, label: 'commune / culture / ethnicity / population (60)' },
                  { id: 'represent' as const, label: 'represent' },
                  { id: 'encourage' as const, label: 'encourage' },
                  { id: 'top4_5927' as const, label: 'peace / celebrate / major / commune' },
                  { id: 'peace' as const, label: 'peace' },
                  { id: 'celebrate' as const, label: 'celebrate' },
                  { id: 'major' as const, label: 'major' },
                  { id: 'commune' as const, label: 'commune' },
                  { id: 'culture' as const, label: 'culture' },
                  { id: 'ethnicity' as const, label: 'ethnicity' },
                  { id: 'populate' as const, label: 'populate' },
                ] as const
              ).map((rw) => (
                <button
                  key={rw.id}
                  type="button"
                  onClick={() => {
                    setWordformPresetMode('none');
                    setRootFilter(rw.id);
                    setShuffleSeed((s) => s + 1);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                    rootFilter === rw.id
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-emerald-300'
                  }`}
                >
                  {rw.label}
                </button>
              ))}
            </div>
          </div>

          {/* Answer key checkbox */}
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={includeAnswerKey}
              onChange={(e) => setIncludeAnswerKey(e.target.checked)}
              className="w-4 h-4 rounded accent-indigo-600"
            />
            <span>Kèm trang Đáp án &amp; Giải thích ôn tập trong Bản Word (.docx)</span>
          </label>

          {/* Action Buttons */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  if (wordformPresetMode === 'k1190_wf60') {
                    setWordformPresetSeed((s) => s + 1);
                    flashStatus(`Đã xáo trộn ngẫu nhiên lại ${isPro ? 60 : 40} câu Wordform K1190!`);
                  } else if (wordformPresetMode !== 'none') {
                    setWordformPresetSeed((s) => s + 1);
                    flashStatus('Đã chọn 4 câu Wordform mới!');
                  } else {
                    setShuffleSeed((s) => s + 1);
                    flashStatus(`Đã bốc ngẫu nhiên lại ${activeSelection.length} câu mới!`);
                  }
                }}
                className="py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
              >
                <Shuffle className="w-4 h-4 text-indigo-600" />
                <span>
                  {wordformPresetMode === 'k1190_wf60'
                    ? `Trộn Lại ${isPro ? 60 : 40} Câu Mới`
                    : wordformPresetMode !== 'none'
                    ? 'Đổi 4 Câu Mới'
                    : 'Trộn Câu Mới'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleRunRandomExamNow}
                disabled={activeSelection.length === 0}
                className="py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
              >
                <Play className="w-4 h-4" />
                <span>Ôn Tập Ngay (Không Điểm)</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleDownloadWordDocx}
              disabled={activeSelection.length === 0}
              className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-black text-xs flex items-center justify-center gap-2 shadow-sm transition-colors"
            >
              <FileDown className="w-4 h-4" />
              <span>Xuất Word Ôn Tập (.docx) — {activeSelection.length} Câu</span>
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handleDownloadWordDocLegacy}
                disabled={activeSelection.length === 0}
                className="py-2 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 disabled:opacity-50 text-emerald-900 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>Bản phụ (.doc)</span>
              </button>

              <button
                type="button"
                onClick={handleCopyWordText}
                disabled={activeSelection.length === 0}
                className="py-2 px-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
              >
                <Copy className="w-3.5 h-3.5 text-indigo-600" />
                <span>Sao Chép Word</span>
              </button>

              <button
                type="button"
                onClick={handlePrintA4}
                disabled={activeSelection.length === 0}
                className="py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>In Giấy A4</span>
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT STAGE: LIVE A4 WORD DOCUMENT PREVIEW */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Xem Trước Bản Word (.docx) Ôn Tập — Tách Riêng 5 Mục
              </h2>
              <p className="text-xs text-slate-500">
                Hiển thị chính xác Tên trang + Phiên bản ({versionMeta.activeLabel}), tách riêng Wordform / Chia thì / Viết câu / Danh từ đếm được &amp; không đếm được / Trắc nghiệm &amp; Bài đọc ({activeSelection.length} câu, không mã đề, không điểm).
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-emerald-700 font-bold">
              {activeSelection.length} / {activeMaxLimit} câu sẵn sàng ({isPro ? 'Pro' : exportScopeMode === 'single' ? 'Bài đơn' : 'Tổng hợp'})
            </span>
          </div>

          {activeSelection.length === 0 ? (
            <div className="p-10 text-center bg-slate-50 rounded-xl border border-dashed border-slate-300 space-y-3">
              <p className="text-sm font-semibold text-slate-700">
                Chưa có câu hỏi được chọn hoặc bộ lọc đang trống.
              </p>
              <button
                type="button"
                onClick={() => {
                  setWordformPresetMode('none');
                  setGradeFilter('all');
                  setUnitFilter('u1_12');
                  setRootFilter('all');
                  setSectionCounts({
                    word_form: 10,
                    tenses: 10,
                    rewrite: 10,
                    countable_uncountable: 10,
                    mcq_reading: 10,
                  });
                }}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold"
              >
                Đặt lại 5 mục (50 câu ôn tập)
              </button>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-300 bg-slate-100 p-2 sm:p-3">
              <iframe
                title="Xem trước Bản Word .docx A4"
                srcDoc={wordPreview.html}
                className="w-full h-[640px] bg-white rounded-lg shadow-sm border border-slate-200"
              />
            </div>
          )}
        </div>
      </div>

      {/* Concise Reference Section: Stress, Plural -s/-es, AI <60s & 4 Root Families */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-indigo-600" />
              <span>Cẩm Nang Nhanh: Từ Gốc Word Form, Lượng Từ, Nhấn Âm &amp; Số Nhiều -s/-es</span>
            </h2>
            <p className="text-xs text-slate-500">
              Mẹo cô đọng kèm nút nghe phát âm tiếng Anh chuẩn để ôn trước khi tải Bản Word (.docx).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCheatSheet((v) => !v)}
            className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700"
          >
            {showCheatSheet ? 'Thu gọn cẩm nang' : 'Mở cẩm nang'}
          </button>
        </div>

        {showCheatSheet && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              {GRADE_8_STRESS_PLURAL_AI_GUIDE.map((card) => (
                <div
                  key={card.id}
                  className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5"
                >
                  <div className="text-[11px] font-bold text-indigo-700">{card.badge}</div>
                  <div className="text-sm font-bold text-slate-900">{card.title}</div>
                  <ul className="space-y-1 text-slate-700 list-disc list-inside leading-relaxed">
                    {card.rules.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                  <div className="pt-1 border-t border-slate-200 text-[11px] text-slate-600">
                    <strong className="text-slate-800">Mẹo nhớ:</strong> {card.quickTipVi}
                  </div>
                </div>
              ))}
            </div>

            {/* Key Word Roots Quick Audio Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {GRADE_8_FILTERED_WORDFORM_ENTRIES.slice(0, 4).map((entry) => (
                <div
                  key={entry.id}
                  className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-900">{entry.baseWord}</span>
                    <button
                      type="button"
                      onClick={() => speakEnglish(entry.baseWord)}
                      className="p-1.5 rounded-lg bg-slate-100 hover:bg-indigo-50 text-indigo-700"
                      title={`Nghe phát âm ${entry.baseWord}`}
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="text-[11px] text-slate-500">{entry.vietnameseMeaning}</div>
                  <div className="text-[11px] font-mono text-indigo-700 leading-snug">
                    {entry.ipaPronunciation}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
