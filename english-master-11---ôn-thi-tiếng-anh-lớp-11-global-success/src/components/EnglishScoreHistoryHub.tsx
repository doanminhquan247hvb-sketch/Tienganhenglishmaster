import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  Clock,
  Eye,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Trash2,
  UserCheck,
  Users,
  AlertTriangle,
  CheckCircle2,
  UploadCloud,
} from 'lucide-react';
import { UserExamSubmission } from '../types';
import {
  getRealExamSubmissions,
  isSyntheticDemoSubmission,
  syncRealSubmissionToServer,
} from '../services/storage';
import {
  auth,
  fetchSubmissionsFromFirestore,
} from '../services/firebaseAuthService';
import { NUMBER_CHALLENGE_ADMIN_EMAIL } from '../data/numberChallengeSeason3';
import { LATEST_SITE_CODE, OFFICIAL_STATUS_NOTICE } from '../data/updateReleases';

const DEFAULT_TARGET_LEARNER_EMAIL = 'doanminhquan247hvb@gmail.com';

interface AuthorizedTeacherEntry {
  email: string;
  name: string;
  subject: string;
  grantedBy?: string;
  grantedAt?: string;
}

interface ServerEnglishScoreRecord {
  id: string;
  studentEmail: string;
  subject: 'Tiếng Anh';
  examId: string;
  examCode?: string;
  examTitle: string;
  grade?: number;
  mode?: string;
  timestamp: number;
  durationSecondsSpent: number;
  totalQuestions: number;
  correctCount: number;
  scoreOutOf10: number;
  eloOld?: number;
  eloNew?: number;
  eloDelta?: number;
  source: 'exam_runner' | 'ai_scan' | 'firestore_sync' | 'local_sync';
  recordedAt?: string;
}

interface UnifiedScoreItem {
  id: string;
  examTitle: string;
  examCode?: string;
  timestamp: number;
  scoreOutOf10: number;
  correctCount: number;
  totalQuestions: number;
  durationSecondsSpent: number;
  eloDelta?: number;
  eloNew?: number;
  source: string;
  fullSubmission?: UserExamSubmission;
}

interface EnglishScoreHistoryHubProps {
  verifiedGoogleEmail: string | null;
  getFirebaseIdToken: () => Promise<string | null>;
  onViewSubmission?: (sub: UserExamSubmission) => void;
  onNavigateExamGenerator?: () => void;
}

function formatDateTimeVi(ts: number): string {
  try {
    const d = new Date(ts);
    const datePart = d.toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
    const timePart = d.toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    return `${datePart} · ${timePart}`;
  } catch {
    return '—';
  }
}

