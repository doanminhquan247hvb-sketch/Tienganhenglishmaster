import React, { useState, useRef } from 'react';
import {
  Camera,
  Upload,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Zap,
  Info,
  ShieldCheck,
  RotateCcw,
  FileText,
  Award,
  Check,
  TrendingUp,
  TrendingDown,
  Eye,
  Lock,
} from 'lucide-react';
import { StudentProfile, UserExamSubmission, EloHistoryEntry, ExamCategoryMode } from '../types';
import {
  saveStudentProfile,
  getStudentProfile,
  recordScannedSubmissionLocally,
  syncRealSubmissionToServer,
} from '../services/storage';
import {
  calculateCefrEloDelta,
  getEloTier,
  getCefrLevelFromElo,
  getTierNameVi,
} from '../utils/elo';
import { saveScannedSubmissionToFirestore, auth } from '../services/firebaseAuthService';
import confetti from 'canvas-confetti';
import { WebcamCaptureModal } from './WebcamCaptureModal';

interface AIScanResultScannerProps {
  profile: StudentProfile;
  onRefreshProfile: () => void;
}

interface ScannedData {
  isLegible: boolean;
  confidence: number;
  examTitle: string;
  score: number;
  maxScore: number;
  questionCount?: number;
  correctCount?: number;
  examCategory: ExamCategoryMode;
  notes: string;
}

