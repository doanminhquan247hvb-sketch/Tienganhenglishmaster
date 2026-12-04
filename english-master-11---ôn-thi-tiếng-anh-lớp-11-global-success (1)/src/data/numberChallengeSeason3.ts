export type TieBreakerRule =
  | 'elo_desc'
  | 'weekly_desc'
  | 'prev_rank_asc'
  | 'manual_order';

export interface PlayerWeeklyHistoryItem {
  week: number;
  dateLabel: string;
  rank: number;
  previousRank: number;
  rankChange: number;
  points: number;
  elo: number;
  accumulated: number;
  weeklyPoints: number;
}

export interface SeasonPlayerEntry {
  id: string;
  slotNumber?: number;
  name: string;
  subject: string;
  points: number;
  elo: number;
  accumulated: number; // Điểm tích lũy
  weeklyPoints: number;
  rank: number;
  previousRank: number;
  rankChange: number; // previousRank - rank (>0: tăng hạng, <0: tụt hạng, 0: giữ nguyên)
  manualOrder: number;
  weeklyHistory?: PlayerWeeklyHistoryItem[];
}

export interface WeeklySnapshotStanding {
  id: string;
  name: string;
  subject: string;
  rank: number;
  previousRank: number;
  rankChange: number;
  points: number;
  elo: number;
  accumulated: number;
  weeklyPoints: number;
}

export interface WeeklySnapshot {
  week: number;
  dateLabel: string;
  recordedAt: string;
  recordedBy: string;
  standings: WeeklySnapshotStanding[];
}

export interface SeasonRestoreSnapshot {
  part1Standings: SeasonPlayerEntry[];
  part2Standings: SeasonPlayerEntry[];
  part1Locked: boolean;
  part2Locked: boolean;
  part2TieBreaker: TieBreakerRule;
  part2EndDateConfirmed: string | null;
  part2WeeklySnapshots: WeeklySnapshot[];
}

export interface SeasonAuditLogEntry {
  id: string;
  timestamp: string;
  editorEmail: string;
  part: 'part1' | 'part2';
  actionType:
    | 'edit_score'
    | 'adjust_elo'
    | 'adjust_rank'
    | 'manage_players'
    | 'tie_breaker'
    | 'lock_toggle'
    | 'record_week'
    | 'confirm_end_part2'
    | 'restore';
  summary: string;
  targetPlayerId?: string;
  targetPlayerName?: string;
  beforeValue?: string;
  afterValue?: string;
  restoreSnapshot?: SeasonRestoreSnapshot;
}

export interface NumberChallengeSeason3State {
  schemaVersion: number;
  seasonTitle: string;
  part1: {
    title: string;
    weekNumber: number;
    endDateIso: string;
    endDateLabel: string;
    status: 'ended_locked';
    locked: boolean;
    archivedAt: string;
    announcementTitle: string;
    announcementSummary: string;
    standings: SeasonPlayerEntry[];
  };
  part2: {
    title: string;
    playerSlotsCount: number;
    startDateIso: string;
    startDateLabel: string;
    minWeeks: number;
    minWeek30DateIso: string;
    minWeek30DateLabel: string;
    endDateConfirmed: string | null; // null = Chưa xác định; chỉ admin xác nhận
    locked: boolean;
    tieBreakerRule: TieBreakerRule;
    standings: SeasonPlayerEntry[];
    weeklySnapshots: WeeklySnapshot[];
  };
  auditLogs: SeasonAuditLogEntry[];
  updatedAt: string;
}

export const NUMBER_CHALLENGE_SCHEMA_VERSION = 6;
export const NUMBER_CHALLENGE_ADMIN_EMAIL = 'doanminhquan247hvb@gmail.com';
export const PART1_END_DATE_ISO = '2027-01-08';
export const PART1_END_DATE_LABEL = '08/01/2027';
export const PART1_WEEK_NUMBER = 825;
export const PART2_START_DATE_ISO = '2027-01-08';
export const PART2_START_DATE_LABEL = '08/01/2027';
export const PART2_MIN_WEEKS = 30;
export const PART2_MIN_WEEK30_DATE_ISO = '2027-08-06';
export const PART2_MIN_WEEK30_DATE_LABEL = '06/08/2027';
export const PART2_PLAYER_COUNT = 12;
export const CURRENT_OFFICIAL_WEEK = 11;
export const CURRENT_AIMING_ROUND = 11;
export const NEXT_TRANSITION_ROUND = 12;
export const CURRENT_ROUND_STAGE_LABEL = 'Đang ngắm Vòng 11 → đang chuyển sang Vòng 12';

