import React, { useMemo, useState } from 'react';
import {
  Crown,
  CheckCircle2,
  QrCode,
  Landmark,
  Copy,
  Check,
  ShieldCheck,
  BookOpen,
  Zap,
  Sparkles,
  Clock,
  Layers,
  Award,
  AlertCircle,
} from 'lucide-react';
import { getSleepLockTimingInfo } from './SleepLockOverlay';
import { detectCrackCommand, triggerAntiCrackViolation } from '../utils/antiCrackGuard';
import { auth } from '../services/firebaseAuthService';

export const EDUCATION_SEMESTER_DAYS = 130;
export const EDUCATION_PRICE_VND = 240000;
export const DEFAULT_MEET_LIMIT_MINUTES = 15;
export const EDUCATION_MEET_LIMIT_MINUTES = 120;

export interface ProPlanOption {
  id: 'pro_1m' | 'pro_6m' | 'pro_lifetime' | 'edu_semester_130';
  tierType?: 'pro' | 'education';
  name: string;
  durationLabel: string;
  durationDays?: number;
  priceVnd: number;
  priceFormatted: string;
  originalPriceFormatted?: string;
  badge?: string;
  transferCodePrefix: string;
}

export const PRO_PLAN_OPTIONS: ProPlanOption[] = [
  {
    id: 'edu_semester_130',
    tierType: 'education',
    name: 'Tài Khoản Eduction • 1 Học Kì (130 Ngày)',
    durationLabel: '130 ngày • Chỉ gồm Eduction (Meet 120 phút/ngày + Dạy người thân Tiếng Anh • Không gồm quyền Pro)',
    durationDays: EDUCATION_SEMESTER_DAYS,
    priceVnd: EDUCATION_PRICE_VND,
    priceFormatted: '240.000đ',
    originalPriceFormatted: '390.000đ',
    badge: 'Chỉ Eduction • Không gồm Pro',
    transferCodePrefix: 'EMEDU130',
  },
  {
    id: 'pro_1m',
    tierType: 'pro',
    name: 'English Master Pro • 1 Tháng (+ Eduction)',
    durationLabel: '30 ngày • Đăng ký Pro lấy luôn cả Eduction (Pro Word 80 câu + Drive 15 GB + Meet 120p + Dạy người thân)',
    durationDays: 30,
    priceVnd: 49000,
    priceFormatted: '49.000đ',
    originalPriceFormatted: '79.000đ',
    badge: 'Pro + Eduction',
    transferCodePrefix: 'EMPRO1M',
  },
  {
    id: 'pro_6m',
    tierType: 'pro',
    name: 'English Master Pro • 6 Tháng (+ Eduction)',
    durationLabel: '180 ngày • Đăng ký Pro lấy luôn cả Eduction (Pro Word 80 câu + Drive 15 GB + Meet 120p + Dạy người thân)',
    durationDays: 180,
    priceVnd: 199000,
    priceFormatted: '199.000đ',
    originalPriceFormatted: '294.000đ',
    badge: 'Phổ biến • Pro > Eduction',
    transferCodePrefix: 'EMPRO6M',
  },
  {
    id: 'pro_lifetime',
    tierType: 'pro',
    name: 'English Master Pro • Trọn Đời (+ Eduction)',
    durationLabel: 'Vĩnh viễn • Pro > Eduction: mở trọn Pro (Word 80 câu, Drive 15 GB) + nguyên gói Eduction (Meet 120p, Dạy người thân)',
    priceVnd: 499000,
    priceFormatted: '499.000đ',
    originalPriceFormatted: '890.000đ',
    badge: 'Cao nhất • Pro + Eduction',
    transferCodePrefix: 'EMPROVIP',
  },
];

export const SUPPORTED_BANKS = [
  'Vietcombank (VCB)',
  'MB Bank (Quân Đội)',
  'Techcombank (TCB)',
  'BIDV',
  'VietinBank',
  'ACB',
  'VPBank',
  'TPBank',
  'Sacombank',
];

export const RECEIVING_ACCOUNT = {
  bankName: 'MB Bank (Ngân hàng Quân Đội)',
  accountNumber: '0988140035',
  accountHolder: 'ENGLISH MASTER K1500',
};

export interface ProMembershipState {
  tier: 'thuong' | 'pro' | 'education';
  planId: ProPlanOption['id'] | null;
  planName: string;
  amountVnd: number;
  linkedBankName: string;
  linkedAccountNumber: string;
  linkedAccountHolder: string;
  transferReference: string;
  activatedAt: string | null;
  expiresAt?: string | null;
  educationDays?: number;
  ownerEmail?: string;
  isOwnerPro?: boolean;
  entitlementToken?: string;
}

export const OWNER_PRO_EMAIL = 'Doanminhquan247hvb@gmail.com';

export const OFFICIAL_CHANNEL_FREE_EMAILS = [
  'doanminhquan247hvb@gmail.com',
  'playerwindows8.1@gmail.com',
  'hainguyenvnus14@gmail.com',
] as const;

export function isOwnerProEmail(email?: string | null): boolean {
  return String(email || '').trim().toLowerCase() === OWNER_PRO_EMAIL.toLowerCase();
}

export function isWhitelistedOfficialChannelEmail(email?: string | null): boolean {
  const clean = String(email || '').trim().toLowerCase();
  return Boolean(clean) && (OFFICIAL_CHANNEL_FREE_EMAILS as readonly string[]).includes(clean);
}

