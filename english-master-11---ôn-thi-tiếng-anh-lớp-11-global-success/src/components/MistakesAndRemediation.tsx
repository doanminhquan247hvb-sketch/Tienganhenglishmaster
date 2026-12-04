import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Calendar,
  CheckCircle2,
  XCircle,
  Brain,
  RotateCcw,
  Timer,
  Play,
  Square,
  Video,
} from 'lucide-react';
import { AppGrade, UserExamSubmission, Question, RemediationPlan } from '../types';
import { getRemediationPlan, saveRemediationPlan } from '../services/storage';
import { getStandardAnswerDisplay } from '../utils/answerFormatter';
import { EnhancedMistakeRepairCourse } from './EnhancedMistakeRepairCourse';
import { MistakePenCanvas } from './MistakePenCanvas';
import { FormattedText } from './FormattedText';
import {
  buildAllMistakes60sScript,
  generateAi60sQuestionCoach,
  speakVietnameseUnder60s,
  Ai60sLesson,
} from '../utils/aiMistakeCoach';
import { calculateQuestionFingerprint } from '../utils/examEngine';
import { LessonVideoModal } from './LessonVideoModal';
import { VoicePersonaSelector } from './VoicePersonaSelector';
import { prefetchBilingualSegments } from '../utils/voiceManager';
import {
  VideoLessonScript,
  detectVideoModeForQuestion,
  buildLocalWordFormVideoScript,
  buildLocalSentenceRewriteVideoScript,
  enhanceVideoScriptWithAI,
} from '../utils/videoLessonBuilder';

interface MistakesAndRemediationProps {
  submissions: UserExamSubmission[];
  studentName: string;
  activeGrade?: AppGrade;
  goldCoins?: number;
  completedCourseCount?: number;
  onRefreshProfile?: () => void;
  onRemediateMistakes?: (wrongQuestions: Question[]) => void;
}

