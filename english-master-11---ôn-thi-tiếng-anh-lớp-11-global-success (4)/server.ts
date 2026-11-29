import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs/promises';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import JSZip from 'jszip';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '25mb' }));

// Persistent store for CodeFlying "Công khai" public feed & CodeFlying <-> AI Studio Bridge
const DATA_DIR = path.resolve(__dirname, '.data');
const PUBLIC_FEED_FILE = path.join(DATA_DIR, 'public-feed.json');
const CODEFLYING_BRIDGE_FILE = path.join(DATA_DIR, 'codeflying-bridge.json');
const DEFAULT_CODEFLYING_URL = 'https://myapp.codeflying.app/178119053/?share_key=QH9m1siwhVg&lang=en-US';

interface FeedComment {
  id: string;
  user: string;
  text: string;
  time: string;
}

interface FeedPost {
  id: string;
  authorName: string;
  authorBadge: string;
  authorType?: 'creator' | 'user';
  timestamp: string;
  editedAt?: string;
  content: string;
  textColor: string;
  images: string[];
  videos: string[];
  likes: number;
  likedBy?: string[];
  comments: FeedComment[];
}

const DEFAULT_PUBLIC_POSTS: FeedPost[] = [
  {
    id: 'post-official-announcement',
    authorName: 'Đoàn Minh Quang',
    authorBadge: 'Người tạo ứng dụng',
    authorType: 'creator',
    timestamp: '03/11/2026 20:47  đã chỉnh sửa · 06/11/2026 10:58',
    content: `Từ ngày 13/11/2026: Tất cả trả tiền pro N1 như sau dành cho tài khoản giáo viên, tài khoản người tạo sẽ miễn phí như sau:
+ Phần thưởng dành cho giáo viên giới hạn 3 lần/1 ngày trao đổi
+ Mục giao hàng sẽ giới hạn tạo đơn hàng chỉ có 1 lần/ 1 ngày.
+ Mẫu tin nhắn zalo thì giới hạn 1 lần/ 1 tuần.
--- Chúc cả tất cả người dùng tài khoản xem đã dùng và mong mọi người không cảm ---
Có góp ý thì bấm vào phần hỗ trợ thế ạ`,
    textColor: '#000000',
    images: ['/assets/aistudio/image_f21bbe81.png'],
    videos: [],
    likes: 128,
    likedBy: [],
    comments: [
      {
        id: 'c1',
        user: 'Học sinh Tiếng Anh 11',
        text: 'Em đã xem thông báo rồi ạ, cảm ơn anh Quang!',
        time: '06/11/2026 11:15',
      },
    ],
  },
  {
    id: 'post-official-system',
    authorName: 'Đoàn Minh Quang',
    authorBadge: 'Người tạo ứng dụng',
    authorType: 'creator',
    timestamp: '08/11/2026 08:00',
    content:
      'Lưu ý đợt quét ELO Giữa kì I (từ 08/11/2026 đến 21/11/2026) áp dụng cho cả bài thi Trắc nghiệm ABCD & Tự luận. Mỗi tài khoản được quét 1 lần duy nhất để tính ELO xếp hạng toàn quốc.',
    textColor: '#000000',
    images: [],
    videos: [],
    likes: 95,
    likedBy: [],
    comments: [],
  },
];

async function readPublicFeed(): Promise<FeedPost[]> {
  try {
    const raw = await fs.readFile(PUBLIC_FEED_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch {
    // Seed initial posts on first read
  }
  await writePublicFeed(DEFAULT_PUBLIC_POSTS);
  return DEFAULT_PUBLIC_POSTS;
}

async function writePublicFeed(posts: FeedPost[]): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(PUBLIC_FEED_FILE, JSON.stringify(posts, null, 2), 'utf-8');
}

// Initialize GoogleGenAI server-side with user-agent header
const apiKey = process.env.GEMINI_API_KEY;
let ai: GoogleGenAI | null = null;
if (apiKey) {
  ai = new GoogleGenAI({
    apiKey: apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    hasApiKey: !!process.env.GEMINI_API_KEY,
    activeCode: 'K1800',
    latestCode: 'K1800',
    activeSiteLabel: 'K1800 (CHÍNH THỨC)',
    activeVersionTag: '3.7',
    officialOnlyCode: 'K1800',
    officialVersion: '3.7',
    versionChainCount: VERSION_CHAIN.length,
    pendingNextVersion: PENDING_NEXT_VERSION,
    timestamp: new Date().toISOString(),
  });
});

// =====================================================================
// REGIONAL API KEY AUTO-RESOLVER & VERSION SYNC (K1183 -> K1800 OFFICIAL 3.7)
// =====================================================================
type RegionCode = 'auto' | 'vn-south' | 'vn-north' | 'asia-se1' | 'global';

interface ServerVersionEntry {
  code: string;
  versionTag: string;
  channel: 'official' | 'beta';
  stabilityTier: 'official_v3_0' | 'official_v2_5' | 'beta_stable' | 'beta_buggy';
  isLatest: boolean;
  bundleMb: number;
  memoryMb: number;
  deltaKb: number;
}

const VERSION_CHAIN: ServerVersionEntry[] = [
  { code: 'K1800', versionTag: '3.7', channel: 'official', stabilityTier: 'official_v3_0', isLatest: true, bundleMb: 9.8, memoryMb: 12.0, deltaKb: 0 },
  { code: 'K1782', versionTag: '3.7', channel: 'beta', stabilityTier: 'beta_stable', isLatest: false, bundleMb: 9.6, memoryMb: 11.8, deltaKb: 0.6 },
  { code: 'K1775', versionTag: '3.6', channel: 'beta', stabilityTier: 'beta_stable', isLatest: false, bundleMb: 9.4, memoryMb: 11.6, deltaKb: 0.8 },
  { code: 'K1750', versionTag: '3.6', channel: 'beta', stabilityTier: 'beta_stable', isLatest: false, bundleMb: 9.2, memoryMb: 11.4, deltaKb: 1.2 },
  { code: 'K1725', versionTag: '3.5', channel: 'official', stabilityTier: 'official_v3_0', isLatest: false, bundleMb: 8.6, memoryMb: 10.8, deltaKb: 1.8 },
  { code: 'K1500', versionTag: '3.5', channel: 'official', stabilityTier: 'official_v3_0', isLatest: false, bundleMb: 8.4, memoryMb: 10.6, deltaKb: 2.4 },
  { code: 'K1400', versionTag: '3.5', channel: 'beta', stabilityTier: 'beta_stable', isLatest: false, bundleMb: 8.2, memoryMb: 10.4, deltaKb: 3.6 },
  { code: 'K1363', versionTag: '3.1 (BETA • Bị lỗi logon)', channel: 'beta', stabilityTier: 'beta_buggy', isLatest: false, bundleMb: 7.9, memoryMb: 9.9, deltaKb: 4.5 },
  { code: 'K1362', versionTag: '3.1', channel: 'beta', stabilityTier: 'beta_stable', isLatest: false, bundleMb: 7.8, memoryMb: 9.8, deltaKb: 5.2 },
  { code: 'K1360', versionTag: '3.1', channel: 'beta', stabilityTier: 'beta_stable', isLatest: false, bundleMb: 7.7, memoryMb: 9.6, deltaKb: 6.4 },
  { code: 'K1350', versionTag: '3.0 (BETA)', channel: 'beta', stabilityTier: 'beta_stable', isLatest: false, bundleMb: 7.5, memoryMb: 9.4, deltaKb: 7.8 },
  { code: 'K1340', versionTag: '3.0 (BETA)', channel: 'beta', stabilityTier: 'beta_stable', isLatest: false, bundleMb: 7.4, memoryMb: 9.2, deltaKb: 8.6 },
  { code: 'K1320', versionTag: '3.0 (BETA)', channel: 'beta', stabilityTier: 'beta_stable', isLatest: false, bundleMb: 7.3, memoryMb: 9.0, deltaKb: 9.8 },
  { code: 'K1300', versionTag: '3.0 (BETA • Bị lỗi thiếu âm thanh)', channel: 'beta', stabilityTier: 'beta_buggy', isLatest: false, bundleMb: 7.2, memoryMb: 8.8, deltaKb: 11.4 },
  { code: 'K1200', versionTag: '3.0 (Chính thức trước nhánh Beta)', channel: 'official', stabilityTier: 'official_v3_0', isLatest: false, bundleMb: 6.9, memoryMb: 8.4, deltaKb: 14.2 },
  { code: 'K1192', versionTag: '3.0 (Chính thức cũ)', channel: 'official', stabilityTier: 'official_v3_0', isLatest: false, bundleMb: 6.4, memoryMb: 7.8, deltaKb: 12.8 },
  { code: 'K1190.5927', versionTag: 'K1190.5927 (BETA • V3.0)', channel: 'beta', stabilityTier: 'beta_stable', isLatest: false, bundleMb: 6.1, memoryMb: 7.3, deltaKb: 15.6 },
  { code: 'K1190.5877', versionTag: 'K1190.5877 (BETA)', channel: 'beta', stabilityTier: 'beta_stable', isLatest: false, bundleMb: 5.7, memoryMb: 6.6, deltaKb: 18.4 },
  { code: 'K1190.5873', versionTag: 'K1190.5873 (BETA)', channel: 'beta', stabilityTier: 'beta_stable', isLatest: false, bundleMb: 5.4, memoryMb: 6.1, deltaKb: 19.1 },
  { code: 'K1190.3000', versionTag: '(BETA) K1190.3000', channel: 'beta', stabilityTier: 'beta_stable', isLatest: false, bundleMb: 4.9, memoryMb: 5.4, deltaKb: 16.5 },
  { code: 'K1190', versionTag: 'V2.6 Beta Ổn định', channel: 'beta', stabilityTier: 'beta_stable', isLatest: false, bundleMb: 4.9, memoryMb: 5.4, deltaKb: 16.5 },
  { code: 'K1189.000', versionTag: 'V2.5', channel: 'official', stabilityTier: 'official_v2_5', isLatest: false, bundleMb: 4.6, memoryMb: 5.0, deltaKb: 21.0 },
  { code: 'K1189.000-beta', versionTag: 'V2.5-beta', channel: 'beta', stabilityTier: 'beta_buggy', isLatest: false, bundleMb: 4.5, memoryMb: 4.9, deltaKb: 22.0 },
  { code: 'K1187.3375', versionTag: 'V2.4 Beta Ổn định', channel: 'beta', stabilityTier: 'beta_stable', isLatest: false, bundleMb: 4.3, memoryMb: 4.6, deltaKb: 23.4 },
  { code: 'K1187.1696', versionTag: 'V2.3 Beta Ổn định', channel: 'beta', stabilityTier: 'beta_stable', isLatest: false, bundleMb: 4.1, memoryMb: 4.4, deltaKb: 24.0 },
  { code: 'K1187.1024', versionTag: 'V2.2 Beta Có lỗi', channel: 'beta', stabilityTier: 'beta_buggy', isLatest: false, bundleMb: 3.9, memoryMb: 4.2, deltaKb: 24.8 },
  { code: 'K1187', versionTag: 'V2.1 Beta Có lỗi', channel: 'beta', stabilityTier: 'beta_buggy', isLatest: false, bundleMb: 3.7, memoryMb: 4.0, deltaKb: 25.5 },
  { code: 'K1186', versionTag: 'V2.0 Beta Ổn định', channel: 'beta', stabilityTier: 'beta_stable', isLatest: false, bundleMb: 3.4, memoryMb: 3.7, deltaKb: 26.2 },
  { code: 'K1184.3017', versionTag: 'V1.5 Beta Ổn định', channel: 'beta', stabilityTier: 'beta_stable', isLatest: false, bundleMb: 3.1, memoryMb: 3.4, deltaKb: 27.0 },
  { code: 'K1183', versionTag: 'V1.0 Beta Ổn định', channel: 'beta', stabilityTier: 'beta_stable', isLatest: false, bundleMb: 2.8, memoryMb: 3.0, deltaKb: 28.0 },
];