export interface OfficialTeacherSlot {
  slotNumber: number;
  idKey: string;
  teacherName: string;
  subject: string;
}

export const OFFICIAL_12_TEACHERS: OfficialTeacherSlot[] = [
  { slotNumber: 1, idKey: 'co-thuy-tien', teacherName: 'Cô Thủy Tiên', subject: 'Công Nghệ Nông Nghiệp' },
  { slotNumber: 2, idKey: 'thay-tu', teacherName: 'Thầy Tú', subject: 'Thể dục 1' },
  { slotNumber: 3, idKey: 'co-nguon', teacherName: 'Cô Nguồn', subject: 'Tin học' },
  { slotNumber: 4, idKey: 'co-hien', teacherName: 'Cô Hiền', subject: 'Lịch Sử' },
  { slotNumber: 5, idKey: 'co-ngoc-yen', teacherName: 'Cô Ngọc Yến', subject: 'Toán học' },
  { slotNumber: 6, idKey: 'co-tuyet-nga', teacherName: 'Cô Tuyết Nga', subject: 'Tiếng Anh' },
  { slotNumber: 7, idKey: 'co-hon', teacherName: 'Cô Hờn', subject: 'Địa Lí' },
  { slotNumber: 8, idKey: 'thay-linh', teacherName: 'Thầy Linh', subject: 'Giáo Dục Quốc Phòng' },
  { slotNumber: 9, idKey: 'co-thi-xuyen', teacherName: 'Cô Thị Xuyến', subject: 'Ngữ Văn' },
  { slotNumber: 10, idKey: 'thay-that', teacherName: 'Thầy Thật', subject: 'Giám thị' },
  { slotNumber: 11, idKey: 'thay-toan', teacherName: 'Thầy Toàn', subject: 'Vật lí' },
  { slotNumber: 12, idKey: 'thay-dat', teacherName: 'Thầy Đạt', subject: 'Chuyên đề Địa Lí' },
];

export const TIE_BREAKER_LABELS: Record<TieBreakerRule, string> = {
  elo_desc: 'Ưu tiên Tích lũy cao hơn xếp trên (khi bằng ELO)',
  weekly_desc: 'Ưu tiên Điểm tuần (Weekly Points) cao hơn xếp trên',
  prev_rank_asc: 'Ưu tiên Thứ hạng kỳ trước cao hơn',
  manual_order: 'Ưu tiên Thứ tự điều chỉnh thủ công của Quản trị viên',
};

export function recomputeSeasonStandings(
  players: SeasonPlayerEntry[],
  tieBreakerRule: TieBreakerRule = 'elo_desc'
): SeasonPlayerEntry[] {
  const cloned = players.map((p, idx) => {
    const hasElo = Number.isFinite(Number(p.elo));
    const hasPoints = Number.isFinite(Number(p.points));
    const canonicalElo = hasElo
      ? Number(p.elo)
      : hasPoints
      ? Number(p.points)
      : 0;
    return {
      ...p,
      subject: p.subject || '',
      points: canonicalElo,
      elo: canonicalElo,
      accumulated: Number.isFinite(Number(p.accumulated)) ? Number(p.accumulated) : 0,
      weeklyPoints: Number.isFinite(Number(p.weeklyPoints)) ? Number(p.weeklyPoints) : 0,
      manualOrder: Number.isFinite(Number(p.manualOrder)) ? Number(p.manualOrder) : idx + 1,
      previousRank:
        Number.isFinite(Number(p.previousRank)) && Number(p.previousRank) >= 1
          ? Number(p.previousRank)
          : idx + 1,
    };
  });

  cloned.sort((a, b) => {
    if (b.elo !== a.elo) return b.elo - a.elo;

    if (tieBreakerRule === 'elo_desc') {
      if (b.accumulated !== a.accumulated) return b.accumulated - a.accumulated;
      if (b.weeklyPoints !== a.weeklyPoints) return b.weeklyPoints - a.weeklyPoints;
      return a.manualOrder - b.manualOrder;
    }

    if (tieBreakerRule === 'weekly_desc') {
      if (b.weeklyPoints !== a.weeklyPoints) return b.weeklyPoints - a.weeklyPoints;
      if (b.accumulated !== a.accumulated) return b.accumulated - a.accumulated;
      return a.manualOrder - b.manualOrder;
    }

    if (tieBreakerRule === 'prev_rank_asc') {
      if (a.previousRank !== b.previousRank) return a.previousRank - b.previousRank;
      if (b.accumulated !== a.accumulated) return b.accumulated - a.accumulated;
      return a.manualOrder - b.manualOrder;
    }

    // manual_order
    if (a.manualOrder !== b.manualOrder) return a.manualOrder - b.manualOrder;
    if (b.accumulated !== a.accumulated) return b.accumulated - a.accumulated;
    return b.weeklyPoints - a.weeklyPoints;
  });

  return cloned.map((p, index) => {
    const newRank = index + 1;
    const prevRank = p.previousRank || newRank;
    return {
      ...p,
      rank: newRank,
      previousRank: prevRank,
      rankChange: prevRank - newRank,
    };
  });
}

