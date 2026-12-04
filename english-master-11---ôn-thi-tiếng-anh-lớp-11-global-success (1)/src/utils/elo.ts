import { EloTier, EloChangeResult, CefrLevel } from '../types';

export const MAX_ELO = 2500;

export interface CefrScoreInterval {
  minScore: number;
  maxScore: number;
  minDelta: number;
  maxDelta: number;
  label: string;
}

export const CEFR_ELO_RANGES: Record<CefrLevel, string> = {
  B1: 'ELO < 1350',
  'B1+': 'ELO 1350 – 1550',
  B2: 'ELO 1550 – 1750',
  'B2+': 'ELO 1750 – 2000',
  C1: 'ELO 2000 – 2300',
  'C1+': 'ELO 2300 – 2500',
};

const C1_AND_PLUS_INTERVALS: CefrScoreInterval[] = [
  { minScore: 0, maxScore: 1.0, minDelta: -125, maxDelta: -110, label: '0–1' },
  { minScore: 1.0, maxScore: 2.0, minDelta: -114, maxDelta: -76, label: '1–2' },
  { minScore: 2.0, maxScore: 3.0, minDelta: -76, maxDelta: -56, label: '2–3' },
  { minScore: 3.0, maxScore: 4.0, minDelta: -56, maxDelta: -47, label: '3–4' },
  { minScore: 4.0, maxScore: 5.0, minDelta: -47, maxDelta: -27, label: '4–5' },
  { minScore: 5.0, maxScore: 6.0, minDelta: -27, maxDelta: -17, label: '5–6' },
  { minScore: 6.0, maxScore: 7.0, minDelta: -17, maxDelta: 0, label: '6–7' },
  { minScore: 7.0, maxScore: 8.0, minDelta: 0, maxDelta: 45, label: '7–8' },
  { minScore: 8.0, maxScore: 9.0, minDelta: 45, maxDelta: 95, label: '8–9' },
  { minScore: 9.0, maxScore: 10.0, minDelta: 95, maxDelta: 120, label: '9–10' },
];