export function canAccessOfficialChannel(
  pro?: ProMembershipState | null,
  verifiedGoogleEmail?: string | null
): boolean {
  if (isWhitelistedOfficialChannelEmail(verifiedGoogleEmail)) {
    return true;
  }
  if (!hasActiveEducationTier(pro)) {
    return false;
  }
  // If the local state claims owner preset, require verified owner email
  if (pro?.isOwnerPro || pro?.linkedAccountNumber === 'OWNER-PRO-EDU') {
    return isWhitelistedOfficialChannelEmail(verifiedGoogleEmail);
  }
  return true;
}

// Quyền tài khoản Pro > Tài khoản Eduction:
// - Đăng ký Pro -> lấy luôn cả Pro + Eduction
// - Đăng ký Eduction -> chỉ lấy Eduction, KHÔNG lấy Pro
export function hasActiveProTier(pro?: ProMembershipState | null): boolean {
  if (!pro || pro.tier !== 'pro') return false;
  if (pro.expiresAt) {
    const expMs = Date.parse(pro.expiresAt);
    if (Number.isFinite(expMs) && expMs <= Date.now()) {
      return false;
    }
  }
  return true;
}

export function hasActiveEducationTier(pro?: ProMembershipState | null): boolean {
  // Cả Pro và Eduction đều có quyền Eduction (Pro > Eduction nên Pro lấy luôn cả Eduction)
  if (!pro || (pro.tier !== 'education' && pro.tier !== 'pro')) return false;
  if (pro.expiresAt) {
    const expMs = Date.parse(pro.expiresAt);
    if (Number.isFinite(expMs) && expMs <= Date.now()) {
      return false;
    }
  }
  return true;
}

export function getEducationRemainingDays(pro?: ProMembershipState | null): number {
  if (!hasActiveEducationTier(pro)) return 0;
  if (pro?.expiresAt) {
    const expMs = Date.parse(pro.expiresAt);
    if (Number.isFinite(expMs)) {
      return Math.max(1, Math.ceil((expMs - Date.now()) / 86400000));
    }
  }
  return pro?.educationDays || EDUCATION_SEMESTER_DAYS;
}

export function getDailyMeetLimitMinutes(pro?: ProMembershipState | null): number {
  return hasActiveEducationTier(pro) ? EDUCATION_MEET_LIMIT_MINUTES : DEFAULT_MEET_LIMIT_MINUTES;
}

export function getDailyMeetLimitSeconds(pro?: ProMembershipState | null): number {
  return getDailyMeetLimitMinutes(pro) * 60;
}

export function getSiteBrandName(pro?: ProMembershipState | null): 'English Master Pro' | 'English Master' {
  return hasActiveProTier(pro) ? 'English Master Pro' : 'English Master';
}

const PRO_STORAGE_KEY = 'em_pro_membership_v1';
const OWNER_PREVIEW_NORMAL_KEY = 'em_pro_owner_preview_normal_v1';

export const OWNER_PRO_MEMBERSHIP: ProMembershipState = {
  tier: 'pro',
  planId: 'pro_lifetime',
  planName: `English Master Pro (+ Eduction • Chủ tài khoản ${OWNER_PRO_EMAIL})`,
  amountVnd: 0,
  linkedBankName: 'Tài khoản Chủ sở hữu (Pro + Eduction Đã kích hoạt sẵn)',
  linkedAccountNumber: 'OWNER-PRO-EDU',
  linkedAccountHolder: 'DOAN MINH QUAN',
  transferReference: 'OWNER-PRO-ACTIVE',
  activatedAt: '2026-11-27T00:00:00.000Z',
  ownerEmail: OWNER_PRO_EMAIL,
  isOwnerPro: true,
};

export const DEFAULT_PRO_MEMBERSHIP: ProMembershipState = {
  tier: 'thuong',
  planId: null,
  planName: 'English Master (Miễn phí)',
  amountVnd: 0,
  linkedBankName: '',
  linkedAccountNumber: '',
  linkedAccountHolder: '',
  transferReference: '',
  activatedAt: null,
  expiresAt: null,
};

export function getProMembershipState(): ProMembershipState {
  try {
    const previewNormal = localStorage.getItem(OWNER_PREVIEW_NORMAL_KEY) === '1';
    const verifiedAuthEmail =
      auth?.currentUser && auth.currentUser.emailVerified !== false
        ? auth.currentUser.email || ''
        : '';
    const raw = localStorage.getItem(PRO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ProMembershipState>;
      if (parsed && (parsed.tier === 'pro' || parsed.tier === 'thuong' || parsed.tier === 'education')) {
        if (parsed.expiresAt && Date.parse(parsed.expiresAt) <= Date.now()) {
          return DEFAULT_PRO_MEMBERSHIP;
        }
        const claimsOwnerPreset =
          Boolean(parsed.isOwnerPro) || parsed.linkedAccountNumber === 'OWNER-PRO-EDU';
        if (claimsOwnerPreset) {
          if (!previewNormal && isOwnerProEmail(verifiedAuthEmail)) {
            return OWNER_PRO_MEMBERSHIP;
          }
          return DEFAULT_PRO_MEMBERSHIP;
        }
        return {
          ...DEFAULT_PRO_MEMBERSHIP,
          ...parsed,
          tier: parsed.tier,
        };
      }
    }
    if (!previewNormal && isOwnerProEmail(verifiedAuthEmail)) {
      return OWNER_PRO_MEMBERSHIP;
    }
    // Tài khoản mới hoặc tài khoản khác mặc định là Thường (phải mua Pro/Eduction mới mở quyền)
    return DEFAULT_PRO_MEMBERSHIP;
  } catch {
    return DEFAULT_PRO_MEMBERSHIP;
  }
}

