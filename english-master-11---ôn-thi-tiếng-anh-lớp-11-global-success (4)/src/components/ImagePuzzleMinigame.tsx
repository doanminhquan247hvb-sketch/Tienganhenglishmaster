import React, { useState, useRef, useEffect } from 'react';
import {
  Sparkles,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Grid,
  Clock,
  Shuffle,
  ChevronLeft,
  ChevronRight,
  Move,
  Trophy,
  Flame,
  Play,
  ShieldAlert,
  Zap,
  Award,
  Edit3,
  Scissors,
} from 'lucide-react';
import { AppGrade, Question, StudentProfile } from '../types';
import { saveStudentProfile, getStoredQuestionBank } from '../services/storage';
import { getEloTier } from '../utils/elo';
import { ImageCropSlicerModal } from './ImageCropSlicerModal';
import { K1883_POOL_QUESTIONS } from '../data/k1173WordFormBank';
import { K1190_5927_UNIT1_TO_12_BANK } from '../data/k11905927Bank';
import { GRADE_8_K1190_5877_QUESTIONS } from '../data/grade8K1190UpgradeBank';
import { GRADE_8_K1190_50_QUESTIONS } from '../data/grade8K1190PartsOfSpeechBank';

interface ImagePuzzleMinigameProps {
  profile?: StudentProfile;
  onRefreshProfile?: () => void;
  onStartExamFromHint?: (questions: Question[]) => void;
  activeGrade?: AppGrade;
}

interface PuzzleTile {
  id: number;
  currentPos: number;
  correctPos: number;
}

