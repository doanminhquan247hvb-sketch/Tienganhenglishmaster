import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpenCheck,
  CheckCircle2,
  Coins,
  Compass,
  GraduationCap,
  Headphones,
  Lightbulb,
  PenTool,
  Play,
  RefreshCw,
  RotateCcw,
  Square,
  Timer,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { AppGrade, Question, UserExamSubmission } from '../types';
import { getStandardAnswerDisplay } from '../utils/answerFormatter';
import { speakVietnameseUnder120s } from '../utils/aiMistakeCoach';
import { rewardMistakeCourseGold } from '../services/storage';
import { useUiLanguage } from '../utils/i18n';
import { MistakePenCanvas } from './MistakePenCanvas';

interface EnhancedMistakeRepairCourseProps {
  submissions: UserExamSubmission[];
  activeGrade: AppGrade;
  studentName: string;
  goldCoins: number;
  completedCourseCount?: number;
  onRefreshProfile?: () => void;
}

interface CourseMistakeUnit {
  id: string;
  categoryLabel: string;
  sourceInfo: string;
  wrongPrompt: string;
  wrongAttempt: string;
  correctFix: string;
  signalClue: string;
  repairGuide: string;
  exampleSentenceEn: string;
  exampleSentenceVi: string;
  exampleHighlight: string;
  practiceType: 'choice' | 'input';
  practicePrompt: string;
  practiceOptions?: Array<{ key: string; label: string }>;
  practiceAnswer: string;
  practiceAcceptable?: string[];
  practiceFixHint: string;
}

function normalizeTextInput(val: string): string {
  return (val || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[.!?]+$/g, '');
}

function inferClueForQuestion(q: Question): string {
  if (q.signalWords && q.signalWords.trim()) {
    return `Khoanh tròn dấu hiệu: "${q.signalWords.trim()}"`;
  }
  const prompt = q.question || '';
  const rootMatch = prompt.match(/\(([A-Za-z]+)\)\s*$/);
  if (q.questionType === 'word_form' && (q.targetWord || rootMatch)) {
    return `Từ gốc (${(q.targetWord || rootMatch?.[1] || '').toUpperCase()}) — Xác định vị trí Danh / Động / Tính / Trạng quanh ô trống`;
  }
  const lower = prompt.toLowerCase();
  const timeMarkers = [
    'since',
    'for ',
    'already',
    'yet',
    'just',
    'yesterday',
    'ago',
    'last ',
    'every ',
    'at the moment',
    'while',
    'when ',
    'tomorrow',
  ];
  const found = timeMarkers.find((m) => lower.includes(m));
  if (found) {
    return `Từ khóa thời gian cần khoanh: "${found.trim()}"`;
  }
  return `Trọng tâm Unit ${q.unit || 4} · ${q.topic || 'Ngữ pháp & Từ vựng'}`;
}

function buildExampleForQuestion(
  q: Question,
  correctFix: string
): { en: string; vi: string; highlight: string } {
  if (q.questionType === 'word_form') {
    return {
      en: `Example: Good __________ helps ASEAN youth build lasting friendships. (Note: noun/form pattern -> "${correctFix}")`,
      vi: `Ví dụ minh họa: Hãy nhìn từ đứng ngay trước ô trống (tính từ / mạo từ / động từ) để đổi đúng sang dạng "${correctFix}".`,
      highlight: correctFix,
    };
  }
  if (q.questionType === 'tenses' || q.questionType === 'tense_form') {
    return {
      en: `Example: She ${correctFix} her English project carefully after checking the time marker.`,
      vi: `Ví dụ minh họa: Xác định mốc thời gian trước khi chia động từ thành "${correctFix}".`,
      highlight: correctFix,
    };
  }
  if (q.questionType === 'modal_verb_order' || q.questionType === 'sentence_transformation') {
    return {
      en: `Pattern Example: Keep the exact original meaning and follow the modal/rewrite frame -> "${correctFix}".`,
      vi: `Ví dụ minh họa: Giữ nguyên nghĩa gốc của câu, kiểm tra động từ nguyên thể hoặc giới từ đi kèm để viết thành "${correctFix}".`,
      highlight: correctFix,
    };
  }
  return {
    en: `Example Context: Always eliminate 2 wrong grammar options first before selecting "${correctFix}".`,
    vi: `Ví dụ minh họa: Đối chiếu cấu trúc ngữ pháp và nghĩa cả câu để chốt đáp án "${correctFix}".`,
    highlight: correctFix,
  };
}

