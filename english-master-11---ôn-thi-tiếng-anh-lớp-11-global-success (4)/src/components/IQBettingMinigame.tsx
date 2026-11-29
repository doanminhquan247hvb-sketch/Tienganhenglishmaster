import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Zap,
  Flame,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Trophy,
  ShieldAlert,
  ArrowRight,
  Brain,
  Play,
  Music,
  Volume2,
  VolumeX,
  GraduationCap,
} from 'lucide-react';
import { AppGrade, Question, StudentProfile } from '../types';
import { getStoredQuestionBank, saveStudentProfile } from '../services/storage';
import { getEloTier, MAX_ELO } from '../utils/elo';
import { createProceduralStudyAudioUrl, WebAudioStyleId } from '../utils/webAudioMusic';
import { useUiLanguage } from '../utils/i18n';

interface IQBettingMinigameProps {
  profile: StudentProfile;
  onRefreshProfile: () => void;
  activeGrade?: AppGrade;
}

type ArenaGradeFilter = AppGrade | 'all';

const ARENA_MUSIC_PRESETS: Array<{ id: WebAudioStyleId; labelVi: string; labelEn: string }> = [
  { id: 'arena', labelVi: 'Nhạc Đấu Trường Sôi Động', labelEn: 'Arena Beat (Upbeat)' },
  { id: 'piano', labelVi: 'Piano Tốc Độ', labelEn: 'Fast Piano Focus' },
  { id: 'lofi', labelVi: 'Lofi Tập Trung', labelEn: 'Lofi Study Focus' },
];

