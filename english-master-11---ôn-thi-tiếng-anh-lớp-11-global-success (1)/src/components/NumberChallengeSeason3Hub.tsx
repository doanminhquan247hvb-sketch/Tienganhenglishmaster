import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Trophy,
  Award,
  TrendingUp,
  TrendingDown,
  Minus,
  Lock,
  Unlock,
  ShieldCheck,
  ShieldAlert,
  Calendar,
  Clock,
  Users,
  History,
  RotateCcw,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Edit3,
  Save,
  ArrowUp,
  ArrowDown,
  RefreshCw,
  Crown,
  Sliders,
  BookOpen,
  Calculator,
  Image as ImageIcon,
} from 'lucide-react';
import {
  INITIAL_NUMBER_CHALLENGE_S3_STATE,
  NUMBER_CHALLENGE_ADMIN_EMAIL,
  NumberChallengeSeason3State,
  OFFICIAL_12_TEACHERS,
  PART1_END_DATE_LABEL,
  PART1_WEEK_NUMBER,
  PART2_MIN_WEEK30_DATE_LABEL,
  PART2_MIN_WEEKS,
  PART2_START_DATE_LABEL,
  CURRENT_OFFICIAL_WEEK,
  SeasonPlayerEntry,
  TIE_BREAKER_LABELS,
  TieBreakerRule,
  computePart2WeekProgress,
  recomputeSeasonStandings,
} from '../data/numberChallengeSeason3';

interface NumberChallengeSeason3HubProps {
  verifiedGoogleEmail?: string | null;
  getFirebaseIdToken?: () => Promise<string | null>;
}

async function safeParseJson<T = any>(resp: Response): Promise<T | null> {
  try {
    const text = await resp.text();
    const trimmed = (text || '').trim();
    if (!trimmed || trimmed.startsWith('<')) return null;
    return JSON.parse(trimmed) as T;
  } catch {
    return null;
  }
}