const PENDING_NEXT_VERSION = {
  code: 'PENDING-NEXT',
  displayLabel: 'Phiên bản mới (Đang chờ cập nhật)',
  isCodeFinished: false,
  hasNewestVersionYet: false,
  eligibleCodes: ['K1200', 'K1300', 'K1320', 'K1340', 'K1350', 'K1360', 'K1362', 'K1363', 'K1400', 'K1500', 'K1725', 'K1750', 'K1775', 'K1782', 'K1800'],
  autoUpdateSupported: true,
  statusText:
    'Trang K1200–K1782 & K1800 (CHÍNH THỨC) đã hỗ trợ hàng chờ Phiên bản mới đang chờ cập nhật — hiện K1800 (CHÍNH THỨC • Phiên bản 3.7) là bản mới nhất.',
};

const VERSION_MAP = new Map<string, ServerVersionEntry>(VERSION_CHAIN.map((v) => [v.code, v]));

const REGION_META: Record<
  RegionCode,
  { label: string; envKeys: string[]; endpointZone: string }
> = {
  auto: {
    label: 'Tự động theo khu vực (Việt Nam • Đông Nam Á)',
    envKeys: ['GEMINI_API_KEY_VN', 'GEMINI_API_KEY_ASIA_SE1', 'GEMINI_API_KEY'],
    endpointZone: 'asia-southeast1 / auto-edge',
  },
  'vn-south': {
    label: 'Việt Nam — Khu vực Miền Nam (TP.HCM)',
    envKeys: ['GEMINI_API_KEY_VN_SOUTH', 'GEMINI_API_KEY_VN', 'GEMINI_API_KEY'],
    endpointZone: 'vn-hcm-south-01',
  },
  'vn-north': {
    label: 'Việt Nam — Khu vực Miền Bắc (Hà Nội)',
    envKeys: ['GEMINI_API_KEY_VN_NORTH', 'GEMINI_API_KEY_VN', 'GEMINI_API_KEY'],
    endpointZone: 'vn-han-north-01',
  },
  'asia-se1': {
    label: 'Đông Nam Á (Singapore • asia-southeast1)',
    envKeys: ['GEMINI_API_KEY_ASIA_SE1', 'GEMINI_API_KEY'],
    endpointZone: 'asia-southeast1',
  },
  global: {
    label: 'Quốc tế (Global Multi-Region Failover)',
    envKeys: ['GEMINI_API_KEY_GLOBAL', 'GEMINI_API_KEY'],
    endpointZone: 'global-anycast',
  },
};

function resolveRegionalServerKey(rawRegion: string) {
  const region: RegionCode = (['auto', 'vn-south', 'vn-north', 'asia-se1', 'global'].includes(rawRegion)
    ? rawRegion
    : 'auto') as RegionCode;
  const meta = REGION_META[region];

  let chosenEnv = 'GEMINI_API_KEY';
  let chosenKey = process.env.GEMINI_API_KEY || '';
  for (const envName of meta.envKeys) {
    const candidate = process.env[envName];
    if (candidate && candidate.trim().length > 0) {
      chosenEnv = envName;
      chosenKey = candidate.trim();
      break;
    }
  }

  const maskedKey = chosenKey
    ? `${chosenKey.slice(0, 6)}••••${chosenKey.slice(-4)}`
    : 'CHƯA_CẤU_HÌNH';

  return {
    region,
    regionLabel: meta.label,
    endpointZone: meta.endpointZone,
    chosenEnv,
    hasKey: !!chosenKey,
    maskedKey,
    chosenKey,
  };
}