export interface Part2WeekProgressInfo {
  calendarWeeksElapsed: number;
  recordedWeeksCount: number;
  effectiveWeeks: number;
  aimingRound: number;
  nextRound: number;
  roundStageLabel: string;
  daysUntilStart: number;
  hasStartedByCalendar: boolean;
  hasReachedMin30Weeks: boolean;
  progressPercent: number;
  week30MilestoneDateLabel: string;
}

export function computePart2WeekProgress(
  startDateIso: string,
  weeklySnapshotsCount: number,
  nowMs: number = Date.now()
): Part2WeekProgressInfo {
  const startMs = Date.parse(`${startDateIso}T00:00:00Z`);
  const safeStartMs = Number.isFinite(startMs)
    ? startMs
    : Date.parse(`${PART2_START_DATE_ISO}T00:00:00Z`);
  const diffMs = nowMs - safeStartMs;
  const hasStartedByCalendar = diffMs >= 0;
  const daysUntilStart = hasStartedByCalendar
    ? 0
    : Math.max(0, Math.ceil(Math.abs(diffMs) / 86400000));
  const calendarWeeksElapsed = hasStartedByCalendar
    ? Math.floor(diffMs / (7 * 86400000)) + 1
    : CURRENT_OFFICIAL_WEEK;
  const effectiveWeeks = Math.max(
    CURRENT_OFFICIAL_WEEK,
    calendarWeeksElapsed,
    weeklySnapshotsCount
  );
  const aimingRound = Math.max(CURRENT_AIMING_ROUND, effectiveWeeks);
  const nextRound = aimingRound + 1;
  const roundStageLabel = `Đang ngắm Vòng ${aimingRound} → đang chuyển sang Vòng ${nextRound}`;
  const hasReachedMin30Weeks = effectiveWeeks >= PART2_MIN_WEEKS;
  const progressPercent = Math.min(
    100,
    Math.round((effectiveWeeks / PART2_MIN_WEEKS) * 100)
  );

  return {
    calendarWeeksElapsed,
    recordedWeeksCount: weeklySnapshotsCount,
    effectiveWeeks,
    aimingRound,
    nextRound,
    roundStageLabel,
    daysUntilStart,
    hasStartedByCalendar,
    hasReachedMin30Weeks,
    progressPercent,
    week30MilestoneDateLabel: PART2_MIN_WEEK30_DATE_LABEL,
  };
}