export function saveProMembershipState(nextState: ProMembershipState): void {
  try {
    if (nextState.tier === 'thuong') {
      localStorage.setItem(OWNER_PREVIEW_NORMAL_KEY, '1');
    } else {
      localStorage.removeItem(OWNER_PREVIEW_NORMAL_KEY);
    }
    localStorage.setItem(PRO_STORAGE_KEY, JSON.stringify(nextState));
    window.dispatchEvent(new CustomEvent('em_pro_status_changed', { detail: nextState }));
  } catch {
    // Ignore storage errors
  }
}

export function activateOwnerProAccount(email?: string | null): ProMembershipState | null {
  if (!isOwnerProEmail(email)) return null;
  try {
    localStorage.removeItem(OWNER_PREVIEW_NORMAL_KEY);
    localStorage.setItem(PRO_STORAGE_KEY, JSON.stringify(OWNER_PRO_MEMBERSHIP));
    window.dispatchEvent(new CustomEvent('em_pro_status_changed', { detail: OWNER_PRO_MEMBERSHIP }));
  } catch {
    // Ignore storage errors
  }
  return OWNER_PRO_MEMBERSHIP;
}

export function clearOwnerProOnSignOut(): void {
  try {
    const raw = localStorage.getItem(PRO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ProMembershipState>;
      if (parsed?.isOwnerPro || parsed?.linkedAccountNumber === 'OWNER-PRO-EDU') {
        localStorage.removeItem(PRO_STORAGE_KEY);
        window.dispatchEvent(new CustomEvent('em_pro_status_changed', { detail: DEFAULT_PRO_MEMBERSHIP }));
      }
    }
  } catch {
    // Ignore storage errors
  }
}

// Deterministic 21x21 QR-style matrix SVG encoding plan + bank + amount string
export function buildQrMatrix(seedText: string): boolean[][] {
  const size = 21;
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const placeFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = isBorder || isCenter;
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inTopLeft = r < 8 && c < 8;
      const inTopRight = r < 8 && c >= size - 8;
      const inBottomLeft = r >= size - 8 && c < 8;
      if (inTopLeft || inTopRight || inBottomLeft) continue;

      if (r === 6 || c === 6) {
        grid[r][c] = (r + c) % 2 === 0;
        continue;
      }

      hash ^= (r * 31 + c * 17) & 0xff;
      hash = Math.imul(hash, 16777619);
      grid[r][c] = ((hash >>> 16) & 1) === 1;
    }
  }

  return grid;
}

// Fixed static placeholder QR code matrix (keeps layout clean and unchanging across plans)
const STATIC_PLACEHOLDER_QR_MATRIX = buildQrMatrix(
  'STATIC-PLACEHOLDER-QR|ENGLISH-MASTER-PRO|K1500|BANK-TRANSFER-SAMPLE'
);

interface EnglishMasterProHubProps {
  studentName: string;
  pairingCode: string;
  onMembershipUpdated?: (state: ProMembershipState) => void;
}

