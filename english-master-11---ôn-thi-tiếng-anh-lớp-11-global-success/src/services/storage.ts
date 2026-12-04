import { StudentProfile, UserExamSubmission, RemediationPlan, Question } from '../types';
import { INITIAL_QUESTION_BANK } from '../data/curriculum';
import { COMPREHENSIVE_QUESTION_BANK } from '../data/comprehensiveQuestionBank';
import { MIDTERM_STANDARD_40_QUESTIONS } from '../data/midtermExamData';
import { WORD_FORM_QUIZ_QUESTIONS } from '../data/wordFormBank';
import { UNIT_1_2_3_WORKSHEET_QUESTIONS } from '../data/unit123ComprehensiveBank';
import { ADDITIONAL_BATCH_QUESTIONS } from '../data/additionalQuestionsBatch';
import { UNIT4_COMPREHENSIVE_BANK } from '../data/unit4ComprehensiveBank';
import { K1173_QUIZ_QUESTIONS, K1883_POOL_QUESTIONS } from '../data/k1173WordFormBank';
import { GRADE_8_QUESTIONS, GRADE_9_QUESTIONS, GRADE_12_QUESTIONS } from '../data/multiGradeCurriculum';
import { GRADE_8_K1190_50_QUESTIONS } from '../data/grade8K1190PartsOfSpeechBank';
import { GRADE_8_K1190_5877_QUESTIONS } from '../data/grade8K1190UpgradeBank';
import { K1190_5927_UNIT1_TO_12_BANK } from '../data/k11905927Bank';
import { K1190_WORDFORM_60_BANK } from '../data/k1190Wordform60Bank';
import { GRADE_9_12_WORDFORM_QUESTIONS } from '../data/grade9And12WordFormBank';
import { calculateEloChange, getEloTier } from '../utils/elo';

const PROFILE_KEY = 'em11_student_profile';
const SUBMISSIONS_KEY = 'em11_exam_submissions';
const REMEDIATION_KEY = 'em11_remediation_plan';
const STUDY_TIME_KEY = 'em11_study_minutes';
const QUESTION_BANK_KEY = 'em11_stored_question_bank';

export const OWNER_ACCOUNT_EMAIL = 'Doanminhquan247hvb@gmail.com';

export const DEFAULT_STUDENT_PROFILE: StudentProfile = {
  id: 'student-demo-1',
  name: 'ADMIN',
  grade: 'Lớp 11 (THPT)',
  targetScore: 9.0,
  pairingCode: 'EM11-8629',
  createdAt: Date.now() - 14 * 86400000,
  completedTestsCount: 0,
  totalStudyMinutes: 0,
  averageScore: 0,
  weakTopics: ['Thì Quá khứ đơn vs Hiện tại hoàn thành (Unit 1)', 'Word Form: sustain -> sustainable', 'Động từ khuyết thiếu (Unit 2)'],
  strongTopics: ['Phát âm đuôi -ed', 'Danh động từ V-ing (Unit 4)', 'Từ vựng Thành phố tương lai (Unit 3)'],
  elo: 1200,
  goldCoins: 600,
  pythonChallengesCompleted: [],
  goldHistory: [
    {
      timestamp: Date.now() - 1 * 86400000,
      amount: 600,
      reason: 'Thưởng khởi đầu học tập & ôn thi ban đầu',
    },
  ],
  eloHistory: [
    {
      timestamp: Date.now() - 1 * 86400000,
      oldElo: 1200,
      newElo: 1200,
      delta: 0,
      score: 0,
      examTitle: 'Khởi tạo hồ sơ mặc định ADMIN (1200 ELO)',
      tier: 'A2',
    },
  ],
};

