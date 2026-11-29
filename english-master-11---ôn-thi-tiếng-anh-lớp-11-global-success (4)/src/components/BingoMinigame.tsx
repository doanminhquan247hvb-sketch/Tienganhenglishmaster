import React, { useMemo } from 'react';
import {
  Grid,
  History,
  Wrench,
  Flame,
  Lock,
} from 'lucide-react';
import { AppGrade, Question, StudentProfile } from '../types';

export type BingoModuleVersion = '1.0' | '2.0' | '3.0';

export interface BingoMatchRecord {
  id: string;
  playedAt: string;
  moduleVersion: BingoModuleVersion;
  gradeLabel: string;
  correctCount: number;
  totalQuestions: number;
  linesWon: number;
  betElo: number;
  eloDelta: number;
  won: boolean;
}

export interface BingoPersistentState {
  moduleVersion: BingoModuleVersion;
  selectedGrade: 'all' | AppGrade;
  instantWinOnLine: boolean;
  soundEnabled: boolean;
  gamesPlayed: number;
  gamesWon: number;
  bestCorrect: number;
  totalLinesWon: number;
  lastUpdatedAt: string;
  recentHistory: BingoMatchRecord[];
}

export const BINGO_STORAGE_KEY = 'em11_bingo_module_state_v1';

export const BINGO_MODULE_RELEASES: Array<{
  version: BingoModuleVersion;
  label: string;
  badge: string;
  desc: string;
}> = [
  {
    version: '1.0',
    label: 'Bingo 3x3 v1.0 (Gốc Đã Vá Lỗi)',
    badge: 'Ổn định cơ bản',
    desc: '12 câu từ vựng Lớp 11 Unit 1–5 • Sửa lỗi 9 ô, kiểm tra hàng ngang/dọc/chéo & nút Chơi lại.',
  },
  {
    version: '2.0',
    label: 'Bingo 3x3 v2.0 (Đa Khối Lớp 8 • 9 • 11 • 12)',
    badge: 'Nâng cấp Ngân hàng',
    desc: 'Mở rộng câu hỏi ABCD theo Lớp 8, Lớp 9, Lớp 11, Lớp 12 hoặc Tổng hợp • Lưu bảng thành tích & lịch sử trận.',
  },
  {
    version: '3.0',
    label: 'Bingo 3x3 v3.0 (Combo Đa Hàng & Thắng Sớm)',
    badge: 'Mới nhất độc lập',
    desc: 'Chọn thắng ngay khi đủ 1 hàng Bingo hoặc săn nhiều hàng (+5 ELO/hàng phụ) • Không phụ thuộc phiên bản chính.',
  },
];

interface BingoMinigameProps {
  profile?: StudentProfile;
  onRefreshProfile?: () => void;
  activeGrade?: AppGrade;
  onSwitchToPuzzle?: () => void;
  onSwitchToArena?: () => void;
}

