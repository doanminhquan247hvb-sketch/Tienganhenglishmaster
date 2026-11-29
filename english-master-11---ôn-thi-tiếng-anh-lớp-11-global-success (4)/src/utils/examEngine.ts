import { Question, ExamCategoryMode, GradeLevel, BookSeries } from '../types';
import { scoreWordFormAnswer } from './wordFormScorer';
import { WORD_FORM_QUIZ_QUESTIONS } from '../data/wordFormBank';
import { K1173_QUIZ_QUESTIONS, K1183_EXAM_QUESTIONS, K1883_POOL_QUESTIONS } from '../data/k1173WordFormBank';
import { K1190_WORDFORM_60_BANK } from '../data/k1190Wordform60Bank';
import { UNIT4_COMPREHENSIVE_BANK } from '../data/unit4ComprehensiveBank';

const USED_FINGERPRINTS_KEY = 'em11_used_question_fingerprints';

/**
 * Normalizes question text, answer, and target word into a consistent fingerprint.
 * Shuffling ABCD options does NOT alter this fingerprint.
 */
export function calculateQuestionFingerprint(q: {
  question: string;
  correctAnswer: string;
  targetWord?: string;
}): string {
  const normQ = (q.question || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const normA = (q.correctAnswer || '').toLowerCase().trim();
  const normT = (q.targetWord || '').toLowerCase().trim();
  return `${normQ}:::${normA}:::${normT}`;
}

export function getUsedQuestionFingerprints(): Set<string> {
  try {
    const raw = localStorage.getItem(USED_FINGERPRINTS_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        return new Set(arr);
      }
    }
  } catch (e) {
    console.error('Failed to load used fingerprints', e);
  }
  return new Set();
}

export function markQuestionFingerprintsAsUsed(questions: Question[]): void {
  try {
    const current = getUsedQuestionFingerprints();
    questions.forEach((q) => {
      current.add(calculateQuestionFingerprint(q));
    });
    localStorage.setItem(USED_FINGERPRINTS_KEY, JSON.stringify(Array.from(current)));
  } catch (e) {
    console.error('Failed to save used fingerprints', e);
  }
}

export function clearUsedQuestionFingerprints(): void {
  localStorage.removeItem(USED_FINGERPRINTS_KEY);
}

/**
 * Shuffles options for MCQ questions and re-aligns correctAnswer ('A', 'B', 'C', 'D')
 */
export function shuffleMcqOptions(q: Question): Question {
  // Do not shuffle text-input questions (word_form, pure text entry)
  if (q.questionType === 'word_form') {
    return { ...q };
  }
  if (!q.options || q.options.length < 2) {
    return { ...q };
  }

  const rawCorrect = (q.correctAnswer || '').trim();
  const rawUpper = rawCorrect.toUpperCase();
  const expectedLower = q.expectedTextAnswer?.trim().toLowerCase();

  // Extract raw option text without prefix 'A. ', 'B. '
  const rawOptionsWithTruth = q.options.map((opt, idx) => {
    const letter = String.fromCharCode(65 + idx); // 'A', 'B', 'C', 'D'
    const cleanText = opt.replace(/^[A-D]\.\s*/i, '').trim();
    const cleanTextWithoutTags = cleanText.replace(/<[^>]+>/g, '').toLowerCase();

    const isCorrect =
      rawUpper === letter ||
      cleanTextWithoutTags === rawCorrect.toLowerCase() ||
      (!!expectedLower && cleanTextWithoutTags === expectedLower);

    return { text: cleanText, isCorrect };
  });

  // Fisher-Yates shuffle
  const shuffled = [...rawOptionsWithTruth];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  // Re-assign A, B, C, D
  let newCorrectLetter = 'A';
  let matchedCleanText = '';
  const newOptions = shuffled.map((item, idx) => {
    const letter = String.fromCharCode(65 + idx);
    if (item.isCorrect) {
      newCorrectLetter = letter;
      matchedCleanText = item.text.replace(/<[^>]+>/g, '').trim();
    }
    return `${letter}. ${item.text}`;
  });

  const acceptable = Array.from(
    new Set([
      ...(q.acceptableAnswers || []),
      newCorrectLetter,
      matchedCleanText,
      q.expectedTextAnswer || '',
    ])
  ).filter(Boolean);

  return {
    ...q,
    options: newOptions,
    correctAnswer: newCorrectLetter,
    expectedTextAnswer: q.expectedTextAnswer || matchedCleanText || undefined,
    acceptableAnswers: acceptable,
  };
}

/**
 * Generates a 100% randomized 40-question Midterm Exam adhering strictly to the official ma trận:
 * - 30 MCQ (7,5đ): 4 Phonetics (2 pronunciation + 2 stress), 18 General MCQ, 3 Sentence Ordering, 3 Reading, 2 Consultation
 * - 4 Tense Conjugations (1,0đ)
 * - 4 Word Form Transformations (1,0đ)
 * - 2 Modal Verb Order / Rewrites (0,5đ)
 * All MCQ options are 100% randomized & shuffled on each generation!
 */