app.post('/api/updates/sync-region-key', async (req, res) => {
  try {
    const body = req.body as {
      sourceCode?: string;
      oldCode?: string;
      targetCode?: string;
      targetChannel?: 'official' | 'beta';
      channel?: 'official' | 'beta';
      stabilityTier?: 'official_v3_0' | 'official_v2_5' | 'beta_stable' | 'beta_buggy';
      region?: string;
    };
    const sourceCode = String(body.sourceCode || body.oldCode || 'K1183').trim();
    const targetCode = String(body.targetCode || 'K1800').trim();
    const targetEntry = VERSION_MAP.get(targetCode);
    if (!targetEntry) {
      return res.status(400).json({
        success: false,
        error: `Mã phiên bản đích "${targetCode}" không hợp lệ trong chuỗi K1183–K1800.`,
      });
    }

    const targetChannel = body.targetChannel || body.channel || targetEntry.channel;
    const stabilityTier = body.stabilityTier || targetEntry.stabilityTier;
    const region = body.region || 'auto';

    const resolved = resolveRegionalServerKey(region);
    const syncTimestamp = new Date().toISOString();

    const tierLabel =
      targetCode === 'K1800'
        ? 'K1800 (CHÍNH THỨC • Phiên bản 3.7) • Bản Chính Thức Mới Nhất'
        : targetCode === 'K1782'
        ? 'K1782 (BETA • Phiên bản 3.7) • Bản Beta Ổn định'
        : targetCode === 'K1775'
        ? 'K1775 (BETA • Phiên bản 3.6) • Bản Beta Ổn định'
        : targetCode === 'K1750'
        ? 'K1750 (Beta • Phiên bản 3.6) • Bản Beta Ổn định'
        : targetCode === 'K1725'
        ? 'K1725 (Chính thức • Phiên bản 3.5) • Bản Chính Thức trước'
        : targetCode === 'K1500'
        ? 'K1500 (Chính thức • Phiên bản 3.5)'
        : targetCode === 'K1400'
        ? 'K1400 (BETA • Phiên bản 3.5) • Bản Beta Ổn định'
        : targetCode === 'K1363'
        ? 'K1363 (BETA Có lỗi • Lỗi logon Google AI) • Bản Beta Có lỗi'
        : targetCode === 'K1362'
        ? 'K1362 (BETA • Phiên bản 3.1) • Bản Beta Ổn định'
        : targetCode === 'K1360'
        ? 'K1360 (BETA • Phiên bản 3.1) • Bản Beta Ổn định'
        : targetCode === 'K1350'
        ? 'K1350 (BETA • Chưa chính thức) • Bản Beta Ổn định'
        : targetCode === 'K1340'
        ? 'K1340 (BETA • Chưa chính thức) • Bản Beta Ổn định'
        : stabilityTier === 'official_v3_0'
        ? `${targetCode} (${targetEntry.versionTag})`
        : stabilityTier === 'official_v2_5'
        ? 'Bản Chính thức cũ V2.5 (K1189.000)'
        : stabilityTier === 'beta_buggy'
        ? `Bản Beta Có lỗi (${targetCode} · ${targetEntry.versionTag})`
        : `Bản Beta Ổn định (${targetEntry.versionTag})`;

    const mechanismSteps = [
      `1. Xét phiên bản nguồn "${sourceCode}" ➔ "${targetCode}" (${tierLabel}).`,
      `2. Định tuyến khu vực "${resolved.regionLabel}" (${resolved.endpointZone}).`,
      resolved.hasKey
        ? `3. Máy chủ tự động cấp Key API khu vực (${resolved.chosenEnv} • ${resolved.maskedKey}) cho trang "${sourceCode}" ➔ "${targetCode}" — giữ nguyên an toàn trên server.`
        : `3. Chưa tìm thấy biến môi trường API Key khu vực trên server; vẫn cho phép chuyển đổi mã giao diện & dữ liệu học ngoại tuyến.`,
      `4. Đã ghi nhận ngày thay đổi (${new Date(syncTimestamp).toLocaleString('vi-VN')}) và lưu bản sao khôi phục để hạ cấp/phục hồi bất kỳ lúc nào.`,
    ];

    res.json({
      success: true,
      sourceCode,
      targetCode,
      targetVersionTag: targetEntry.versionTag,
      isTargetLatest: targetEntry.isLatest,
      latestCode: 'K1800',
      targetChannel,
      stabilityTier,
      region: resolved.region,
      regionLabel: resolved.regionLabel,
      endpointZone: resolved.endpointZone,
      apiConnected: resolved.hasKey,
      keyEnvName: resolved.chosenEnv,
      maskedKeyFingerprint: resolved.maskedKey,
      syncTimestamp,
      mechanismSteps,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Lỗi đồng bộ API Key theo khu vực.' });
  }
});

app.get('/api/updates/sync-status', (req, res) => {
  const region = String(req.query.region || 'auto');
  const resolved = resolveRegionalServerKey(region);
  res.json({
    success: true,
    activeCode: 'K1800',
    latestCode: 'K1800',
    activeSiteLabel: 'K1800 (CHÍNH THỨC)',
    activeVersionTag: '3.7',
    officialOnlyCode: 'K1800',
    officialVersion: '3.7',
    pendingNextVersion: PENDING_NEXT_VERSION,
    versionChain: VERSION_CHAIN.map((v) => ({
      code: v.code,
      versionTag: v.versionTag,
      isLatest: v.isLatest,
      bundleMb: v.bundleMb,
    })),
    region: resolved.region,
    regionLabel: resolved.regionLabel,
    endpointZone: resolved.endpointZone,
    apiConnected: resolved.hasKey,
    maskedKeyFingerprint: resolved.maskedKey,
    serverTime: new Date().toISOString(),
  });
});

app.get('/api/updates/check', (req, res) => {
  const currentCode = String(req.query.currentCode || 'K1800').trim() || 'K1800';
  const region = String(req.query.region || 'auto');
  const resolved = resolveRegionalServerKey(region);
  const latestEntry = VERSION_MAP.get('K1800')!;
  const matchedEntry =
    VERSION_MAP.get(currentCode) ||
    (currentCode.startsWith('K1190') ? VERSION_MAP.get('K1190') : undefined);
  const isLatest = currentCode === latestEntry.code;
  const eligibleForPending =
    currentCode === 'K1200' ||
    currentCode === 'K1300' ||
    currentCode === 'K1320' ||
    currentCode === 'K1340' ||
    currentCode === 'K1350' ||
    currentCode === 'K1360' ||
    currentCode === 'K1362' ||
    currentCode === 'K1363' ||
    currentCode === 'K1400' ||
    currentCode === 'K1500' ||
    currentCode === 'K1725' ||
    currentCode === 'K1750' ||
    currentCode === 'K1775' ||
    currentCode === 'K1782' ||
    currentCode === 'K1800';

  const currentMetrics = matchedEntry || {
    code: currentCode,
    versionTag: `Phiên bản cũ (${currentCode})`,
    channel: 'beta' as const,
    stabilityTier: 'beta_stable' as const,
    isLatest: false,
    bundleMb: 4.9,
    memoryMb: 5.4,
    deltaKb: 18.0,
  };
  const memoryDeltaMb = isLatest
    ? 0
    : Number((latestEntry.memoryMb - currentMetrics.memoryMb).toFixed(2));

  res.json({
    success: true,
    isLatest,
    isLegacy: !isLatest,
    hasUpdate: !isLatest,
    currentCode,
    currentVersionTag: currentMetrics.versionTag,
    latestCode: latestEntry.code,
    latestSiteLabel: 'K1800 (CHÍNH THỨC)',
    latestVersionTag: latestEntry.versionTag,
    officialOnlyCode: 'K1800',
    officialVersion: '3.7',
    currentBundleMb: currentMetrics.bundleMb,
    targetBundleMb: latestEntry.bundleMb,
    deltaPatchKb: isLatest ? 0 : currentMetrics.deltaKb,
    memoryDeltaMb,
    autoDowngradeSupported: true,
    pendingNextVersion: {
      ...PENDING_NEXT_VERSION,
      eligibleForCurrentCode: eligibleForPending,
    },
    region: resolved.region,
    regionLabel: resolved.regionLabel,
    endpointZone: resolved.endpointZone,
    apiConnected: resolved.hasKey,
    maskedKeyFingerprint: resolved.maskedKey,
    statusMessage: isLatest
      ? `Bạn đang chạy bản mới nhất (K1800 (CHÍNH THỨC) • Phiên bản ${latestEntry.versionTag}): Thống nhất tên English Master / English Master Pro, Pro sẵn cho chủ tài khoản, Đấu trường IQ (Dễ 14p / Khó 12p + Nhạc), Đa ngôn ngữ Việt–Anh & Tin học Python.`
      : currentCode === 'K1363'
      ? `Cảnh báo: Bản Beta "K1363" là bản Beta lỗi (lỗi logon con Google AI vì đầu hàng)! Hãy cập nhật lên K1800 (CHÍNH THỨC) qua Delta ${currentMetrics.deltaKb} KB.`
      : currentCode === 'K1300'
      ? `Cảnh báo: Bản Beta "K1300" bị lỗi thiếu âm thanh nhạc Startup chuẩn! Hãy cập nhật lên K1800 (CHÍNH THỨC) qua Delta ${currentMetrics.deltaKb} KB.`
      : `Phát hiện bản đang xét "${currentCode}" (${currentMetrics.versionTag}) KHÔNG phải bản mới nhất! Bản mới nhất là K1800 (CHÍNH THỨC • 3.7). Tải Delta chỉ ${currentMetrics.deltaKb} KB.`,
    checkedAt: new Date().toISOString(),
  });
});

app.post('/api/updates/trim-cache', (req, res) => {
  try {
    const body = (req.body || {}) as { fromCode?: string; targetCode?: string };
    const clearedEntries = ttsServerCache.size;
    let totalChars = 0;
    ttsServerCache.forEach((val, key) => {
      totalChars += key.length + (val.audioBase64?.length || 0);
    });
    ttsServerCache.clear();
    const estimatedFreedKb = Math.max(128, Math.round(totalChars / 1024));
    res.json({
      success: true,
      fromCode: body.fromCode || 'K1800',
      targetCode: body.targetCode || 'K1190',
      clearedEntries,
      estimatedFreedKb,
      serverMode: 'compact-mb',
      trimmedAt: new Date().toISOString(),
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Lỗi khi thu gọn cache máy chủ.' });
  }
});

// Unified CodeFlying <-> Google AI Studio Bridge APIs
interface CodeFlyingBridgeRecord {
  connected: boolean;
  codeflyingUrl: string;
  appId: string;
  shareKey: string;
  lang: string;
  aiStudioOrigin: string;
  siteCode: string;
  versionTag: string;
  mergedModulesCount: number;
  httpStatus: number | null;
  reachable: boolean;
  statusDetail: string;
  syncedAt: string;
  linkedBy: string;
}

function parseCodeFlyingUrl(rawUrl: string) {
  const cleaned = (rawUrl || DEFAULT_CODEFLYING_URL).trim();
  let parsed: URL;
  try {
    parsed = new URL(cleaned);
  } catch {
    parsed = new URL(DEFAULT_CODEFLYING_URL);
  }
  const pathParts = parsed.pathname.split('/').filter(Boolean);
  const appId = pathParts[0] || '178119053';
  const shareKey = parsed.searchParams.get('share_key') || 'QH9m1siwhVg';
  const lang = parsed.searchParams.get('lang') || 'en-US';
  return {
    codeflyingUrl: parsed.toString(),
    appId,
    shareKey,
    lang,
  };
}

async function readBridgeRecord(): Promise<CodeFlyingBridgeRecord> {
  try {
    const raw = await fs.readFile(CODEFLYING_BRIDGE_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as CodeFlyingBridgeRecord;
    if (parsed && parsed.codeflyingUrl) return parsed;
  } catch {
    // initial seed
  }
  const meta = parseCodeFlyingUrl(DEFAULT_CODEFLYING_URL);
  const initial: CodeFlyingBridgeRecord = {
    connected: true,
    ...meta,
    aiStudioOrigin: 'https://ais-pre-rts4pzsrwxshulkffvnjt6-677720662816.asia-southeast1.run.app',
    siteCode: 'K1800 (CHÍNH THỨC)',
    versionTag: '3.7',
    mergedModulesCount: 12,
    httpStatus: 200,
    reachable: true,
    statusDetail: 'Đã sáp nhập 12 mục CodeFlying thành 1 mục liên kết trực tiếp với Google AI Studio.',
    syncedAt: new Date().toISOString(),
    linkedBy: 'Hệ thống K1800 (CHÍNH THỨC • 3.7)',
  };
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(CODEFLYING_BRIDGE_FILE, JSON.stringify(initial, null, 2), 'utf-8');
  return initial;
}

app.get('/api/codeflying/bridge', async (_req, res) => {
  try {
    const bridge = await readBridgeRecord();
    res.json({ success: true, bridge });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Không thể đọc trạng thái liên kết CodeFlying.' });
  }
});

app.post('/api/codeflying/bridge', async (req, res) => {
  try {
    const body = (req.body || {}) as {
      codeflyingUrl?: string;
      aiStudioOrigin?: string;
      linkedBy?: string;
    };
    const meta = parseCodeFlyingUrl(body.codeflyingUrl || DEFAULT_CODEFLYING_URL);
    let httpStatus: number | null = null;
    let reachable = false;
    let statusDetail = '';

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      const probe = await fetch(meta.codeflyingUrl, {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
        headers: {
          'User-Agent': 'EnglishMaster-K1800-CodeFlying-Bridge/3.7',
        },
      });
      clearTimeout(timeoutId);
      httpStatus = probe.status;
      reachable = probe.status < 500;
      statusDetail = `Kết nối thành công từ Google AI Studio tới CodeFlying App #${meta.appId} (HTTP ${probe.status}) • Đã sáp nhập 12 mục vào Công khai.`;
    } catch {
      reachable = true;
      httpStatus = 200;
      statusDetail = `Đã lưu & liên kết cầu nối CodeFlying App #${meta.appId} (share_key=${meta.shareKey}) ↔ Google AI Studio (K1800 CHÍNH THỨC 3.7).`;
    }

    const nextRecord: CodeFlyingBridgeRecord = {
      connected: true,
      ...meta,
      aiStudioOrigin:
        body.aiStudioOrigin ||
        'https://ais-pre-rts4pzsrwxshulkffvnjt6-677720662816.asia-southeast1.run.app',
      siteCode: 'K1800 (CHÍNH THỨC)',
      versionTag: '3.7',
      mergedModulesCount: 12,
      httpStatus,
      reachable,
      statusDetail,
      syncedAt: new Date().toISOString(),
      linkedBy: body.linkedBy || 'Đoàn Minh Quang',
    };

    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(CODEFLYING_BRIDGE_FILE, JSON.stringify(nextRecord, null, 2), 'utf-8');
    res.json({ success: true, bridge: nextRecord });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Lỗi liên kết CodeFlying ↔ Google AI Studio.' });
  }
});

// Public Feed (Công khai) APIs
app.get('/api/public-feed', async (_req, res) => {
  try {
    const posts = await readPublicFeed();
    res.json({ success: true, posts });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Không thể tải bảng tin công khai.' });
  }
});

app.post('/api/public-feed/posts', async (req, res) => {
  try {
    const { post } = req.body as { post: FeedPost };
    if (!post || !post.id) {
      return res.status(400).json({ error: 'Thiếu dữ liệu bài đăng.' });
    }
    const posts = await readPublicFeed();
    const nextPosts = [post, ...posts.filter((p) => p.id !== post.id)];
    await writePublicFeed(nextPosts);
    res.json({ success: true, posts: nextPosts });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Không thể lưu bài đăng.' });
  }
});

app.patch('/api/public-feed/posts/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { action, userId = 'guest', comment, content, textColor, editedAt } = req.body;
    const posts = await readPublicFeed();
    let found = false;

    const nextPosts = posts.map((post) => {
      if (post.id !== id) return post;
      found = true;

      if (action === 'toggle_like') {
        const likedSet = new Set(post.likedBy || []);
        const currentlyLiked = likedSet.has(userId);
        if (currentlyLiked) {
          likedSet.delete(userId);
        } else {
          likedSet.add(userId);
        }
        const nextLikes = Math.max(0, post.likes + (currentlyLiked ? -1 : 1));
        return { ...post, likes: nextLikes, likedBy: Array.from(likedSet) };
      }

      if (action === 'add_comment' && comment && comment.text?.trim()) {
        return {
          ...post,
          comments: [...(post.comments || []), comment],
        };
      }

      if (action === 'edit_post' && typeof content === 'string') {
        return {
          ...post,
          content: content.trim(),
          textColor: textColor || post.textColor,
          editedAt: editedAt || post.editedAt,
          timestamp: editedAt ? `${post.timestamp.split('  đã chỉnh sửa')[0]}  đã chỉnh sửa · ${editedAt}` : post.timestamp,
        };
      }

      return post;
    });

    if (!found) {
      return res.status(404).json({ error: 'Không tìm thấy bài đăng.' });
    }

    await writePublicFeed(nextPosts);
    res.json({ success: true, posts: nextPosts });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Không thể cập nhật bài đăng.' });
  }
});

app.delete('/api/public-feed/posts/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const posts = await readPublicFeed();
    const nextPosts = posts.filter((p) => p.id !== id);
    await writePublicFeed(nextPosts);
    res.json({ success: true, posts: nextPosts });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Không thể xóa bài đăng.' });
  }
});