export const NumberChallengeSeason3Hub: React.FC<NumberChallengeSeason3HubProps> = ({
  verifiedGoogleEmail,
  getFirebaseIdToken,
}) => {
  const [seasonState, setSeasonState] = useState<NumberChallengeSeason3State>(
    () => JSON.parse(JSON.stringify(INITIAL_NUMBER_CHALLENGE_S3_STATE)) as NumberChallengeSeason3State
  );
  const [activePhase, setActivePhase] = useState<'part2' | 'part1'>('part2');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Admin inline edit state (points == elo)
  const [editingPlayerId, setEditingPlayerId] = useState<string | null>(null);
  const [editName, setEditName] = useState<string>('');
  const [editSubject, setEditSubject] = useState<string>('');
  const [editAccumulated, setEditAccumulated] = useState<string>('0');
  const [editElo, setEditElo] = useState<string>('0');
  const [editWeeklyPoints, setEditWeeklyPoints] = useState<string>('0');

  // Admin weekly snapshot & end-date controls
  const [snapshotDateInput, setSnapshotDateInput] = useState<string>(() =>
    new Date().toLocaleDateString('vi-VN')
  );
  const [resetWeeklyOnSnapshot, setResetWeeklyOnSnapshot] = useState<boolean>(true);
  const [endDateInput, setEndDateInput] = useState<string>('');
  const [lockOnEndConfirm, setLockOnEndConfirm] = useState<boolean>(true);

  // Weekly history viewer, board mode & teacher roster toggle
  const [boardView, setBoardView] = useState<'overall' | 'weekly'>('overall');
  const [selectedSnapshotWeek, setSelectedSnapshotWeek] = useState<number | null>(null);
  const [showManagePlayers, setShowManagePlayers] = useState<boolean>(false);
  const [showOfficialRoster, setShowOfficialRoster] = useState<boolean>(false);
  const [showCalculator, setShowCalculator] = useState<boolean>(true);
  const [showSourceImage, setShowSourceImage] = useState<boolean>(false);
  const [calcRows, setCalcRows] = useState<
    Array<{
      id: string;
      name: string;
      subject: string;
      previousRank: number;
      elo: number;
      delta: number;
      accumulated: number;
      weeklyPoints: number;
      manualOrder: number;
    }>
  >(() =>
    [...INITIAL_NUMBER_CHALLENGE_S3_STATE.part2.standings]
      .sort((a, b) => a.previousRank - b.previousRank)
      .map((p) => ({
        id: p.id,
        name: p.name,
        subject: p.subject,
        previousRank: p.previousRank,
        elo: p.elo,
        delta: 0,
        accumulated: p.accumulated ?? 0,
        weeklyPoints: p.weeklyPoints ?? 0,
        manualOrder: p.manualOrder,
      }))
  );
  const [calcRecordSnapshot, setCalcRecordSnapshot] = useState<boolean>(false);
  const [calcDateInput, setCalcDateInput] = useState<string>(() =>
    new Date().toLocaleDateString('vi-VN')
  );

  const isAdmin = useMemo(() => {
    const clean = String(verifiedGoogleEmail || '').trim().toLowerCase();
    return clean === NUMBER_CHALLENGE_ADMIN_EMAIL.toLowerCase();
  }, [verifiedGoogleEmail]);

  const syncCalculatorFromStandings = useCallback((standings: SeasonPlayerEntry[]) => {
    setCalcRows(
      [...standings]
        .sort((a, b) => a.previousRank - b.previousRank)
        .map((p) => ({
          id: p.id,
          name: p.name,
          subject: p.subject,
          previousRank: p.previousRank,
          elo: p.elo,
          delta: 0,
          accumulated: p.accumulated ?? 0,
          weeklyPoints: p.weeklyPoints ?? 0,
          manualOrder: p.manualOrder,
        }))
    );
  }, []);

  const loadSeasonState = useCallback(async () => {
    setIsLoading(true);
    try {
      const resp = await fetch('/api/number-challenge-s3');
      const data = await safeParseJson<{ success?: boolean; state?: NumberChallengeSeason3State }>(resp);
      if (resp.ok && data?.success && data.state) {
        setSeasonState(data.state);
        if (Array.isArray(data.state.part2?.standings) && data.state.part2.standings.length === 12) {
          syncCalculatorFromStandings(data.state.part2.standings);
        }
        const snaps = data.state.part2?.weeklySnapshots || [];
        if (snaps.length > 0) {
          setSelectedSnapshotWeek((prev) => prev ?? snaps[snaps.length - 1].week);
        }
      }
    } catch {
      // Fall back cleanly to seeded initial state
    } finally {
      setIsLoading(false);
    }
  }, [syncCalculatorFromStandings]);

  useEffect(() => {
    loadSeasonState();
  }, [loadSeasonState]);

  const runAdminAction = async (
    action: string,
    payload: Record<string, any> = {},
    part: 'part1' | 'part2' = activePhase
  ) => {
    if (!isAdmin) {
      setNotice({
        type: 'err',
        text: `Chỉ tài khoản quản trị ${NUMBER_CHALLENGE_ADMIN_EMAIL} đã xác thực Google mới có quyền thực hiện thao tác này.`,
      });
      return false;
    }

    setIsSubmitting(true);
    setNotice(null);
    try {
      const idToken = getFirebaseIdToken ? await getFirebaseIdToken() : null;
      if (!idToken) {
        throw new Error(
          `Không lấy được mã xác thực Google. Vui lòng đăng nhập lại bằng tài khoản ${NUMBER_CHALLENGE_ADMIN_EMAIL}.`
        );
      }

      const resp = await fetch('/api/number-challenge-s3/admin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ action, part, payload }),
      });

      const data = await safeParseJson<{
        success?: boolean;
        state?: NumberChallengeSeason3State;
        message?: string;
        error?: string;
      }>(resp);

      if (!resp.ok || !data?.success || !data.state) {
        throw new Error(data?.error || 'Không thể lưu thay đổi quản trị lên máy chủ.');
      }

      setSeasonState(data.state);
      const snaps = data.state.part2?.weeklySnapshots || [];
      if (snaps.length > 0 && action === 'record_weekly_snapshot') {
        setSelectedSnapshotWeek(snaps[snaps.length - 1].week);
      }
      setNotice({
        type: 'ok',
        text: data.message || 'Đã cập nhật Thử thách số – Mùa 3.',
      });
      return true;
    } catch (err: any) {
      setNotice({
        type: 'err',
        text: err?.message || 'Lỗi khi thực hiện thao tác quản trị.',
      });
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const startEditingPlayer = (player: SeasonPlayerEntry) => {
    setEditingPlayerId(player.id);
    setEditName(player.name);
    setEditSubject(player.subject || '');
    setEditAccumulated(String(player.accumulated ?? 0));
    setEditElo(String(player.elo ?? player.points ?? 0));
    setEditWeeklyPoints(String(player.weeklyPoints));
  };

  const handleSavePlayerEdit = async (playerId: string) => {
    const nextElo = Number(editElo);
    const ok = await runAdminAction(
      'update_player',
      {
        playerId,
        name: editName.trim(),
        subject: editSubject.trim(),
        points: nextElo,
        elo: nextElo,
        accumulated: Number(editAccumulated),
        weeklyPoints: Number(editWeeklyPoints),
      },
      activePhase
    );
    if (ok) {
      setEditingPlayerId(null);
    }
  };

  const part2Progress = useMemo(
    () =>
      computePart2WeekProgress(
        seasonState.part2.startDateIso,
        seasonState.part2.weeklySnapshots.length
      ),
    [seasonState.part2.startDateIso, seasonState.part2.weeklySnapshots.length]
  );

  const part1Standings = useMemo(
    () => recomputeSeasonStandings(seasonState.part1.standings, 'elo_desc'),
    [seasonState.part1.standings]
  );

  const part2Standings = useMemo(
    () =>
      recomputeSeasonStandings(
        seasonState.part2.standings,
        seasonState.part2.tieBreakerRule || 'elo_desc'
      ),
    [seasonState.part2.standings, seasonState.part2.tieBreakerRule]
  );

  const displayedStandings = activePhase === 'part1' ? part1Standings : part2Standings;
  const isCurrentPhaseLocked =
    activePhase === 'part1' ? seasonState.part1.locked : seasonState.part2.locked;

  const topPlayer = displayedStandings[0] || null;
  const bottomPlayer = displayedStandings[displayedStandings.length - 1] || null;

  const activeWeeklySnapshot = useMemo(() => {
    const snaps = seasonState.part2.weeklySnapshots || [];
    if (snaps.length === 0) return null;
    if (selectedSnapshotWeek !== null) {
      return snaps.find((s) => s.week === selectedSnapshotWeek) || snaps[snaps.length - 1];
    }
    return snaps[snaps.length - 1];
  }, [seasonState.part2.weeklySnapshots, selectedSnapshotWeek]);

  const calcPreviewStandings = useMemo(() => {
    const mapped: SeasonPlayerEntry[] = calcRows.map((r) => {
      const baseElo = Number.isFinite(Number(r.elo)) ? Number(r.elo) : 0;
      const delta = Number.isFinite(Number(r.delta)) ? Number(r.delta) : 0;
      const nextElo = Math.max(0, Math.min(100000, Math.round(baseElo + delta)));
      const prevRank = Math.max(
        1,
        Math.min(12, Math.round(Number.isFinite(Number(r.previousRank)) ? Number(r.previousRank) : 1))
      );
      return {
        id: r.id,
        name: r.name,
        subject: r.subject,
        points: nextElo,
        elo: nextElo,
        accumulated: Math.max(0, Math.round(Number(r.accumulated) || 0)),
        weeklyPoints: Math.max(0, Math.round(Number(r.weeklyPoints) || 0)),
        rank: prevRank,
        previousRank: prevRank,
        rankChange: 0,
        manualOrder: r.manualOrder,
      };
    });
    return recomputeSeasonStandings(mapped, seasonState.part2.tieBreakerRule || 'elo_desc');
  }, [calcRows, seasonState.part2.tieBreakerRule]);

  const calcPreviewById = useMemo(() => {
    const map = new Map<string, SeasonPlayerEntry>();
    calcPreviewStandings.forEach((p) => map.set(p.id, p));
    return map;
  }, [calcPreviewStandings]);

  const handleUpdateCalcRow = (
    id: string,
    field: 'previousRank' | 'elo' | 'delta' | 'accumulated' | 'weeklyPoints',
    rawVal: string
  ) => {
    const parsed = rawVal === '' || rawVal === '-' ? 0 : Number(rawVal);
    setCalcRows((prev) =>
      prev.map((row) =>
        row.id === id
          ? {
              ...row,
              [field]: Number.isFinite(parsed) ? parsed : 0,
            }
          : row
      )
    );
  };

  const handleApplyCalculatorToPart2 = async () => {
    const payloadPlayers = calcPreviewStandings.map((p) => ({
      id: p.id,
      elo: p.elo,
      points: p.elo,
      accumulated: p.accumulated,
      weeklyPoints: p.weeklyPoints,
      previousRank: p.previousRank,
    }));
    const ok = await runAdminAction(
      'bulk_update_part2',
      {
        players: payloadPlayers,
        recordSnapshot: calcRecordSnapshot,
        dateLabel: calcDateInput.trim() || new Date().toLocaleDateString('vi-VN'),
      },
      'part2'
    );
    if (ok) {
      syncCalculatorFromStandings(calcPreviewStandings);
    }
  };

  return (
    <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8 space-y-6">
      {/* 1. THÔNG BÁO QUAN TRỌNG: KẾT THÚC MÙA 3 – PHẦN 1 (08/01/2027) */}
      <div className="rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-purple-950 text-white p-6 sm:p-8 shadow-xl border border-amber-400/40 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2.5 max-w-3xl">
            <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1 rounded-full bg-amber-400 text-amber-950 text-xs font-black uppercase tracking-wider">
              <Trophy className="w-3.5 h-3.5" />
              <span>TUẦN HIỆN TẠI: TUẦN {part2Progress.effectiveWeeks} • NGẮM VÒNG {part2Progress.aimingRound} → CHUYỂN VÒNG {part2Progress.nextRound}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              Thử Thách Số – Mùa 3: Bảng Xếp Hạng 12 Thầy Cô (Tuần {part2Progress.effectiveWeeks} • Vòng {part2Progress.aimingRound} → Vòng {part2Progress.nextRound})
            </h1>
            <p className="text-xs sm:text-sm text-indigo-100 leading-relaxed">
              Hiện tại đang là <strong className="text-amber-300">Tuần {part2Progress.effectiveWeeks}</strong> — tiến độ hiện tại <strong className="text-emerald-300">{part2Progress.roundStageLabel}</strong>. Toàn bộ kết quả, ELO (điểm thật = ELO), Tích lũy &amp; Điểm tuần của <strong className="text-amber-200">12 thầy cô</strong> ở Phần 1 (Tuần {PART1_WEEK_NUMBER} • chốt {PART1_END_DATE_LABEL}) được khóa độc lập; bảng điểm <strong className="text-emerald-300">Mùa 3 – Phần 2</strong> thi đấu tối thiểu{' '}
              <strong className="text-emerald-300">{PART2_MIN_WEEKS} tuần</strong> (mốc đủ 30 tuần:{' '}
              <strong className="text-amber-300">{PART2_MIN_WEEK30_DATE_LABEL}</strong>), chưa ấn định ngày kết thúc và{' '}
              <strong>không tự động kết thúc</strong> nếu chưa có xác nhận của Quản trị viên.
            </p>
          </div>

          <div className="flex flex-col gap-2 bg-white/5 border border-white/15 rounded-2xl p-4 text-xs shrink-0 min-w-[250px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-300 font-semibold">Quyền chỉnh sửa:</span>
              {isAdmin ? (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-400 text-emerald-950 font-black inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Admin Đã Xác Thực
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-200 border border-slate-600 font-bold inline-flex items-center gap-1">
                  <Lock className="w-3 h-3" />
                  Chỉ Xem (Read-Only)
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-300">
              Email quản trị: <code className="text-amber-300 font-bold">{NUMBER_CHALLENGE_ADMIN_EMAIL}</code>
            </div>
            <div className="text-[11px] text-slate-300">
              {verifiedGoogleEmail ? (
                <span>
                  Google hiện tại: <strong className="text-white">{verifiedGoogleEmail}</strong>
                </span>
              ) : (
                <span className="text-amber-200">
                  Chưa đăng nhập Google (Người chơi chỉ xem thứ hạng, không tự sửa điểm/ELO).
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Phase Switcher: Phần 2 (Đang diễn ra) vs Phần 1 (Lưu trữ chung cuộc 08/01/2027) */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setActivePhase('part2');
                setEditingPlayerId(null);
              }}
              className={`px-4 py-2.5 rounded-2xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer ${
                activePhase === 'part2'
                  ? 'bg-emerald-400 text-emerald-950 shadow-md'
                  : 'bg-white/10 hover:bg-white/20 text-white border border-white/15'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Mùa 3 – Phần 2 (12 thầy cô • ≥ {PART2_MIN_WEEKS} tuần)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActivePhase('part1');
                setEditingPlayerId(null);
                setBoardView('overall');
              }}
              className={`px-4 py-2.5 rounded-2xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer ${
                activePhase === 'part1'
                  ? 'bg-amber-400 text-amber-950 shadow-md'
                  : 'bg-white/10 hover:bg-white/20 text-white border border-white/15'
              }`}
            >
              <Award className="w-4 h-4" />
              <span>Mùa 3 – Phần 1 (Tuần {PART1_WEEK_NUMBER} • {PART1_END_DATE_LABEL})</span>
              {seasonState.part1.locked && <Lock className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => setShowOfficialRoster((v) => !v)}
              className="px-3.5 py-2.5 rounded-2xl text-xs font-bold bg-white/10 hover:bg-white/20 text-indigo-100 border border-white/15 flex items-center gap-1.5 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{showOfficialRoster ? 'Ẩn danh sách 12 thầy cô' : 'Danh sách 12 thầy cô'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowCalculator((v) => !v)}
              className={`px-3.5 py-2.5 rounded-2xl text-xs font-black border flex items-center gap-1.5 cursor-pointer transition-all ${
                showCalculator
                  ? 'bg-cyan-400 text-slate-950 border-cyan-300 shadow-sm'
                  : 'bg-white/10 hover:bg-white/20 text-cyan-200 border-white/15'
              }`}
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>{showCalculator ? 'Ẩn Máy Tính Điểm Mùa 3' : 'Máy Tính Điểm Mùa 3'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={loadSeasonState}
            disabled={isLoading}
            className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-indigo-100 text-xs font-bold flex items-center gap-1.5 border border-white/15 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Tải lại dữ liệu</span>
          </button>
        </div>
      </div>

      {/* DANH SÁCH CỐ ĐỊNH 12 THẦY CÔ CHÍNH THỨC */}
      {showOfficialRoster && (
        <section className="rounded-3xl bg-white border border-indigo-200 p-5 sm:p-6 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-black text-indigo-950 flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-600" />
              <span>Danh Sách Chính Thức 12 Vị Trí Thầy Cô (Cố Định Cho Phần 1 &amp; Phần 2)</span>
            </h3>
            <span className="text-[11px] font-bold text-slate-500">
              Theo Thử thách số mùa ba.pptx
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {OFFICIAL_12_TEACHERS.map((teacher) => (
              <div
                key={teacher.idKey}
                className="px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center gap-3 text-xs"
              >
                <span className="w-7 h-7 rounded-xl bg-indigo-100 text-indigo-900 font-black flex items-center justify-center shrink-0">
                  {teacher.slotNumber}
                </span>
                <div className="min-w-0">
                  <div className="font-black text-slate-900 truncate">{teacher.subject}</div>
                  <div className="text-[11px] font-semibold text-slate-600 truncate">
                    {teacher.teacherName}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Feedback Banner */}
      {notice && (
        <div
          className={`p-4 rounded-2xl text-xs font-bold flex items-center gap-2.5 border ${
            notice.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
              : 'bg-rose-50 border-rose-200 text-rose-950'
          }`}
        >
          {notice.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* 2. PART 1 ARCHIVE BANNER OR PART 2 30-WEEK PROGRESS TRACKER */}
      {activePhase === 'part1' ? (
        <div className="rounded-3xl bg-amber-50 border border-amber-300 p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
              <div className="inline-flex items-center gap-1.5 text-xs font-black text-amber-950 uppercase">
                <Lock className="w-4 h-4 text-amber-700" />
                <span>
                  LƯU TRỮ ĐỘC LẬP MÙA 3 – PHẦN 1 • DỮ LIỆU TUẦN {seasonState.part1.weekNumber || PART1_WEEK_NUMBER} • KẾT THÚC {PART1_END_DATE_LABEL}
                </span>
              </div>
              <p className="text-xs text-amber-900 leading-relaxed">
                {seasonState.part1.announcementSummary}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`px-3 py-1.5 rounded-xl text-xs font-black border ${
                  seasonState.part1.locked
                    ? 'bg-amber-200/80 text-amber-950 border-amber-400'
                    : 'bg-emerald-100 text-emerald-900 border-emerald-300'
                }`}
              >
                {seasonState.part1.locked ? '🔒 Phần 1 đã khóa kết quả' : '🔓 Phần 1 đang mở chỉnh sửa (Admin)'}
              </span>
            </div>
          </div>
        ) : (
          <div className="rounded-3xl bg-white border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 text-xs font-black text-indigo-900 uppercase">
                  <Calendar className="w-4 h-4 text-indigo-600" />
                  <span>PHẦN TIẾP THEO: MÙA 3 – PHẦN 2 (TUẦN {part2Progress.effectiveWeeks} • VÒNG {part2Progress.aimingRound} → CHUYỂN VÒNG {part2Progress.nextRound})</span>
                </div>
                <p className="text-xs text-slate-600">
                  Mốc tiến độ hiện tại: <strong className="text-indigo-900">Tuần {CURRENT_OFFICIAL_WEEK}</strong> •{' '}
                  <strong className="text-emerald-700">{part2Progress.roundStageLabel}</strong> • Mốc đủ 30 tuần:{' '}
                  <strong>{PART2_MIN_WEEK30_DATE_LABEL}</strong> • Ngày kết thúc:{' '}
                  <strong className={seasonState.part2.endDateConfirmed ? 'text-emerald-700' : 'text-amber-700'}>
                    {seasonState.part2.endDateConfirmed || 'Chưa xác định (Chỉ kết thúc khi Quản trị viên xác nhận)'}
                  </strong>
                </p>
              </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-900 border border-indigo-200 font-black flex items-center gap-1.5 tabular-nums">
                <Clock className="w-3.5 h-3.5 text-indigo-600" />
                <span>
                  Tuần hiện tại: Tuần {part2Progress.effectiveWeeks} / {PART2_MIN_WEEKS} tuần
                </span>
              </span>
              <span className="px-3 py-1.5 rounded-xl bg-amber-50 text-amber-950 border border-amber-300 font-black tabular-nums">
                {part2Progress.roundStageLabel}
              </span>
              <span className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-800 border border-slate-200 font-bold tabular-nums">
                Đã chốt lịch sử: {part2Progress.recordedWeeksCount} tuần
              </span>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="space-y-1.5">
            <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden border border-slate-200">
              <div
                className={`h-full transition-all duration-500 ${
                  part2Progress.hasReachedMin30Weeks ? 'bg-emerald-500' : 'bg-indigo-600'
                }`}
                style={{ width: `${Math.max(4, part2Progress.progressPercent)}%` }}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-slate-500">
              <span>
                Tuần {part2Progress.effectiveWeeks}/{PART2_MIN_WEEKS} ({part2Progress.progressPercent}%) • {part2Progress.roundStageLabel}
              </span>
              <span>Mốc đủ 30 tuần: {PART2_MIN_WEEK30_DATE_LABEL}</span>
            </div>
          </div>

          {part2Progress.hasReachedMin30Weeks && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                THÔNG BÁO MỐC 30 TUẦN: Mùa 3 – Phần 2 đã đạt thời gian tối thiểu {PART2_MIN_WEEKS} tuần ({PART2_MIN_WEEK30_DATE_LABEL})! Hệ thống KHÔNG tự động kết thúc — chỉ kết thúc khi quản trị viên {NUMBER_CHALLENGE_ADMIN_EMAIL} xác nhận.
              </span>
            </div>
          )}
        </div>
      )}

      {/* 3. HIGHLIGHT STANDINGS: #1 ĐỨNG ĐẦU & #12 ĐỨNG CUỐI + QUY TẮC PHÂN HẠNG */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {topPlayer && (
          <div className="rounded-3xl bg-gradient-to-br from-amber-50 to-yellow-50 border border-amber-300 p-5 shadow-2xs flex items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-black text-amber-800 uppercase">
                <Crown className="w-4 h-4 text-amber-600" />
                <span>Đứng Đầu Bảng (🥇 #1)</span>
              </div>
              <div className="text-base font-black text-slate-900 truncate">
                {topPlayer.name}
                {topPlayer.subject ? ` – ${topPlayer.subject}` : ''}
              </div>
              <div className="space-y-0.5">
                <div className="text-sm font-black text-amber-900">
                  {topPlayer.elo.toLocaleString('vi-VN')} ELO
                </div>
                <div className="text-xs font-bold text-amber-800">
                  Tích lũy {topPlayer.accumulated ?? 0} • Điểm tuần +{topPlayer.weeklyPoints}
                </div>
              </div>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-amber-400 text-amber-950 font-black text-lg flex items-center justify-center shadow-sm shrink-0">
              🥇
            </div>
          </div>
        )}

        {bottomPlayer && (
          <div className="rounded-3xl bg-gradient-to-br from-rose-50 to-slate-50 border border-rose-200 p-5 shadow-2xs flex items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-black text-rose-800 uppercase">
                <TrendingDown className="w-4 h-4 text-rose-600" />
                <span>Đứng Cuối Bảng (#{displayedStandings.length})</span>
              </div>
              <div className="text-base font-black text-slate-900 truncate">
                {bottomPlayer.name}
                {bottomPlayer.subject ? ` – ${bottomPlayer.subject}` : ''}
              </div>
              <div className="space-y-0.5">
                <div className="text-sm font-black text-rose-900">
                  {bottomPlayer.elo.toLocaleString('vi-VN')} ELO
                </div>
                <div className="text-xs font-bold text-rose-800">
                  Tích lũy {bottomPlayer.accumulated ?? 0} • Điểm tuần +{bottomPlayer.weeklyPoints}
                </div>
              </div>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-rose-200 text-rose-950 font-black text-lg flex items-center justify-center shrink-0">
              #{displayedStandings.length}
            </div>
          </div>
        )}

        <div className="rounded-3xl bg-white border border-slate-200 p-5 shadow-2xs space-y-2">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-black text-indigo-800 uppercase">
            <Sliders className="w-4 h-4 text-indigo-600" />
            <span>Quy Tắc Sắp Xếp &amp; Phân Hạng Phụ</span>
          </div>
          <p className="text-xs text-slate-700 font-semibold leading-relaxed">
            Tự động xếp hạng theo <strong>ELO giảm dần</strong> (điểm thật = ELO). Khi bằng ELO:{' '}
            <span className="text-indigo-700 font-black">
              {activePhase === 'part1'
                ? TIE_BREAKER_LABELS.elo_desc
                : TIE_BREAKER_LABELS[seasonState.part2.tieBreakerRule || 'elo_desc']}
            </span>
          </p>
        </div>
      </div>

      {/* 3B. MÁY TÍNH ĐIỂM & XẾP HẠNG THỬ THÁCH SỐ MÙA 3 (TÍNH TỪ BẢNG ẢNH & THỬ NGHIỆM TRỰC TIẾP) */}
      {showCalculator && (
        <section className="rounded-3xl bg-gradient-to-br from-cyan-50/80 via-white to-indigo-50/60 border-2 border-cyan-200 p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1 max-w-3xl">
              <div className="inline-flex items-center gap-2 text-xs font-black text-cyan-900 uppercase">
                <Calculator className="w-4 h-4 text-cyan-700" />
                <span>Máy Tính Điểm &amp; Điền Cột Rank Thử Thách Số – Mùa 3</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Đã tự động tính xong cột <strong>Rank</strong> từ bảng điểm ảnh mới nhất: <strong>Thầy Đạt (Chuyên đề Địa Lí • 1.674 ELO)</strong> tăng <strong>↑ 4 bậc</strong> từ #10 lên <strong>#6</strong>, <strong>Cô Hiền (Lịch Sử • 1.606 ELO)</strong> lùi xuống <strong>#9 (↓ 3)</strong>, <strong>Cô Thị Xuyến (Ngữ Văn • 1.532 ELO)</strong> xuống <strong>#10 (↓ 1)</strong>. Bạn có thể nhập thử điểm cộng/trừ ELO hoặc Tích lũy ở dưới để mô phỏng thứ hạng ngay.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowSourceImage((v) => !v)}
                className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ImageIcon className="w-3.5 h-3.5 text-indigo-600" />
                <span>{showSourceImage ? 'Ẩn ảnh bảng gốc' : 'Xem ảnh bảng gốc'}</span>
              </button>
              <button
                type="button"
                onClick={() => syncCalculatorFromStandings(INITIAL_NUMBER_CHALLENGE_S3_STATE.part2.standings)}
                className="px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-black cursor-pointer"
              >
                Nạp bảng ảnh gốc (2467..1378)
              </button>
              <button
                type="button"
                onClick={() => syncCalculatorFromStandings(part2Standings)}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold cursor-pointer"
              >
                Đồng bộ Phần 2 hiện tại
              </button>
            </div>
          </div>

          {showSourceImage && (
            <div className="p-3 rounded-2xl bg-white border border-slate-200 space-y-2">
              <div className="text-[11px] font-bold text-slate-500">
                Bảng ảnh gốc Thử thách số – Mùa 3 (Rank. No | Môn | Points ranks | Cumulative points | Rank trống):
              </div>
              <img
                src="/assets/aistudio/image_f683fa7a.png"
                alt="Bảng điểm Thử thách số Mùa 3 bản gốc"
                className="w-full max-w-4xl mx-auto rounded-xl border border-slate-200 shadow-2xs"
              />
            </div>
          )}

          <div className="overflow-x-auto bg-white border border-slate-200 rounded-2xl">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase text-slate-600">
                  <th className="py-2.5 px-3 text-center">Rank. No</th>
                  <th className="py-2.5 px-3">Môn / Thầy cô</th>
                  <th className="py-2.5 px-3 text-right">Points ranks (ELO)</th>
                  <th className="py-2.5 px-3 text-right">+/- Điểm cộng</th>
                  <th className="py-2.5 px-3 text-right">Tích lũy</th>
                  <th className="py-2.5 px-3 text-right text-indigo-800">ELO sau tính</th>
                  <th className="py-2.5 px-3 text-center text-emerald-800">Rank (Tính được)</th>
                  <th className="py-2.5 px-3 text-center">Biến động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {calcRows.map((row) => {
                  const computed = calcPreviewById.get(row.id);
                  const computedRank = computed?.rank ?? row.previousRank;
                  const computedDeltaRank = computed?.rankChange ?? 0;
                  const computedElo = computed?.elo ?? row.elo;
                  return (
                    <tr key={row.id} className="hover:bg-cyan-50/40">
                      <td className="py-2 px-3 text-center">
                        <input
                          type="number"
                          min={1}
                          max={12}
                          value={row.previousRank}
                          onChange={(e) => handleUpdateCalcRow(row.id, 'previousRank', e.target.value)}
                          className="w-12 px-1.5 py-1 rounded-lg border border-slate-300 text-center font-bold bg-white"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <span className="font-black text-slate-900">{row.subject || row.name}</span>
                        <span className="text-slate-500 font-semibold"> – {row.name}</span>
                      </td>
                      <td className="py-2 px-3 text-right">
                        <input
                          type="number"
                          value={row.elo}
                          onChange={(e) => handleUpdateCalcRow(row.id, 'elo', e.target.value)}
                          className="w-24 px-2 py-1 rounded-lg border border-indigo-200 text-right font-black text-indigo-950 bg-white tabular-nums"
                        />
                      </td>
                      <td className="py-2 px-3 text-right">
                        <input
                          type="number"
                          value={row.delta}
                          onChange={(e) => handleUpdateCalcRow(row.id, 'delta', e.target.value)}
                          className="w-20 px-2 py-1 rounded-lg border border-cyan-300 text-right font-black text-cyan-900 bg-cyan-50/50 tabular-nums"
                          title="Nhập số dương để cộng hoặc âm để trừ điểm ELO"
                        />
                      </td>
                      <td className="py-2 px-3 text-right">
                        <input
                          type="number"
                          value={row.accumulated}
                          onChange={(e) => handleUpdateCalcRow(row.id, 'accumulated', e.target.value)}
                          className="w-20 px-2 py-1 rounded-lg border border-amber-200 text-right font-bold text-amber-900 bg-white tabular-nums"
                        />
                      </td>
                      <td className="py-2 px-3 text-right font-black text-indigo-900 tabular-nums">
                        {computedElo.toLocaleString('vi-VN')}
                      </td>
                      <td className="py-2 px-3 text-center">
                        <span
                          className={`inline-flex items-center justify-center min-w-[36px] px-2 py-0.5 rounded-lg font-black ${
                            computedRank === 1
                              ? 'bg-amber-400 text-amber-950'
                              : computedRank === 2
                              ? 'bg-slate-200 text-slate-900'
                              : computedRank === 3
                              ? 'bg-orange-200 text-orange-950'
                              : computedRank === 12
                              ? 'bg-rose-200 text-rose-950'
                              : 'bg-indigo-100 text-indigo-900'
                          }`}
                        >
                          {computedRank === 1 ? '🥇 1' : computedRank === 2 ? '🥈 2' : computedRank === 3 ? '🥉 3' : `#${computedRank}`}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-center font-black">
                        {computedDeltaRank > 0 ? (
                          <span className="text-emerald-700">↑ {computedDeltaRank}</span>
                        ) : computedDeltaRank < 0 ? (
                          <span className="text-rose-700">↓ {Math.abs(computedDeltaRank)}</span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {isAdmin && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={calcRecordSnapshot}
                    onChange={(e) => setCalcRecordSnapshot(e.target.checked)}
                  />
                  <span>Lưu thêm thành Tuần lịch sử mới</span>
                </label>
                {calcRecordSnapshot && (
                  <input
                    type="text"
                    value={calcDateInput}
                    onChange={(e) => setCalcDateInput(e.target.value)}
                    placeholder="VD: 03/12/2026"
                    className="px-2.5 py-1 rounded-lg border border-slate-300 text-xs font-bold bg-white"
                  />
                )}
              </div>

              <button
                type="button"
                disabled={isSubmitting || seasonState.part2.locked}
                onClick={handleApplyCalculatorToPart2}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Áp dụng kết quả tính điểm lên Phần 2</span>
              </button>
            </div>
          )}
        </section>
      )}

      {/* 4. BẢNG XẾP HẠNG CHÍNH THỨC 12 THẦY CÔ (TỔNG & TỪNG TUẦN) */}
      <section className="rounded-3xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-500" />
              <span>
                {activePhase === 'part1'
                  ? `Bảng Xếp Hạng Chính Thức Mùa 3 – Phần 1 (Tuần ${seasonState.part1.weekNumber || PART1_WEEK_NUMBER})`
                  : boardView === 'weekly'
                  ? 'Bảng Xếp Hạng Từng Tuần – Mùa 3 – Phần 2'
                  : 'Bảng Xếp Hạng Tổng – Mùa 3 – Phần 2 (12 Thầy Cô)'}
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Theo dõi đầy đủ Thứ hạng, Thầy cô / Môn học, ELO (trên đầu), Tích lũy, Điểm tuần và Biến động thứ hạng (↑ / ↓).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activePhase === 'part2' && (
              <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200 text-xs">
                <button
                  type="button"
                  onClick={() => setBoardView('overall')}
                  className={`px-3 py-1.5 rounded-lg font-black transition-all cursor-pointer ${
                    boardView === 'overall'
                      ? 'bg-indigo-600 text-white shadow-2xs'
                      : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  Bảng xếp hạng tổng
                </button>
                <button
                  type="button"
                  onClick={() => setBoardView('weekly')}
                  className={`px-3 py-1.5 rounded-lg font-black transition-all cursor-pointer ${
                    boardView === 'weekly'
                      ? 'bg-indigo-600 text-white shadow-2xs'
                      : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  Bảng xếp hạng từng tuần ({seasonState.part2.weeklySnapshots.length})
                </button>
              </div>
            )}

            {isAdmin && (
              <>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() =>
                    runAdminAction('toggle_lock', { locked: !isCurrentPhaseLocked }, activePhase)
                  }
                  className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors ${
                    isCurrentPhaseLocked
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      : 'bg-amber-400 hover:bg-amber-300 text-amber-950'
                  }`}
                >
                  {isCurrentPhaseLocked ? (
                    <>
                      <Unlock className="w-3.5 h-3.5" />
                      <span>Mở khóa {activePhase === 'part1' ? 'Phần 1' : 'Phần 2'}</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5" />
                      <span>Khóa {activePhase === 'part1' ? 'Phần 1' : 'Phần 2'}</span>
                    </>
                  )}
                </button>

                {activePhase === 'part2' && (
                  <button
                    type="button"
                    onClick={() => setShowManagePlayers((v) => !v)}
                    className="px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>{showManagePlayers ? 'Ẩn Quản lý 12 thầy cô' : 'Quản lý 12 thầy cô'}</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {activePhase === 'part2' && boardView === 'weekly' ? (
          <div className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-bold text-slate-600">
                Chọn tuần đã chốt lịch sử để xem bảng xếp hạng tuần chi tiết của 12 thầy cô:
              </div>
              {seasonState.part2.weeklySnapshots.length > 0 && (
                <select
                  value={activeWeeklySnapshot?.week || ''}
                  onChange={(e) => setSelectedSnapshotWeek(Number(e.target.value))}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-black bg-white"
                >
                  {seasonState.part2.weeklySnapshots.map((s) => (
                    <option key={s.week} value={s.week}>
                      Tuần {s.week} ({s.dateLabel})
                    </option>
                  ))}
                </select>
              )}
            </div>

            {!activeWeeklySnapshot ? (
              <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 text-center space-y-1">
                <div className="font-black text-slate-800">
                  Mùa 3 – Phần 2 đang sẵn sàng khởi động với bảng điểm mới của 12 thầy cô
                </div>
                <div>
                  Chưa có tuần nào được chốt trong Phần 2. Quản trị viên ({NUMBER_CHALLENGE_ADMIN_EMAIL}) có thể cập nhật điểm từng tuần và bấm &quot;Chốt Tuần&quot; để lưu bảng xếp hạng từng tuần.
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase text-slate-600">
                      <th className="py-3 px-4">Hạng</th>
                      <th className="py-3 px-4">Thầy cô / Môn học</th>
                      <th className="py-3 px-4 text-right text-indigo-800">ELO</th>
                      <th className="py-3 px-4 text-right">Tích lũy</th>
                      <th className="py-3 px-4 text-right">Điểm tuần</th>
                      <th className="py-3 px-4 text-center">Biến động</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {activeWeeklySnapshot.standings.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-4 font-black text-indigo-900">
                          {item.rank === 1 ? '🥇 1' : item.rank === 2 ? '🥈 2' : item.rank === 3 ? '🥉 3' : `#${item.rank}`}
                        </td>
                        <td className="py-2.5 px-4">
                          <span className="font-black text-slate-900">{item.name}</span>
                          {item.subject && (
                            <span className="text-slate-500 font-semibold"> – {item.subject}</span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-right font-black text-indigo-950 tabular-nums">
                          {item.elo.toLocaleString('vi-VN')}
                        </td>
                        <td className="py-2.5 px-4 text-right font-bold text-amber-800 tabular-nums">
                          {item.accumulated ?? 0}
                        </td>
                        <td className="py-2.5 px-4 text-right font-bold text-emerald-700 tabular-nums">
                          +{item.weeklyPoints}
                        </td>
                        <td className="py-2.5 px-4 text-center font-black">
                          {item.rankChange > 0 ? (
                            <span className="text-emerald-700">↑ {item.rankChange}</span>
                          ) : item.rankChange < 0 ? (
                            <span className="text-rose-700">↓ {Math.abs(item.rankChange)}</span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase text-slate-600">
                  <th className="py-3.5 px-4">Hạng</th>
                  <th className="py-3.5 px-4">Thầy cô / Môn học</th>
                  <th className="py-3.5 px-4 text-right text-indigo-800">ELO</th>
                  <th className="py-3.5 px-4 text-right">Tích lũy</th>
                  <th className="py-3.5 px-4 text-right">Điểm tuần</th>
                  <th className="py-3.5 px-4 text-center">Biến động</th>
                  <th className="py-3.5 px-4 text-center">Hạng trước</th>
                  {isAdmin && <th className="py-3.5 px-4 text-right">Quản trị viên</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {displayedStandings.map((player) => {
                  const isFirst = player.rank === 1;
                  const isLast = player.rank === displayedStandings.length;
                  const isEditing = editingPlayerId === player.id;

                  return (
                    <tr
                      key={player.id}
                      className={`transition-colors ${
                        isFirst
                          ? 'bg-amber-50/70 hover:bg-amber-50'
                          : isLast
                          ? 'bg-rose-50/50 hover:bg-rose-50/80'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-3 px-4 font-black whitespace-nowrap">
                        <span
                          className={`inline-flex items-center justify-center min-w-[38px] h-7 px-2 rounded-lg text-xs font-black ${
                            isFirst
                              ? 'bg-amber-400 text-amber-950'
                              : player.rank === 2
                              ? 'bg-slate-200 text-slate-900'
                              : player.rank === 3
                              ? 'bg-orange-200 text-orange-950'
                              : isLast
                              ? 'bg-rose-200 text-rose-950'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {player.rank === 1
                            ? '🥇 1'
                            : player.rank === 2
                            ? '🥈 2'
                            : player.rank === 3
                            ? '🥉 3'
                            : `#${player.rank}`}
                        </span>
                      </td>

                      <td className="py-3 px-4 font-bold text-slate-900">
                        {isEditing ? (
                          <div className="space-y-1.5 min-w-[190px]">
                            <input
                              type="text"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              placeholder="Tên thầy/cô"
                              className="w-full px-2.5 py-1.5 rounded-lg border border-indigo-300 bg-white text-xs font-bold"
                            />
                            <input
                              type="text"
                              value={editSubject}
                              onChange={(e) => setEditSubject(e.target.value)}
                              placeholder="Môn học"
                              className="w-full px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-[11px] font-semibold"
                            />
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2">
                            <div>
                              <span className="font-black text-slate-900">{player.name}</span>
                              {player.subject && (
                                <span className="text-slate-600 font-semibold"> – {player.subject}</span>
                              )}
                            </div>
                            {isFirst && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-200 text-amber-950 text-[10px] font-black">
                                Đứng đầu
                              </span>
                            )}
                            {isLast && (
                              <span className="px-2 py-0.5 rounded-full bg-rose-200 text-rose-950 text-[10px] font-black">
                                Cuối bảng
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right font-black text-indigo-950 tabular-nums">
                        {isEditing ? (
                          <input
                            type="number"
                            value={editElo}
                            onChange={(e) => setEditElo(e.target.value)}
                            className="w-24 px-2 py-1.5 rounded-lg border border-indigo-300 bg-white text-right text-xs font-black"
                          />
                        ) : (
                          player.elo.toLocaleString('vi-VN')
                        )}
                      </td>

                      <td className="py-3 px-4 text-right font-extrabold text-amber-800 tabular-nums">
                        {isEditing ? (
                          <input
                            type="number"
                            value={editAccumulated}
                            onChange={(e) => setEditAccumulated(e.target.value)}
                            className="w-20 px-2 py-1.5 rounded-lg border border-amber-300 bg-white text-right text-xs font-black"
                          />
                        ) : (
                          (player.accumulated ?? 0).toLocaleString('vi-VN')
                        )}
                      </td>

                      <td className="py-3 px-4 text-right font-bold text-emerald-700 tabular-nums">
                        {isEditing ? (
                          <input
                            type="number"
                            value={editWeeklyPoints}
                            onChange={(e) => setEditWeeklyPoints(e.target.value)}
                            className="w-20 px-2 py-1.5 rounded-lg border border-indigo-300 bg-white text-right text-xs font-black"
                          />
                        ) : (
                          `+${player.weeklyPoints}`
                        )}
                      </td>

                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        {player.rankChange > 0 ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-black">
                            <TrendingUp className="w-3.5 h-3.5" />
                            <span>↑ {player.rankChange}</span>
                          </span>
                        ) : player.rankChange < 0 ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 font-black">
                            <TrendingDown className="w-3.5 h-3.5" />
                            <span>↓ {Math.abs(player.rankChange)}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-500 font-bold">
                            <Minus className="w-3 h-3" />
                            <span>—</span>
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-center font-bold text-slate-600 tabular-nums">
                        #{player.previousRank}
                      </td>

                      {isAdmin && (
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {isCurrentPhaseLocked ? (
                            <span className="text-[11px] font-bold text-slate-400">Đã khóa</span>
                          ) : isEditing ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isSubmitting}
                                onClick={() => handleSavePlayerEdit(player.id)}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[11px] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Save className="w-3 h-3" />
                                <span>Lưu</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingPlayerId(null)}
                                className="px-2 py-1 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-[11px] cursor-pointer"
                              >
                                Hủy
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex flex-wrap items-center justify-end gap-1">
                              <button
                                type="button"
                                disabled={isSubmitting}
                                onClick={() => runAdminAction('adjust_elo', { playerId: player.id, delta: 10 })}
                                className="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-black text-[10px] cursor-pointer"
                                title="Cộng +10 ELO"
                              >
                                +10 ELO
                              </button>
                              <button
                                type="button"
                                disabled={isSubmitting}
                                onClick={() => runAdminAction('adjust_elo', { playerId: player.id, delta: -10 })}
                                className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 font-black text-[10px] cursor-pointer"
                                title="Trừ -10 ELO"
                              >
                                -10 ELO
                              </button>
                              {activePhase === 'part2' && (
                                <>
                                  <button
                                    type="button"
                                    disabled={isSubmitting || player.rank === 1}
                                    onClick={() =>
                                      runAdminAction('adjust_manual_rank', {
                                        playerId: player.id,
                                        direction: 'up',
                                      })
                                    }
                                    className="p-1.5 rounded-lg bg-slate-100 hover:bg-indigo-100 text-slate-700 disabled:opacity-40 cursor-pointer"
                                    title="Tăng 1 bậc xếp hạng"
                                  >
                                    <ArrowUp className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isSubmitting || player.rank === displayedStandings.length}
                                    onClick={() =>
                                      runAdminAction('adjust_manual_rank', {
                                        playerId: player.id,
                                        direction: 'down',
                                      })
                                    }
                                    className="p-1.5 rounded-lg bg-slate-100 hover:bg-indigo-100 text-slate-700 disabled:opacity-40 cursor-pointer"
                                    title="Giảm 1 bậc xếp hạng"
                                  >
                                    <ArrowDown className="w-3 h-3" />
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => startEditingPlayer(player)}
                                className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-black text-[11px] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>Sửa</span>
                              </button>
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 5. ADMIN CONTROLS PANEL (ONLY WHEN VERIFIED GOOGLE EMAIL === doanminhquan247hvb@gmail.com) */}
      {isAdmin ? (
        <section className="rounded-3xl bg-gradient-to-br from-indigo-50 via-white to-emerald-50 border-2 border-indigo-200 p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900">
                  Bảng Điều Khiển Quản Trị Viên ({NUMBER_CHALLENGE_ADMIN_EMAIL})
                </h3>
                <p className="text-xs text-slate-600">
                  Mọi chỉnh sửa đều tự động lưu điểm trước/sau, thời gian và tài khoản thực hiện để có thể Khôi phục khi nhầm lẫn.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Tie-breaker Config */}
            <div className="p-4 rounded-2xl bg-white border border-indigo-100 space-y-2.5">
              <div className="text-xs font-black text-indigo-950">
                1. Quy tắc phân hạng phụ khi bằng điểm (Phần 2)
              </div>
              <select
                value={seasonState.part2.tieBreakerRule}
                disabled={isSubmitting}
                onChange={(e) =>
                  runAdminAction(
                    'set_tie_breaker',
                    { tieBreakerRule: e.target.value as TieBreakerRule },
                    'part2'
                  )
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
              >
                {(Object.keys(TIE_BREAKER_LABELS) as TieBreakerRule[]).map((rule) => (
                  <option key={rule} value={rule}>
                    {TIE_BREAKER_LABELS[rule]}
                  </option>
                ))}
              </select>
            </div>

            {/* Record Weekly Snapshot */}
            <div className="p-4 rounded-2xl bg-white border border-emerald-200 space-y-2.5">
              <div className="text-xs font-black text-emerald-950">
                2. Chốt lịch sử điểm &amp; ELO tuần mới (Phần 2)
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={snapshotDateInput}
                  onChange={(e) => setSnapshotDateInput(e.target.value)}
                  placeholder="VD: 15/01/2027"
                  className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold"
                />
                <button
                  type="button"
                  disabled={isSubmitting || seasonState.part2.locked}
                  onClick={() =>
                    runAdminAction(
                      'record_weekly_snapshot',
                      {
                        dateLabel: snapshotDateInput.trim() || new Date().toLocaleDateString('vi-VN'),
                        resetWeeklyPoints: resetWeeklyOnSnapshot,
                      },
                      'part2'
                    )
                  }
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Chốt Tuần</span>
                </button>
              </div>
              <label className="flex items-center gap-2 text-[11px] font-semibold text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={resetWeeklyOnSnapshot}
                  onChange={(e) => setResetWeeklyOnSnapshot(e.target.checked)}
                />
                <span>Đặt Weekly Points về 0 sau khi chốt tuần</span>
              </label>
            </div>

            {/* Confirm Part 2 End Date */}
            <div className="p-4 rounded-2xl bg-white border border-amber-200 space-y-2.5">
              <div className="text-xs font-black text-amber-950">
                3. Xác nhận ngày kết thúc Phần 2 (Không tự kết thúc)
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={endDateInput}
                  onChange={(e) => setEndDateInput(e.target.value)}
                  placeholder="VD: 15/08/2027"
                  className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold"
                />
                <button
                  type="button"
                  disabled={isSubmitting || !endDateInput.trim()}
                  onClick={() =>
                    runAdminAction(
                      'confirm_end_part2',
                      { endDateConfirmed: endDateInput.trim(), lockOnConfirm: lockOnEndConfirm },
                      'part2'
                    )
                  }
                  className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-black cursor-pointer"
                >
                  Xác nhận
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <label className="flex items-center gap-1.5 text-slate-600 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={lockOnEndConfirm}
                    onChange={(e) => setLockOnEndConfirm(e.target.checked)}
                  />
                  <span>Khóa bảng khi kết thúc</span>
                </label>
                {seasonState.part2.endDateConfirmed && (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() =>
                      runAdminAction('confirm_end_part2', { endDateConfirmed: null }, 'part2')
                    }
                    className="text-rose-700 font-bold hover:underline cursor-pointer"
                  >
                    Đặt lại Chưa xác định
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Manage 12 Teachers Panel */}
          {showManagePlayers && activePhase === 'part2' && (
            <div className="p-4 rounded-2xl bg-white border border-indigo-200 space-y-3">
              <div className="text-xs font-black text-indigo-950">
                Quản lý 12 vị trí thầy cô Mùa 3 – Phần 2
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {part2Standings.map((p, idx) => (
                  <div
                    key={p.id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-black text-slate-900 truncate">
                        #{idx + 1}: {p.name}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        <strong className="text-indigo-900">{p.elo.toLocaleString('vi-VN')} ELO</strong> • TL {p.accumulated ?? 0} • {p.subject || 'Môn học'}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={seasonState.part2.locked}
                      onClick={() => startEditingPlayer(p)}
                      className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-bold text-[11px] shrink-0 cursor-pointer"
                    >
                      Sửa điểm
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      ) : (
        <div className="rounded-3xl bg-slate-900 text-slate-200 p-5 border border-slate-700 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0" />
            <span>
              <strong>Chế độ Bảo mật Người chơi:</strong> Người chơi không thể tự chỉnh sửa Points, ELO hoặc thứ hạng. Chỉ tài khoản quản trị{' '}
              <code className="text-amber-300 font-bold">{NUMBER_CHALLENGE_ADMIN_EMAIL}</code> sau khi đăng nhập Google xác thực mới được chỉnh sửa.
            </span>
          </div>
        </div>
      )}

      {/* 6. LỊCH SỬ THỨ HẠNG TỪNG TUẦN & LỊCH SỬ CHỈNH SỬA QUẢN TRỊ (CÓ KHÔI PHỤC) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Weekly History */}
        <section className="rounded-3xl bg-white border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-indigo-600" />
              <span>Lịch Sử Thứ Hạng Theo Từng Tuần (Phần 2)</span>
            </h3>
            {seasonState.part2.weeklySnapshots.length > 0 && (
              <select
                value={activeWeeklySnapshot?.week || ''}
                onChange={(e) => setSelectedSnapshotWeek(Number(e.target.value))}
                className="px-2.5 py-1 rounded-lg border border-slate-300 text-xs font-bold bg-white"
              >
                {seasonState.part2.weeklySnapshots.map((s) => (
                  <option key={s.week} value={s.week}>
                    Tuần {s.week} ({s.dateLabel})
                  </option>
                ))}
              </select>
            )}
          </div>

          {!activeWeeklySnapshot ? (
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-500">
              Chưa có tuần nào được chốt lịch sử. Quản trị viên có thể bấm &quot;Chốt Tuần&quot; để lưu snapshot 12 thầy cô từng tuần.
            </div>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {activeWeeklySnapshot.standings.map((item) => (
                <div
                  key={item.id}
                  className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-black text-indigo-700 w-7">#{item.rank}</span>
                    <span className="font-bold text-slate-900 truncate">
                      {item.name}
                      {item.subject ? ` – ${item.subject}` : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 tabular-nums">
                    <span className="font-black text-indigo-950">{item.elo.toLocaleString('vi-VN')} ELO</span>
                    <span className="font-bold text-amber-800">TL {item.accumulated ?? 0}</span>
                    <span className="font-bold text-emerald-700">+{item.weeklyPoints}</span>
                    <span
                      className={`font-black ${
                        item.rankChange > 0
                          ? 'text-emerald-600'
                          : item.rankChange < 0
                          ? 'text-rose-600'
                          : 'text-slate-400'
                      }`}
                    >
                      {item.rankChange > 0
                        ? `↑${item.rankChange}`
                        : item.rankChange < 0
                        ? `↓${Math.abs(item.rankChange)}`
                        : '—'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Audit History & Restore */}
        <section className="rounded-3xl bg-white border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
          <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <History className="w-4 h-4 text-purple-600" />
            <span>Lịch Sử Chỉnh Sửa &amp; Khôi Phục Điểm / ELO</span>
          </h3>

          {seasonState.auditLogs.length === 0 ? (
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-500">
              Chưa có lịch sử chỉnh sửa nào được ghi nhận.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {seasonState.auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-black text-slate-900">{log.summary}</span>
                    {isAdmin && log.restoreSnapshot && (
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() =>
                          runAdminAction('restore_audit', { auditId: log.id }, log.part)
                        }
                        className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 font-black text-[11px] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Khôi phục trước sửa</span>
                      </button>
                    )}
                  </div>
                  {(log.beforeValue || log.afterValue) && (
                    <div className="text-[11px] text-slate-600 space-y-0.5">
                      {log.beforeValue && (
                        <div>
                          <span className="font-bold text-rose-700">Trước:</span> {log.beforeValue}
                        </div>
                      )}
                      {log.afterValue && (
                        <div>
                          <span className="font-bold text-emerald-700">Sau:</span> {log.afterValue}
                        </div>
                      )}
                    </div>
                  )}
                  <div className="text-[10px] text-slate-400 flex flex-wrap items-center justify-between gap-2">
                    <span>Tài khoản: {log.editorEmail}</span>
                    <span>{new Date(log.timestamp).toLocaleString('vi-VN')}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