export function generateRandomizedMidtermExam(pool: Question[]): GeneratedExamResult {
  const uniquePool = Array.from(new Map(pool.map((q) => [q.id, q])).values());
  const u123 = uniquePool.filter((q) => [1, 2, 3].includes(q.unit));
  const fallback = uniquePool;

  const shuffle = <T>(arr: T[]): T[] => {
    const res = [...arr];
    for (let i = res.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [res[i], res[j]] = [res[j], res[i]];
    }
    return res;
  };

  // 1. Phonetics: 2 pronunciation + 2 stress
  const prPool = u123.filter((q) => q.questionType === 'pronunciation');
  const stPool = u123.filter((q) => q.questionType === 'stress');
  const prChosen = shuffle(prPool.length >= 2 ? prPool : fallback.filter((q) => q.questionType === 'pronunciation')).slice(0, 2);
  const stChosen = shuffle(stPool.length >= 2 ? stPool : fallback.filter((q) => q.questionType === 'stress')).slice(0, 2);

  // 2. Standard MCQ (Grammar, Vocab, Error identification): 18 questions
  const mcPool = u123.filter((q) => ['multiple_choice', 'grammar', 'vocabulary', 'error_identification'].includes(q.questionType));
  const mcChosen = shuffle(mcPool.length >= 18 ? mcPool : fallback.filter((q) => ['multiple_choice', 'grammar', 'vocabulary', 'error_identification'].includes(q.questionType))).slice(0, 18);

  // 3. Sentence ordering (3 questions)
  const ordPool = u123.filter((q) => q.questionType === 'sentence_ordering');
  const ordChosen = shuffle(ordPool.length >= 3 ? ordPool : fallback.filter((q) => q.questionType === 'sentence_ordering')).slice(0, 3);

  // 4. Reading comprehension (3 questions)
  const rdPool = u123.filter((q) => q.questionType === 'reading');
  const rdChosen = shuffle(rdPool.length >= 3 ? rdPool : fallback.filter((q) => q.questionType === 'reading')).slice(0, 3);

  // 5. Consultation / communication exchange (2 questions)
  const csPool = u123.filter((q) => q.questionType === 'consultation');
  const csChosen = shuffle(csPool.length >= 2 ? csPool : fallback.filter((q) => q.questionType === 'consultation')).slice(0, 2);

  // Combined 30 MCQ questions for Part I
  const part1Raw = [...prChosen, ...stChosen, ...mcChosen, ...ordChosen, ...rdChosen, ...csChosen];

  // In case pool has fewer than 30, top up from general MCQ
  while (part1Raw.length < 30) {
    const filler = shuffle(mcPool)[0] || fallback[0];
    part1Raw.push(filler);
  }

  // Shuffle Part 1 questions
  const part1 = shuffle(part1Raw.slice(0, 30));

  // 6. Part II: Tense conjugation (4 questions)
  const tnPool = u123.filter((q) => q.questionType === 'tenses' || q.questionType === 'tense_form');
  const tnChosen = shuffle(tnPool.length >= 4 ? tnPool : fallback.filter((q) => q.questionType === 'tenses' || q.questionType === 'tense_form')).slice(0, 4);

  // 7. Part III: Word Form (4 questions)
  const wfPool = u123.filter((q) => q.questionType === 'word_form');
  const wfChosen = shuffle(wfPool.length >= 4 ? wfPool : fallback.filter((q) => q.questionType === 'word_form')).slice(0, 4);

  // 8. Part IV: Modal Verbs (2 questions)
  const mvPool = u123.filter((q) => q.questionType === 'modal_verb_order' || q.questionType === 'sentence_transformation');
  const mvChosen = shuffle(mvPool.length >= 2 ? mvPool : fallback.filter((q) => q.questionType === 'modal_verb_order' || q.questionType === 'sentence_transformation')).slice(0, 2);

  const rawCombined = [
    ...part1.map((q) => ({ ...q, sectionTitle: 'I. Trắc nghiệm khách quan (30 câu - 7,5 điểm)' })),
    ...tnChosen.map((q) => ({ ...q, sectionTitle: 'II. Chia thì của động từ trong ngoặc (4 câu - 1,0 điểm)' })),
    ...wfChosen.map((q) => ({ ...q, sectionTitle: 'III. Word Form (Biến đổi dạng từ - 4 câu - 1,0 điểm)' })),
    ...mvChosen.map((q) => ({ ...q, sectionTitle: 'IV. Viết lại câu / Sắp xếp Modal Verbs (2 câu - 0,5 điểm)' })),
  ];

  const now = Date.now();
  const randomizedQuestions: Question[] = rawCombined.map((item, idx) => {
    const cloned = {
      ...item,
      id: `${item.id}-rnd-${now}-${idx + 1}`,
      points: 0.25,
    };
    // Shuffle options for MCQ
    return shuffleMcqOptions(cloned);
  });

  const examCode = generateExamCode();
  const title = `Đề thi thử Giữa kì I (Ma trận 40 câu - Ngẫu nhiên 100%) • Mã ${examCode}`;

  return {
    examCode,
    title,
    questions: randomizedQuestions,
    isPoolDepleted: false,
    availableCount: pool.length,
    requestedCount: 40,
  };
}