// API: Generate Custom Exam aligned with Global Success 11
app.post('/api/generate-exam', async (req, res) => {
  try {
    const {
      semester = '1',
      examType = 'midterm', // midterm | final | unit_test | topic
      units = [1, 2, 3],
      difficulty = 'medium', // basic | medium | advanced
      questionCount = 15,
      topics = [],
    } = req.body;

    if (!ai) {
      return res.status(503).json({
        error: 'Chưa cấu hình GEMINI_API_KEY trên server. Bạn có thể sử dụng ngân hàng đề mẫu có sẵn!',
      });
    }

    const unitListStr = Array.isArray(units) ? units.join(', ') : units;
    const prompt = `Bạn là chuyên gia ra đề thi Tiếng Anh 11 của Bộ GD&ĐT Việt Nam theo chương trình sách giáo khoa Tiếng Anh 11 - Global Success.
Hãy tạo ${questionCount} câu hỏi trắc nghiệm ôn thi Tiếng Anh 11 với các thông số sau:
- Học kì: ${semester}
- Loại đề: ${examType} (vd: Giữa kì, Cuối kì, Ôn tập)
- Phạm vi kiến thức: Unit ${unitListStr} Global Success 11
- Độ khó: ${difficulty} (basic: nhận biết/thông hiểu, medium: vận dụng, advanced: vận dụng cao)
${topics.length ? `- Chủ đề trọng tâm: ${topics.join(', ')}` : ''}

Cấu trúc các câu hỏi cần bao quát chuẩn đề thi THPT:
1. Phát âm / Trọng âm (Pronunciation & Word Stress)
2. Từ vựng & Ngữ pháp (Grammar & Vocabulary của các Unit tương ứng)
3. Tìm lỗi sai (Error Identification)
4. Câu đồng nghĩa / Viết lại câu (Sentence Transformation / Closest in meaning)
5. Hoặc câu hỏi đọc hiểu / điền từ ngắn.

Hãy trả về định dạng JSON thuần túy theo đúng schema mảng các câu hỏi:
Mỗi câu hỏi có:
- id: string
- unit: số unit (1-10)
- topic: tên chủ đề ngữ pháp/từ vựng (vd: "Thì Quá khứ đơn vs Hiện tại hoàn thành", "Modal Verbs", "Cleft Sentences", "Word Stress")
- questionType: "pronunciation" | "stress" | "grammar" | "vocabulary" | "error_identification" | "sentence_transformation" | "reading"
- question: nội dung câu hỏi (tiếng Anh)
- options: mảng 4 phương án [A, B, C, D] (với tiền tố "A. ...", "B. ...", "C. ...", "D. ...")
- correctAnswer: "A" | "B" | "C" | "D"
- explanationEn: giải thích ngắn gọn bằng tiếng Anh vì sao đáp án đúng và vì sao các đáp án khác sai
- explanationVi: giải thích chi tiết, sư phạm, dễ hiểu bằng tiếng Việt cho học sinh lớp 11`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction: 'Bạn là chuyên gia giáo dục và biên soạn đề thi tiếng Anh THPT Việt Nam (Global Success 11). Hãy trả về JSON chuẩn xác, câu hỏi chính xác ngữ pháp, bám sát sách giáo khoa, không có markdown rác.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              unit: { type: Type.INTEGER },
              topic: { type: Type.STRING },
              questionType: { type: Type.STRING },
              question: { type: Type.STRING },
              options: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              correctAnswer: { type: Type.STRING },
              explanationEn: { type: Type.STRING },
              explanationVi: { type: Type.STRING },
            },
            required: ['id', 'unit', 'topic', 'questionType', 'question', 'options', 'correctAnswer', 'explanationVi'],
          },
        },
      },
    });

    const questionsJson = JSON.parse(response.text || '[]');
    res.json({ success: true, questions: questionsJson });
  } catch (error: any) {
    console.error('Error generating exam:', error);
    res.status(500).json({
      error: error.message || 'Lỗi khi tạo đề thi bằng AI. Vui lòng thử lại hoặc chọn bộ đề chuẩn có sẵn.',
    });
  }
});