// Dữ liệu chính thức Mùa 3 – Phần 1 (Tuần 825) theo Thử thách số mùa ba.pptx (ELO = Points)
const DEFAULT_PART1_PLAYERS: SeasonPlayerEntry[] = recomputeSeasonStandings(
  [
    {
      id: 'p1-co-thuy-tien',
      slotNumber: 1,
      name: 'Cô Thủy Tiên',
      subject: 'Công Nghệ Nông Nghiệp',
      points: 2375,
      accumulated: 54,
      elo: 2375,
      weeklyPoints: 54,
      rank: 1,
      previousRank: 2,
      rankChange: 1,
      manualOrder: 1,
    },
    {
      id: 'p1-thay-tu',
      slotNumber: 2,
      name: 'Thầy Tú',
      subject: 'Thể dục 1',
      points: 2246,
      accumulated: 76,
      elo: 2246,
      weeklyPoints: 76,
      rank: 2,
      previousRank: 1,
      rankChange: -1,
      manualOrder: 2,
    },
    {
      id: 'p1-co-hon',
      slotNumber: 7,
      name: 'Cô Hờn',
      subject: 'Địa Lí',
      points: 1967,
      accumulated: 70,
      elo: 1967,
      weeklyPoints: 70,
      rank: 3,
      previousRank: 3,
      rankChange: 0,
      manualOrder: 3,
    },
    {
      id: 'p1-co-nguon',
      slotNumber: 3,
      name: 'Cô Nguồn',
      subject: 'Tin học',
      points: 1882,
      accumulated: 70,
      elo: 1882,
      weeklyPoints: 70,
      rank: 4,
      previousRank: 5,
      rankChange: 1,
      manualOrder: 4,
    },
    {
      id: 'p1-co-hien',
      slotNumber: 4,
      name: 'Cô Hiền',
      subject: 'Lịch Sử',
      points: 1801,
      accumulated: 53,
      elo: 1801,
      weeklyPoints: 53,
      rank: 5,
      previousRank: 4,
      rankChange: -1,
      manualOrder: 5,
    },
    {
      id: 'p1-co-ngoc-yen',
      slotNumber: 5,
      name: 'Cô Ngọc Yến',
      subject: 'Toán học',
      points: 1736,
      accumulated: 49,
      elo: 1736,
      weeklyPoints: 49,
      rank: 6,
      previousRank: 6,
      rankChange: 0,
      manualOrder: 6,
    },
    {
      id: 'p1-co-tuyet-nga',
      slotNumber: 6,
      name: 'Cô Tuyết Nga',
      subject: 'Tiếng Anh',
      points: 1693,
      accumulated: 52,
      elo: 1693,
      weeklyPoints: 52,
      rank: 7,
      previousRank: 9,
      rankChange: 2,
      manualOrder: 7,
    },
    {
      id: 'p1-thay-dat',
      slotNumber: 12,
      name: 'Thầy Đạt',
      subject: 'Chuyên đề Địa Lí',
      points: 1692,
      accumulated: 29,
      elo: 1692,
      weeklyPoints: 29,
      rank: 8,
      previousRank: 7,
      rankChange: -1,
      manualOrder: 8,
    },
    {
      id: 'p1-thay-linh',
      slotNumber: 8,
      name: 'Thầy Linh',
      subject: 'Giáo Dục Quốc Phòng',
      points: 1686,
      accumulated: 59,
      elo: 1686,
      weeklyPoints: 59,
      rank: 9,
      previousRank: 8,
      rankChange: -1,
      manualOrder: 9,
    },
    {
      id: 'p1-co-thi-xuyen',
      slotNumber: 9,
      name: 'Cô Thị Xuyến',
      subject: 'Ngữ Văn',
      points: 1669,
      accumulated: 62,
      elo: 1669,
      weeklyPoints: 62,
      rank: 10,
      previousRank: 10,
      rankChange: 0,
      manualOrder: 10,
    },
    {
      id: 'p1-thay-that',
      slotNumber: 10,
      name: 'Thầy Thật',
      subject: 'Giám thị',
      points: 1489,
      accumulated: 35,
      elo: 1489,
      weeklyPoints: 35,
      rank: 11,
      previousRank: 11,
      rankChange: 0,
      manualOrder: 11,
    },
    {
      id: 'p1-thay-toan',
      slotNumber: 11,
      name: 'Thầy Toàn',
      subject: 'Vật lí',
      points: 1476,
      accumulated: 30,
      elo: 1476,
      weeklyPoints: 30,
      rank: 12,
      previousRank: 12,
      rankChange: 0,
      manualOrder: 12,
    },
  ],
  'elo_desc'
);