/**
 * Fisher-Yates shuffle returning a new array
 */
export function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Đảo thứ tự câu hỏi thông minh (giữ nguyên nhóm câu gắn chung 1 đoạn văn đọc điền khuyết đánh số (1)(2)... nếu có,
 * đồng thời xáo trộn toàn bộ câu đơn lẻ và xáo trộn A/B/C/D khi cần).
 */
export function shuffleExamQuestions(
  questions: Question[],
  shuffleOptionsToo = true
): Question[] {
  if (!questions || questions.length <= 1) {
    return shuffleOptionsToo ? questions.map((q) => shuffleMcqOptions({ ...q })) : [...questions];
  }

  // Group cloze/reading questions sharing the exact same non-empty passage together so numbered blanks stay logical
  const groups: Question[][] = [];
  const passageGroupIdx = new Map<string, number>();

  questions.forEach((rawQ) => {
    const q = shuffleOptionsToo ? shuffleMcqOptions({ ...rawQ }) : { ...rawQ };
    const passageKey = (q.passage || '').trim();
    if (passageKey && /\(\d+\)|_{2,}/.test(passageKey)) {
      const existingIdx = passageGroupIdx.get(passageKey);
      if (existingIdx !== undefined) {
        groups[existingIdx].push(q);
      } else {
        passageGroupIdx.set(passageKey, groups.length);
        groups.push([q]);
      }
    } else {
      groups.push([q]);
    }
  });

  const shuffledGroups = shuffleArray(groups);
  return shuffledGroups.flat();
}

export interface GenerateExamOptions {
  mode: ExamCategoryMode;
  questionCount: number;
  grade?: GradeLevel;
  bookSeries?: BookSeries;
  units?: number[];
  difficulty?: 'basic' | 'medium' | 'advanced' | 'mixed';
  deduplicate?: boolean;
  pool: Question[];
}

export interface GeneratedExamResult {
  examCode: string;
  title: string;
  questions: Question[];
  isPoolDepleted: boolean;
  availableCount: number;
  requestedCount: number;
}

/**
 * Creates unique Exam Code: ENG-YYYYMMDD-XXXX
 */
export function generateExamCode(): string {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomHex = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `ENG-${dateStr}-${randomHex}`;
}

/**
 * Core exam generator with strict deduplication and empty-pool alert detection
 */