// 12 Core Vocabulary Questions (ABCD Multiple Choice)
export const BINGO_VOCAB_QUESTIONS: Question[] = [
  {
    id: 'b-q1',
    grade: 11,
    unit: 1,
    questionType: 'vocabulary',
    topic: 'Unit 1: Sức khỏe & Miễn dịch',
    question: 'Physical exercise helps to boost your __________ system, protecting you from illnesses.',
    correctAnswer: 'B. immune',
    options: ['A. immunity', 'B. immune', 'C. immunize', 'D. immunely'],
    explanationVi: 'Cụm từ "immune system" có nghĩa là hệ miễn dịch.',
  },
  {
    id: 'b-q2',
    grade: 11,
    unit: 1,
    questionType: 'vocabulary',
    topic: 'Unit 1: Tuổi thọ',
    question: 'A balanced diet and regular workout contribute significantly to human __________.',
    correctAnswer: 'C. longevity',
    options: ['A. long', 'B. lengthen', 'C. longevity', 'D. longer'],
    explanationVi: 'Sau giới từ "to" ta chọn danh từ "longevity" (tuổi thọ).',
  },
  {
    id: 'b-q3',
    grade: 11,
    unit: 2,
    questionType: 'vocabulary',
    topic: 'Unit 2: Giờ giới nghiêm',
    question: 'Her parents set a strict 10 p.m. __________ on school nights.',
    correctAnswer: 'A. curfew',
    options: ['A. curfew', 'B. conflict', 'C. viewpoint', 'D. generation'],
    explanationVi: 'Cụm từ "set a curfew" là đặt giờ giới nghiêm.',
  },
  {
    id: 'b-q4',
    grade: 11,
    unit: 2,
    questionType: 'vocabulary',
    topic: 'Unit 2: Thế hệ gia đình',
    question: 'A family consisting of grandparents, parents, and children living together is an __________ family.',
    correctAnswer: 'D. extended',
    options: ['A. nuclear', 'B. single', 'C. joint', 'D. extended'],
    explanationVi: 'Gia đình đa thế hệ gồm ông bà, cha mẹ và con cái là "extended family".',
  },
  {
    id: 'b-q5',
    grade: 11,
    unit: 3,
    questionType: 'vocabulary',
    topic: 'Unit 3: Thành phố tương lai',
    question: 'Smart sensors monitor traffic and air quality in __________ cities.',
    correctAnswer: 'B. sustainable',
    options: ['A. sustain', 'B. sustainable', 'C. sustainability', 'D. sustainably'],
    explanationVi: 'Điền tính từ "sustainable" (bền vững) đứng trước danh từ "cities".',
  },
  {
    id: 'b-q6',
    grade: 11,
    unit: 3,
    questionType: 'vocabulary',
    topic: 'Unit 3: Hạ tầng đô thị',
    question: 'Modern urban __________ includes highways, subways, and green energy grids.',
    correctAnswer: 'A. infrastructure',
    options: ['A. infrastructure', 'B. pedestrian', 'C. skyscraper', 'D. sensor'],
    explanationVi: 'Cơ sở hạ tầng hiện đại là "infrastructure".',
  },
  {
    id: 'b-q7',
    grade: 11,
    unit: 4,
    questionType: 'vocabulary',
    topic: 'Unit 4: Khối ASEAN',
    question: 'ASEAN member countries work together to promote regional __________ and economic growth.',
    correctAnswer: 'C. solidarity',
    options: ['A. conflict', 'B. gap', 'C. solidarity', 'D. emission'],
    explanationVi: 'Sự đoàn kết khu vực là "solidarity".',
  },
  {
    id: 'b-q8',
    grade: 11,
    unit: 4,
    questionType: 'vocabulary',
    topic: 'Unit 4: Giao lưu văn hóa',
    question: 'Youth exchange programs encourage cultural __________ among Southeast Asian nations.',
    correctAnswer: 'A. exchange',
    options: ['A. exchange', 'B. footprint', 'C. heritage', 'D. apprenticeship'],
    explanationVi: 'Giao lưu văn hóa là "cultural exchange".',
  },
  {
    id: 'b-q9',
    grade: 11,
    unit: 5,
    questionType: 'vocabulary',
    topic: 'Unit 5: Biến đổi khí hậu',
    question: 'Burning fossil fuels releases massive amounts of __________ gases into the atmosphere.',
    correctAnswer: 'D. greenhouse',
    options: ['A. organic', 'B. renewable', 'C. solar', 'D. greenhouse'],
    explanationVi: 'Khí nhà kính là "greenhouse gases".',
  },
  {
    id: 'b-q10',
    grade: 11,
    unit: 5,
    questionType: 'vocabulary',
    topic: 'Unit 5: Dấu chân Cacbon',
    question: 'Taking public transport is a great way to reduce your personal carbon __________.',
    correctAnswer: 'B. footprint',
    options: ['A. mark', 'B. footprint', 'C. step', 'D. track'],
    explanationVi: 'Vết carbon / dấu chân carbon là "carbon footprint".',
  },
  {
    id: 'b-q11',
    grade: 11,
    unit: 2,
    questionType: 'vocabulary',
    topic: 'Unit 2: Khoảng cách thế hệ',
    question: 'Open-minded parents try to bridge the generation __________ by listening to their children.',
    correctAnswer: 'C. gap',
    options: ['A. hole', 'B. space', 'C. gap', 'D. wall'],
    explanationVi: 'Khoảng cách thế hệ là "generation gap".',
  },
  {
    id: 'b-q12',
    grade: 11,
    unit: 1,
    questionType: 'vocabulary',
    topic: 'Unit 1: Dinh dưỡng & Đào thải',
    question: 'Drinking enough water helps your body flush out toxins and stay __________.',
    correctAnswer: 'A. hydrated',
    options: ['A. hydrated', 'B. dehydrated', 'C. exhausted', 'D. contaminated'],
    explanationVi: 'Giữ cơ thể đủ nước là "hydrated".',
  },
];

