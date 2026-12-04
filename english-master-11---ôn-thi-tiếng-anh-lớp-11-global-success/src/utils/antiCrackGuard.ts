export const ANTI_CRACK_LOCK_KEY = 'em_anticrack_lock_v1';
export const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;

export interface AntiCrackLockState {
  locked: boolean;
  lockedAt: number;
  lockedUntil: number;
  reason: string;
  violationCount: number;
  resetApplied: boolean;
}

const CRACK_COMMAND_PATTERNS: RegExp[] = [
  /\bcrack(?:ed|ing|er)?\b/i,
  /\bkeygen\b/i,
  /\bbypass[\s_-]*(?:pro|license|auth|vip|lock|pay)?\b/i,
  /\bhack[\s_-]*(?:pro|elo|xu|coin|gold|admin|vip|app|license|key)\b/i,
  /^\/(?:crack|hack|bypass|keygen|cheat|unlockpro|mod)\b/i,
  /\bcheat[\s_-]*(?:code|elo|xu|coin|pro)\b/i,
  /\bunlock[\s_-]*(?:crack|all[\s_-]*pro|pro[\s_-]*free)\b/i,
  /\bserial[\s_-]*crack\b/i,
  /\bmod[\s_-]*apk\b/i,
  /\bpatch[\s_-]*(?:pro|vip|license|edu|eduction|meet)\b/i,
  /\bhack[\s_-]*(?:meet|edu|eduction|120)\b/i,
  /\bbypass[\s_-]*(?:meet|15p|timer|edu|eduction)\b/i,
];

export function detectCrackCommand(rawInput: string | null | undefined): string | null {
  const value = String(rawInput || '').trim();
  if (!value) return null;

  // Never false-positive on normal release codes like K1980, K1950, K1900, K1867, etc.
  if (/^K\d{4}(?:\.\d+)?(?:-beta)?$/i.test(value)) {
    return null;
  }

  for (const pattern of CRACK_COMMAND_PATTERNS) {
    if (pattern.test(value)) {
      return `Phát hiện lệnh crack/hack vi phạm bản quyền: "${value.slice(0, 60)}"`;
    }
  }
  return null;
}