const CURATED_FALLBACK_UNITS = (grade: AppGrade): CourseMistakeUnit[] => [
  {
    id: `curated-wf-${grade}`,
    categoryLabel: 'Word Form · Biến đổi từ loại',
    sourceInfo: `Lớp ${grade} · Từ loại hay sai`,
    wrongPrompt:
      'Strong economic __________ brings new opportunities to young people across the region. (COOPERATE)',
    wrongAttempt: 'cooperative / cooperate',
    correctFix: 'cooperation',
    signalClue: 'Đứng ngay sau tính từ "economic" và làm chủ ngữ trước động từ "brings"',
    repairGuide:
      'Bước 1: Thấy tính từ "economic" đứng trước ô trống nên chỗ cần điền bắt buộc là Danh từ (không dùng tính từ "cooperative"). Bước 2: Đổi động từ COOPERATE -> Danh từ cooperation.',
    exampleSentenceEn:
      'Ví dụ mẫu: International cooperation helps countries solve climate challenges together.',
    exampleSentenceVi:
      'Dịch: Sự hợp tác quốc tế giúp các quốc gia cùng nhau giải quyết thách thức khí hậu.',
    exampleHighlight: 'cooperation (Danh từ sau tính từ International)',
    practiceType: 'input',
    practicePrompt:
      'Bạn tự làm luôn: Active __________ among students makes the school festival much more meaningful. (PARTICIPATE)',
    practiceAnswer: 'participation',
    practiceAcceptable: ['participation'],
    practiceFixHint:
      'Sau tính từ "Active" và trước động từ "makes" cần một Danh từ từ gốc PARTICIPATE -> participation.',
  },
  {
    id: `curated-tense-${grade}`,
    categoryLabel: 'Chia thì · Dấu hiệu thời gian',
    sourceInfo: `Lớp ${grade} · Thì động từ`,
    wrongPrompt:
      'Our volunteer club __________ more than 200 trees in this park since 2022. (PLANT)',
    wrongAttempt: 'planted',
    correctFix: 'has planted',
    signalClue: 'Có cụm "since 2022" (kéo dài từ quá khứ 2022 tới hiện tại)',
    repairGuide:
      'Bước 1: Khoanh tròn chữ "since 2022" -> Đây là dấu hiệu thì Hiện tại hoàn thành. Bước 2: Chủ ngữ "Our volunteer club" là số ít -> dùng "has" + V3/ed = has planted.',
    exampleSentenceEn:
      'Ví dụ mẫu: Minh has lived in Ho Chi Minh City since he was ten years old.',
    exampleSentenceVi:
      'Dịch: Minh đã sống ở TP.HCM kể từ khi cậu ấy 10 tuổi (vẫn còn sống đến hiện tại).',
    exampleHighlight: 'has lived (since + mốc quá khứ -> have/has + V3/ed)',
    practiceType: 'input',
    practicePrompt:
      'Bạn tự làm luôn: My sister __________ English at this center for three years. (STUDY)',
    practiceAnswer: 'has studied',
    practiceAcceptable: ['has studied'],
    practiceFixHint:
      'Có dấu hiệu "for three years" và chủ ngữ số ít "My sister" -> Hiện tại hoàn thành: has studied.',
  },
  {
    id: `curated-modal-${grade}`,
    categoryLabel: 'Động từ khuyết thiếu · Nghĩa câu',
    sourceInfo: `Lớp ${grade} · Modal Verbs`,
    wrongPrompt:
      'Tomorrow is Sunday, so students __________ get up early to go to school.',
    wrongAttempt: "mustn't (cấm đoán)",
    correctFix: "don't have to",
    signalClue: 'Ngày mai là Chủ Nhật -> Không bắt buộc / không cần thiết phải dậy sớm',
    repairGuide:
      'Bước 1: Phân biệt nghĩa: "mustn\'t" = CẤM tuyệt đối; "don\'t have to" = KHÔNG CẦN THIẾT. Bước 2: Nghỉ Chủ Nhật không ai cấm dậy sớm, chỉ là không bắt buộc -> chọn don\'t have to.',
    exampleSentenceEn:
      'Ví dụ mẫu: You don’t have to bring food because lunch is already provided.',
    exampleSentenceVi:
      'Dịch: Bạn không cần phải mang đồ ăn vì bữa trưa đã được chuẩn bị sẵn rồi.',
    exampleHighlight: "don't have to (không cần thiết) ≠ mustn't (cấm)",
    practiceType: 'choice',
    practicePrompt:
      'Bạn tự làm luôn: Entrance to the cultural museum is free today, so visitors __________ buy a ticket.',
    practiceOptions: [
      { key: 'A', label: "A. mustn't" },
      { key: 'B', label: "B. don't have to" },
      { key: 'C', label: 'C. must' },
      { key: 'D', label: 'D. had to' },
    ],
    practiceAnswer: 'B',
    practiceFixHint:
      'Vào cửa miễn phí nghĩa là "không cần thiết" mua vé -> B. don\'t have to (không dùng mustn\'t).',
  },
  {
    id: `curated-grammar-${grade}`,
    categoryLabel: 'Cấu trúc câu · Gerund / Giới từ',
    sourceInfo: `Lớp ${grade} · Ngữ pháp trọng tâm`,
    wrongPrompt:
      'Mai is looking forward to __________ the ASEAN Youth Exchange Programme next month.',
    wrongAttempt: 'join (V nguyên mẫu)',
    correctFix: 'joining',
    signalClue: 'Cụm cố định: "look forward to + V-ing" (mong đợi điều gì)',
    repairGuide:
      'Bước 1: Đừng thấy chữ "to" mà chia V-nguyên thể! Trong cụm "look forward to", chữ "to" là GIỚI TỪ. Bước 2: Sau giới từ luôn dùng Danh động từ V-ing -> joining.',
    exampleSentenceEn:
      'Ví dụ mẫu: We are looking forward to meeting our new classmates next Monday.',
    exampleSentenceVi:
      'Dịch: Chúng mình rất mong đợi được gặp các bạn học mới vào thứ Hai tới.',
    exampleHighlight: 'looking forward to + V-ing (meeting)',
    practiceType: 'choice',
    practicePrompt:
      'Bạn tự làm luôn: Thanks for __________ us organize the English speaking club cleanly.',
    practiceOptions: [
      { key: 'A', label: 'A. help' },
      { key: 'B', label: 'B. to help' },
      { key: 'C', label: 'C. helping' },
      { key: 'D', label: 'D. helped' },
    ],
    practiceAnswer: 'C',
    practiceFixHint:
      'Sau giới từ "for" (Thanks for...) động từ bắt buộc chia dạng V-ing -> C. helping.',
  },
  {
    id: `curated-prep-${grade}`,
    categoryLabel: 'Giới từ & Mệnh đề · Bẫy quen thuộc',
    sourceInfo: `Lớp ${grade} · Giới từ đi kèm`,
    wrongPrompt:
      'Lan apologized __________ arriving late for the group presentation.',
    wrongAttempt: 'about / with',
    correctFix: 'for',
    signalClue: 'Cấu trúc: "apologize (to somebody) for + V-ing/Noun"',
    repairGuide:
      'Bước 1: Động từ "apologize" (xin lỗi ai về việc gì) đi với giới từ "for" trước hành động/lý do, không dùng "about". Bước 2: Ghép cụm chuẩn: apologized for arriving late.',
    exampleSentenceEn:
      'Ví dụ mẫu: He apologized to the teacher for forgetting his homework.',
    exampleSentenceVi:
      'Dịch: Bạn ấy đã xin lỗi cô giáo vì quên làm bài tập về nhà.',
    exampleHighlight: 'apologize to sb for doing sth',
    practiceType: 'choice',
    practicePrompt:
      'Bạn tự làm luôn: Every member succeeded __________ completing the volunteer project on time.',
    practiceOptions: [
      { key: 'A', label: 'A. in' },
      { key: 'B', label: 'B. on' },
      { key: 'C', label: 'C. at' },
      { key: 'D', label: 'D. with' },
    ],
    practiceAnswer: 'A',
    practiceFixHint:
      'Cấu trúc cố định: "succeed in + V-ing" (thành công trong việc gì) -> A. in.',
  },
];