export const IQBettingMinigame: React.FC<IQBettingMinigameProps> = ({
  profile,
  onRefreshProfile,
  activeGrade = 11,
}) => {
  const { t } = useUiLanguage();
  const [selectedGrade, setSelectedGrade] = useState<ArenaGradeFilter>(activeGrade);
  const [questionsPool, setQuestionsPool] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [score, setScore] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [isAnswered, setIsAnswered] = useState<boolean>(false);
  const [isCorrect, setIsCorrect] = useState<boolean>(false);

  // Game Status: 'idle' (Lobby) | 'playing' | 'won' | 'lost'
  const [gameStatus, setGameStatus] = useState<'idle' | 'playing' | 'won' | 'lost'>('idle');
  const [eloDelta, setEloDelta] = useState<number>(0);

  // Arena Mini-game Music controls (Web Audio WAV, 0 quota)
  const [arenaMusicEnabled, setArenaMusicEnabled] = useState<boolean>(true);
  const [arenaMusicStyle, setArenaMusicStyle] = useState<WebAudioStyleId>('arena');
  const [isArenaMusicPlaying, setIsArenaMusicPlaying] = useState<boolean>(false);
  const [musicVolume, setMusicVolume] = useState<number>(0.45);
  const arenaAudioRef = useRef<HTMLAudioElement | null>(null);
  const generatedMusicUrlsRef = useRef<Record<string, string>>({});

  // Target score to win
  const TARGET_SCORE = 20;

  useEffect(() => {
    if (gameStatus === 'idle') {
      setSelectedGrade(activeGrade);
    }
  }, [activeGrade, gameStatus]);

  const stopArenaMusic = () => {
    if (arenaAudioRef.current) {
      arenaAudioRef.current.pause();
      arenaAudioRef.current.currentTime = 0;
    }
    setIsArenaMusicPlaying(false);
  };

  const playArenaMusic = (styleOverride?: WebAudioStyleId) => {
    const style = styleOverride || arenaMusicStyle;
    if (!generatedMusicUrlsRef.current[style]) {
      const created = createProceduralStudyAudioUrl(`Mini-game Arena ${style}`, style);
      generatedMusicUrlsRef.current[style] = created.audioUrl;
    }
    const url = generatedMusicUrlsRef.current[style];
    if (!arenaAudioRef.current) {
      arenaAudioRef.current = new Audio(url);
    } else if (arenaAudioRef.current.src !== url) {
      arenaAudioRef.current.src = url;
    }
    arenaAudioRef.current.loop = true;
    arenaAudioRef.current.volume = arenaMusicEnabled ? musicVolume : 0;
    arenaAudioRef.current
      .play()
      .then(() => setIsArenaMusicPlaying(true))
      .catch(() => setIsArenaMusicPlaying(false));
  };

  useEffect(() => {
    if (arenaAudioRef.current) {
      arenaAudioRef.current.volume = arenaMusicEnabled ? musicVolume : 0;
      if (!arenaMusicEnabled && isArenaMusicPlaying) {
        arenaAudioRef.current.pause();
        setIsArenaMusicPlaying(false);
      }
    }
  }, [arenaMusicEnabled, musicVolume, isArenaMusicPlaying]);

  useEffect(() => {
    return () => {
      if (arenaAudioRef.current) {
        arenaAudioRef.current.pause();
      }
      Object.values(generatedMusicUrlsRef.current).forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  // Helper to check if a specific option is correct (Handles 'A', 'A. text', 'text' variants perfectly)
  const isOptionCorrect = (opt: string, correctAnswer: string): boolean => {
    if (!opt || !correctAnswer) return false;

    const cleanOpt = opt.trim().toLowerCase();
    const cleanCorrect = correctAnswer.trim().toLowerCase();
    if (cleanOpt === cleanCorrect) return true;

    const optPrefix = opt.trim().substring(0, 1).toUpperCase();
    const correctPrefix = correctAnswer.trim().substring(0, 1).toUpperCase();
    if (['A', 'B', 'C', 'D'].includes(correctPrefix) && cleanCorrect.length <= 2) {
      if (optPrefix === correctPrefix) return true;
    }

    const optTextWithoutLetter = opt.replace(/^[A-D][.\s:)]+/i, '').trim().toLowerCase();
    const correctTextWithoutLetter = correctAnswer.replace(/^[A-D][.\s:)]+/i, '').trim().toLowerCase();

    if (optTextWithoutLetter && correctTextWithoutLetter) {
      if (optTextWithoutLetter === correctTextWithoutLetter) return true;
    }
    if (optTextWithoutLetter === cleanCorrect) return true;
    return false;
  };

  const validMcqCountByGrade = useMemo(() => {
    const rawBank = getStoredQuestionBank();
    const isValidMcq = (q: Question) =>
      Boolean(
        q.question &&
          q.correctAnswer &&
          Array.isArray(q.options) &&
          q.options.length >= 2 &&
          q.options.some((opt) => isOptionCorrect(opt, q.correctAnswer))
      );
    const validAll = rawBank.filter(isValidMcq);
    return {
      all: validAll.length,
      8: validAll.filter((q) => (q.grade || 11) === 8).length,
      9: validAll.filter((q) => (q.grade || 11) === 9).length,
      11: validAll.filter((q) => (q.grade || 11) === 11).length,
      12: validAll.filter((q) => (q.grade || 11) === 12).length,
    };
  }, []);

  // Prepare questions pool filtered by Grade
  const prepareQuestions = (gradeFilter: ArenaGradeFilter) => {
    const rawBank = getStoredQuestionBank();
    const validMcqQuestions = rawBank.filter((q) => {
      if (!q.question || !q.correctAnswer || !Array.isArray(q.options) || q.options.length < 2) {
        return false;
      }
      return q.options.some((opt) => isOptionCorrect(opt, q.correctAnswer));
    });

    const gradeMatched =
      gradeFilter === 'all'
        ? validMcqQuestions
        : validMcqQuestions.filter((q) => (q.grade || 11) === gradeFilter);

    let combined = [...gradeMatched].sort(() => 0.5 - Math.random());

    // If selected grade has fewer than 25 MCQs, pad cleanly from other grades so game never runs out
    if (combined.length < 25) {
      const usedIds = new Set(combined.map((q) => q.id));
      const extras = validMcqQuestions
        .filter((q) => !usedIds.has(q.id))
        .sort(() => 0.5 - Math.random())
        .slice(0, 35 - combined.length);
      combined = [...combined, ...extras];
    }

    setQuestionsPool(combined);
  };

  useEffect(() => {
    prepareQuestions(selectedGrade);
  }, [selectedGrade]);

  // Start round (after choosing grade)
  const handleStartGame = () => {
    prepareQuestions(selectedGrade);
    setCurrentIndex(0);
    setScore(0);
    setStreak(0);
    setSelectedOption(null);
    setIsAnswered(false);
    setIsCorrect(false);
    setEloDelta(0);
    setGameStatus('playing');
    if (arenaMusicEnabled) {
      playArenaMusic();
    }
  };

  const applyEloOutcome = (delta: number, reasonTitle: string, finalScore: number) => {
    const oldElo = profile.elo ?? 1300;
    const newElo = Math.max(0, Math.min(MAX_ELO, oldElo + delta));
    const newTier = getEloTier(newElo);
    const updatedProfile: StudentProfile = {
      ...profile,
      elo: newElo,
      eloHistory: [
        {
          timestamp: Date.now(),
          oldElo,
          newElo,
          delta,
          score: finalScore,
          examTitle: reasonTitle,
          tier: newTier,
        },
        ...(profile.eloHistory || []),
      ],
    };
    saveStudentProfile(updatedProfile);
    onRefreshProfile();
  };

  const handleWinGame = () => {
    stopArenaMusic();
    setGameStatus('won');
    const winReward = 16;
    setEloDelta(winReward);
    const gradeText = selectedGrade === 'all' ? '4 Lớp' : `Lớp ${selectedGrade}`;
    applyEloOutcome(winReward, `Đấu Trường IQ (${gradeText} - Thắng 20 điểm)`, TARGET_SCORE);
  };

  const handleLoseGame = () => {
    stopArenaMusic();
    setGameStatus('lost');
    const lossPenalty = -20;
    setEloDelta(lossPenalty);
    const gradeText = selectedGrade === 'all' ? '4 Lớp' : `Lớp ${selectedGrade}`;
    applyEloOutcome(lossPenalty, `Đấu Trường IQ (${gradeText} - Bỏ cuộc)`, score);
  };

  const currentQuestion = questionsPool[currentIndex];

  const handleSelectOption = (opt: string) => {
    if (isAnswered || gameStatus !== 'playing' || !currentQuestion) return;

    const correct = isOptionCorrect(opt, currentQuestion.correctAnswer);
    setSelectedOption(opt);
    setIsAnswered(true);
    setIsCorrect(correct);

    const nextScore = correct ? score + 1 : Math.max(0, score - 2);
    const nextStreak = correct ? streak + 1 : 0;

    setScore(nextScore);
    setStreak(nextStreak);

    if (nextScore >= TARGET_SCORE) {
      handleWinGame();
    }
  };

  const handleNextQuestion = () => {
    if (currentIndex + 1 >= questionsPool.length) {
      const shuffled = [...questionsPool].sort(() => 0.5 - Math.random());
      setQuestionsPool(shuffled);
      setCurrentIndex(0);
    } else {
      setCurrentIndex((prev) => prev + 1);
    }
    setSelectedOption(null);
    setIsAnswered(false);
    setIsCorrect(false);
  };

  const renderFormattedQuestion = (questionText: string) => {
    if (!questionText) return null;
    const parts = questionText.split(/(_+|\([A-Z\s,/-]+\))/g);

    return (
      <span className="leading-relaxed">
        {parts.map((part, idx) => {
          if (part.startsWith('_')) {
            return (
              <u
                key={idx}
                className="font-black text-indigo-700 bg-indigo-50/80 px-2 py-0.5 rounded border-b-2 border-indigo-600 underline decoration-indigo-600 decoration-2 underline-offset-4 mx-1 inline-block"
              >
                &nbsp;&nbsp;{part}&nbsp;&nbsp;
              </u>
            );
          }
          if (part.startsWith('(') && part.endsWith(')')) {
            return (
              <u
                key={idx}
                className="font-black text-purple-800 bg-purple-100/80 px-2 py-0.5 rounded border border-purple-300 underline decoration-purple-600 decoration-2 underline-offset-2 mx-1 inline-block"
              >
                {part}
              </u>
            );
          }
          return <span key={idx}>{part}</span>;
        })}
      </span>
    );
  };

  const gradeLabel =
    selectedGrade === 'all'
      ? t('Tổng hợp 4 Lớp (8, 9, 11, 12)', 'All 4 Grades (8, 9, 11, 12)')
      : selectedGrade === 9
      ? t('Lớp 9 (Mới)', 'Grade 9 (New)')
      : t(`Lớp ${selectedGrade}`, `Grade ${selectedGrade}`);

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 space-y-6">
      {/* Header Banner Arena */}
      <div className="bg-gradient-to-r from-amber-600 via-purple-700 to-indigo-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <div className="text-xs font-bold text-amber-200 flex items-center gap-2">
            <Flame className="w-4 h-4 text-amber-300" />
            <span>
              {t(
                `Đấu Trường IQ • ${gradeLabel}`,
                `IQ Arena • ${gradeLabel}`
              )}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight">
            {t(
              'Đạt 20 Điểm Nhận Ngay +16 ELO',
              'Reach 20 Points to Win +16 ELO'
            )}
          </h1>
          <p className="text-xs sm:text-sm text-amber-100 leading-relaxed">
            {t(
              'Chọn khối lớp muốn thi đấu và bật nhạc mini-game trước khi bắt đầu. Đúng +1 điểm, Sai -2 điểm (không âm).',
              'Select your grade level and toggle mini-game music before starting. Correct +1 pt, Wrong -2 pts.'
            )}
          </p>
        </div>

        {/* Status Header Cards */}
        {gameStatus === 'playing' ? (
          <div className="flex items-center gap-3 shrink-0 tabular-nums">
            <div className="bg-white/15 backdrop-blur-md px-5 py-3 rounded-2xl text-center border border-white/20">
              <div className="text-[10px] font-bold text-amber-200">
                {t('Điểm hiện tại', 'Score')}
              </div>
              <div className="text-2xl font-black text-white font-mono flex items-center justify-center gap-1">
                <Zap className="w-5 h-5 text-amber-400 fill-amber-400" />
                <span>{score}</span>
                <span className="text-xs text-amber-200 font-normal">/ {TARGET_SCORE}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3 shrink-0 tabular-nums">
            <div className="bg-white/15 backdrop-blur-md px-4 py-3 rounded-2xl text-center border border-white/20">
              <div className="text-[10px] font-bold text-emerald-300">
                {t('Thưởng Thắng', 'Win Reward')}
              </div>
              <div className="text-xl font-black text-emerald-300 font-mono">+16 ELO</div>
              <div className="text-[10px] text-rose-200">
                {t('Bỏ cuộc: -20 ELO', 'Forfeit: -20 ELO')}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Arena Mini-game Music Strip */}
      <div className="bg-slate-900 text-white rounded-2xl border border-indigo-500/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-indigo-600 flex items-center justify-center shrink-0">
            <Music className="w-4 h-4 text-amber-300" />
          </div>
          <div>
            <div className="font-black text-amber-300">
              {t('Nhạc Mini-game Đấu Trường', 'Arena Mini-game Music')}
            </div>
            <div className="text-[11px] text-slate-300">
              {isArenaMusicPlaying
                ? t('Đang phát nhạc nền đấu trường...', 'Playing arena soundtrack...')
                : arenaMusicEnabled
                ? t('Tự động phát khi bấm Bắt đầu Đấu Trường', 'Auto-plays when battle starts')
                : t('Đang tắt nhạc mini-game', 'Arena music is muted')}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={arenaMusicStyle}
            onChange={(e) => {
              const nextStyle = e.target.value as WebAudioStyleId;
              setArenaMusicStyle(nextStyle);
              if (isArenaMusicPlaying && arenaMusicEnabled) {
                playArenaMusic(nextStyle);
              }
            }}
            aria-label={t('Chọn nhạc đấu trường', 'Select arena music')}
            className="px-2.5 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-xs font-semibold text-white"
          >
            {ARENA_MUSIC_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {t(preset.labelVi, preset.labelEn)}
              </option>
            ))}
          </select>

          <input
            type="range"
            min="0.1"
            max="1"
            step="0.05"
            value={musicVolume}
            onChange={(e) => setMusicVolume(parseFloat(e.target.value))}
            aria-label={t('Âm lượng nhạc đấu trường', 'Arena music volume')}
            className="w-20 accent-amber-400 cursor-pointer"
          />

          <button
            type="button"
            onClick={() => {
              if (!arenaMusicEnabled) {
                setArenaMusicEnabled(true);
                playArenaMusic();
              } else if (isArenaMusicPlaying) {
                stopArenaMusic();
              } else {
                playArenaMusic();
              }
            }}
            className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold flex items-center gap-1.5"
          >
            <Play className="w-3.5 h-3.5" />
            <span>
              {isArenaMusicPlaying
                ? t('Tạm dừng', 'Pause')
                : t('Nghe thử nhạc', 'Play Music')}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setArenaMusicEnabled((v) => !v)}
            className={`px-3 py-1.5 rounded-xl border font-bold flex items-center gap-1.5 ${
              arenaMusicEnabled
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                : 'bg-slate-800 border-slate-700 text-slate-400'
            }`}
          >
            {arenaMusicEnabled ? (
              <Volume2 className="w-3.5 h-3.5" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" />
            )}
            <span>{arenaMusicEnabled ? t('Đang bật', 'On') : t('Đang tắt', 'Muted')}</span>
          </button>
        </div>
      </div>

      {/* IDLE LOBBY STATE */}
      {gameStatus === 'idle' && (
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-md space-y-6">
          <div className="text-center space-y-2 max-w-lg mx-auto">
            <div className="w-14 h-14 bg-gradient-to-tr from-amber-500 to-purple-600 text-white rounded-2xl flex items-center justify-center mx-auto shadow-md">
              <Brain className="w-7 h-7" />
            </div>
            <h2 className="text-xl font-black text-slate-900">
              {t('Thiết Lập Trước Khi Vào Đấu Trường IQ', 'Configure Your IQ Arena Match')}
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              {t(
                'Chọn khối lớp muốn thi đấu và nghe thử nhạc nền mini-game trước khi bắt đầu chinh phục mốc 20 điểm.',
                'Select your grade level and preview mini-game music before chasing 20 points.'
              )}
            </p>
          </div>

          {/* Grade Selection */}
          <div className="space-y-2 max-w-2xl mx-auto">
            <div className="text-xs font-black text-slate-800 flex items-center gap-1.5">
              <GraduationCap className="w-4 h-4 text-indigo-600" />
              <span>{t('Chọn Khối Lớp Trước Khi Bắt Đầu', 'Select Grade Level')}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {([
                { id: 8 as const, label: t('Lớp 8', 'Grade 8'), count: validMcqCountByGrade[8] },
                { id: 9 as const, label: t('Lớp 9 (Mới)', 'Grade 9'), count: validMcqCountByGrade[9] },
                { id: 11 as const, label: t('Lớp 11', 'Grade 11'), count: validMcqCountByGrade[11] },
                { id: 12 as const, label: t('Lớp 12', 'Grade 12'), count: validMcqCountByGrade[12] },
                { id: 'all' as const, label: t('Cả 4 lớp', 'All 4'), count: validMcqCountByGrade.all },
              ]).map((gOpt) => {
                const isActive = selectedGrade === gOpt.id;
                return (
                  <button
                    key={String(gOpt.id)}
                    type="button"
                    onClick={() => setSelectedGrade(gOpt.id)}
                    className={`p-3 rounded-xl border text-center transition-all ${
                      isActive
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                        : 'bg-slate-50 hover:bg-indigo-50 text-slate-800 border-slate-200'
                    }`}
                  >
                    <div className="text-xs font-black">{gOpt.label}</div>
                    <div
                      className={`text-[10px] font-semibold tabular-nums ${
                        isActive ? 'text-indigo-100' : 'text-slate-500'
                      }`}
                    >
                      {gOpt.count} {t('câu', 'Q')}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="text-center pt-2">
            <button
              type="button"
              onClick={handleStartGame}
              className="px-8 py-4 rounded-2xl bg-gradient-to-r from-amber-500 via-purple-600 to-indigo-600 hover:from-amber-600 hover:to-indigo-700 text-white font-black text-sm shadow-xl shadow-indigo-200 inline-flex items-center gap-2 transition-transform hover:scale-[1.02]"
            >
              <Play className="w-5 h-5 fill-white" />
              <span>
                {t(
                  `BẮT ĐẦU ĐẤU TRƯỜNG (${gradeLabel})`,
                  `START ARENA (${gradeLabel})`
                )}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* PLAYING STATE */}
      {gameStatus === 'playing' && (
        <>
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-2">
            <div className="flex items-center justify-between text-xs font-bold tabular-nums">
              <span className="text-slate-700 flex items-center gap-1.5">
                <Brain className="w-4 h-4 text-purple-600" />
                {t(
                  `Tiến độ 20 điểm (${gradeLabel})`,
                  `20-Point Progress (${gradeLabel})`
                )}
              </span>
              <span className="text-indigo-600 font-mono">
                {Math.round((score / TARGET_SCORE) * 100)}%
              </span>
            </div>
            <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden p-0.5 border border-slate-200">
              <div
                className="h-full bg-gradient-to-r from-amber-500 via-indigo-600 to-emerald-500 rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, (score / TARGET_SCORE) * 100)}%` }}
              />
            </div>
          </div>

          {currentQuestion && (
            <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-md space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                  <span className="font-black text-purple-800">
                    {t('Câu', 'Question')} {currentIndex + 1}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {t(`Lớp ${currentQuestion.grade || 11}`, `Grade ${currentQuestion.grade || 11}`)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{currentQuestion.topic || 'Trắc nghiệm Tiếng Anh'}</span>
                </div>
                {streak > 1 && (
                  <span className="text-xs font-black px-3 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-300 flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                    {t(`Chuỗi đúng ${streak} câu`, `${streak} streak`)}
                  </span>
                )}
              </div>

              <div className="space-y-3">
                <h2 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                  {renderFormattedQuestion(currentQuestion.question)}
                </h2>
                {currentQuestion.passage && (
                  <div className="p-4 rounded-xl bg-slate-50 text-xs text-slate-700 leading-relaxed border border-slate-200 max-h-48 overflow-y-auto">
                    {currentQuestion.passage}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3">
                {currentQuestion.options.map((opt, idx) => {
                  const isOptCorrect = isOptionCorrect(opt, currentQuestion.correctAnswer);
                  const isUserSelected = selectedOption === opt;

                  let optStyle =
                    'bg-slate-50 text-slate-800 hover:bg-indigo-50/60 border-slate-200 hover:border-indigo-300';
                  let badgeStyle = 'bg-slate-200 text-slate-700';

                  if (isAnswered) {
                    if (isOptCorrect) {
                      optStyle =
                        'bg-emerald-50 text-emerald-950 border-emerald-500 ring-2 ring-emerald-300 font-bold';
                      badgeStyle = 'bg-emerald-600 text-white font-black';
                    } else if (isUserSelected && !isOptCorrect) {
                      optStyle = 'bg-rose-50 text-rose-950 border-rose-400 font-bold';
                      badgeStyle = 'bg-rose-600 text-white font-black';
                    } else {
                      optStyle = 'bg-slate-50 text-slate-400 border-slate-200 opacity-50';
                      badgeStyle = 'bg-slate-100 text-slate-400';
                    }
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={isAnswered}
                      onClick={() => handleSelectOption(opt)}
                      className={`w-full p-4 rounded-2xl border text-left text-xs sm:text-sm transition-all flex items-center justify-between ${optStyle}`}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`w-7 h-7 rounded-xl flex items-center justify-center text-xs shrink-0 ${badgeStyle}`}
                        >
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <span className="font-semibold leading-normal">{opt}</span>
                      </div>

                      {isAnswered && isOptCorrect && (
                        <span className="inline-flex items-center gap-1 text-xs font-black text-emerald-700 shrink-0">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          <span>{t('Đáp án đúng', 'Correct')}</span>
                        </span>
                      )}
                      {isAnswered && isUserSelected && !isOptCorrect && (
                        <span className="inline-flex items-center gap-1 text-xs font-black text-rose-700 shrink-0">
                          <XCircle className="w-4 h-4 text-rose-600" />
                          <span>{t('Đã chọn', 'Selected')}</span>
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {isAnswered && (
                <div className="pt-4 border-t border-slate-100 space-y-4">
                  <div
                    className={`p-4 rounded-2xl border flex items-start gap-3 ${
                      isCorrect
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-rose-50 border-rose-200 text-rose-900'
                    }`}
                  >
                    {isCorrect ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-1 text-xs">
                      <div className="font-black text-sm">
                        {isCorrect
                          ? t('Chính xác! (+1 điểm)', 'Correct! (+1 point)')
                          : t('Chưa đúng! (-2 điểm)', 'Incorrect! (-2 points)')}
                      </div>
                      {currentQuestion.explanationVi && (
                        <p className="text-slate-700 leading-relaxed">
                          <strong>{t('Giải thích:', 'Explanation:')}</strong>{' '}
                          {currentQuestion.explanationVi}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={handleLoseGame}
                      className="px-4 py-2.5 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 font-bold text-xs flex items-center gap-1.5"
                    >
                      <ShieldAlert className="w-4 h-4" />
                      <span>{t('Bỏ cuộc & Trừ -20 ELO', 'Quit (-20 ELO)')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleNextQuestion}
                      className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs shadow-md shadow-indigo-200 flex items-center gap-2"
                    >
                      <span>{t('Câu tiếp theo', 'Next Question')}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* VICTORY MODAL (+16 ELO) */}
      {gameStatus === 'won' && (
        <div className="bg-gradient-to-b from-emerald-900 to-indigo-950 rounded-3xl p-8 text-white shadow-2xl text-center space-y-6 border border-emerald-500/30">
          <div className="w-20 h-20 bg-emerald-500/20 text-emerald-400 rounded-full flex items-center justify-center mx-auto ring-4 ring-emerald-400/40">
            <Trophy className="w-10 h-10" />
          </div>

          <div className="space-y-2">
            <h2 className="text-2xl sm:text-3xl font-black text-amber-300">
              {t('CHIẾN THẮNG XUẤT SẮC!', 'VICTORY IN THE ARENA!')}
            </h2>
            <p className="text-sm text-emerald-100 max-w-md mx-auto">
              {t(
                `Bạn đã cán mốc 20 điểm (${gradeLabel}) thành công!`,
                `You reached 20 points (${gradeLabel})!`
              )}
            </p>
          </div>

          <div className="inline-flex items-center gap-3 px-6 py-3 rounded-2xl bg-white/10 backdrop-blur-md border border-emerald-400/30 text-emerald-300 font-mono font-black text-xl">
            <Zap className="w-6 h-6 fill-amber-400 text-amber-400" />
            <span>+{eloDelta || 16} ELO</span>
          </div>

          <div className="pt-4 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setGameStatus('idle')}
              className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs"
            >
              {t('Đổi khối lớp', 'Change Grade')}
            </button>
            <button
              type="button"
              onClick={handleStartGame}
              className="px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black text-xs shadow-lg flex items-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{t('Chơi lại', 'Play Again')}</span>
            </button>
          </div>
        </div>
      )}

      {/* DEFEAT MODAL (-20 ELO) */}
      {gameStatus === 'lost' && (
        <div className="bg-gradient-to-b from-rose-950 to-slate-900 rounded-3xl p-8 text-white shadow-2xl text-center space-y-6 border border-rose-500/30">
          <div className="w-20 h-20 bg-rose-500/20 text-rose-400 rounded-full flex items-center justify-center mx-auto ring-4 ring-rose-400/40">
            <ShieldAlert className="w-10 h-10" />
          </div>

          <div className="space-y-2">
            <h2 className="text-2xl font-black text-rose-400">
              {t('TRẬN ĐẤU KẾT THÚC', 'MATCH ENDED')}
            </h2>
            <p className="text-sm text-slate-300 max-w-md mx-auto">
              {t(
                'Bạn đã dừng cuộc chơi khi chưa đạt đủ 20 điểm.',
                'You exited the arena before reaching 20 points.'
              )}
            </p>
          </div>

          <div className="inline-flex items-center gap-3 px-6 py-3 rounded-2xl bg-white/10 backdrop-blur-md border border-rose-400/30 text-rose-300 font-mono font-black text-xl">
            <span>{eloDelta || -20} ELO</span>
          </div>

          <div className="pt-4 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setGameStatus('idle')}
              className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs"
            >
              {t('Đổi khối lớp', 'Change Grade')}
            </button>
            <button
              type="button"
              onClick={handleStartGame}
              className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs shadow-lg flex items-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{t('Thử lại', 'Retry')}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