export const MistakesAndRemediation: React.FC<MistakesAndRemediationProps> = ({
  submissions,
  studentName,
  activeGrade = 11,
  goldCoins = 0,
  completedCourseCount = 0,
  onRefreshProfile,
  onRemediateMistakes,
}) => {
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [remediationPlan, setRemediationPlan] = useState<RemediationPlan | null>(getRemediationPlan());
  const [userAnswers, setUserAnswers] = useState<{ [qId: string]: string }>({});
  const [showAnswerResult, setShowAnswerResult] = useState<{ [qId: string]: boolean }>({});
  const [show60sCoach, setShow60sCoach] = useState<boolean>(false);
  const [coachSecondsLeft, setCoachSecondsLeft] = useState<number>(60);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [aiLessons, setAiLessons] = useState<{ [qId: string]: Ai60sLesson }>({});
  const [loadingAi, setLoadingAi] = useState<{ [qId: string]: boolean }>({});
  const [speakingQuestionId, setSpeakingQuestionId] = useState<string | null>(null);
  const [videoModalOpen, setVideoModalOpen] = useState<boolean>(false);
  const [activeVideoScript, setActiveVideoScript] = useState<VideoLessonScript | null>(null);
  const [isLoadingVideoAi, setIsLoadingVideoAi] = useState<boolean>(false);
  const stopSpeechRef = useRef<(() => void) | null>(null);

  // Gather unique unresolved mistakes using normalized question fingerprint.
  // Because `submissions` is ordered newest-first, the first encounter of a fingerprint
  // reflects the student's LATEST attempt: if they already fixed it, skip it!
  const allMistakes: Array<{ question: Question; chosen: string; submissionTitle: string }> = [];
  const latestOutcomeSeen = new Set<string>();
  const seenQuestionIds = new Set<string>();

  submissions.forEach((sub) => {
    sub.questions.forEach((q) => {
      const fp = calculateQuestionFingerprint(q);
      if (latestOutcomeSeen.has(fp) || seenQuestionIds.has(q.id)) return;
      latestOutcomeSeen.add(fp);
      seenQuestionIds.add(q.id);

      const rawChosen = (sub.answers[q.id] || '').trim();
      const detail = sub.gradingDetails?.find((d) => d.questionId === q.id);
      const stdInfo = getStandardAnswerDisplay(q);
      const isWrong =
        detail !== undefined
          ? !detail.isCorrect
          : !rawChosen ||
            (rawChosen.toLowerCase() !== stdInfo.wordOnly.toLowerCase() &&
              rawChosen.toLowerCase() !== (q.correctAnswer || '').trim().toLowerCase());

      if (isWrong) {
        allMistakes.push({
          question: q,
          chosen: rawChosen || '(Chưa làm)',
          submissionTitle: sub.examTitle,
        });
      }
    });
  });

  const wrongAnswerMap: { [qId: string]: string } = {};
  allMistakes.forEach((m) => {
    wrongAnswerMap[m.question.id] = m.chosen;
  });
  const coach60sData = buildAllMistakes60sScript(
    allMistakes.map((m) => m.question),
    wrongAnswerMap
  );

  // Strict 60s countdown ONLY while audio is playing
  useEffect(() => {
    if (!isSpeaking) return;
    const timer = window.setInterval(() => {
      setCoachSecondsLeft((prev) => {
        if (prev <= 1) {
          stopSpeechRef.current?.();
          setIsSpeaking(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isSpeaking]);

  useEffect(() => {
    if (allMistakes.length > 0 && coach60sData.fullSpokenText) {
      prefetchBilingualSegments([{ viText: coach60sData.fullSpokenText }]);
    }
    return () => {
      stopSpeechRef.current?.();
    };
  }, [allMistakes.length, coach60sData.fullSpokenText]);

  const stopAllSpeech = () => {
    stopSpeechRef.current?.();
    stopSpeechRef.current = null;
    setIsSpeaking(false);
    setSpeakingQuestionId(null);
  };

  const handleToggle60sAudio = () => {
    if (isSpeaking) {
      stopAllSpeech();
      return;
    }
    stopAllSpeech();
    setCoachSecondsLeft(60);
    setIsSpeaking(true);
    stopSpeechRef.current = speakVietnameseUnder60s(coach60sData.fullSpokenText, () => {
      setIsSpeaking(false);
    });
  };

  const handleExplainSingleMistake = async (q: Question, chosen: string, speakImmediately: boolean) => {
    if (loadingAi[q.id]) return;

    const existing = aiLessons[q.id];
    if (existing) {
      if (speakImmediately) {
        if (speakingQuestionId === q.id) {
          stopAllSpeech();
          return;
        }
        stopAllSpeech();
        setSpeakingQuestionId(q.id);
        stopSpeechRef.current = speakVietnameseUnder60s(existing.spokenScript, () => {
          setSpeakingQuestionId(null);
        });
      }
      return;
    }

    setLoadingAi((prev) => ({ ...prev, [q.id]: true }));
    try {
      const lesson = await generateAi60sQuestionCoach(q, chosen, false);
      setAiLessons((prev) => ({ ...prev, [q.id]: lesson }));
      if (speakImmediately) {
        stopAllSpeech();
        setSpeakingQuestionId(q.id);
        stopSpeechRef.current = speakVietnameseUnder60s(lesson.spokenScript, () => {
          setSpeakingQuestionId(null);
        });
      }
    } finally {
      setLoadingAi((prev) => ({ ...prev, [q.id]: false }));
    }
  };

  const handleOpenMistakeVideo = async (q: Question, chosen: string) => {
    stopAllSpeech();
    const mode = detectVideoModeForQuestion(q);
    const localScript =
      mode === 'sentence_rewrite'
        ? buildLocalSentenceRewriteVideoScript(q, chosen)
        : buildLocalWordFormVideoScript(q, chosen);
    setActiveVideoScript(localScript);
    setVideoModalOpen(true);
    setIsLoadingVideoAi(true);
    try {
      const enhanced = await enhanceVideoScriptWithAI(localScript, q);
      setActiveVideoScript(enhanced);
    } finally {
      setIsLoadingVideoAi(false);
    }
  };

  const buildLocalFallbackPlan = (): RemediationPlan => {
    const topicCounts = new Map<string, number>();
    allMistakes.forEach((m) => {
      const label = `${m.question.topic} (Unit ${m.question.unit})`;
      topicCounts.set(label, (topicCounts.get(label) || 0) + 1);
    });
    const sortedTopics = Array.from(topicCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([t, c]) => `${t} (${c} lỗi)`);

    const practiceQuestions: Question[] = allMistakes
      .filter((m) => m.question.options && m.question.options.length >= 2)
      .slice(0, 3)
      .map((m) => ({
        ...m.question,
        id: `local-prac-${m.question.id}`,
      }));

    return {
      summary: `Chào ${studentName}, hệ thống ghi nhận ${allMistakes.length} câu cần khắc phục ngay. Tập trung sửa nhanh theo mẹo ≤ 60 giây dưới đây và bấm "Làm lại chỉ các lỗi sai" để củng cố 100% điểm số.`,
      weakTopics: sortedTopics.length > 0 ? sortedTopics : ['Word Form & Chia thì Unit 4'],
      studyTips: [
        'Khoanh tròn từ khóa dấu hiệu thời gian trước khi chia thì (since, for, yesterday, at the moment).',
        'Với Word Form không gợi ý từ gốc: kiểm tra mạo từ (a/an/the), tính từ sở hữu và động từ liền kề.',
        'Đọc lại bài giảng AI ≤ 60 giây cho từng câu sai rồi làm lại ngay vòng câu sai.',
      ],
      schedule: [
        { day: '10 phút đầu', focus: 'Nghe AI giảng ≤ 60s', action: 'Xem cách sửa đúng cho từng câu làm sai' },
        { day: '15 phút tiếp', focus: 'Làm lại chỉ câu sai', action: 'Bấm nút "Làm lại chỉ các lỗi sai" đạt 100%' },
        { day: 'Tổng hợp', focus: 'Đổi đề K1183 / K1186', action: 'Thi lại đề hoàn chỉnh để kiểm chứng tiến bộ' },
      ],
      practiceQuestions,
    };
  };

  const handleGeneratePlan = async () => {
    if (allMistakes.length === 0) return;
    setIsAnalyzing(true);

    try {
      const response = await fetch('/api/analyze-mistakes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentName,
          mistakes: allMistakes.slice(0, 8).map((m) => ({
            topic: m.question.topic,
            unit: m.question.unit,
            question: m.question.question,
            chosen: m.chosen,
            correctAnswer: getStandardAnswerDisplay(m.question).wordOnly || m.question.correctAnswer,
          })),
        }),
      });

      if (response.ok) {
        const data = await response.json();
        if (data.success && data.data) {
          setRemediationPlan(data.data);
          saveRemediationPlan(data.data);
          return;
        }
      }
      const fallback = buildLocalFallbackPlan();
      setRemediationPlan(fallback);
      saveRemediationPlan(fallback);
    } catch {
      const fallback = buildLocalFallbackPlan();
      setRemediationPlan(fallback);
      saveRemediationPlan(fallback);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleOptionSelect = (qId: string, optKey: string) => {
    setUserAnswers((prev) => ({ ...prev, [qId]: optKey }));
    setShowAnswerResult((prev) => ({ ...prev, [qId]: true }));
  };

  return (
    <div className="max-w-5xl mx-auto py-8 px-4 space-y-8">
      {/* Enhanced Mistake Repair Course (Examples + Guide + <=120s Re-teach + Self Practice -> +500 xu) */}
      <EnhancedMistakeRepairCourse
        submissions={submissions}
        activeGrade={activeGrade}
        studentName={studentName}
        goldCoins={goldCoins}
        completedCourseCount={completedCourseCount}
        onRefreshProfile={onRefreshProfile}
      />

      {/* Header Banner */}
      <div className="bg-gradient-to-br from-amber-500 via-orange-500 to-amber-600 rounded-3xl p-6 sm:p-8 text-white shadow-lg space-y-3">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-white text-xs font-bold">
          <Brain className="w-3.5 h-3.5" />
          Phân tích chuyên sâu &amp; khắc phục lỗ hổng
        </div>
        <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
          Sổ Tay Lỗi Sai &amp; Hướng Dẫn AI Sửa Lỗi (≤ 60s)
        </h1>
        <p className="text-amber-100 text-xs sm:text-sm max-w-2xl leading-relaxed">
          Tập hợp toàn bộ câu hỏi bạn làm sai chưa khắc phục. Chatbot giảng lại cách sửa ngắn gọn không quá 60 giây và cho phép làm lại chỉ các câu sai.
        </p>
      </div>

      {/* AI Analysis Trigger */}
      <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-extrabold text-gray-900">
              Tổng số lỗi sai cần khắc phục: {allMistakes.length} câu
            </h2>
            <p className="text-xs text-gray-500">
              Nghe AI giảng sửa lỗi tối đa 60 giây hoặc bấm "Làm lại chỉ các lỗi sai" để ôn đúng chỗ hổng
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onRemediateMistakes && allMistakes.length > 0 && (
              <button
                type="button"
                onClick={() => onRemediateMistakes(allMistakes.map((m) => m.question))}
                className="py-2.5 px-4 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs shadow-sm flex items-center gap-1.5 transition-all"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Làm lại chỉ các lỗi sai ({allMistakes.length} câu)</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setCoachSecondsLeft(60);
                setShow60sCoach((prev) => !prev);
              }}
              disabled={allMistakes.length === 0}
              className="py-2.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-sm flex items-center gap-1.5 transition-all disabled:opacity-50"
            >
              <Timer className="w-4 h-4" />
              <span>AI Giảng Sửa Nhanh (≤ 60s)</span>
            </button>
            <button
              onClick={handleGeneratePlan}
              disabled={isAnalyzing || allMistakes.length === 0}
              className="py-2.5 px-5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs shadow-md shadow-indigo-200 flex items-center gap-2 transition-all disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>{isAnalyzing ? 'Đang phân tích...' : 'Lập Kế Hoạch Khắc Phục'}</span>
            </button>
          </div>
        </div>

        {/* Inline <= 60s AI Coach Drawer */}
        {show60sCoach && allMistakes.length > 0 && (
          <div className="p-5 rounded-2xl bg-gradient-to-br from-emerald-50 via-white to-indigo-50 border-2 border-emerald-300 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-200/80 pb-3">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-black text-xs flex items-center gap-1">
                  <Timer className="w-3.5 h-3.5" />
                  <span>{isSpeaking ? `Còn ${coachSecondsLeft}s / 60s` : 'Tối đa 60s'}</span>
                </span>
                <span className="text-xs font-extrabold text-emerald-950">
                  Bài Giảng AI Sửa Lỗi Cấp Tốc (Không vượt quá 60 giây)
                </span>
              </div>
              <button
                type="button"
                onClick={handleToggle60sAudio}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 transition-colors ${
                  isSpeaking
                    ? 'bg-rose-600 hover:bg-rose-700 text-white'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                }`}
              >
                {isSpeaking ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isSpeaking ? 'Dừng AI giảng' : 'Nghe AI giảng sửa lỗi (≤ 60s)'}</span>
              </button>
            </div>

            <div className="w-full h-2 bg-emerald-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-600 transition-all duration-500"
                style={{ width: `${Math.max(0, Math.min(100, (coachSecondsLeft / 60) * 100))}%` }}
              />
            </div>

            <VoicePersonaSelector compact />

            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {coach60sData.items.map((item, idx) => (
                <div key={`${item.question.id}-${item.index}-${idx}`} className="p-3 rounded-xl bg-white border border-emerald-100 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2 font-bold">
                    <span className="text-indigo-800">Lỗi #{item.index} • Unit {item.question.unit}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-rose-600 line-through">Sai: {item.userAns}</span>
                      <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        Sửa: {item.correctAns}
                      </span>
                    </div>
                  </div>
                  <p className="text-slate-600 leading-relaxed">{item.shortFixVi}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Remediation Plan Display if exists */}
        {remediationPlan && (
          <div className="mt-6 pt-6 border-t border-gray-100 space-y-6">
            {/* Summary */}
            <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200/60 text-indigo-950 space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-700 flex items-center gap-1.5">
                <Brain className="w-4 h-4" /> Đánh giá từ Chatbot:
              </span>
              <p className="text-xs leading-relaxed font-medium">
                {remediationPlan.summary}
              </p>
            </div>

            {/* Weak topics & study tips */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200 space-y-2">
                <h4 className="text-xs font-bold text-gray-900 uppercase">Chủ đề cần ưu tiên ôn:</h4>
                <ul className="space-y-1 text-xs text-gray-700">
                  {remediationPlan.weakTopics?.map((wt, idx) => (
                    <li key={idx} className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                      <span>{wt}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200 space-y-2">
                <h4 className="text-xs font-bold text-gray-900 uppercase">Mẹo làm bài tránh bẫy:</h4>
                <ul className="space-y-1 text-xs text-gray-700">
                  {remediationPlan.studyTips?.map((tip, idx) => (
                    <li key={idx} className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Schedule */}
            {remediationPlan.schedule && remediationPlan.schedule.length > 0 && (
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-gray-900 uppercase flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-purple-600" />
                  Lịch Ôn Cấp Tốc Trước Kì Thi
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {remediationPlan.schedule.map((item, idx) => (
                    <div key={idx} className="p-3.5 rounded-2xl border border-purple-100 bg-purple-50/40 space-y-1">
                      <div className="text-xs font-bold text-purple-900">{item.day}</div>
                      <div className="text-[11px] font-semibold text-gray-800">{item.focus}</div>
                      <div className="text-[10px] text-gray-500">{item.action}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Targeted Practice Questions */}
            {remediationPlan.practiceQuestions && remediationPlan.practiceQuestions.length > 0 && (
              <div className="space-y-4 pt-4 border-t border-gray-100">
                <h4 className="text-xs font-bold text-gray-900 uppercase flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  Bài Tập Luyện Bù Do AI Sinh Tức Thì ({remediationPlan.practiceQuestions.length} câu)
                </h4>

                <div className="space-y-4">
                  {remediationPlan.practiceQuestions.map((q, idx) => {
                    const chosen = userAnswers[q.id];
                    const hasSubmitted = !!showAnswerResult[q.id];

                    return (
                      <div key={`${q.id}-${idx}`} className="p-4 rounded-2xl border border-gray-200 bg-white space-y-3">
                        <div className="text-xs font-bold text-indigo-700">
                          Câu luyện tập #{idx + 1}
                        </div>
                        <div className="text-xs sm:text-sm font-semibold text-gray-900">
                          {q.question}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                          {q.options.map((opt, i) => {
                            const optKey = ['A', 'B', 'C', 'D'][i];
                            const isCorrect = q.correctAnswer === optKey;
                            const isSelected = chosen === optKey;

                            let btnClass = 'border-gray-200 hover:border-gray-300 text-gray-800';
                            if (hasSubmitted) {
                              if (isCorrect) btnClass = 'border-green-500 bg-green-50 text-green-950 font-bold';
                              else if (isSelected) btnClass = 'border-red-500 bg-red-50 text-red-950 line-through';
                            }

                            return (
                              <button
                                key={optKey}
                                onClick={() => handleOptionSelect(q.id, optKey)}
                                disabled={hasSubmitted}
                                className={`p-2.5 rounded-xl border text-left flex items-center gap-2 ${btnClass}`}
                              >
                                <span className="font-bold shrink-0">{optKey}.</span>
                                <span>{opt.replace(/^[A-D]\.\s*/, '')}</span>
                              </button>
                            );
                          })}
                        </div>

                        {hasSubmitted && (
                          <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 text-xs text-gray-700 leading-relaxed">
                            <span className="font-bold text-indigo-900">Giải thích: </span>
                            {q.explanationVi}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Raw Mistake Review List */}
      <div className="space-y-4">
        <h3 className="text-base font-extrabold text-gray-900">
          Danh Sách Các Câu Chưa Khắc Phục ({allMistakes.length})
        </h3>

        {allMistakes.length === 0 ? (
          <div className="p-8 rounded-3xl bg-white border border-gray-200 text-center space-y-2">
            <CheckCircle2 className="w-10 h-10 text-green-500 mx-auto" />
            <h4 className="text-sm font-bold text-gray-800">Không có câu sai nào!</h4>
            <p className="text-xs text-gray-500">
              Bạn chưa có câu làm sai nào chưa sửa trong các bài kiểm tra gần đây. Hãy tiếp tục làm đề thi thử để kiểm tra phong độ nhé.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {allMistakes.map((m, idx) => {
              const stdInfo = getStandardAnswerDisplay(m.question);
              const aiLesson = aiLessons[m.question.id];
              const isLoading = !!loadingAi[m.question.id];
              const isSpeakingThis = speakingQuestionId === m.question.id;

              return (
                <div
                  key={`${m.question.id}-${idx}`}
                  className="p-5 rounded-2xl bg-white border border-gray-200 space-y-3"
                >
                  <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-red-100 text-red-700 font-bold flex items-center justify-center text-xs">
                        #{idx + 1}
                      </span>
                      <span className="font-bold text-gray-900">
                        Unit {m.question.unit} • {m.question.topic}
                      </span>
                    </div>
                    <span className="text-[11px] text-gray-400">{m.submissionTitle}</span>
                  </div>

                  <div className="text-xs sm:text-sm font-semibold text-gray-900 leading-relaxed whitespace-pre-line">
                    <MistakePenCanvas
                      unitId={`rem-${m.question.id}-${idx}`}
                      clueHintText={m.question.explanationVi}
                      defaultPenActive={false}
                    >
                      <FormattedText text={m.question.question} />
                    </MistakePenCanvas>
                  </div>

                  <div className="flex items-center gap-4 text-xs font-semibold flex-wrap">
                    <span className="text-red-600 flex items-center gap-1">
                      <XCircle className="w-3.5 h-3.5" /> Bạn chọn: {m.chosen}
                    </span>
                    <span className="text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 flex items-center gap-1 font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Đáp án chuẩn: {stdInfo.wordOnly} {stdInfo.letter ? `(${stdInfo.letter})` : ''}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-gray-50 text-xs text-gray-600 leading-relaxed">
                    {m.question.explanationVi}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleOpenMistakeVideo(m.question, m.chosen)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 text-white shadow-2xs transition-colors ${
                        detectVideoModeForQuestion(m.question) === 'sentence_rewrite'
                          ? 'bg-indigo-600 hover:bg-indigo-700'
                          : 'bg-teal-600 hover:bg-teal-700'
                      }`}
                    >
                      <Video className="w-3.5 h-3.5" />
                      <span>
                        {detectVideoModeForQuestion(m.question) === 'sentence_rewrite'
                          ? 'Video Viết câu & Chú thích (≤ 90s)'
                          : 'Video giảng Word Form & Ví dụ (≤ 60s)'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleExplainSingleMistake(m.question, m.chosen, true)}
                      disabled={isLoading}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-colors ${
                        isSpeakingThis
                          ? 'bg-rose-600 text-white border-rose-600'
                          : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                      }`}
                    >
                      {isSpeakingThis ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{isSpeakingThis ? 'Dừng AI giảng' : 'Nghe AI giảng (≤ 60s)'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleExplainSingleMistake(m.question, m.chosen, false)}
                      disabled={isLoading}
                      className="px-3 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                      <span>{isLoading ? 'AI đang soạn...' : 'AI Hướng Dẫn Sửa Câu Này (≤ 60s)'}</span>
                    </button>
                  </div>

                  {aiLesson && (
                    <div className="p-3.5 rounded-xl bg-gradient-to-br from-purple-50 via-white to-emerald-50 border border-purple-200 text-xs space-y-1.5">
                      <div className="font-extrabold text-purple-900">{aiLesson.headline}</div>
                      <div className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-900">
                        <strong>1. Bắt bệnh chỗ sai:</strong> {aiLesson.diagnosis}
                      </div>
                      <div className="p-2 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-950 whitespace-pre-line">
                        <strong>2. Công thức & cách sửa:</strong> {aiLesson.fixRule}
                      </div>
                      <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900">
                        <strong>3. Mẹo 5 giây:</strong> {aiLesson.quickTip}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <LessonVideoModal
        isOpen={videoModalOpen}
        onClose={() => setVideoModalOpen(false)}
        script={activeVideoScript}
        isLoadingAi={isLoadingVideoAi}
      />
    </div>
  );
};