export const EnhancedMistakeRepairCourse: React.FC<EnhancedMistakeRepairCourseProps> = ({
  submissions,
  activeGrade,
  studentName,
  goldCoins,
  completedCourseCount = 0,
  onRefreshProfile,
}) => {
  const { t } = useUiLanguage();

  const [roundSeed, setRoundSeed] = useState<number>(0);
  const [reviewedIds, setReviewedIds] = useState<string[]>([]);
  const [reteachSecondsLeft, setReteachSecondsLeft] = useState<number>(120);
  const [isReteachSpeaking, setIsReteachSpeaking] = useState<boolean>(false);
  const [reteachCompleted, setReteachCompleted] = useState<boolean>(false);

  const [practiceInputs, setPracticeInputs] = useState<Record<string, string>>({});
  const [practiceStatus, setPracticeStatus] = useState<Record<string, 'correct' | 'wrong'>>({});
  const [speakingUnitId, setSpeakingUnitId] = useState<string | null>(null);
  const [voiceSpeed, setVoiceSpeed] = useState<number>(0.95);
  const [focusAudioPenByUnit, setFocusAudioPenByUnit] = useState<Record<string, boolean>>({});
  const [claimedRoundReward, setClaimedRoundReward] = useState<{
    earned: number;
    newBalance: number;
    roundNumber: number;
  } | null>(null);

  const stopAudioRef = useRef<(() => void) | null>(null);

  // Build 4 rich units combining real past mistakes + concrete examples + practice
  const courseUnits: CourseMistakeUnit[] = useMemo(() => {
    const units: CourseMistakeUnit[] = [];
    const seen = new Set<string>();
    const sortedSubs = [...(submissions || [])].sort(
      (a, b) => (b.timestamp || 0) - (a.timestamp || 0)
    );

    const realWrongPool: Array<{ sub: UserExamSubmission; q: Question; chosen: string }> = [];
    for (const sub of sortedSubs) {
      for (const q of sub.questions || []) {
        const detail = sub.gradingDetails?.find((d) => d.questionId === q.id);
        const rawChosen = (sub.answers?.[q.id] || '').trim();
        const std = getStandardAnswerDisplay(q);
        const isWrong =
          detail !== undefined
            ? !detail.isCorrect
            : !rawChosen ||
              (rawChosen.toLowerCase() !== std.wordOnly.toLowerCase() &&
                rawChosen.toLowerCase() !== (q.correctAnswer || '').trim().toLowerCase());

        if (!isWrong) continue;
        const normKey = (q.question || '').trim().toLowerCase();
        if (!normKey || seen.has(normKey)) continue;
        seen.add(normKey);
        realWrongPool.push({
          sub,
          q,
          chosen: rawChosen || '(Chưa làm / Bỏ trống)',
        });
      }
    }

    const rotatedReal =
      realWrongPool.length > 0
        ? realWrongPool
            .slice((roundSeed * 2) % realWrongPool.length)
            .concat(realWrongPool.slice(0, (roundSeed * 2) % realWrongPool.length))
        : [];

    for (const item of rotatedReal.slice(0, 2)) {
      const { sub, q, chosen } = item;
      const std = getStandardAnswerDisplay(q);
      const correctFix = std.wordOnly || q.correctAnswer;
      const fullCorrect = std.fullDisplay || correctFix;
      const ex = buildExampleForQuestion(q, correctFix);
      const hasOptions = Array.isArray(q.options) && q.options.length >= 2;

      units.push({
        id: `real-${roundSeed}-${q.id}`,
        categoryLabel: `Lỗi sai thực tế của bạn · Unit ${q.unit || 4}`,
        sourceInfo: `${sub.examTitle}`,
        wrongPrompt: q.question,
        wrongAttempt: chosen,
        correctFix: fullCorrect,
        signalClue: inferClueForQuestion(q),
        repairGuide:
          q.explanationVi ||
          `Bạn đã chọn "${chosen}", nhưng theo dấu hiệu ngữ pháp của câu này phải sửa thành "${fullCorrect}".`,
        exampleSentenceEn: ex.en,
        exampleSentenceVi: ex.vi,
        exampleHighlight: ex.highlight,
        practiceType: hasOptions ? 'choice' : 'input',
        practicePrompt: `Bạn tự sửa & làm lại câu này: ${q.question}`,
        practiceOptions: hasOptions
          ? q.options.map((opt, idx) => {
              const key = ['A', 'B', 'C', 'D'][idx] || String(idx + 1);
              return { key, label: opt };
            })
          : undefined,
        practiceAnswer: hasOptions ? (std.letter || q.correctAnswer).trim() : correctFix,
        practiceAcceptable: hasOptions
          ? undefined
          : [correctFix, ...(q.acceptableAnswers || [])],
        practiceFixHint:
          q.explanationVi ||
          `Xem lại dấu hiệu nhận biết: đáp án sửa chuẩn là "${fullCorrect}".`,
      });
    }

    const curated = CURATED_FALLBACK_UNITS(activeGrade);
    const rotatedCurated = curated
      .slice(roundSeed % curated.length)
      .concat(curated.slice(0, roundSeed % curated.length));

    for (const fb of rotatedCurated) {
      if (units.length >= 4) break;
      units.push({
        ...fb,
        id: `${fb.id}-r${roundSeed}`,
      });
    }

    return units;
  }, [submissions, activeGrade, roundSeed]);

  // Strict 120s countdown while re-teaching audio is running
  useEffect(() => {
    if (!isReteachSpeaking) return;
    const timer = window.setInterval(() => {
      setReteachSecondsLeft((prev) => {
        if (prev <= 1) {
          stopAudioRef.current?.();
          setIsReteachSpeaking(false);
          setReteachCompleted(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isReteachSpeaking]);

  useEffect(() => {
    return () => {
      stopAudioRef.current?.();
    };
  }, []);

  const stopSpeech = () => {
    stopAudioRef.current?.();
    stopAudioRef.current = null;
    setIsReteachSpeaking(false);
    setSpeakingUnitId(null);
  };

  const toggleReviewed = (id: string) => {
    setReviewedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleMarkAllReviewed = () => {
    setReviewedIds(courseUnits.map((u) => u.id));
  };

  const handleSpeakSingleGuide = (unit: CourseMistakeUnit) => {
    if (speakingUnitId === unit.id) {
      stopSpeech();
      return;
    }
    stopSpeech();
    setSpeakingUnitId(unit.id);
    const script = `Chào ${studentName}, hãy nghe AI giảng hiểu lỗi ${unit.categoryLabel} nhé. Chỗ cần tránh là ${unit.wrongAttempt}. Dấu hiệu nhận biết nằm ngay trong câu: ${unit.signalClue}. Cách sửa đúng là ${unit.correctFix}. ${unit.repairGuide}. Ví dụ tương tự: ${unit.exampleSentenceVi}. Bây giờ bạn có thể dùng bút khoanh tròn trực tiếp lên từ khóa trong câu rồi làm bài ở dưới nhé!`;
    stopAudioRef.current = speakVietnameseUnder120s(
      script,
      () => {
        setSpeakingUnitId(null);
      },
      voiceSpeed
    );
  };

  const handleToggle120sReteach = () => {
    if (isReteachSpeaking) {
      stopSpeech();
      return;
    }
    stopSpeech();
    setReteachSecondsLeft(120);
    setIsReteachSpeaking(true);
    setReteachCompleted(true);

    const summaryLines = courseUnits
      .map(
        (u, i) =>
          `Lỗi số ${i + 1}: Đừng viết ${u.wrongAttempt}, hãy sửa thành ${u.correctFix}. ${u.signalClue}. ${u.exampleSentenceVi}`
      )
      .join(' ');
    const fullNarration = `Chào ${studentName}, đây là phần nghe AI giảng hiểu tăng cường không vượt quá 120 giây giúp bạn sửa dứt điểm 4 lỗi sai. ${summaryLines} Bây giờ bạn tự làm bài ngay bên dưới để nhận 500 xu nhé!`;

    stopAudioRef.current = speakVietnameseUnder120s(
      fullNarration,
      () => {
        setIsReteachSpeaking(false);
        setReteachCompleted(true);
      },
      voiceSpeed
    );
  };

  const checkPracticeItem = (unit: CourseMistakeUnit, overrideVal?: string) => {
    const rawVal = overrideVal !== undefined ? overrideVal : practiceInputs[unit.id] || '';
    if (!rawVal.trim()) return;

    if (overrideVal !== undefined) {
      setPracticeInputs((prev) => ({ ...prev, [unit.id]: overrideVal }));
    }

    let isRight = false;
    if (unit.practiceType === 'choice') {
      isRight = rawVal.trim().toUpperCase() === unit.practiceAnswer.trim().toUpperCase();
    } else {
      const normalizedUser = normalizeTextInput(rawVal);
      const acceptable = [unit.practiceAnswer, ...(unit.practiceAcceptable || [])].map(
        normalizeTextInput
      );
      isRight = acceptable.includes(normalizedUser);
    }

    setPracticeStatus((prev) => ({
      ...prev,
      [unit.id]: isRight ? 'correct' : 'wrong',
    }));

    // Auto-mark guide reviewed when user actively solves it right
    if (isRight) {
      setReviewedIds((prev) => (prev.includes(unit.id) ? prev : [...prev, unit.id]));
    }
  };

  const resetPracticeItem = (unitId: string) => {
    setPracticeInputs((prev) => ({ ...prev, [unitId]: '' }));
    setPracticeStatus((prev) => {
      const copy = { ...prev };
      delete copy[unitId];
      return copy;
    });
  };

  const reviewedCount = courseUnits.filter((u) => reviewedIds.includes(u.id)).length;
  const solvedCount = courseUnits.filter((u) => practiceStatus[u.id] === 'correct').length;
  const allGuidesReviewed = reviewedCount === courseUnits.length;
  const allPracticeSolved = solvedCount === courseUnits.length;
  const canClaim500Xu =
    allGuidesReviewed && reteachCompleted && allPracticeSolved && !claimedRoundReward;

  const handleClaim500Xu = () => {
    if (!canClaim500Xu) return;
    stopSpeech();
    const res = rewardMistakeCourseGold(
      `K1834-REPAIR-${roundSeed + 1}`,
      `Lớp ${activeGrade} · Sửa ${courseUnits.length} lỗi + Giảng ≤120s + Tự làm bài`,
      500
    );
    setClaimedRoundReward({
      earned: 500,
      newBalance: res.newGold,
      roundNumber: res.completedCount,
    });
    onRefreshProfile?.();
  };

  const handleStartNextRound = () => {
    stopSpeech();
    setRoundSeed((prev) => prev + 1);
    setReviewedIds([]);
    setReteachSecondsLeft(120);
    setReteachCompleted(false);
    setPracticeInputs({});
    setPracticeStatus({});
    setClaimedRoundReward(null);
  };

  return (
    <section
      id="enhanced-mistake-repair-course"
      className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden"
    >
      {/* Course Top Header */}
      <div className="bg-gradient-to-r from-indigo-900 via-blue-900 to-emerald-900 text-white p-6 sm:p-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-200">
            <GraduationCap className="w-4 h-4 text-amber-300" />
            <span>Khóa Sửa Lỗi Sai Tăng Cường</span>
            <span aria-hidden="true">·</span>
            <span>Lớp {activeGrade} Global Success</span>
            <span aria-hidden="true">·</span>
            <span>Giảng lại ≤ 120s</span>
          </div>

          <div className="flex items-center gap-3 text-xs font-bold tabular-nums">
            <span className="text-emerald-200">
              Đã hoàn thành: {completedCourseCount} khóa
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-400 text-amber-950 font-black">
              <Coins className="w-3.5 h-3.5" />
              <span>{goldCoins.toLocaleString('vi-VN')} xu</span>
            </span>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <h2 className="text-xl sm:text-2xl font-black tracking-tight leading-snug">
              Sửa Lỗi Sai Kèm Ví Dụ, Giảng Lại ≤ 120s &amp; Tự Làm Bài Thực Hành
            </h2>
            <p className="text-xs sm:text-sm text-indigo-100 leading-relaxed">
              Xem hướng dẫn sửa từng lỗi kèm câu ví dụ minh họa, nghe giảng lại tóm tắt không vượt quá 120 giây rồi tự tay làm lại 4 câu thực hành ngay bên dưới — hoàn thành nhận ngay <strong className="text-amber-300">+500 xu Tiếng Anh</strong>.
            </p>
          </div>

          <div className="shrink-0 bg-white/10 border border-white/20 rounded-2xl px-4 py-3 text-xs space-y-1 tabular-nums">
            <div className="font-black text-amber-300 flex items-center gap-1.5">
              <Coins className="w-4 h-4" />
              <span>Phần thưởng khóa: +500 xu</span>
            </div>
            <div className="text-indigo-100">
              Hướng dẫn &amp; Ví dụ: {reviewedCount}/{courseUnits.length} · Giảng ≤120s:{' '}
              {reteachCompleted ? 'Xong' : 'Chưa'} · Tự làm đúng: {solvedCount}/{courseUnits.length}
            </div>
          </div>
        </div>
      </div>

      <div className="p-5 sm:p-7 space-y-8">
        {/* Step 1: Listening-First AI Guidance + Real Pen Circling + Concrete Examples */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <Headphones className="w-5 h-5 text-indigo-600" />
                <span>
                  Bước 1. Nghe AI Giảng Hiểu &amp; Dùng Bút Thật Khoanh Tròn ({reviewedCount}/{courseUnits.length})
                </span>
              </h3>
              <p className="text-xs text-slate-500">
                Bấm <strong>Nghe AI giảng hiểu</strong> (không cần căng mắt đọc nhiều chữ) rồi dùng <strong>Bút viết thật khoanh tròn</strong> ngay lên câu trước khi tự làm bài ở Bước 3.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 text-[11px] font-bold">
                <span className="px-2 text-slate-600">Tốc độ AI nói:</span>
                {[
                  { rate: 0.85, label: '0.85x Dễ hiểu' },
                  { rate: 0.95, label: '0.95x Chuẩn' },
                  { rate: 1.1, label: '1.1x Nhanh' },
                ].map((opt) => (
                  <button
                    key={opt.rate}
                    type="button"
                    onClick={() => setVoiceSpeed(opt.rate)}
                    className={`px-2 py-1 rounded-lg transition-colors ${
                      voiceSpeed === opt.rate
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-700 hover:bg-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {!allGuidesReviewed && (
                <button
                  type="button"
                  onClick={handleMarkAllReviewed}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors whitespace-nowrap"
                >
                  Đánh dấu đã hiểu cả {courseUnits.length} lỗi
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {courseUnits.map((unit, idx) => {
              const isReviewed = reviewedIds.includes(unit.id);
              const isSpeaking = speakingUnitId === unit.id;
              const isHideText = focusAudioPenByUnit[unit.id] ?? true;

              return (
                <div
                  key={unit.id}
                  className={`rounded-2xl border p-4 sm:p-5 space-y-3 transition-colors ${
                    isReviewed
                      ? 'bg-emerald-50/40 border-emerald-300'
                      : 'bg-slate-50/50 border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="text-xs font-bold text-indigo-700">
                        0{idx + 1}. {unit.categoryLabel}
                      </div>
                      <div className="text-[11px] text-slate-500">{unit.sourceInfo}</div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleSpeakSingleGuide(unit)}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-black border flex items-center gap-1.5 shadow-2xs ${
                          isSpeaking
                            ? 'bg-rose-600 border-rose-600 text-white animate-pulse'
                            : 'bg-indigo-600 hover:bg-indigo-700 border-indigo-600 text-white'
                        }`}
                      >
                        {isSpeaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                        <span>{isSpeaking ? 'Dừng AI nói' : 'Nghe AI giảng hiểu ♪'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleReviewed(unit.id)}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors ${
                          isReviewed
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isReviewed ? 'Đã hiểu' : 'Đánh dấu hiểu'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Listening Wave Banner */}
                  {isSpeaking && (
                    <div className="px-3 py-2 rounded-xl bg-indigo-950 text-amber-200 text-[11px] font-bold flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <Headphones className="w-4 h-4 text-emerald-400 animate-bounce" />
                        <span>AI đang giảng trực tiếp bằng giọng nói để bạn nghe và hiểu bản chất...</span>
                      </span>
                      <span className="text-emerald-300 font-mono">{voiceSpeed}x</span>
                    </div>
                  )}

                  {/* Interactive Real Pen Circling Canvas directly over the question */}
                  <MistakePenCanvas
                    unitId={unit.id}
                    clueHintText={unit.signalClue}
                    defaultPenActive={true}
                    hideTextMode={isHideText}
                    onToggleHideText={() =>
                      setFocusAudioPenByUnit((prev) => ({
                        ...prev,
                        [unit.id]: !(prev[unit.id] ?? true),
                      }))
                    }
                  >
                    <div className="text-sm font-bold text-slate-900 leading-relaxed">
                      {unit.wrongPrompt}
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                      <span className="px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-rose-800 font-bold line-through">
                        Chỗ sai: {unit.wrongAttempt}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-900 font-black">
                        Sửa đúng: {unit.correctFix}
                      </span>
                    </div>
                  </MistakePenCanvas>

                  {/* Optional written notes (collapsed in audio+pen focus mode until user clicks Hiện gợi ý chữ) */}
                  {!isHideText ? (
                    <div className="space-y-2 text-xs leading-relaxed">
                      <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-950 flex items-start gap-2">
                        <Compass className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                        <span>
                          <strong>Dấu hiệu:</strong> {unit.signalClue}
                        </span>
                      </div>
                      <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-slate-700">
                        <strong className="text-slate-900">Hướng dẫn sửa lỗi sai:</strong> {unit.repairGuide}
                      </div>
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 space-y-1">
                        <div className="font-bold flex items-center gap-1.5 text-amber-800">
                          <Lightbulb className="w-4 h-4 text-amber-600 shrink-0" />
                          <span>Ví dụ minh họa:</span>
                        </div>
                        <div className="font-semibold">{unit.exampleSentenceEn}</div>
                        <div className="text-amber-900">{unit.exampleSentenceVi}</div>
                        <div className="text-[11px] font-bold text-indigo-800">
                          Trọng tâm ví dụ: {unit.exampleHighlight}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="p-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200 text-[11px] text-indigo-900 flex flex-wrap items-center justify-between gap-2">
                      <span>
                        🎧 Chế độ tập trung: Nghe <strong>&ldquo;Nghe AI giảng hiểu ♪&rdquo;</strong> &amp; tự dùng <strong>bút khoanh tròn</strong> từ khóa trên câu!
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setFocusAudioPenByUnit((prev) => ({
                            ...prev,
                            [unit.id]: false,
                          }))
                        }
                        className="font-black text-indigo-700 underline shrink-0"
                      >
                        Mở chữ giải thích
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Step 2: Re-teaching strictly <= 120 seconds */}
        <div className="pt-6 border-t border-slate-200 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <Timer className="w-5 h-5 text-emerald-600" />
                <span>Bước 2. Giảng lại tổng hợp (Không vượt quá 120 giây)</span>
              </h3>
              <p className="text-xs text-slate-500">
                Hệ thống đọc tóm tắt cách sửa toàn bộ {courseUnits.length} lỗi kèm ví dụ với giới hạn tối đa 120s.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 text-xs font-extrabold text-slate-800 tabular-nums">
                {isReteachSpeaking
                  ? `Đang giảng: Còn ${reteachSecondsLeft}s / 120s`
                  : reteachCompleted
                  ? 'Đã hoàn tất giảng lại (≤ 120s)'
                  : 'Giới hạn tối đa: 120s'}
              </span>

              <button
                type="button"
                onClick={handleToggle120sReteach}
                className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  isReteachSpeaking
                    ? 'bg-rose-600 hover:bg-rose-700 text-white'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                }`}
              >
                {isReteachSpeaking ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>
                  {isReteachSpeaking ? 'Dừng giảng' : 'Bắt đầu giảng lại (≤ 120s)'}
                </span>
              </button>

              {!reteachCompleted && (
                <button
                  type="button"
                  onClick={() => setReteachCompleted(true)}
                  className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-bold whitespace-nowrap"
                >
                  Tôi đã đọc xong tóm tắt ≤ 120s
                </button>
              )}
            </div>
          </div>

          <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-600 transition-all duration-500"
              style={{
                width: `${Math.max(0, Math.min(100, (reteachSecondsLeft / 120) * 100))}%`,
              }}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {courseUnits.map((unit, idx) => (
              <div
                key={`sum-${unit.id}`}
                className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1"
              >
                <div className="font-bold text-slate-900">
                  Mục {idx + 1}: Đổi <span className="text-rose-600 line-through">{unit.wrongAttempt}</span> →{' '}
                  <span className="text-emerald-700">{unit.correctFix}</span>
                </div>
                <div className="text-slate-600">{unit.signalClue}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Step 3: Self-Practice ("Bạn tự làm luôn") */}
        <div className="pt-6 border-t border-slate-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <PenTool className="w-5 h-5 text-indigo-600" />
                <span>
                  Bước 3. Bạn tự làm bài sửa lỗi luôn ({solvedCount}/{courseUnits.length} câu đúng)
                </span>
              </h3>
              <p className="text-xs text-slate-500">
                Trực tiếp gõ đáp án hoặc chọn phương án sửa đúng ngay bên dưới. Làm sai có hướng dẫn sửa lại ngay lập tức.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {courseUnits.map((unit, idx) => {
              const status = practiceStatus[unit.id];
              const inputVal = practiceInputs[unit.id] || '';
              const isSolved = status === 'correct';

              return (
                <div
                  key={`prac-${unit.id}`}
                  className={`p-4 sm:p-5 rounded-2xl border space-y-3 transition-colors ${
                    isSolved
                      ? 'bg-emerald-50/50 border-emerald-300'
                      : status === 'wrong'
                      ? 'bg-rose-50/40 border-rose-300'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-indigo-800">
                      Bài tự làm #{idx + 1} · {unit.categoryLabel}
                    </span>
                    {isSolved ? (
                      <span className="font-bold text-emerald-700 flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Đã tự làm đúng!</span>
                      </span>
                    ) : status === 'wrong' ? (
                      <span className="font-bold text-rose-700 flex items-center gap-1">
                        <XCircle className="w-4 h-4" />
                        <span>Chưa chuẩn — xem gợi ý và sửa lại</span>
                      </span>
                    ) : (
                      <span className="text-slate-500">Chưa kiểm tra</span>
                    )}
                  </div>

                  <div className="text-sm font-bold text-slate-900 leading-relaxed">
                    {unit.practicePrompt}
                  </div>

                  {unit.practiceType === 'choice' && unit.practiceOptions ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {unit.practiceOptions.map((opt) => {
                        const selected =
                          inputVal.trim().toUpperCase() === opt.key.trim().toUpperCase();
                        const isRightOpt =
                          opt.key.trim().toUpperCase() === unit.practiceAnswer.trim().toUpperCase();

                        let cls =
                          'bg-slate-50 hover:bg-indigo-50 border-slate-200 text-slate-800';
                        if (selected && status === 'correct' && isRightOpt) {
                          cls = 'bg-emerald-600 border-emerald-600 text-white';
                        } else if (selected && status === 'wrong') {
                          cls = 'bg-rose-600 border-rose-600 text-white';
                        }

                        return (
                          <button
                            key={opt.key}
                            type="button"
                            disabled={isSolved}
                            onClick={() => checkPracticeItem(unit, opt.key)}
                            className={`p-3 rounded-xl border text-left text-xs font-bold transition-colors ${cls}`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <input
                        type="text"
                        value={inputVal}
                        disabled={isSolved}
                        onChange={(e) =>
                          setPracticeInputs((prev) => ({
                            ...prev,
                            [unit.id]: e.target.value,
                          }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            checkPracticeItem(unit);
                          }
                        }}
                        placeholder={t(
                          'Nhập từ hoặc cụm từ bạn tự sửa...',
                          'Type your corrected answer...'
                        )}
                        className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-emerald-50"
                      />
                      <button
                        type="button"
                        disabled={isSolved || !inputVal.trim()}
                        onClick={() => checkPracticeItem(unit)}
                        className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 text-white text-xs font-black whitespace-nowrap transition-colors"
                      >
                        Kiểm tra đáp án
                      </button>
                    </div>
                  )}

                  {status === 'wrong' && (
                    <div className="p-3 rounded-xl bg-white border border-rose-200 text-xs text-slate-800 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <strong className="text-rose-700">Hướng dẫn sửa lại:</strong>{' '}
                        {unit.practiceFixHint}
                      </div>
                      <button
                        type="button"
                        onClick={() => resetPracticeItem(unit.id)}
                        className="px-3 py-1.5 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-900 font-bold text-xs flex items-center gap-1"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Làm lại câu này</span>
                      </button>
                    </div>
                  )}

                  {isSolved && (
                    <div className="p-3 rounded-xl bg-white border border-emerald-200 text-xs text-emerald-950">
                      <strong>Giải thích chuẩn:</strong> {unit.practiceFixHint}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Step 4: Completion & +500 Xu Reward */}
        <div className="pt-6 border-t border-slate-200">
          {claimedRoundReward ? (
            <div className="p-6 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-amber-500 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md">
              <div className="space-y-1">
                <div className="text-xs font-bold text-amber-100">
                  Hoàn thành Khóa Sửa Lỗi Sai #Lượt {claimedRoundReward.roundNumber}
                </div>
                <h4 className="text-lg sm:text-xl font-black">
                  Đã sửa lỗi + Giảng lại ≤ 120s + Tự làm bài xong · Nhận +{claimedRoundReward.earned} xu Tiếng Anh!
                </h4>
                <p className="text-xs text-emerald-50 tabular-nums">
                  Số dư xu vàng hiện tại của bạn: {claimedRoundReward.newBalance.toLocaleString('vi-VN')} xu.
                </p>
              </div>

              <button
                type="button"
                onClick={handleStartNextRound}
                className="px-5 py-3 rounded-xl bg-white hover:bg-amber-50 text-slate-900 font-black text-xs flex items-center gap-2 shrink-0 transition-colors"
              >
                <RefreshCw className="w-4 h-4 text-emerald-700" />
                <span>Học khóa sửa lỗi lượt mới (+500 xu)</span>
              </button>
            </div>
          ) : (
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1 text-xs">
                <div className="font-extrabold text-slate-900 flex items-center gap-1.5 text-sm">
                  <BookOpenCheck className="w-4 h-4 text-indigo-600" />
                  <span>Hoàn tất đủ 3 bước để nhận thưởng +500 xu Tiếng Anh</span>
                </div>
                <div className="text-slate-600 tabular-nums">
                  1. Đọc hướng dẫn &amp; ví dụ ({reviewedCount}/{courseUnits.length}){' '}
                  · 2. Giảng lại ≤ 120s ({reteachCompleted ? 'Đã xong' : 'Chưa xong'}){' '}
                  · 3. Tự làm đúng ({solvedCount}/{courseUnits.length})
                </div>
              </div>

              <button
                type="button"
                disabled={!canClaim500Xu}
                onClick={handleClaim500Xu}
                className="px-6 py-3.5 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-emerald-600 hover:from-amber-600 hover:to-emerald-700 disabled:opacity-45 disabled:cursor-not-allowed text-white font-black text-sm shadow-sm flex items-center justify-center gap-2 shrink-0 transition-all"
              >
                <Coins className="w-4 h-4" />
                <span>
                  {canClaim500Xu
                    ? 'Hoàn Thành Khóa & Nhận +500 Xu Tiếng Anh'
                    : 'Hoàn thành cả 3 bước trên để nhận +500 xu'}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