export const INITIAL_DEMO_SUBMISSIONS: UserExamSubmission[] = [
  {
    id: 'sub-demo-1',
    examId: 'exam-quick-15',
    examTitle: 'Đề kiểm tra nhanh 15 phút (Đầu tuần)',
    timestamp: Date.now() - 6 * 86400000,
    durationSecondsSpent: 720,
    totalQuestions: 15,
    correctCount: 13,
    scoreOutOf10: 8.7,
    answers: {
      'q-ph-1': 'D',
      'q-st-1': 'C',
      'q-u1-1': 'B',
      'q-u1-2': 'B',
      'q-u1-3': 'B',
      'q-u2-1': 'B',
      'q-u2-2': 'C',
      'q-u3-1': 'A',
      'q-u3-2': 'B',
      'q-u4-1': 'B',
      'q-u5-1': 'B',
      'q-u6-1': 'C',
      'q-u7-1': 'B',
      'q-err-1': 'B', // wrong
      'q-u8-1': 'A', // wrong
    },
    questions: INITIAL_QUESTION_BANK.slice(0, 15),
    categoryBreakdown: {
      pronunciation: { correct: 1, total: 1 },
      stress: { correct: 1, total: 1 },
      grammar: { correct: 8, total: 9 },
      vocabulary: { correct: 2, total: 2 },
      error_identification: { correct: 0, total: 1 },
      sentence_transformation: { correct: 1, total: 2 },
    },
    unitBreakdown: {
      1: { correct: 3, total: 4 },
      2: { correct: 2, total: 2 },
      3: { correct: 3, total: 3 },
      4: { correct: 1, total: 1 },
      5: { correct: 1, total: 1 },
      6: { correct: 1, total: 1 },
      7: { correct: 1, total: 1 },
      8: { correct: 1, total: 2 },
    },
  },
  {
    id: 'sub-demo-2',
    examId: 'exam-midterm-1',
    examTitle: 'Đề thi thử Giữa kì I - Lần 1',
    timestamp: Date.now() - 3 * 86400000,
    durationSecondsSpent: 2100,
    totalQuestions: 20,
    correctCount: 16,
    scoreOutOf10: 8.0,
    answers: {},
    questions: INITIAL_QUESTION_BANK.slice(0, 20),
    categoryBreakdown: {
      grammar: { correct: 10, total: 12 },
      vocabulary: { correct: 3, total: 4 },
      pronunciation: { correct: 2, total: 2 },
      sentence_transformation: { correct: 1, total: 2 },
    },
    unitBreakdown: {
      1: { correct: 4, total: 5 },
      2: { correct: 3, total: 4 },
      3: { correct: 4, total: 5 },
      4: { correct: 2, total: 2 },
      8: { correct: 1, total: 2 },
    },
  },
  {
    id: 'sub-demo-3',
    examId: 'exam-midterm-1',
    examTitle: 'Đề thi thử Giữa kì I - Lần 2',
    timestamp: Date.now() - 1 * 86400000,
    durationSecondsSpent: 2280,
    totalQuestions: 20,
    correctCount: 18,
    scoreOutOf10: 9.0,
    answers: {},
    questions: INITIAL_QUESTION_BANK.slice(0, 20),
    categoryBreakdown: {
      grammar: { correct: 11, total: 12 },
      vocabulary: { correct: 4, total: 4 },
      pronunciation: { correct: 2, total: 2 },
      sentence_transformation: { correct: 1, total: 2 },
    },
    unitBreakdown: {
      1: { correct: 5, total: 5 },
      2: { correct: 4, total: 4 },
      3: { correct: 5, total: 5 },
    },
  },
];

export function getStudentProfile(): StudentProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) {
      const parsed: StudentProfile = JSON.parse(raw);
      let migrated = false;

      if (parsed.name === 'Nguyễn Minh Quân') {
        parsed.name = 'ADMIN';
        if (parsed.email === OWNER_ACCOUNT_EMAIL && parsed.id === 'student-demo-1') {
          delete parsed.email;
        }
        if (parsed.elo === 1365) {
          parsed.elo = 1200;
          parsed.eloHistory = DEFAULT_STUDENT_PROFILE.eloHistory;
        }
        migrated = true;
      }

      if (typeof parsed.elo !== 'number') {
        parsed.elo = 1200;
      }
      if (typeof parsed.goldCoins !== 'number' || Number.isNaN(parsed.goldCoins)) {
        parsed.goldCoins = 600;
      }
      if (!Array.isArray(parsed.goldHistory)) {
        parsed.goldHistory = DEFAULT_STUDENT_PROFILE.goldHistory || [];
      }
      if (!Array.isArray(parsed.eloHistory)) {
        parsed.eloHistory = DEFAULT_STUDENT_PROFILE.eloHistory;
      }
      if (!Array.isArray(parsed.pythonChallengesCompleted)) {
        parsed.pythonChallengesCompleted = [];
      }
      if (typeof parsed.pythonTeachingCount !== 'number') {
        parsed.pythonTeachingCount = parsed.pythonChallengesCompleted.length;
      }
      if (typeof parsed.mistakeCourseCompletedCount !== 'number') {
        parsed.mistakeCourseCompletedCount = 0;
      }
      if (migrated) {
        localStorage.setItem(PROFILE_KEY, JSON.stringify(parsed));
      }
      return parsed;
    }
  } catch (e) {
    console.error('Error loading profile', e);
  }
  // Initialize default
  localStorage.setItem(PROFILE_KEY, JSON.stringify(DEFAULT_STUDENT_PROFILE));
  return DEFAULT_STUDENT_PROFILE;
}