export function getAntiCrackLockState(): AntiCrackLockState | null {
  try {
    const raw = localStorage.getItem(ANTI_CRACK_LOCK_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AntiCrackLockState;
    if (!parsed || !parsed.locked || typeof parsed.lockedUntil !== 'number') {
      return null;
    }
    if (Date.now() >= parsed.lockedUntil) {
      localStorage.removeItem(ANTI_CRACK_LOCK_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function resetAccountToDefaultOnViolation(): void {
  const now = Date.now();
  const defaultResetProfile = {
    id: 'student-demo-1',
    name: 'ADMIN',
    grade: 'Lớp 11 (THPT)',
    targetScore: 9.0,
    pairingCode: 'EM11-8629',
    createdAt: now,
    completedTestsCount: 0,
    totalStudyMinutes: 0,
    averageScore: 0,
    weakTopics: [],
    strongTopics: [],
    elo: 1200,
    goldCoins: 0,
    pythonChallengesCompleted: [],
    pythonTeachingCount: 0,
    mistakeCourseCompletedCount: 0,
    goldHistory: [
      {
        timestamp: now,
        amount: 0,
        reason: 'Reset toàn bộ tài khoản về mặc định (ELO 1200 • 0 xu) do vi phạm bản quyền / crack',
      },
    ],
    eloHistory: [
      {
        timestamp: now,
        oldElo: 1200,
        newElo: 1200,
        delta: 0,
        score: 0,
        examTitle: 'Reset mặc định vi phạm bản quyền (ADMIN)',
        tier: 'A2',
      },
    ],
  };

  const resetProState = {
    tier: 'thuong',
    planId: null,
    planName: 'English Master (Miễn phí)',
    amountVnd: 0,
    linkedBankName: '',
    linkedAccountNumber: '',
    linkedAccountHolder: '',
    transferReference: '',
    activatedAt: null,
  };

  try {
    localStorage.setItem('em11_student_profile', JSON.stringify(defaultResetProfile));
    localStorage.setItem('em11_exam_submissions', JSON.stringify([]));
    localStorage.removeItem('em11_remediation_plan');
    localStorage.removeItem('em11_used_question_fingerprints');
    localStorage.setItem('em_pro_owner_preview_normal_v1', '1');
    localStorage.setItem('em_pro_membership_v1', JSON.stringify(resetProState));

    window.dispatchEvent(new CustomEvent('em_profile_updated', { detail: defaultResetProfile }));
    window.dispatchEvent(new CustomEvent('em_pro_status_changed', { detail: resetProState }));
  } catch {
    // ignore storage limits
  }
}

export function triggerAntiCrackViolation(reason: string): AntiCrackLockState {
  const now = Date.now();
  let prevCount = 0;
  try {
    const existingRaw = localStorage.getItem(ANTI_CRACK_LOCK_KEY);
    if (existingRaw) {
      const existing = JSON.parse(existingRaw) as Partial<AntiCrackLockState>;
      prevCount = Number(existing?.violationCount || 0);
    }
  } catch {
    prevCount = 0;
  }

  const lockState: AntiCrackLockState = {
    locked: true,
    lockedAt: now,
    lockedUntil: now + FOURTEEN_DAYS_MS,
    reason: reason || 'Sử dụng lệnh mở crack / hack vi phạm bản quyền sở hữu hệ thống',
    violationCount: prevCount + 1,
    resetApplied: true,
  };

  resetAccountToDefaultOnViolation();

  try {
    localStorage.setItem(ANTI_CRACK_LOCK_KEY, JSON.stringify(lockState));
    window.dispatchEvent(new CustomEvent('em_anticrack_locked', { detail: lockState }));
  } catch {
    // ignore
  }

  return lockState;
}

export function checkIntegrityAndUrlForCrack(): AntiCrackLockState | null {
  const activeLock = getAntiCrackLockState();
  if (activeLock) return activeLock;

  if (typeof window === 'undefined') return null;

  // 1. Check URL query / hash for explicit crack commands
  try {
    const fullUrlPart = `${window.location.search || ''} ${window.location.hash || ''}`;
    const urlCrack = detectCrackCommand(fullUrlPart);
    if (urlCrack) {
      return triggerAntiCrackViolation(urlCrack);
    }
  } catch {
    // ignore
  }

  // 2. Check tampered Pro / Profile values in localStorage
  try {
    const rawPro = localStorage.getItem('em_pro_membership_v1');
    if (rawPro) {
      const parsedPro = JSON.parse(rawPro);
      const refCrack =
        detectCrackCommand(parsedPro?.transferReference) ||
        detectCrackCommand(parsedPro?.planName) ||
        detectCrackCommand(parsedPro?.linkedAccountHolder);
      if (refCrack) {
        return triggerAntiCrackViolation(refCrack);
      }
      if (
        parsedPro?.isOwnerPro === true &&
        String(parsedPro?.ownerEmail || '').trim().toLowerCase() !== 'doanminhquan247hvb@gmail.com'
      ) {
        return triggerAntiCrackViolation('Phát hiện giả mạo quyền sở hữu Pro trái phép');
      }
    }

    const rawProfile = localStorage.getItem('em11_student_profile');
    if (rawProfile) {
      const parsedProf = JSON.parse(rawProfile);
      if (typeof parsedProf?.elo === 'number' && (parsedProf.elo > 2600 || parsedProf.elo < 0)) {
        return triggerAntiCrackViolation('Phát hiện can thiệp/hack chỉ số ELO trái phép');
      }
      if (typeof parsedProf?.goldCoins === 'number' && parsedProf.goldCoins > 9999999) {
        return triggerAntiCrackViolation('Phát hiện can thiệp/hack số dư xu trái phép');
      }
    }
  } catch {
    // ignore JSON parse issues
  }

  return null;
}

export function installAntiCrackConsoleTraps(): void {
  if (typeof window === 'undefined') return;
  const w = window as unknown as Record<string, unknown>;
  const trapNames = ['crack', 'hackPro', 'bypassPro', 'keygen', 'hackElo', 'hackXu'];

  for (const fnName of trapNames) {
    if (typeof w[fnName] !== 'function') {
      w[fnName] = (arg?: string) => {
        const msg = `Phát hiện thực thi lệnh console "${fnName}(${arg ? String(arg) : ''})" để mở crack trái phép`;
        triggerAntiCrackViolation(msg);
        return 'VI PHẠM BẢN QUYỀN: TÀI KHOẢN BỊ KHÓA 14 NGÀY VÀ RESET VỀ MẶC ĐỊNH!';
      };
    }
  }
}