export const EnglishScoreHistoryHub: React.FC<EnglishScoreHistoryHubProps> = ({
  verifiedGoogleEmail,
  getFirebaseIdToken,
  onViewSubmission,
  onNavigateExamGenerator,
}) => {
  const cleanCallerEmail = (verifiedGoogleEmail || '').trim().toLowerCase();
  const [targetEmail, setTargetEmail] = useState<string>(DEFAULT_TARGET_LEARNER_EMAIL);
  const [callerRole, setCallerRole] = useState<'admin' | 'teacher' | 'learner' | 'unauthorized' | 'unauthenticated'>('unauthenticated');
  const [serverRecords, setServerRecords] = useState<ServerEnglishScoreRecord[]>([]);
  const [firestoreRecords, setFirestoreRecords] = useState<UserExamSubmission[]>([]);
  const [authorizedTeachers, setAuthorizedTeachers] = useState<AuthorizedTeacherEntry[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [selectedPointId, setSelectedPointId] = useState<string | null>(null);

  // Admin RBAC management form
  const [teacherEmailInput, setTeacherEmailInput] = useState<string>('');
  const [teacherNameInput, setTeacherNameInput] = useState<string>('');
  const [isUpdatingTeacher, setIsUpdatingTeacher] = useState<boolean>(false);
  const [rbacFeedback, setRbacFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [isSyncingLocal, setIsSyncingLocal] = useState<boolean>(false);

  const isAdminCaller = cleanCallerEmail === NUMBER_CHALLENGE_ADMIN_EMAIL.toLowerCase();

  // Check if there are real local non-demo submissions matching target email or untagged on owner browser
  const localRealForTarget = useMemo(
    () => getRealExamSubmissions(targetEmail),
    [targetEmail]
  );

  const untaggedLocalReal = useMemo(() => {
    if (!cleanCallerEmail || cleanCallerEmail !== targetEmail) return [];
    return getRealExamSubmissions().filter((s) => !s.studentEmail && !isSyntheticDemoSubmission(s));
  }, [cleanCallerEmail, targetEmail]);

  const loadScoreHistory = useCallback(async () => {
    setAccessError(null);
    if (!cleanCallerEmail) {
      setCallerRole('unauthenticated');
      setServerRecords([]);
      setFirestoreRecords([]);
      return;
    }

    setIsLoading(true);
    try {
      const idToken = await getFirebaseIdToken();
      if (!idToken) {
        setCallerRole('unauthenticated');
        setServerRecords([]);
        return;
      }

      const resp = await fetch(
        `/api/english-scores?studentEmail=${encodeURIComponent(targetEmail)}`,
        {
          headers: { Authorization: `Bearer ${idToken}` },
        }
      );
      const data = await resp.json();

      if (!resp.ok) {
        setCallerRole(resp.status === 403 ? 'unauthorized' : 'unauthenticated');
        setAccessError(data?.error || 'Bạn không có quyền truy cập lịch sử điểm của tài khoản này.');
        setServerRecords([]);
        setAuthorizedTeachers([]);
        return;
      }

      setCallerRole(data.callerRole || 'learner');
      setServerRecords(Array.isArray(data.records) ? data.records : []);
      setAuthorizedTeachers(Array.isArray(data.authorizedTeachers) ? data.authorizedTeachers : []);

      // If caller is viewing their own account, also read real Firestore submissions
      if (auth?.currentUser && cleanCallerEmail === targetEmail) {
        const fsSubs = await fetchSubmissionsFromFirestore(auth.currentUser.uid);
        setFirestoreRecords(fsSubs);
      } else {
        setFirestoreRecords([]);
      }
    } catch (err: any) {
      setAccessError(err?.message || 'Không thể tải lịch sử điểm từ máy chủ.');
    } finally {
      setIsLoading(false);
    }
  }, [cleanCallerEmail, targetEmail, getFirebaseIdToken]);

  useEffect(() => {
    loadScoreHistory();
  }, [loadScoreHistory]);

  // Merge strictly REAL saved submissions (server + firestore + local real matching target email)
  // NEVER merges demo rows or another user's rows
  const mergedScores = useMemo<UnifiedScoreItem[]>(() => {
    if (callerRole !== 'admin' && callerRole !== 'teacher' && callerRole !== 'learner') {
      return [];
    }

    const byId = new Map<string, UnifiedScoreItem>();

    // 1. Local real submissions owned by targetEmail (only include on same device if learner/admin)
    if (cleanCallerEmail === targetEmail) {
      for (const sub of localRealForTarget) {
        if (isSyntheticDemoSubmission(sub)) continue;
        byId.set(sub.id, {
          id: sub.id,
          examTitle: sub.examTitle,
          examCode: sub.examCode,
          timestamp: sub.timestamp,
          scoreOutOf10: Number(sub.scoreOutOf10),
          correctCount: sub.correctCount,
          totalQuestions: sub.totalQuestions,
          durationSecondsSpent: sub.durationSecondsSpent,
          eloDelta: sub.eloChange?.delta,
          eloNew: sub.eloChange?.newElo,
          source: sub.source === 'ai_scan' ? 'AI Quét Ảnh (Thực tế)' : 'Làm bài trực tiếp (Thực tế)',
          fullSubmission: sub,
        });
      }

      for (const fsSub of firestoreRecords) {
        if (isSyntheticDemoSubmission(fsSub)) continue;
        const existing = byId.get(fsSub.id);
        byId.set(fsSub.id, {
          id: fsSub.id,
          examTitle: fsSub.examTitle,
          examCode: fsSub.examCode,
          timestamp: fsSub.timestamp,
          scoreOutOf10: Number(fsSub.scoreOutOf10),
          correctCount: fsSub.correctCount,
          totalQuestions: fsSub.totalQuestions,
          durationSecondsSpent: fsSub.durationSecondsSpent || existing?.durationSecondsSpent || 0,
          eloDelta: fsSub.eloChange?.delta ?? existing?.eloDelta,
          eloNew: fsSub.eloChange?.newElo ?? existing?.eloNew,
          source: existing?.source || 'Firestore (Thực tế)',
          fullSubmission:
            fsSub.questions && fsSub.questions.length > 0 ? fsSub : existing?.fullSubmission,
        });
      }
    }

    // 2. Server-verified persistent records
    for (const srv of serverRecords) {
      if (isSyntheticDemoSubmission({ id: srv.id })) continue;
      const existing = byId.get(srv.id);
      byId.set(srv.id, {
        id: srv.id,
        examTitle: srv.examTitle,
        examCode: srv.examCode,
        timestamp: srv.timestamp,
        scoreOutOf10: Number(srv.scoreOutOf10),
        correctCount: srv.correctCount,
        totalQuestions: srv.totalQuestions,
        durationSecondsSpent: srv.durationSecondsSpent,
        eloDelta: srv.eloDelta ?? existing?.eloDelta,
        eloNew: srv.eloNew ?? existing?.eloNew,
        source:
          srv.source === 'ai_scan'
            ? 'AI Quét Ảnh (Máy chủ)'
            : srv.source === 'firestore_sync'
            ? 'Đồng bộ Firestore'
            : 'Hệ thống kiểm tra (Máy chủ)',
        fullSubmission: existing?.fullSubmission,
      });
    }

    return Array.from(byId.values()).sort((a, b) => b.timestamp - a.timestamp);
  }, [callerRole, cleanCallerEmail, targetEmail, localRealForTarget, firestoreRecords, serverRecords]);

  // Automatic real average calculation
  const stats = useMemo(() => {
    const count = mergedScores.length;
    if (count === 0) {
      return {
        count: 0,
        average: null as number | null,
        latest: null as UnifiedScoreItem | null,
        highest: null as number | null,
        trendDelta: null as number | null,
      };
    }
    const sum = mergedScores.reduce((acc, s) => acc + Number(s.scoreOutOf10 || 0), 0);
    const average = Number((sum / count).toFixed(2));
    const latest = mergedScores[0];
    const highest = Math.max(...mergedScores.map((s) => Number(s.scoreOutOf10 || 0)));
    const chronological = [...mergedScores].sort((a, b) => a.timestamp - b.timestamp);
    const trendDelta =
      chronological.length >= 2
        ? Number(
            (
              chronological[chronological.length - 1].scoreOutOf10 -
              chronological[0].scoreOutOf10
            ).toFixed(2)
          )
        : null;
    return { count, average, latest, highest, trendDelta };
  }, [mergedScores]);

  const chronologicalScores = useMemo(
    () => [...mergedScores].sort((a, b) => a.timestamp - b.timestamp),
    [mergedScores]
  );

  const selectedPoint = useMemo(() => {
    if (!chronologicalScores.length) return null;
    return (
      chronologicalScores.find((s) => s.id === selectedPointId) ||
      chronologicalScores[chronologicalScores.length - 1]
    );
  }, [chronologicalScores, selectedPointId]);

  const handleSyncRealDeviceScoresToServer = async (includeUntagged: boolean) => {
    setIsSyncingLocal(true);
    setRbacFeedback(null);
    try {
      const idToken = await getFirebaseIdToken();
      if (!idToken) return;
      const toSync = includeUntagged
        ? [...localRealForTarget, ...untaggedLocalReal]
        : [...localRealForTarget, ...firestoreRecords];

      const uniqueMap = new Map<string, UserExamSubmission>();
      for (const item of toSync) {
        if (!isSyntheticDemoSubmission(item)) {
          uniqueMap.set(item.id, item);
        }
      }
      let syncedCount = 0;
      for (const item of uniqueMap.values()) {
        const ok = await syncRealSubmissionToServer(item, idToken, targetEmail);
        if (ok) syncedCount++;
      }
      await loadScoreHistory();
      setRbacFeedback({
        type: 'ok',
        text: `Đã đồng bộ ${syncedCount} bài kiểm tra thực tế lên máy chủ cho tài khoản ${targetEmail}.`,
      });
    } catch (err: any) {
      setRbacFeedback({
        type: 'err',
        text: err?.message || 'Lỗi đồng bộ dữ liệu thực tế.',
      });
    } finally {
      setIsSyncingLocal(false);
    }
  };

  const handleGrantTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = teacherEmailInput.trim().toLowerCase();
    if (!email) return;
    setIsUpdatingTeacher(true);
    setRbacFeedback(null);
    try {
      const idToken = await getFirebaseIdToken();
      const resp = await fetch('/api/english-scores/teachers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          action: 'add',
          teacherEmail: email,
          teacherName: teacherNameInput.trim() || email.split('@')[0],
          subject: 'Tiếng Anh',
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data?.error || 'Không thể phân quyền giáo viên.');
      setAuthorizedTeachers(data.authorizedTeachers || []);
      setTeacherEmailInput('');
      setTeacherNameInput('');
      setRbacFeedback({
        type: 'ok',
        text: `Đã cấp quyền Giáo viên xem lịch sử điểm tiếng Anh cho ${email}.`,
      });
    } catch (err: any) {
      setRbacFeedback({
        type: 'err',
        text: err?.message || 'Lỗi phân quyền giáo viên.',
      });
    } finally {
      setIsUpdatingTeacher(false);
    }
  };

  const handleRevokeTeacher = async (teacherEmail: string) => {
    setIsUpdatingTeacher(true);
    setRbacFeedback(null);
    try {
      const idToken = await getFirebaseIdToken();
      const resp = await fetch('/api/english-scores/teachers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          action: 'remove',
          teacherEmail,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data?.error || 'Không thể thu hồi quyền.');
      setAuthorizedTeachers(data.authorizedTeachers || []);
      setRbacFeedback({
        type: 'ok',
        text: `Đã thu hồi quyền xem của giáo viên ${teacherEmail}.`,
      });
    } catch (err: any) {
      setRbacFeedback({
        type: 'err',
        text: err?.message || 'Lỗi cập nhật phân quyền.',
      });
    } finally {
      setIsUpdatingTeacher(false);
    }
  };

  // Chart geometry constants (600x220 viewBox)
  const chartW = 640;
  const chartH = 220;
  const padL = 42;
  const padR = 24;
  const padT = 20;
  const padB = 34;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;

  const chartPoints = useMemo(() => {
    if (chronologicalScores.length === 0) return [];
    const maxIdx = Math.max(1, chronologicalScores.length - 1);
    return chronologicalScores.map((item, idx) => {
      const x =
        chronologicalScores.length === 1
          ? padL + innerW / 2
          : padL + (idx / maxIdx) * innerW;
      const clampedScore = Math.max(0, Math.min(10, Number(item.scoreOutOf10 || 0)));
      const y = padT + (1 - clampedScore / 10) * innerH;
      return { item, x, y, idx };
    });
  }, [chronologicalScores, innerW, innerH]);

  const linePath = useMemo(() => {
    if (chartPoints.length < 2) return '';
    return chartPoints.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' ');
  }, [chartPoints]);

  const areaPath = useMemo(() => {
    if (chartPoints.length < 2) return '';
    const first = chartPoints[0];
    const last = chartPoints[chartPoints.length - 1];
    const baselineY = padT + innerH;
    return `${linePath} L ${last.x.toFixed(1)} ${baselineY} L ${first.x.toFixed(1)} ${baselineY} Z`;
  }, [chartPoints, linePath, innerH]);

  return (
    <div className="max-w-6xl mx-auto py-8 px-4 sm:px-6 lg:px-8 space-y-6">
      {/* Header */}
      <div className="rounded-3xl bg-white border border-slate-200 p-6 sm:p-7 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-2 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 font-semibold">
            <span className="font-bold text-slate-900">Hồ sơ học tập thực tế</span>
            <span aria-hidden="true">/</span>
            <span>Môn Tiếng Anh</span>
            <span aria-hidden="true">·</span>
            <span>{LATEST_SITE_CODE}</span>
            <span aria-hidden="true">·</span>
            <span>{OFFICIAL_STATUS_NOTICE}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Lịch Sử Điểm Tiếng Anh Của Người Học
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Chỉ thống kê các bài kiểm tra tiếng Anh thực tế đã được làm và lưu trong hệ thống.
            Tuyệt đối không tạo điểm mẫu hay lịch sử giả. Người học xem điểm của chính mình; giáo viên xem theo phân quyền.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={loadScoreHistory}
            disabled={isLoading}
            className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Tải lại dữ liệu thật</span>
          </button>

          {cleanCallerEmail && cleanCallerEmail !== DEFAULT_TARGET_LEARNER_EMAIL && targetEmail === DEFAULT_TARGET_LEARNER_EMAIL && (
            <button
              type="button"
              onClick={() => setTargetEmail(cleanCallerEmail)}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs cursor-pointer"
            >
              Xem điểm của tôi ({cleanCallerEmail})
            </button>
          )}
          {cleanCallerEmail && targetEmail !== DEFAULT_TARGET_LEARNER_EMAIL && (
            <button
              type="button"
              onClick={() => setTargetEmail(DEFAULT_TARGET_LEARNER_EMAIL)}
              className="px-4 py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-bold text-xs cursor-pointer"
            >
              Xem hồ sơ {DEFAULT_TARGET_LEARNER_EMAIL}
            </button>
          )}
        </div>
      </div>

      {/* Required Structured Account & Overview Table */}
      <div className="rounded-3xl bg-white border border-slate-200 overflow-hidden shadow-2xs">
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-black text-slate-900 uppercase tracking-wider">
            Thông Tin Hồ Sơ &amp; Phân Quyền Truy Cập
          </span>
          <span className="text-xs font-semibold text-slate-600">
            {callerRole === 'admin'
              ? 'Vai trò: Chính chủ & Quản trị viên'
              : callerRole === 'teacher'
              ? 'Vai trò: Giáo viên được phân quyền (Chỉ xem)'
              : callerRole === 'learner'
              ? 'Vai trò: Người học chính chủ'
              : callerRole === 'unauthorized'
              ? 'Không có quyền xem hồ sơ này'
              : 'Chưa đăng nhập Google xác thực'}
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-slate-200">
          <div className="p-5 space-y-1">
            <div className="text-[11px] font-semibold text-slate-500">Tài khoản người học</div>
            <div className="text-sm font-black text-slate-900 break-all">{targetEmail}</div>
          </div>
          <div className="p-5 space-y-1">
            <div className="text-[11px] font-semibold text-slate-500">Môn học</div>
            <div className="text-sm font-black text-indigo-700 flex items-center gap-1.5">
              <BookOpen className="w-4 h-4" />
              <span>Tiếng Anh</span>
            </div>
          </div>
          <div className="p-5 space-y-1">
            <div className="text-[11px] font-semibold text-slate-500">Lịch sử bài kiểm tra (Thực tế)</div>
            <div className="text-2xl font-black text-slate-900 tabular-nums">
              {callerRole === 'admin' || callerRole === 'teacher' || callerRole === 'learner'
                ? `${stats.count} bài`
                : '—'}
            </div>
          </div>
          <div className="p-5 space-y-1">
            <div className="text-[11px] font-semibold text-slate-500">Điểm trung bình (Tự động tính)</div>
            <div className="text-2xl font-black text-emerald-700 tabular-nums">
              {callerRole === 'admin' || callerRole === 'teacher' || callerRole === 'learner'
                ? stats.average !== null
                  ? `${stats.average} / 10`
                  : 'Chưa có bài làm'
                : '—'}
            </div>
          </div>
        </div>
      </div>

      {/* RBAC Gate */}
      {(callerRole === 'unauthenticated' || callerRole === 'unauthorized') && (
        <div className="rounded-3xl bg-white border border-amber-200 p-8 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
            <Lock className="w-7 h-7" />
          </div>
          <div className="space-y-1.5 max-w-xl mx-auto">
            <h2 className="text-lg font-black text-slate-900">
              {callerRole === 'unauthenticated'
                ? 'Vui lòng đăng nhập Google để xem lịch sử điểm thực tế'
                : 'Chưa được phân quyền xem hồ sơ điểm này'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {accessError ||
                `Để bảo vệ dữ liệu học tập thực tế của ${targetEmail}, chỉ tài khoản chính chủ (${targetEmail}) hoặc giáo viên đã được phân quyền mới có thể xem lịch sử điểm tiếng Anh.`}
            </p>
          </div>
          {cleanCallerEmail && cleanCallerEmail !== targetEmail && (
            <button
              type="button"
              onClick={() => setTargetEmail(cleanCallerEmail)}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs cursor-pointer"
            >
              Xem lịch sử điểm của chính tôi ({cleanCallerEmail})
            </button>
          )}
        </div>
      )}

      {/* Sync helper if authenticated owner has local real tests not yet pushed */}
      {(callerRole === 'admin' || callerRole === 'learner') &&
        cleanCallerEmail === targetEmail &&
        untaggedLocalReal.length > 0 && (
          <div className="rounded-2xl bg-sky-50 border border-sky-200 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs text-sky-950">
              <UploadCloud className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">
                  Phát hiện {untaggedLocalReal.length} bài kiểm tra thực tế trên trình duyệt này chưa gắn vào máy chủ cho {targetEmail}.
                </p>
                <p className="text-[11px] text-sky-800">
                  Hệ thống không tự ý gộp dữ liệu chưa gắn nhãn. Nếu đó là bài bạn tự làm trên máy này, bấm nút bên phải để đồng bộ (loại trừ hoàn toàn bài demo).
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={isSyncingLocal}
              onClick={() => handleSyncRealDeviceScoresToServer(true)}
              className="px-4 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-white font-bold text-xs shrink-0 cursor-pointer disabled:opacity-60"
            >
              {isSyncingLocal ? 'Đang đồng bộ...' : 'Đồng bộ bài thật từ máy này'}
            </button>
          </div>
        )}

      {/* Authenticated Data Content */}
      {(callerRole === 'admin' || callerRole === 'teacher' || callerRole === 'learner') && (
        <>
          {/* Progress Chart ("Biểu đồ theo dõi điểm số") */}
          <div className="rounded-3xl bg-white border border-slate-200 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h2 className="text-base sm:text-lg font-black text-slate-900">
                  Biểu Đồ Theo Dõi Tiến Bộ Điểm Số (Thang 0 – 10)
                </h2>
                <p className="text-xs text-slate-500">
                  Vẽ trực tiếp theo thứ tự thời gian của các bài kiểm tra tiếng Anh thực tế đã lưu.
                </p>
              </div>
              {stats.trendDelta !== null && (
                <div
                  className={`flex items-center gap-1.5 text-xs font-black tabular-nums ${
                    stats.trendDelta > 0
                      ? 'text-emerald-700'
                      : stats.trendDelta < 0
                      ? 'text-rose-700'
                      : 'text-slate-600'
                  }`}
                >
                  {stats.trendDelta >= 0 ? (
                    <TrendingUp className="w-4 h-4" />
                  ) : (
                    <TrendingDown className="w-4 h-4" />
                  )}
                  <span>
                    {stats.trendDelta > 0 ? `+${stats.trendDelta}` : stats.trendDelta} điểm so với bài đầu tiên
                  </span>
                </div>
              )}
            </div>

            {chronologicalScores.length === 0 ? (
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-8 text-center space-y-3">
                <Award className="w-8 h-8 text-slate-400 mx-auto" />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-800">
                    Chưa có điểm kiểm tra tiếng Anh thực tế nào được lưu cho {targetEmail}
                  </p>
                  <p className="text-xs text-slate-500 max-w-lg mx-auto">
                    Hệ thống giữ trống biểu đồ và danh sách vì không có điểm thực tế nào trong cơ sở dữ liệu.
                    Sau khi hoàn thành bài thi hoặc quét ảnh bài thi thật, kết quả sẽ tự động hiển thị tại đây.
                  </p>
                </div>
                {onNavigateExamGenerator && cleanCallerEmail === targetEmail && (
                  <button
                    type="button"
                    onClick={onNavigateExamGenerator}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs cursor-pointer"
                  >
                    Làm bài kiểm tra Tiếng Anh ngay
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="w-full overflow-x-auto">
                  <svg
                    viewBox={`0 0 ${chartW} ${chartH}`}
                    className="w-full min-w-[460px] h-56 select-none"
                    role="img"
                    aria-label="Biểu đồ theo dõi điểm số Tiếng Anh"
                  >
                    <defs>
                      <linearGradient id="engScoreAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#4f46e5" stopOpacity="0.22" />
                        <stop offset="100%" stopColor="#4f46e5" stopOpacity="0.01" />
                      </linearGradient>
                    </defs>

                    {/* Horizontal Grid Lines (0, 2.5, 5, 7.5, 10) */}
                    {[0, 2.5, 5, 7.5, 10].map((val) => {
                      const y = padT + (1 - val / 10) * innerH;
                      return (
                        <g key={val}>
                          <line
                            x1={padL}
                            y1={y}
                            x2={chartW - padR}
                            y2={y}
                            stroke="#e2e8f0"
                            strokeDasharray={val === 0 ? undefined : '4 4'}
                            strokeWidth="1"
                          />
                          <text
                            x={padL - 8}
                            y={y + 4}
                            textAnchor="end"
                            className="fill-slate-500 text-[10px] font-mono"
                          >
                            {val}
                          </text>
                        </g>
                      );
                    })}

                    {/* Area & Line */}
                    {areaPath && <path d={areaPath} fill="url(#engScoreAreaGrad)" />}
                    {linePath && (
                      <path
                        d={linePath}
                        fill="none"
                        stroke="#4f46e5"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}

                    {/* Points */}
                    {chartPoints.map(({ item, x, y, idx }) => {
                      const isSelected = selectedPoint?.id === item.id;
                      const dLabel = new Date(item.timestamp).toLocaleDateString('vi-VN', {
                        day: '2-digit',
                        month: '2-digit',
                      });
                      return (
                        <g
                          key={item.id}
                          onClick={() => setSelectedPointId(item.id)}
                          className="cursor-pointer"
                        >
                          <circle
                            cx={x}
                            cy={y}
                            r={isSelected ? 7 : 5}
                            fill={isSelected ? '#0f766e' : '#4f46e5'}
                            stroke="#ffffff"
                            strokeWidth="2"
                          />
                          <text
                            x={x}
                            y={y - 10}
                            textAnchor="middle"
                            className="fill-slate-900 text-[10px] font-mono font-bold"
                          >
                            {item.scoreOutOf10}
                          </text>
                          <text
                            x={x}
                            y={chartH - 10}
                            textAnchor="middle"
                            className="fill-slate-500 text-[10px] font-mono"
                          >
                            #{idx + 1} ({dLabel})
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>

                {selectedPoint && (
                  <div className="px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="space-y-0.5">
                      <div className="font-black text-slate-900">{selectedPoint.examTitle}</div>
                      <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                        Thời gian: {formatDateTimeVi(selectedPoint.timestamp)} · Đúng {selectedPoint.correctCount}/{selectedPoint.totalQuestions} câu
                      </div>
                    </div>
                    <div className="text-lg font-black text-indigo-700 font-mono tabular-nums">
                      {selectedPoint.scoreOutOf10} / 10
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Real Completed Tests Table */}
          {mergedScores.length > 0 && (
            <div className="rounded-3xl bg-white border border-slate-200 overflow-hidden shadow-2xs">
              <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-black text-slate-900">
                  Danh Sách Bài Kiểm Tra Tiếng Anh Đã Làm ({mergedScores.length} bài thực tế)
                </h2>
                <span className="text-xs text-slate-500 font-mono tabular-nums">
                  Điểm cao nhất: {stats.highest ?? '—'}/10 · Điểm TB: {stats.average ?? '—'}/10
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase tracking-wider bg-slate-50/50">
                      <th className="py-3 px-4 w-12 text-center">STT</th>
                      <th className="py-3 px-4">Tên bài kiểm tra</th>
                      <th className="py-3 px-4 whitespace-nowrap">Ngày &amp; giờ làm bài</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Số câu đúng</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Điểm số</th>
                      <th className="py-3 px-4">Nguồn lưu thực tế</th>
                      <th className="py-3 px-4 text-right">Chi tiết</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {mergedScores.map((item, idx) => (
                      <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 px-4 text-center font-mono text-slate-500 tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-3.5 px-4 font-bold text-slate-900">
                          <div>{item.examTitle}</div>
                          {item.examCode && (
                            <div className="text-[11px] font-mono text-slate-500">
                              Mã đề: {item.examCode}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-slate-700 font-mono tabular-nums whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>{formatDateTimeVi(item.timestamp)}</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                          {item.correctCount} / {item.totalQuestions}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-black text-indigo-700 tabular-nums whitespace-nowrap">
                          {item.scoreOutOf10} / 10
                        </td>
                        <td className="py-3.5 px-4 text-[11px] text-slate-600">
                          {item.source}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          {item.fullSubmission && item.fullSubmission.questions?.length > 0 && onViewSubmission ? (
                            <button
                              type="button"
                              onClick={() => onViewSubmission(item.fullSubmission!)}
                              className="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Xem bài làm</span>
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-400 flex items-center justify-end gap-1">
                              <Clock className="w-3 h-3" />
                              <span>{Math.max(1, Math.round(item.durationSecondsSpent / 60))}p</span>
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Teacher RBAC Management Panel (Admin only) */}
          <div className="rounded-3xl bg-white border border-slate-200 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <Users className="w-4 h-4 text-indigo-600" />
                  <span>Phân Quyền Giáo Viên Xem Lịch Sử Học Tập</span>
                </h2>
                <p className="text-xs text-slate-600">
                  Các tài khoản giáo viên dưới đây khi đăng nhập Google xác thực sẽ được xem lịch sử điểm tiếng Anh thực tế của {targetEmail} (chỉ đọc).
                </p>
              </div>
              <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                <ShieldCheck className="w-4 h-4" />
                <span>Xác thực Google ID Token</span>
              </span>
            </div>

            {rbacFeedback && (
              <div
                className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
                  rbacFeedback.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}
              >
                {rbacFeedback.type === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                )}
                <span>{rbacFeedback.text}</span>
              </div>
            )}

            {isAdminCaller && (
              <form onSubmit={handleGrantTeacher} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="email"
                  required
                  value={teacherEmailInput}
                  onChange={(e) => setTeacherEmailInput(e.target.value)}
                  placeholder="Email Google của giáo viên (vd: giaovien@gmail.com)"
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <input
                  type="text"
                  value={teacherNameInput}
                  onChange={(e) => setTeacherNameInput(e.target.value)}
                  placeholder="Tên thầy / cô giáo (tùy chọn)"
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="submit"
                  disabled={isUpdatingTeacher}
                  className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Plus className="w-4 h-4" />
                  <span>Cấp quyền Giáo viên</span>
                </button>
              </form>
            )}

            {authorizedTeachers.length === 0 ? (
              <div className="text-xs text-slate-500 italic">
                Chưa có giáo viên nào được phân quyền ngoài tài khoản chính chủ ({DEFAULT_TARGET_LEARNER_EMAIL}).
              </div>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden">
                {authorizedTeachers.map((teacher) => (
                  <div
                    key={teacher.email}
                    className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs bg-white"
                  >
                    <div className="flex items-center gap-2">
                      <UserCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="font-bold text-slate-900">{teacher.name}</span>
                      <span className="text-slate-400">·</span>
                      <span className="font-mono text-slate-600">{teacher.email}</span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-600">{teacher.subject}</span>
                    </div>
                    {isAdminCaller && (
                      <button
                        type="button"
                        disabled={isUpdatingTeacher}
                        onClick={() => handleRevokeTeacher(teacher.email)}
                        className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Gỡ quyền</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