export const CEFR_ELO_TABLES: Record<CefrLevel, CefrScoreInterval[]> = {
  B1: [
    { minScore: 0, maxScore: 1.0, minDelta: -90, maxDelta: -75, label: '0–1' },
    { minScore: 1.0, maxScore: 2.0, minDelta: -70, maxDelta: -60, label: '1–2' },
    { minScore: 2.0, maxScore: 3.0, minDelta: -55, maxDelta: -45, label: '2–3' },
    { minScore: 3.0, maxScore: 4.0, minDelta: -40, maxDelta: -30, label: '3–4' },
    { minScore: 4.0, maxScore: 5.0, minDelta: -25, maxDelta: -15, label: '4–5' },
    { minScore: 5.0, maxScore: 6.0, minDelta: -10, maxDelta: 5, label: '5–6' },
    { minScore: 6.0, maxScore: 7.0, minDelta: 10, maxDelta: 20, label: '6–7' },
    { minScore: 7.0, maxScore: 8.0, minDelta: 25, maxDelta: 35, label: '7–8' },
    { minScore: 8.0, maxScore: 9.0, minDelta: 40, maxDelta: 45, label: '8–9' },
    { minScore: 9.0, maxScore: 10.0, minDelta: 50, maxDelta: 55, label: '9–10' },
  ],
  'B1+': [
    { minScore: 0, maxScore: 1.0, minDelta: -100, maxDelta: -90, label: '0–1' },
    { minScore: 1.0, maxScore: 2.0, minDelta: -85, maxDelta: -75, label: '1–2' },
    { minScore: 2.0, maxScore: 3.0, minDelta: -70, maxDelta: -60, label: '2–3' },
    { minScore: 3.0, maxScore: 4.0, minDelta: -55, maxDelta: -45, label: '3–4' },
    { minScore: 4.0, maxScore: 5.0, minDelta: -40, maxDelta: -30, label: '4–5' },
    { minScore: 5.0, maxScore: 6.0, minDelta: -25, maxDelta: -10, label: '5–6' },
    { minScore: 6.0, maxScore: 7.0, minDelta: -5, maxDelta: 15, label: '6–7' },
    { minScore: 7.0, maxScore: 8.0, minDelta: 20, maxDelta: 35, label: '7–8' },
    { minScore: 8.0, maxScore: 9.0, minDelta: 40, maxDelta: 55, label: '8–9' },
    { minScore: 9.0, maxScore: 10.0, minDelta: 60, maxDelta: 65, label: '9–10' },
  ],
  B2: [
    { minScore: 0, maxScore: 1.0, minDelta: -110, maxDelta: -100, label: '0–1' },
    { minScore: 1.0, maxScore: 2.0, minDelta: -95, maxDelta: -85, label: '1–2' },
    { minScore: 2.0, maxScore: 3.0, minDelta: -80, maxDelta: -70, label: '2–3' },
    { minScore: 3.0, maxScore: 4.0, minDelta: -65, maxDelta: -55, label: '3–4' },
    { minScore: 4.0, maxScore: 5.0, minDelta: -50, maxDelta: -35, label: '4–5' },
    { minScore: 5.0, maxScore: 6.0, minDelta: -30, maxDelta: -15, label: '5–6' },
    { minScore: 6.0, maxScore: 7.0, minDelta: -10, maxDelta: 15, label: '6–7' },
    { minScore: 7.0, maxScore: 8.0, minDelta: 20, maxDelta: 40, label: '7–8' },
    { minScore: 8.0, maxScore: 9.0, minDelta: 45, maxDelta: 65, label: '8–9' },
    { minScore: 9.0, maxScore: 10.0, minDelta: 70, maxDelta: 75, label: '9–10' },
  ],
  'B2+': [
    { minScore: 0, maxScore: 1.0, minDelta: -120, maxDelta: -105, label: '0–1' },
    { minScore: 1.0, maxScore: 2.0, minDelta: -105, maxDelta: -85, label: '1–2' },
    { minScore: 2.0, maxScore: 3.0, minDelta: -85, maxDelta: -65, label: '2–3' },
    { minScore: 3.0, maxScore: 4.0, minDelta: -65, maxDelta: -50, label: '3–4' },
    { minScore: 4.0, maxScore: 5.0, minDelta: -50, maxDelta: -32, label: '4–5' },
    { minScore: 5.0, maxScore: 6.0, minDelta: -32, maxDelta: -18, label: '5–6' },
    { minScore: 6.0, maxScore: 7.0, minDelta: -18, maxDelta: 0, label: '6–7' },
    { minScore: 7.0, maxScore: 8.0, minDelta: 10, maxDelta: 42, label: '7–8' },
    { minScore: 8.0, maxScore: 9.0, minDelta: 42, maxDelta: 80, label: '8–9' },
    { minScore: 9.0, maxScore: 10.0, minDelta: 80, maxDelta: 95, label: '9–10' },
  ],
  C1: C1_AND_PLUS_INTERVALS,
  'C1+': C1_AND_PLUS_INTERVALS,
};

export function getEloTier(elo: number): EloTier {
  if (elo < 500) return 'A0';
  if (elo < 1000) return 'A1';
  if (elo < 1300) return 'A2';
  if (elo < 1500) return 'B1';
  if (elo < 1700) return 'B2';
  if (elo < 2000) return 'B2+';
  if (elo < 2300) return 'C1';
  return 'C1+';
}

export function getCefrLevelFromElo(elo: number): CefrLevel {
  if (elo < 1350) return 'B1';
  if (elo < 1550) return 'B1+';
  if (elo < 1750) return 'B2';
  if (elo < 2000) return 'B2+';
  if (elo < 2300) return 'C1';
  return 'C1+';
}

export function calculateCefrEloDelta(level: CefrLevel, score: number): number {
  const safeScore = Math.max(0, Math.min(10, score));
  const table = CEFR_ELO_TABLES[level] || CEFR_ELO_TABLES['C1'];

  const interval = table.find((row) => safeScore <= row.maxScore) || table[table.length - 1];

  if (interval.minDelta === interval.maxDelta) {
    return interval.minDelta;
  }

  const span = interval.maxScore - interval.minScore;
  if (span <= 0) return interval.minDelta;

  const ratio = Math.max(0, Math.min(1, (safeScore - interval.minScore) / span));
  const rawDelta = interval.minDelta + ratio * (interval.maxDelta - interval.minDelta);

  return Math.round(rawDelta);
}