export function generateExamWithDeduplication(options: GenerateExamOptions): GeneratedExamResult {
  const {
    mode,
    questionCount,
    grade = 11,
    bookSeries = 'Global Success',
    units = [],
    difficulty = 'mixed',
    deduplicate = true,
    pool,
  } = options;

  const usedSet = deduplicate ? getUsedQuestionFingerprints() : new Set<string>();

  // Filter pool by mode & grade
  let filtered = pool.filter((q) => {
    const qGrade = q.grade || 11;
    if (grade !== 11 && qGrade !== grade) {
      return false;
    }

    // Mode filtering
    if (mode === 'word_form') {
      if (q.questionType !== 'word_form') return false;
    } else if (mode === 'tenses') {
      if (q.questionType !== 'tenses' && q.questionType !== 'tense_form') return false;
    } else if (mode === 'multiple_choice') {
      const isMc = ['multiple_choice', 'pronunciation', 'stress', 'grammar', 'vocabulary', 'reading', 'cloze'].includes(q.questionType);
      if (!isMc) return false;
    }

    // Units filter (if provided)
    if (units.length > 0 && !units.includes(q.unit)) {
      return false;
    }

    // Difficulty filter
    if (difficulty !== 'mixed' && q.difficulty !== difficulty) {
      return false;
    }

    return true;
  });

  // Fallback if grade-specific filtered list is empty
  if (filtered.length === 0) {
    filtered = pool.filter((q) => {
      if (mode === 'word_form') return q.questionType === 'word_form';
      if (mode === 'tenses') return q.questionType === 'tenses' || q.questionType === 'tense_form';
      if (mode === 'multiple_choice') return q.options && q.options.length >= 2;
      return true;
    });
  }

  // Deduplication check
  const unusedList = filtered.filter((q) => !usedSet.has(calculateQuestionFingerprint(q)));
  const isPoolDepleted = unusedList.length < questionCount;

  // Selection list: use unused first, fallback to recycling if needed
  let candidates: Question[] = [...unusedList];
  if (candidates.length < questionCount) {
    // Include some recycled ones to fulfill requested count
    const alreadyUsed = filtered.filter((q) => usedSet.has(calculateQuestionFingerprint(q)));
    candidates = [...candidates, ...alreadyUsed];
  }

  // If still not enough, duplicate with unique IDs so the requested question count is met
  const shuffledCandidates = [...candidates].sort(() => 0.5 - Math.random());
  const selectedQuestions: Question[] = [];

  for (let i = 0; i < questionCount; i++) {
    const item = shuffledCandidates[i % shuffledCandidates.length];
    if (item) {
      const cloned = {
        ...item,
        id: `${item.id}-run-${Date.now()}-${i + 1}`,
      };
      // Randomize MCQ options order
      const finalized = shuffleMcqOptions(cloned);
      selectedQuestions.push(finalized);
    }
  }

  // Inject ~5% Modal Verb / rewrite questions matching the active grade for general & combined modes
  if ((mode === 'multiple_choice' || mode === 'combined') && selectedQuestions.length >= 10) {
    const modalTargetCount = Math.max(1, Math.round(questionCount * 0.05)); // 5% rate
    const modalPool = pool.filter(
      (q) =>
        (q.grade || 11) === grade &&
        (q.questionType === 'modal_verb_order' ||
          q.questionType === 'sentence_transformation' ||
          q.topic?.toLowerCase().includes('modal'))
    );

    if (modalPool.length > 0) {
      const shuffledModal = [...modalPool].sort(() => 0.5 - Math.random());
      for (let m = 0; m < modalTargetCount && m < selectedQuestions.length; m++) {
        const modalItem = shuffledModal[m % shuffledModal.length];
        const replaceIdx = selectedQuestions.length - 1 - m;
        selectedQuestions[replaceIdx] = shuffleMcqOptions({
          ...modalItem,
          id: `${modalItem.id}-mv5p-${Date.now()}-${m + 1}`,
        });
      }
    }
  }

  const examCode = generateExamCode();
  let titleModeVi = 'Đề thi trắc nghiệm ABCD';
  if (mode === 'word_form') titleModeVi = 'Bài tập Word Form (Biến đổi từ loại)';
  else if (mode === 'tenses') titleModeVi = 'Bài tập Chia thì Tiếng Anh';
  else if (mode === 'combined') titleModeVi = 'Đề thi tổng hợp các dạng bài';

  const title = `${titleModeVi} • ${questionCount} câu • Mã ${examCode}`;

  return {
    examCode,
    title,
    questions: selectedQuestions,
    isPoolDepleted,
    availableCount: unusedList.length,
    requestedCount: questionCount,
  };
}

/**
 * Generates an exam testing the 8 board words with user-selected question counts: 5, 7, 10, or 12 questions.
 */
export function generateBoard8WordFormExam(count: number = 8): GeneratedExamResult {
  const safeCount = Math.max(5, count);
  const shuffled = [...WORD_FORM_QUIZ_QUESTIONS].sort(() => 0.5 - Math.random());
  const selected: Question[] = [];

  const pointsPerQuestion = parseFloat((10 / safeCount).toFixed(3));
  const now = Date.now();

  for (let i = 0; i < safeCount; i++) {
    const item = shuffled[i % shuffled.length];
    selected.push({
      ...item,
      id: `${item.id}-b8-${now}-${i + 1}`,
      points: pointsPerQuestion,
      sectionTitle: `Word Form Giữa Kì I — 8 Từ (${safeCount} câu - Thang điểm 10)`,
    });
  }

  const examCode = generateExamCode();
  const title = `Word Form Giữa Kì I (8 Từ Trọng Tâm • ${safeCount} câu) • Mã ${examCode}`;

  return {
    examCode,
    title,
    questions: selected,
    isPoolDepleted: false,
    availableCount: WORD_FORM_QUIZ_QUESTIONS.length,
    requestedCount: safeCount,
  };
}

/**
 * Generates an authentic multiple-choice Vocabulary Exam for Units 1, 2, 3 with user-selected question counts: 15, 20, 25, 30, or 40 questions.
 */
export function generateUnit123VocabularyExam(count: number = 20, pool: Question[]): GeneratedExamResult {
  const safeCount = [15, 20, 25, 30, 40].includes(count) ? count : 20;

  // Filter pool for Unit 1, 2, 3 vocabulary & multiple choice questions
  const u123Vocab = pool.filter(
    (q) =>
      [1, 2, 3].includes(q.unit) &&
      ['vocabulary', 'multiple_choice', 'grammar', 'reading', 'cloze'].includes(q.questionType) &&
      q.options &&
      q.options.length >= 2
  );

  const fallback = pool.filter((q) => q.options && q.options.length >= 2);
  const candidatePool = u123Vocab.length >= safeCount ? u123Vocab : fallback;

  const shuffled = [...candidatePool].sort(() => 0.5 - Math.random());
  const selected: Question[] = [];
  const pointsPerQuestion = parseFloat((10 / safeCount).toFixed(3));
  const now = Date.now();

  for (let i = 0; i < safeCount; i++) {
    const item = shuffled[i % shuffled.length];
    const cloned = {
      ...item,
      id: `${item.id}-u123v-${now}-${i + 1}`,
      points: pointsPerQuestion,
      sectionTitle: `Trắc nghiệm Từ vựng Unit 1, 2, 3 (${safeCount} câu - Thang điểm 10)`,
    };
    selected.push(shuffleMcqOptions(cloned));
  }

  const examCode = generateExamCode();
  const title = `Chuyên Đề Trắc Nghiệm Từ Vựng Unit 1, 2, 3 (${safeCount} câu) • Mã ${examCode}`;

  return {
    examCode,
    title,
    questions: selected,
    isPoolDepleted: false,
    availableCount: u123Vocab.length,
    requestedCount: safeCount,
  };
}