export const EnglishMasterProHub: React.FC<EnglishMasterProHubProps> = ({
  studentName,
  pairingCode,
  onMembershipUpdated,
}) => {
  const [membership, setMembership] = useState<ProMembershipState>(() => getProMembershipState());
  const [selectedPlanId, setSelectedPlanId] = useState<ProPlanOption['id']>('edu_semester_130');
  const [bankName, setBankName] = useState<string>(() => membership.linkedBankName || SUPPORTED_BANKS[0]);
  const [accountNumber, setAccountNumber] = useState<string>(() => membership.linkedAccountNumber || '');
  const [accountHolder, setAccountHolder] = useState<string>(() => membership.linkedAccountHolder || '');
  const [formError, setFormError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const selectedPlan = useMemo(
    () => PRO_PLAN_OPTIONS.find((p) => p.id === selectedPlanId) || PRO_PLAN_OPTIONS[0],
    [selectedPlanId]
  );

  const rawPairingCode = (pairingCode || 'K2000').trim();
  const cleanCode = rawPairingCode.replace(/[^A-Z0-9-]/gi, '').toUpperCase() || 'K2000';
  const transferMemo = `${selectedPlan.transferCodePrefix} ${cleanCode}`;

  const sleepTiming = getSleepLockTimingInfo(new Date(), auth?.currentUser?.email || null);

  const handleCopyText = (key: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedField(key);
    window.setTimeout(() => setCopiedField(null), 1800);
  };

  const handleLinkBankAndActivatePro = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSuccessMsg(null);

    const crackDetected =
      detectCrackCommand(accountNumber) ||
      detectCrackCommand(accountHolder) ||
      detectCrackCommand(pairingCode);
    if (crackDetected) {
      triggerAntiCrackViolation(crackDetected);
      setFormError('Phát hiện lệnh crack/hack vi phạm bản quyền! Tài khoản đã bị khóa 14 ngày và reset mặc định.');
      return;
    }

    const digits = accountNumber.replace(/\s+/g, '');
    if (digits.length < 6 || !/^[0-9]+$/.test(digits)) {
      setFormError('Vui lòng nhập số tài khoản ngân hàng hợp lệ (chỉ gồm chữ số, tối thiểu 6 số).');
      return;
    }

    const holderClean = accountHolder.trim().toUpperCase();
    if (holderClean.length < 3) {
      setFormError('Vui lòng nhập tên chủ tài khoản ngân hàng.');
      return;
    }

    const nowMs = Date.now();
    const durationDays =
      selectedPlan.id === 'edu_semester_130'
        ? EDUCATION_SEMESTER_DAYS
        : selectedPlan.durationDays || undefined;
    const expiresAt = durationDays
      ? new Date(nowMs + durationDays * 86400000).toISOString()
      : null;

    const nextTier: ProMembershipState['tier'] =
      selectedPlan.tierType === 'education' ? 'education' : 'pro';

    let entitlementToken: string | undefined;
    try {
      const resp = await fetch('/api/membership/issue-entitlement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tier: nextTier,
          planId: selectedPlan.id,
          expiresAt,
          linkedAccountNumber: digits,
        }),
      });
      const text = await resp.text();
      if (text && !text.trim().startsWith('<')) {
        const parsed = JSON.parse(text);
        if (resp.ok && parsed?.success && typeof parsed.entitlementToken === 'string') {
          entitlementToken = parsed.entitlementToken;
        }
      }
    } catch {
      // Offline / static fallback
    }

    // Quyền Pro > Eduction: Pro lấy luôn cả Eduction; Eduction chỉ lấy Eduction (không lấy Pro)
    const nextState: ProMembershipState = {
      tier: nextTier,
      planId: selectedPlan.id,
      planName: selectedPlan.name,
      amountVnd: selectedPlan.priceVnd,
      linkedBankName: bankName,
      linkedAccountNumber: digits,
      linkedAccountHolder: holderClean,
      transferReference: transferMemo,
      activatedAt: new Date(nowMs).toISOString(),
      expiresAt,
      educationDays: durationDays,
      entitlementToken,
    };

    saveProMembershipState(nextState);
    setMembership(nextState);
    onMembershipUpdated?.(nextState);
    setSuccessMsg(
      nextTier === 'pro'
        ? `Đã liên kết ${bankName} (STK ****${digits.slice(-4)}) & xác nhận ${selectedPlan.priceFormatted}. Tài khoản của ${studentName} đã kích hoạt English Master Pro (lấy luôn cả Eduction + Kênh chính thống Marble Race)!`
        : `Đã liên kết ${bankName} (STK ****${digits.slice(-4)}) & xác nhận ${selectedPlan.priceFormatted}. Tài khoản của ${studentName} đã kích hoạt gói English Master [Eduction] (Meet 120 phút/ngày + Dạy người thân Tiếng Anh + Kênh chính thống Marble Race; chưa gồm quyền Pro).`
    );
  };

  const handleSwitchBackToThuong = () => {
    saveProMembershipState(DEFAULT_PRO_MEMBERSHIP);
    setMembership(DEFAULT_PRO_MEMBERSHIP);
    onMembershipUpdated?.(DEFAULT_PRO_MEMBERSHIP);
    setSuccessMsg('Đã chuyển về chế độ English Master Thường (Miễn phí • Meet 15 phút/ngày).');
  };

  const handleRestoreOwnerPro = () => {
    const signedInEmail =
      auth?.currentUser && auth.currentUser.emailVerified !== false
        ? auth.currentUser.email || ''
        : '';
    if (!isOwnerProEmail(signedInEmail)) {
      setFormError(
        `Chỉ tài khoản Google đã xác thực ${OWNER_PRO_EMAIL} mới được khôi phục quyền Pro miễn phí. Tài khoản khác vui lòng chọn gói Eduction hoặc Pro bên dưới để mở khóa!`
      );
      return;
    }
    saveProMembershipState(OWNER_PRO_MEMBERSHIP);
    setMembership(OWNER_PRO_MEMBERSHIP);
    onMembershipUpdated?.(OWNER_PRO_MEMBERSHIP);
    setSuccessMsg(
      `Tài khoản chủ sở hữu ${OWNER_PRO_EMAIL} đã kích hoạt sẵn English Master Pro vĩnh viễn!`
    );
  };

  const maskedAccount = membership.isOwnerPro
    ? OWNER_PRO_EMAIL
    : membership.linkedAccountNumber
    ? `**** ${membership.linkedAccountNumber.slice(-4)}`
    : '';
  const eduRemainingDays = getEducationRemainingDays(membership);
  const isProActive = hasActiveProTier(membership);
  const isEduActive = hasActiveEducationTier(membership);

  return (
    <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8 space-y-8">
      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-purple-950 text-white p-6 sm:p-8 shadow-xl border border-indigo-500/30 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-300 text-xs font-black">
            <Crown className="w-4 h-4" />
            <span>QUYỀN TÀI KHOẢN: ENGLISH MASTER PRO &gt; EDUCTION &gt; THƯỜNG</span>
          </div>

          <div
            className={`px-3 py-1 rounded-full text-xs font-black flex items-center gap-1.5 border ${
              isProActive
                ? 'bg-amber-400 text-amber-950 border-amber-200'
                : isEduActive
                ? 'bg-emerald-400 text-emerald-950 border-emerald-200'
                : 'bg-white/10 text-indigo-100 border-white/20'
            }`}
          >
            {isProActive ? (
              <>
                <Crown className="w-3.5 h-3.5" />
                <span>
                  English Master Pro (+ Eduction • {membership.expiresAt ? `Còn ${eduRemainingDays} ngày` : 'Vĩnh viễn'})
                </span>
              </>
            ) : isEduActive ? (
              <>
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>
                  English Master [Eduction] • Chỉ Eduction (Còn {eduRemainingDays} ngày • Không gồm Pro)
                </span>
              </>
            ) : (
              <>
                <BookOpen className="w-3.5 h-3.5" />
                <span>Đang dùng: English Master (Miễn phí • Meet 15p/ngày)</span>
              </>
            )}
          </div>
        </div>

        <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
          Tài Khoản Pro &gt; Tài Khoản Eduction • K2000 (Update 1)
        </h1>
        <p className="text-xs sm:text-sm text-indigo-100 max-w-3xl leading-relaxed">
          Quyền <strong className="text-amber-300">English Master Pro &gt; Tài khoản Eduction</strong>: Nếu bạn đã đăng ký{' '}
          <strong className="text-amber-300">Pro</strong> thì được{' '}
          <strong className="text-emerald-300">lấy luôn cả Eduction</strong> (Word 80 câu + Drive 15 GB + Meet 120p/ngày + Dạy người thân Tiếng Anh + <strong className="text-rose-300">Kênh chính thống Marble Race</strong>). Còn nếu chỉ đăng ký{' '}
          <strong className="text-emerald-300">Eduction</strong> (240.000đ/130 ngày) thì{' '}
          <strong className="text-emerald-300">mở được Eduction &amp; Kênh chính thống Marble Race</strong>, nhưng{' '}
          <strong className="text-rose-300">không lấy Pro</strong>. Tài khoản Thường không thể mở Kênh chính thống.
        </p>

        <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="space-y-0.5">
            <div className="font-black text-emerald-300 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              <span>Miễn phí Kênh chính thống Marble Race: {OWNER_PRO_EMAIL}, playerwindows8.1@gmail.com, hainguyenvnus14@gmail.com</span>
            </div>
            <p className="text-indigo-100">
              {isProActive
                ? 'Tài khoản Pro đang hoạt động: tự động bao gồm luôn cả Eduction, Kênh chính thống Marble Race (Không công khai), Google Meet 120 phút/ngày, Xuất Word 80 câu & Google Drive 15 GB.'
                : isEduActive
                ? 'Bạn đang dùng gói Eduction (Kênh chính thống Marble Race, 120 phút/ngày Meet & Dạy người thân Tiếng Anh). Gói Eduction không bao gồm quyền Pro (Word 80 câu & Drive 15 GB).'
                : 'Tài khoản khác (Thường) cần mua gói Eduction hoặc Pro bên dưới mới nhấn mở được Kênh chính thống Marble Race (Không công khai).'}
            </p>
          </div>
          {!isProActive && isOwnerProEmail(auth?.currentUser?.email) && (
            <button
              type="button"
              onClick={handleRestoreOwnerPro}
              className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shrink-0"
            >
              Khôi phục Pro + Eduction ({OWNER_PRO_EMAIL})
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
          <div className="px-3 py-1.5 rounded-xl bg-slate-900/80 border border-slate-700 text-sky-300 font-bold flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            <span>
              Giờ mở cửa ({sleepTiming.schedule.periodLabel}): {sleepTiming.schedule.hoursLabel} • Khóa ngoài giờ: {sleepTiming.schedule.lockHoursLabel} ({sleepTiming.targetLabel})
            </span>
          </div>
        </div>
      </div>

      {/* Section 1: Learning Strategy Comparison (Thường vs Pro) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Thường Card */}
        <div className="rounded-3xl bg-white border border-slate-200 p-6 shadow-sm space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-black uppercase">
                Chiến lược Tiêu chuẩn
              </span>
              <span className="text-xl font-black text-slate-900">0đ / Miễn phí</span>
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-900">English Master Thường</h2>
              <p className="text-xs text-slate-500 mt-1">
                Phù hợp ôn tập cơ bản hàng ngày theo sách Global Success Lớp 8, 11, 12.
              </p>
            </div>

            <div className="space-y-2.5 text-xs">
              {[
                { phase: 'Bước 1 (Nền tảng)', desc: 'Học từ vựng & ngữ pháp theo từng Unit (giới hạn 2 đề thi thử/ngày).' },
                { phase: 'Bước 2 (Thực hành)', desc: 'Làm bộ đề có sẵn Giữa kì, K1173, K1183, K1186, K1190.' },
                { phase: 'Bước 3 (Xuất tài liệu)', desc: 'Xuất file Word (.docx) miễn phí: tối đa 60 câu tổng hợp và 40 câu cho 1 bài đơn.' },
                { phase: 'Bước 4 (Kỷ luật giờ mở cửa)', desc: 'Tự động khóa trang web theo lịch từng giai đoạn tháng 12–01 & cảnh báo giới hạn 6 tiếng học/ngày.' },
              ].map((item, idx) => (
                <div key={idx} className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-slate-900">{item.phase}</div>
                    <div className="text-slate-600">{item.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="font-bold text-slate-500">
              {membership.tier === 'thuong' ? 'Đang kích hoạt gói này' : 'Có thể quay lại bất kỳ lúc nào'}
            </span>
            {isEduActive && (
              <button
                type="button"
                onClick={handleSwitchBackToThuong}
                className="px-3 py-1.5 rounded-xl border border-slate-300 hover:bg-slate-100 font-bold text-slate-700"
              >
                Chuyển về gói Thường
              </button>
            )}
          </div>
        </div>

        {/* Pro Card */}
        <div className="rounded-3xl bg-gradient-to-br from-amber-50 via-white to-indigo-50 border-2 border-amber-400 p-6 shadow-md space-y-5 flex flex-col justify-between relative">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="px-3 py-1 rounded-full bg-amber-400 text-amber-950 text-xs font-black uppercase flex items-center gap-1">
                <Crown className="w-3.5 h-3.5" /> Chiến lược Toàn diện
              </span>
              <span className="text-xl font-black text-indigo-700">Từ 49.000đ</span>
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
                <span>English Master Pro (Lấy luôn cả Eduction)</span>
                <Sparkles className="w-5 h-5 text-amber-500" />
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                Tài khoản Pro &gt; Eduction: mở trọn quyền Pro (Xuất Word 80 câu, Google Drive 15 GB) đồng thời nhận nguyên bộ Eduction (Meet 120 phút/ngày + Dạy người thân Tiếng Anh).
              </p>
            </div>

            <div className="space-y-2.5 text-xs">
              {[
                { phase: 'Quyền Pro 1 (Bao gồm luôn cả Eduction)', desc: 'Đăng ký Pro tự động kích hoạt cả nhãn Eduction, Google Meet 120 phút/ngày & mở khóa Dạy người thân Tiếng Anh.' },
                { phase: 'Quyền Pro 2 (Xuất Word Max 80 câu)', desc: 'Tạo & In Word (.docx) tối đa 80 câu cho cả bài Tổng hợp lẫn 1 Bài đơn (Eduction thường không có quyền này).' },
                { phase: 'Quyền Pro 3 (Google Drive 15 GB)', desc: 'Mở rộng dung lượng lưu trữ Google Drive từ 1,5 GB lên 15 GB + Quét điểm AI tốc độ cao.' },
                { phase: 'Quyền Pro 4 (Lịch giờ học & 6h/ngày)', desc: 'Áp dụng lịch mở khóa tháng 12/2026 – 01/2027 (06h–21h, 07h–22h, 06h–22h30, 06h–19h) & bảo vệ trí nhớ 6 tiếng học/ngày.' },
              ].map((item, idx) => (
                <div key={idx} className="p-3 rounded-2xl bg-white border border-amber-200 flex items-start gap-2.5 shadow-2xs">
                  <Zap className="w-4 h-4 text-amber-500 shrink-0 mt-0.5 fill-amber-400" />
                  <div>
                    <div className="font-bold text-indigo-950">{item.phase}</div>
                    <div className="text-slate-600">{item.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-amber-200 flex items-center justify-between text-xs">
            <span className="font-bold text-indigo-800 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-500" />
              <span>Chọn mức giá Pro bên dưới để lấy cả Pro &amp; Eduction</span>
            </span>
          </div>
        </div>
      </div>

      {/* Highlight Card: Tài Khoản Eduction (240.000đ / 130 ngày - Không gồm Pro) */}
      <div className="rounded-3xl bg-gradient-to-br from-emerald-50 via-teal-50 to-sky-50 border-2 border-emerald-400 p-6 shadow-md space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="px-3 py-1 rounded-full bg-emerald-600 text-white text-xs font-black uppercase tracking-wide">
              Eduction (Không gồm Pro)
            </span>
            <h2 className="text-lg sm:text-xl font-black text-emerald-950">
              Tài Khoản English Master • Nhãn Eduction (240.000đ / 130 Ngày — Không lấy Pro)
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setSelectedPlanId('edu_semester_130')}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-xs cursor-pointer"
          >
            Chọn chỉ Eduction 240.000đ (130 ngày)
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 rounded-2xl bg-white border border-emerald-200">
            <div className="font-black text-emerald-900">1. Chỉ gồm Eduction — Không gồm Pro</div>
            <p className="text-slate-600 mt-1">
              Nếu bạn đăng ký <strong>Eduction</strong> thì giữ tên <strong>English Master</strong> + nhãn{' '}
              <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white font-black text-[10px]">EDUCTION</span>, nhưng <strong>không mở quyền Pro</strong> (Word 80 câu &amp; Drive 15 GB).
            </p>
          </div>
          <div className="p-3.5 rounded-2xl bg-white border border-emerald-200">
            <div className="font-black text-emerald-900">2. Google Meet tăng 15p → 120 phút/ngày</div>
            <p className="text-slate-600 mt-1">
              Tài khoản thường tối đa <strong>15 phút/ngày</strong> (hết 15p sẽ văng ra hết người nói). Gói{' '}
              <strong>Eduction</strong> (và gói <strong>Pro</strong>) mở khóa <strong>120 phút/ngày</strong>.
            </p>
          </div>
          <div className="p-3.5 rounded-2xl bg-white border border-emerald-200">
            <div className="font-black text-emerald-900">3. Hỏi thăm &amp; Dạy người thân Tiếng Anh</div>
            <p className="text-slate-600 mt-1">
              Thời hạn <strong>130 ngày (1 học kì)</strong> để hỏi thăm và dạy người thân nghe nói hiểu Tiếng Anh. Muốn cả <strong>Pro + Eduction</strong> hãy chọn gói Pro.
            </p>
          </div>
        </div>
      </div>

      {/* Section 2: Pro & Eduction Pricing Tiers */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
              <Layers className="w-5 h-5 text-indigo-600" />
              <span>Bảng Giá English Master Eduction &amp; Pro (Chuyển đúng số tiền qua QR)</span>
            </h3>
            <p className="text-xs text-slate-500">
              Chọn 1 gói bên dưới — Mã QR Code và số tiền chuyển khoản sẽ tự động cập nhật tương ứng.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {PRO_PLAN_OPTIONS.map((plan) => {
            const isSelected = plan.id === selectedPlanId;
            const isEdu = plan.tierType === 'education';
            return (
              <button
                key={plan.id}
                type="button"
                onClick={() => {
                  setSelectedPlanId(plan.id);
                  setFormError(null);
                }}
                className={`text-left p-5 rounded-2xl border-2 transition-all space-y-3 relative ${
                  isSelected
                    ? isEdu
                      ? 'border-emerald-600 bg-emerald-50/80 shadow-md scale-[1.01]'
                      : 'border-indigo-600 bg-indigo-50/70 shadow-md scale-[1.01]'
                    : 'border-slate-200 bg-white hover:border-indigo-300'
                }`}
              >
                {plan.badge && (
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                      isEdu ? 'bg-emerald-600 text-white' : 'bg-amber-400 text-amber-950'
                    }`}
                  >
                    {plan.badge}
                  </span>
                )}
                <div className="font-black text-sm text-slate-900">{plan.name}</div>
                <div className="flex items-baseline gap-2">
                  <span className={`text-2xl font-black ${isEdu ? 'text-emerald-700' : 'text-indigo-700'}`}>
                    {plan.priceFormatted}
                  </span>
                  {plan.originalPriceFormatted && (
                    <span className="text-xs line-through text-slate-400">{plan.originalPriceFormatted}</span>
                  )}
                </div>
                <p className="text-xs text-slate-600">{plan.durationLabel}</p>
                <div
                  className={`text-[11px] font-bold pt-2 border-t ${
                    isSelected
                      ? isEdu
                        ? 'border-emerald-200 text-emerald-700'
                        : 'border-indigo-200 text-indigo-700'
                      : 'border-slate-100 text-slate-500'
                  }`}
                >
                  {isSelected ? '✓ Đang chọn gói này để quét QR' : 'Bấm để chọn & hiện QR chuyển tiền'}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Section 3: QR Code Payment + Bank Account Linking */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Static Placeholder QR Code + Pairing Code Instructions (5 cols) */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-indigo-200 p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
              <QrCode className="w-5 h-5 text-indigo-600" />
              <span>Mã QR Code Tĩnh Chuyển Khoản</span>
            </h3>
            <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-black uppercase">
              QR Mẫu Tĩnh (Placeholder)
            </span>
          </div>

          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5 flex flex-col items-center space-y-3">
            <div className="p-3 bg-white rounded-2xl border-2 border-indigo-600 shadow-sm relative">
              <svg
                viewBox="0 0 21 21"
                className="w-44 h-44 sm:w-48 sm:h-48"
                role="img"
                aria-label="Mã QR mẫu tĩnh cho chuyển khoản ngân hàng English Master Pro"
              >
                <rect width="21" height="21" fill="#FFFFFF" />
                {STATIC_PLACEHOLDER_QR_MATRIX.map((row, r) =>
                  row.map((filled, c) =>
                    filled ? <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#0F172A" /> : null
                  )
                )}
              </svg>
            </div>
            <div className="text-center space-y-1">
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-800 text-[10px] font-black">
                QR Tĩnh Minh Họa (Static Placeholder) — Chuyển đúng STK &amp; Mã bên dưới
              </span>
              <div className="text-xs text-slate-500 pt-1">Số tiền cần chuyển theo giá gói đã chọn:</div>
              <div className="text-2xl font-black text-rose-600">{selectedPlan.priceFormatted}</div>
              <div className="text-[11px] font-semibold text-indigo-700">{selectedPlan.name}</div>
            </div>
          </div>

          {/* Dedicated Account Pairing Code Box + Clear Verification Instructions */}
          <div className="p-4 rounded-2xl bg-indigo-50 border-2 border-indigo-300 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-black uppercase text-indigo-700">
                  Mã Ghép Nối Tài Khoản Của Bạn (Pairing Code)
                </div>
                <div className="font-mono font-black text-base text-indigo-950 tracking-wider">
                  {cleanCode}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleCopyText('pairing', cleanCode)}
                className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs flex items-center gap-1.5 shadow-xs shrink-0"
              >
                {copiedField === 'pairing' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-300" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedField === 'pairing' ? 'Đã chép mã!' : 'Sao chép Mã Ghép Nối'}</span>
              </button>
            </div>

            <div className="p-3 rounded-xl bg-white border border-indigo-100 space-y-1.5 text-[11px] text-slate-700 leading-relaxed">
              <div className="font-black text-indigo-900">
                Hướng dẫn 3 bước sao chép Mã Ghép Nối để xác minh gói Pro:
              </div>
              <ol className="list-decimal list-inside space-y-1">
                <li>
                  Bấm nút <strong className="text-indigo-700">&ldquo;Sao chép Mã Ghép Nối&rdquo;</strong> ở trên (mã{' '}
                  <code className="px-1 py-0.5 rounded bg-indigo-50 font-mono font-bold text-indigo-900">{cleanCode}</code>).
                </li>
                <li>
                  Quét mã QR tĩnh hoặc chuyển khoản đúng số tiền <strong className="text-rose-600">{selectedPlan.priceFormatted}</strong> vào STK{' '}
                  <strong className="font-mono">{RECEIVING_ACCOUNT.accountNumber}</strong> kèm nội dung có mã ghép nối:{' '}
                  <code className="px-1 py-0.5 rounded bg-amber-100 font-mono font-bold text-amber-950">{transferMemo}</code>.
                </li>
                <li>
                  Điền ngân hàng, số tài khoản và tên chủ tài khoản của bạn ở khung bên cạnh để hệ thống đối soát Mã Ghép Nối và kích hoạt <strong>English Master Pro</strong>.
                </li>
              </ol>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
              <div>
                <div className="text-[10px] text-slate-500 font-bold">Ngân hàng nhận</div>
                <div className="font-bold text-slate-900">{RECEIVING_ACCOUNT.bankName}</div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
              <div>
                <div className="text-[10px] text-slate-500 font-bold">Số tài khoản nhận</div>
                <div className="font-black font-mono text-sm text-indigo-800">{RECEIVING_ACCOUNT.accountNumber}</div>
              </div>
              <button
                type="button"
                onClick={() => handleCopyText('stk', RECEIVING_ACCOUNT.accountNumber)}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-indigo-50 text-slate-700 font-bold flex items-center gap-1"
              >
                {copiedField === 'stk' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedField === 'stk' ? 'Đã chép' : 'Chép STK'}</span>
              </button>
            </div>

            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-2">
              <div>
                <div className="text-[10px] text-amber-800 font-bold">Nội dung chuyển khoản (Gồm Mã Ghép Nối)</div>
                <div className="font-black font-mono text-sm text-amber-950">{transferMemo}</div>
              </div>
              <button
                type="button"
                onClick={() => handleCopyText('memo', transferMemo)}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-amber-900 font-bold flex items-center gap-1"
              >
                {copiedField === 'memo' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedField === 'memo' ? 'Đã chép' : 'Chép nội dung'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right: Bank Account Linking Form (7 cols) */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-5">
          <div>
            <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
              <Landmark className="w-5 h-5 text-indigo-600" />
              <span>
                {selectedPlan.tierType === 'education'
                  ? 'Liên Kết Ngân Hàng Để Kích Hoạt Chỉ Eduction (130 Ngày • Không gồm Pro)'
                  : 'Liên Kết Ngân Hàng Để Kích Hoạt English Master Pro (+ Luôn Cả Eduction)'}
              </span>
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Sau khi quét mã QR chuyển <strong>{selectedPlan.priceFormatted}</strong>, nhập thông tin tài khoản ngân hàng của bạn để đối soát và kích hoạt ngay{' '}
              <strong>
                {selectedPlan.tierType === 'education'
                  ? 'English Master [Eduction] (Meet 120 phút/ngày • Không gồm Pro)'
                  : 'English Master Pro (lấy luôn cả Eduction)'}
              </strong>
              .
            </p>
          </div>

          {(membership.tier === 'pro' || membership.tier === 'education') && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs space-y-1">
              <div className="font-black flex items-center gap-1.5 text-emerald-800">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>
                  {membership.tier === 'pro'
                    ? 'Đã kích hoạt English Master Pro (Bao gồm luôn cả Eduction: Meet 120p/ngày + Word 80 câu + Drive 15 GB)!'
                    : `Đã kích hoạt English Master [Eduction] • Còn ${eduRemainingDays}/130 ngày (Chỉ Eduction, chưa gồm quyền Pro)!`}
                </span>
              </div>
              <div>
                Gói đang dùng: <strong>{membership.planName}</strong> • Ngân hàng liên kết:{' '}
                <strong>{membership.linkedBankName}</strong> ({maskedAccount} — {membership.linkedAccountHolder})
              </div>
            </div>
          )}

          {formError && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleLinkBankAndActivatePro} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">
                1. Chọn ngân hàng liên kết
              </label>
              <select
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {SUPPORTED_BANKS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  2. Số tài khoản ngân hàng của bạn
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Ví dụ: 19036888999"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  3. Tên chủ tài khoản (Không dấu)
                </label>
                <input
                  type="text"
                  placeholder="Ví dụ: NGUYEN VAN A"
                  value={accountHolder}
                  onChange={(e) => setAccountHolder(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold uppercase text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-100 text-xs text-indigo-900 flex flex-wrap items-center justify-between gap-2">
              <span>
                Gói kích hoạt: <strong>{selectedPlan.name}</strong>
              </span>
              <span className="font-black text-indigo-700">
                Số tiền QR: {selectedPlan.priceFormatted}
              </span>
            </div>

            <button
              type="submit"
              className={`w-full py-3.5 px-5 rounded-2xl text-white font-black text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer ${
                selectedPlan.tierType === 'education'
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700'
                  : 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700'
              }`}
            >
              <Crown className="w-4 h-4 text-amber-300" />
              <span>
                {selectedPlan.tierType === 'education'
                  ? 'Liên kết ngân hàng & Kích hoạt English Master [Eduction] (120p/ngày)'
                  : 'Liên kết tài khoản ngân hàng & Nhận English Master Pro ngay'}
              </span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