// All 8 winning line combinations on a 3x3 board (rows, columns, diagonals)
export const WINNING_COMBOS: number[][] = [
  [0, 1, 2], // Hàng ngang 1
  [3, 4, 5], // Hàng ngang 2
  [6, 7, 8], // Hàng ngang 3
  [0, 3, 6], // Hàng dọc 1
  [1, 4, 7], // Hàng dọc 2
  [2, 5, 8], // Hàng dọc 3
  [0, 4, 8], // Đường chéo chính
  [2, 4, 6], // Đường chéo phụ
];

export function getAllWinningLines(currentGrid: (string | null)[]): number[][] {
  if (!Array.isArray(currentGrid) || currentGrid.length !== 9) return [];
  return WINNING_COMBOS.filter(([a, b, c]) => {
    return Boolean(currentGrid[a] && currentGrid[b] && currentGrid[c]);
  });
}

export function checkGridForBingo(currentGrid: (string | null)[]): number[] | null {
  const lines = getAllWinningLines(currentGrid);
  return lines.length > 0 ? lines[0] : null;
}

export function isBingoAnswerCorrect(option: string, q: Question): boolean {
  const cleanOpt = (option || '').trim();
  const cleanCorrect = (q.correctAnswer || '').trim();
  if (!cleanOpt || !cleanCorrect) return false;

  if (cleanOpt.toLowerCase() === cleanCorrect.toLowerCase()) return true;

  const optLetterMatch = cleanOpt.match(/^([A-D])(?:\.\s*(.*)|$)$/i);
  const ansLetterMatch = cleanCorrect.match(/^([A-D])(?:\.\s*(.*)|$)$/i);

  if (optLetterMatch && ansLetterMatch) {
    if (optLetterMatch[1].toUpperCase() === ansLetterMatch[1].toUpperCase()) {
      return true;
    }
  }

  const stripPrefix = (s: string) =>
    s
      .replace(/^[A-D]\.\s*/i, '')
      .replace(/<[^>]+>/g, '')
      .trim()
      .toLowerCase();

  return stripPrefix(cleanOpt) === stripPrefix(cleanCorrect);
}

export function getBingoDisplayAnswer(q: Question): string {
  if (!q.options || q.options.length === 0) return q.correctAnswer;
  const matched = q.options.find((opt) => isBingoAnswerCorrect(opt, q));
  return matched || q.correctAnswer;
}

export function getDefaultBingoState(activeGrade?: AppGrade): BingoPersistentState {
  return {
    moduleVersion: '3.0',
    selectedGrade: activeGrade || 'all',
    instantWinOnLine: false,
    soundEnabled: true,
    gamesPlayed: 0,
    gamesWon: 0,
    bestCorrect: 0,
    totalLinesWon: 0,
    lastUpdatedAt: new Date().toISOString(),
    recentHistory: [],
  };
}