export const AIScanResultScanner: React.FC<AIScanResultScannerProps> = ({
  profile,
  onRefreshProfile,
}) => {
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [fileMimeType, setFileMimeType] = useState<string>('image/jpeg');
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [scannedResult, setScannedResult] = useState<ScannedData | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  // Manual editable overrides
  const [editTitle, setEditTitle] = useState<string>('');
  const [editScore, setEditScore] = useState<number>(8.5);
  const [editCategory, setEditCategory] = useState<ExamCategoryMode>('multiple_choice');
  const [isConfirmed, setIsConfirmed] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [uniqueSubmissionId, setUniqueSubmissionId] = useState<string>('');
  const [isWebcamOpen, setIsWebcamOpen] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // Time-window rules state
  // Giữa kì I: 08/11/2026 - 21/11/2026 (Quét 1 lần duy nhất)
  // Cuối kì I: 28/12/2026 - 09/01/2027 12:00 AM (Quét 1 lần duy nhất)
  const [simulatedExamWindow, setSimulatedExamWindow] = useState<'auto' | 'midterm1' | 'final1'>('auto');

  // Determine active period
  const getCurrentDateExamPeriod = (): { period: 'midterm1' | 'final1' | 'outside'; label: string; dateRange: string } => {
    if (simulatedExamWindow === 'midterm1') {
      return { period: 'midterm1', label: 'Giữa Kì I (2026)', dateRange: '08/11/2026 – 21/11/2026' };
    }
    if (simulatedExamWindow === 'final1') {
      return { period: 'final1', label: 'Cuối Kì I (2026 - 2027)', dateRange: '28/12/2026 – 09/01/2027 12:00 AM' };
    }

    const now = Date.now();
    const midtermStart = new Date('2026-11-08T00:00:00').getTime();
    const midtermEnd = new Date('2026-11-21T23:59:59').getTime();

    const finalStart = new Date('2026-12-28T00:00:00').getTime();
    const finalEnd = new Date('2027-01-09T00:00:00').getTime();

    if (now >= midtermStart && now <= midtermEnd) {
      return { period: 'midterm1', label: 'Giữa Kì I (2026)', dateRange: '08/11/2026 – 21/11/2026' };
    }
    if (now >= finalStart && now <= finalEnd) {
      return { period: 'final1', label: 'Cuối Kì I (2026 - 2027)', dateRange: '28/12/2026 – 09/01/2027 12:00 AM' };
    }

    return { period: 'outside', label: 'Ngoài đợt thi chính thức', dateRange: 'Các ngày thông thường' };
  };

  const activePeriodInfo = getCurrentDateExamPeriod();

  // Check if current period has already been scanned by student
  const isPeriodAlreadyScanned = (): boolean => {
    const periods = profile.scannedExamPeriods;
    if (!periods) return false;
    if (activePeriodInfo.period === 'midterm1') return !!periods.midterm1;
    if (activePeriodInfo.period === 'final1') return !!periods.final1;
    return false;
  };

  const hasAlreadyScanned = isPeriodAlreadyScanned();

  // Handle image file selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (hasAlreadyScanned) {
      alert(`Đợt thi ${activePeriodInfo.label} (${activePeriodInfo.dateRange}) bạn đã thực hiện quét 1 lần duy nhất rồi! Không thể quét thêm lần thứ 2 trong cùng đợt thi.`);
      return;
    }

    setFileMimeType(file.type || 'image/jpeg');
    const reader = new FileReader();
    reader.onload = () => {
      const resultStr = reader.result as string;
      setImagePreview(resultStr);
      runAiScan(resultStr, file.type || 'image/jpeg');
    };
    reader.readAsDataURL(file);
  };

  // Run AI multimodal scan via server proxy route /api/scan-exam-result
  const runAiScan = async (base64Data: string, mime: string) => {
    setIsScanning(true);
    setScanError(null);
    setScannedResult(null);
    setIsConfirmed(false);

    try {
      const res = await fetch('/api/scan-exam-result', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64Data,
          mimeType: mime,
        }),
      });

      const resData = await res.json();
      if (!res.ok || !resData.success) {
        throw new Error(resData.error || 'AI không thể nhận diện được hình ảnh bài thi.');
      }

      const data: ScannedData = resData.data;
      setScannedResult(data);
      setEditTitle(data.examTitle || 'Bài kiểm tra Tiếng Anh 11');
      setEditScore(typeof data.score === 'number' ? Math.max(0, Math.min(10, data.score)) : 8.5);
      
      const cat: ExamCategoryMode =
        data.examCategory === 'word_form'
          ? 'word_form'
          : data.examCategory === 'tenses'
          ? 'tenses'
          : 'multiple_choice';
      setEditCategory(cat);

      // Generate unique submission ID for idempotency & double-crediting prevention
      setUniqueSubmissionId(`scan-${Date.now()}-${Math.floor(Math.random() * 10000)}`);
    } catch (err: any) {
      console.error('Scan error:', err);
      setScanError(err.message || 'Không thể kết nối dịch vụ AI quét ảnh.');
      // Default fallback for manual confirmation
      setEditTitle('Bài thi chụp từ học sinh');
      setEditScore(8.5);
      setEditCategory('multiple_choice');
      setUniqueSubmissionId(`scan-${Date.now()}-${Math.floor(Math.random() * 10000)}`);
    } finally {
      setIsScanning(false);
    }
  };

  // ELO calculation details based on current profile and selected score & category
  const currentElo = profile.elo ?? 1300;
  const currentCefrLevel = getCefrLevelFromElo(currentElo);

  const isEloEligible =
    editCategory === 'multiple_choice' || editCategory === 'combined' || (editCategory as string) === 'essay';
  const eloDelta = isEloEligible ? calculateCefrEloDelta(currentCefrLevel, editScore) : 0;
  const updatedElo = Math.max(0, Math.min(2500, currentElo + eloDelta));
  const newTier = getEloTier(updatedElo);

  // Generate AI explanation string
  const getAiEloExplanation = (): string => {
    if (!isEloEligible) {
      return 'Bài kiểm tra này thuộc dạng Wordform / Chia thì thuần. Theo quy định, các dạng bài này chỉ tính điểm học tập và không cộng/trừ ELO.';
    }
    const sign = eloDelta >= 0 ? '+' : '';
    const formatName =
      editCategory === 'combined'
        ? 'Trắc nghiệm & Tự luận Giữa kì/Cuối kì'
        : (editCategory as string) === 'essay'
        ? 'Tự luận / Viết lại câu Giữa kì/Cuối kì'
        : 'Trắc nghiệm ABCD';

    return `Bài thi ${formatName} đạt điểm ${editScore.toFixed(1)}/10 (Trình độ ${currentCefrLevel}). Theo bảng quy đổi ELO CEFR, điểm số này được cộng/trừ ${sign}${eloDelta} ELO vào điểm số xếp hạng.`;
  };

  // Confirm and Save Result (with Idempotency Check)
  const handleConfirmAndSave = async () => {
    if (isSaving || isConfirmed) return;

    if (hasAlreadyScanned) {
      alert(`Đợt thi ${activePeriodInfo.label} bạn đã quét 1 lần rồi! Mỗi đợt thi chỉ được quét 1 lần duy nhất.`);
      return;
    }

    // Check if submission with this ID already processed
    const existingHist = profile.eloHistory || [];
    const alreadyProcessed = existingHist.some(
      (h) => h.examTitle.includes(uniqueSubmissionId)
    );
    if (alreadyProcessed) {
      alert('Kết quả bài thi này đã được lưu trước đó! Hệ thống không cộng/trừ ELO hai lần cho cùng một kết quả.');
      return;
    }

    setIsSaving(true);

    try {
      const now = Date.now();

      // 1. Prepare ELO history entry if ELO eligible and delta != 0
      const eloHistoryEntry: EloHistoryEntry | undefined = isEloEligible
        ? {
            timestamp: now,
            oldElo: currentElo,
            newElo: updatedElo,
            delta: eloDelta,
            score: editScore,
            examTitle: `[AI Quét Ảnh] ${editTitle} (${uniqueSubmissionId})`,
            tier: newTier,
          }
        : undefined;

      // 2. Prepare user submission record
      const currentUser = auth?.currentUser;
      const verifiedEmail =
        currentUser && currentUser.emailVerified !== false ? currentUser.email || undefined : undefined;
      const newSubmission: UserExamSubmission = {
        id: uniqueSubmissionId,
        examId: `scanned-${now}`,
        examTitle: editTitle,
        mode: editCategory,
        timestamp: now,
        durationSecondsSpent: 900,
        totalQuestions: scannedResult?.questionCount || 10,
        correctCount: scannedResult?.correctCount || Math.round((editScore / 10) * 10),
        scoreOutOf10: editScore,
        answers: {},
        questions: [],
        categoryBreakdown: {
          grammar: { correct: editScore >= 5 ? 1 : 0, total: 1 },
        },
        unitBreakdown: {},
        studentEmail: (verifiedEmail || profile.email || '').trim().toLowerCase() || undefined,
        source: 'ai_scan',
        eloChange: eloHistoryEntry
          ? {
              oldElo: currentElo,
              newElo: updatedElo,
              delta: eloDelta,
              oldTier: getEloTier(currentElo),
              newTier: newTier,
              tierNameVi: getTierNameVi(newTier),
              score: editScore,
            }
          : undefined,
      };

      // Update period scan tracking
      const updatedPeriods = { ...(profile.scannedExamPeriods || {}) };
      if (activePeriodInfo.period === 'midterm1') updatedPeriods.midterm1 = true;
      if (activePeriodInfo.period === 'final1') updatedPeriods.final1 = true;

      // 3. Update profile locally
      const updatedProfile: StudentProfile = {
        ...profile,
        elo: updatedElo,
        completedTestsCount: (profile.completedTestsCount || 0) + 1,
        scannedExamPeriods: updatedPeriods,
        eloHistory: eloHistoryEntry
          ? [eloHistoryEntry, ...(profile.eloHistory || [])]
          : profile.eloHistory || [],
      };

      saveStudentProfile(updatedProfile);
      recordScannedSubmissionLocally(newSubmission);

      // 4. Sync with Firebase Firestore & Server English Score History if authenticated with Google
      if (currentUser) {
        await saveScannedSubmissionToFirestore(currentUser.uid, newSubmission, eloHistoryEntry);
        if (currentUser.emailVerified !== false && currentUser.email) {
          const token = await currentUser.getIdToken();
          await syncRealSubmissionToServer(newSubmission, token, currentUser.email);
        }
      }

      setIsConfirmed(true);
      onRefreshProfile();

      if (eloDelta > 0) {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
        });
      }
    } catch (err) {
      console.error('Error saving scanned result:', err);
      alert('Có lỗi khi lưu kết quả bài thi. Vui lòng thử lại!');
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetScan = () => {
    setImagePreview(null);
    setScannedResult(null);
    setScanError(null);
    setIsConfirmed(false);
  };

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 sm:px-6 space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-indigo-900 via-purple-900 to-indigo-950 rounded-3xl p-6 sm:p-8 text-white shadow-xl flex flex-col md:flex-row items-center justify-between gap-6 relative overflow-hidden">
        <div className="space-y-2 max-w-xl">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-amber-300 text-xs font-bold border border-white/20">
            <Sparkles className="w-4 h-4 animate-pulse" />
            <span>AI Multimodal Vision OCR • Quét Ảnh Kết Quả Thi</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight">
            Quét Ảnh Bằng AI & Tự Động Tính Điểm ELO
          </h1>
          <p className="text-xs sm:text-sm text-indigo-200 leading-relaxed">
            Chụp hoặc tải ảnh phiếu điểm, bài thi Tiếng Anh 11. AI tự động đọc điểm số, phân loại đề ABCD và cộng/trừ ELO minh bạch theo chuẩn CEFR.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-white/10 backdrop-blur-md p-3 rounded-2xl border border-white/20">
          <ShieldCheck className="w-8 h-8 text-amber-400" />
          <div>
            <div className="text-[10px] text-indigo-200 font-bold uppercase">Bảo Mật ELO</div>
            <div className="text-xs font-black text-amber-300">Không Cộng Hai Lần</div>
          </div>
        </div>
      </div>

      {/* Exam Period Scan Rules Notice Banner (Requirement 10) */}
      <div className="bg-white rounded-3xl p-5 border border-indigo-200 shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-indigo-100 text-indigo-700">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900">
                Quy Định Quét Ảnh Điểm Thi Theo Đợt (Tối đa 1 lần / đợt)
              </h3>
              <p className="text-xs text-slate-500">
                Hệ thống giới hạn 1 lần quét duy nhất cho mỗi đợt thi chính thức.
              </p>
            </div>
          </div>

          {/* Test / Simulation mode selector */}
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[11px] font-bold text-slate-500">Giả lập đợt thi:</span>
            <select
              value={simulatedExamWindow}
              onChange={(e) => setSimulatedExamWindow(e.target.value as any)}
              className="px-3 py-1.5 rounded-xl border border-indigo-200 bg-indigo-50/50 font-bold text-xs text-indigo-900 focus:ring-2 focus:ring-indigo-300"
            >
              <option value="auto">Tự động theo thời gian thực</option>
              <option value="midterm1">Giữa kì I (08/11/2026 - 21/11/2026)</option>
              <option value="final1">Cuối kì I (28/12/2026 - 09/01/2027 12:00AM)</option>
            </select>
          </div>
        </div>

        {/* Date cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {/* Card Giữa kì I */}
          <div
            className={`p-3.5 rounded-2xl border transition-all ${
              activePeriodInfo.period === 'midterm1'
                ? 'bg-indigo-50 border-indigo-300 ring-2 ring-indigo-400'
                : 'bg-slate-50 border-slate-200 opacity-90'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="font-black text-indigo-950 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-indigo-600" />
                Giữa Kì I (08/11/2026 - 21/11/2026)
              </span>
              <span
                className={`px-2 py-0.5 rounded-full font-black text-[10px] ${
                  profile.scannedExamPeriods?.midterm1
                    ? 'bg-rose-100 text-rose-800'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {profile.scannedExamPeriods?.midterm1 ? 'ĐÃ QUÉT (1/1 Lần)' : 'CHƯA QUÉT (0/1 Lần)'}
              </span>
            </div>
            <p className="text-[11px] text-slate-600">
              Quét tối đa 1 lần trong khoảng thời gian từ ngày 08/11/2026 đến 21/11/2026.
            </p>
          </div>

          {/* Card Cuối kì I */}
          <div
            className={`p-3.5 rounded-2xl border transition-all ${
              activePeriodInfo.period === 'final1'
                ? 'bg-indigo-50 border-indigo-300 ring-2 ring-indigo-400'
                : 'bg-slate-50 border-slate-200 opacity-90'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="font-black text-indigo-950 flex items-center gap-1.5">
                <Award className="w-4 h-4 text-purple-600" />
                Cuối Kì I (28/12/2026 - 09/01/2027 12:00AM)
              </span>
              <span
                className={`px-2 py-0.5 rounded-full font-black text-[10px] ${
                  profile.scannedExamPeriods?.final1
                    ? 'bg-rose-100 text-rose-800'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {profile.scannedExamPeriods?.final1 ? 'ĐÃ QUÉT (1/1 Lần)' : 'CHƯA QUÉT (0/1 Lần)'}
              </span>
            </div>
            <p className="text-[11px] text-slate-600">
              Quét tối đa 1 lần từ ngày 28/12/2026 đến 12:00AM ngày 09/01/2027.
            </p>
          </div>
        </div>

        {hasAlreadyScanned && (
          <div className="p-3 bg-amber-50 border border-amber-300 rounded-2xl text-amber-950 font-bold text-xs flex items-center gap-2">
            <Lock className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              Bạn đã hoàn thành 1 lượt quét cho đợt thi {activePeriodInfo.label}. Nút quét đã được khóa an toàn để bảo vệ tính công bằng ELO.
            </span>
          </div>
        )}
      </div>

      {/* Step 1: Upload / Capture Photo Section */}
      {!imagePreview ? (
        <div className="bg-white p-6 sm:p-10 rounded-3xl border-2 border-dashed border-indigo-200 hover:border-indigo-400 transition-all text-center space-y-6 shadow-xs">
          <div className="w-20 h-20 rounded-3xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto shadow-md shadow-indigo-100">
            <Camera className="w-10 h-10" />
          </div>

          <div className="space-y-2 max-w-md mx-auto">
            <h3 className="text-lg font-black text-slate-900">
              Tải Ảnh / Chụp Ảnh Kết Quả Bài Thi
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Hỗ trợ định dạng JPG, PNG, WEBP, PDF. Bạn có thể dùng camera điện thoại/máy tính hoặc tải file trực tiếp.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full sm:w-auto px-6 py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs shadow-lg transition-all flex items-center justify-center gap-2"
            >
              <Upload className="w-4 h-4" />
              <span>Tải Ảnh Từ Máy Tinh/Điện Thoại</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (hasAlreadyScanned) {
                  alert(`Đợt thi ${activePeriodInfo.label} bạn đã quét 1 lần duy nhất rồi!`);
                  return;
                }
                setIsWebcamOpen(true);
              }}
              className="w-full sm:w-auto px-6 py-3.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs transition-all flex items-center justify-center gap-2 border border-slate-300"
            >
              <Camera className="w-4 h-4 text-purple-600" />
              <span>Chụp Ảnh Bằng Camera Máy Tính</span>
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,application/pdf"
            onChange={handleFileChange}
            className="hidden"
          />

          <WebcamCaptureModal
            isOpen={isWebcamOpen}
            onClose={() => setIsWebcamOpen(false)}
            onCapture={(base64Data) => {
              setImagePreview(base64Data);
              runAiScan(base64Data, 'image/jpeg');
            }}
          />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Scanning Status Animation */}
          {isScanning && (
            <div className="bg-indigo-900 text-white p-6 rounded-3xl shadow-xl space-y-4 text-center animate-fade-in">
              <div className="w-12 h-12 border-4 border-amber-400 border-t-transparent rounded-full animate-spin mx-auto" />
              <div className="space-y-1">
                <h4 className="text-base font-black">
                  AI Đang Phân Tích & Quét Dữ Liệu Bài Thi...
                </h4>
                <p className="text-xs text-indigo-200">
                  Nhận diện điểm số, loại câu hỏi trắc nghiệm ABCD/Wordform/Chia thì và kiểm tra độ sắc nét.
                </p>
              </div>
            </div>
          )}

          {/* AI Scan Error Warning */}
          {scanError && (
            <div className="bg-rose-50 border border-rose-300 p-4 rounded-2xl text-rose-900 text-xs font-bold flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <div>Lỗi nhận diện AI: {scanError}</div>
                <div className="font-normal text-rose-700 mt-1">
                  Bạn vẫn có thể tự xác nhận và điều chỉnh điểm số bên dưới trước khi lưu!
                </div>
              </div>
            </div>
          )}

          {/* Low Legibility / Blur Warning (Requirement 1) */}
          {scannedResult && !scannedResult.isLegible && (
            <div className="bg-amber-50 border-2 border-amber-400 p-5 rounded-3xl text-amber-950 space-y-2 shadow-md">
              <div className="flex items-center gap-2 font-black text-sm text-amber-900">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
                <span>CẢNH BÁO: Ảnh Mờ Hoặc Không Đọc Được Rõ Điểm Số!</span>
              </div>
              <p className="text-xs leading-relaxed text-amber-900">
                AI phát hiện ảnh của bạn bị mờ, mờ nhòe hoặc không đọc rõ điểm số. Hệ thống{' '}
                <strong>không tự động cập nhật ELO</strong> khi chưa được bạn xác nhận thủ công.
                Vui lòng chụp lại ảnh nét hơn hoặc kiểm tra kỹ số điểm bên dưới!
              </p>
              <button
                type="button"
                onClick={handleResetScan}
                className="mt-2 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs transition-all flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Chụp Lại Ảnh Khác Nét Hơn
              </button>
            </div>
          )}

          {/* Main Verification Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left Column: Image Preview with AI scanner box */}
            <div className="bg-white p-4 rounded-3xl border border-slate-200 shadow-xs space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                <span className="flex items-center gap-1.5">
                  <Eye className="w-4 h-4 text-indigo-600" />
                  <span>Ảnh bài thi đã tải lên</span>
                </span>
                <button
                  type="button"
                  onClick={handleResetScan}
                  className="text-xs text-indigo-600 hover:underline font-bold"
                >
                  Đổi ảnh khác
                </button>
              </div>

              <div className="relative rounded-2xl overflow-hidden border border-slate-200 max-h-[400px] bg-slate-900 flex items-center justify-center">
                <img
                  src={imagePreview}
                  alt="Scanned exam result"
                  className="w-full h-full object-contain"
                />
              </div>
            </div>

            {/* Right Column: AI Extraction & Verification Panel */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-xs font-black uppercase text-slate-800 tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-purple-600" />
                  <span>Xác Nhận Kết Quả Từ AI Scan</span>
                </h3>
                {scannedResult && (
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                    Độ tin cậy: {scannedResult.confidence}%
                  </span>
                )}
              </div>

              {/* Editable Fields */}
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Tên bài thi / chuyên đề:
                  </label>
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full p-3 rounded-xl border border-slate-300 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-300 text-xs font-bold bg-slate-50"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Điểm bài thi nhận diện (thang 10):
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="10"
                      step="0.1"
                      value={editScore}
                      onChange={(e) => setEditScore(parseFloat(e.target.value) || 0)}
                      className="w-full p-3 rounded-xl border border-indigo-300 font-mono font-black text-sm text-indigo-900 bg-indigo-50/50"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Phân loại dạng bài thi:
                    </label>
                    <select
                      value={editCategory}
                      onChange={(e) => setEditCategory(e.target.value as ExamCategoryMode)}
                      className="w-full p-3 rounded-xl border border-slate-300 text-xs font-bold bg-slate-50 focus:border-indigo-600"
                    >
                      <option value="combined">Giữa kì / Cuối kì: Trắc nghiệm + Tự luận (Có ELO)</option>
                      <option value="multiple_choice">Bài thi Trắc nghiệm ABCD (Có ELO)</option>
                      <option value="essay">Bài thi Tự luận / Viết lại câu (Có ELO)</option>
                      <option value="word_form">Wordform bài tập từ loại (Không tính ELO)</option>
                      <option value="tenses">Chia thì bài tập ngữ pháp (Không tính ELO)</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* ELO Result Table (Requirement 1 & Requirement 4) */}
              <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
                <div className="bg-slate-900 text-white p-3 text-xs font-black uppercase flex items-center justify-between">
                  <span>Kết Quả AI Đánh Giá ELO</span>
                  <span className="text-[10px] text-amber-300 font-mono">
                    {isEloEligible ? 'Áp dụng ELO' : 'Bài tập không ELO'}
                  </span>
                </div>

                <table className="w-full text-left border-collapse text-xs">
                  <tbody className="divide-y divide-slate-100">
                    <tr className="bg-slate-50/50">
                      <td className="p-3 font-bold text-slate-600">Điểm bài thi</td>
                      <td className="p-3 font-mono font-black text-slate-900 text-right">
                        {editScore.toFixed(1)} / 10
                      </td>
                    </tr>
                    <tr>
                      <td className="p-3 font-bold text-slate-600">ELO hiện tại</td>
                      <td className="p-3 font-mono text-slate-700 text-right">
                        {currentElo.toLocaleString()}
                      </td>
                    </tr>
                    <tr className={isEloEligible ? (eloDelta >= 0 ? 'bg-emerald-50' : 'bg-rose-50') : 'bg-amber-50'}>
                      <td className="p-3 font-bold text-slate-800">ELO thay đổi</td>
                      <td
                        className={`p-3 font-mono font-black text-right ${
                          isEloEligible
                            ? eloDelta >= 0
                              ? 'text-emerald-700'
                              : 'text-rose-700'
                            : 'text-amber-800'
                        }`}
                      >
                        {isEloEligible
                          ? eloDelta > 0
                            ? `+${eloDelta}`
                            : eloDelta
                          : '0 (Không cộng/trừ)'}
                      </td>
                    </tr>
                    <tr>
                      <td className="p-3 font-bold text-slate-600">ELO sau cập nhật</td>
                      <td className="p-3 font-mono font-black text-indigo-900 text-right">
                        {updatedElo.toLocaleString()}
                      </td>
                    </tr>
                    <tr className="bg-slate-50/50">
                      <td className="p-3 font-bold text-slate-600">Xếp loại ELO CEFR</td>
                      <td className="p-3 text-right">
                        <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 font-black text-[11px]">
                          {currentCefrLevel} ({newTier})
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Requirement 2 Notice for Wordform / Chia thì */}
              {!isEloEligible ? (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 space-y-1">
                  <div className="font-black text-xs flex items-center gap-1.5 text-amber-900">
                    <Info className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Bài kiểm tra này không áp dụng hệ thống cộng/trừ ELO.</span>
                  </div>
                  <p className="text-[11px] text-amber-800 leading-relaxed">
                    Theo quy định, bài tập Wordform và Chia thì chỉ dùng để ghi nhận tiến độ học tập và tích lũy điểm trung bình, không làm thay đổi chỉ số ELO xếp hạng.
                  </p>
                </div>
              ) : (
                <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-100 text-xs text-indigo-950 space-y-1">
                  <div className="font-bold flex items-center gap-1 text-indigo-900">
                    <Sparkles className="w-4 h-4 text-indigo-600" />
                    <span>Giải thích từ AI:</span>
                  </div>
                  <p className="leading-relaxed text-[11px] text-indigo-900">
                    {getAiEloExplanation()}
                  </p>
                </div>
              )}

              {/* Action Confirm Button */}
              {!isConfirmed ? (
                <button
                  type="button"
                  onClick={handleConfirmAndSave}
                  disabled={isSaving}
                  className="w-full py-4 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-black text-xs shadow-xl transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  <span>Xác Nhận & Lưu Kết Quả Bài Thi</span>
                </button>
              ) : (
                <div className="p-4 rounded-2xl bg-emerald-100 border border-emerald-300 text-emerald-950 text-center space-y-2 animate-fade-in">
                  <div className="flex items-center justify-center gap-1.5 font-black text-sm text-emerald-900">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <span>ĐÃ XÁC NHẬN VÀ LƯU THÀNH CÔNG!</span>
                  </div>
                  <p className="text-xs text-emerald-800">
                    Dữ liệu bài thi đã được lưu vào lịch sử học sinh và đồng bộ an toàn.
                  </p>
                  <button
                    type="button"
                    onClick={handleResetScan}
                    className="mt-2 px-4 py-2 rounded-xl bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 font-bold text-xs"
                  >
                    Quét Ảnh Bài Thi Khác
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