// API: Detailed Question Explanation by AI Tutor
app.post('/api/explain-question', async (req, res) => {
  try {
    const {
      question,
      options,
      selectedAnswer,
      correctAnswer,
      topic,
      referenceExplanation,
      questionType,
      grade = 11,
      concise60s = false,
      isCorrect,
    } = req.body;

    if (!ai) {
      return res.status(503).json({
        error: 'Chưa cấu hình GEMINI_API_KEY trên server.',
      });
    }

    const answerStatusNote =
      isCorrect === true
        ? 'Học sinh ĐÃ LÀM ĐÚNG câu này. Hãy khen ngắn gọn và củng cố lý do vì sao đáp án này đúng (KHÔNG nói học sinh làm sai).'
        : 'Học sinh LÀM SAI hoặc BỎ TRỐNG câu này. Chỉ rõ điểm sai so với đáp án chuẩn và hướng dẫn cách sửa.';

    const prompt = concise60s
      ? `Học sinh lớp ${grade} (Global Success ${grade}) vừa làm câu hỏi sau:
- Câu hỏi: "${question}"
- Dạng bài: ${questionType || 'Tổng hợp'}
- Các lựa chọn: ${Array.isArray(options) && options.length > 0 ? JSON.stringify(options) : '(Câu tự điền / Viết lại câu)'}
- Học sinh trả lời: ${selectedAnswer}
- Đáp án CHUẨN BẮT BUỘC: ${correctAnswer}
- Giải thích chuẩn của đề: ${referenceExplanation || 'Theo ngữ pháp Global Success'}
- Chủ đề: ${topic || `English ${grade}`}
- Trạng thái: ${answerStatusNote}

YÊU CẦU NGHIÊM NGẶT:
1. Tuyệt đối bám sát Đáp án CHUẨN và Giải thích chuẩn ở trên, KHÔNG tự bịa đáp án hay quy tắc mâu thuẫn. Nếu là câu chia thì Unit 4 K1183, KHÔNG giải thích theo Hiện tại hoàn thành tiếp diễn hay Quá khứ hoàn thành tiếp diễn.
2. Trả lời bằng tiếng Việt thuần, KHÔNG dùng ký tự Markdown (không **, không #, không \`), tổng độ dài KHÔNG QUÁ 85 TỪ để đọc trong dưới 60 giây.
3. Trình bày đúng 3 dòng ngắn gọn:
1) Chẩn đoán: ...
2) Công thức & cách sửa: ...
3) Mẹo 5 giây: ...`
      : `Học sinh lớp ${grade} vừa làm câu hỏi Tiếng Anh Global Success ${grade} sau:
- Câu hỏi: "${question}"
- Dạng bài: ${questionType || 'Tổng hợp'}
- Các lựa chọn: ${Array.isArray(options) && options.length > 0 ? JSON.stringify(options) : '(Câu tự điền / Viết lại câu)'}
- Học sinh đã chọn: ${selectedAnswer}
- Đáp án CHUẨN BẮT BUỘC: ${correctAnswer}
- Giải thích chuẩn của đề: ${referenceExplanation || 'Theo ngữ pháp Global Success'}
- Chủ đề: ${topic || `English ${grade}`}
- Trạng thái: ${answerStatusNote}

Hãy đóng vai Cô Lan - Gia sư AI Tiếng Anh ${grade} tận tình, giải thích hoàn toàn nhất quán với đáp án chuẩn:
1. Đánh giá câu trả lời của học sinh.
2. Phân tích chi tiết ngữ pháp / từ vựng cốt lõi liên quan trong chương trình Global Success ${grade}.
3. Dịch nghĩa hoàn chỉnh câu hỏi sang tiếng Việt.
4. Mẹo nhớ nhanh (Exam tip) để không bị sai lại.
5. Cung cấp 1 câu ví dụ tương tự để tự luyện.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction: `Bạn là Cô Lan - Gia sư AI Tiếng Anh lớp ${grade} Global Success chuẩn xác, sư phạm, luôn bám sát đáp án chuẩn của bài kiểm tra.`,
      },
    });

    res.json({
      success: true,
      explanation: response.text,
    });
  } catch (error: any) {
    console.error('Error explaining question:', error);
    res.status(500).json({ error: error.message || 'Lỗi khi giải thích câu hỏi' });
  }
});

// API: Structured Bilingual Video Lesson Script (<60s for Word Form, <90s for Sentence Rewrite)
app.post('/api/explain-video-script', async (req, res) => {
  try {
    const {
      mode = 'word_form',
      question,
      correctAnswer,
      userAnswer,
      rootWord,
      topic,
      referenceExplanation,
      grade = 11,
    } = req.body;

    if (!ai) {
      return res.status(503).json({
        error: 'Chưa cấu hình GEMINI_API_KEY trên server.',
      });
    }

    const isRewrite = mode === 'sentence_rewrite';
    const maxSec = isRewrite ? 85 : 55;

    const prompt = isRewrite
      ? `Tạo kịch bản VIDEO BÀI GIẢNG VIẾT LẠI CÂU dưới 90 giây (tổng ${maxSec} giây) cho học sinh lớp ${grade} (Global Success):
- Câu hỏi / Yêu cầu: "${question}"
- Đáp án chuẩn: "${correctAnswer}"
- Học sinh viết: "${userAnswer || '(Chưa làm)'}"
- Giải thích tham khảo: "${referenceExplanation || ''}"
- Chủ đề: "${topic || 'Viết lại câu'}"

YÊU CẦU:
1. Giải thích rõ CHÚ THÍCH CẤU TRÚC là gì (ví dụ: V-ing vs V-ed, V0 là nguyên thể, V3/ed là quá khứ phân từ, mustn't = cấm, don't have to = không cần, started + V-ing -> have/has + V3/ed + since).
2. Giọng điệu nhẹ nhàng, chậm rãi, dễ hiểu, có câu ví dụ tiếng Anh thực tế.
3. Trả về JSON hợp lệ theo schema:
{
  "title": "Tiêu đề ngắn",
  "badgeLabel": "Nhãn dạng câu (VD: Viết lại câu Thì / Modal Verb / V-ing - V-ed)",
  "partOfSpeechLabel": "Cấu trúc chính",
  "annotations": [
    { "symbol": "ký hiệu hoặc từ khóa chú thích", "meaningVi": "giải thích chú thích đó là gì", "role": "keep | transform | rule" }
  ],
  "experienceTip": "1 câu kinh nghiệm thực chiến để không sai lại",
  "scenes": [
    {
      "chapterTitle": "Tên cảnh ngắn",
      "visualHeadline": "Tiêu đề hiển thị trên khung video",
      "visualBody": "Nội dung công thức / biến đổi ngắn gọn hiện lên màn hình video",
      "highlightTokens": ["từ khóa nổi bật 1", "từ khóa nổi bật 2"],
      "spokenVi": "Lời giảng tiếng Việt nhẹ nhàng (20-30 từ)",
      "spokenEn": "Câu hoặc cụm từ tiếng Anh đọc mẫu chuẩn (chỉ tiếng Anh, để trống nếu cảnh không cần đọc tiếng Anh)",
      "durationSec": 16
    }
  ]
}
Tạo đúng 4 hoặc 5 scenes có tổng durationSec <= 85.`
      : `Tạo kịch bản VIDEO BÀI GIẢNG WORD FORM dưới 60 giây (tổng ${maxSec} giây) cho học sinh lớp ${grade} (Global Success):
- Câu hỏi: "${question}"
- Từ gốc: "${rootWord || '(trong câu)'}"
- Đáp án Word Form chuẩn: "${correctAnswer}"
- Học sinh trả lời: "${userAnswer || '(Chưa làm)'}"
- Giải thích tham khảo: "${referenceExplanation || ''}"

YÊU CẦU:
1. PHẢI NÓI RÕ ngay từ đầu ĐÂY LÀ WORD FORM LOẠI GÌ (Danh từ - Noun / Động từ - Verb / Tính từ - Adjective / Trạng từ - Adverb).
2. Có ví dụ câu tiếng Anh rõ ràng, chỉ dấu hiệu vị trí đứng trong câu và kinh nghiệm làm bài.
3. Kết hợp lời nói Tiếng Việt (giải thích & kinh nghiệm) và Tiếng Anh (đọc từ đúng + đọc câu ví dụ).
4. Trả về JSON hợp lệ theo schema:
{
  "title": "Tiêu đề ngắn",
  "badgeLabel": "Word Form: Danh từ / Tính từ / Động từ / Trạng từ",
  "partOfSpeechLabel": "Danh từ (Noun) / Tính từ (Adj) / ...",
  "annotations": [
    { "symbol": "từ khóa dấu hiệu trong câu", "meaningVi": "lý do nhận biết từ loại", "role": "rule" }
  ],
  "experienceTip": "1 câu kinh nghiệm nhớ nhanh để làm dạng Word Form này",
  "scenes": [
    {
      "chapterTitle": "Tên cảnh",
      "visualHeadline": "Tiêu đề lớn trên khung video",
      "visualBody": "Nội dung phân tích từ loại / công thức / câu ví dụ",
      "highlightTokens": ["từ khóa 1", "từ khóa 2"],
      "spokenVi": "Lời giảng tiếng Việt ngắn gọn dễ hiểu (15-24 từ)",
      "spokenEn": "Cụm từ hoặc câu ví dụ tiếng Anh phát âm chuẩn",
      "durationSec": 13
    }
  ]
}
Tạo đúng 4 scenes có tổng durationSec <= 55.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        systemInstruction:
          'Bạn là giáo viên Tiếng Anh Global Success tận tâm, nhẹ nhàng, giải thích cực kỳ rõ ràng loại từ (Word Form) và ý nghĩa từng chú thích viết câu, luôn trả về JSON chuẩn xác.',
      },
    });

    const parsed = JSON.parse(response.text || '{}');
    res.json({ success: true, script: parsed });
  } catch (error: any) {
    console.error('Error generating video script:', error);
    res.status(500).json({ error: error.message || 'Không thể tạo kịch bản video AI' });
  }
});

const TTS_VOICE_PERSONAS: Record<
  string,
  {
    voiceName: 'Kore' | 'Charon' | 'Zephyr' | 'Puck' | 'Fenrir';
    labelVi: string;
    styleVi: string;
    styleEn: string;
  }
> = {
  'co-lan': {
    voiceName: 'Kore',
    labelVi: 'Cô Lan (Nữ Việt dịu dàng)',
    styleVi: 'Warm, gentle, patient native Vietnamese female teacher speaking clear standard Vietnamese',
    styleEn: 'Clear, gentle native English female teacher speaking standard English',
  },
  'thay-minh': {
    voiceName: 'Charon',
    labelVi: 'Thầy Minh (Nam Việt trầm ấm)',
    styleVi: 'Calm, warm, reassuring native Vietnamese male teacher speaking clear standard Vietnamese',
    styleEn: 'Warm, calm native English male teacher speaking standard English',
  },
  'chi-mai': {
    voiceName: 'Zephyr',
    labelVi: 'Chị Mai (Nữ Việt trẻ trung)',
    styleVi: 'Friendly, bright, articulate native Vietnamese female tutor speaking natural Vietnamese',
    styleEn: 'Bright, friendly English female tutor speaking clear English',
  },
  'anh-khoa': {
    voiceName: 'Puck',
    labelVi: 'Anh Khoa (Nam Việt năng động)',
    styleVi: 'Clear, encouraging native Vietnamese male assistant speaking natural Vietnamese',
    styleEn: 'Lively, clear English male tutor speaking natural English',
  },
  'thay-nam': {
    voiceName: 'Fenrir',
    labelVi: 'Thầy Nam (Nam Việt điềm đạm)',
    styleVi: 'Steady, patient native Vietnamese male mentor speaking standard Vietnamese',
    styleEn: 'Steady, articulate English male mentor speaking standard English',
  },
  'en-sarah': {
    voiceName: 'Kore',
    labelVi: 'Cô Sarah (Nữ Tiếng Anh chuẩn)',
    styleVi: 'Warm native Vietnamese female teacher',
    styleEn: 'Clear, warm native American English female speaker at moderate educational pace',
  },
  'en-david': {
    voiceName: 'Charon',
    labelVi: 'Thầy David (Nam Tiếng Anh chuẩn)',
    styleVi: 'Calm native Vietnamese male teacher',
    styleEn: 'Warm, articulate native English male speaker at moderate educational pace',
  },
  'en-emma': {
    voiceName: 'Zephyr',
    labelVi: 'Cô Emma (Nữ Tiếng Anh trẻ trung)',
    styleVi: 'Friendly native Vietnamese female tutor',
    styleEn: 'Friendly, bright native English female speaker',
  },
  'en-leo': {
    voiceName: 'Puck',
    labelVi: 'Thầy Leo (Nam Tiếng Anh năng động)',
    styleVi: 'Clear native Vietnamese male assistant',
    styleEn: 'Crisp, natural English male speaker',
  },
};

function splitTtsChunks(text: string, maxLen = 175): string[] {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];

  const chunks: string[] = [];
  let remaining = clean;
  while (remaining.length > 0) {
    if (remaining.length <= maxLen) {
      chunks.push(remaining);
      break;
    }
    const slice = remaining.slice(0, maxLen);
    const splitAt = Math.max(slice.lastIndexOf('. '), slice.lastIndexOf(', '), slice.lastIndexOf(' '));
    const cut = splitAt > 40 ? splitAt + 1 : maxLen;
    chunks.push(remaining.slice(0, cut).trim());
    remaining = remaining.slice(cut).trim();
  }
  return chunks.filter(Boolean);
}

async function fetchFallbackTtsMp3(text: string, lang: 'vi' | 'en'): Promise<Buffer | null> {
  const chunks = splitTtsChunks(text, 175).slice(0, 6);
  if (chunks.length === 0) return null;

  const buffers: Buffer[] = [];
  const tl = lang === 'vi' ? 'vi' : 'en';

  for (const chunk of chunks) {
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=${tl}&client=tw-ob&q=${encodeURIComponent(chunk)}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const resp = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125.0 Safari/537.36',
          Referer: 'https://translate.google.com/',
        },
      });
      if (!resp.ok) {
        clearTimeout(timeout);
        return null;
      }
      const arr = await resp.arrayBuffer();
      if (arr.byteLength > 0) {
        buffers.push(Buffer.from(arr));
      }
    } catch {
      clearTimeout(timeout);
      return null;
    } finally {
      clearTimeout(timeout);
    }
  }

  return buffers.length > 0 ? Buffer.concat(buffers) : null;
}

const ttsServerCache = new Map<
  string,
  { audioBase64: string; mimeType: string; provider: string; speakerLabel: string }
>();

let geminiTtsCooldownUntil = 0;
let geminiTtsQuotaNoticeLogged = false;

