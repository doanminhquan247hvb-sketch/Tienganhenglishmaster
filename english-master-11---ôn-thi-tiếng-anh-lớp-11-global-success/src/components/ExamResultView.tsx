import React, { useState, useEffect, useRef } from 'react';
import {
  Trophy,
  Award,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Clock,
  Sparkles,
  RotateCcw,
  BookOpen,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Volume2,
  Share2,
  Timer,
  Play,
  Square,
  Brain,
  AlertTriangle,
  X,
  Video,
  Headphones,
  Coins,
  Gift,
  PencilLine,
} from 'lucide-react';
import { UserExamSubmission, Question } from '../types';
import { speakEnglish } from '../utils/speech';
import { getStandardAnswerDisplay } from '../utils/answerFormatter';
import { FormattedText } from './FormattedText';
import { analyzeQuestionMistake } from '../utils/mistakeAnalyzer';
import { MAX_ELO } from '../utils/elo';
import {
  generateAi60sQuestionCoach,
  buildAllMistakes60sScript,
  speakVietnameseUnder60s,
  Ai60sLesson,
} from '../utils/aiMistakeCoach';
import { LessonVideoModal } from './LessonVideoModal';
import { VoicePersonaSelector } from './VoicePersonaSelector';
import { prefetchBilingualSegments } from '../utils/voiceManager';
import {
  VideoLessonScript,
  detectVideoModeForQuestion,
  buildLocalWordFormVideoScript,
  buildLocalSentenceRewriteVideoScript,
  buildK1183WordForm8QuestionsLectureScript,
  buildMistakesWhiteboardVideoScript,
  enhanceVideoScriptWithAI,
} from '../utils/videoLessonBuilder';

interface ExamResultViewProps {
  submission: UserExamSubmission;
  studentName?: string;
  onRetakeExam: () => void;
  onGoHome: () => void;
  onRemediateMistakes: (wrongQuestions: Question[]) => void;
  onOpenPuzzle6x6?: () => void;
  onOpenMyScores?: () => void;
  onAskChatbotWithMistakes?: (wrongQuestions: Question[]) => void;
}