/**
 * Generates K1173 Word Form practice exam (Unit 4)
 */
export function generateK1173WordFormExam(): GeneratedExamResult {
  const now = Date.now();
  const shuffledBase = shuffleArray(K1173_QUIZ_QUESTIONS);
  const selected = shuffledBase.map((item, idx) => ({
    ...item,
    id: `${item.id}-k1173-${now}-${idx + 1}`,
    sectionTitle: 'Word Form K1173 — Unit 4 Từ Mới Trên Vở (7 câu)',
  }));

  return {
    examCode: 'K1173',
    title: 'Word Form K1173 — Bộ 7 Nhóm Từ Mới Unit 4',
    questions: selected,
    isPoolDepleted: false,
    availableCount: K1173_QUIZ_QUESTIONS.length,
    requestedCount: selected.length,
  };
}

const LAST_K1183_IDS_KEY = 'em11_last_k1183_base_ids_v2';
const K1183_VARIANT_COUNTER_KEY = 'em11_k1183_variant_counter';

function getLastK1183BaseIds(): Set<string> {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const raw = window.sessionStorage.getItem(LAST_K1183_IDS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return new Set(parsed);
      }
    }
  } catch {
    // ignore storage errors
  }
  return new Set();
}

function saveLastK1183BaseIds(ids: string[]): void {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem(LAST_K1183_IDS_KEY, JSON.stringify(ids));
    }
  } catch {
    // ignore storage errors
  }
}

function nextK1183VariantNumber(): number {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const prev = parseInt(window.sessionStorage.getItem(K1183_VARIANT_COUNTER_KEY) || '0', 10) || 0;
      const next = prev + 1;
      window.sessionStorage.setItem(K1183_VARIANT_COUNTER_KEY, String(next));
      return next;
    }
  } catch {
    // ignore
  }
  return Math.floor(Math.random() * 90) + 10;
}

/**
 * Generates Kiểm Tra K1183 — Unit 4 ASEAN (Đổi đề & đổi câu ngẫu nhiên cân đối • Không cộng/trừ ELO • 20 câu = 0.5đ/câu)
 * - Phần I (Câu 1–5): 5 câu Word Form thuộc 5 TỪ GỐC KHÁC NHAU (ghi từ, không hiện thông báo tên từ gốc)
 * - Phần II (Câu 6–10): 5 câu Chia thì Unit 4 Nhóm 1 (KHÔNG HTHTTD / QKHTTD)
 * - Phần III (Câu 11–15): 5 câu Modal Verb Unit 4 phủ đủ 5 nhóm cấu trúc (16..20)
 * - Phần IV (Câu 16–20): 5 câu Chia thì Unit 4 Nhóm 2 (HOÀN TOÀN KHÔNG TRÙNG Phần II, KHÔNG HTHTTD / QKHTTD)
 */