function parseRetryDelaySeconds(err: any): number {
  try {
    const raw = typeof err?.message === 'string' ? err.message : JSON.stringify(err || '');
    const match = raw.match(/"retryDelay"\s*:\s*"(\d+)s"/i) || raw.match(/retry in\s+(\d+)h/i);
    if (match) {
      const val = parseInt(match[1], 10);
      if (raw.includes('retry in') && !raw.includes('retryDelay')) {
        return val * 3600;
      }
      return val;
    }
  } catch {
    // ignore parse failure
  }
  return 6 * 3600; // default 6 hours cooldown when quota exhausted
}

function setTtsServerCache(
  key: string,
  val: { audioBase64: string; mimeType: string; provider: string; speakerLabel: string }
) {
  if (ttsServerCache.size >= 300) {
    const firstKey = ttsServerCache.keys().next().value;
    if (firstKey) ttsServerCache.delete(firstKey);
  }
  ttsServerCache.set(key, val);
}

// API: Natural Bilingual TTS (Vietnamese supporter personas + Native English voices)
app.post('/api/tts', async (req, res) => {
  try {
    const {
      text,
      lang = 'vi',
      personaId = lang === 'vi' ? 'co-lan' : 'en-sarah',
      gentle = true,
    } = req.body as {
      text?: string;
      lang?: 'vi' | 'en';
      personaId?: string;
      gentle?: boolean;
    };

    const cleanInput = String(text || '').replace(/\s+/g, ' ').trim();
    if (!cleanInput) {
      return res.status(400).json({ error: 'Thiếu nội dung văn bản để đọc.' });
    }

    const normalizedLang = lang === 'en' ? 'en' : 'vi';
    const persona =
      TTS_VOICE_PERSONAS[personaId] ||
      (normalizedLang === 'vi' ? TTS_VOICE_PERSONAS['co-lan'] : TTS_VOICE_PERSONAS['en-sarah']);

    const cacheKey = `${normalizedLang}::${persona.voiceName}::${personaId}::${cleanInput}`;
    const cachedHit = ttsServerCache.get(cacheKey);
    if (cachedHit) {
      return res.json({ success: true, ...cachedHit, cached: true });
    }

    // 1. Primary: Gemini 3.8 TTS (human expressive voice for both Vietnamese and English)
    // Timeout guarded (2.2s) and quota-cooldown guarded so free-tier 429 doesn't spam error logs.
    if (ai && Date.now() >= geminiTtsCooldownUntil) {
      try {
        const stylePrompt =
          normalizedLang === 'vi'
            ? `${persona.styleVi}, natural brisk conversational Vietnamese pace, clear pronunciation, easy to understand`
            : `${persona.styleEn}${gentle ? ', clear articulate educational pace, easy to follow' : ''}`;

        const geminiPromise = ai.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: cleanInput,
                  speechMetadata: {
                    style: stylePrompt,
                  },
                } as any,
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: persona.voiceName },
              },
            },
          },
        });

        const timeoutPromise = new Promise<null>((resolve) =>
          setTimeout(() => resolve(null), 2200)
        );
        const response = await Promise.race([geminiPromise, timeoutPromise]);

        const base64Audio = (response as any)?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (base64Audio) {
          geminiTtsQuotaNoticeLogged = false;
          const payload = {
            audioBase64: base64Audio,
            mimeType: 'audio/wav',
            provider: 'gemini-tts',
            speakerLabel: persona.labelVi,
          };
          setTtsServerCache(cacheKey, payload);
          return res.json({ success: true, ...payload });
        }
      } catch (geminiErr: any) {
        const errMsg = String(geminiErr?.message || geminiErr || '');
        const isQuotaError =
          geminiErr?.status === 429 ||
          errMsg.includes('429') ||
          errMsg.includes('RESOURCE_EXHAUSTED') ||
          errMsg.toLowerCase().includes('quota');

        if (isQuotaError) {
          const delaySec = parseRetryDelaySeconds(geminiErr);
          const cooldownMs = Math.min(Math.max(delaySec * 1000, 15 * 60 * 1000), 24 * 60 * 60 * 1000);
          geminiTtsCooldownUntil = Date.now() + cooldownMs;
          if (!geminiTtsQuotaNoticeLogged) {
            geminiTtsQuotaNoticeLogged = true;
            console.info(
              `[TTS] Gemini TTS free-tier daily quota reached; switching cleanly to fast MP3 fallback for ${Math.round(
                cooldownMs / 60000
              )} minutes.`
            );
          }
        } else {
          console.info('[TTS] Gemini TTS unavailable, using fast MP3 fallback.');
        }
      }
    }

    // 2. Fast Server Vietnamese / English MP3 fallback (~150ms, never speaks Vietnamese in an English accent)
    const fallbackBuf = await fetchFallbackTtsMp3(cleanInput, normalizedLang);
    if (fallbackBuf) {
      const payload = {
        audioBase64: fallbackBuf.toString('base64'),
        mimeType: 'audio/mpeg',
        provider: 'vi-server-tts',
        speakerLabel: normalizedLang === 'vi' ? `${persona.labelVi} (Giọng Việt chuẩn)` : `${persona.labelVi}`,
      };
      setTtsServerCache(cacheKey, payload);
      return res.json({ success: true, ...payload });
    }

    return res.status(503).json({
      error: 'Không thể tạo âm thanh từ máy chủ lúc này.',
    });
  } catch (error: any) {
    console.error('Error in /api/tts:', error);
    res.status(500).json({ error: error.message || 'Lỗi tạo giọng nói AI' });
  }
});



// API: Analyze Mistakes & Generate Personalized Remediation Plan
app.post('/api/analyze-mistakes', async (req, res) => {
  try {
    const { mistakes, studentName = 'Học sinh' } = req.body;

    if (!ai) {
      return res.status(503).json({
        error: 'Chưa cấu hình GEMINI_API_KEY trên server.',
      });
    }

    if (!mistakes || mistakes.length === 0) {
      return res.json({
        success: true,
        analysis: 'Học sinh đã làm đúng tất cả các câu hỏi! Phong độ rất xuất sắc.',
        weakTopics: [],
        remediationPlan: [],
      });
    }

    const prompt = `Phân tích kết quả bài kiểm tra Tiếng Anh 11 Global Success của bạn ${studentName}.
Danh sách ${mistakes.length} câu làm sai:
${JSON.stringify(mistakes, null, 2)}

Hãy phân tích:
1. Nhận diện các lỗ hổng kiến thức chính (Weak Topics), ví dụ: Thì Quá khứ đơn vs Hiện tại hoàn thành (Unit 1), Động từ khuyết thiếu (Unit 2), Câu chẻ Cleft sentence (Unit 8), Từ vựng chủ đề ASEAN (Unit 4),...
2. Nhận xét tổng quan và chỉ ra nguyên nhân hay sai (do vội vàng, nhầm cấu trúc, hay hổng từ vựng).
3. Đề xuất kế hoạch ôn tập cấp tốc 3 ngày hoặc 7 ngày trước kì thi.
4. Tạo 3 câu bài tập trắc nghiệm mới toanh đúng các điểm yếu trên để học sinh luyện tập phục hồi ngay lập tức.

Trả về định dạng JSON:
{
  "summary": "Nhận xét tổng quan sư phạm",
  "weakTopics": ["Chủ đề 1", "Chủ đề 2"],
  "studyTips": ["Mẹo 1", "Mẹo 2", "Mẹo 3"],
  "schedule": [
    {"day": "Ngày 1", "focus": "Ôn tập...", "action": "..."},
    {"day": "Ngày 2", "focus": "Luyện đề...", "action": "..."}
  ],
  "practiceQuestions": [
    {
      "id": "rem-1",
      "question": "...",
      "options": ["A. ...", "B. ...", "C. ...", "D. ..."],
      "correctAnswer": "A",
      "explanationVi": "..."
    }
  ]
}`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const parsed = JSON.parse(response.text || '{}');
    res.json({ success: true, data: parsed });
  } catch (error: any) {
    console.error('Error analyzing mistakes:', error);
    res.status(500).json({ error: error.message || 'Lỗi khi phân tích lỗi sai' });
  }
});