// Mùa 3 – Phần 2: Cập nhật điểm & tính hạng chính thức theo bảng ảnh mới (Points ranks == ELO, Cumulative points == Tích lũy, Rank. No == Hạng trước)
const DEFAULT_PART2_PLAYERS: SeasonPlayerEntry[] = recomputeSeasonStandings(
  [
    {
      id: 'p2-co-thuy-tien',
      slotNumber: 1,
      name: 'Cô Thủy Tiên',
      subject: 'Công Nghệ Nông Nghiệp (Gn/Y)',
      points: 2467,
      elo: 2467,
      accumulated: 73,
      weeklyPoints: 73,
      rank: 1,
      previousRank: 1,
      rankChange: 0,
      manualOrder: 1,
      weeklyHistory: [],
    },
    {
      id: 'p2-thay-tu',
      slotNumber: 2,
      name: 'Thầy Tú',
      subject: 'Thể dục 1',
      points: 2214,
      elo: 2214,
      accumulated: 94,
      weeklyPoints: 94,
      rank: 2,
      previousRank: 2,
      rankChange: 0,
      manualOrder: 2,
      weeklyHistory: [],
    },
    {
      id: 'p2-co-hon',
      slotNumber: 7,
      name: 'Cô Hờn',
      subject: 'Địa Lí',
      points: 1965,
      elo: 1965,
      accumulated: 87,
      weeklyPoints: 87,
      rank: 3,
      previousRank: 3,
      rankChange: 0,
      manualOrder: 3,
      weeklyHistory: [],
    },
    {
      id: 'p2-co-tuyet-nga',
      slotNumber: 6,
      name: 'Cô Tuyết Nga',
      subject: 'Tiếng Anh',
      points: 1720,
      elo: 1720,
      accumulated: 86,
      weeklyPoints: 86,
      rank: 4,
      previousRank: 4,
      rankChange: 0,
      manualOrder: 4,
      weeklyHistory: [],
    },
    {
      id: 'p2-co-ngoc-yen',
      slotNumber: 5,
      name: 'Cô Ngọc Yến',
      subject: 'Toán học',
      points: 1712,
      elo: 1712,
      accumulated: 68,
      weeklyPoints: 68,
      rank: 5,
      previousRank: 5,
      rankChange: 0,
      manualOrder: 5,
      weeklyHistory: [],
    },
    {
      id: 'p2-co-hien',
      slotNumber: 4,
      name: 'Cô Hiền',
      subject: 'Lịch Sử',
      points: 1606,
      elo: 1606,
      accumulated: 76,
      weeklyPoints: 76,
      rank: 9,
      previousRank: 6,
      rankChange: -3,
      manualOrder: 6,
      weeklyHistory: [],
    },
    {
      id: 'p2-thay-linh',
      slotNumber: 8,
      name: 'Thầy Linh',
      subject: 'Giáo Dục Quốc Phòng (tên đường • L/Gy)',
      points: 1671,
      elo: 1671,
      accumulated: 65,
      weeklyPoints: 65,
      rank: 7,
      previousRank: 7,
      rankChange: 0,
      manualOrder: 7,
      weeklyHistory: [],
    },
    {
      id: 'p2-co-nguon',
      slotNumber: 3,
      name: 'Cô Nguồn',
      subject: 'Tin học',
      points: 1658,
      elo: 1658,
      accumulated: 41,
      weeklyPoints: 41,
      rank: 8,
      previousRank: 8,
      rankChange: 0,
      manualOrder: 8,
      weeklyHistory: [],
    },
    {
      id: 'p2-co-thi-xuyen',
      slotNumber: 9,
      name: 'Cô Thị Xuyến',
      subject: 'Ngữ Văn',
      points: 1532,
      elo: 1532,
      accumulated: 60,
      weeklyPoints: 60,
      rank: 10,
      previousRank: 9,
      rankChange: -1,
      manualOrder: 9,
      weeklyHistory: [],
    },
    {
      id: 'p2-thay-dat',
      slotNumber: 12,
      name: 'Thầy Đạt',
      subject: 'Chuyên đề Địa Lí',
      points: 1674,
      elo: 1674,
      accumulated: 69,
      weeklyPoints: 69,
      rank: 6,
      previousRank: 10,
      rankChange: 4,
      manualOrder: 10,
      weeklyHistory: [],
    },
    {
      id: 'p2-thay-that',
      slotNumber: 10,
      name: 'Thầy Thật',
      subject: 'Giám thị',
      points: 1420,
      elo: 1420,
      accumulated: 44,
      weeklyPoints: 44,
      rank: 11,
      previousRank: 11,
      rankChange: 0,
      manualOrder: 11,
      weeklyHistory: [],
    },
    {
      id: 'p2-thay-toan',
      slotNumber: 11,
      name: 'Thầy Toàn',
      subject: 'Vật lí',
      points: 1378,
      elo: 1378,
      accumulated: 38,
      weeklyPoints: 38,
      rank: 12,
      previousRank: 12,
      rankChange: 0,
      manualOrder: 12,
      weeklyHistory: [],
    },
  ],
  'elo_desc'
);