export function generateK1183Unit4Exam(): GeneratedExamResult {
  const shuffle = <T>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const lastIds = getLastK1183BaseIds();
  const variantNumber = nextK1183VariantNumber();

  // Helper: pick 1 item from candidates preferring items NOT in lastIds
  const pickRotatingOne = (candidates: Question[], excludeIds?: Set<string>): Question | undefined => {
    if (candidates.length === 0) return undefined;
    const eligible = excludeIds ? candidates.filter((q) => !excludeIds.has(q.id)) : candidates;
    const basePool = eligible.length > 0 ? eligible : candidates;
    const unseen = basePool.filter((q) => !lastIds.has(q.id));
    const pool = unseen.length > 0 ? unseen : basePool;
    return shuffle(pool)[0];
  };

  // Helper: extract trailing slot index (e.g. 'k1183-modal-16' -> 16)
  const getSlotNumber = (id: string): number => {
    const m = id.match(/-(\d+)$/);
    return m ? parseInt(m[1], 10) : 0;
  };

  // Helper: extract WF root word e.g. '(APPLY)' -> 'APPLY'
  const getWfRoot = (q: Question): string => {
    if (q.targetWord) return q.targetWord.toUpperCase();
    const m = q.question.match(/\(([A-Za-z]+)\)\s*$/);
    return m ? m[1].toUpperCase() : q.id;
  };

  // 1. PHẦN I (Câu 1–5): 5 Word Form từ 5 từ gốc KHÁC NHAU
  const allWf = K1883_POOL_QUESTIONS.filter((q) => q.id.includes('-wf-'));
  const wfByRoot = new Map<string, Question[]>();
  allWf.forEach((q) => {
    const root = getWfRoot(q);
    if (!wfByRoot.has(root)) wfByRoot.set(root, []);
    wfByRoot.get(root)!.push(q);
  });
  const rootGroups = shuffle(Array.from(wfByRoot.entries()));
  rootGroups.sort(([rootA, listA], [rootB, listB]) => {
    const aHasUnseen = listA.some((q) => !lastIds.has(q.id)) ? 0 : 1;
    const bHasUnseen = listB.some((q) => !lastIds.has(q.id)) ? 0 : 1;
    if (aHasUnseen !== bHasUnseen) return aHasUnseen - bHasUnseen;
    const aIsFeatured = rootA === 'REPRESENT' || rootA === 'ENCOURAGE' ? 0 : 1;
    const bIsFeatured = rootB === 'REPRESENT' || rootB === 'ENCOURAGE' ? 0 : 1;
    return aIsFeatured - bIsFeatured;
  });
  const wfChosen: Question[] = shuffle(
    rootGroups
      .slice(0, 5)
      .map(([, group]) => pickRotatingOne(group))
      .filter((q): q is Question => Boolean(q))
  ).map((q) => ({
    ...q,
    points: 0.5,
    sectionTitle: 'Phần I (Câu 1–5): Word Form K1173 — Unit 4 (5 câu • Ghi từ không gợi ý tên từ)',
  }));

  // 2. PHẦN II & PHẦN IV (5 + 5 = 10 câu Chia thì Unit 4 khác nhau, KHÔNG HTHTTD / QKHTTD)
  const bannedContinuousRegex = /(present perfect continuous|past perfect continuous|hiện tại hoàn thành tiếp diễn|quá khứ hoàn thành tiếp diễn)/i;
  const allTenses = K1883_POOL_QUESTIONS.filter(
    (q) =>
      q.id.includes('-tense-') &&
      !bannedContinuousRegex.test(q.tenseName || '') &&
      !bannedContinuousRegex.test(q.topic || '')
  );
  const unseenTenses = shuffle(allTenses.filter((q) => !lastIds.has(q.id)));
  const seenTenses = shuffle(allTenses.filter((q) => lastIds.has(q.id)));
  const tenDistinctTenses = [...unseenTenses, ...seenTenses].slice(0, 10);

  const tensePart2Chosen: Question[] = shuffle(tenDistinctTenses.slice(0, 5)).map((q) => ({
    ...q,
    points: 0.5,
    sectionTitle: 'Phần II (Câu 6–10): Chia Thì Động Từ — Nhóm 1 (5 câu • Không HTHTTD / QKHTTD)',
  }));

  const tensePart4Chosen: Question[] = shuffle(tenDistinctTenses.slice(5, 10)).map((q) => ({
    ...q,
    points: 0.5,
    sectionTitle: 'Phần IV (Câu 16–20): Chia Thì Động Từ — Nhóm 2 (5 câu • Không HTHTTD / QKHTTD)',
  }));

  // 3. PHẦN III (Câu 11–15): 5 câu Modal Verb (slots 16, 17, 18, 19, 20)
  const allModals = K1883_POOL_QUESTIONS.filter((q) => q.id.includes('-modal-'));
  const modalChosenRaw: Question[] = [];
  for (let slot = 16; slot <= 20; slot++) {
    const slotCandidates = allModals.filter((q) => getSlotNumber(q.id) === slot);
    const picked = pickRotatingOne(slotCandidates);
    if (picked) modalChosenRaw.push(picked);
  }
  if (modalChosenRaw.length < 5) {
    const remainingModals = shuffle(allModals.filter((q) => !modalChosenRaw.some((m) => m.id === q.id)));
    modalChosenRaw.push(...remainingModals.slice(0, 5 - modalChosenRaw.length));
  }
  const modalChosen: Question[] = shuffle(modalChosenRaw).map((q) => ({
    ...q,
    points: 0.5,
    sectionTitle: 'Phần III (Câu 11–15): Viết Câu Modal Verbs — Unit 4 (5 câu)',
  }));

  // Ghép 4 phần chuẩn đã đổi câu và đổi đề: I (1–5 WF) -> II (6–10 Thì) -> III (11–15 Modal) -> IV (16–20 Thì)
  const combined = [...wfChosen, ...tensePart2Chosen, ...modalChosen, ...tensePart4Chosen];
  const fallbackList = combined.length === 20 ? combined : K1183_EXAM_QUESTIONS.slice(0, 20);

  saveLastK1183BaseIds(fallbackList.map((q) => q.id));

  const now = Date.now();
  const selected = fallbackList.map((item, idx) => ({
    ...item,
    points: 0.5,
    topic: (item.topic || '').replace(/K1883/g, 'K1183'),
    id: `${item.id}-k1183-${now}-${idx + 1}`,
  }));

  return {
    examCode: 'K1183',
    title: `Kiểm Tra K1183 • Bộ Đề #${variantNumber} (20 Câu: 5 WF + 5 Chia thì + 5 Modal + 5 Chia thì • Không ELO)`,
    questions: selected,
    isPoolDepleted: false,
    availableCount: K1883_POOL_QUESTIONS.length,
    requestedCount: 20,
  };
}

