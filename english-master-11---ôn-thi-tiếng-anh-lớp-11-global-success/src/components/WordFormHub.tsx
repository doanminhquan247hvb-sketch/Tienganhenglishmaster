import React, { useState } from 'react';
import {
  FileText,
  Volume2,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Sparkles,
  Trophy,
  BookOpen,
  RotateCw,
  Search,
  Video,
  Shuffle,
  Headphones,
} from 'lucide-react';
import { BOARD_8_WORDS, WORD_FORM_QUIZ_QUESTIONS } from '../data/wordFormBank';
import { K1173_WORDS, K1173_QUIZ_QUESTIONS } from '../data/k1173WordFormBank';
import {
  GRADE_8_FILTERED_WORDFORM_ENTRIES,
  GRADE_8_K1190_5877_QUESTIONS,
} from '../data/grade8K1190UpgradeBank';
import {
  GRADE_9_12_WORDFORM_ENTRIES,
  GRADE_9_12_WORDFORM_QUESTIONS,
  GradeTaggedWordFormEntry,
} from '../data/grade9And12WordFormBank';
import { WordFormEntry, Question } from '../types';
import { speakEnglish } from '../utils/speech';
import { generateBoard8WordFormExam, generateK1173WordFormExam, generateK1190WordForm60RandomExam, shuffleArray } from '../utils/examEngine';
import { LessonVideoModal } from './LessonVideoModal';
import { VoicePersonaSelector } from './VoicePersonaSelector';
import {
  VideoLessonScript,
  buildVideoScriptFromWordFormEntry,
  buildLocalWordFormVideoScript,
  buildK1183WordForm8QuestionsLectureScript,
  buildStressPronunciationPlural60sVideoScript,
  buildHowToLearnWithAI60sVideoScript,
  enhanceVideoScriptWithAI,
} from '../utils/videoLessonBuilder';

interface WordFormHubProps {
  onStartWordFormExam?: (questions: Question[], customTitle?: string, examCode?: string) => void;
  onStartK1183Exam?: () => void;
  onOpenPuzzle6x6?: () => void;
  onOpenWordExport?: () => void;
}

type G8FilterChip = 'all' | 'unit1' | 'unit2' | 'unit6' | 'unit10' | 'commune' | 'culture' | 'ethnicity' | 'populate';
type G912FilterChip = 'all' | 'grade9' | 'grade12';
type WordSetMode = 'lop_9_12' | 'lop_8_u12610' | 'k1173' | 'giua_ki_1';

function resolveCorrectOptionKey(q: Question): string {
  const raw = String(q.correctAnswer || '').trim();
  if (/^[A-D]$/i.test(raw)) return raw.toUpperCase();
  const expectedNorm = String(q.expectedTextAnswer || raw).trim().toLowerCase();
  const idx = (q.options || []).findIndex(
    (opt) => opt.replace(/^[A-D]\.\s*/i, '').trim().toLowerCase() === expectedNorm
  );
  return idx >= 0 ? ['A', 'B', 'C', 'D'][idx] : raw;
}

