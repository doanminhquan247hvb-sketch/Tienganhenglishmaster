import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  Compass,
  GraduationCap,
  Lightbulb,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AppGrade, ExamCategoryMode, Question, UserExamSubmission } from '../types';
import { getStandardAnswerDisplay } from '../utils/answerFormatter';
import { speakVietnameseUnder60s } from '../utils/aiMistakeCoach';
import { useUiLanguage } from '../utils/i18n';

interface PreExamExperienceCourseProps {
  examTitle: string;
  questionCount: number;
  durationMinutes: number | null;
  examCode?: string;
  mode?: ExamCategoryMode;
  activeGrade: AppGrade;
  submissions: UserExamSubmission[];
  siteLabel: string;
  versionTag: string;
  onCompleteCourse: () => void;
  onCancel: () => void;
}

interface ExperienceLessonCard {
  id: string;
  badge: string;
  sourceLabel: string;
  questionText: string;
  userAnswerLabel?: string;
  correctAnswerLabel: string;
  clueSign: string;
  whyWrong: string;
  experienceRule: string;
}

function detectQuestionClue(q: Question): string {
  if (q.signalWords && q.signalWords.trim()) {
    return `Dấu hiệu nhận biết: "${q.signalWords.trim()}"`;
  }
  const prompt = q.question || '';
  const rootMatch = prompt.match(/\(([A-Za-z]+)\)\s*$/);
  if (q.questionType === 'word_form' && (q.targetWord || rootMatch)) {
    return `Từ gốc Word Form: (${(q.targetWord || rootMatch?.[1] || '').toUpperCase()})`;
  }
  const timeMarkers = [
    'since',
    'for ',
    'already',
    'yet',
    'just',
    'so far',
    'yesterday',
    'ago',
    'last ',
    'every ',
    'usually',
    'at the moment',
    'now',
    'while',
    'when ',
    'by the time',
    'tomorrow',
  ];
  const lower = prompt.toLowerCase();
  const foundMarker = timeMarkers.find((m) => lower.includes(m));
  if (foundMarker) {
    return `Từ khóa thời gian trong câu: "${foundMarker.trim()}"`;
  }
  return q.topic || `Kiến thức trọng tâm Unit ${q.unit || 4}`;
}

function deriveLessonTakeaway(q: Question, correctLabel: string): string {
  if (q.questionType === 'word_form') {
    return `Kinh nghiệm trước khi thi: Trước khi điền Word Form hãy xét vị trí đứng trước/sau ô trống (sau mạo từ/tính từ sở hữu -> Danh từ; trước danh từ -> Tính từ; bổ nghĩa động từ -> Trạng từ), tuyệt đối không giữ nguyên từ gốc nếu câu cần biến đổi sang "${correctLabel}".`;
  }
  if (q.questionType === 'tenses' || q.questionType === 'tense_form') {
    return `Kinh nghiệm trước khi thi: Luôn khoanh tròn trạng từ chỉ thời gian trước rồi mới chia động từ (${q.tenseName ? `thì ${q.tenseName}` : `đáp án ${correctLabel}`}), đồng thời kiểm tra chủ ngữ số ít hay số nhiều.`;
  }
  if (q.questionType === 'modal_verb_order' || q.questionType === 'sentence_transformation') {
    return `Kinh nghiệm trước khi thi: Đọc kỹ nghĩa câu gốc (bắt buộc / cấm / không cần / khuyên bảo, hoặc đổi thì quá khứ đơn -> hiện tại hoàn thành) và kiểm tra đủ V-nguyên thể hoặc giới từ đi kèm.`;
  }
  return `Kinh nghiệm trước khi thi: Đọc hết ngữ cảnh cả câu, loại ngay 2 phương án sai ngữ pháp hoặc sai thì trước khi chốt đáp án "${correctLabel}".`;
}