export const ExamResultView: React.FC<ExamResultViewProps> = ({
  submission,
  studentName,
  onRetakeExam,
  onGoHome,
  onRemediateMistakes,
  onOpenPuzzle6x6,
  onOpenMyScores,
  onAskChatbotWithMistakes,
}) => {
  const [filterMode, setFilterMode] = useState<'all' | 'wrong' | 'correct'>('wrong');
  const [expandedExplanations, setExpandedExplanations] = useState<{ [qId: string]: boolean }>(() => {
    const initial: { [qId: string]: boolean } = {};
    submission.questions.forEach((q) => {
      const detail = submission.gradingDetails?.find((d) => d.questionId === q.id);
      const stdInfo = getStandardAnswerDisplay(q);
      const userVal = (submission.answers[q.id] || '').trim().toLowerCase();
      const isCorrect =
        detail !== undefined
          ? detail.isCorrect
          : userVal === stdInfo.wordOnly.toLowerCase() || userVal === q.correctAnswer.trim().toLowerCase();
      if (!isCorrect) {
        initial[q.id] = true;
      }
    });
    return initial;
  });
  const [aiLessons, setAiLessons] = useState<{ [qId: string]: Ai60sLesson }>({});
  const [loadingAiExpl, setLoadingAiExpl] = useState<{ [qId: string]: boolean }>({});
  const [isCoachModalOpen, setIsCoachModalOpen] = useState<boolean>(false);
  const [coachSecondsLeft, setCoachSecondsLeft] = useState<number>(60);
  const [isSpeakingCoach, setIsSpeakingCoach] = useState<boolean>(false);
  const [speakingQuestionId, setSpeakingQuestionId] = useState<string | null>(null);
  const [questionTimerLeft, setQuestionTimerLeft] = useState<number>(0);
  const [videoModalOpen, setVideoModalOpen] = useState<boolean>(false);
  const [activeVideoScript, setActiveVideoScript] = useState<VideoLessonScript | null>(null);
  const [isLoadingVideoAi, setIsLoadingVideoAi] = useState<boolean>(false);
  const [repairAttempts, setRepairAttempts] = useState<{ [qId: string]: string }>({});
  const [repairResults, setRepairResults] = useState<{
    [qId: string]: { status: 'correct' | 'retry'; message: string };
  }>({});
  const stopSpeechRef = useRef<(() => void) | null>(null);

  const renderAnnotatedQuestion = (text: string, circledTokens: string[]) => {
    if (!circledTokens || circledTokens.length === 0) {
      return <FormattedText text={text} />;
    }
    const escaped = circledTokens
      .filter((t) => t.trim().length >= 2)
      .sort((a, b) => b.length - a.length)
      .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    if (escaped.length === 0) {
      return <FormattedText text={text} />;
    }
    const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
    const parts = text.split(regex);
    return (
      <>
        {parts.map((part, idx) => {
          const isCircled = circledTokens.some(
            (t) => t.toLowerCase() === part.toLowerCase()
          );
          if (isCircled) {
            return (
              <span
                key={idx}
                className="inline-flex items-center px-2 py-0.5 mx-0.5 rounded-full border-2 border-amber-500 bg-amber-100 text-amber-950 font-black shadow-2xs"
                title="Từ khóa/dấu hiệu được Admin khoanh tròn"
              >
                {part}
              </span>
            );
          }
          return <FormattedText key={idx} text={part} />;
        })}
      </>
    );
  };

  const {
    examTitle,
    scoreOutOf10,
    correctCount,
    totalQuestions,
    durationSecondsSpent,
    answers,
    questions,
    categoryBreakdown,
    unitBreakdown,
  } = submission;

  const isK1883Exam = Boolean(
    submission.examCode === 'K1883' ||
    examTitle.includes('K1883') ||
    submission.examCode === 'K1183' ||
    examTitle.includes('K1183')
  );
  const detectedGrade = submission.grade || questions[0]?.grade || 11;

  const minutesSpent = Math.floor(durationSecondsSpent / 60);
  const secondsSpent = durationSecondsSpent % 60;
  const accuracy = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

  // Grade classification
  let gradeBadge = { label: 'Xuất sắc', color: 'from-amber-400 to-yellow-500', text: 'text-amber-950' };
  if (scoreOutOf10 < 5.0) {
    gradeBadge = { label: 'Cần cố gắng', color: 'from-red-400 to-rose-500', text: 'text-white' };
  } else if (scoreOutOf10 < 6.5) {
    gradeBadge = { label: 'Trung bình', color: 'from-orange-400 to-amber-500', text: 'text-white' };
  } else if (scoreOutOf10 < 8.0) {
    gradeBadge = { label: 'Khá', color: 'from-blue-400 to-indigo-500', text: 'text-white' };
  } else if (scoreOutOf10 < 9.0) {
    gradeBadge = { label: 'Giỏi', color: 'from-emerald-400 to-teal-500', text: 'text-white' };
  }

  const wrongQuestions = questions.filter((q) => {
    const detail = submission.gradingDetails?.find((d) => d.questionId === q.id);
    if (detail !== undefined) return !detail.isCorrect;
    const stdInfo = getStandardAnswerDisplay(q);
    const userVal = (answers[q.id] || '').trim().toLowerCase();
    return userVal !== stdInfo.wordOnly.toLowerCase() && userVal !== q.correctAnswer.trim().toLowerCase();
  });

  const batchCoachScript = buildAllMistakes60sScript(wrongQuestions, answers);

  // Strict 60s countdown while audio narration is running
  useEffect(() => {
    if (!isSpeakingCoach) return;
    const interval = window.setInterval(() => {
      setCoachSecondsLeft((prev) => {
        if (prev <= 1) {
          stopSpeechRef.current?.();
          setIsSpeakingCoach(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isSpeakingCoach]);

  // Per-question 60s countdown while speaking a single card explanation
  useEffect(() => {
    if (!speakingQuestionId) return;
    const interval = window.setInterval(() => {
      setQuestionTimerLeft((prev) => {
        if (prev <= 1) {
          stopSpeechRef.current?.();
          setSpeakingQuestionId(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [speakingQuestionId]);

  useEffect(() => {
    if (wrongQuestions.length > 0 && batchCoachScript.fullSpokenText) {
      prefetchBilingualSegments([{ viText: batchCoachScript.fullSpokenText }]);
    }
    return () => {
      stopSpeechRef.current?.();
    };
  }, [wrongQuestions.length, batchCoachScript.fullSpokenText]);

  const handleStopSpeech = () => {
    stopSpeechRef.current?.();
    stopSpeechRef.current = null;
    setIsSpeakingCoach(false);
    setSpeakingQuestionId(null);
  };

  const handleStartBatchCoachAudio = () => {
    handleStopSpeech();
    setCoachSecondsLeft(60);
    setIsSpeakingCoach(true);
    stopSpeechRef.current = speakVietnameseUnder60s(batchCoachScript.fullSpokenText, () => {
      setIsSpeakingCoach(false);
    });
  };

  const handleOpenBatchCoach = () => {
    setCoachSecondsLeft(60);
    setIsCoachModalOpen(true);
  };

  const toggleExpand = (qId: string) => {
    setExpandedExplanations((prev) => ({
      ...prev,
      [qId]: !prev[qId],
    }));
  };

  const handleExpandAll = (expand: boolean) => {
    const next: { [qId: string]: boolean } = {};
    questions.forEach((q) => {
      next[q.id] = expand;
    });
    setExpandedExplanations(next);
  };

  const requestAiDeepExplanation = async (q: Question, speakImmediately = false, isCorrect?: boolean) => {
    if (loadingAiExpl[q.id]) return;

    const existing = aiLessons[q.id];
    if (existing) {
      setExpandedExplanations((prev) => ({ ...prev, [q.id]: true }));
      if (speakImmediately) {
        handleStopSpeech();
        setSpeakingQuestionId(q.id);
        setQuestionTimerLeft(Math.min(60, existing.estimatedSeconds || 45));
        stopSpeechRef.current = speakVietnameseUnder60s(existing.spokenScript, () => {
          setSpeakingQuestionId(null);
        });
      }
      return;
    }

    setLoadingAiExpl((prev) => ({ ...prev, [q.id]: true }));
    try {
      const lesson = await generateAi60sQuestionCoach(q, answers[q.id], isCorrect);
      setAiLessons((prev) => ({ ...prev, [q.id]: lesson }));
      setExpandedExplanations((prev) => ({ ...prev, [q.id]: true }));
      if (speakImmediately) {
        handleStopSpeech();
        setSpeakingQuestionId(q.id);
        setQuestionTimerLeft(Math.min(60, lesson.estimatedSeconds || 45));
        stopSpeechRef.current = speakVietnameseUnder60s(lesson.spokenScript, () => {
          setSpeakingQuestionId(null);
        });
      }
    } finally {
      setLoadingAiExpl((prev) => ({ ...prev, [q.id]: false }));
    }
  };

  const handleOpenVideoExplanation = async (q: Question) => {
    handleStopSpeech();
    const mode = detectVideoModeForQuestion(q);
    const localScript =
      mode === 'sentence_rewrite'
        ? buildLocalSentenceRewriteVideoScript(q, answers[q.id])
        : buildLocalWordFormVideoScript(q, answers[q.id]);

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

  const handleOpenK1183Wf120s = () => {
    handleStopSpeech();
    const wfQuestions = questions.filter((q) => q.questionType === 'word_form');
    const script = buildK1183WordForm8QuestionsLectureScript(
      wfQuestions.length >= 8 ? wfQuestions.slice(0, 8) : undefined
    );
    setActiveVideoScript(script);
    setIsLoadingVideoAi(false);
    setVideoModalOpen(true);
  };

  const handleOpenMistakesWhiteboardVideo = () => {
    handleStopSpeech();
    const script = buildMistakesWhiteboardVideoScript(wrongQuestions, answers);
    setActiveVideoScript(script);
    setIsLoadingVideoAi(false);
    setVideoModalOpen(true);
  };

  const filteredQuestions = questions.filter((q) => {
    const detail = submission.gradingDetails?.find((d) => d.questionId === q.id);
    const isCorrect = detail !== undefined
      ? detail.isCorrect
      : (() => {
          const stdInfo = getStandardAnswerDisplay(q);
          const userVal = (answers[q.id] || '').trim().toLowerCase();
          return userVal === stdInfo.wordOnly.toLowerCase() || userVal === q.correctAnswer.trim().toLowerCase();
        })();
    if (filterMode === 'wrong') return !isCorrect;
    if (filterMode === 'correct') return isCorrect;
    return true;
  });

  return (
    <div className="max-w-5xl mx-auto py-8 px-4 space-y-8">
      {/* Top Hero Score Card */}
      <div className="bg-gradient-to-br from-indigo-950 via-indigo-900 to-purple-950 rounded-3xl p-6 sm:p-10 text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="space-y-3 text-center md:text-left">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
              <span className={`inline-block px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-gradient-to-r ${gradeBadge.color} ${gradeBadge.text}`}>
                {gradeBadge.label}
              </span>
              {submission.examCode && (
                <span className="inline-block px-3 py-1 rounded-full text-xs font-black bg-white/15 text-amber-300 border border-white/15">
                  Mã đề: {submission.examCode}
                </span>
              )}
              {studentName && (
                <span className="inline-block px-3 py-1 rounded-full text-xs font-black bg-emerald-400/20 text-emerald-200 border border-emerald-300/30">
                  Bài làm của bạn: {studentName}
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Kết Quả Bài Thi Tiếng Anh {detectedGrade}
            </h1>
            <p className="text-indigo-200 text-xs sm:text-sm max-w-lg">
              {examTitle} • Hoàn thành trong {minutesSpent} phút {secondsSpent} giây
            </p>
          </div>

          {/* Big Score Display */}
          <div className="flex items-center gap-6 bg-white/10 backdrop-blur-md px-8 py-5 rounded-3xl border border-white/15">
            <div className="text-center">
              <div className="text-4xl sm:text-5xl font-black bg-gradient-to-r from-amber-300 via-yellow-200 to-white bg-clip-text text-transparent">
                {scoreOutOf10}
              </div>
              <div className="text-[11px] text-indigo-200 font-semibold uppercase tracking-wider mt-1">
                Thang điểm 10
              </div>
            </div>

            <div className="h-10 w-px bg-white/20" />

            <div className="text-center">
              <div className="text-2xl sm:text-3xl font-extrabold text-white">
                {correctCount}
                <span className="text-sm font-normal text-indigo-300">/{totalQuestions}</span>
              </div>
              <div className="text-[11px] text-indigo-200 font-semibold uppercase tracking-wider mt-1">
                {accuracy}% Chính xác
              </div>
            </div>
          </div>
        </div>

        {/* Action Row */}
        <div className="relative z-10 pt-6 mt-6 border-t border-white/15 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={onRetakeExam}
              className="py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-amber-950 font-black text-xs flex items-center gap-1.5 transition-colors shadow-sm"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {isK1883Exam ? 'Đổi đề K1183 & Làm lại' : 'Làm lại đề này'}
            </button>
            <button
              onClick={onGoHome}
              className="py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs flex items-center gap-1.5 transition-colors border border-white/10"
            >
              Trang chủ
            </button>
            {onOpenMyScores && (
              <button
                type="button"
                onClick={onOpenMyScores}
                className="py-2.5 px-4 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/40 text-emerald-100 font-extrabold text-xs flex items-center gap-1.5 transition-colors border border-emerald-300/30"
              >
                <Trophy className="w-3.5 h-3.5 text-amber-300" />
                <span>Xem điểm của bạn</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleOpenK1183Wf120s}
              className="py-2.5 px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-cyan-950 font-black text-xs flex items-center gap-1.5 transition-colors shadow-sm"
            >
              <Headphones className="w-3.5 h-3.5" />
              <span>Nghe 8 câu Word Form K1183 (≤ 120s)</span>
            </button>
          </div>

          {wrongQuestions.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleOpenMistakesWhiteboardVideo}
                className="py-2.5 px-4 rounded-xl bg-amber-300 hover:bg-amber-200 text-amber-950 font-black text-xs flex items-center gap-1.5 shadow-md transition-all"
                title="Video giảng viên viết bảng gạch chân lỗi sai và khoanh tròn dấu hiệu (≤ 30s / 1 lỗi)"
              >
                <Video className="w-4 h-4" />
                <span>Video Bảng Trắng Sửa Lỗi AI (≤ {wrongQuestions.length * 30}s)</span>
              </button>
              <button
                type="button"
                onClick={handleOpenBatchCoach}
                className="py-2.5 px-4 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-emerald-950 font-black text-xs flex items-center gap-1.5 shadow-md transition-all"
              >
                <Brain className="w-4 h-4" />
                <span>AI Giảng Sửa Chỗ Sai (≤ 60s)</span>
              </button>
              <button
                type="button"
                onClick={() => onRemediateMistakes(wrongQuestions)}
                className="py-2.5 px-5 rounded-xl bg-gradient-to-r from-purple-500 to-indigo-500 hover:from-purple-600 hover:to-indigo-600 text-white font-extrabold text-xs flex items-center gap-2 shadow-lg shadow-purple-900/40 transition-all"
              >
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>Làm lại chỗ sai ({wrongQuestions.length} câu)</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Dedicated Wrong-Mistake Remediation & AI <=60s Banner */}
      {wrongQuestions.length > 0 && (
        <div className="bg-gradient-to-r from-rose-50 via-amber-50 to-indigo-50 rounded-3xl border-2 border-rose-200 p-6 shadow-sm space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[11px] font-black uppercase">
                <AlertTriangle className="w-3.5 h-3.5" />
                Chỉ Ôn Tập Chỗ Sai • AI Giảng Lại ≤ 60 Giây
              </div>
              <h3 className="text-base font-black text-slate-900">
                Bạn làm sai {wrongQuestions.length} câu — Học sửa lỗi tức thì với AI (tối đa 60 giây) & Làm lại ngay chỗ sai!
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Chatbot hỗ trợ sẽ hỏi thăm chỗ bạn chưa hiểu, chỉ rõ điểm sai, công thức cần nhớ và mẹo tránh bẫy trong không quá 60 giây; sau đó bấm <strong>"Làm lại chỗ sai"</strong> để làm lại chính xác những câu bạn vừa sai (không tính ELO). Bạn cũng có thể gửi file đề tiếng Anh vào Chatbot để cập nhật Ngân hàng câu hỏi liên tục!
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onAskChatbotWithMistakes && (
                <button
                  type="button"
                  onClick={() => onAskChatbotWithMistakes(wrongQuestions)}
                  className="py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs flex items-center gap-1.5 shadow-sm"
                >
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>Nhờ Chatbot hỏi thăm &amp; giảng kỹ chỗ sai</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleOpenMistakesWhiteboardVideo}
                className="py-2.5 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-xs flex items-center gap-1.5 shadow-sm"
                title="Mỗi lỗi sai giảng tối đa 30s, có gạch chân chỗ sai và khoanh tròn từ khóa trên bảng"
              >
                <Video className="w-4 h-4" />
                <span>Video Bảng Trắng AI ({wrongQuestions.length} lỗi • ≤ {wrongQuestions.length * 30}s)</span>
              </button>
              <button
                type="button"
                onClick={handleOpenBatchCoach}
                className="py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center gap-1.5 shadow-sm"
              >
                <Timer className="w-4 h-4" />
                <span>Xem AI Giảng Sửa (≤ 60s)</span>
              </button>
              <button
                type="button"
                onClick={() => onRemediateMistakes(wrongQuestions)}
                className="py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs flex items-center gap-1.5 shadow-sm"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Làm lại {wrongQuestions.length} câu sai</span>
              </button>
            </div>
          </div>

          <VoicePersonaSelector compact />
        </div>
      )}

      {/* No-ELO Practice Notice for K1183 + Sắp Xếp Hình 6x6 shortcut */}
      {(submission.skipElo || isK1883Exam) && (
        <div className="bg-gradient-to-r from-amber-50 via-white to-indigo-50 rounded-3xl border-2 border-amber-200 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-black uppercase">
              Đề Ôn {submission.examCode === 'K1883' ? 'K1183' : (submission.examCode || 'K1183')} • Không Có ELO (Không Lưu Lịch Sử Điểm)
            </div>
            <h3 className="text-base font-black text-slate-900">
              Không Có ELO — Không Ghi Thành Tích Điểm &amp; Lịch Sử
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Đây là bài kiểm tra không tính ELO nên hệ thống chỉ chấm điểm tại chỗ và không lưu vào lịch sử thành tích điểm hay cộng/trừ ELO. Chỉ các bài thi có ELO mới được lưu vào thành tích điểm ELO cá nhân. Bấm <strong>Đổi đề K1183 & Làm lại</strong> bất kỳ lúc nào để nhận đề 20 câu mới.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleOpenK1183Wf120s}
              className="py-2.5 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-extrabold text-xs flex items-center gap-1.5 shadow-sm"
            >
              <Headphones className="w-3.5 h-3.5" />
              <span>Nghe 8 câu WF K1183 (≤ 120s + Ví dụ)</span>
            </button>
            {onOpenPuzzle6x6 && (
              <button
                type="button"
                onClick={onOpenPuzzle6x6}
                className="py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs flex items-center gap-2 shrink-0 shadow-sm"
              >
                <span>Mở Sắp Xếp Hình 6x6 (Ôn K1183)</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Farm Vàng (Gold Coins) Card */}
      {(() => {
        const earnedGold = submission.goldEarned ?? Math.round(scoreOutOf10 * 100);
        const achievedIntTier = Math.floor(scoreOutOf10);
        const scoreTiers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
        return (
          <div className="bg-gradient-to-r from-amber-50 via-yellow-50 to-orange-50 rounded-3xl border-2 border-amber-300 p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-amber-400 text-amber-950 flex items-center justify-center shadow-md shrink-0">
                  <Coins className="w-6 h-6" />
                </div>
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-black text-amber-950 tabular-nums">
                      Kiểm tra Lớp {detectedGrade} ({scoreOutOf10} điểm): Nhận +{earnedGold.toLocaleString('vi-VN')} xu vàng
                    </h3>
                    <span className="px-2 py-0.5 rounded-full bg-amber-200/80 text-amber-950 text-[10px] font-black">
                      1đ = 100 xu • 2đ = 200 xu ... 10đ = 1.000 xu
                    </span>
                  </div>
                  <p className="text-xs text-amber-900/80">
                    Áp dụng cho kiểm tra Lớp 8, 9, 11, 12. Dùng 300 xu để mở gợi ý chia thì / Word Form / viết câu khi làm bài.
                  </p>
                </div>
              </div>
              <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-amber-300 text-amber-900 text-xs font-black shrink-0">
                <Gift className="w-4 h-4 text-amber-600" />
                <span>Đổi quà (Sắp ra mắt)</span>
              </div>
            </div>

            <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5 pt-1">
              {scoreTiers.map((pt) => {
                const isMatched = achievedIntTier === pt;
                const isPassed = achievedIntTier >= pt;
                return (
                  <div
                    key={pt}
                    className={`rounded-xl px-1.5 py-1.5 text-center border text-[10px] font-black tabular-nums transition-all ${
                      isMatched
                        ? 'bg-amber-400 text-amber-950 border-amber-600 shadow-xs scale-[1.03]'
                        : isPassed
                        ? 'bg-amber-100 text-amber-900 border-amber-300'
                        : 'bg-white/70 text-slate-500 border-amber-200/60'
                    }`}
                  >
                    <div>{pt}đ</div>
                    <div className="text-[9px] font-bold opacity-90">{pt * 100} xu</div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* ELO Rating Update Card */}
      {submission.eloChange && (
        <div className="bg-white rounded-3xl border-2 border-indigo-200/80 p-6 sm:p-8 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-400 via-orange-500 to-amber-600 text-white flex items-center justify-center font-black shadow-md shadow-amber-200 shrink-0">
                ⚡
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-black text-gray-900">
                    Cập Nhật Điểm ELO & Xếp Hạng Học Lực
                  </h3>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700">
                    Hệ thống ELO 0 - {MAX_ELO} (Tới C1+)
                  </span>
                </div>
                <p className="text-xs text-gray-500">
                  {submission.eloChange.tierNameVi}
                </p>
              </div>
            </div>

            {/* Elo Delta Pill */}
            <div className="flex items-center gap-3 self-start sm:self-auto">
              <div className="text-right">
                <div className="text-[11px] text-gray-400 font-semibold">Điểm ELO mới</div>
                <div className="text-2xl font-black text-gray-900">
                  {submission.eloChange.newElo}
                  <span className="text-xs text-gray-400 font-normal"> / {MAX_ELO}</span>
                </div>
              </div>

              <div
                className={`py-2 px-3.5 rounded-2xl font-black text-sm flex items-center gap-1 shadow-xs ${
                  submission.eloChange.delta >= 0
                    ? 'bg-emerald-500 text-white shadow-emerald-200'
                    : 'bg-rose-500 text-white shadow-rose-200'
                }`}
              >
                <span>{submission.eloChange.delta >= 0 ? `+${submission.eloChange.delta}` : submission.eloChange.delta}</span>
                <span className="text-[10px] uppercase font-bold">ELO</span>
              </div>
            </div>
          </div>

          {/* Elo Progress explanation */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1">
            <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-200/80 space-y-1">
              <span className="text-[10px] font-bold text-gray-400 uppercase">Hạng trước khi thi:</span>
              <div className="font-extrabold text-gray-800 flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-black text-xs">
                  {submission.eloChange.oldTier}
                </span>
                <span>({submission.eloChange.oldElo} ELO)</span>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-indigo-50/60 border border-indigo-100 space-y-1">
              <span className="text-[10px] font-bold text-indigo-600 uppercase">Hạng hiện tại:</span>
              <div className="font-extrabold text-indigo-950 flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded bg-indigo-600 text-white font-black text-xs">
                  {submission.eloChange.newTier}
                </span>
                <span>({submission.eloChange.newElo} ELO)</span>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-amber-50/60 border border-amber-100 space-y-1">
              <span className="text-[10px] font-bold text-amber-700 uppercase">Cơ chế tính ELO:</span>
              <div className="font-bold text-amber-950 text-xs">
                {scoreOutOf10} điểm • Bảng chuẩn CEFR (B1 → C1 2000–2300 → C1+ 2300–2500)
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Breakdown Analytics */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Category Breakdown */}
        <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-xs space-y-4">
          <h3 className="text-sm font-extrabold text-gray-900 uppercase tracking-wider flex items-center gap-2">
            <Award className="w-4 h-4 text-indigo-600" />
            Phân tích theo Dạng câu hỏi
          </h3>
          <div className="space-y-3">
            {Object.entries(categoryBreakdown).map(([cat, stat]) => {
              if (!stat) return null;
              const pct = Math.round((stat.correct / stat.total) * 100);
              return (
                <div key={cat} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-gray-700 capitalize">
                      {cat === 'pronunciation'
                        ? 'Phát âm'
                        : cat === 'stress'
                        ? 'Trọng âm'
                        : cat === 'grammar'
                        ? 'Ngữ pháp'
                        : cat === 'vocabulary'
                        ? 'Từ vựng'
                        : cat === 'word_form'
                        ? 'Word Form'
                        : cat === 'tense_form' || cat === 'tenses'
                        ? 'Chia thì'
                        : cat === 'modal_verb_order'
                        ? 'Viết câu Modal Verb'
                        : cat === 'error_identification'
                        ? 'Tìm lỗi sai'
                        : cat === 'sentence_transformation'
                        ? 'Viết câu V-ing/V-ed & Thì'
                        : cat === 'reading'
                        ? 'Đọc hiểu'
                        : cat}
                    </span>
                    <span className="text-gray-500">
                      {stat.correct}/{stat.total} ({pct}%)
                    </span>
                  </div>
                  <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        pct >= 80 ? 'bg-green-500' : pct >= 50 ? 'bg-amber-500' : 'bg-red-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Unit Breakdown */}
        <div className="bg-white rounded-3xl border border-gray-200 p-6 shadow-xs space-y-4">
          <h3 className="text-sm font-extrabold text-gray-900 uppercase tracking-wider flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-purple-600" />
            Phân tích theo Unit (SGK {detectedGrade})
          </h3>
          <div className="space-y-3">
            {Object.entries(unitBreakdown).map(([unit, stat]) => {
              if (!stat) return null;
              const pct = Math.round((stat.correct / stat.total) * 100);
              return (
                <div key={unit} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-gray-700">Unit {unit}</span>
                    <span className="text-gray-500">
                      {stat.correct}/{stat.total} ({pct}%)
                    </span>
                  </div>
                  <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        pct >= 80 ? 'bg-indigo-600' : pct >= 50 ? 'bg-purple-500' : 'bg-rose-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Question by Question Detailed Review */}
      <div className="bg-white rounded-3xl border border-gray-200 p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 pb-4">
          <div>
            <h3 className="text-base font-extrabold text-gray-900">
              Chi Tiết Từng Câu Hỏi & Lời Giải Thích
            </h3>
            <p className="text-xs text-gray-500">
              Xem lại đáp án, giải thích song ngữ Anh - Việt và nhờ Chatbot giải đáp
            </p>
          </div>

          {/* Filter toggle + Expand All */}
          <div className="flex flex-wrap items-center gap-2 self-start">
            <button
              type="button"
              onClick={() => handleExpandAll(true)}
              className="px-2.5 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-bold border border-indigo-200 transition-colors"
            >
              Mở tất cả lời giải
            </button>
            <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl text-xs font-bold">
              <button
                onClick={() => setFilterMode('wrong')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  filterMode === 'wrong'
                    ? 'bg-red-500 text-white shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Câu sai ({wrongQuestions.length})
              </button>
              <button
                onClick={() => setFilterMode('all')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  filterMode === 'all'
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Tất cả ({totalQuestions})
              </button>
              <button
                onClick={() => setFilterMode('correct')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  filterMode === 'correct'
                    ? 'bg-green-600 text-white shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Câu đúng ({correctCount})
              </button>
            </div>
          </div>
        </div>

        {/* Questions list */}
        {filteredQuestions.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-green-100 text-green-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <p className="text-sm font-bold text-gray-800">Không có câu hỏi nào trong mục này</p>
            <p className="text-xs text-gray-500">Chúc mừng bạn đã hoàn thành bài thi với kết quả tốt!</p>
          </div>
        ) : (
          <div className="space-y-6">
            {filteredQuestions.map((q, idx) => {
              const originalIdx = questions.findIndex((item) => item.id === q.id) + 1;
              const userAns = answers[q.id];
              const detail = submission.gradingDetails?.find((d) => d.questionId === q.id);
              const stdInfo = getStandardAnswerDisplay(q);
              const isCorrect = detail !== undefined
                ? detail.isCorrect
                : (userAns?.trim().toLowerCase() === stdInfo.wordOnly.toLowerCase());
              const isExpanded = !!expandedExplanations[q.id];
              const aiLesson = aiLessons[q.id];
              const isLoadingExpl = !!loadingAiExpl[q.id];
              const isSpeakingThis = speakingQuestionId === q.id;
              const mistakeGuide = !isCorrect ? analyzeQuestionMistake(q, userAns) : null;
              const repairVal = repairAttempts[q.id] ?? '';
              const repairRes = repairResults[q.id];

              const handleCheckRepair = () => {
                if (!mistakeGuide) return;
                const trimmed = repairVal.trim().toLowerCase();
                if (!trimmed) {
                  setRepairResults((prev) => ({
                    ...prev,
                    [q.id]: {
                      status: 'retry',
                      message: `Hãy gõ phần sửa lại trước khi nộp nhé! ${mistakeGuide.aiTeacherStepHint}`,
                    },
                  }));
                  return;
                }
                const matched = mistakeGuide.acceptedAnswersLower.some(
                  (acc) => acc === trimmed || acc.replace(/[.!?]+$/, '') === trimmed.replace(/[.!?]+$/, '')
                );
                if (matched) {
                  setRepairResults((prev) => ({
                    ...prev,
                    [q.id]: {
                      status: 'correct',
                      message: `Xuất sắc! Giáo viên AI xác nhận bạn đã hiểu và sửa đúng câu #${originalIdx} thành "${mistakeGuide.correctDisplay}".`,
                    },
                  }));
                } else {
                  setRepairResults((prev) => ({
                    ...prev,
                    [q.id]: {
                      status: 'retry',
                      message: `Chưa khớp ("${repairVal}" ≠ "${mistakeGuide.correctDisplay}"). ${mistakeGuide.aiTeacherStepHint}`,
                    },
                  }));
                }
              };

              return (
                <div
                  key={`${q.id}-${idx}`}
                  className={`p-5 rounded-2xl border-2 transition-all space-y-4 ${
                    isCorrect
                      ? 'border-green-200 bg-green-50/20'
                      : 'border-red-200 bg-red-50/20'
                  }`}
                >
                  {/* Top Status */}
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-7 h-7 rounded-lg bg-gray-100 text-gray-800 font-extrabold text-xs flex items-center justify-center">
                        #{originalIdx}
                      </span>
                      <span className="text-xs font-semibold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">
                        Unit {q.unit} • {q.topic}
                      </span>
                      <button
                        onClick={() => speakEnglish(q.question)}
                        className="p-1 text-gray-400 hover:text-indigo-600"
                        title="Nghe câu hỏi"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      {isCorrect ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-green-100 text-green-800">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Đúng
                          {detail?.scoreAwarded !== undefined && (
                            <span className="text-[10px] text-green-700">+{detail.scoreAwarded}đ</span>
                          )}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-red-100 text-red-800">
                          <XCircle className="w-3.5 h-3.5" /> Sai (Bạn làm: {userAns || 'Chưa làm'})
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Question Content with Admin Khoanh Tròn dấu hiệu directly inline */}
                  <div className="text-sm font-semibold text-gray-900 whitespace-pre-line leading-relaxed">
                    {mistakeGuide
                      ? renderAnnotatedQuestion(q.question, mistakeGuide.circledTokens)
                      : <FormattedText text={q.question} />}
                  </div>

                  {/* Options List for MCQ OR Text Answer Review for Word Form / Tenses */}
                  {q.options && q.options.length > 0 && q.questionType !== 'word_form' && q.questionType !== 'tenses' && q.questionType !== 'tense_form' ? (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        {q.options.map((opt, i) => {
                          const optKey = ['A', 'B', 'C', 'D'][i] || opt.slice(0, 1).toUpperCase();
                          const isTargetCorrect = (stdInfo.letter === optKey) || (q.correctAnswer.toUpperCase() === optKey);
                          const isChosen = (userAns || '').toUpperCase() === optKey;

                          let optClass = 'bg-white border-slate-200 text-slate-700';
                          if (isTargetCorrect) {
                            optClass = 'bg-emerald-100 border-emerald-400 text-emerald-950 font-bold ring-2 ring-emerald-200';
                          } else if (isChosen && !isCorrect) {
                            optClass = 'bg-rose-100 border-rose-400 text-rose-950 line-through';
                          }

                          return (
                            <div
                              key={optKey}
                              className={`p-2.5 rounded-xl border flex items-center gap-2 ${optClass}`}
                            >
                              <span className="font-extrabold shrink-0">{optKey}.</span>
                              <span>
                                <FormattedText text={opt.replace(/^[A-D]\.\s*/, '')} />
                              </span>
                              {isTargetCorrect && (
                                <span className="ml-auto text-[10px] font-black uppercase text-emerald-700 bg-emerald-200/80 px-1.5 py-0.5 rounded">
                                  Đáp án đúng
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Explicit Standard Answer Banner */}
                      <div className="flex items-center justify-between flex-wrap gap-2 pt-1 px-1 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="text-slate-500 font-semibold">Đáp án chuẩn:</span>
                          <span className="font-mono font-extrabold px-3 py-1 rounded-xl bg-emerald-100 text-emerald-900 border border-emerald-300 shadow-2xs">
                            {stdInfo.wordOnly} {stdInfo.letter ? `(${stdInfo.letter})` : ''}
                          </span>
                        </div>
                        {!isCorrect && userAns && (
                          <div className="flex items-center gap-1.5 text-xs text-slate-500">
                            <span>Bạn đã chọn:</span>
                            <span className="font-mono font-bold px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 border border-rose-200 line-through">
                              {userAns}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    /* Word Form & Tenses Text Input Review */
                    <div className="bg-white rounded-xl border border-slate-200 p-3.5 text-xs space-y-2">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-slate-500 font-medium">Câu trả lời của bạn:</span>
                          <span
                            className={`font-mono font-bold px-2.5 py-1 rounded-lg text-xs ${
                              isCorrect
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800 line-through'
                            }`}
                          >
                            {userAns || '(Chưa điền)'}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-slate-500 font-medium">Đáp án chuẩn:</span>
                          <span className="font-mono font-extrabold px-3 py-1 rounded-xl bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs shadow-2xs">
                            {stdInfo.wordOnly}
                          </span>
                        </div>
                      </div>

                      {/* Word Form character errors diff */}
                      {q.questionType === 'word_form' && (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-[11px] text-slate-600 bg-slate-50 p-2 rounded-lg">
                          <div className="flex items-center gap-2">
                            <span>
                              Từ gốc:{' '}
                              <strong className="font-mono text-emerald-800">
                                {(q.targetWord || q.question.match(/\(([A-Za-z]+)\)\s*$/)?.[1] || '—').toUpperCase()}
                              </strong>
                            </span>
                            {detail?.charErrors !== undefined && detail.charErrors > 0 && (
                              <span className="font-mono text-[10px] bg-rose-100 text-rose-800 px-1.5 py-0.5 rounded font-bold">
                                Sai {detail.charErrors} chữ (-{detail.penalty}đ)
                              </span>
                            )}
                          </div>
                          {detail && (
                            <span className="font-semibold text-indigo-700">
                              {detail.feedbackVi}
                            </span>
                          )}
                        </div>
                      )}

                      {/* Tense Signal if available */}
                      {(q.questionType === 'tenses' || q.questionType === 'tense_form') && q.signalWords && (
                        <div className="text-[11px] text-slate-600 bg-slate-50 p-2 rounded-lg">
                          <span>Dấu hiệu nhận biết thì: <strong>{q.signalWords}</strong> ({q.tenseName})</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Explanation Toggle & Content */}
                  <div className="pt-2 border-t border-gray-100 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        onClick={() => toggleExpand(q.id)}
                        className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
                      >
                        {isExpanded ? (
                          <>
                            <ChevronUp className="w-4 h-4" /> Thu gọn lời giải
                          </>
                        ) : (
                          <>
                            <ChevronDown className="w-4 h-4" /> Xem giải thích chi tiết
                          </>
                        )}
                      </button>

                      {/* Ask AI Tutor for <= 60s Step-by-step Fix & Interactive Video (<60s WordForm / <90s Rewrite) */}
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenVideoExplanation(q)}
                          className={`text-xs font-black px-3 py-1.5 rounded-xl border flex items-center gap-1.5 transition-colors shadow-2xs ${
                            detectVideoModeForQuestion(q) === 'sentence_rewrite'
                              ? 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-600'
                              : 'bg-teal-600 hover:bg-teal-700 text-white border-teal-600'
                          }`}
                        >
                          <Video className="w-3.5 h-3.5" />
                          <span>
                            {detectVideoModeForQuestion(q) === 'sentence_rewrite'
                              ? 'Video Viết câu & Chú thích (≤ 90s)'
                              : q.questionType === 'word_form'
                              ? 'Video giảng Word Form (≤ 60s)'
                              : 'Video ví dụ Song ngữ (≤ 60s)'}
                          </span>
                        </button>

                        {isSpeakingThis ? (
                          <button
                            type="button"
                            onClick={handleStopSpeech}
                            className="text-xs font-black text-white bg-rose-600 hover:bg-rose-700 px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition-colors"
                          >
                            <Square className="w-3.5 h-3.5" />
                            <span>Dừng giảng ({questionTimerLeft}s / ≤ 60s)</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => requestAiDeepExplanation(q, true, isCorrect)}
                            disabled={isLoadingExpl}
                            className="text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-xl border border-emerald-200 flex items-center gap-1.5 transition-colors disabled:opacity-50"
                          >
                            <Play className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Nghe AI giảng (≤ 60s)</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => requestAiDeepExplanation(q, false, isCorrect)}
                          disabled={isLoadingExpl}
                          className="text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 px-3 py-1.5 rounded-xl border border-purple-200 flex items-center gap-1.5 transition-colors disabled:opacity-50"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                          <span>
                            {isLoadingExpl ? 'AI đang soạn (≤ 60s)...' : isCorrect ? 'AI Củng Cố Câu Này (≤ 60s)' : 'AI Hướng Dẫn Sửa Câu Này (≤ 60s)'}
                          </span>
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="p-4 rounded-xl bg-white border border-gray-200 text-xs space-y-3">
                        {/* Uninterrupted Admin Circle Guide & AI Teacher Wrong-Question Repair */}
                        {mistakeGuide && (
                          <div className="space-y-3">
                            <div className="p-4 rounded-xl bg-amber-50/90 border-2 border-amber-300 space-y-2">
                              <div className="font-black text-amber-950 flex flex-wrap items-center justify-between gap-2">
                                <span>
                                  ⭕ Hướng Dẫn Khoanh Tròn Admin (Liên Mạch — Không Ngắt Quãng)
                                </span>
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-200 text-amber-950 font-black">
                                  Sửa đúng câu #{originalIdx}
                                </span>
                              </div>
                              <div className="text-rose-800 font-bold bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                                Chẩn đoán lỗi của bạn: {mistakeGuide.specificDiagnosis}
                              </div>
                              <div className="space-y-1.5 text-slate-800 leading-relaxed pl-2 border-l-4 border-amber-400">
                                {mistakeGuide.adminContinuousSteps.map((stepText, sIdx) => (
                                  <p key={sIdx} className="font-medium">
                                    {stepText}
                                  </p>
                                ))}
                              </div>
                            </div>

                            {/* Giáo viên AI tương tác sửa câu sai ngay trong đề */}
                            <div className="p-4 rounded-xl bg-indigo-50/90 border border-indigo-200 space-y-2.5">
                              <div className="font-black text-indigo-950 flex items-center gap-1.5">
                                <Brain className="w-4 h-4 text-indigo-600" />
                                <span>Giáo Viên AI Hướng Dẫn Sửa Câu Sai Trong Đề</span>
                              </div>
                              <p className="text-indigo-900 font-semibold leading-relaxed">
                                {mistakeGuide.aiTeacherPromptQuestion}
                              </p>
                              <div className="flex flex-col sm:flex-row gap-2">
                                <input
                                  type="text"
                                  value={repairVal}
                                  onChange={(e) =>
                                    setRepairAttempts((prev) => ({
                                      ...prev,
                                      [q.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Gõ lại đáp án đúng để tự sửa câu này..."
                                  className="flex-1 px-3 py-2 rounded-lg bg-white border border-indigo-300 text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                />
                                <button
                                  type="button"
                                  onClick={handleCheckRepair}
                                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-black flex items-center justify-center gap-1.5 shrink-0"
                                >
                                  <PencilLine className="w-3.5 h-3.5" />
                                  <span>Kiểm tra sửa câu</span>
                                </button>
                              </div>
                              {repairRes && (
                                <div
                                  className={`px-3 py-2 rounded-lg font-bold border ${
                                    repairRes.status === 'correct'
                                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                                      : 'bg-rose-50 border-rose-300 text-rose-900'
                                  }`}
                                >
                                  {repairRes.message}
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        <div className="font-bold text-indigo-950 flex items-center gap-1.5">
                          <span>Lời giải chi tiết (Tiếng Việt):</span>
                        </div>
                        <p className="text-gray-700 leading-relaxed whitespace-pre-line">{q.explanationVi}</p>

                        {q.explanationEn && (
                          <div className="pt-2 border-t border-gray-100 text-gray-600 italic">
                            <span className="font-semibold not-italic text-gray-800">English note: </span>
                            {q.explanationEn}
                          </div>
                        )}

                        {/* AI <=60s Coach Output if requested */}
                        {aiLesson && (
                          <div className="mt-3 p-4 rounded-xl bg-gradient-to-br from-purple-50 via-white to-emerald-50 border border-purple-200 text-purple-950 space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="font-extrabold text-xs flex items-center gap-1.5 text-purple-900">
                                <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                                <span>{aiLesson.headline}</span>
                              </div>
                              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-black text-[10px]">
                                ⏱ Thời lượng ~{aiLesson.estimatedSeconds}s (≤ 60s)
                              </span>
                            </div>

                            <div className="space-y-1.5 text-xs leading-relaxed">
                              <div className={`p-2.5 rounded-lg border ${aiLesson.isCorrect ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'}`}>
                                <strong>{aiLesson.isCorrect ? '1. Đánh giá:' : '1. Bắt bệnh chỗ sai:'}</strong> {aiLesson.diagnosis}
                              </div>
                              <div className="p-2.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-950 whitespace-pre-line">
                                <strong>2. Cách sửa & Công thức:</strong> {aiLesson.fixRule}
                              </div>
                              <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900">
                                <strong>3. Mẹo làm lại 5 giây:</strong> {aiLesson.quickTip}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* <= 60s AI Coach Modal for All Wrong Questions */}
      {isCoachModalOpen && wrongQuestions.length > 0 && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-indigo-100 overflow-hidden">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-emerald-800 via-teal-800 to-indigo-900 text-white p-5 flex items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-amber-300 text-[11px] font-black">
                  <Timer className="w-3.5 h-3.5" />
                  <span>BÀI GIẢNG AI TỐI ĐA 60 GIÂY • CÒN {coachSecondsLeft}s</span>
                </div>
                <h3 className="text-base sm:text-lg font-black">
                  AI Hướng Dẫn Sửa {wrongQuestions.length} Chỗ Sai (Không Quá 60s)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  handleStopSpeech();
                  setIsCoachModalOpen(false);
                }}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 60s Countdown Progress Bar */}
            <div className="w-full h-2 bg-emerald-100">
              <div
                className="h-full bg-emerald-500 transition-all duration-500"
                style={{ width: `${Math.max(0, Math.min(100, (coachSecondsLeft / 60) * 100))}%` }}
              />
            </div>

            {/* Audio Controls + Voice Switcher */}
            <div className="px-5 py-3 bg-emerald-50 border-b border-emerald-200 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-emerald-950">
                  {batchCoachScript.summaryIntro}
                </span>
                <button
                  type="button"
                  onClick={isSpeakingCoach ? handleStopSpeech : handleStartBatchCoachAudio}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-2xs transition-colors ${
                    isSpeakingCoach
                      ? 'bg-rose-600 hover:bg-rose-700 text-white'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  }`}
                >
                  {isSpeakingCoach ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isSpeakingCoach ? `Dừng giảng (${coachSecondsLeft}s)` : 'Nghe AI giảng ngay (≤ 60s)'}</span>
                </button>
              </div>
              <VoicePersonaSelector compact />
            </div>

            {/* Scrollable Mistake Breakdown */}
            <div className="p-5 overflow-y-auto space-y-3 flex-1">
              {batchCoachScript.items.map((item, idx) => (
                <div
                  key={`${item.question.id}-${item.index}-${idx}`}
                  className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 text-xs space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-black text-indigo-800">
                      Câu sai #{item.index} • Unit {item.question.unit} ({item.question.topic})
                    </span>
                    <div className="flex items-center gap-2 font-mono">
                      <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-bold line-through">
                        Bạn làm: {item.userAns}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 font-black border border-emerald-300">
                        Sửa đúng: {item.correctAns}
                      </span>
                    </div>
                  </div>
                  <p className="text-slate-700 leading-relaxed">{item.shortFixVi}</p>
                </div>
              ))}
            </div>

            {/* Footer CTA: Làm lại chỉ chỗ sai */}
            <div className="p-4 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  handleStopSpeech();
                  setIsCoachModalOpen(false);
                }}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
              >
                Đóng lại
              </button>
              <button
                type="button"
                onClick={() => {
                  handleStopSpeech();
                  setIsCoachModalOpen(false);
                  onRemediateMistakes(wrongQuestions);
                }}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black flex items-center gap-1.5 shadow-sm"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Làm lại chỉ {wrongQuestions.length} câu sai ngay</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Bilingual Video Lesson Modal (<60s Word Form / <90s Sentence Rewrite) */}
      <LessonVideoModal
        isOpen={videoModalOpen}
        onClose={() => setVideoModalOpen(false)}
        script={activeVideoScript}
        isLoadingAi={isLoadingVideoAi}
      />
    </div>
  );
};