export function loadBingoPersistentState(activeGrade?: AppGrade): BingoPersistentState {
  const fallback = getDefaultBingoState(activeGrade);
  try {
    const raw = localStorage.getItem(BINGO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...fallback,
        ...parsed,
        moduleVersion: ['1.0', '2.0', '3.0'].includes(parsed.moduleVersion)
          ? parsed.moduleVersion
          : '3.0',
        recentHistory: Array.isArray(parsed.recentHistory) ? parsed.recentHistory : [],
      };
    }
  } catch {
    // ignore storage errors
  }
  return fallback;
}

export function saveBingoPersistentState(state: BingoPersistentState): void {
  try {
    localStorage.setItem(BINGO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota
  }
}

export const BingoMinigame: React.FC<BingoMinigameProps> = ({
  activeGrade = 11,
  onSwitchToPuzzle,
  onSwitchToArena,
}) => {
  const bingoState = useMemo(() => loadBingoPersistentState(activeGrade), [activeGrade]);

  return (
    <div className="max-w-3xl mx-auto py-8 px-4 space-y-6">
      <div className="bg-white rounded-3xl border-2 border-rose-200 shadow-lg overflow-hidden">
        <div className="bg-gradient-to-r from-slate-900 via-rose-950 to-slate-900 px-6 py-6 text-white flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-400/40 flex items-center justify-center shrink-0">
              <Lock className="w-6 h-6 text-rose-300" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-rose-300">
                <Wrench className="w-3.5 h-3.5" />
                <span>TẠM THỜI ĐÓNG CỬA BẢO TRÌ</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black mt-0.5">
                Bingo 3x3 Hiện Đang Tạm Ngưng Hoạt Động
              </h2>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-rose-500 text-white text-xs font-black">
            Bingo v{bingoState.moduleVersion} • Tạm đóng
          </span>
        </div>

        <div className="p-6 sm:p-8 space-y-5">
          <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-950 leading-relaxed font-medium">
            Tạm thời đóng cửa mini-game <strong>Bingo 3x3</strong> do chưa ổn định quá nhiều trong quá trình
            chấm ô và chia hàng thắng. Hệ thống sẽ mở lại sau khi nâng cấp hoàn thiện.
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {onSwitchToPuzzle && (
              <button
                type="button"
                onClick={onSwitchToPuzzle}
                className="p-4 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-left transition-all shadow-md flex items-center gap-3"
              >
                <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <Grid className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-black text-sm">Chơi Sắp xếp hình 6x6</div>
                  <div className="text-xs text-indigo-100">Dễ 14 phút / Khó 12 phút • Có 16 ảnh mới</div>
                </div>
              </button>
            )}

            {onSwitchToArena && (
              <button
                type="button"
                onClick={onSwitchToArena}
                className="p-4 rounded-2xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-left transition-all shadow-md flex items-center gap-3"
              >
                <div className="w-10 h-10 rounded-xl bg-white/30 flex items-center justify-center shrink-0">
                  <Flame className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-black text-sm">Vào Đấu trường IQ</div>
                  <div className="text-xs text-amber-950">Chọn theo lớp + Nhạc mini-game (+16 ELO)</div>
                </div>
              </button>
            )}
          </div>
        </div>
      </div>

      {bingoState.recentHistory.length > 0 && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
              <History className="w-4 h-4 text-indigo-600" />
              <span>Lịch sử ván Bingo trước đây (Chỉ xem)</span>
            </h3>
            <span className="text-xs font-mono text-slate-500">
              Kỷ lục: {bingoState.bestCorrect} câu đúng
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {bingoState.recentHistory.slice(0, 4).map((item) => (
              <div
                key={item.id}
                className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
              >
                <div>
                  <div className="font-bold text-slate-900">
                    v{item.moduleVersion} · {item.gradeLabel} ({item.linesWon} hàng)
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Đúng {item.correctCount}/{item.totalQuestions} · {new Date(item.playedAt).toLocaleDateString('vi-VN')}
                  </div>
                </div>
                <span
                  className={`font-mono font-black ${
                    item.eloDelta > 0 ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {item.eloDelta > 0 ? `+${item.eloDelta}` : item.eloDelta} ELO
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