export const PreExamExperienceCourse: React.FC<PreExamExperienceCourseProps> = ({
  examTitle,
  questionCount,
  durationMinutes,
  examCode,
  mode,
  activeGrade,
  submissions,
  siteLabel,
  versionTag,
  onCompleteCourse,
  onCancel,
}) => {
  const { t } = useUiLanguage();

  const lessonCards: ExperienceLessonCard[] = useMemo(() => {
    const collected: ExperienceLessonCard[] = [];
    const seenPrompts = new Set<string>();

    // 1. Gather real mistakes from most recent exam submissions first
    const sortedSubs = [...(submissions || [])].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    for (const sub of sortedSubs) {
      const details = sub.gradingDetails || [];
      for (const d of details) {
        if (d.isCorrect) continue;
        const q = d.question;
        if (!q || !q.question) continue;
        const normKey = q.question.trim().toLowerCase();
        if (seenPrompts.has(normKey)) continue;
        seenPrompts.add(normKey);

        const std = getStandardAnswerDisplay(q);
        const correctLabel = std.fullDisplay || d.correctAnswer || q.correctAnswer;
        const userAns = (d.userAnswer || '').trim() || '(Chưa làm / Bỏ trống)';

        collected.push({
          id: `mistake-${sub.id}-${q.id}`,
          badge: t('Lỗi sai thực tế của bạn', 'Your Past Mistake'),
          sourceLabel: `${sub.examTitle} • Unit ${q.unit || 4}`,
          questionText: q.question,
          userAnswerLabel: userAns,
          correctAnswerLabel: correctLabel,
          clueSign: detectQuestionClue(q),
          whyWrong:
            q.explanationVi ||
            `Bạn từng trả lời "${userAns}", nhưng theo cấu trúc câu này đáp án chuẩn phải là "${correctLabel}".`,
          experienceRule: deriveLessonTakeaway(q, correctLabel),
        });

        if (collected.length >= 3) break;
      }
      if (collected.length >= 3) break;
    }

    // 2. If fewer than 3 real mistakes exist yet, supplement with targeted pre-exam trap lessons
    const fallbackLessons: ExperienceLessonCard[] = [
      {
        id: 'trap-wordform',
        badge: t('Bẫy Word Form hay mất điểm', 'Common Word Form Trap'),
        sourceLabel: t(`Khóa 1 buổi • Lớp ${activeGrade} • Từ loại`, `1-Session Prep • Grade ${activeGrade} • Word Form`),
        questionText: 'The ASEAN summit promotes cultural __________ and mutual understanding among member states. (COOPERATE)',
        userAnswerLabel: 'cooperate / cooperative',
        correctAnswerLabel: 'cooperation',
        clueSign: 'Cụm "cultural __________ and mutual understanding" -> Sau tính từ "cultural" + song song với danh từ "understanding"',
        whyWrong:
          'Rất nhiều bạn thấy (COOPERATE) liền điền "cooperative" (tính từ) hoặc giữ nguyên động từ "cooperate", dẫn tới sai cấu trúc song song với danh từ phía sau "and".',
        experienceRule:
          'Kinh nghiệm rút ra: Khi gặp liên từ "and" nối hai thành phần, hai vế phải cùng từ loại; sau tính từ ("cultural") luôn cần Danh từ -> cooperation.',
      },
      {
        id: 'trap-tense',
        badge: t('Bẫy Chia Thì & Dấu Hiệu', 'Tenses & Signal Words Trap'),
        sourceLabel: t(`Khóa 1 buổi • Lớp ${activeGrade} • Chia thì`, `1-Session Prep • Grade ${activeGrade} • Tenses`),
        questionText: 'Viet Nam __________ an active member of ASEAN since 1995. (BE)',
        userAnswerLabel: 'was / is',
        correctAnswerLabel: 'has been',
        clueSign: 'Dấu hiệu nhận biết: "since 1995" (từ năm 1995 đến hiện tại)',
        whyWrong:
          'Nếu chỉ nhìn năm 1995 mà quên chữ "since", bạn dễ chia nhầm Quá khứ đơn ("was"). Nhưng có "since + mốc quá khứ" nghĩa là hành động kéo dài đến hiện tại.',
        experienceRule:
          'Kinh nghiệm rút ra: Gặp "since / for / so far / already / yet" phải chia Hiện tại hoàn thành (have/has + V3/ed), kiểm tra kỹ chủ ngữ số ít (Viet Nam -> has been).',
      },
      {
        id: 'trap-modal-rewrite',
        badge: t('Bẫy Viết Câu & Modal Verb', 'Sentence Rewrite & Modal Trap'),
        sourceLabel: t(`Khóa 1 buổi • Lớp ${activeGrade} • Viết lại câu`, `1-Session Prep • Grade ${activeGrade} • Rewrite`),
        questionText: 'It is not necessary for students to wear uniforms on Saturday. -> Students __________ wear uniforms on Saturday.',
        userAnswerLabel: "mustn't",
        correctAnswerLabel: "don't have to",
        clueSign: 'Cụm khóa: "not necessary" (không cần thiết) ≠ "prohibited/not allowed" (cấm)',
        whyWrong:
          'Nhầm lẫn kinh điển: dùng "mustn\'t" (cấm tuyệt đối) thay cho "don\'t have to" (không bắt buộc / không cần thiết).',
        experienceRule:
          'Kinh nghiệm rút ra: "not necessary / don\'t need to" -> don\'t/doesn\'t have to + V0; chỉ dùng "mustn\'t" khi đề nói "forbidden / not allowed / prohibited".',
      },
    ];

    for (const fb of fallbackLessons) {
      if (collected.length >= 3) break;
      if (
        (mode === 'word_form' && fb.id !== 'trap-wordform' && collected.length === 0) ||
        (mode === 'tenses' && fb.id !== 'trap-tense' && collected.length === 0)
      ) {
        continue;
      }
      collected.push(fb);
    }
    for (const fb of fallbackLessons) {
      if (collected.length >= 3) break;
      if (!collected.some((c) => c.id === fb.id)) {
        collected.push(fb);
      }
    }

    return collected;
  }, [submissions, mode, activeGrade, t]);

  const [understoodIds, setUnderstoodIds] = useState<string[]>([]);
  const [warmUpChoice, setWarmUpChoice] = useState<string | null>(null);
  const [speakingCardId, setSpeakingCardId] = useState<string | null>(null);
  const stopAudioRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      stopAudioRef.current?.();
    };
  }, []);

  const toggleUnderstandCard = (id: string) => {
    setUnderstoodIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleMarkAllUnderstood = () => {
    setUnderstoodIds(lessonCards.map((c) => c.id));
  };

  const handleToggleSpeak = (card: ExperienceLessonCard) => {
    if (speakingCardId === card.id) {
      stopAudioRef.current?.();
      setSpeakingCardId(null);
      return;
    }
    stopAudioRef.current?.();
    setSpeakingCardId(card.id);
    const script = `Bài học rút kinh nghiệm trước khi thi. ${card.clueSign}. ${card.whyWrong}. ${card.experienceRule}`;
    stopAudioRef.current = speakVietnameseUnder60s(script, () => {
      setSpeakingCardId(null);
    });
  };

  // 1 quick takeaway check question so student proves they read the rule before opening Setup
  const warmUpQuestion = useMemo(() => {
    if (mode === 'word_form') {
      return {
        prompt: t(
          'Kiểm tra nhanh 5 giây: Trước một danh từ hoặc sau động từ "be", ta ưu tiên điền loại từ nào?',
          '5-sec Check: Before a noun or after "be", which word form fits best?'
        ),
        options: [
          { id: 'A', label: 'A. Tính từ (Adjective)', isCorrect: true },
          { id: 'B', label: 'B. Trạng từ đuôi -ly (Adverb)', isCorrect: false },
          { id: 'C', label: 'C. Giữ nguyên từ gốc đề cho', isCorrect: false },
        ],
      };
    }
    if (mode === 'tenses') {
      return {
        prompt: t(
          'Kiểm tra nhanh 5 giây: Thấy dấu hiệu "since + năm quá khứ" (ví dụ since 2020), ta chia thì gì?',
          '5-sec Check: With "since + past year", which tense should you use?'
        ),
        options: [
          { id: 'A', label: 'A. Quá khứ đơn (V2/ed)', isCorrect: false },
          { id: 'B', label: 'B. Hiện tại hoàn thành (have/has + V3/ed)', isCorrect: true },
          { id: 'C', label: 'C. Hiện tại đơn (V/Vs)', isCorrect: false },
        ],
      };
    }
    return {
      prompt: t(
        'Kiểm tra nhanh 5 giây: Để tránh mất điểm oan trong bài thi, bước đầu tiên trước khi chọn/điền đáp án là gì?',
        '5-sec Check: To avoid careless mistakes, what should you spot first?'
      ),
      options: [
        { id: 'A', label: 'A. Chọn đại đáp án quen mắt nhất', isCorrect: false },
        { id: 'B', label: 'B. Khoanh dấu hiệu thời gian & xác định từ loại/cấu trúc câu', isCorrect: true },
        { id: 'C', label: 'C. Bỏ qua ngữ cảnh hai vế câu', isCorrect: false },
      ],
    };
  }, [mode, t]);

  const allCardsUnderstood = lessonCards.every((c) => understoodIds.includes(c.id));
  const isWarmUpPassed =
    warmUpQuestion.options.find((o) => o.id === warmUpChoice)?.isCorrect === true;
  const canProceedToSetup = allCardsUnderstood && isWarmUpPassed;

  const progressPct = Math.round(
    ((understoodIds.length + (isWarmUpPassed ? 1 : 0)) / (lessonCards.length + 1)) * 100
  );

  const hasRealHistoryMistakes = lessonCards.some((c) => c.id.startsWith('mistake-'));

  return (
    <div className="min-h-[calc(100vh-56px)] bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 py-6 px-4 sm:px-6 flex items-center justify-center">
      <div className="max-w-4xl w-full bg-white rounded-3xl shadow-2xl border border-indigo-200 overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-amber-600 via-orange-600 to-rose-600 px-6 py-5 text-white">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 border border-white/30 text-xs font-black">
              <GraduationCap className="w-4 h-4" />
              <span>
                {t(
                  `Khóa 1 Buổi Trước Khi Thi • ${siteLabel} (${versionTag})`,
                  `1-Session Pre-Exam Coaching • ${siteLabel} (${versionTag})`
                )}
              </span>
            </span>
            <div className="flex items-center gap-2 text-xs font-black">
              {examCode && (
                <span className="px-2.5 py-0.5 rounded-full bg-slate-900/60 text-amber-200">
                  {examCode}
                </span>
              )}
              <span className="px-2.5 py-0.5 rounded-full bg-white text-orange-700 tabular-nums">
                {progressPct}% {t('hoàn thành', 'done')}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-xl sm:text-2xl font-black leading-snug">
              {t(
                'Giảng Hiểu Lỗi Sai & Rút Kinh Nghiệm Trước Khi Mở Setup Thi',
                'Understand Past Mistakes & Key Takeaways Before Exam Setup'
              )}
            </h1>
            <button
              type="button"
              onClick={() => {
                stopAudioRef.current?.();
                onCompleteCourse();
              }}
              className="px-4 py-2 rounded-xl bg-white hover:bg-amber-50 text-slate-950 font-black text-xs shadow-md transition-all flex items-center gap-1.5 shrink-0"
            >
              <span>{t('Mở Setup Làm Bài Ngay', 'Open Exam Setup Now')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-xs sm:text-sm text-amber-50 mt-1">
            {t(
              `Sắp vào đề: "${examTitle}" (${questionCount} câu • ${durationMinutes ? `${durationMinutes} phút` : 'Tự do'}). Bạn có thể xem nhanh khóa rút kinh nghiệm bên dưới hoặc bấm "Mở Setup Làm Bài Ngay" để vào thi liền!`,
              `Upcoming exam: "${examTitle}" (${questionCount} Qs). Review this quick breakdown or click "Open Exam Setup Now" to start immediately!`
            )}
          </p>
        </div>

        {/* Progress Bar */}
        <div className="bg-slate-100 h-2.5 w-full">
          <div
            className="h-full bg-gradient-to-r from-amber-500 via-emerald-500 to-indigo-600 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="p-5 sm:p-7 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Intro banner */}
          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                <BookOpenCheck className="w-5 h-5" />
              </div>
              <div className="text-xs text-slate-800 space-y-0.5">
                <div className="font-black text-indigo-950">
                  {hasRealHistoryMistakes
                    ? t(
                        'Phân tích trực tiếp từ những câu bạn đã làm sai ở các bài trước:',
                        'Analyzed directly from your recent exam mistakes:'
                      )
                    : t(
                        '3 lỗi bẫy kinh điển học sinh hay sai nhất cần né trước khi vào phòng thi:',
                        '3 common exam traps to avoid before entering the test:'
                      )}
                </div>
                <p className="text-slate-600">
                  {t(
                    'Đọc từng phần giảng giải -> bấm "Đã hiểu lỗi này" (hoặc nghe giảng bằng giọng nói) và trả lời 1 câu phản xạ bên dưới để mở khóa Setup.',
                    'Review each explanation -> mark "Understood" and pass the 1-question check below to unlock Exam Setup.'
                  )}
                </p>
              </div>
            </div>

            {!allCardsUnderstood && (
              <button
                type="button"
                onClick={handleMarkAllUnderstood}
                className="px-3 py-1.5 rounded-xl bg-white hover:bg-indigo-100 border border-indigo-300 text-indigo-800 text-xs font-black shrink-0"
              >
                {t('Đánh dấu đã hiểu cả 3 mục', 'Mark All Understood')}
              </button>
            )}
          </div>

          {/* Mistake Lesson Cards */}
          <div className="space-y-4">
            {lessonCards.map((card, idx) => {
              const isUnderstood = understoodIds.includes(card.id);
              const isSpeaking = speakingCardId === card.id;

              return (
                <div
                  key={card.id}
                  className={`rounded-2xl border-2 p-4 sm:p-5 transition-all space-y-3 ${
                    isUnderstood
                      ? 'bg-emerald-50/50 border-emerald-300'
                      : 'bg-white border-slate-200 shadow-xs'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-slate-900 text-white text-xs font-black flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-md bg-rose-100 text-rose-800 text-[11px] font-black border border-rose-200">
                        {card.badge}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500">
                        {card.sourceLabel}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleSpeak(card)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border flex items-center gap-1 ${
                          isSpeaking
                            ? 'bg-amber-100 border-amber-400 text-amber-900'
                            : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                        }`}
                      >
                        {isSpeaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                        <span>{isSpeaking ? t('Dừng đọc', 'Stop') : t('Nghe giảng', 'Listen')}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleUnderstandCard(card.id)}
                        className={`px-3 py-1 rounded-lg text-[11px] font-black flex items-center gap-1 transition-all ${
                          isUnderstood
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isUnderstood ? t('Đã hiểu ✓', 'Understood ✓') : t('Đã hiểu lỗi này', 'Mark Understood')}</span>
                      </button>
                    </div>
                  </div>

                  {/* Question Prompt */}
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm font-bold text-slate-900 leading-relaxed">
                    {card.questionText}
                  </div>

                  {/* Wrong vs Right Comparison */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-black text-[11px] uppercase text-rose-700">
                          {t('Chỗ hay sai / đã chọn', 'Common Error')}
                        </div>
                        <div className="font-bold mt-0.5">{card.userAnswerLabel}</div>
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-black text-[11px] uppercase text-emerald-700">
                          {t('Đáp án chuẩn cần sửa', 'Correct Form')}
                        </div>
                        <div className="font-bold mt-0.5">{card.correctAnswerLabel}</div>
                      </div>
                    </div>
                  </div>

                  {/* Clue + Detailed Why + Takeaway */}
                  <div className="space-y-2 text-xs leading-relaxed">
                    <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-950 flex items-start gap-2">
                      <Compass className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                      <span>
                        <strong>{t('Cách nhận diện:', 'Clue:')}</strong> {card.clueSign}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-slate-700">
                      <strong className="text-slate-900">{t('Giảng hiểu lỗi sai:', 'Why & How to Fix:')}</strong>{' '}
                      {card.whyWrong}
                    </div>
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 flex items-start gap-2 font-semibold">
                      <Lightbulb className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>{card.experienceRule}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* 1-Question Quick Takeaway Check */}
          <div className="rounded-2xl border-2 border-indigo-200 bg-indigo-50/60 p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-black text-indigo-900 uppercase tracking-wide">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>{t('Xác nhận rút kinh nghiệm (1 câu ngắn)', 'Quick Takeaway Check (1 Question)')}</span>
            </div>
            <p className="text-sm font-bold text-slate-900">{warmUpQuestion.prompt}</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {warmUpQuestion.options.map((opt) => {
                const isPicked = warmUpChoice === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setWarmUpChoice(opt.id)}
                    className={`p-3 rounded-xl border text-left text-xs font-bold transition-all ${
                      isPicked
                        ? opt.isCorrect
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                          : 'bg-rose-600 text-white border-rose-600'
                        : 'bg-white hover:bg-indigo-50 text-slate-800 border-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            {warmUpChoice && (
              <div
                className={`text-xs font-bold ${
                  isWarmUpPassed ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {isWarmUpPassed
                  ? t(
                      'Chính xác! Bạn đã nắm chắc kinh nghiệm trước khi vào Setup phòng thi.',
                      'Correct! You are ready to launch Exam Setup.'
                    )
                  : t(
                      'Chưa đúng, hãy chọn lại phương án giúp tránh sai sót nhé!',
                      'Not quite — pick the option that prevents careless errors!'
                    )}
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-col-reverse sm:flex-row items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              stopAudioRef.current?.();
              onCancel();
            }}
            className="w-full sm:w-auto px-5 py-3 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t('Quay lại', 'Back')}</span>
          </button>

          <div className="w-full sm:flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <button
              type="button"
              disabled={!canProceedToSetup}
              onClick={() => {
                stopAudioRef.current?.();
                onCompleteCourse();
              }}
              className="flex-1 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 disabled:cursor-not-allowed text-white font-black text-xs shadow-sm flex items-center justify-center gap-1.5 transition-all"
            >
              <span>
                {canProceedToSetup
                  ? t(
                      'Đã hiểu lỗi & Rút kinh nghiệm → Mở Setup',
                      'Understood & Ready → Open Setup'
                    )
                  : t(
                      'Đánh dấu Đã hiểu + 1 câu nhanh để xác nhận',
                      'Mark understood + 1 quick check'
                    )}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                stopAudioRef.current?.();
                onCompleteCourse();
              }}
              className="py-3 px-5 rounded-xl bg-gradient-to-r from-indigo-600 via-blue-600 to-sky-600 hover:from-indigo-700 hover:to-sky-700 text-white font-black text-xs sm:text-sm shadow-lg flex items-center justify-center gap-1.5 transition-all shrink-0"
            >
              <span>{t('Vào Mở Setup Làm Bài Ngay', 'Open Exam Setup Now')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