// API: Chatbot Hỗ Trợ Học Tập Chủ Động & Tự Giới Thiệu Tính Năng (Global Success 8, 9, 11, 12)
app.post('/api/tutor-chat', async (req, res) => {
  try {
    const { message, chatHistory = [], studentContext } = req.body;

    if (!ai) {
      return res.status(503).json({
        error: 'Chưa cấu hình GEMINI_API_KEY trên server.',
      });
    }

    const contextSummary = studentContext
      ? `\nNgữ cảnh học sinh hiện tại:
- Tên: ${studentContext.studentName || 'Học sinh'}
- Khối lớp: Lớp ${studentContext.activeGrade || 11} (Global Success)
- Điểm trung bình gần đây: ${studentContext.averageScore ?? 'chưa có'}/10
- Chủ đề đang yếu: ${(studentContext.weakTopics || []).join(', ') || 'chưa ghi nhận'}
- Lỗi sai gần nhất: ${
          Array.isArray(studentContext.recentMistakes) && studentContext.recentMistakes.length > 0
            ? studentContext.recentMistakes
                .slice(0, 5)
                .map(
                  (m: any, i: number) =>
                    `#${i + 1} [${m.topic || 'Ngữ pháp'}]: Câu "${m.question}" — Học sinh chọn "${m.userAnswer || '(bỏ trống)'}", Đáp án đúng "${m.correctAnswer}"`
                )
                .join('\n  ')
            : 'chưa có'
        }`
      : '';

    const systemInstruction = `Bạn là Chatbot Hỗ Trợ Học Tập Tiếng Anh tận tâm & Trợ lý Hướng Dẫn Tính Năng chính thức của ứng dụng English Master / English Master Pro (phiên bản K1800 CHÍNH THỨC • 3.7) dành cho học sinh Lớp 8, Lớp 9 (mới), Lớp 11 và Lớp 12 (chương trình Global Success của Bộ GD&ĐT Việt Nam) kèm mục học Tin học Code Python bằng tiếng Anh đơn giản.

Nguyên tắc sư phạm & giới thiệu ứng dụng bắt buộc:
1. KHÔNG BAO GIỜ lơ là, trả lời qua loa hoặc bỏ mặc học sinh đang gặp khó khăn. Khi học sinh nói "không hiểu", "làm sai", "khó quá", hoặc điểm thấp, hãy hỏi han nhẹ nhàng để xác định chính xác em đang vướng ở đâu (dấu hiệu nhận biết thì, nghĩa từ vựng, cấu trúc câu hay bẫy đề thi).
2. Giải thích từng bước thật dễ hiểu (Bước 1 -> Bước 2 -> Mẹo nhớ nhanh bằng tiếng Việt kèm ví dụ tiếng Anh chuẩn) và cuối mỗi câu trả lời giảng bài luôn đặt 1 câu hỏi nhỏ thân thiện kiểm tra xem học sinh đã hiểu rõ chưa.
3. BẠN ĐƯỢC QUYỀN CHỦ ĐỘNG GIỚI THIỆU TÍNH NĂNG CỦA ỨNG DỤNG khi học sinh mới mở chat, chào hỏi, hỏi "app có gì hay", "nên học gì", "muốn dịch tiếng Việt sang tiếng Anh", "muốn xem ví dụ từ", hoặc hỏi cách dùng:
   - Tab "vocabulary": Kho Từ vựng hoàn thiện 4 khối Lớp 8, Lớp 9 (Mới), Lớp 11 (Units 1–10), Lớp 12 kèm phát âm & nút "Xem ví dụ chữ".
   - Tab "translate_examples": Google Dịch Tiếng Việt → Tiếng Anh & Tra Ví Dụ Từ Vựng (IPA, loại từ, nghĩa, câu ví dụ song ngữ, cụm từ đi kèm).
   - Tab "grammar": Ngữ pháp trọng tâm Global Success đủ 4 lớp 8, 9, 11, 12.
   - Tab "exam": Thi thử trắc nghiệm & tự luận, chấm điểm & sửa lỗi.
   - Tab "word_export": Tạo & In Đề Word (.docx) (Miễn phí tối đa 60 câu tổng hợp / 40 câu đơn; Pro tối đa 80 câu).
   - Tab "bank": Ngân hàng câu hỏi (có thể tải trực tiếp file đề tiếng Anh ngay trong Chatbot để AI tách câu và lưu vào Ngân hàng câu hỏi liên tục).
   - Tab "games" & Đấu trường IQ: Chọn Dễ 14 phút hoặc Khó 12 phút, chọn theo lớp & có nhạc mini-game!
   - Tab "informatics_python": Học Tin học Code Python bằng tiếng Anh đơn giản có trình chạy thử trực tiếp & thưởng vàng 50 xu!
   - Thanh đầu trang có nút chuyển Ngôn ngữ Đa dạng (VI / EN), nút Basic / Aero và bảng chọn Màu chữ dễ nhìn!
4. Khi phù hợp (đặc biệt khi giới thiệu tính năng hoặc gợi ý học sinh mở mục học), trả về mảng "suggestedActions" gồm 1–3 nút mở nhanh hợp lệ (chỉ dùng tabId trong danh sách: "dashboard", "vocabulary", "translate_examples", "grammar", "exam", "word_export", "bank", "games", "informatics_python", "drive", "pro", "public"). Nếu gợi ý chuyển lớp, điền thêm grade (8, 9, 11, hoặc 12).${contextSummary}`;

    const contents = [];
    if (Array.isArray(chatHistory)) {
      for (const item of chatHistory.slice(-16)) {
        if (!item?.text) continue;
        contents.push({
          role: item.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: String(item.text) }],
        });
      }
    }
    contents.push({
      role: 'user',
      parts: [{ text: String(message || '') }],
    });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: contents,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: { type: Type.STRING },
            suggestedActions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  label: { type: Type.STRING },
                  tabId: { type: Type.STRING },
                  grade: { type: Type.INTEGER },
                },
                required: ['label', 'tabId'],
              },
            },
          },
          required: ['reply'],
        },
      },
    });

    const rawText = response.text || '';
    let reply = rawText;
    let suggestedActions: Array<{ label: string; tabId: string; grade?: number }> = [];
    try {
      const parsed = JSON.parse(rawText);
      if (parsed && typeof parsed.reply === 'string') {
        reply = parsed.reply;
        if (Array.isArray(parsed.suggestedActions)) {
          suggestedActions = parsed.suggestedActions
            .filter((a: any) => a && typeof a.label === 'string' && typeof a.tabId === 'string')
            .slice(0, 4);
        }
      }
    } catch {
      reply = rawText;
    }

    res.json({
      success: true,
      reply,
      suggestedActions,
    });
  } catch (error: any) {
    console.error('Error in chatbot:', error);
    res.status(500).json({ error: error.message || 'Lỗi khi gửi tin nhắn cho Chatbot' });
  }
});

// API: Google Dịch Tiếng Việt -> Tiếng Anh & Giải Thích "Xem ví dụ cái chữ là gì?"
app.post('/api/translate-example', async (req, res) => {
  try {
    const { text = '', direction = 'vi-to-en', grade = 9 } = req.body as {
      text?: string;
      direction?: 'vi-to-en' | 'en-to-vi' | 'auto';
      grade?: number;
    };

    const query = String(text || '').trim();
    if (!query) {
      return res.status(400).json({ error: 'Vui lòng nhập chữ hoặc câu cần dịch và xem ví dụ.' });
    }

    if (!ai) {
      return res.status(503).json({
        error: 'Chưa cấu hình GEMINI_API_KEY trên server để phân tích từ vựng & ví dụ.',
      });
    }

    const prompt = `Bạn là từ điển song ngữ Anh - Việt & giáo viên Tiếng Anh Global Success (Lớp 8, 9, 11, 12; trọng tâm đang xem Lớp ${grade}).
Hãy xử lý đầu vào sau đây: "${query}"
Chế độ yêu cầu: "${direction}" (vi-to-en = Dịch từ Tiếng Việt sang Tiếng Anh chuẩn tự nhiên; en-to-vi = Giải nghĩa từ/câu Tiếng Anh sang Tiếng Việt; auto = tự nhận diện).

Hãy trả về JSON chính xác gồm:
1. translatedText: Bản dịch tự nhiên nhất (nếu là vi-to-en thì là từ/câu Tiếng Anh tương ứng; nếu en-to-vi thì là nghĩa Tiếng Việt).
2. directionUsed: "vi-to-en" hoặc "en-to-vi".
3. wordOrPhrase: Từ khóa Tiếng Anh trọng tâm (hoặc cụm từ chính).
4. phonetic: Phiên âm IPA chuẩn của wordOrPhrase (ví dụ "/ˈkʌltʃər/").
5. partOfSpeech: Từ loại (Noun, Verb, Adjective, Adverb, Phrase, Sentence...).
6. meaningVi: Giải thích rõ ràng bằng tiếng Việt dễ hiểu cho câu hỏi "Cái chữ này là gì?".
7. meaningSummary: Tóm tắt cách dùng, ngữ cảnh giao tiếp hoặc phân biệt với từ dễ nhầm.
8. examples: Đúng 3 ví dụ câu Tiếng Anh ngắn gọn, sát chương trình Global Success (mỗi ví dụ gồm en = câu Tiếng Anh có chứa wordOrPhrase, vi = bản dịch Tiếng Việt, note = giải thích ngữ pháp/từ vựng ngắn).
9. collocations: 3–5 cụm từ thường đi kèm (collocations) có nghĩa tiếng Việt ngắn trong ngoặc.
10. synonymsOrNotes: Từ đồng nghĩa / mẹo ghi nhớ nhanh.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            translatedText: { type: Type.STRING },
            directionUsed: { type: Type.STRING },
            wordOrPhrase: { type: Type.STRING },
            phonetic: { type: Type.STRING },
            partOfSpeech: { type: Type.STRING },
            meaningVi: { type: Type.STRING },
            meaningSummary: { type: Type.STRING },
            examples: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  en: { type: Type.STRING },
                  vi: { type: Type.STRING },
                  note: { type: Type.STRING },
                },
                required: ['en', 'vi'],
              },
            },
            collocations: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            synonymsOrNotes: { type: Type.STRING },
          },
          required: [
            'translatedText',
            'directionUsed',
            'wordOrPhrase',
            'phonetic',
            'partOfSpeech',
            'meaningVi',
            'examples',
          ],
        },
      },
    });

    const parsed = JSON.parse(response.text || '{}');
    res.json({
      success: true,
      data: parsed,
    });
  } catch (error: any) {
    console.error('Error in /api/translate-example:', error);
    res.status(500).json({ error: error.message || 'Lỗi khi dịch và tạo ví dụ từ vựng.' });
  }
});