export const INITIAL_NUMBER_CHALLENGE_S3_STATE: NumberChallengeSeason3State = {
  schemaVersion: NUMBER_CHALLENGE_SCHEMA_VERSION,
  seasonTitle: 'Thử thách số – Mùa 3',
  part1: {
    title: 'Mùa 3 – Phần 1',
    weekNumber: PART1_WEEK_NUMBER,
    endDateIso: PART1_END_DATE_ISO,
    endDateLabel: PART1_END_DATE_LABEL,
    status: 'ended_locked',
    locked: true,
    archivedAt: '2027-01-08T00:00:00.000Z',
    announcementTitle: `THÔNG BÁO QUAN TRỌNG: KẾT THÚC MÙA 3 – PHẦN 1 (${PART1_END_DATE_LABEL})`,
    announcementSummary:
      `Chính thức kết thúc Mùa 3 – Phần 1 (Dữ liệu Tuần ${PART1_WEEK_NUMBER}) vào ngày ${PART1_END_DATE_LABEL}. Bảng xếp hạng chung cuộc của 12 thầy cô đã được khóa kết quả & lưu trữ độc lập (Cô Thủy Tiên – Công Nghệ Nông Nghiệp hạng 1 với 2.375 ELO / 54 Tích lũy), và bắt đầu bảng điểm mới cho Mùa 3 – Phần 2.`,
    standings: DEFAULT_PART1_PLAYERS,
  },
  part2: {
    title: 'Mùa 3 – Phần 2',
    playerSlotsCount: PART2_PLAYER_COUNT,
    startDateIso: PART2_START_DATE_ISO,
    startDateLabel: PART2_START_DATE_LABEL,
    minWeeks: PART2_MIN_WEEKS,
    minWeek30DateIso: PART2_MIN_WEEK30_DATE_ISO,
    minWeek30DateLabel: PART2_MIN_WEEK30_DATE_LABEL,
    endDateConfirmed: null,
    locked: false,
    tieBreakerRule: 'elo_desc',
    standings: DEFAULT_PART2_PLAYERS,
    weeklySnapshots: [
      {
        week: 1,
        dateLabel: '03/12/2026',
        recordedAt: '2026-12-03T13:40:00.000Z',
        recordedBy: NUMBER_CHALLENGE_ADMIN_EMAIL,
        standings: DEFAULT_PART2_PLAYERS.map((p) => ({
          id: p.id,
          name: p.name,
          subject: p.subject,
          rank: p.rank,
          previousRank: p.previousRank,
          rankChange: p.rankChange,
          points: p.points,
          elo: p.elo,
          accumulated: p.accumulated,
          weeklyPoints: p.weeklyPoints,
        })),
      },
    ],
  },
  auditLogs: [
    {
      id: 'audit-calc-s3-p2-image',
      timestamp: '2026-12-03T13:40:00.000Z',
      editorEmail: NUMBER_CHALLENGE_ADMIN_EMAIL,
      part: 'part2',
      actionType: 'record_week',
      summary:
        'Tính điểm & điền cột Rank cho Mùa 3 – Phần 2 từ bảng ảnh mới: Thầy Đạt tăng +4 lên #6 (1674 ELO), Cô Hiền #9 (-3), Cô Thị Xuyến #10 (-1), Cô Thủy Tiên #1 (2467 ELO).',
    },
    {
      id: 'audit-init-s3-p1-w825',
      timestamp: '2026-12-01T11:22:00.000Z',
      editorEmail: NUMBER_CHALLENGE_ADMIN_EMAIL,
      part: 'part1',
      actionType: 'lock_toggle',
      summary:
        'Chốt & lưu trữ Bảng xếp hạng chính thức Mùa 3 – Phần 1 (Tuần 825 • 12 thầy cô), khởi tạo bảng điểm mới Mùa 3 – Phần 2 (tối thiểu 30 tuần).',
    },
  ],
  updatedAt: '2026-12-03T13:40:00.000Z',
};