export const WordFormHub: React.FC<WordFormHubProps> = ({
  onStartWordFormExam,
  onStartK1183Exam,
  onOpenPuzzle6x6,
  onOpenWordExport,
}) => {
  const [wordSetMode, setWordSetMode] = useState<WordSetMode>('lop_9_12');
  const [g8FilterChip, setG8FilterChip] = useState<G8FilterChip>('all');
  const [g912FilterChip, setG912FilterChip] = useState<G912FilterChip>('all');
  const [activeSubTab, setActiveSubTab] = useState<'table' | 'quiz' | 'rules'>('table');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Quiz State for practice
  const [userAnswers, setUserAnswers] = useState<{ [qId: string]: string }>({});
  const [showResults, setShowResults] = useState<boolean>(false);
  const [shuffledQuizQuestions, setShuffledQuizQuestions] = useState<Question[]>(() =>
    GRADE_9_12_WORDFORM_QUESTIONS
  );
  const [videoModalOpen, setVideoModalOpen] = useState<boolean>(false);
  const [activeVideoScript, setActiveVideoScript] = useState<VideoLessonScript | null>(null);
  const [isLoadingVideoAi, setIsLoadingVideoAi] = useState<boolean>(false);

  const activeWordList: WordFormEntry[] =
    wordSetMode === 'lop_9_12'
      ? GRADE_9_12_WORDFORM_ENTRIES.filter((entry) =>
          g912FilterChip === 'all'
            ? true
            : g912FilterChip === 'grade9'
            ? entry.gradeTag === 9
            : entry.gradeTag === 12
        )
      : wordSetMode === 'giua_ki_1'
      ? BOARD_8_WORDS
      : wordSetMode === 'k1173'
      ? K1173_WORDS
      : GRADE_8_FILTERED_WORDFORM_ENTRIES.filter((entry) =>
          g8FilterChip === 'all' ? true : entry.filterTags.includes(g8FilterChip)
        );
  const activeQuizQuestions = shuffledQuizQuestions;

  const filteredWords = activeWordList.filter(
    (w) =>
      w.baseWord.toLowerCase().includes(searchQuery.toLowerCase()) ||
      w.vietnameseMeaning.toLowerCase().includes(searchQuery.toLowerCase()) ||
      w.noun.words.some((n) => n.toLowerCase().includes(searchQuery.toLowerCase())) ||
      w.adjective.words.some((a) => a.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const handleSelectAnswer = (qId: string, optionKey: string) => {
    setUserAnswers((prev) => ({ ...prev, [qId]: optionKey }));
  };

  const calculateQuizScore = () => {
    let correct = 0;
    activeQuizQuestions.forEach((q) => {
      if (userAnswers[q.id] === resolveCorrectOptionKey(q)) correct++;
    });
    return correct;
  };

  const handleStartExamWithCount = (
    count: 5 | 7 | 10 | 12 | 16 | 60,
    gradeFilter?: 9 | 12
  ) => {
    if (onStartWordFormExam) {
      if (count === 60) {
        const exam = generateK1190WordForm60RandomExam();
        onStartWordFormExam(exam.questions, exam.title, 'K1190');
      } else if (wordSetMode === 'lop_9_12') {
        const pool = gradeFilter
          ? GRADE_9_12_WORDFORM_QUESTIONS.filter((q) => q.grade === gradeFilter)
          : GRADE_9_12_WORDFORM_QUESTIONS;
        const picked = shuffleArray(pool).slice(0, Math.min(count, pool.length));
        onStartWordFormExam(
          picked,
          gradeFilter
            ? `Lớp ${gradeFilter}: ${picked.length} Câu Word Form Trọng Tâm (Global Success)`
            : 'Word Form Lớp 9 + 12: 10 Câu Trọng Tâm Mới (5 Lớp 9 + 5 Lớp 12)',
          gradeFilter ? `WF-G${gradeFilter}-5` : 'WF-9-12'
        );
      } else if (wordSetMode === 'lop_8_u12610') {
        const wfPool = GRADE_8_K1190_5877_QUESTIONS.filter((q) => q.questionType === 'word_form');
        const picked = shuffleArray(wfPool).slice(0, Math.min(count, wfPool.length));
        onStartWordFormExam(
          picked,
          `Lớp 8: Word Form Unit 1,2,6,10 & commune, culture, ethnicity, populate (${picked.length} câu)`,
          'K1190.5877-WF8'
        );
      } else if (wordSetMode === 'k1173') {
        const exam = generateK1173WordFormExam();
        onStartWordFormExam(exam.questions, exam.title, 'K1173');
      } else {
        const exam = generateBoard8WordFormExam(count === 16 ? 12 : count);
        onStartWordFormExam(exam.questions, exam.title, exam.examCode);
      }
    }
  };

  const handleSwitchG912Filter = (chip: G912FilterChip) => {
    setG912FilterChip(chip);
    setUserAnswers({});
    setShowResults(false);
    const filteredQ =
      chip === 'all'
        ? GRADE_9_12_WORDFORM_QUESTIONS
        : GRADE_9_12_WORDFORM_QUESTIONS.filter((q) =>
            chip === 'grade9' ? q.grade === 9 : q.grade === 12
          );
    setShuffledQuizQuestions(filteredQ);
  };

  const handleSwitchWordSet = (mode: WordSetMode) => {
    setWordSetMode(mode);
    setUserAnswers({});
    setShowResults(false);
    setSearchQuery('');
    setShuffledQuizQuestions(
      mode === 'lop_9_12'
        ? GRADE_9_12_WORDFORM_QUESTIONS.filter((q) =>
            g912FilterChip === 'all'
              ? true
              : g912FilterChip === 'grade9'
              ? q.grade === 9
              : q.grade === 12
          )
        : shuffleArray(
            mode === 'giua_ki_1'
              ? WORD_FORM_QUIZ_QUESTIONS
              : mode === 'k1173'
              ? K1173_QUIZ_QUESTIONS
              : GRADE_8_K1190_5877_QUESTIONS.filter((q) => q.options && q.options.length > 0)
          )
    );
  };

  const handleOpenEntryVideo = (entry: WordFormEntry) => {
    const script = buildVideoScriptFromWordFormEntry(entry);
    setActiveVideoScript(script);
    setIsLoadingVideoAi(false);
    setVideoModalOpen(true);
  };

  const handleOpenQuizQuestionVideo = async (q: Question) => {
    const localScript = buildLocalWordFormVideoScript(q, userAnswers[q.id]);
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

  const handleOpenK1183WordForm120s = () => {
    const script = buildK1183WordForm8QuestionsLectureScript();
    setActiveVideoScript(script);
    setIsLoadingVideoAi(false);
    setVideoModalOpen(true);
  };

  const handleOpenStressPlural60s = () => {
    setActiveVideoScript(buildStressPronunciationPlural60sVideoScript());
    setIsLoadingVideoAi(false);
    setVideoModalOpen(true);
  };

  const handleOpenAi60s = () => {
    setActiveVideoScript(buildHowToLearnWithAI60sVideoScript());
    setIsLoadingVideoAi(false);
    setVideoModalOpen(true);
  };

  return (
    <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8 space-y-6">
      {/* Top Dataset Switcher: Lớp 9+12 vs Lớp 8 vs K1173 vs Giữa Kì I */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-indigo-100 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleSwitchWordSet('lop_9_12')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer ${
              wordSetMode === 'lop_9_12'
                ? 'bg-gradient-to-r from-violet-700 to-indigo-700 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <span>Lớp 9 + 12 (10 Câu Word Form Mới)</span>
            <span className="px-1.5 py-0.5 rounded bg-amber-300 text-amber-950 text-[10px] font-black">
              Mới
            </span>
          </button>
          <button
            type="button"
            onClick={() => handleSwitchWordSet('lop_8_u12610')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer ${
              wordSetMode === 'lop_8_u12610'
                ? 'bg-blue-700 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <span>Lớp 8: Unit 1, 2, 6, 10 &amp; commune, culture, ethnicity, populate</span>
            <span className="px-1.5 py-0.5 rounded bg-amber-300 text-amber-950 text-[10px] font-black">
              Lớp 8 • 3.0
            </span>
          </button>
          <button
            type="button"
            onClick={() => handleSwitchWordSet('k1173')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer ${
              wordSetMode === 'k1173'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <span>Lớp 11 K1173 (7 Nhóm Từ Mới • Unit 4)</span>
          </button>
          <button
            type="button"
            onClick={() => handleSwitchWordSet('giua_ki_1')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer ${
              wordSetMode === 'giua_ki_1'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <span>Giữa Kì I (8 Từ Trọng Tâm)</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenWordExport && (
            <button
              type="button"
              onClick={onOpenWordExport}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-xs transition-all flex items-center gap-1.5"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Tạo &amp; In Word (.docx)</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleOpenAi60s}
            className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-black text-xs shadow-xs transition-all flex items-center gap-1.5"
          >
            <Video className="w-3.5 h-3.5" />
            <span>Dạy Cách Học AI (≤ 60s)</span>
          </button>
          <button
            type="button"
            onClick={handleOpenStressPlural60s}
            className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-black text-xs shadow-xs transition-all flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Nhấn Âm &amp; Số Nhiều -s/-es (≤ 60s)</span>
          </button>
          <button
            type="button"
            onClick={handleOpenK1183WordForm120s}
            className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-black text-xs shadow-xs transition-all flex items-center gap-1.5"
            title="Nghe giảng trọn bộ 8 câu Word Form K1183 kèm câu ví dụ trong vòng 120 giây"
          >
            <Headphones className="w-3.5 h-3.5 text-amber-300" />
            <span>Nghe giảng 8 câu WF K1183 (≤ 120s)</span>
          </button>
          {onStartK1183Exam && (
            <button
              type="button"
              onClick={onStartK1183Exam}
              className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-amber-950 font-black text-xs shadow-xs transition-all"
            >
              Vào Kiểm Tra K1183 (20 câu)
            </button>
          )}
          {onOpenPuzzle6x6 && (
            <button
              type="button"
              onClick={onOpenPuzzle6x6}
              className="px-3.5 py-2 rounded-xl bg-purple-100 hover:bg-purple-200 text-purple-900 font-bold text-xs transition-all"
            >
              Sắp Xếp Hình 6x6
            </button>
          )}
        </div>
      </div>

      {/* Lọc Lớp 9 / Lớp 12 Filter Bar */}
      {wordSetMode === 'lop_9_12' && (
        <div className="bg-white p-3.5 rounded-2xl border border-violet-200 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="font-black text-violet-900 mr-1">Lọc theo khối lớp (Global Success):</span>
          {([
            { id: 'all' as const, label: 'Tất cả 10 từ (Lớp 9 + 12)' },
            { id: 'grade9' as const, label: 'Chỉ Lớp 9 (5 từ • Unit 1, 2, 4, 7, 12)' },
            { id: 'grade12' as const, label: 'Chỉ Lớp 12 (5 từ • Unit 1, 2, 4, 6, 10)' },
          ]).map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => handleSwitchG912Filter(chip.id)}
              className={`px-3 py-1.5 rounded-lg font-bold border transition-colors cursor-pointer ${
                g912FilterChip === chip.id
                  ? 'bg-violet-700 text-white border-violet-700'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-violet-300'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>
      )}

      {/* Lọc Ý Lớp 8 Filter Bar */}
      {wordSetMode === 'lop_8_u12610' && (
        <div className="bg-white p-3.5 rounded-2xl border border-blue-200 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="font-black text-blue-900 mr-1">Lọc ý Word Form Lớp 8:</span>
          {([
            { id: 'all' as const, label: 'Tất cả (12 họ từ)' },
            { id: 'unit1' as const, label: 'Unit 1' },
            { id: 'unit2' as const, label: 'Unit 2' },
            { id: 'unit6' as const, label: 'Unit 6' },
            { id: 'unit10' as const, label: 'Unit 10' },
            { id: 'commune' as const, label: 'commune' },
            { id: 'culture' as const, label: 'culture' },
            { id: 'ethnicity' as const, label: 'ethnicity' },
            { id: 'populate' as const, label: 'populate' },
          ]).map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setG8FilterChip(chip.id)}
              className={`px-3 py-1.5 rounded-lg font-bold border transition-colors ${
                g8FilterChip === chip.id
                  ? 'bg-blue-700 text-white border-blue-700'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-blue-300'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>
      )}

      {/* Voice Selector: Người Việt hỗ trợ + Giọng Tiếng Anh */}
      <VoicePersonaSelector compact />

      {/* Top Banner with Classroom Reference */}
      <div
        className={`rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden ${
          wordSetMode === 'lop_9_12'
            ? 'bg-gradient-to-br from-violet-950 via-indigo-950 to-slate-900'
            : wordSetMode === 'lop_8_u12610'
            ? 'bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-900'
            : wordSetMode === 'k1173'
            ? 'bg-gradient-to-br from-emerald-950 via-teal-900 to-slate-900'
            : 'bg-gradient-to-br from-indigo-950 via-slate-900 to-indigo-900'
        }`}
      >
        <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-amber-300 text-xs font-bold border border-white/15">
              <Sparkles className="w-4 h-4" />
              {wordSetMode === 'lop_9_12'
                ? 'Word Form Lớp 9 + Lớp 12 • Global Success (10 Câu Mới)'
                : wordSetMode === 'lop_8_u12610'
                ? 'Word Form Lớp 8 • Unit 1–12 & Từ Gốc Trọng Tâm (Phiên bản 3.0)'
                : wordSetMode === 'k1173'
                ? 'Word Form K1173 • Unit 4 ASEAN (Phiên bản 3.0)'
                : 'Word Form Giữa Kì I • 8 Từ Trên Bảng (Phiên bản 3.0)'}
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              {wordSetMode === 'lop_9_12'
                ? '10 Câu Word Form Trọng Tâm: Lớp 9 + Lớp 12'
                : wordSetMode === 'lop_8_u12610'
                ? 'Lọc Ý Word Form Lớp 8: Unit 1, 2, 6, 10 & commune, culture, ethnicity, populate'
                : wordSetMode === 'k1173'
                ? 'Bộ Từ Mới Word Form K1173 (Unit 4)'
                : 'Giữa Kì I: 8 Từ Word Form Trọng Tâm'}
            </h1>
            <p className="text-indigo-100 text-xs sm:text-sm leading-relaxed">
              {wordSetMode === 'lop_9_12' ? (
                <>
                  Luyện tập &amp; thi thử trọn bộ 10 dạng Word Form Global Success mới nhất:{' '}
                  <strong className="text-amber-300">
                    Lớp 9 (craft, congest, preserve, explore, profession)
                  </strong>{' '}
                  &amp;{' '}
                  <strong className="text-emerald-300">
                    Lớp 12 (admire, integrate, modern, innovate, persevere)
                  </strong>
                  .
                </>
              ) : wordSetMode === 'lop_8_u12610' ? (
                <>
                  Tổng hợp đầy đủ 4 dạng Danh - Động - Tính - Trạng, phiên âm nhấn âm và số nhiều -s/-es cho{' '}
                  <strong className="text-white">
                    commune, culture, ethnicity, populate
                  </strong>{' '}
                  cùng từ vựng Word Form trọng tâm <strong className="text-amber-300">Unit 1, Unit 2, Unit 6 và Unit 10</strong>.
                </>
              ) : wordSetMode === 'k1173' ? (
                <>
                  Hệ thống hóa 7 họ từ vựng chép trên vở chuẩn Unit 4 ASEAN:{' '}
                  <strong className="text-white">
                    apply for / application form / applicant, contribute, volunteer, promote, qualify (qualification / quality / unqualified), select, participate
                  </strong>
                  .
                </>
              ) : (
                <>
                  Hệ thống hóa đầy đủ 4 dạng từ (Noun, Verb, Adjective, Adverb) của 8 từ Giữa Kì I trên bảng:{' '}
                  <strong className="text-white">
                    exhibition, efficient, sustain, renewable, interact, security, organize, advantage
                  </strong>
                  .
                </>
              )}
            </p>

            {/* Quick Exam Launcher Buttons */}
            <div className="pt-2 flex flex-wrap items-center gap-2">
              {wordSetMode === 'lop_9_12' ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleStartExamWithCount(10)}
                    className="px-4 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs transition-all shadow-sm cursor-pointer"
                  >
                    Làm Đề 10 Câu Word Form (Lớp 9 + 12)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartExamWithCount(5, 9)}
                    className="px-3.5 py-1.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs transition-all shadow-sm cursor-pointer"
                  >
                    Chỉ Lớp 9 (5 câu)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartExamWithCount(5, 12)}
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs transition-all shadow-sm cursor-pointer"
                  >
                    Chỉ Lớp 12 (5 câu)
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSubTab('quiz')}
                    className="px-3.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs border border-white/20 transition-all cursor-pointer"
                  >
                    Làm Trắc Nghiệm Nhanh Ngay (10 câu)
                  </button>
                </>
              ) : wordSetMode === 'lop_8_u12610' ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleStartExamWithCount(60)}
                    className="px-4 py-1.5 rounded-xl bg-teal-400 hover:bg-teal-300 text-slate-950 font-black text-xs transition-all shadow-sm flex items-center gap-1.5"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    <span>K1190: Trộn Đủ 60 Câu WF (commune, culture, ethnicity, population)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartExamWithCount(16)}
                    className="px-4 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs transition-all shadow-sm"
                  >
                    Làm Đề Ngẫu Nhiên 16 Câu WF Lớp 8
                  </button>
                  {onOpenWordExport && (
                    <button
                      type="button"
                      onClick={onOpenWordExport}
                      className="px-4 py-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs transition-all shadow-sm"
                    >
                      Mở Bản Word (.docx) &amp; Đề Ngẫu Nhiên
                    </button>
                  )}
                </>
              ) : wordSetMode === 'giua_ki_1' ? (
                <>
                  <span className="text-xs font-bold text-amber-300">
                    Thi Word Form Giữa Kì I (chọn số câu):
                  </span>
                  {[5, 7, 10, 12].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => handleStartExamWithCount(cnt as 5 | 7 | 10 | 12)}
                      className="px-3 py-1 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs transition-all shadow-sm hover:scale-105"
                    >
                      {cnt} câu
                    </button>
                  ))}
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => handleStartExamWithCount(7)}
                    className="px-4 py-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs transition-all shadow-sm"
                  >
                    Luyện 7 câu K1173 ngay
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenK1183WordForm120s}
                    className="px-4 py-1.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs transition-all shadow-sm flex items-center gap-1.5"
                  >
                    <Headphones className="w-3.5 h-3.5" />
                    <span>Nghe giảng 8 câu Word Form K1183 (≤ 120s)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartExamWithCount(60)}
                    className="px-4 py-1.5 rounded-xl bg-teal-300 hover:bg-teal-200 text-slate-950 font-black text-xs transition-all shadow-sm flex items-center gap-1.5"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    <span>K1190: Trộn Đủ 60 Câu WF (commune, culture, ethnicity, population)</span>
                  </button>
                  {onStartK1183Exam && (
                    <button
                      type="button"
                      onClick={onStartK1183Exam}
                      className="px-4 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs transition-all shadow-sm"
                    >
                      Làm Đổi Đề K1183 (Unit 4 • 20 câu)
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 pb-3">
        <button
          onClick={() => setActiveSubTab('table')}
          className={`py-2 px-4 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeSubTab === 'table'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>
            {wordSetMode === 'lop_9_12'
              ? `Bảng Word Form Lớp 9 + 12 (${activeWordList.length} họ từ)`
              : wordSetMode === 'lop_8_u12610'
              ? `Bảng Word Form Lớp 8 (${activeWordList.length} họ từ đang lọc)`
              : wordSetMode === 'k1173'
              ? `Bảng Từ Mới K1173 (${K1173_WORDS.length} nhóm từ)`
              : 'Bảng Giữa Kì I (8 Từ)'}
          </span>
        </button>

        <button
          onClick={() => setActiveSubTab('quiz')}
          className={`py-2 px-4 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeSubTab === 'quiz'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'
          }`}
        >
          <Trophy className="w-4 h-4" />
          <span>
            Kiểm Tra Nhanh ({activeQuizQuestions.length} câu)
          </span>
        </button>

        <button
          onClick={() => setActiveSubTab('rules')}
          className={`py-2 px-4 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeSubTab === 'rules'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Mẹo Nhận Biết Vị Trí Từ Trong Câu</span>
        </button>
      </div>

      {/* SUB-TAB 1: BẢNG TỪ CHI TIẾT */}
      {activeSubTab === 'table' && (
        <div className="space-y-6">
          {/* Search bar */}
          <div className="flex items-center justify-between gap-4">
            <div className="relative w-full max-w-md">
              <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
              <input
                type="text"
                placeholder="Tìm kiếm từ hoặc nghĩa tiếng Việt..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 rounded-xl border border-gray-200 text-xs focus:ring-2 focus:ring-indigo-500 font-medium"
              />
            </div>
            <span className="text-xs text-gray-500 hidden sm:inline">
              Hiển thị {filteredWords.length} / {activeWordList.length} nhóm từ
            </span>
          </div>

          {/* Cards for the 8 words */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredWords.map((item) => (
              <div
                key={item.id}
                className="bg-white rounded-3xl border border-gray-200 hover:border-indigo-300 p-6 shadow-xs space-y-4 transition-all"
              >
                {/* Header of Word Card */}
                <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-700 font-black text-xs flex items-center justify-center shrink-0">
                      #{item.boardOrder}
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-black text-gray-900 tracking-tight">
                          {item.baseWord}
                        </h3>
                        {'gradeTag' in item && (
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                              (item as GradeTaggedWordFormEntry).gradeTag === 9
                                ? 'bg-cyan-100 text-cyan-900'
                                : 'bg-violet-100 text-violet-900'
                            }`}
                          >
                            {(item as GradeTaggedWordFormEntry).unitTitle}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-indigo-600 font-medium">
                        {item.vietnameseMeaning}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleOpenEntryVideo(item)}
                      className="px-2.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-black flex items-center gap-1 shadow-2xs transition-colors"
                      title="Xem video giải thích Word Form dưới 60s (Song ngữ Việt - Anh)"
                    >
                      <Video className="w-3.5 h-3.5" />
                      <span>Video ≤ 60s</span>
                    </button>
                    <button
                      onClick={() => speakEnglish(item.baseWord)}
                      className="p-2 rounded-xl text-indigo-600 hover:bg-indigo-50 transition-colors"
                      title="Nghe phát âm"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* 4 Parts of Speech Grid */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {/* Noun */}
                  <div className="p-3 rounded-2xl bg-indigo-50/60 border border-indigo-100 space-y-1">
                    <span className="text-[10px] font-black text-indigo-700 uppercase tracking-wider block">
                      Danh từ (Noun)
                    </span>
                    <div className="font-bold text-gray-900">
                      {item.noun.words.join(', ')}
                    </div>
                    <div className="text-[11px] text-gray-500 line-clamp-1">
                      {item.noun.meaningVi}
                    </div>
                  </div>

                  {/* Verb */}
                  <div className="p-3 rounded-2xl bg-purple-50/60 border border-purple-100 space-y-1">
                    <span className="text-[10px] font-black text-purple-700 uppercase tracking-wider block">
                      Động từ (Verb)
                    </span>
                    <div className="font-bold text-gray-900">
                      {item.verb.words.join(', ')}
                    </div>
                    <div className="text-[11px] text-gray-500 line-clamp-1">
                      {item.verb.meaningVi}
                    </div>
                  </div>

                  {/* Adjective */}
                  <div className="p-3 rounded-2xl bg-emerald-50/60 border border-emerald-100 space-y-1">
                    <span className="text-[10px] font-black text-emerald-700 uppercase tracking-wider block">
                      Tính từ (Adj)
                    </span>
                    <div className="font-bold text-gray-900">
                      {item.adjective.words.join(', ')}
                    </div>
                    <div className="text-[11px] text-gray-500 line-clamp-1">
                      {item.adjective.meaningVi}
                    </div>
                  </div>

                  {/* Adverb */}
                  <div className="p-3 rounded-2xl bg-amber-50/60 border border-amber-100 space-y-1">
                    <span className="text-[10px] font-black text-amber-700 uppercase tracking-wider block">
                      Trạng từ (Adv)
                    </span>
                    <div className="font-bold text-gray-900">
                      {item.adverb.words.join(', ')}
                    </div>
                    <div className="text-[11px] text-gray-500 line-clamp-1">
                      {item.adverb.meaningVi}
                    </div>
                  </div>
                </div>

                {/* Example sentence */}
                <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-100 space-y-1 text-xs">
                  <div className="text-[11px] font-bold text-gray-700">Ví dụ chuẩn ngữ cảnh:</div>
                  <div className="italic text-gray-800">"{item.sampleSentence}"</div>
                  <div className="text-[11px] text-indigo-700 font-semibold pt-1">
                    Cụm từ hay gặp: {item.collocations.join(' • ')}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: BÀI TẬP KIỂM TRA WORD FORM */}
      {activeSubTab === 'quiz' && (
        <div className="bg-white rounded-3xl border border-gray-200 p-6 sm:p-8 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 pb-4">
            <div>
              <h3 className="text-base font-extrabold text-gray-900">
                {wordSetMode === 'lop_9_12'
                  ? `Luyện Tập 10 Câu Word Form Dạng Lớp 9 + 12 (${activeQuizQuestions.length} câu)`
                  : wordSetMode === 'lop_8_u12610'
                  ? `Luyện Tập Nhanh Word Form Lớp 8 (${activeQuizQuestions.length} câu)`
                  : wordSetMode === 'k1173'
                  ? `Luyện Tập Nhanh K1173: ${activeQuizQuestions.length} Câu Từ Mới Unit 4`
                  : `Luyện Tập Word Form Giữa Kì I: ${activeQuizQuestions.length} Câu Từ 8 Từ Trên Bảng`}
              </h3>
              <p className="text-xs text-gray-500">
                {wordSetMode === 'lop_9_12'
                  ? '5 câu chuẩn dạng thi vào 10 (Lớp 9) + 5 câu chuẩn dạng THPT Quốc Gia (Lớp 12) Global Success'
                  : wordSetMode === 'k1173'
                  ? 'Thực hành chuẩn bị trước khi vào bài Kiểm Tra K1183 (tự điền không gợi ý tên từ)'
                  : 'Chọn đáp án đúng A/B/C/D cho mỗi câu và bấm Chấm Điểm Ngay để xem lời giải chi tiết'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setShuffledQuizQuestions((prev) => shuffleArray(prev));
                }}
                className="py-2.5 px-3.5 rounded-xl bg-cyan-50 hover:bg-cyan-100 text-cyan-800 border border-cyan-200 font-extrabold text-xs flex items-center gap-1.5 transition-colors"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>Đảo câu hỏi</span>
              </button>
              <button
                onClick={() => {
                  setShowResults(true);
                }}
                className="py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-xs transition-colors"
              >
                Chấm Điểm Ngay
              </button>
            </div>
          </div>

          {showResults && (
            <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-950 flex items-center justify-between">
              <div className="space-y-1">
                <div className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                  Kết quả bài kiểm tra{' '}
                  {wordSetMode === 'lop_9_12'
                    ? 'Word Form Lớp 9 + 12'
                    : wordSetMode === 'lop_8_u12610'
                    ? 'Word Form Lớp 8'
                    : wordSetMode === 'k1173'
                    ? 'K1173 (Unit 4)'
                    : 'Giữa Kì I (8 từ)'}
                  :
                </div>
                <div className="text-lg font-black text-indigo-900">
                  Đúng {calculateQuizScore()} / {activeQuizQuestions.length} câu ({((calculateQuizScore() / Math.max(1, activeQuizQuestions.length)) * 10).toFixed(2)} / 10 điểm)
                </div>
              </div>
              <button
                onClick={() => {
                  setUserAnswers({});
                  setShowResults(false);
                }}
                className="py-1.5 px-3 rounded-lg bg-white border border-indigo-200 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
              >
                Làm lại
              </button>
            </div>
          )}

          <div className="space-y-6">
            {activeQuizQuestions.map((q, idx) => {
              const selected = userAnswers[q.id];
              const correctKey = resolveCorrectOptionKey(q);
              const isCorrect = selected === correctKey;

              return (
                <div
                  key={`${q.id}-${idx}`}
                  className="p-5 rounded-2xl border border-gray-200 bg-gray-50/40 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-indigo-700 flex items-center gap-2">
                      <span>Câu {idx + 1}: {q.topic}</span>
                      {q.grade && (
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-black ${
                            q.grade === 9
                              ? 'bg-cyan-100 text-cyan-900'
                              : q.grade === 12
                              ? 'bg-violet-100 text-violet-900'
                              : 'bg-slate-200 text-slate-800'
                          }`}
                        >
                          Lớp {q.grade}
                        </span>
                      )}
                    </span>
                    {showResults && (
                      <span className={`font-bold flex items-center gap-1 ${isCorrect ? 'text-green-600' : 'text-red-600'}`}>
                        {isCorrect ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                        {isCorrect
                          ? 'Đúng'
                          : `Sai (Đáp án: ${correctKey}${
                              q.expectedTextAnswer && q.expectedTextAnswer !== correctKey
                                ? ` • ${q.expectedTextAnswer}`
                                : ''
                            })`}
                      </span>
                    )}
                  </div>

                  <p className="text-sm font-semibold text-gray-900 leading-relaxed">
                    {q.question}
                  </p>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs">
                    {q.options.map((opt, i) => {
                      const optKey = ['A', 'B', 'C', 'D'][i];
                      const isChosen = selected === optKey;
                      const isTargetCorrect = correctKey === optKey;

                      let btnStyle = 'border-gray-200 hover:border-indigo-300 bg-white text-gray-800';
                      if (isChosen) {
                        btnStyle = 'border-indigo-600 bg-indigo-600 text-white font-bold';
                      }
                      if (showResults) {
                        if (isTargetCorrect) {
                          btnStyle = 'border-green-500 bg-green-50 text-green-950 font-bold';
                        } else if (isChosen && !isTargetCorrect) {
                          btnStyle = 'border-red-500 bg-red-50 text-red-950 line-through';
                        }
                      }

                      return (
                        <button
                          key={optKey}
                          onClick={() => handleSelectAnswer(q.id, optKey)}
                          className={`p-2.5 rounded-xl border text-left flex items-center gap-2 transition-all ${btnStyle}`}
                        >
                          <span className="font-extrabold">{optKey}.</span>
                          <span>{opt.replace(/^[A-D]\.\s*/, '')}</span>
                        </button>
                      );
                    })}
                  </div>

                  {showResults && (
                    <div className="p-3 rounded-xl bg-white border border-gray-200 text-xs text-gray-700 leading-relaxed flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-indigo-900">Giải thích: </span>
                        {q.explanationVi}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenQuizQuestionVideo(q)}
                        className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-black text-[11px] flex items-center gap-1.5 shrink-0"
                      >
                        <Video className="w-3.5 h-3.5" />
                        <span>Video Word Form ≤ 60s</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SUB-TAB 3: QUY TẮC & MẸO LÀM BÀI WORD FORM */}
      {activeSubTab === 'rules' && (
        <div className="bg-white rounded-3xl border border-gray-200 p-6 sm:p-8 shadow-xs space-y-6">
          <h3 className="text-base font-extrabold text-gray-900">
            Mẹo Xác Định Danh - Động - Tính - Trạng Trong Đề Thi THPT
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs text-gray-700">
            {/* Rule 1: Danh từ */}
            <div className="p-5 rounded-2xl bg-indigo-50/50 border border-indigo-100 space-y-2">
              <h4 className="font-black text-indigo-950 text-sm flex items-center gap-2">
                <span className="w-5 h-5 rounded-md bg-indigo-600 text-white flex items-center justify-center text-xs">
                  N
                </span>
                1. Dấu hiệu cần điền DANH TỪ (Noun)
              </h4>
              <ul className="space-y-1.5 list-disc list-inside leading-relaxed text-gray-800">
                <li>Đứng đầu câu làm chủ ngữ: <strong>[Noun] + Verb...</strong></li>
                <li>Sau mạo từ (a, an, the), từ chỉ định (this, that, these, those), từ chỉ số lượng (many, some).</li>
                <li>Sau tính từ sở hữu: my, your, our, their, his, her, its.</li>
                <li>Sau tính từ: <strong>Adjective + [Noun]</strong> (vd: sustainable energy).</li>
                <li>Sau giới từ: in, on, at, of, with...</li>
                <li>Đuôi danh từ hay gặp: <em>-tion (exhibition), -ity (security), -ment, -ance/ence, -er/or (organizer).</em></li>
              </ul>
            </div>

            {/* Rule 2: Tính từ */}
            <div className="p-5 rounded-2xl bg-emerald-50/50 border border-emerald-100 space-y-2">
              <h4 className="font-black text-emerald-950 text-sm flex items-center gap-2">
                <span className="w-5 h-5 rounded-md bg-emerald-600 text-white flex items-center justify-center text-xs">
                  Adj
                </span>
                2. Dấu hiệu cần điền TÍNH TỪ (Adjective)
              </h4>
              <ul className="space-y-1.5 list-disc list-inside leading-relaxed text-gray-800">
                <li>Đứng trước danh từ để bổ nghĩa: <strong>[Adj] + Noun</strong> (vd: renewable resources).</li>
                <li>Sau động từ to be: <strong>S + be + [Adj]</strong>.</li>
                <li>Sau các động từ nối (Linking verbs): look, seem, feel, taste, smell, become, get.</li>
                <li>Sau trạng từ chỉ mức độ: very, extremely, quite + [Adj].</li>
                <li>Đuôi tính từ hay gặp: <em>-able (renewable, sustainable), -ive (interactive), -ent (efficient), -ous (advantageous).</em></li>
              </ul>
            </div>

            {/* Rule 3: Trạng từ */}
            <div className="p-5 rounded-2xl bg-amber-50/50 border border-amber-100 space-y-2">
              <h4 className="font-black text-amber-950 text-sm flex items-center gap-2">
                <span className="w-5 h-5 rounded-md bg-amber-600 text-white flex items-center justify-center text-xs">
                  Adv
                </span>
                3. Dấu hiệu cần điền TRẠNG TỪ (Adverb)
              </h4>
              <ul className="space-y-1.5 list-disc list-inside leading-relaxed text-gray-800">
                <li>Bổ nghĩa cho động từ thường: <strong>Verb + [Adv]</strong> hoặc <strong>[Adv] + Verb</strong> (vd: run efficiently).</li>
                <li>Bổ nghĩa cho tính từ: <strong>[Adv] + Adj</strong> (vd: highly sustainable).</li>
                <li>Bổ nghĩa cho cả câu (thường đứng đầu câu có dấu phẩy): <strong>[Adv], S + V...</strong></li>
                <li>Đuôi trạng từ phổ biến nhất: <em>Adj + -ly = Adv (efficiently, securely, sustainably).</em></li>
              </ul>
            </div>

            {/* Rule 4: Động từ */}
            <div className="p-5 rounded-2xl bg-purple-50/50 border border-purple-100 space-y-2">
              <h4 className="font-black text-purple-950 text-sm flex items-center gap-2">
                <span className="w-5 h-5 rounded-md bg-purple-600 text-white flex items-center justify-center text-xs">
                  V
                </span>
                4. Dấu hiệu cần điền ĐỘNG TỪ (Verb)
              </h4>
              <ul className="space-y-1.5 list-disc list-inside leading-relaxed text-gray-800">
                <li>Đứng sau chủ ngữ trong câu: <strong>S + [Verb] + O...</strong></li>
                <li>Sau động từ khuyết thiếu (modal verbs): must, can, should, ought to + [V-nguyên thể].</li>
                <li>Sau trợ động từ trong câu phủ định/nghi vấn: don't, doesn't, didn't + [V].</li>
                <li>Sau to-infinitive: to + [V].</li>
                <li>Đuôi động từ hay gặp: <em>-ize/-ise (organize), -ate, -en, -ify.</em></li>
              </ul>
            </div>
          </div>
        </div>
      )}

      <LessonVideoModal
        isOpen={videoModalOpen}
        onClose={() => setVideoModalOpen(false)}
        script={activeVideoScript}
        isLoadingAi={isLoadingVideoAi}
      />
    </div>
  );
};