export const generateK1883Unit4Exam = generateK1183Unit4Exam;

/**
 * Trộn lộn xộn ĐỦ 60 CÂU Wordform K1190 cho 4 từ gốc:
 * commune (15) • culture (15) • ethnicity (15) • population (15)
 */
export function generateK1190WordForm60RandomExam(): GeneratedExamResult {
  const now = Date.now();
  const shuffled60 = shuffleArray(K1190_WORDFORM_60_BANK);
  const pointsPerQuestion = parseFloat((10 / Math.max(1, shuffled60.length)).toFixed(4));

  const questions: Question[] = shuffled60.map((item, idx) => ({
    ...item,
    id: `${item.id}-k1190wf60-${now}-${idx + 1}`,
    points: pointsPerQuestion,
    sectionTitle:
      'K1190: Wordform Ngẫu Nhiên 60 Câu (commune, culture, ethnicity, population — Đã trộn lộn xộn)',
  }));

  return {
    examCode: 'K1190',
    title: `K1190: Wordform Ngẫu Nhiên Đủ 60 Câu (commune, culture, ethnicity, population)`,
    questions,
    isPoolDepleted: false,
    availableCount: K1190_WORDFORM_60_BANK.length,
    requestedCount: 60,
  };
}

/**
 * Tạo Đề Unit 4 Trắc Nghiệm 40 Câu ngẫu nhiên (4 lựa chọn ABCD • 0.25đ/câu = 10 điểm)
 */