export const ImagePuzzleMinigame: React.FC<ImagePuzzleMinigameProps> = ({
  profile,
  onRefreshProfile,
  onStartExamFromHint,
  activeGrade = 11,
}) => {
  // Helper to ensure clean, cross-browser web asset URLs (strips /public prefix)
  const getCleanImageUrl = (url: string): string => {
    if (!url) return '';
    let clean = url.replace(/^\/?public\//, '/');
    if (!clean.startsWith('/') && !clean.startsWith('http')) {
      clean = '/' + clean;
    }
    return clean;
  };

  // Gallery images: 16 newly uploaded photos + previous user-sent photos + vertical Hàn Thuyên gallery
  const verticalImages = [
    {
      id: 'user-new-1',
      name: 'Ảnh mới gửi 1 (Hàn Thuyên)',
      url: '/assets/aistudio/1795833727765_706890774353951918_1312636740976533334_c879cb93a38642dbbc6b8e262dc4e88a_01a70b77.jpg',
    },
    {
      id: 'user-new-2',
      name: 'Ảnh mới gửi 2 (Hàn Thuyên)',
      url: '/assets/aistudio/1795833728398_706890774353951918_1312636740976533334_d4f15ab659300f4e012ea28ff9636272_de294c3e.jpg',
    },
    {
      id: 'user-new-3',
      name: 'Ảnh mới gửi 3 (Hàn Thuyên)',
      url: '/assets/aistudio/1795833729310_706890774353951918_1312636740976533334_cdd89f36840b008dd7eb13613d5da0ab_fe24d15a.jpg',
    },
    {
      id: 'user-new-4',
      name: 'Ảnh mới gửi 4 (Hàn Thuyên)',
      url: '/assets/aistudio/1795833729739_706890774353951918_1312636740976533334_64b9514cbcf956c38b31efb8002a3eda_5223ece7.jpg',
    },
    {
      id: 'user-new-5',
      name: 'Ảnh mới gửi 5 (Hàn Thuyên)',
      url: '/assets/aistudio/1795833730444_706890774353951918_1312636740976533334_2673863383d99d1892e376c651dea59b_112c953a.jpg',
    },
    {
      id: 'user-new-6',
      name: 'Ảnh mới gửi 6 (Hàn Thuyên)',
      url: '/assets/aistudio/1795833730586_706890774353951918_1312636740976533334_daa9a2b8b76f0f7994979032e2f42420_31a08e80.jpg',
    },
    {
      id: 'user-new-7',
      name: 'Ảnh mới gửi 7 (Hàn Thuyên)',
      url: '/assets/aistudio/1795833730852_706890774353951918_1312636740976533334_9b11f377da4977a475dc1148d94a326d_8d238dc0.jpg',
    },
    {
      id: 'user-new-8',
      name: 'Ảnh mới gửi 8 (Hàn Thuyên)',
      url: '/assets/aistudio/1795833731217_706890774353951918_1312636740976533334_2503defc02632e1f3c3ac75a9ba3662d_c09457fd.jpg',
    },
    {
      id: 'user-new-9',
      name: 'Ảnh mới gửi 9 (Hàn Thuyên)',
      url: '/assets/aistudio/1795833731592_706890774353951918_1312636740976533334_35b74a17a9909569c7f3d6dec75fee7b_32973938.jpg',
    },
    {
      id: 'user-new-10',
      name: 'Ảnh mới gửi 10 (Hàn Thuyên)',
      url: '/assets/aistudio/1795833731909_706890774353951918_1312636740976533334_2dca715a0781cbdacbec9e9068aad78f_4be36a1c.jpg',
    },
    {
      id: 'user-new-11',
      name: 'Ảnh mới gửi 11 (Hàn Thuyên)',
      url: '/assets/aistudio/1795833732248_706890774353951918_1312636740976533334_e8811bb0094fbb5fb6319ba419c40ac3_99e20347.jpg',
    },
    {
      id: 'user-new-12',
      name: 'Ảnh mới gửi 12 (Hàn Thuyên)',
      url: '/assets/aistudio/1795833732604_706890774353951918_1312636740976533334_73b29b6d74d413e288a9f766f1ce7fc6_d1276934.jpg',
    },
    {
      id: 'user-new-13',
      name: 'Ảnh mới gửi 13 (Hàn Thuyên)',
      url: '/assets/aistudio/1795833733313_706890774353951918_1312636740976533334_ce7db615830faff22d76d9f6e12e499e_04c906cc.jpg',
    },
    {
      id: 'user-new-14',
      name: 'Ảnh mới gửi 14 (Hàn Thuyên)',
      url: '/assets/aistudio/1795833734596_706890774353951918_1312636740976533334_aa7d47e4bfa8554302d830ed5194c28a_892878bd.jpg',
    },
    {
      id: 'user-new-15',
      name: 'Ảnh mới gửi 15 (Hàn Thuyên)',
      url: '/assets/aistudio/1795833734927_706890774353951918_1312636740976533334_9a1fe3ba68d164953946602b349267c5_00392720.jpg',
    },
    {
      id: 'user-new-16',
      name: 'Ảnh mới gửi 16 (Hàn Thuyên)',
      url: '/assets/aistudio/1795833735245_706890774353951918_1312636740976533334_af0042343f7c038574fe5e68b7bf2f8d_d83ea450.jpg',
    },
    {
      id: 'user-sent-1',
      name: 'Ảnh bạn gửi 1 (Phòng máy)',
      url: '/assets/aistudio/1795230113763_4302576637944362196_4302576637944362196_ba39104c3f4077f9400c928338a502bb_59ce4ab9.jpg',
    },
    {
      id: 'user-sent-2',
      name: 'Ảnh bạn gửi 2 (Phòng máy)',
      url: '/assets/aistudio/1795230113910_4302576637944362196_4302576637944362196_4943f4d2b2167828f5a3cb78550d1e3d_85da4a18.jpg',
    },
    {
      id: 'user-sent-3',
      name: 'Ảnh bạn gửi 3 (Phòng máy)',
      url: '/assets/aistudio/1795230114102_4302576637944362196_4302576637944362196_61d4ec855b062f5fa983825cc98c4572_78e96a23.jpg',
    },
    {
      id: 'user-sent-4',
      name: 'Ảnh bạn gửi 4 (Phòng máy)',
      url: '/assets/aistudio/1795230114318_4302576637944362196_4302576637944362196_1c1d20537679bf80f832cdf5f8b117e0_aa427fae.jpg',
    },
    {
      id: 'user-sent-5',
      name: 'Ảnh bạn gửi 5 (Phòng máy)',
      url: '/assets/aistudio/1795230114519_4302576637944362196_4302576637944362196_d3d0baf22c8e6a58e914fbb012037a3e_f4c9c2c9.jpg',
    },
    {
      id: 'user-sent-6',
      name: 'Ảnh bạn gửi 6 (Phòng máy)',
      url: '/assets/aistudio/1795230114704_4302576637944362196_4302576637944362196_1134007a6cf431470536756fa3b78fff_d3f6f553.jpg',
    },
    {
      id: 'user-sent-7',
      name: 'Ảnh bạn gửi 7 (Phòng máy)',
      url: '/assets/aistudio/1795230114906_4302576637944362196_4302576637944362196_185cf4b057789847d6aa3c55ff9734ef_443ea53e.jpg',
    },
    {
      id: 'user-sent-8',
      name: 'Ảnh bạn gửi 8 (Lớp học)',
      url: '/assets/aistudio/12_a7e0d56a.jpg',
    },
    {
      id: 'img-1',
      name: 'Ảnh dọc Hàn Thuyên 1',
      url: '/assets/aistudio/1792156078288_706890774353951918_1312636740976533334_cb1680c7b837a32d4ee1961aff2839bb_f57dc788.jpg',
    },
    {
      id: 'img-2',
      name: 'Ảnh dọc Hàn Thuyên 2',
      url: '/assets/aistudio/1792156080028_706890774353951918_1312636740976533334_2822381f3d4e16084a8dfd91eeb39af6_042b3276.jpg',
    },
    {
      id: 'img-3',
      name: 'Ảnh dọc Hàn Thuyên 3',
      url: '/assets/aistudio/1792156080568_706890774353951918_1312636740976533334_c1c3d23301dae0a8cbcd7c2ad630967a_65a7427d.jpg',
    },
    {
      id: 'img-4',
      name: 'Ảnh dọc Hàn Thuyên 4',
      url: '/assets/aistudio/1792835238572_706890774353951918_1312636740976533334_04f4da968881684f965c6a61acdc5f24_f66963f7.jpg',
    },
    {
      id: 'img-5',
      name: 'Ảnh dọc Hàn Thuyên 5',
      url: '/assets/aistudio/1792835237896_706890774353951918_1312636740976533334_444fde17f7077e92730f9e41079c7e36_8c17f6ad.jpg',
    },
    {
      id: 'img-6',
      name: 'Ảnh dọc Hàn Thuyên 6',
      url: '/assets/aistudio/1792835237712_706890774353951918_1312636740976533334_69256ef8c019a97b25cd390e64f5e4bd_e7b8d576.jpg',
    },
    {
      id: 'img-7',
      name: 'Ảnh dọc Hàn Thuyên 7',
      url: '/assets/aistudio/image_cd117c31.png',
    },
    {
      id: 'img-8',
      name: 'Ảnh dọc Hàn Thuyên 8',
      url: '/assets/aistudio/image_a84863d8.png',
    },
    {
      id: 'img-9',
      name: 'Ảnh dọc Hàn Thuyên 9',
      url: '/assets/aistudio/image_62244c18.png',
    },
    {
      id: 'img-10',
      name: 'Ảnh dọc Hàn Thuyên 10',
      url: '/assets/aistudio/image_3efea514.png',
    },
    {
      id: 'img-11',
      name: 'Ảnh dọc Hàn Thuyên 11',
      url: '/assets/aistudio/image_d6f986ae.png',
    },
    {
      id: 'img-12',
      name: 'Ảnh dọc Hàn Thuyên 12',
      url: '/assets/aistudio/image_4bfac907.png',
    },
    {
      id: 'img-13',
      name: 'Ảnh dọc Hàn Thuyên 13',
      url: '/assets/aistudio/image_ef3a9716.png',
    },
    {
      id: 'img-14',
      name: 'Ảnh dọc Hàn Thuyên 14',
      url: '/assets/aistudio/image_49b8638f.png',
    },
    {
      id: 'img-15',
      name: 'Ảnh dọc Hàn Thuyên 15',
      url: '/assets/aistudio/image_3c15c156.png',
    },
    {
      id: 'img-16',
      name: 'Ảnh dọc Hàn Thuyên 16',
      url: '/assets/aistudio/image_a32912a8.png',
    },
    {
      id: 'img-17',
      name: 'Ảnh dọc Hàn Thuyên 17',
      url: '/assets/aistudio/image_eeec693a.png',
    },
    {
      id: 'img-19',
      name: 'Ảnh dọc Hàn Thuyên 19',
      url: '/assets/aistudio/image_303f7eef.png',
    },
    {
      id: 'img-20',
      name: 'Ảnh dọc Hàn Thuyên 20',
      url: '/assets/aistudio/image_4efbf4cc.png',
    },
    {
      id: 'img-21',
      name: 'Ảnh dọc Hàn Thuyên 21',
      url: '/assets/aistudio/image_90070ed6.png',
    },
    {
      id: 'img-22',
      name: 'Ảnh dọc Hàn Thuyên 22',
      url: '/assets/aistudio/image_2759eed5.png',
    },
    {
      id: 'img-23',
      name: 'Ảnh dọc Hàn Thuyên 23',
      url: '/assets/aistudio/image_86eaff7a.png',
    },
    {
      id: 'img-24',
      name: 'Ảnh dọc Hàn Thuyên 24',
      url: '/assets/aistudio/1793970927074_706890774353951918_1312636740976533334_931f0f44d3803f153415cbf077234bbc_929f47f3.jpg',
    },
    {
      id: 'img-25',
      name: 'Ảnh dọc Hàn Thuyên 25',
      url: '/assets/aistudio/1793970925037_706890774353951918_1312636740976533334_a9692342317ba88264fa87e0c2a601ce_fe4c690d.jpg',
    },
    {
      id: 'img-26',
      name: 'Ảnh dọc Hàn Thuyên 26',
      url: '/assets/aistudio/1793970924301_706890774353951918_1312636740976533334_08c40f0353e1b26d44011bafa691255d_3d41fffa.jpg',
    },
    {
      id: 'img-27',
      name: 'Ảnh dọc Hàn Thuyên 27',
      url: '/assets/aistudio/1793859255874_706890774353951918_1312636740976533334_ff7716770ea28080ff18903849c0237e_14cd6cb0.jpg',
    },
    {
      id: 'img-28',
      name: 'Ảnh dọc Hàn Thuyên 28',
      url: '/assets/aistudio/1793859255725_706890774353951918_1312636740976533334_13cc66ccfe526e225fe70d3528166247_d3d34390.jpg',
    },
    {
      id: 'img-29',
      name: 'Ảnh dọc Hàn Thuyên 29',
      url: '/assets/aistudio/1793859254517_706890774353951918_1312636740976533334_beb9ed932c2e864fca2b4e9bb134253f_90645203.jpg',
    },
    {
      id: 'img-30',
      name: 'Ảnh dọc Hàn Thuyên 30',
      url: '/assets/aistudio/1793859253581_706890774353951918_1312636740976533334_52f5ba08f5a4405f9b908319fc92630f_68b0660c.jpg',
    },
  ];

  const [selectedImage, setSelectedImage] = useState<string>(verticalImages[0].url);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // 6x6 grid = 36 tiles
  const gridSize = 6;
  const totalTiles = gridSize * gridSize; // 36

  const [tiles, setTiles] = useState<PuzzleTile[]>([]);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [isCompleted, setIsCompleted] = useState<boolean>(false);
  const [movesCount, setMovesCount] = useState<number>(0);
  const [isCropModalOpen, setIsCropModalOpen] = useState<boolean>(false);

  // Dynamic Image Aspect Ratio to prevent 100% distortion
  const [imageAspectRatio, setImageAspectRatio] = useState<number>(3 / 4);
  const [aspectMode, setAspectMode] = useState<'auto' | '3:4' | '9:16' | '1:1'>('auto');

  useEffect(() => {
    if (!selectedImage) return;
    const cleanUrl = getCleanImageUrl(selectedImage);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = cleanUrl;
    img.onload = () => {
      if (img.naturalWidth && img.naturalHeight && img.naturalHeight > 0) {
        setImageAspectRatio(img.naturalWidth / img.naturalHeight);
      }
    };
  }, [selectedImage]);

  const getEffectiveAspectRatio = (): number => {
    if (aspectMode === '3:4') return 3 / 4;
    if (aspectMode === '9:16') return 9 / 16;
    if (aspectMode === '1:1') return 1;
    return imageAspectRatio > 0 ? imageAspectRatio : 3 / 4;
  };

  const [selectedTileIndex, setSelectedTileIndex] = useState<number | null>(null);

  // Validate if move/swap is allowed between index1 and index2 (Standard Horizontal & Vertical Adjacent)
  const isMoveAllowed = (fromIdx: number, toIdx: number): boolean => {
    if (fromIdx === toIdx) return false;

    const row1 = Math.floor(fromIdx / gridSize);
    const col1 = fromIdx % gridSize;
    const row2 = Math.floor(toIdx / gridSize);
    const col2 = toIdx % gridSize;

    const rowDiff = Math.abs(row1 - row2);
    const colDiff = Math.abs(col1 - col2);

    // Standard horizontal & vertical adjacent move
    return (rowDiff === 1 && colDiff === 0) || (rowDiff === 0 && colDiff === 1);
  };

  // Mode: 'free' | 'tournament' | 'k1183'
  const [gameMode, setGameMode] = useState<'free' | 'tournament' | 'k1183'>('k1183');
  const [puzzleDifficulty, setPuzzleDifficulty] = useState<'easy' | 'hard'>('easy');
  const [puzzleGrade, setPuzzleGrade] = useState<AppGrade | 'all'>(activeGrade ?? 11);
  const [hardQuizCategory, setHardQuizCategory] = useState<
    'mixed_hard' | 'multiple_choice' | 'word_form' | 'tenses' | 'sentence_rewrite'
  >('mixed_hard');

  const difficultyMinutes = puzzleDifficulty === 'easy' ? 14 : 12;

  // 5-Round Tournament State
  const [tournamentStatus, setTournamentStatus] = useState<'idle' | 'playing' | 'finished'>('idle');
  const [currentRound, setCurrentRound] = useState<number>(1); // 1, 2, 3, 4, 5
  const [completedRounds, setCompletedRounds] = useState<number>(0);
  const [tournamentTimeLeft, setTournamentTimeLeft] = useState<number>(14 * 60); // Dễ 14 phút = 840s, Khó 12 phút = 720s
  const [lastEloDelta, setLastEloDelta] = useState<number>(0);

  // Question Hint Cooldown helper according to exact user rules:
  // Vòng 1: 30s
  // Vòng 2: 25s (30s -> 25s)
  // Vòng 3: 15s (25s -> 15s)
  // Vòng 4: 20s (15s -> 20s) - Xuất hiện 1 - 2 câu ngẫu nhiên
  // Vòng 5: 30s (20s -> 30s)
  const getRoundCooldown = (roundNum: number): number => {
    switch (roundNum) {
      case 2:
        return 25;
      case 3:
        return 15;
      case 4:
        return 20;
      case 5:
        return 30;
      case 1:
      default:
        return 30;
    }
  };

  const currentCooldown = getRoundCooldown(currentRound);
  const [secondsLeft, setSecondsLeft] = useState<number>(currentCooldown);
  const [isTimerActive, setIsTimerActive] = useState<boolean>(true);
  const [activeQuestionModal, setActiveQuestionModal] = useState<{
    questions: Question[];
    currentIndex: number;
    userAnswer: string;
    isCorrect?: boolean;
  } | null>(null);

  // Question Pools Per Round
  const round1Questions: Question[] = [
    {
      id: 'r1-wf-1',
      unit: 3,
      questionType: 'word_form',
      topic: 'Vòng 1: Word Form (Trắc nghiệm)',
      question: 'The urban design is intended to be highly __________. (SUSTAIN)',
      correctAnswer: 'sustainable',
      options: ['sustain', 'sustainable', 'sustainability', 'sustainably'],
      explanationVi: 'Điền tính từ: sustainable (bền vững).'
    },
    {
      id: 'r1-ts-1',
      unit: 1,
      questionType: 'tenses',
      topic: 'Vòng 1: Chia thì (Trắc nghiệm)',
      question: 'She (live) __________ in this eco-city since last year.',
      correctAnswer: 'has lived',
      options: ['lives', 'lived', 'has lived', 'is living'],
      explanationVi: 'Mệnh đề với since chia Present Perfect: has lived.'
    },
  ];

  const round2Questions: Question[] = [
    {
      id: 'r2-wf-1',
      unit: 2,
      questionType: 'word_form',
      topic: 'Vòng 2: Word Form (Trắc nghiệm)',
      question: 'There is a lack of __________ between generation gap. (COMMUNICATE)',
      correctAnswer: 'communication',
      options: ['communicate', 'communicative', 'communication', 'communicator'],
      explanationVi: 'Điền danh từ: communication.'
    },
    {
      id: 'r2-vocab-1',
      unit: 1,
      questionType: 'vocabulary',
      topic: 'Vòng 2: Từ vựng (Trắc nghiệm)',
      question: 'Regular physical activity strengthens your __________ system.',
      correctAnswer: 'immune',
      options: ['immune', 'immunity', 'immunize', 'immunely'],
      explanationVi: 'Cụm từ: immune system (hệ miễn dịch).'
    },
  ];

  // Vòng 3: từ vựng (trắc), wordform (trắc), chia thì (trắc) - Cooldown 15s
  const round3Questions: Question[] = [
    {
      id: 'r3-vocab-1',
      unit: 3,
      questionType: 'vocabulary',
      topic: 'Vòng 3: Từ vựng (Trắc nghiệm)',
      question: 'Smart sensors monitor traffic flow in __________ cities.',
      correctAnswer: 'sustainable',
      options: ['A. sustainable', 'B. sustain', 'C. sustainability', 'D. sustainably'],
      explanationVi: 'Cần tính từ đứng trước danh từ cities: sustainable (bền vững).'
    },
    {
      id: 'r3-wf-1',
      unit: 2,
      questionType: 'word_form',
      topic: 'Vòng 3: Word Form (Trắc nghiệm)',
      question: 'Teenagers need good __________ skills to manage time well. (ORGANIZE)',
      correctAnswer: 'organizational',
      options: ['A. organize', 'B. organizational', 'C. organization', 'D. organizer'],
      explanationVi: 'Cần tính từ bổ nghĩa cho "skills": organizational.'
    },
    {
      id: 'r3-tense-1',
      unit: 1,
      questionType: 'tenses',
      topic: 'Vòng 3: Chia thì (Trắc nghiệm)',
      question: 'Hoa has eaten healthily since she __________ to the new city. (MOVE)',
      correctAnswer: 'moved',
      options: ['A. moves', 'B. moved', 'C. has moved', 'D. is moving'],
      explanationVi: 'Mệnh đề sau since dùng thì Quá khứ đơn: moved.'
    },
  ];

  // Vòng 4: từ vựng (trắc), wordform (trắc), chia thì (viết chữ) - Cooldown 20s (Xuất hiện ngẫu nhiên 1 - 2 câu)
  const round4Questions: Question[] = [
    {
      id: 'r4-vocab-1',
      unit: 2,
      questionType: 'vocabulary',
      topic: 'Vòng 4: Từ vựng (Trắc nghiệm)',
      question: 'Her parents set a strict 10 p.m. __________ on weekdays.',
      correctAnswer: 'curfew',
      options: ['A. curfew', 'B. conflict', 'C. viewpoint', 'D. boundary'],
      explanationVi: 'Cụm từ "set a curfew": giờ giới nghiêm.'
    },
    {
      id: 'r4-wf-1',
      unit: 1,
      questionType: 'word_form',
      topic: 'Vòng 4: Word Form (Trắc nghiệm)',
      question: 'A balanced diet contributes to __________. (LONG)',
      correctAnswer: 'longevity',
      options: ['A. long', 'B. longevity', 'C. lengthen', 'D. length'],
      explanationVi: 'Sau giới từ "to" điền danh từ: longevity (tuổi thọ).'
    },
    {
      id: 'r4-tense-write-1',
      unit: 1,
      questionType: 'tenses',
      topic: 'Vòng 4: Chia thì (Viết chữ - Điền từ)',
      question: 'They (not visit) __________ their grandparents since last summer.',
      correctAnswer: 'have not visited',
      acceptableAnswers: ['have not visited', "haven't visited", 'haven’t visited'],
      options: [], // Text input mode
      explanationVi: 'Chia thì Hiện tại hoàn thành: have not visited / haven\'t visited.'
    },
    {
      id: 'r4-tense-write-2',
      unit: 2,
      questionType: 'tenses',
      topic: 'Vòng 4: Chia thì (Viết chữ - Điền từ)',
      question: 'Yesterday, Nam (buy) __________ a new grammar book.',
      correctAnswer: 'bought',
      acceptableAnswers: ['bought'],
      options: [], // Text input mode
      explanationVi: 'Dấu hiệu "Yesterday" chia Quá khứ đơn: bought.'
    },
    {
      id: 'r4-vocab-2',
      unit: 3,
      questionType: 'vocabulary',
      topic: 'Vòng 4: Từ vựng (Trắc nghiệm)',
      question: 'High __________ rate is a major problem in modern mega-cities.',
      correctAnswer: 'unemployment',
      options: ['A. unemployment', 'B. population', 'C. pollution', 'D. interaction'],
      explanationVi: 'Cụm từ "unemployment rate": tỷ lệ thất nghiệp.'
    },
    {
      id: 'r4-wf-2',
      unit: 3,
      questionType: 'word_form',
      topic: 'Vòng 4: Word Form (Trắc nghiệm)',
      question: 'We need to find a __________ solution to environmental pollution. (SUSTAIN)',
      correctAnswer: 'sustainable',
      options: ['A. sustain', 'B. sustainable', 'C. sustainability', 'D. sustainably'],
      explanationVi: 'Cần tính từ bổ nghĩa cho "solution": sustainable.'
    },
    {
      id: 'r4-tense-write-3',
      unit: 1,
      questionType: 'tenses',
      topic: 'Vòng 4: Chia thì (Viết chữ - Điền từ)',
      question: 'Look! The train (come) __________. Hurry up!',
      correctAnswer: 'is coming',
      acceptableAnswers: ['is coming'],
      options: [], // Text input mode
      explanationVi: 'Dấu hiệu "Look!" chia Hiện tại tiếp diễn: is coming.'
    },
  ];

  // Dynamic Round 4 Random Question Drawer (1-2 questions from pool + bank, filtered by grade)
  const getRandomRound4Questions = (
    count: number,
    targetGrade: AppGrade | 'all' = puzzleGrade
  ): Question[] => {
    const rawBank = [
      ...K1190_5927_UNIT1_TO_12_BANK,
      ...GRADE_8_K1190_5877_QUESTIONS,
      ...GRADE_8_K1190_50_QUESTIONS,
      ...K1883_POOL_QUESTIONS,
      ...getStoredQuestionBank(),
    ];
    const round4Candidates = rawBank.filter((q: Question) => {
      if (!q.question || !q.correctAnswer) return false;
      if (targetGrade !== 'all' && (q.grade ?? 11) !== targetGrade) return false;
      if (q.questionType === 'word_form' || q.questionType === 'vocabulary' || q.questionType === 'tenses') {
        return true;
      }
      return false;
    });

    const combinedPool =
      targetGrade === 'all' || targetGrade === 11
        ? [...round4Questions, ...round4Candidates]
        : round4Candidates.length > 0
        ? round4Candidates
        : [...round4Questions, ...round4Candidates];
    const uniquePool = Array.from(new Map(combinedPool.map((q: Question) => [q.id, q])).values());
    const shuffled = [...uniquePool].sort(() => 0.5 - Math.random());
    return shuffled.slice(0, count);
  };

  // Vòng 5: chỉ có viết câu Modal Verb - Cooldown 30s
  const round5Questions: Question[] = [
    {
      id: 'r5-modal-write-1',
      unit: 2,
      questionType: 'modal_verb_order',
      topic: 'Vòng 5: Viết câu Modal Verb (Viết chữ)',
      question: 'Viết modal verb thích hợp điền vào chỗ trống:\n"It is strictly forbidden for students to cheat during exams."\n➔ Students __________ cheat during exams.',
      correctAnswer: 'mustn\'t',
      acceptableAnswers: ['mustn\'t', 'must not', 'mustnt', 'mustn’t'],
      options: [], // Text input mode
      explanationVi: 'Cấm đoán tuyệt đối dùng: mustn\'t / must not.'
    },
    {
      id: 'r5-modal-write-2',
      unit: 2,
      questionType: 'modal_verb_order',
      topic: 'Vòng 5: Viết câu Modal Verb (Viết chữ)',
      question: 'Viết modal verb thích hợp điền vào chỗ trống:\n"It is a good idea for you to talk to your parents about your problems."\n➔ You __________ talk to your parents about your problems.',
      correctAnswer: 'should',
      acceptableAnswers: ['should', 'ought to'],
      options: [], // Text input mode
      explanationVi: 'Lời khuyên tốt dùng: should / ought to.'
    },
    {
      id: 'r5-modal-write-3',
      unit: 2,
      questionType: 'modal_verb_order',
      topic: 'Vòng 5: Viết câu Modal Verb (Viết chữ)',
      question: 'Viết modal verb thích hợp điền vào chỗ trống:\n"According to school rules, all students are required to wear uniforms on Mondays."\n➔ All students __________ wear uniforms on Mondays.',
      correctAnswer: 'have to',
      acceptableAnswers: ['have to', 'must'],
      options: [], // Text input mode
      explanationVi: 'Quy định bắt buộc dùng: have to / must.'
    },
  ];

  // Harder equal-difficulty question picker across Multiple Choice, Wordform, Tenses, Sentence Rewrite
  const getHardBalancedPool = (
    category: 'mixed_hard' | 'multiple_choice' | 'word_form' | 'tenses' | 'sentence_rewrite',
    targetGrade: AppGrade | 'all' = puzzleGrade
  ): Question[] => {
    const stored = getStoredQuestionBank();
    const combined = [
      ...K1190_5927_UNIT1_TO_12_BANK,
      ...GRADE_8_K1190_5877_QUESTIONS,
      ...GRADE_8_K1190_50_QUESTIONS,
      ...K1883_POOL_QUESTIONS,
      ...stored,
    ];
    const uniqueAll = Array.from(new Map(combined.map((q) => [q.id, q])).values());
    const gradeFiltered =
      targetGrade === 'all'
        ? uniqueAll
        : uniqueAll.filter((q) => (q.grade ?? 11) === targetGrade);
    const unique = gradeFiltered.length > 0 ? gradeFiltered : uniqueAll;

    const byMcq = unique.filter(
      (q) =>
        (q.options && q.options.length >= 2) &&
        q.questionType !== 'word_form' &&
        q.questionType !== 'tenses' &&
        q.questionType !== 'tense_form' &&
        q.questionType !== 'sentence_transformation'
    );
    const byWf = unique.filter((q) => q.questionType === 'word_form');
    const byTenses = unique.filter((q) => q.questionType === 'tenses' || q.questionType === 'tense_form');
    const byRewrite = unique.filter(
      (q) => q.questionType === 'sentence_transformation' || q.questionType === 'modal_verb_order'
    );

    if (category === 'multiple_choice' && byMcq.length > 0) return byMcq;
    if (category === 'word_form' && byWf.length > 0) return byWf;
    if (category === 'tenses' && byTenses.length > 0) return byTenses;
    if (category === 'sentence_rewrite' && byRewrite.length > 0) return byRewrite;

    // Equal-weight balanced mix across all 4 categories filtered by Easy vs Hard
    const prioritizeByDifficulty = (arr: Question[]) => {
      const matched =
        puzzleDifficulty === 'easy'
          ? arr.filter((q) => q.difficulty === 'basic' || q.difficulty === 'medium' || !q.difficulty)
          : arr.filter((q) => q.difficulty === 'advanced' || q.difficulty === 'medium');
      return matched.length >= 4 ? matched : arr;
    };
    const buckets = [
      prioritizeByDifficulty(byMcq),
      prioritizeByDifficulty(byWf),
      prioritizeByDifficulty(byTenses),
      prioritizeByDifficulty(byRewrite),
    ].filter((b) => b.length > 0);
    if (buckets.length === 0) return unique;
    const pickedBucket = buckets[Math.floor(Math.random() * buckets.length)];
    return pickedBucket;
  };

  // Helper to pick questions pool based on active round or hard mixed mode
  const getRoundQuestionPool = (roundNum: number): Question[] => {
    if (gameMode === 'k1183' || gameMode === 'free') {
      return getHardBalancedPool(hardQuizCategory, puzzleGrade);
    }
    if (puzzleGrade !== 11) {
      return getHardBalancedPool(hardQuizCategory, puzzleGrade);
    }
    switch (roundNum) {
      case 2:
        return round2Questions;
      case 3:
        return round3Questions;
      case 4:
        return round4Questions;
      case 5:
        return round5Questions;
      case 1:
      default:
        return round1Questions;
    }
  };

  // Played images history in tournament to avoid duplicates
  const [playedImageUrls, setPlayedImageUrls] = useState<string[]>([]);

  // Thorough shuffling algorithm for 6x6 tiles ("lộn xộn xíu")
  const generateShuffledTiles = (): PuzzleTile[] => {
    const initialTiles: PuzzleTile[] = Array.from({ length: totalTiles }, (_, index) => ({
      id: index,
      currentPos: index,
      correctPos: index,
    }));

    const shuffled = [...initialTiles];
    for (let pass = 0; pass < 3; pass++) {
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i].currentPos, shuffled[j].currentPos] = [shuffled[j].currentPos, shuffled[i].currentPos];
      }
    }

    const displacedCount = shuffled.filter((t) => t.currentPos !== t.correctPos).length;
    if (displacedCount < 28) {
      const tempPos = shuffled[0].currentPos;
      shuffled[0].currentPos = shuffled[15].currentPos;
      shuffled[15].currentPos = tempPos;
    }

    shuffled.sort((a, b) => a.currentPos - b.currentPos);
    return shuffled;
  };

  // Helper to pick next random image for tournament
  const getNextTournamentImage = (currentHistory: string[]): string => {
    const unplayed = verticalImages.filter((img) => !currentHistory.includes(img.url));
    const pool = unplayed.length > 0 ? unplayed : verticalImages;
    const picked = pool[Math.floor(Math.random() * pool.length)].url;
    return picked;
  };

  // Initialize single puzzle board
  const initPuzzle = (imgUrl: string) => {
    const shuffled = generateShuffledTiles();
    setTiles(shuffled);
    setDraggedIndex(null);
    setIsCompleted(false);
    setMovesCount(0);
    setSecondsLeft(getRoundCooldown(currentRound));
    setIsTimerActive(true);
    setActiveQuestionModal(null);
  };

  useEffect(() => {
    initPuzzle(selectedImage);
  }, [selectedImage, currentRound]);

  // Start 5-Round Tournament Mode (Easy 14m or Hard 12m)
  const handleStartTournament = (difficultyOverride?: 'easy' | 'hard') => {
    const activeDiff = difficultyOverride || puzzleDifficulty;
    if (difficultyOverride) {
      setPuzzleDifficulty(difficultyOverride);
    }
    setGameMode('tournament');
    setTournamentStatus('playing');
    setCurrentRound(1);
    setCompletedRounds(0);
    setTournamentTimeLeft(activeDiff === 'easy' ? 14 * 60 : 12 * 60);
    setLastEloDelta(0);

    const randomImg = verticalImages[Math.floor(Math.random() * verticalImages.length)].url;
    setPlayedImageUrls([randomImg]);
    setSelectedImage(randomImg);
    initPuzzle(randomImg);
  };

  // Tournament Timer Effect (12 minutes total)
  useEffect(() => {
    if (gameMode !== 'tournament' || tournamentStatus !== 'playing') return;

    const timer = setInterval(() => {
      setTournamentTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          finishTournamentAndCalculateElo(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [gameMode, tournamentStatus, completedRounds]);

  // Round-specific hint cooldown timer
  useEffect(() => {
    if (!isTimerActive || isCompleted || activeQuestionModal !== null) return;

    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          if (gameMode === 'k1183' || gameMode === 'free') {
            const hardPool = getHardBalancedPool(hardQuizCategory, puzzleGrade);
            const randomQ = hardPool[Math.floor(Math.random() * hardPool.length)] || K1883_POOL_QUESTIONS[0];
            setActiveQuestionModal({
              questions: [randomQ],
              currentIndex: 0,
              userAnswer: '',
              isCorrect: undefined,
            });
          } else if (currentRound === 4) {
            // Vòng 4: Xuất hiện ngẫu nhiên 1 - 2 câu từ ngân hàng câu hỏi
            const count = Math.floor(Math.random() * 2) + 1;
            const qList = getRandomRound4Questions(count, puzzleGrade);
            setActiveQuestionModal({
              questions: qList,
              currentIndex: 0,
              userAnswer: '',
              isCorrect: undefined,
            });
          } else {
            const activePool = getRoundQuestionPool(currentRound);
            const randomQ = activePool[Math.floor(Math.random() * activePool.length)];
            setActiveQuestionModal({
              questions: [randomQ],
              currentIndex: 0,
              userAnswer: '',
              isCorrect: undefined,
            });
          }
          return getRoundCooldown(currentRound);
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isTimerActive, isCompleted, activeQuestionModal, currentRound, gameMode, hardQuizCategory, puzzleGrade, puzzleDifficulty]);

  // Calculate ELO Delta according to strict user specifications
  const finishTournamentAndCalculateElo = (isFull5Victory: boolean) => {
    setTournamentStatus('finished');

    const correctTilesCount = tiles.filter((t) => t.currentPos === t.correctPos).length;
    const activeRoundProgressPct = (correctTilesCount / totalTiles) * 100;

    let delta = 0;
    const passedRounds = isFull5Victory ? 5 : completedRounds;

    if (passedRounds === 0) {
      if (activeRoundProgressPct < 50) {
        delta = -75;
      } else {
        delta = -45;
      }
    } else if (passedRounds === 1) {
      delta = -25;
    } else if (passedRounds === 2) {
      delta = -7;
    } else if (passedRounds === 3) {
      delta = 7;
    } else if (passedRounds === 4) {
      delta = 15;
    } else if (passedRounds === 5) {
      delta = 30;
    }

    setLastEloDelta(delta);

    if (profile && onRefreshProfile) {
      const oldElo = profile.elo ?? 1300;
      const newElo = Math.max(0, Math.min(2500, oldElo + delta));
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
            score: passedRounds,
            examTitle: `Thử Thách Ghép Hình 6x6 (${puzzleDifficulty === 'easy' ? 'Dễ 14p' : 'Khó 12p'} • ${passedRounds}/5 Vòng)`,
            tier: newTier,
          },
          ...(profile.eloHistory || []),
        ],
      };

      saveStudentProfile(updatedProfile);
      onRefreshProfile();
    }
  };

  // Core Swap execution
  const executeSwap = (idx1: number, idx2: number) => {
    const newTiles = [...tiles];
    const pos1 = newTiles[idx1].currentPos;
    const pos2 = newTiles[idx2].currentPos;

    newTiles[idx1].currentPos = pos2;
    newTiles[idx2].currentPos = pos1;

    newTiles.sort((a, b) => a.currentPos - b.currentPos);
    setTiles(newTiles);
    setMovesCount((prev) => prev + 1);

    const checkWin = newTiles.every((t) => t.currentPos === t.correctPos);
    if (checkWin) {
      setIsCompleted(true);
      setIsTimerActive(false);

      if (gameMode === 'tournament') {
        const nextCompleted = completedRounds + 1;
        setCompletedRounds(nextCompleted);

        if (nextCompleted >= 5) {
          finishTournamentAndCalculateElo(true);
        } else {
          setTimeout(() => {
            setCurrentRound(nextCompleted + 1);
            setTournamentTimeLeft((prev) => prev + 120); // +2 phút thưởng!
            const nextImg = getNextTournamentImage(playedImageUrls);
            setPlayedImageUrls((prev) => [...prev, nextImg]);
            setSelectedImage(nextImg);
            initPuzzle(nextImg);
          }, 1500);
        }
      }
    }
  };

  // Drag and Drop Handlers (Kéo Nhanh, Kéo Dọc, Kéo Chéo)
  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, index: number) => {
    if (isCompleted) return;
    setDraggedIndex(index);
    setSelectedTileIndex(null);
    e.dataTransfer.setData('text/plain', index.toString());
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>, dropIndex: number) => {
    e.preventDefault();
    if (draggedIndex === null || isCompleted) return;

    if (!isMoveAllowed(draggedIndex, dropIndex)) {
      setDraggedIndex(null);
      return;
    }

    executeSwap(draggedIndex, dropIndex);
    setDraggedIndex(null);
  };

  // Tap / Click to Select & Quick Swap (Bấm ô A -> Bấm ô B để hoán đổi nhanh)
  const handleTileClick = (index: number) => {
    if (isCompleted) return;

    if (selectedTileIndex === null) {
      setSelectedTileIndex(index);
    } else if (selectedTileIndex === index) {
      setSelectedTileIndex(null);
    } else {
      if (isMoveAllowed(selectedTileIndex, index)) {
        executeSwap(selectedTileIndex, index);
      }
      setSelectedTileIndex(null);
    }
  };

  // Submit answer for popup hint question
  const handleSubmitPopupAnswer = () => {
    if (!activeQuestionModal || activeQuestionModal.questions.length === 0) return;

    const currentQ = activeQuestionModal.questions[activeQuestionModal.currentIndex];
    if (!currentQ) return;

    const normalizePopup = (s: string) =>
      s.replace(/’/g, "'").toLowerCase().replace(/[.,;!?]+$/g, '').replace(/\s+/g, ' ').trim();
    const userAns = normalizePopup(activeQuestionModal.userAnswer);
    const correctAns = normalizePopup(currentQ.correctAnswer);
    const expectedAns = currentQ.expectedTextAnswer ? normalizePopup(currentQ.expectedTextAnswer) : '';
    const acceptable = currentQ.acceptableAnswers?.map((a) => normalizePopup(a)) || [];

    const isCorrect =
      userAns === correctAns ||
      (!!expectedAns && userAns === expectedAns) ||
      acceptable.includes(userAns) ||
      userAns.replace(/^[a-d][.\s:)]+/i, '').trim() === correctAns;

    setActiveQuestionModal((prev) => (prev ? { ...prev, isCorrect } : null));

    setTimeout(() => {
      if (isCorrect) {
        if (activeQuestionModal.currentIndex + 1 < activeQuestionModal.questions.length) {
          // Move to 2nd question in Round 4 challenge
          setActiveQuestionModal((prev) =>
            prev
              ? {
                  ...prev,
                  currentIndex: prev.currentIndex + 1,
                  userAnswer: '',
                  isCorrect: undefined,
                }
              : null
          );
          return;
        }

        const wrongTile = tiles.find((t) => t.currentPos !== t.correctPos);
        if (wrongTile) {
          const correctSpotTile = tiles.find((t) => t.correctPos === wrongTile.correctPos);
          if (correctSpotTile) {
            const tempPos = wrongTile.currentPos;
            wrongTile.currentPos = correctSpotTile.currentPos;
            correctSpotTile.currentPos = tempPos;
            const sorted = [...tiles].sort((a, b) => a.currentPos - b.currentPos);
            setTiles(sorted);
            if (sorted.every((t) => t.currentPos === t.correctPos)) {
              setIsCompleted(true);
              setIsTimerActive(false);

              if (gameMode === 'tournament') {
                const nextCompleted = completedRounds + 1;
                setCompletedRounds(nextCompleted);
                if (nextCompleted >= 5) {
                  finishTournamentAndCalculateElo(true);
                } else {
                  setCurrentRound(nextCompleted + 1);
                  setTournamentTimeLeft((prev) => prev + 120);
                  const nextImg = verticalImages[Math.floor(Math.random() * verticalImages.length)].url;
                  setSelectedImage(nextImg);
                  initPuzzle(nextImg);
                }
              }
            }
          }
        }
      } else {
        const newTiles = [...tiles];
        const idx1 = Math.floor(Math.random() * newTiles.length);
        const idx2 = Math.floor(Math.random() * newTiles.length);
        const temp = newTiles[idx1].currentPos;
        newTiles[idx1].currentPos = newTiles[idx2].currentPos;
        newTiles[idx2].currentPos = temp;
        newTiles.sort((a, b) => a.currentPos - b.currentPos);
        setTiles(newTiles);
      }
      setActiveQuestionModal(null);
      setSecondsLeft(getRoundCooldown(currentRound));
    }, 1200);
  };

  const scrollThumbnails = (direction: 'left' | 'right') => {
    if (scrollContainerRef.current) {
      const amount = direction === 'left' ? -250 : 250;
      scrollContainerRef.current.scrollBy({ left: amount, behavior: 'smooth' });
    }
  };

  const formatMinutes = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 space-y-6 relative">
      {/* Mode Selector Header Banner */}
      <div className="bg-gradient-to-r from-indigo-900 via-purple-900 to-indigo-950 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-amber-300 text-xs font-bold border border-white/20">
            <Move className="w-4 h-4 animate-pulse" />
            {gameMode === 'k1183'
              ? `Sắp Xếp Hình 6x6 • Ôn Nâng Cao (${puzzleGrade === 'all' ? 'Lớp 8 + 9 + 11 + 12' : `Lớp ${puzzleGrade}`} • Không ELO)`
              : `Sắp Xếp Hình 6x6 (${puzzleGrade === 'all' ? 'Lớp 8 + 9 + 11 + 12' : `Lớp ${puzzleGrade}`} • Đấu Trường 5 Vòng ELO)`}
          </div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight">
            {gameMode === 'tournament'
              ? `Thử Thách 5 Vòng • Vòng ${currentRound}/5`
              : gameMode === 'k1183'
              ? `Sắp Xếp Hình 6x6 — ${puzzleGrade === 'all' ? 'Cả 4 Lớp (8, 9, 11, 12)' : `Lớp ${puzzleGrade}`} (Không ELO)`
              : 'Sắp Xếp Hình 6x6 Kéo Thả Trái/Phải/Lên/Xuống'}
          </h1>
          <p className="text-xs sm:text-sm text-indigo-200 leading-relaxed">
            {gameMode === 'tournament'
              ? `Vòng ${currentRound}: Hồi chiêu gợi ý ${currentCooldown}s. Hoàn thành 1 hình được cộng ngay +2 phút thưởng!`
              : gameMode === 'k1183'
              ? 'Chọn khối lớp (8, 11, 12 hoặc cả 3 lớp) và trả lời câu hỏi Khó (Trắc nghiệm, Word Form, Chia thì, Viết câu) để ghép ô 6x6 nhanh hơn.'
              : 'Chọn trong danh sách hình ảnh bên dưới để luyện tập xếp hình tự do.'}
          </p>
        </div>

        <div className="flex flex-col items-center sm:items-end gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setGameMode('k1183')}
              className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all ${
                gameMode === 'k1183' ? 'bg-emerald-400 text-emerald-950 shadow-md' : 'bg-white/20 hover:bg-white/30 text-white'
              }`}
            >
              Ôn Theo Lớp (Không ELO)
            </button>
            <button
              type="button"
              onClick={() => setGameMode('free')}
              className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all ${
                gameMode === 'free' ? 'bg-amber-400 text-amber-950 shadow-md' : 'bg-white/20 hover:bg-white/30 text-white'
              }`}
            >
              Luyện Tự Do
            </button>
            <button
              type="button"
              onClick={() => handleStartTournament()}
              className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 ${
                gameMode === 'tournament' ? 'bg-amber-400 text-amber-950 shadow-md' : 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-lg'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              Đấu Trường 5 Vòng ({difficultyMinutes} phút)
            </button>
          </div>

          {gameMode === 'tournament' && tournamentStatus === 'playing' && (
            <div className="bg-white/20 backdrop-blur-md px-4 py-2 rounded-xl text-center border border-amber-300/40 tabular-nums">
              <div className="text-[10px] text-amber-200 uppercase font-bold">
                {puzzleDifficulty === 'easy' ? 'Dễ (14p)' : 'Khó (12p)'} • Thời gian 5 vòng còn lại
              </div>
              <div className="text-xl font-black text-amber-300 font-mono flex items-center justify-center gap-1">
                <Clock className="w-4 h-4 animate-spin" />
                <span>{formatMinutes(tournamentTimeLeft)}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* TOURNAMENT ELO RULES BADGE CARD */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-black uppercase text-slate-800 flex items-center gap-1.5">
            <Award className="w-4 h-4 text-purple-600" />
            Quy Định Hồi Chiêu Gợi Ý & Loại Câu Hỏi Theo Vòng
          </span>
          <span className="text-xs font-mono font-bold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-full border border-indigo-200">
            Vòng {currentRound}/5 • Hồi chiêu: {currentCooldown}s
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 text-[10px] font-bold">
          <div className={`p-2.5 rounded-xl border transition-all ${currentRound === 1 ? 'bg-indigo-100 border-indigo-500 ring-2 ring-indigo-300' : 'bg-slate-50 border-slate-200'}`}>
            <div>Vòng 1 (Hồi chiêu 30s)</div>
            <div className="text-slate-500 font-normal">Trắc nghiệm tổng hợp</div>
          </div>
          <div className={`p-2.5 rounded-xl border transition-all ${currentRound === 2 ? 'bg-indigo-100 border-indigo-500 ring-2 ring-indigo-300' : 'bg-slate-50 border-slate-200'}`}>
            <div>Vòng 2 (Hồi chiêu 25s)</div>
            <div className="text-slate-500 font-normal">Trắc nghiệm tổng hợp</div>
          </div>
          <div className={`p-2.5 rounded-xl border transition-all ${currentRound === 3 ? 'bg-indigo-100 border-indigo-500 ring-2 ring-indigo-300' : 'bg-slate-50 border-slate-200'}`}>
            <div>Vòng 3 (Hồi chiêu 15s)</div>
            <div className="text-indigo-700 font-normal">Từ vựng, Word Form, Chia thì (Trắc nghiệm)</div>
          </div>
          <div className={`p-2.5 rounded-xl border transition-all ${currentRound === 4 ? 'bg-indigo-100 border-indigo-500 ring-2 ring-indigo-300' : 'bg-slate-50 border-slate-200'}`}>
            <div>Vòng 4 (Hồi chiêu 20s)</div>
            <div className="text-indigo-700 font-normal">Ngẫu nhiên 1 - 2 câu: Từ vựng (trắc), Word Form (trắc), Chia thì (VIẾT CHỮ)</div>
          </div>
          <div className={`p-2.5 rounded-xl border transition-all ${currentRound === 5 ? 'bg-purple-100 border-purple-500 ring-2 ring-purple-300' : 'bg-slate-50 border-slate-200'}`}>
            <div>Vòng 5 (Hồi chiêu 30s)</div>
            <div className="text-purple-800 font-normal">CHỈ CÓ VIẾT CÂU MODAL VERB</div>
          </div>
        </div>
      </div>

      {/* THANH CUỘN TRỤC NGANG CHỌN 22 HÌNH ẢNH DỌC */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
            {gameMode === 'tournament' ? (
              <span className="text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200 flex items-center gap-1">
                <span>🔒 Đấu Trường 5 Vòng: Tự động chọn hình NGẪU NHIÊN theo từng vòng</span>
              </span>
            ) : (
              <span>Danh sách {verticalImages.length} hình ảnh xếp hình (Ảnh bạn gửi &amp; Hàn Thuyên)</span>
            )}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => scrollThumbnails('left')}
              className="p-1 rounded-lg border border-slate-200 hover:bg-indigo-50 text-slate-600"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollThumbnails('right')}
              className="p-1 rounded-lg border border-slate-200 hover:bg-indigo-50 text-slate-600"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div
          ref={scrollContainerRef}
          className="flex gap-3 overflow-x-auto pb-3 scrollbar-thin scrollbar-thumb-indigo-300 scrollbar-track-transparent snap-x"
        >
          {verticalImages.map((img) => {
            const isSelected = selectedImage === img.url;
            return (
              <div
                key={img.id}
                onClick={() => {
                  if (gameMode === 'tournament') return;
                  setSelectedImage(img.url);
                  initPuzzle(img.url);
                }}
                className={`w-[105px] sm:w-[125px] shrink-0 rounded-2xl border-2 transition-all overflow-hidden snap-start relative group bg-white shadow-xs ${
                  gameMode === 'tournament' ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
                } ${
                  isSelected ? 'border-indigo-600 ring-2 ring-indigo-300 scale-105 shadow-md' : 'border-slate-200 hover:border-indigo-300'
                }`}
              >
                <div className="aspect-[3/4] w-full bg-slate-900 relative overflow-hidden">
                  <img
                    src={getCleanImageUrl(img.url)}
                    alt={img.name}
                    className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300"
                    onError={(e) => {
                      const target = e.currentTarget;
                      if (!target.src.includes('unsplash')) {
                        target.src = 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=600&auto=format&fit=crop';
                      }
                    }}
                  />
                  {isSelected && (
                    <div className="absolute inset-0 bg-indigo-900/30 flex items-center justify-center backdrop-blur-[0.5px]">
                      <div className="w-7 h-7 rounded-full bg-indigo-600 text-white flex items-center justify-center text-xs font-bold shadow-md">
                        {gameMode === 'tournament' ? '🎲' : '✓'}
                      </div>
                    </div>
                  )}
                </div>
                <div className="p-1.5 bg-white text-center">
                  <span className="text-[10px] font-bold text-slate-800 truncate block">{img.name}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* MAIN PUZZLE BOARD 6X6 CONTAINER */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-md flex flex-col items-center space-y-5">
        <div className="flex items-center justify-between w-full max-w-md px-2 text-xs font-bold text-slate-700">
          <span>
            {gameMode === 'tournament' ? `Vòng ${currentRound}/5 (Hồi chiêu: ${currentCooldown}s)` : 'Bảng Kéo Thả 6x6 (Mờ 0%)'}
          </span>
          <span className={isCompleted ? 'text-emerald-600 font-black' : 'text-indigo-600'}>
            {isCompleted ? '🎉 Đã khớp hoàn chỉnh!' : `Bước kéo: ${movesCount}`}
          </span>
        </div>

        {/* Difficulty (Dễ 14 phút / Khó 12 phút) + Grade Selector + Question Category */}
        <div className="w-full max-w-md bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2.5">
          <div className="space-y-1.5 border-b border-slate-200 pb-2">
            <div className="flex items-center justify-between text-[11px] font-black text-slate-800">
              <span>Chọn độ khó xếp hình 6x6:</span>
              <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md tabular-nums">
                {puzzleDifficulty === 'easy' ? 'Dễ • 14 phút' : 'Khó • 12 phút'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setPuzzleDifficulty('easy');
                  if (gameMode === 'tournament' && tournamentStatus !== 'playing') {
                    setTournamentTimeLeft(14 * 60);
                  }
                }}
                className={`py-2 px-2.5 rounded-lg text-[11px] font-black transition-all flex items-center justify-between ${
                  puzzleDifficulty === 'easy'
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-emerald-50'
                }`}
              >
                <span>Dễ (Easy)</span>
                <span className="font-mono">14 phút</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPuzzleDifficulty('hard');
                  if (gameMode === 'tournament' && tournamentStatus !== 'playing') {
                    setTournamentTimeLeft(12 * 60);
                  }
                }}
                className={`py-2 px-2.5 rounded-lg text-[11px] font-black transition-all flex items-center justify-between ${
                  puzzleDifficulty === 'hard'
                    ? 'bg-rose-600 text-white shadow-2xs'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-rose-50'
                }`}
              >
                <span>Khó (Hard)</span>
                <span className="font-mono">12 phút</span>
              </button>
            </div>
          </div>

          <div className="space-y-1.5 border-b border-slate-200 pb-2">
            <div className="flex items-center justify-between text-[11px] font-black text-slate-800">
              <span>Chọn khối lớp câu hỏi 6x6:</span>
              <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md tabular-nums">
                Hồi chiêu: {secondsLeft}s
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {([
                { id: 8 as const, label: 'Lớp 8' },
                { id: 9 as const, label: 'Lớp 9' },
                { id: 11 as const, label: 'Lớp 11' },
                { id: 12 as const, label: 'Lớp 12' },
                { id: 'all' as const, label: 'Cả 4 lớp' },
              ]).map((g) => (
                <button
                  key={String(g.id)}
                  type="button"
                  onClick={() => setPuzzleGrade(g.id)}
                  className={`py-1.5 px-1.5 rounded-lg text-[10px] font-black transition-all ${
                    puzzleGrade === g.id
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-emerald-50'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>

          <div className="text-[11px] font-black text-slate-700">
            Chọn dạng câu hỏi ({puzzleDifficulty === 'easy' ? 'Dễ 14p' : 'Khó 12p'}):
          </div>
          <div className="flex flex-wrap gap-1.5">
            {([
              { id: 'mixed_hard', label: 'Ngẫu nhiên (Cả 4 dạng)' },
              { id: 'multiple_choice', label: 'Trắc nghiệm' },
              { id: 'word_form', label: 'Wordform' },
              { id: 'tenses', label: 'Chia thì' },
              { id: 'sentence_rewrite', label: 'Viết câu' },
            ] as const).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setHardQuizCategory(cat.id)}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all ${
                  hardQuizCategory === cat.id
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-indigo-50'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Aspect Ratio Mode Selector Header */}
        <div className="flex flex-wrap items-center justify-between w-full max-w-md gap-2 px-1">
          <span className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            Tỉ lệ xếp trên xuống dưới (0% méo):
          </span>
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setAspectMode('auto')}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all ${
                aspectMode === 'auto'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Tự động căn chuẩn tỉ lệ gốc 100% không méo"
            >
              Tự động (Chuẩn Gốc)
            </button>
            <button
              type="button"
              onClick={() => setAspectMode('3:4')}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all ${
                aspectMode === '3:4'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Khung 3:4
            </button>
            <button
              type="button"
              onClick={() => setAspectMode('9:16')}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all ${
                aspectMode === '9:16'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Khung 9:16
            </button>
            <button
              type="button"
              onClick={() => setAspectMode('1:1')}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all ${
                aspectMode === '1:1'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Khung 1:1
            </button>
          </div>
        </div>

        {/* Top-to-Bottom Proportional Puzzle Column Frame */}
        <div className="w-full max-w-[420px] flex flex-col gap-1.5">
          {/* Proportional Top Edge Strip (Đầu ảnh gốc -> Xếp từ trên xuống dưới) */}
          <div className="rounded-t-2xl overflow-hidden border border-indigo-200 bg-slate-900 relative shadow-2xs">
            <div
              className="w-full opacity-90"
              style={{
                aspectRatio: `${getEffectiveAspectRatio() * 6}`,
                backgroundImage: `url("${getCleanImageUrl(selectedImage)}")`,
                backgroundSize: '100% auto',
                backgroundPosition: 'top center',
              }}
            />
            <div className="bg-indigo-950/85 text-indigo-100 text-[10px] font-black px-2.5 py-1 flex items-center justify-between">
              <span>⬆️ ĐỈNH ẢNH (Hàng 1) • Tỉ lệ {getEffectiveAspectRatio().toFixed(2)}</span>
              <span>Xếp từ trên ➔ xuống dưới</span>
            </div>
          </div>

          {/* 6x6 Grid Container */}
          <div
            className="grid grid-cols-6 gap-0.5 w-full bg-slate-900 p-2 rounded-xl shadow-inner relative transition-all duration-300"
            style={{ aspectRatio: `${getEffectiveAspectRatio()}` }}
          >
            {tiles.map((tile, index) => {
              const isCorrectPosition = tile.currentPos === tile.correctPos;
              const isDragged = draggedIndex === index;
              const isSelected = selectedTileIndex === index;

              let isValidTarget = false;
              if (draggedIndex !== null && draggedIndex !== index) {
                isValidTarget = isMoveAllowed(draggedIndex, index);
              } else if (selectedTileIndex !== null && selectedTileIndex !== index) {
                isValidTarget = isMoveAllowed(selectedTileIndex, index);
              }

              const row = Math.floor(tile.correctPos / gridSize);
              const col = tile.correctPos % gridSize;
              const bgPosX = (col / (gridSize - 1)) * 100;
              const bgPosY = (row / (gridSize - 1)) * 100;

              return (
                <div
                  key={tile.id}
                  draggable={!isCompleted}
                  onDragStart={(e) => handleDragStart(e, index)}
                  onDragOver={handleDragOver}
                  onDrop={(e) => handleDrop(e, index)}
                  onClick={() => handleTileClick(index)}
                  className={`relative cursor-pointer overflow-hidden rounded-[2px] transition-all border ${
                    isDragged
                      ? 'opacity-40 scale-95 border-amber-400 ring-2 ring-amber-400 z-20'
                      : isSelected
                      ? 'ring-4 ring-amber-400 border-amber-400 scale-[1.04] z-30 shadow-lg animate-pulse'
                      : isValidTarget
                      ? 'ring-2 ring-amber-300 border-amber-300 scale-[1.02] z-10'
                      : isCorrectPosition && isCompleted
                      ? 'border-emerald-500'
                      : 'border-slate-700/40 hover:border-indigo-400'
                  }`}
                  style={{
                    backgroundImage: `url("${getCleanImageUrl(selectedImage)}")`,
                    backgroundSize: `${gridSize * 100}% ${gridSize * 100}%`,
                    backgroundPosition: `${bgPosX}% ${bgPosY}%`,
                  }}
                >
                  <div className="absolute top-0.5 left-0.5 bg-black/70 text-white font-mono text-[7px] px-0.5 rounded pointer-events-none">
                    {tile.id + 1}
                  </div>
                  {isSelected && (
                    <div className="absolute inset-0 bg-amber-400/20 flex items-center justify-center pointer-events-none">
                      <span className="text-[9px] font-black text-amber-950 bg-amber-300 px-1 rounded shadow-xs">
                        CHỌN
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Proportional Bottom Edge Strip (Đáy ảnh gốc -> Khớp hàng cuối) */}
          <div className="rounded-b-2xl overflow-hidden border border-indigo-200 bg-slate-900 relative shadow-2xs">
            <div className="bg-indigo-950/85 text-emerald-200 text-[10px] font-black px-2.5 py-1 flex items-center justify-between">
              <span>⬇️ ĐÁY ẢNH (Hàng 6) • Đúng tỉ lệ gốc</span>
              <span>Hoàn thiện 36/36 mảnh</span>
            </div>
            <div
              className="w-full opacity-90"
              style={{
                aspectRatio: `${getEffectiveAspectRatio() * 6}`,
                backgroundImage: `url("${getCleanImageUrl(selectedImage)}")`,
                backgroundSize: '100% auto',
                backgroundPosition: 'bottom center',
              }}
            />
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => initPuzzle(selectedImage)}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1.5 transition-all"
          >
            <Shuffle className="w-3.5 h-3.5" />
            Xáo trộn lộn xộn lại
          </button>
          <button
            type="button"
            onClick={() => setIsCropModalOpen(true)}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-sm"
          >
            <Scissors className="w-3.5 h-3.5" />
            Cắt hình & Tải về (28 kiểu lưới 1x1 ➔ 6x6)
          </button>
        </div>
      </div>

      {/* TOURNAMENT RESULT MODAL */}
      {tournamentStatus === 'finished' && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 text-center space-y-5 shadow-2xl border border-indigo-100">
            <div className="w-16 h-16 bg-gradient-to-tr from-amber-500 to-purple-600 text-white rounded-2xl flex items-center justify-center mx-auto shadow-lg">
              <Trophy className="w-8 h-8" />
            </div>

            <div className="space-y-1">
              <h2 className="text-xl font-black text-slate-900">
                KẾT QUẢ THỬ THÁCH 5 VÒNG
              </h2>
              <p className="text-xs text-slate-500">
                Bạn đã hoàn thành <strong>{completedRounds} / 5 Vòng</strong> ghép hình 6x6.
              </p>
            </div>

            <div
              className={`p-4 rounded-2xl border text-lg font-black font-mono flex items-center justify-center gap-2 ${
                lastEloDelta > 0
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                  : 'bg-rose-50 border-rose-300 text-rose-700'
              }`}
            >
              <Zap className="w-5 h-5 fill-amber-400 text-amber-400" />
              <span>{lastEloDelta > 0 ? `+${lastEloDelta}` : lastEloDelta} ELO</span>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-200">
              {lastEloDelta > 0
                ? 'Xuất sắc! Bạn đã tăng thêm điểm ELO xếp hạng trên Hồ sơ học sinh.'
                : 'Cố gắng ở lần thử tiếp theo để vượt qua đủ 5 vòng nhé!'}
            </p>

            <button
              type="button"
              onClick={() => handleStartTournament()}
              className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs shadow-lg transition-all"
            >
              Thách đấu lại Đấu Trường 5 Vòng ({difficultyMinutes} phút)
            </button>
          </div>
        </div>
      )}

      {/* Hint Question Modal Popup (MCQ or Text Input Mode) */}
      {activeQuestionModal && activeQuestionModal.questions[activeQuestionModal.currentIndex] && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-indigo-100 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-rose-500 animate-ping" />
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">
                  {gameMode === 'k1183'
                    ? `Ôn ${puzzleGrade === 'all' ? 'Lớp 8·9·11·12' : `Lớp ${puzzleGrade}`} (Không ELO) • Hồi chiêu ${currentCooldown}s`
                    : `Thử Thách Vòng ${currentRound} • Câu ${activeQuestionModal.currentIndex + 1}/${activeQuestionModal.questions.length} (Hồi Chiêu ${currentCooldown}s)`}
                </h3>
              </div>
              {!activeQuestionModal.questions[activeQuestionModal.currentIndex].hideWordHint && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800">
                  {activeQuestionModal.questions[activeQuestionModal.currentIndex].topic || `Vòng ${currentRound}`}
                </span>
              )}
            </div>

            <p className="text-sm font-bold text-slate-900 leading-snug whitespace-pre-line">
              {activeQuestionModal.questions[activeQuestionModal.currentIndex].question}
            </p>

            {/* Render MCQ Buttons or Text Input depending on round requirements */}
            {activeQuestionModal.questions[activeQuestionModal.currentIndex].options &&
            activeQuestionModal.questions[activeQuestionModal.currentIndex].options!.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {activeQuestionModal.questions[activeQuestionModal.currentIndex].options!.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() =>
                      setActiveQuestionModal((prev) => (prev ? { ...prev, userAnswer: opt } : null))
                    }
                    className={`p-3 rounded-xl text-xs font-bold text-left border transition-all ${
                      activeQuestionModal.userAnswer === opt
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-md'
                        : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border-slate-200'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            ) : (
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700 flex items-center gap-1">
                  <Edit3 className="w-4 h-4 text-indigo-600" />
                  <span>Điền đáp án câu trả lời vào ô bên dưới:</span>
                </label>
                <input
                  type="text"
                  autoFocus
                  value={activeQuestionModal.userAnswer}
                  onChange={(e) =>
                    setActiveQuestionModal((prev) => (prev ? { ...prev, userAnswer: e.target.value } : null))
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSubmitPopupAnswer();
                  }}
                  placeholder="Nhập câu trả lời của bạn..."
                  className="w-full p-3 rounded-xl border border-indigo-300 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-300 text-xs font-bold bg-slate-50"
                />
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={handleSubmitPopupAnswer}
                disabled={!activeQuestionModal.userAnswer.trim()}
                className="py-2.5 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-black shadow-md transition-all"
              >
                {activeQuestionModal.currentIndex + 1 < activeQuestionModal.questions.length ? 'Nộp & Câu tiếp ➔' : 'Nộp đáp án cuối'}
              </button>

              {activeQuestionModal.isCorrect === true && (
                <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" /> Chính xác! {activeQuestionModal.currentIndex + 1 < activeQuestionModal.questions.length ? 'Chuyển câu tiếp...' : 'Đang ghép mảnh...'}
                </span>
              )}
              {activeQuestionModal.isCorrect === false && (
                <span className="text-xs font-bold text-rose-600 flex items-center gap-1">
                  <XCircle className="w-4 h-4" /> Chưa chính xác! Sẽ bị đảo 1 ô.
                </span>
              )}
            </div>

            {activeQuestionModal.isCorrect === true && activeQuestionModal.questions[activeQuestionModal.currentIndex].explanationVi && (
              <p className="text-xs text-slate-600 bg-indigo-50 p-3 rounded-xl border border-indigo-100">
                💡 <strong>Giải thích:</strong> {activeQuestionModal.questions[activeQuestionModal.currentIndex].explanationVi}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Image Grid Slicer and Download Modal */}
      <ImageCropSlicerModal
        isOpen={isCropModalOpen}
        onClose={() => setIsCropModalOpen(false)}
        defaultImageUrl={selectedImage}
        galleryImages={verticalImages}
      />
    </div>
  );
};