export function getTierNameVi(tier: EloTier): string {
  switch (tier) {
    case 'A0':
      return 'A0 - Mới bắt đầu (Khởi điểm)';
    case 'A1':
      return 'A1 - Sơ cấp (Căn bản)';
    case 'A2':
      return 'A2 - Tiền trung cấp';
    case 'B1':
      return 'B1 - Trung cấp (Chuẩn THPT 11)';
    case 'B2':
      return 'B2 - Trung cấp nâng cao';
    case 'B2+':
      return 'B2+ - Thành thạo (1700–2000 ELO)';
    case 'C1':
      return 'C1 - Cao cấp (2000–2300 ELO)';
    case 'C1+':
      return 'C1+ - Đỉnh cao Huyền thoại (2300–2500 ELO)';
  }
}

export function getTierColor(tier: EloTier): {
  bg: string;
  text: string;
  border: string;
  badgeBg: string;
} {
  switch (tier) {
    case 'A0':
      return {
        bg: 'bg-slate-50',
        text: 'text-slate-700',
        border: 'border-slate-300',
        badgeBg: 'bg-slate-200 text-slate-800',
      };
    case 'A1':
      return {
        bg: 'bg-emerald-50',
        text: 'text-emerald-700',
        border: 'border-emerald-300',
        badgeBg: 'bg-emerald-100 text-emerald-800',
      };
    case 'A2':
      return {
        bg: 'bg-cyan-50',
        text: 'text-cyan-700',
        border: 'border-cyan-300',
        badgeBg: 'bg-cyan-100 text-cyan-800',
      };
    case 'B1':
      return {
        bg: 'bg-indigo-50',
        text: 'text-indigo-700',
        border: 'border-indigo-300',
        badgeBg: 'bg-indigo-100 text-indigo-800',
      };
    case 'B2':
      return {
        bg: 'bg-purple-50',
        text: 'text-purple-700',
        border: 'border-purple-300',
        badgeBg: 'bg-purple-100 text-purple-800',
      };
    case 'B2+':
      return {
        bg: 'bg-gradient-to-r from-amber-50 to-orange-50',
        text: 'text-amber-800',
        border: 'border-amber-400',
        badgeBg: 'bg-gradient-to-r from-amber-400 to-yellow-500 text-amber-950 font-black',
      };
    case 'C1':
      return {
        bg: 'bg-gradient-to-r from-rose-50 to-amber-50',
        text: 'text-rose-800',
        border: 'border-rose-400',
        badgeBg: 'bg-gradient-to-r from-rose-500 to-orange-500 text-white font-black',
      };
    case 'C1+':
      return {
        bg: 'bg-gradient-to-r from-fuchsia-50 via-amber-50 to-indigo-50',
        text: 'text-fuchsia-900',
        border: 'border-fuchsia-400',
        badgeBg: 'bg-gradient-to-r from-fuchsia-600 via-purple-600 to-amber-500 text-white font-black',
      };
  }
}

export function calculateEloChange(
  currentElo: number,
  score: number,
  explicitLevel?: CefrLevel
): EloChangeResult {
  const safeScore = Math.max(0, Math.min(10, score));
  const safeElo = Math.max(0, Math.min(MAX_ELO, currentElo));

  const level: CefrLevel = explicitLevel || getCefrLevelFromElo(safeElo);
  const delta = calculateCefrEloDelta(level, safeScore);

  const newElo = Math.max(0, Math.min(MAX_ELO, safeElo + delta));
  const oldTier = getEloTier(safeElo);
  const newTier = getEloTier(newElo);

  return {
    oldElo: safeElo,
    newElo,
    delta,
    oldTier,
    newTier,
    tierNameVi: getTierNameVi(newTier),
    score: safeScore,
  };
}