export function saveStudentProfile(profile: StudentProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    window.dispatchEvent(new CustomEvent('em_profile_updated', { detail: profile }));
  } catch (e) {
    console.error('Error saving profile', e);
  }
}

export function calculateGoldRewardFromScore(scoreOutOf10: number): number {
  return Math.max(0, Math.round(scoreOutOf10 * 100));
}

export function rewardPythonTeachingGold(
  lessonId: string,
  lessonTitle: string,
  rewardAmount = 100
): { newGold: number; teachingCount: number } {
  const profile = getStudentProfile();
  const completed = Array.isArray(profile.pythonChallengesCompleted)
    ? profile.pythonChallengesCompleted
    : [];
  const currentGold = Math.max(0, Number(profile.goldCoins ?? 0));
  const newGold = currentGold + rewardAmount;
  const nextCount = (profile.pythonTeachingCount ?? completed.length) + 1;

  if (!completed.includes(lessonId)) {
    profile.pythonChallengesCompleted = [...completed, lessonId];
  } else {
    profile.pythonChallengesCompleted = completed;
  }
  profile.pythonTeachingCount = nextCount;
  profile.goldCoins = newGold;
  profile.goldHistory = [
    {
      timestamp: Date.now(),
      amount: rewardAmount,
      reason: `Tin học Python Kết nối dữ liệu (${lessonTitle}): +${rewardAmount} vàng (Không trắc nghiệm, không ELO)`,
    },
    ...(profile.goldHistory || []),
  ].slice(0, 50);
  saveStudentProfile(profile);
  return { newGold, teachingCount: nextCount };
}

export function rewardPythonChallengeGold(
  challengeId: string,
  challengeTitle: string,
  rewardAmount = 100
): { awarded: boolean; newGold: number } {
  const res = rewardPythonTeachingGold(challengeId, challengeTitle, rewardAmount);
  return { awarded: true, newGold: res.newGold };
}

export function rewardMistakeCourseGold(
  courseId: string,
  courseTitle: string,
  rewardAmount = 500
): { newGold: number; completedCount: number } {
  const profile = getStudentProfile();
  const currentGold = Math.max(0, Number(profile.goldCoins ?? 0));
  const newGold = currentGold + rewardAmount;
  const completedCount = (profile.mistakeCourseCompletedCount ?? 0) + 1;

  profile.goldCoins = newGold;
  profile.mistakeCourseCompletedCount = completedCount;
  profile.goldHistory = [
    {
      timestamp: Date.now(),
      amount: rewardAmount,
      reason: `Khóa sửa lỗi sai Tiếng Anh (${courseTitle} • ${courseId}): Giảng lại ≤120s + Tự làm bài → +${rewardAmount} xu`,
    },
    ...(profile.goldHistory || []),
  ].slice(0, 50);
  saveStudentProfile(profile);
  return { newGold, completedCount };
}

export function spendStudentGold(
  amount: number,
  reason: string
): { success: boolean; remainingGold: number } {
  const profile = getStudentProfile();
  const currentGold = Math.max(0, Number(profile.goldCoins ?? 0));
  if (amount <= 0) {
    return { success: true, remainingGold: currentGold };
  }
  if (currentGold < amount) {
    return { success: false, remainingGold: currentGold };
  }
  const remainingGold = currentGold - amount;
  profile.goldCoins = remainingGold;
  profile.goldHistory = [
    {
      timestamp: Date.now(),
      amount: -amount,
      reason,
    },
    ...(profile.goldHistory || []),
  ].slice(0, 50);
  saveStudentProfile(profile);
  return { success: true, remainingGold };
}