export function generateUnit4Mcq40Exam(
  pool: Question[],
  grade: GradeLevel = 11
): GeneratedExamResult {
  const isMcq = (q: Question) =>
    Array.isArray(q.options) &&
    q.options.length >= 2 &&
    q.questionType !== 'word_form' &&
    q.questionType !== 'sentence_transformation';

  const seenFingerprints = new Set<string>();
  const collected: Question[] = [];

  const pushUnique = (candidates: Question[]) => {
    for (const q of candidates) {
      if (collected.length >= 40) break;
      const fp = calculateQuestionFingerprint(q);
      if (seenFingerprints.has(fp)) continue;
      seenFingerprints.add(fp);
      collected.push(q);
    }
  };

  // 1. Ưu tiên câu trắc nghiệm Unit 4 đúng khối lớp đang chọn
  const gradeUnit4Mcqs = shuffleArray(
    pool.filter((q) => q.unit === 4 && (q.grade || 11) === grade && isMcq(q))
  );
  pushUnique(gradeUnit4Mcqs);

  // 2. Bổ sung từ ngân hàng Unit 4 chuyên sâu (140+ câu trắc nghiệm Unit 4 ASEAN chuẩn ma trận)
  if (collected.length < 40 && grade === 11) {
    const u4BankMcqs = shuffleArray(UNIT4_COMPREHENSIVE_BANK.filter(isMcq));
    pushUnique(u4BankMcqs);
  }

  // 3. Nếu ở khối lớp khác (8, 9, 12) chưa đủ 40 câu Unit 4, ưu tiên bổ sung câu trắc nghiệm cùng lớp trước, sau đó đến kho Unit 4
  if (collected.length < 40) {
    const sameGradeMcqs = shuffleArray(
      pool.filter((q) => (q.grade || 11) === grade && isMcq(q))
    );
    pushUnique(sameGradeMcqs);
  }

  if (collected.length < 40) {
    const u4BankMcqs = shuffleArray(UNIT4_COMPREHENSIVE_BANK.filter(isMcq));
    pushUnique(u4BankMcqs);
  }

  const now = Date.now();
  const examCode = `U4-MCQ40-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
  const selectedQuestions: Question[] = shuffleExamQuestions(collected.slice(0, 40), true).map(
    (item, idx) => ({
      ...item,
      id: `${item.id}-u4mcq40-${now}-${idx + 1}`,
      points: 0.25,
      sectionTitle: `Đề Unit 4 Trắc Nghiệm 40 Câu (Lớp ${grade} • 0.25đ/câu • Thang điểm 10)`,
    })
  );

  return {
    examCode,
    title: `Đề Unit 4 Trắc Nghiệm 40 Câu (Lớp ${grade} • Mã ${examCode})`,
    questions: selectedQuestions,
    isPoolDepleted: false,
    availableCount: gradeUnit4Mcqs.length + UNIT4_COMPREHENSIVE_BANK.filter(isMcq).length,
    requestedCount: 40,
  };
}

/**
 * Tạo Đề Unit 4 Tự Luận Ngẫu Nhiên (Word Form, Chia động từ, Viết lại câu, Modal Verbs)
 */
export function generateUnit4WrittenExam(
  pool: Question[],
  grade: GradeLevel = 11,
  requestedCount = 40
): GeneratedExamResult {
  const isWritten = (q: Question) =>
    (!Array.isArray(q.options) || q.options.length === 0) &&
    (q.questionType === 'word_form' ||
      q.questionType === 'tenses' ||
      q.questionType === 'tense_form' ||
      q.questionType === 'modal_verb_order' ||
      q.questionType === 'sentence_transformation');

  const seenFingerprints = new Set<string>();
  const collected: Question[] = [];

  const pushUnique = (candidates: Question[]) => {
    for (const q of candidates) {
      if (collected.length >= requestedCount) break;
      const fp = calculateQuestionFingerprint(q);
      if (seenFingerprints.has(fp)) continue;
      seenFingerprints.add(fp);
      collected.push(q);
    }
  };

  // 1. Câu tự luận Unit 4 từ ngân hàng theo khối lớp
  const gradeUnit4Written = shuffleArray(
    pool.filter((q) => q.unit === 4 && (q.grade || 11) === grade && isWritten(q))
  );
  pushUnique(gradeUnit4Written);

  // 2. Bổ sung kho Tự luận Unit 4 chuyên sâu (Chia thì, Viết câu, Word Form, Modal Verbs K1173 & K1883)
  const unit4WrittenBank = shuffleArray([
    ...UNIT4_COMPREHENSIVE_BANK.filter(isWritten),
    ...K1173_QUIZ_QUESTIONS.filter(isWritten),
    ...K1883_POOL_QUESTIONS.filter(isWritten),
  ]);
  if (collected.length < requestedCount) {
    pushUnique(unit4WrittenBank);
  }

  // 3. Nếu vẫn thiếu, lấy thêm câu tự luận cùng khối lớp
  if (collected.length < requestedCount) {
    const sameGradeWritten = shuffleArray(
      pool.filter((q) => (q.grade || 11) === grade && isWritten(q))
    );
    pushUnique(sameGradeWritten);
  }

  const now = Date.now();
  const safeTotal = Math.max(1, collected.length);
  const pointsPerQ = parseFloat((10 / safeTotal).toFixed(4));
  const examCode = `U4-TL-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

  const selectedQuestions: Question[] = shuffleExamQuestions(collected, false).map((item, idx) => ({
    ...item,
    id: `${item.id}-u4tl-${now}-${idx + 1}`,
    points: pointsPerQ,
    sectionTitle: `Đề Unit 4 Tự Luận Ngẫu Nhiên (${safeTotal} câu • Chia thì, Word Form & Viết lại câu)`,
  }));

  return {
    examCode,
    title: `Đề Unit 4 Tự Luận ${safeTotal} Câu Ngẫu Nhiên (Lớp ${grade} • Mã ${examCode})`,
    questions: selectedQuestions,
    isPoolDepleted: false,
    availableCount: gradeUnit4Written.length + unit4WrittenBank.length,
    requestedCount,
  };
}

/**
 * Tạo Đề Ôn Tập Unit 4 Tổng Hợp Ngẫu Nhiên 40 Câu (24 Trắc nghiệm ABCD + 16 Tự luận)
 */
export function generateUnit4Mixed40Exam(
  pool: Question[],
  grade: GradeLevel = 11
): GeneratedExamResult {
  const mcqPart = generateUnit4Mcq40Exam(pool, grade).questions.slice(0, 24).map((q) => ({
    ...q,
    points: 0.25,
    sectionTitle: 'Phần I: Trắc Nghiệm Unit 4 Ngẫu Nhiên (24 câu • 6,0 điểm)',
  }));

  const writtenPart = generateUnit4WrittenExam(pool, grade, 16).questions.slice(0, 16).map((q) => ({
    ...q,
    points: 0.25,
    sectionTitle: 'Phần II: Tự Luận Unit 4 Ngẫu Nhiên — Word Form, Chia Thì & Viết Câu (16 câu • 4,0 điểm)',
  }));

  const combined = shuffleExamQuestions([...mcqPart, ...writtenPart], true).map((q, idx) => ({
    ...q,
    id: `${q.id}-mix40-${idx + 1}`,
    points: 0.25,
  }));

  const examCode = `U4-MIX40-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

  return {
    examCode,
    title: `Ôn Tập Unit 4 (40 Câu Trắc Nghiệm + Tự Luận Ngẫu Nhiên • Mã ${examCode})`,
    questions: combined,
    isPoolDepleted: false,
    availableCount: 180,
    requestedCount: 40,
  };
}