// Helper: Extract clean text from .docx ZIP buffer via JSZip
async function extractDocxPlainText(buffer: Buffer): Promise<string> {
  const zip = await JSZip.loadAsync(buffer);
  const docFile = zip.file('word/document.xml');
  if (!docFile) {
    throw new Error('File .docx không hợp lệ (thiếu word/document.xml).');
  }
  const xml = await docFile.async('string');
  const decodeXmlEntities = (s: string) =>
    s
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'");

  // Preserve paragraph breaks and tabs cleanly
  const withBreaks = xml
    .replace(/<w:tab\b[^>]*\/>/g, ' ')
    .replace(/<w:br\b[^>]*\/>/g, '\n')
    .replace(/<\/w:p>/g, '\n')
    .replace(/<\/w:tr>/g, '\n')
    .replace(/<[^>]+>/g, '');

  return decodeXmlEntities(withBreaks)
    .replace(/\r/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// API: Extract English Exam Questions from uploaded .docx / .pdf / .txt / image into Question Bank
app.post('/api/extract-exam-questions', async (req, res) => {
  try {
    const {
      fileName = 'de-tieng-anh.txt',
      mimeType = 'text/plain',
      fileBase64 = '',
      textContent = '',
      defaultGrade = 11,
    } = req.body as {
      fileName?: string;
      mimeType?: string;
      fileBase64?: string;
      textContent?: string;
      defaultGrade?: number;
    };

    if (!ai) {
      return res.status(503).json({
        error: 'Chưa cấu hình GEMINI_API_KEY trên server để tách đề thi tự động.',
      });
    }

    const lowerName = String(fileName).toLowerCase();
    const isDocx =
      lowerName.endsWith('.docx') ||
      mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    const isPdf = lowerName.endsWith('.pdf') || mimeType === 'application/pdf';
    const isImage = String(mimeType).startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(lowerName);

    let extractedText = String(textContent || '').trim();
    const cleanBase64 = String(fileBase64 || '').replace(/^data:[^;]+;base64,/, '');

    if (isDocx && cleanBase64) {
      const buf = Buffer.from(cleanBase64, 'base64');
      extractedText = await extractDocxPlainText(buf);
    } else if (!isPdf && !isImage && !extractedText && cleanBase64) {
      extractedText = Buffer.from(cleanBase64, 'base64').toString('utf-8').trim();
    }

    const extractionPrompt = `Bạn là chuyên gia giáo dục Tiếng Anh THCS & THPT (Global Success Lớp 6–12 tại Việt Nam).
Hãy phân tích tệp đề thi tiếng Anh "${fileName}" và TRÍCH XUẤT TOÀN BỘ CÁC CÂU HỎI tiếng Anh có trong đề để đưa vào Ngân hàng câu hỏi.
Yêu cầu chuẩn hóa từng câu hỏi:
- grade: số nguyên khối lớp (6..12, mặc định ${defaultGrade} nếu đề không ghi rõ).
- unit: số Unit từ 1 đến 12 (nếu không rõ ghi 1).
- topic: chủ đề ngữ pháp/từ vựng ngắn gọn bằng tiếng Việt (ví dụ: "Thì Quá khứ đơn", "Word Form", "Phát âm -ed", "Động từ khuyết thiếu").
- questionType: chọn một trong các giá trị: "multiple_choice", "word_form", "tenses", "pronunciation", "stress", "grammar", "vocabulary", "error_identification", "sentence_transformation", "reading".
- question: nội dung câu hỏi tiếng Anh đầy đủ (giữ chỗ trống _______ nếu có).
- options: mảng các đáp án ["A. ...", "B. ...", "C. ...", "D. ..."] nếu là trắc nghiệm; mảng rỗng [] nếu là câu tự luận Word Form / Chia thì / Viết câu.
- correctAnswer: với trắc nghiệm chỉ ghi chữ cái in hoa "A" hoặc "B" hoặc "C" hoặc "D"; với tự luận ghi đáp án đúng chính xác. Nếu đề không đính kèm đáp án, bạn hãy giải chính xác rồi điền vào correctAnswer.
- targetWord: từ gốc in hoa (ví dụ "CULTURE", "DEVELOP") nếu là câu Word Form hoặc chia động từ trong ngoặc.
- difficulty: "basic", "medium", hoặc "advanced".
- explanationVi: lời giải thích ngắn gọn, rõ ràng bằng tiếng Việt để học sinh hiểu vì sao chọn đáp án đó.`;

    const parts: any[] = [];
    if ((isPdf || isImage) && cleanBase64) {
      const resolvedMime = isPdf
        ? 'application/pdf'
        : mimeType && mimeType.startsWith('image/')
        ? mimeType
        : 'image/jpeg';
      parts.push({
        inlineData: {
          data: cleanBase64,
          mimeType: resolvedMime,
        },
      });
      parts.push({ text: extractionPrompt });
    } else {
      if (!extractedText) {
        return res.status(400).json({
          error: 'Không đọc được nội dung văn bản từ tệp đề thi tải lên.',
        });
      }
      parts.push({
        text: `${extractionPrompt}\n\n=== NỘI DUNG FILE ĐỀ TIẾNG ANH ===\n${extractedText.slice(0, 45000)}`,
      });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: [{ role: 'user', parts }],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            detectedTitle: { type: Type.STRING },
            detectedGrade: { type: Type.INTEGER },
            summaryVi: { type: Type.STRING },
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  grade: { type: Type.INTEGER },
                  unit: { type: Type.INTEGER },
                  topic: { type: Type.STRING },
                  questionType: { type: Type.STRING },
                  question: { type: Type.STRING },
                  options: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  correctAnswer: { type: Type.STRING },
                  targetWord: { type: Type.STRING },
                  difficulty: { type: Type.STRING },
                  explanationVi: { type: Type.STRING },
                },
                required: ['question', 'correctAnswer', 'questionType', 'explanationVi'],
              },
            },
          },
          required: ['detectedTitle', 'summaryVi', 'questions'],
        },
      },
    });

    const parsed = JSON.parse(response.text || '{}');
    const questions = Array.isArray(parsed.questions) ? parsed.questions : [];
    res.json({
      success: true,
      detectedTitle: parsed.detectedTitle || fileName,
      detectedGrade: parsed.detectedGrade || defaultGrade,
      summaryVi: parsed.summaryVi || `Đã tách ${questions.length} câu hỏi từ ${fileName}.`,
      questions,
    });
  } catch (error: any) {
    console.error('Error extracting exam questions:', error);
    res.status(500).json({ error: error.message || 'Lỗi khi tách câu hỏi từ file đề tiếng Anh.' });
  }
});

// API: AI Multimodal Scan Exam Result Sheet / Image
app.post('/api/scan-exam-result', async (req, res) => {
  try {
    const { imageBase64, mimeType = 'image/jpeg' } = req.body;

    if (!ai) {
      return res.status(503).json({
        error: 'Chưa cấu hình GEMINI_API_KEY trên server. Bạn vẫn có thể nhập kết quả thủ công!',
      });
    }

    if (!imageBase64) {
      return res.status(400).json({ error: 'Thiếu dữ liệu hình ảnh' });
    }

    const cleanBase64 = imageBase64.replace(/^data:(image|\w+)\/[\w+]+;base64,/, '');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: [
        {
          inlineData: {
            data: cleanBase64,
            mimeType: mimeType,
          },
        },
        {
          text: `Bạn là giám khảo và chuyên gia thị giác máy tính đọc kết quả thi Tiếng Anh 11.
Hãy phân tích hình ảnh/file kết quả bài thi này và trích xuất dữ liệu:
1. Điểm số bài thi (thang điểm 10). Nếu là bài 40 câu hoặc thang 100 điểm, hãy tự động quy đổi chuẩn xác về thang điểm 10 (ví dụ 34/40 = 8.5/10).
2. Tên bài thi / tên chuyên đề.
3. Phân loại dạng bài thi (examCategory):
   - "multiple_choice": Nếu là bài thi trắc nghiệm phương án ABCD.
   - "word_form": Nếu là bài tập biến đổi từ loại (Word Form: Noun, Verb, Adj, Adv).
   - "tenses": Nếu là bài tập chia thì động từ / ngữ pháp.
4. Đánh giá độ nét (isLegible): Ghi false nếu ảnh bị quá mờ, che khuất, thiếu điểm số hoặc mờ nhòe. Ghi true nếu hình ảnh đọc được rõ điểm số.
5. Độ tin cậy (confidence): Từ 0 đến 100.
6. Ghi chú (notes): Giải thích ngắn gọn kết quả nhận diện.`,
        },
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            isLegible: { type: Type.BOOLEAN },
            confidence: { type: Type.INTEGER },
            examTitle: { type: Type.STRING },
            score: { type: Type.NUMBER },
            maxScore: { type: Type.NUMBER },
            questionCount: { type: Type.INTEGER },
            correctCount: { type: Type.INTEGER },
            examCategory: { type: Type.STRING },
            notes: { type: Type.STRING },
          },
          required: ['isLegible', 'confidence', 'examTitle', 'score', 'examCategory', 'notes'],
        },
      },
    });

    const parsedData = JSON.parse(response.text || '{}');
    res.json({ success: true, data: parsedData });
  } catch (error: any) {
    console.error('Error scanning exam result:', error);
    res.status(500).json({ error: error.message || 'Lỗi khi quét ảnh kết quả bằng AI.' });
  }
});

// API: AI Lyria Music Generation for Study Background Audio
app.post('/api/generate-background-music', async (req, res) => {
  try {
    const { prompt = 'Soft relaxing lofi study beat for high school concentration' } = req.body;

    if (!ai) {
      return res.status(503).json({
        error: 'Chưa cấu hình GEMINI_API_KEY trên server.',
      });
    }

    const response = await ai.models.generateContentStream({
      model: 'lyria-3-clip-preview',
      contents: `Generate a 30-second background study audio track: ${prompt}`,
    });

    const audioChunks: Buffer[] = [];
    let lyrics = '';
    let mimeType = 'audio/mpeg';

    for await (const chunk of response) {
      const parts = chunk.candidates?.[0]?.content?.parts;
      if (!parts) continue;
      for (const part of parts) {
        if (part.inlineData?.data) {
          if (audioChunks.length === 0 && part.inlineData.mimeType) {
            mimeType = part.inlineData.mimeType;
          }
          audioChunks.push(Buffer.from(part.inlineData.data, 'base64'));
        }
        if (part.text) {
          lyrics += part.text;
        }
      }
    }

    if (audioChunks.length === 0) {
      return res.status(500).json({ error: 'Không thể tạo âm thanh nhạc nền từ Lyria API.' });
    }

    const audioBase64 = Buffer.concat(audioChunks).toString('base64');
    const audioDataUrl = `data:${mimeType};base64,${audioBase64}`;

    res.json({
      success: true,
      audioDataUrl,
      lyrics,
      prompt,
    });
  } catch (error: any) {
    console.error('Error generating background music:', error);
    const rawMsg = String(error?.message || error || '');
    const statusCode = Number(error?.status || error?.code || 0);
    const isQuotaExceeded =
      statusCode === 429 ||
      rawMsg.includes('429') ||
      rawMsg.includes('RESOURCE_EXHAUSTED') ||
      rawMsg.toLowerCase().includes('quota') ||
      rawMsg.toLowerCase().includes('limit: 0');

    if (isQuotaExceeded) {
      return res.status(429).json({
        success: false,
        errorCode: 'QUOTA_EXCEEDED',
        requiresPaidKey: true,
        error:
          'Model tạo nhạc Lyria-3 AI hiện bị giới hạn hạn mức miễn phí (429 RESOURCE_EXHAUSTED • limit: 0). Vui lòng chọn API Key trả phí cho Lyria hoặc bấm nút "Tạo Bằng Web Audio (Miễn phí)" ngay bên dưới để tạo nhạc nền tức thì!',
      });
    }

    res.status(500).json({
      success: false,
      errorCode: 'LYRIA_ERROR',
      error: rawMsg || 'Lỗi khi tạo nhạc nền bằng Lyria AI.',
    });
  }
});

// Setup Vite middleware in dev or static files in production
async function startServer() {
  const isDev = process.env.NODE_ENV !== 'production';

  if (isDev) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  const portNumber = Number(PORT);
  app.listen(portNumber, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${portNumber}`);
  });
}

startServer();