function isSubmissionWithoutElo(sub: Partial<UserExamSubmission>): boolean {
  const code = String(sub.examCode || '').toUpperCase();
  const title = String(sub.examTitle || '').toUpperCase();
  return Boolean(
    sub.skipElo ||
      code === 'K1883' ||
      title.includes('K1883') ||
      code === 'K1183' ||
      title.includes('K1183')
  );
}

export function isSyntheticDemoSubmission(sub: Partial<UserExamSubmission> | null | undefined): boolean {
  if (!sub) return true;
  const id = String(sub.id || '').trim().toLowerCase();
  return id.startsWith('sub-demo-') || id === 'student-demo-1';
}

export function getRealExamSubmissions(filterEmail?: string): UserExamSubmission[] {
  try {
    const raw = localStorage.getItem(SUBMISSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as UserExamSubmission[];
    if (!Array.isArray(parsed)) return [];
    const realOnly = parsed.filter((s) => s && !isSyntheticDemoSubmission(s));
    if (!filterEmail) {
      return realOnly.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    }
    const cleanTarget = filterEmail.trim().toLowerCase();
    return realOnly
      .filter((s) => String(s.studentEmail || '').trim().toLowerCase() === cleanTarget)
      .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  } catch (e) {
    console.error('Error loading real exam submissions', e);
    return [];
  }
}

export function recordScannedSubmissionLocally(submission: UserExamSubmission): void {
  try {
    if (isSyntheticDemoSubmission(submission)) return;
    const raw = localStorage.getItem(SUBMISSIONS_KEY);
    const existing: UserExamSubmission[] = raw ? JSON.parse(raw) : [];
    const cleanList = Array.isArray(existing)
      ? existing.filter((s) => s && s.id !== submission.id && !isSyntheticDemoSubmission(s))
      : [];
    const updated = [{ ...submission, source: submission.source || 'ai_scan' }, ...cleanList];
    localStorage.setItem(SUBMISSIONS_KEY, JSON.stringify(updated));
  } catch (e) {
    console.error('Error recording scanned submission locally', e);
  }
}

export async function syncRealSubmissionToServer(
  submission: UserExamSubmission,
  firebaseIdToken: string | null,
  studentEmail?: string
): Promise<boolean> {
  try {
    if (!firebaseIdToken || isSyntheticDemoSubmission(submission)) return false;
    const resp = await fetch('/api/english-scores', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${firebaseIdToken}`,
      },
      body: JSON.stringify({
        id: submission.id,
        studentEmail: (studentEmail || submission.studentEmail || '').trim().toLowerCase() || undefined,
        examId: submission.examId,
        examCode: submission.examCode,
        examTitle: submission.examTitle,
        grade: submission.grade,
        mode: submission.mode,
        timestamp: submission.timestamp,
        durationSecondsSpent: submission.durationSecondsSpent,
        totalQuestions: submission.totalQuestions,
        correctCount: submission.correctCount,
        scoreOutOf10: submission.scoreOutOf10,
        eloOld: submission.eloChange?.oldElo,
        eloNew: submission.eloChange?.newElo,
        eloDelta: submission.eloChange?.delta,
        source: submission.source || 'exam_runner',
      }),
    });
    return resp.ok;
  } catch {
    return false;
  }
}

export function getExamSubmissions(): UserExamSubmission[] {
  try {
    const raw = localStorage.getItem(SUBMISSIONS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as UserExamSubmission[];
      if (Array.isArray(parsed)) {
        // Chỉ giữ lại các bài thi có tính ELO trong lịch sử thành tích
        return parsed.filter((s) => !isSubmissionWithoutElo(s));
      }
    }
  } catch (e) {
    console.error('Error loading submissions', e);
  }
  localStorage.setItem(SUBMISSIONS_KEY, JSON.stringify(INITIAL_DEMO_SUBMISSIONS));
  return INITIAL_DEMO_SUBMISSIONS;
}

export function saveExamSubmission(submission: UserExamSubmission): void {
  try {
    const profile = getStudentProfile();
    const isNoEloExam = isSubmissionWithoutElo(submission);
    if (!submission.studentEmail && profile.email) {
      submission.studentEmail = profile.email.trim().toLowerCase();
    }
    if (!submission.source) {
      submission.source = 'exam_runner';
    }

    // Không có ELO -> không lưu thành tích điểm, không lưu lịch sử, không cộng điểm/ELO thành tích
    if (isNoEloExam) {
      submission.skipElo = true;
      submission.eloChange = undefined;
      submission.goldEarned = 0;
      return;
    }

    if (!submission.eloChange) {
      const currentElo = profile.elo ?? 1200;
      submission.eloChange = calculateEloChange(currentElo, submission.scoreOutOf10);
    }

    const goldEarned = calculateGoldRewardFromScore(submission.scoreOutOf10);
    submission.goldEarned = goldEarned;

    const current = getExamSubmissions();
    const updated = [submission, ...current];
    localStorage.setItem(SUBMISSIONS_KEY, JSON.stringify(updated));

    // Update profile stats, Gold Coins, and Elo (chỉ bài thi có ELO)
    const totalCount = updated.length;
    const avg = updated.reduce((acc, s) => acc + s.scoreOutOf10, 0) / totalCount;
    profile.completedTestsCount = totalCount;
    profile.averageScore = parseFloat(avg.toFixed(1));
    profile.totalStudyMinutes += Math.round(submission.durationSecondsSpent / 60);

    const prevGold = Math.max(0, Number(profile.goldCoins ?? 0));
    profile.goldCoins = prevGold + goldEarned;
    if (goldEarned > 0) {
      const gradeTag = submission.grade ? `Lớp ${submission.grade} • ` : '';
      profile.goldHistory = [
        {
          timestamp: submission.timestamp,
          amount: goldEarned,
          reason: `Kiểm tra ${gradeTag}${submission.scoreOutOf10}đ = +${goldEarned} xu (${submission.examTitle})`,
        },
        ...(profile.goldHistory || []),
      ].slice(0, 50);
    }

    if (submission.eloChange) {
      profile.elo = submission.eloChange.newElo;
      profile.eloHistory = [
        {
          timestamp: submission.timestamp,
          oldElo: submission.eloChange.oldElo,
          newElo: submission.eloChange.newElo,
          delta: submission.eloChange.delta,
          score: submission.scoreOutOf10,
          examTitle: submission.examTitle,
          tier: submission.eloChange.newTier,
        },
        ...(profile.eloHistory || []),
      ];
    }

    // Analyze mistakes from submission to refresh weak topics
    const wrongAnswers = Object.entries(submission.answers).filter(([qId, ans]) => {
      const detail = submission.gradingDetails?.find((d) => d.questionId === qId);
      if (detail !== undefined) return !detail.isCorrect;
      const q = submission.questions.find((item) => item.id === qId);
      return q && q.correctAnswer !== ans;
    });

    if (wrongAnswers.length > 0) {
      const newWeaks = wrongAnswers
        .map(([qId]) => {
          const q = submission.questions.find((item) => item.id === qId);
          return q ? `${q.topic} (Unit ${q.unit})` : '';
        })
        .filter(Boolean);

      const combined = Array.from(new Set([...newWeaks, ...profile.weakTopics])).slice(0, 5);
      profile.weakTopics = combined;
    }

    saveStudentProfile(profile);
  } catch (e) {
    console.error('Error saving submission', e);
  }
}

export function getRemediationPlan(): RemediationPlan | null {
  try {
    const raw = localStorage.getItem(REMEDIATION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

export function saveRemediationPlan(plan: RemediationPlan): void {
  try {
    localStorage.setItem(REMEDIATION_KEY, JSON.stringify(plan));
  } catch (e) {
    console.error('Error saving remediation plan', e);
  }
}

export function clearAllUserData(): void {
  localStorage.removeItem(PROFILE_KEY);
  localStorage.removeItem(SUBMISSIONS_KEY);
  localStorage.removeItem(REMEDIATION_KEY);
  localStorage.removeItem(STUDY_TIME_KEY);
  localStorage.removeItem('em11_used_question_fingerprints');
}

/**
 * Combines all default questions into a comprehensive seed pool
 */
export function getDefaultQuestionBank(): Question[] {
  const map = new Map<string, Question>();

  [
    ...K1190_WORDFORM_60_BANK,
    ...K1190_5927_UNIT1_TO_12_BANK,
    ...GRADE_8_K1190_5877_QUESTIONS,
    ...GRADE_8_K1190_50_QUESTIONS,
    ...K1173_QUIZ_QUESTIONS,
    ...K1883_POOL_QUESTIONS,
    ...GRADE_9_12_WORDFORM_QUESTIONS,
    ...GRADE_8_QUESTIONS,
    ...GRADE_9_QUESTIONS,
    ...GRADE_12_QUESTIONS,
    ...UNIT4_COMPREHENSIVE_BANK,
    ...ADDITIONAL_BATCH_QUESTIONS,
    ...UNIT_1_2_3_WORKSHEET_QUESTIONS,
    ...COMPREHENSIVE_QUESTION_BANK,
    ...INITIAL_QUESTION_BANK,
    ...MIDTERM_STANDARD_40_QUESTIONS,
    ...WORD_FORM_QUIZ_QUESTIONS,
  ].forEach((q) => {
    if (!map.has(q.id)) {
      map.set(q.id, q);
    }
  });

  return Array.from(map.values());
}

export function getStoredQuestionBank(): Question[] {
  const defaults = getDefaultQuestionBank();
  try {
    const raw = localStorage.getItem(QUESTION_BANK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        // Build map with defaults to guarantee latest prompts, underlines, and added items
        const map = new Map<string, Question>();
        defaults.forEach((q) => map.set(q.id, q));
        // Also preserve user-created custom questions
        parsed.forEach((q: Question) => {
          if (!map.has(q.id)) {
            map.set(q.id, q);
          }
        });
        const merged = Array.from(map.values());
        if (merged.length !== parsed.length) {
          localStorage.setItem(QUESTION_BANK_KEY, JSON.stringify(merged));
        }
        return merged;
      }
    }
  } catch (e) {
    console.error('Failed to parse question bank from localStorage', e);
  }

  localStorage.setItem(QUESTION_BANK_KEY, JSON.stringify(defaults));
  return defaults;
}

export function saveStoredQuestionBank(questions: Question[]): void {
  try {
    localStorage.setItem(QUESTION_BANK_KEY, JSON.stringify(questions));
  } catch (e) {
    console.error('Failed to save question bank to localStorage', e);
  }
}

export function addCustomQuestion(q: Question): void {
  const current = getStoredQuestionBank();
  const updated = [q, ...current.filter((item) => item.id !== q.id)];
  saveStoredQuestionBank(updated);
}

export function updateCustomQuestion(q: Question): void {
  const current = getStoredQuestionBank();
  const updated = current.map((item) => (item.id === q.id ? q : item));
  saveStoredQuestionBank(updated);
}

export function deleteCustomQuestion(id: string): void {
  const current = getStoredQuestionBank();
  const updated = current.filter((item) => item.id !== id);
  saveStoredQuestionBank(updated);
}

export function mergeExtractedQuestionsIntoBank(newQuestions: Question[]): {
  addedCount: number;
  skippedCount: number;
  totalCount: number;
  addedIds: string[];
} {
  const current = getStoredQuestionBank();
  const normalizePrompt = (s: string) =>
    (s || '')
      .toLowerCase()
      .replace(/_{2,}/g, '_')
      .replace(/\s+/g, ' ')
      .trim();

  const existingPrompts = new Set(current.map((q) => normalizePrompt(q.question)));
  const existingIds = new Set(current.map((q) => q.id));

  const added: Question[] = [];
  let skippedCount = 0;

  newQuestions.forEach((rawQ, idx) => {
    const promptText = String(rawQ.question || '').trim();
    if (!promptText || !rawQ.correctAnswer) {
      skippedCount++;
      return;
    }
    const norm = normalizePrompt(promptText);
    if (existingPrompts.has(norm)) {
      skippedCount++;
      return;
    }

    let id = rawQ.id || `chatbot-exam-${Date.now()}-${idx}`;
    while (existingIds.has(id)) {
      id = `${id}-${Math.random().toString(36).slice(2, 6)}`;
    }
    existingIds.add(id);
    existingPrompts.add(norm);

    added.push({
      ...rawQ,
      id,
      grade: rawQ.grade || 11,
      bookSeries: rawQ.bookSeries || 'Global Success',
      unit: Number(rawQ.unit) || 1,
      topic: rawQ.topic || 'Đề thi tiếng Anh tải lên',
      questionType: rawQ.questionType || (Array.isArray(rawQ.options) && rawQ.options.length >= 2 ? 'multiple_choice' : 'grammar'),
      options: Array.isArray(rawQ.options) ? rawQ.options : [],
      correctAnswer: String(rawQ.correctAnswer).trim(),
      difficulty: rawQ.difficulty || 'medium',
      explanationVi: rawQ.explanationVi || 'Câu hỏi được Chatbot trích xuất từ file đề tiếng Anh của bạn.',
      createdAt: rawQ.createdAt || Date.now(),
    });
  });

  const merged = [...added, ...current];
  if (added.length > 0) {
    saveStoredQuestionBank(merged);
    window.dispatchEvent(
      new CustomEvent('em_question_bank_updated', {
        detail: { addedCount: added.length, totalCount: merged.length },
      })
    );
  }

  return {
    addedCount: added.length,
    skippedCount,
    totalCount: merged.length,
    addedIds: added.map((q) => q.id),
  };
}

export function resetQuestionBankToDefault(): Question[] {
  const defaults = getDefaultQuestionBank();
  saveStoredQuestionBank(defaults);
  return defaults;
}

// ==========================================
// EXPORT & IMPORT UTILITIES
// ==========================================

export function exportQuestionsToJSON(questions?: Question[]): string {
  const data = questions || getStoredQuestionBank();
  return JSON.stringify(data, null, 2);
}

export function exportQuestionsToCSV(questions?: Question[]): string {
  const data = questions || getStoredQuestionBank();
  const headers = [
    'id',
    'grade',
    'bookSeries',
    'unit',
    'topic',
    'questionType',
    'difficulty',
    'question',
    'options',
    'correctAnswer',
    'acceptableAnswers',
    'targetWord',
    'tenseName',
    'signalWords',
    'explanationVi',
  ];

  const escapeCSV = (val: any) => {
    if (val === undefined || val === null) return '""';
    const str = Array.isArray(val) ? val.join(' | ') : String(val);
    return `"${str.replace(/"/g, '""').replace(/\n/g, ' ')}"`;
  };

  const rows = data.map((q) => [
    escapeCSV(q.id),
    escapeCSV(q.grade),
    escapeCSV(q.bookSeries),
    escapeCSV(q.unit),
    escapeCSV(q.topic),
    escapeCSV(q.questionType),
    escapeCSV(q.difficulty),
    escapeCSV(q.question),
    escapeCSV(q.options),
    escapeCSV(q.correctAnswer),
    escapeCSV(q.acceptableAnswers),
    escapeCSV(q.targetWord),
    escapeCSV(q.tenseName),
    escapeCSV(q.signalWords),
    escapeCSV(q.explanationVi),
  ]);

  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export function importQuestionsFromJSON(
  jsonText: string
): { success: boolean; count: number; error?: string } {
  try {
    const parsed = JSON.parse(jsonText);
    if (!Array.isArray(parsed)) {
      return { success: false, count: 0, error: 'Dữ liệu JSON phải là một mảng câu hỏi.' };
    }

    const current = getStoredQuestionBank();
    const map = new Map<string, Question>();
    current.forEach((q) => map.set(q.id, q));

    let addedCount = 0;
    parsed.forEach((item: any, idx: number) => {
      if (item && item.question && item.correctAnswer) {
        const id = item.id || `imported-q-${Date.now()}-${idx}`;
        const normalized: Question = {
          id,
          grade: item.grade || 11,
          bookSeries: item.bookSeries || 'Global Success',
          unit: Number(item.unit) || 1,
          topic: item.topic || 'General Topic',
          questionType: item.questionType || 'multiple_choice',
          question: item.question,
          options: Array.isArray(item.options) ? item.options : [],
          correctAnswer: String(item.correctAnswer),
          acceptableAnswers: Array.isArray(item.acceptableAnswers) ? item.acceptableAnswers : undefined,
          targetWord: item.targetWord,
          tenseName: item.tenseName,
          signalWords: item.signalWords,
          difficulty: item.difficulty || 'medium',
          explanationVi: item.explanationVi || 'Lời giải chi tiết',
          explanationEn: item.explanationEn,
        };
        map.set(id, normalized);
        addedCount++;
      }
    });

    const updated = Array.from(map.values());
    saveStoredQuestionBank(updated);
    return { success: true, count: addedCount };
  } catch (err: any) {
    return { success: false, count: 0, error: err.message || 'Lỗi định dạng JSON không hợp lệ' };
  }
}

export function importQuestionsFromCSV(
  csvText: string
): { success: boolean; count: number; error?: string } {
  try {
    const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      return { success: false, count: 0, error: 'File CSV không có dữ liệu hợp lệ' };
    }

    // Simple robust CSV split respecting quotes
    const parseLine = (line: string): string[] => {
      const result: string[] = [];
      let cur = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (c === '"') {
          if (inQuotes && line[i + 1] === '"') {
            cur += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (c === ',' && !inQuotes) {
          result.push(cur.trim());
          cur = '';
        } else {
          cur += c;
        }
      }
      result.push(cur.trim());
      return result;
    };

    const headers = parseLine(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
    const qIdx = headers.indexOf('question');
    const aIdx = headers.indexOf('correctanswer');

    if (qIdx === -1 || aIdx === -1) {
      return { success: false, count: 0, error: 'File CSV thiếu cột "question" hoặc "correctAnswer"' };
    }

    const current = getStoredQuestionBank();
    const map = new Map<string, Question>();
    current.forEach((q) => map.set(q.id, q));

    let importedCount = 0;
    for (let i = 1; i < lines.length; i++) {
      const cols = parseLine(lines[i]);
      if (cols.length <= qIdx || !cols[qIdx]) continue;

      const questionText = cols[qIdx];
      const answer = cols[aIdx] || '';
      const idCol = headers.indexOf('id');
      const id = idCol !== -1 && cols[idCol] ? cols[idCol] : `csv-${Date.now()}-${i}`;

      const gradeCol = headers.indexOf('grade');
      const grade = gradeCol !== -1 && Number(cols[gradeCol]) ? (Number(cols[gradeCol]) as any) : 11;

      const seriesCol = headers.indexOf('bookseries');
      const bookSeries = seriesCol !== -1 && cols[seriesCol] ? (cols[seriesCol] as any) : 'Global Success';

      const unitCol = headers.indexOf('unit');
      const unit = unitCol !== -1 && Number(cols[unitCol]) ? Number(cols[unitCol]) : 1;

      const topicCol = headers.indexOf('topic');
      const topic = topicCol !== -1 && cols[topicCol] ? cols[topicCol] : 'Grammar & Vocabulary';

      const typeCol = headers.indexOf('questiontype');
      const questionType = typeCol !== -1 && cols[typeCol] ? (cols[typeCol] as any) : 'multiple_choice';

      const diffCol = headers.indexOf('difficulty');
      const difficulty = diffCol !== -1 && cols[diffCol] ? (cols[diffCol] as any) : 'medium';

      const optCol = headers.indexOf('options');
      const rawOptions = optCol !== -1 && cols[optCol] ? cols[optCol] : '';
      const options = rawOptions ? rawOptions.split(' | ').map((s) => s.trim()) : [];

      const targetWordCol = headers.indexOf('targetword');
      const targetWord = targetWordCol !== -1 && cols[targetWordCol] ? cols[targetWordCol] : undefined;

      const tenseCol = headers.indexOf('tensename');
      const tenseName = tenseCol !== -1 && cols[tenseCol] ? cols[tenseCol] : undefined;

      const signalCol = headers.indexOf('signalwords');
      const signalWords = signalCol !== -1 && cols[signalCol] ? cols[signalCol] : undefined;

      const expCol = headers.indexOf('explanationvi');
      const explanationVi = expCol !== -1 && cols[expCol] ? cols[expCol] : 'Lời giải chi tiết';

      const newQ: Question = {
        id,
        grade,
        bookSeries,
        unit,
        topic,
        questionType,
        difficulty,
        question: questionText,
        options,
        correctAnswer: answer,
        targetWord,
        tenseName,
        signalWords,
        explanationVi,
      };

      map.set(id, newQ);
      importedCount++;
    }

    const updated = Array.from(map.values());
    saveStoredQuestionBank(updated);
    return { success: true, count: importedCount };
  } catch (err: any) {
    return { success: false, count: 0, error: err.message || 'Lỗi xử lý file CSV' };
  }
}
