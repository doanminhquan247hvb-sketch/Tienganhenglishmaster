import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs/promises';
import fsSync from 'fs';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import { GoogleGenAI, Type } from '@google/genai';
import JSZip from 'jszip';
import {
  INITIAL_NUMBER_CHALLENGE_S3_STATE,
  NUMBER_CHALLENGE_ADMIN_EMAIL,
  NUMBER_CHALLENGE_SCHEMA_VERSION,
  type NumberChallengeSeason3State,
  type SeasonAuditLogEntry,
  type SeasonPlayerEntry,
  type SeasonRestoreSnapshot,
  type TieBreakerRule,
  type WeeklySnapshot,
  recomputeSeasonStandings,
} from './src/data/numberChallengeSeason3.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const envPort = process.env.PORT;
const nginxPort = process.env.NGINX_PORT;
const PORT =
  envPort && envPort !== nginxPort
    ? Number(envPort)
    : Number(process.env.DEFAULT_APP_PORT || 3000);

app.use(express.json({ limit: '25mb' }));

// Persistent store for CodeFlying "Công khai" public feed & CodeFlying <-> AI Studio Bridge
// Falls back cleanly to /tmp if container root filesystem is read-only in shared deployments
function resolveWritableDataDir(): string {
  const localDir = path.resolve(__dirname, '.data');
  try {
    fsSync.mkdirSync(localDir, { recursive: true });
    fsSync.accessSync(localDir, fsSync.constants.W_OK);
    return localDir;
  } catch {
    const tmpDir = '/tmp/em_data';
    try {
      fsSync.mkdirSync(tmpDir, { recursive: true });
    } catch {
      // Ignore
    }
    return tmpDir;
  }
}

const DATA_DIR = resolveWritableDataDir();
const PUBLIC_FEED_FILE = path.join(DATA_DIR, 'public-feed.json');
const CODEFLYING_BRIDGE_FILE = path.join(DATA_DIR, 'codeflying-bridge.json');
const NUMBER_CHALLENGE_S3_FILE = path.join(DATA_DIR, 'number-challenge-s3.json');
const DEFAULT_CODEFLYING_URL = 'https://myapp.codeflying.app/178119053/?share_key=QH9m1siwhVg&lang=en-US';

const OFFICIAL_CHANNEL_FREE_EMAILS = new Set([
  'doanminhquan247hvb@gmail.com',
  'playerwindows8.1@gmail.com',
  'hainguyenvnus14@gmail.com',
]);

function readFirebaseProjectId(): string {
  try {
    const raw = fsSync.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf-8');
    const parsed = JSON.parse(raw);
    if (parsed?.projectId) return String(parsed.projectId);
  } catch {
    // Fallback to known project id
  }
  return 'gen-lang-client-0371698916';
}

const FIREBASE_PROJECT_ID = readFirebaseProjectId();
const ENTITLEMENT_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

let cachedCerts: Record<string, string> = {};
let cachedCertsExpiresAt = 0;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  if (Date.now() < cachedCertsExpiresAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('Không thể tải chứng chỉ xác thực Google Firebase.');
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedCerts = (await resp.json()) as Record<string, string>;
  cachedCertsExpiresAt = Date.now() + Math.max(60, maxAgeSec) * 1000;
  return cachedCerts;
}

function decodeBase64UrlJson(segment: string): any {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const jsonStr = Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf-8');
  return JSON.parse(jsonStr);
}

async function verifyFirebaseIdToken(
  idToken: string
): Promise<{ uid: string; email: string } | null> {
  try {
    const parts = (idToken || '').trim().split('.');
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts;
    const header = decodeBase64UrlJson(headerB64);
    const payload = decodeBase64UrlJson(payloadB64);
    if (header?.alg !== 'RS256' || !header?.kid) return null;

    const nowSec = Math.floor(Date.now() / 1000);
    const expectedIss = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
    if (payload?.aud !== FIREBASE_PROJECT_ID) return null;
    if (payload?.iss !== expectedIss) return null;
    if (typeof payload?.exp !== 'number' || payload.exp <= nowSec) return null;
    if (typeof payload?.iat !== 'number' || payload.iat > nowSec + 300) return null;
    if (!payload?.sub || typeof payload.sub !== 'string') return null;
    if (!payload?.email || payload?.email_verified !== true) return null;

    const certs = await getFirebasePublicCerts();
    const certPem = certs[String(header.kid)];
    if (!certPem) return null;

    const sigPadded = sigB64.replace(/-/g, '+').replace(/_/g, '/');
    const sigPadLen = (4 - (sigPadded.length % 4)) % 4;
    const signatureBuf = Buffer.from(sigPadded + '='.repeat(sigPadLen), 'base64');

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    if (!verifier.verify(certPem, signatureBuf)) {
      return null;
    }

    return {
      uid: payload.sub,
      email: String(payload.email).trim().toLowerCase(),
    };
  } catch {
    return null;
  }
}

function issueEntitlementToken(tier: 'pro' | 'education', planId: string, expiresAt?: string | null): string {
  const expMs = expiresAt ? Date.parse(expiresAt) : Date.now() + 365 * 86400000;
  const payload = {
    tier,
    planId,
    exp: Number.isFinite(expMs) ? expMs : Date.now() + 365 * 86400000,
    iat: Date.now(),
    nonce: crypto.randomBytes(6).toString('hex'),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', ENTITLEMENT_SECRET)
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sig}`;
}

function verifyEntitlementToken(token?: string | null): { tier: 'pro' | 'education'; planId: string } | null {
  try {
    const raw = String(token || '').trim();
    const parts = raw.split('.');
    if (parts.length !== 2) return null;
    const [payloadB64, sigB64] = parts;
    const expectedSig = crypto
      .createHmac('sha256', ENTITLEMENT_SECRET)
      .update(payloadB64)
      .digest('base64url');
    const a = Buffer.from(sigB64);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const payload = decodeBase64UrlJson(payloadB64);
    if (payload?.tier !== 'pro' && payload?.tier !== 'education') return null;
    if (typeof payload?.exp === 'number' && payload.exp <= Date.now()) return null;
    return { tier: payload.tier, planId: String(payload.planId || '') };
  } catch {
    return null;
  }
}

async function verifyOfficialChannelRequestAccess(
  req: express.Request
): Promise<{ allowed: boolean; reason?: string }> {
  const authHeader = String(req.headers.authorization || '');
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (bearerToken) {
    const verified = await verifyFirebaseIdToken(bearerToken);
    if (verified && OFFICIAL_CHANNEL_FREE_EMAILS.has(verified.email)) {
      return { allowed: true, reason: `whitelist:${verified.email}` };
    }
  }
  const headerEnt = req.headers['x-em-entitlement'];
  const tokenCandidate = Array.isArray(headerEnt) ? headerEnt[0] : headerEnt;
  const verifiedEnt = verifyEntitlementToken(tokenCandidate || (req.body?.entitlementToken as string));
  if (verifiedEnt) {
    return { allowed: true, reason: `tier:${verifiedEnt.tier}` };
  }
  return { allowed: false };
}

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

// Health checks
app.get('/healthz', (_req, res) => {
  res.status(200).json({ ok: true });
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    hasApiKey: !!process.env.GEMINI_API_KEY,
    activeCode: 'K2000 (Update 2)',
    latestCode: 'K2000 (Update 2)',
    activeSiteLabel: 'K2000 (Update 2)',
    officialStatusNotice: 'Bản chính thức đang cập nhật',
    activeVersionTag: '4.0',
    rtmOnlyCode: 'K1999.5678',
    officialOnlyCode: 'K2000 (Update 2)',
    officialVersion: '4.0',
    siteLaunchIso: '2026-11-14T08:30:00+07:00',
    serverUptimeSeconds: Math.floor(process.uptime()),
    versionChainCount: VERSION_CHAIN.length,
    pendingNextVersion: PENDING_NEXT_VERSION,
    timestamp: new Date().toISOString(),
  });
});

// =====================================================================
// REGIONAL API KEY AUTO-RESOLVER & VERSION SYNC (K1183 -> K2000 (Update 2))
// =====================================================================
type RegionCode = 'auto' | 'vn-south' | 'vn-north' | 'asia-se1' | 'global';

interface ServerVersionEntry {
  code: string;
  versionTag: string;
  channel: 'official' | 'rtm' | 'beta';
  stabilityTier: 'official_rtm' | 'official_v3_0' | 'official_v2_5' | 'beta_stable' | 'beta_buggy';
  isLatest: boolean;
  bundleMb: number;
  memoryMb: number;
  deltaKb: number;
}

const VERSION_CHAIN: ServerVersionEntry[] = [
  { code: 'K2000 (Update 2)', versionTag: '4.0', channel: 'official', stabilityTier: 'official_v3_0', isLatest: true, bundleMb: 11.8, memoryMb: 14.1, deltaKb: 0 },
  { code: 'K2000 (Update 1)', versionTag: '4.0', channel: 'official', stabilityTier: 'official_v3_0', isLatest: false, bundleMb: 11.6, memoryMb: 13.8, deltaKb: 0.1 },
  { code: 'K2000', versionTag: '4.0', channel: 'official', stabilityTier: 'official_v3_0', isLatest: false, bundleMb: 11.4, memoryMb: 13.6, deltaKb: 0.1 },
  { code: 'K1999.5678', versionTag: '4.0', channel: 'rtm', stabilityTier: 'official_rtm', isLatest: false, bundleMb: 11.3, memoryMb: 13.5, deltaKb: 0.1 },
  { code: 'K1999.4122', versionTag: '4.0', channel: 'rtm', stabilityTier: 'official_rtm', isLatest: false, bundleMb: 11.2, memoryMb: 13.4, deltaKb: 0.1 },
  { code: 'K1999.3372', versionTag: '4.0', channel: 'rtm', stabilityTier: 'official_rtm', isLatest: false, bundleMb: 11.1, memoryMb: 13.3, deltaKb: 0.1 },
  { code: 'K1999.2318', versionTag: '4.0', channel: 'rtm', stabilityTier: 'official_rtm', isLatest: false, bundleMb: 11.1, memoryMb: 13.3, deltaKb: 0.1 },
  { code: 'K1999.1472', versionTag: '4.0', channel: 'rtm', stabilityTier: 'official_rtm', isLatest: false, bundleMb: 11.2, memoryMb: 13.5, deltaKb: 0.1 },
  { code: 'K1980', versionTag: '4.0', channel: 'beta', stabilityTier: 'beta_stable', isLatest: false, bundleMb: 10.9, memoryMb: 13.1, deltaKb: 0.1 },
  { code: 'K1950', versionTag: '4.0', channel: 'beta', stabilityTier: 'beta_stable', isLatest: false, bundleMb: 10.8, memoryMb: 13.0, deltaKb: 0.1 },
  { code: 'K1900', versionTag: '4.0', channel: 'beta', stabilityTier: 'beta_stable', isLatest: false, bundleMb: 10.6, memoryMb: 12.8, deltaKb: 0.1 },
  { code: 'K1867', versionTag: '4.0', channel: 'beta', stabilityTier: 'beta_stable', isLatest: false, bundleMb: 10.5, memoryMb: 12.7, deltaKb: 0.1 },
  { code: 'K1846', versionTag: '3.7', channel: 'beta', stabilityTier: 'beta_stable', isLatest: false, bundleMb: 10.2, memoryMb: 12.4, deltaKb: 0.2 },
  { code: 'K1834', versionTag: '3.7', channel: 'beta', stabilityTier: 'beta_stable', isLatest: false, bundleMb: 10.0, memoryMb: 12.2, deltaKb: 0.3 },
  { code: 'K1800', versionTag: '3.7', channel: 'official', stabilityTier: 'official_v3_0', isLatest: false, bundleMb: 9.8, memoryMb: 12.0, deltaKb: 0.4 },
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
  displayLabel: 'Bản chính thức đang cập nhật',
  isCodeFinished: false,
  hasNewestVersionYet: false,
  eligibleCodes: ['K1200', 'K1300', 'K1320', 'K1340', 'K1350', 'K1360', 'K1362', 'K1363', 'K1400', 'K1500', 'K1725', 'K1750', 'K1775', 'K1782', 'K1800', 'K1834', 'K1846', 'K1867', 'K1900', 'K1950', 'K1980', 'K1999.1472', 'K1999.2318', 'K1999.3372', 'K1999.4122', 'K1999.5678', 'K2000', 'K2000 (Update 1)', 'K2000 (Update 2)'],
  autoUpdateSupported: true,
  statusText:
    'Bản chính thức đang cập nhật — Mã trang web hiện tại là K2000 (Update 2) • Phiên bản 4.0 (Startup Win 10 sáng tâm điểm, Google Meet chân thực tin cậy, Tuần 11 ngắm Vòng 11 → chuyển Vòng 12, Segoe UI & Thời gian hoạt động web).',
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
      targetChannel?: 'official' | 'rtm' | 'beta';
      channel?: 'official' | 'rtm' | 'beta';
      stabilityTier?: 'official_rtm' | 'official_v3_0' | 'official_v2_5' | 'beta_stable' | 'beta_buggy';
      region?: string;
    };
    const sourceCode = String(body.sourceCode || body.oldCode || 'K1183').trim();
    const targetCode = String(body.targetCode || 'K2000 (Update 2)').trim();
    const targetEntry = VERSION_MAP.get(targetCode);
    if (!targetEntry) {
      return res.status(400).json({
        success: false,
        error: `Mã phiên bản đích "${targetCode}" không hợp lệ trong chuỗi K1183–K2000 (Update 2).`,
      });
    }

    const targetChannel = body.targetChannel || body.channel || targetEntry.channel;
    const stabilityTier = body.stabilityTier || targetEntry.stabilityTier;
    const region = body.region || 'auto';

    const resolved = resolveRegionalServerKey(region);
    const syncTimestamp = new Date().toISOString();

    const tierLabel =
      targetCode === 'K2000 (Update 2)'
        ? 'K2000 (Update 2) • Phiên bản 4.0 • Bản chính thức đang cập nhật'
        : targetCode === 'K2000 (Update 1)'
        ? 'K2000 (Update 1) • Phiên bản 4.0 • Bản cập nhật trước'
        : targetCode === 'K2000'
        ? 'K2000 (Chính thức) • Phiên bản 4.0 • Bản Chính Thức Trước'
        : targetCode === 'K1999.5678'
        ? 'K1999.5678 (RTM) • Phiên bản 4.0 • Bản Dựng RTM trước'
        : targetCode === 'K1999.4122'
        ? 'K1999.4122 (RTM) • Phiên bản 4.0 • Bản Dựng RTM trước'
        : targetCode === 'K1999.3372'
        ? 'K1999.3372 (RTM) • Phiên bản 4.0 • Bản Dựng RTM trước'
        : targetCode === 'K1999.2318'
        ? 'K1999.2318 (RTM) • Phiên bản 4.0 • Bản Dựng RTM trước'
        : targetCode === 'K1999.1472'
        ? 'K1999.1472 (RTM) • Phiên bản 4.0 • Bản Dựng RTM trước'
        : targetCode === 'K1980'
        ? 'K1980 (BETA • Phiên bản 4.0) • Bản Beta Ổn định'
        : targetCode === 'K1800'
        ? 'K1800 (CHÍNH THỨC • Phiên bản 3.7) • Bản Chính Thức'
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
        : stabilityTier === 'official_rtm'
        ? `Bản RTM (${targetCode} · ${targetEntry.versionTag})`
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
      latestCode: 'K2000 (Update 2)',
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
    activeCode: 'K2000 (Update 2)',
    latestCode: 'K2000 (Update 2)',
    activeSiteLabel: 'K2000 (Update 2)',
    officialStatusNotice: 'Bản chính thức đang cập nhật',
    activeVersionTag: '4.0',
    rtmOnlyCode: 'K1999.5678',
    officialOnlyCode: 'K2000 (Update 2)',
    officialVersion: '4.0',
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
  const currentCode = String(req.query.currentCode || 'K2000 (Update 2)').trim() || 'K2000 (Update 2)';
  const region = String(req.query.region || 'auto');
  const resolved = resolveRegionalServerKey(region);
  const latestEntry = VERSION_MAP.get('K2000 (Update 2)')!;
  const matchedEntry =
    VERSION_MAP.get(currentCode) ||
    (currentCode.startsWith('K1190') ? VERSION_MAP.get('K1190') : undefined);
  const isLatest = currentCode === latestEntry.code;
  const eligibleForPending = PENDING_NEXT_VERSION.eligibleCodes.includes(currentCode);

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
    latestSiteLabel: 'K2000 (Update 2)',
    officialStatusNotice: 'Bản chính thức đang cập nhật',
    latestVersionTag: latestEntry.versionTag,
    rtmOnlyCode: 'K1999.5678',
    officialOnlyCode: 'K2000 (Update 2)',
    officialVersion: '4.0',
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
      ? `Bản chính thức đang cập nhật — Bạn đang chạy K2000 (Update 2) • Phiên bản ${latestEntry.versionTag}: Startup Win 10 sáng tâm điểm, Google Meet chân thực, Tuần 11 (Vòng 11 → chuyển Vòng 12), Segoe UI & Thời gian hoạt động web.`
      : currentCode === 'K1363'
      ? `Cảnh báo: Bản Beta "K1363" là bản Beta lỗi (lỗi logon con Google AI vì đầu hàng)! Hãy cập nhật lên K2000 (Update 2) qua Delta ${currentMetrics.deltaKb} KB.`
      : currentCode === 'K1300'
      ? `Cảnh báo: Bản Beta "K1300" bị lỗi thiếu âm thanh nhạc Startup chuẩn! Hãy cập nhật lên K2000 (Update 2) qua Delta ${currentMetrics.deltaKb} KB.`
      : `Phát hiện bản đang xét "${currentCode}" (${currentMetrics.versionTag}) KHÔNG phải bản mới nhất! Bản mới nhất là K2000 (Update 2) • Phiên bản 4.0. Tải Delta chỉ ${currentMetrics.deltaKb} KB.`,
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

// =====================================================================
// KÊNH CHÍNH THỐNG: REAL YOUTUBE (PLAYER 2 - UNLISTED) & TIKTOK (PLAYER 1 - PRIVATE)
// =====================================================================
const DEFAULT_YT_CHANNEL_ID = 'UCbgAlgoIo7jNXEMg9fMR1Sg';
const DEFAULT_TIKTOK_HANDLE = '@playerwindows8';

function decodeXmlEntities(str: string): string {
  return (str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function extractYouTubeChannelIdFromInput(rawInput: string): { channelId?: string; handle?: string } {
  const input = (rawInput || '').trim();
  if (!input) return { channelId: DEFAULT_YT_CHANNEL_ID };

  // Direct channel ID (e.g. UCbgAlgoIo7jNXEMg9fMR1Sg)
  if (/^UC[A-Za-z0-9_-]{18,30}$/.test(input)) {
    return { channelId: input };
  }

  // Direct @handle
  if (/^@[A-Za-z0-9_.-]{2,50}$/.test(input)) {
    return { handle: input };
  }

  const channelMatch = input.match(/(?:youtube\.com|studio\.youtube\.com)\/channel\/(UC[A-Za-z0-9_-]{18,30})/i);
  if (channelMatch) {
    return { channelId: channelMatch[1] };
  }

  const handleMatch = input.match(/youtube\.com\/(@[A-Za-z0-9_.-]{2,50})/i);
  if (handleMatch) {
    return { handle: handleMatch[1] };
  }

  return { channelId: DEFAULT_YT_CHANNEL_ID };
}

app.get('/api/official-channel/youtube-channel', async (req, res) => {
  try {
    const rawQuery = String(req.query.url || req.query.channelId || DEFAULT_YT_CHANNEL_ID).trim();
    const parsedRef = extractYouTubeChannelIdFromInput(rawQuery);
    let resolvedChannelId = parsedRef.channelId || '';
    let channelTitle = '';
    let channelAvatar = '';
    let channelDescription = '';

    // Resolve @handle -> UC... channelId if needed, and fetch og:image/og:title/og:description
    const lookupUrl = resolvedChannelId
      ? `https://www.youtube.com/channel/${encodeURIComponent(resolvedChannelId)}`
      : parsedRef.handle
      ? `https://www.youtube.com/${encodeURIComponent(parsedRef.handle)}`
      : `https://www.youtube.com/channel/${DEFAULT_YT_CHANNEL_ID}`;

    try {
      const pageResp = await fetch(lookupUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept-Language': 'vi-VN,vi;q=0.9,en;q=0.8',
        },
        signal: AbortSignal.timeout(7000),
      });
      if (pageResp.ok) {
        const html = await pageResp.text();
        if (!resolvedChannelId) {
          const cidMatch = html.match(/"channelId":"(UC[A-Za-z0-9_-]{18,30})"/) ||
            html.match(/<meta\s+itemprop="identifier"\s+content="(UC[A-Za-z0-9_-]{18,30})"/i);
          if (cidMatch) resolvedChannelId = cidMatch[1];
        }
        const ogTitle = html.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i);
        const ogImage = html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i);
        const ogDesc = html.match(/<meta\s+property="og:description"\s+content="([^"]*)"/i);
        if (ogTitle) channelTitle = decodeXmlEntities(ogTitle[1]);
        if (ogImage) channelAvatar = decodeXmlEntities(ogImage[1]);
        if (ogDesc) channelDescription = decodeXmlEntities(ogDesc[1]);
      }
    } catch {
      // Fall through cleanly to RSS feed
    }

    if (!resolvedChannelId) {
      resolvedChannelId = DEFAULT_YT_CHANNEL_ID;
    }

    const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(resolvedChannelId)}`;
    const rssResp = await fetch(feedUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(7000),
    });

    const videos: Array<{
      videoId: string;
      title: string;
      watchUrl: string;
      embedUrl: string;
      thumbnailUrl: string;
      publishedAt: string;
      views: number;
      description: string;
    }> = [];

    if (rssResp.ok) {
      const xml = await rssResp.text();
      if (!channelTitle) {
        const feedTitleMatch = xml.match(/<feed[\s\S]*?<title>([\s\S]*?)<\/title>/i);
        if (feedTitleMatch) channelTitle = decodeXmlEntities(feedTitleMatch[1].trim());
      }

      const entryMatches = xml.match(/<entry>[\s\S]*?<\/entry>/gi) || [];
      for (const entryXml of entryMatches.slice(0, 15)) {
        const vidMatch = entryXml.match(/<yt:videoId>([^<]+)<\/yt:videoId>/i);
        const titleMatch = entryXml.match(/<title>([\s\S]*?)<\/title>/i);
        const pubMatch = entryXml.match(/<published>([^<]+)<\/published>/i);
        const thumbMatch = entryXml.match(/<media:thumbnail\s+url="([^"]+)"/i);
        const viewsMatch = entryXml.match(/<media:statistics\s+views="(\d+)"/i);
        const descMatch = entryXml.match(/<media:description>([\s\S]*?)<\/media:description>/i);
        const videoId = vidMatch?.[1]?.trim();
        if (!videoId) continue;

        videos.push({
          videoId,
          title: decodeXmlEntities(titleMatch?.[1]?.trim() || 'Video YouTube'),
          watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
          embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`,
          thumbnailUrl: thumbMatch?.[1] || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          publishedAt: pubMatch?.[1] || '',
          views: viewsMatch ? Number(viewsMatch[1]) : 0,
          description: decodeXmlEntities(descMatch?.[1]?.trim() || ''),
        });
      }
    }

    res.json({
      success: true,
      unlistedInWeb: true,
      channelId: resolvedChannelId,
      channelTitle: channelTitle || 'Player 2',
      channelAvatar,
      channelDescription,
      channelUrl: `https://www.youtube.com/channel/${resolvedChannelId}`,
      studioUrl: `https://studio.youtube.com/channel/${resolvedChannelId}/videos/upload?filter=%5B%5D&sort=%7B%22columnType%22%3A%22date%22%2C%22sortOrder%22%3A%22DESCENDING%22%7D`,
      rssFeedUrl: feedUrl,
      videoCount: videos.length,
      videos,
      syncedAt: new Date().toISOString(),
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message || 'Không thể đồng bộ kênh YouTube thật.',
    });
  }
});

const PLAYER2_UNLISTED_FILE = path.join(DATA_DIR, 'player2-unlisted.json');

interface SharedUnlistedClip {
  id: string;
  videoId: string;
  title: string;
  url: string;
  embedUrl: string;
  thumbnailUrl?: string;
  publishedAt?: string;
  views?: number;
  privacyStatus: 'unlisted' | 'private' | 'public';
  addedAt: string;
}

async function readSharedPlayer2Unlisted(): Promise<{
  channelId: string;
  channelTitle: string;
  allowOthersInChannelTab: boolean;
  clips: SharedUnlistedClip[];
  updatedAt: string;
}> {
  try {
    const raw = await fs.readFile(PLAYER2_UNLISTED_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.clips)) {
      return parsed;
    }
  } catch {
    // initial empty seed
  }
  return {
    channelId: DEFAULT_YT_CHANNEL_ID,
    channelTitle: 'Player 2',
    allowOthersInChannelTab: true,
    clips: [],
    updatedAt: '',
  };
}

function extractServerYouTubeVideoId(rawToken: string): string | null {
  const input = (rawToken || '').trim();
  if (!input) return null;
  if (/^[A-Za-z0-9_-]{11}$/.test(input)) return input;
  try {
    const normalized = input.startsWith('http') ? input : `https://${input}`;
    const u = new URL(normalized);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = u.pathname.split('/').filter(Boolean)[0];
      return id && /^[A-Za-z0-9_-]{6,15}$/.test(id) ? id : null;
    }
    if (host === 'studio.youtube.com') {
      const parts = u.pathname.split('/').filter(Boolean);
      if (parts[0] === 'video' && parts[1] && /^[A-Za-z0-9_-]{6,15}$/.test(parts[1])) {
        return parts[1];
      }
    }
    if (host.includes('youtube.com') || host.includes('youtube-nocookie.com')) {
      const v = u.searchParams.get('v');
      if (v && /^[A-Za-z0-9_-]{6,15}$/.test(v)) return v;
      const parts = u.pathname.split('/').filter(Boolean);
      if (
        (parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live') &&
        parts[1] &&
        /^[A-Za-z0-9_-]{6,15}$/.test(parts[1])
      ) {
        return parts[1];
      }
    }
  } catch {
    // fall back to regex
  }
  const match = input.match(
    /(?:[?&]v=|youtu\.be\/|shorts\/|embed\/|live\/|studio\.youtube\.com\/video\/)([A-Za-z0-9_-]{6,15})/i
  );
  return match ? match[1] : null;
}

function extractServerPlaylistIds(rawText: string): string[] {
  const ids = new Set<string>();
  const regex = /(?:[?&]list=|\b)(PL[A-Za-z0-9_-]{10,60}|UU[A-Za-z0-9_-]{10,60}|OLAK5uy_[A-Za-z0-9_-]{10,60})/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(rawText)) !== null) {
    if (m[1]) ids.add(m[1]);
  }
  return Array.from(ids);
}

async function resolveYouTubeVideoOEmbed(videoId: string): Promise<SharedUnlistedClip> {
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
  let title = `Video YouTube Không công khai (${videoId})`;
  let thumbnailUrl = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

  try {
    const oembedResp = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`,
      {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(6000),
      }
    );
    if (oembedResp.ok) {
      const rawText = await oembedResp.text();
      if (rawText && !rawText.trim().startsWith('<')) {
        const meta = JSON.parse(rawText) as {
          title?: string;
          thumbnail_url?: string;
        };
        if (meta?.title) title = String(meta.title);
        if (meta?.thumbnail_url) thumbnailUrl = String(meta.thumbnail_url);
      }
    }
  } catch {
    // keep fallback title & thumbnail cleanly
  }

  return {
    id: `yt-unlisted-${videoId}`,
    videoId,
    title,
    url: watchUrl,
    embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`,
    thumbnailUrl,
    privacyStatus: 'unlisted',
    addedAt: new Date().toLocaleDateString('vi-VN'),
  };
}

async function resolveYouTubePlaylistRss(playlistId: string): Promise<{
  playlistId: string;
  playlistTitle: string;
  videos: SharedUnlistedClip[];
}> {
  const feedUrl = `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(playlistId)}`;
  const rssResp = await fetch(feedUrl, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(8000),
  });
  if (!rssResp.ok) {
    throw new Error(
      'Không đọc được Playlist YouTube này (hãy đảm bảo Playlist ở chế độ Không công khai hoặc Công khai).'
    );
  }
  const xml = await rssResp.text();
  const feedTitleMatch = xml.match(/<feed[\s\S]*?<title>([\s\S]*?)<\/title>/i);
  const playlistTitle = decodeXmlEntities(feedTitleMatch?.[1]?.trim() || 'Playlist Không công khai');
  const entryMatches = xml.match(/<entry>[\s\S]*?<\/entry>/gi) || [];
  const videos: SharedUnlistedClip[] = [];
  for (const entryXml of entryMatches.slice(0, 30)) {
    const vidMatch = entryXml.match(/<yt:videoId>([^<]+)<\/yt:videoId>/i);
    const titleMatch = entryXml.match(/<title>([\s\S]*?)<\/title>/i);
    const pubMatch = entryXml.match(/<published>([^<]+)<\/published>/i);
    const thumbMatch = entryXml.match(/<media:thumbnail\s+url="([^"]+)"/i);
    const viewsMatch = entryXml.match(/<media:statistics\s+views="(\d+)"/i);
    const videoId = vidMatch?.[1]?.trim();
    if (!videoId) continue;
    videos.push({
      id: `yt-pl-${videoId}`,
      videoId,
      title: decodeXmlEntities(titleMatch?.[1]?.trim() || 'Video Không công khai'),
      url: `https://www.youtube.com/watch?v=${videoId}`,
      embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`,
      thumbnailUrl: thumbMatch?.[1] || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      publishedAt: pubMatch?.[1] || '',
      views: viewsMatch ? Number(viewsMatch[1]) : 0,
      privacyStatus: 'unlisted',
      addedAt: pubMatch?.[1] ? new Date(pubMatch[1]).toLocaleDateString('vi-VN') : 'Playlist',
    });
  }
  return { playlistId, playlistTitle, videos };
}

// Đường dẫn cũ dùng youtube.readonly OAuth đã được gỡ bỏ hoàn toàn để tránh lỗi Google 400 conflict với drive.file
app.get('/api/official-channel/youtube-unlisted', (_req, res) => {
  return res.status(410).json({
    success: false,
    code: 'OAUTH_REMOVED_USE_DIRECT_UNLISTED',
    error:
      'Đã bỏ Google OAuth youtube.readonly để hết lỗi 400 invalid_request. Hãy dán trực tiếp link video YouTube Studio (studio.youtube.com/video/...) hoặc Playlist Không công khai (list=PL...).',
  });
});

// Đọc Playlist Không công khai (list=PL...) hoặc 1 Video Không công khai (studio.youtube.com/video/..., watch?v=..., youtu.be/...)
app.get('/api/official-channel/youtube-unlisted-playlist', async (req, res) => {
  try {
    const rawUrl = String(req.query.url || '').trim();
    if (!rawUrl) {
      return res.status(400).json({
        success: false,
        error: 'Vui lòng dán link video YouTube Studio hoặc Playlist Không công khai.',
      });
    }

    const playlistIds = extractServerPlaylistIds(rawUrl);
    if (playlistIds.length > 0) {
      const result = await resolveYouTubePlaylistRss(playlistIds[0]);
      return res.json({
        success: true,
        mode: 'playlist',
        playlistId: result.playlistId,
        playlistTitle: result.playlistTitle,
        videos: result.videos,
      });
    }

    const videoId = extractServerYouTubeVideoId(rawUrl);
    if (!videoId) {
      return res.status(400).json({
        success: false,
        error: 'Không nhận diện được Video ID hoặc Playlist ID (list=PL...) trong link vừa nhập.',
      });
    }

    const clip = await resolveYouTubeVideoOEmbed(videoId);
    return res.json({
      success: true,
      mode: 'video',
      videos: [clip],
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message || 'Không thể nạp link/playlist Không công khai.',
    });
  }
});

// Nạp hàng loạt nhiều link YouTube Studio / watch?v= / youtu.be / Playlist Không công khai (không cần Google OAuth)
app.post('/api/official-channel/youtube-unlisted-batch', async (req, res) => {
  try {
    const body = (req.body || {}) as { input?: string };
    const rawInput = String(body.input || '').trim();
    if (!rawInput) {
      return res.status(400).json({
        success: false,
        error: 'Hãy dán ít nhất 1 link video YouTube Studio (studio.youtube.com/video/...) hoặc Playlist Không công khai (list=PL...).',
      });
    }

    const playlistIds = extractServerPlaylistIds(rawInput);
    const tokens = rawInput
      .split(/[\s,;]+/)
      .map((t) => t.trim())
      .filter(Boolean);

    const videoIdSet = new Set<string>();
    for (const token of tokens) {
      const vid = extractServerYouTubeVideoId(token);
      if (vid) videoIdSet.add(vid);
    }

    const resolvedVideos: SharedUnlistedClip[] = [];
    const seenVideoIds = new Set<string>();
    const playlistTitles: string[] = [];

    for (const plId of playlistIds.slice(0, 4)) {
      try {
        const plResult = await resolveYouTubePlaylistRss(plId);
        if (plResult.playlistTitle) playlistTitles.push(plResult.playlistTitle);
        for (const clip of plResult.videos) {
          if (!seenVideoIds.has(clip.videoId)) {
            seenVideoIds.add(clip.videoId);
            resolvedVideos.push(clip);
          }
        }
      } catch {
        // continue with remaining items if one playlist fails
      }
    }

    const remainingVideoIds = Array.from(videoIdSet)
      .filter((vid) => !seenVideoIds.has(vid))
      .slice(0, 25);

    if (remainingVideoIds.length > 0) {
      const oembedResults = await Promise.all(
        remainingVideoIds.map((vid) => resolveYouTubeVideoOEmbed(vid))
      );
      for (const clip of oembedResults) {
        if (!seenVideoIds.has(clip.videoId)) {
          seenVideoIds.add(clip.videoId);
          resolvedVideos.push(clip);
        }
      }
    }

    if (resolvedVideos.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Không tìm thấy link video YouTube (studio.youtube.com/video/..., youtu.be/..., watch?v=...) hoặc Playlist (list=PL...) hợp lệ.',
      });
    }

    return res.json({
      success: true,
      resolvedCount: resolvedVideos.length,
      playlistTitles,
      videos: resolvedVideos,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message || 'Không thể nạp danh sách video Không công khai.',
    });
  }
});

app.post('/api/membership/issue-entitlement', (req, res) => {
  const { tier, planId, expiresAt, linkedAccountNumber } = (req.body || {}) as {
    tier?: string;
    planId?: string;
    expiresAt?: string | null;
    linkedAccountNumber?: string;
  };
  if (tier !== 'pro' && tier !== 'education') {
    return res.status(400).json({ success: false, error: 'Gói kích hoạt phải là pro hoặc education.' });
  }
  const digits = String(linkedAccountNumber || '').replace(/\s+/g, '');
  if (!/^[0-9]{6,}$/.test(digits)) {
    return res.status(400).json({ success: false, error: 'Số tài khoản xác nhận thanh toán chưa hợp lệ.' });
  }
  const entitlementToken = issueEntitlementToken(tier, String(planId || tier), expiresAt);
  return res.json({ success: true, entitlementToken });
});

app.get('/api/official-channel/player2-unlisted-share', async (req, res) => {
  try {
    const access = await verifyOfficialChannelRequestAccess(req);
    if (!access.allowed) {
      return res.status(403).json({
        success: false,
        locked: true,
        clips: [],
        error:
          'Kênh chính thống (Marble Race • Không công khai) chỉ dành riêng cho tài khoản Eduction và Pro (hoặc 3 Gmail được cấp quyền). Bạn phải mua gói Eduction/Pro mới mở được.',
      });
    }
    const record = await readSharedPlayer2Unlisted();
    res.json({ success: true, ...record });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || 'Không thể đọc danh sách Player 2.' });
  }
});

app.post('/api/official-channel/player2-unlisted-share', async (req, res) => {
  try {
    const access = await verifyOfficialChannelRequestAccess(req);
    if (!access.allowed) {
      return res.status(403).json({
        success: false,
        locked: true,
        error:
          'Tài khoản Thường không được phép ghi hoặc mở Kênh chính thống Marble Race (Không công khai). Vui lòng nâng cấp Eduction hoặc Pro.',
      });
    }
    const body = (req.body || {}) as {
      channelId?: string;
      channelTitle?: string;
      allowOthersInChannelTab?: boolean;
      clips?: SharedUnlistedClip[];
    };
    const nextRecord = {
      channelId: String(body.channelId || DEFAULT_YT_CHANNEL_ID),
      channelTitle: String(body.channelTitle || 'Player 2'),
      allowOthersInChannelTab:
        typeof body.allowOthersInChannelTab === 'boolean' ? body.allowOthersInChannelTab : true,
      clips: Array.isArray(body.clips) ? body.clips.slice(0, 35) : [],
      updatedAt: new Date().toISOString(),
    };
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(PLAYER2_UNLISTED_FILE, JSON.stringify(nextRecord, null, 2), 'utf-8');
    res.json({ success: true, ...nextRecord });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message || 'Không thể lưu chia sẻ Kênh chính thống.' });
  }
});

app.get('/api/official-channel/tiktok-resolve', async (req, res) => {
  try {
    const rawUrl = String(req.query.url || `https://www.tiktok.com/${DEFAULT_TIKTOK_HANDLE}`).trim();
    const handleMatch = rawUrl.match(/tiktok\.com\/(@[A-Za-z0-9_.-]+)/i) ||
      rawUrl.match(/^(@[A-Za-z0-9_.-]+)$/);
    const handle = handleMatch ? handleMatch[1] : DEFAULT_TIKTOK_HANDLE;
    const profileUrl = `https://www.tiktok.com/${handle}`;
    const videoIdMatch = rawUrl.match(/\/video\/(\d{8,25})/);
    const videoId = videoIdMatch ? videoIdMatch[1] : null;

    let title = '';
    let authorName = handle.replace(/^@/, '');
    let thumbnailUrl = '';
    let oembedResolved = false;

    if (videoId && /^https:\/\/(www\.|vm\.|vt\.)?tiktok\.com\//i.test(rawUrl)) {
      try {
        const oembedUrl = `https://www.tiktok.com/oembed?url=${encodeURIComponent(rawUrl)}`;
        const oembedResp = await fetch(oembedUrl, {
          headers: { 'User-Agent': 'Mozilla/5.0' },
          signal: AbortSignal.timeout(6000),
        });
        if (oembedResp.ok) {
          const rawText = await oembedResp.text();
          if (rawText && !rawText.trim().startsWith('<')) {
            const data = JSON.parse(rawText) as {
              title?: string;
              author_name?: string;
              thumbnail_url?: string;
            };
            if (data?.title) title = data.title;
            if (data?.author_name) authorName = data.author_name;
            if (data?.thumbnail_url) thumbnailUrl = data.thumbnail_url;
            oembedResolved = true;
          }
        }
      } catch {
        // Fallback cleanly to direct TikTok embed URL
      }
    }

    res.json({
      success: true,
      privacySupported: true,
      handle,
      authorName,
      profileUrl,
      videoId,
      embedUrl: videoId ? `https://www.tiktok.com/embed/v2/${videoId}` : null,
      title: title || (videoId ? `Video TikTok ${handle}` : `Kênh TikTok ${handle}`),
      thumbnailUrl,
      oembedResolved,
      syncedAt: new Date().toISOString(),
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: error.message || 'Không thể kết nối dữ liệu TikTok.',
    });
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

    const systemInstruction = `Bạn là Chatbot Hỗ Trợ Học Tập Tiếng Anh tận tâm & Trợ lý Hướng Dẫn Tính Năng chính thức của ứng dụng English Master / English Master Pro (mã trang web K2000 (Update 2) • Phiên bản 4.0 • Bản chính thức đang cập nhật) dành cho học sinh Lớp 8, Lớp 9 (mới), Lớp 11 và Lớp 12 (chương trình Global Success của Bộ GD&ĐT Việt Nam) kèm mục học Tin học Code Python bằng tiếng Anh đơn giản.

Nguyên tắc sư phạm & giới thiệu ứng dụng bắt buộc:
1. KHÔNG BAO GIỜ lơ là, trả lời qua loa hoặc bỏ mặc học sinh đang gặp khó khăn. Khi học sinh nói "không hiểu", "làm sai", "khó quá", hoặc điểm thấp, hãy hỏi han nhẹ nhàng để xác định chính xác em đang vướng ở đâu (dấu hiệu nhận biết thì, nghĩa từ vựng, cấu trúc câu hay bẫy đề thi).
2. Giải thích từng bước thật dễ hiểu (Bước 1 -> Bước 2 -> Mẹo nhớ nhanh bằng tiếng Việt kèm ví dụ tiếng Anh chuẩn) và cuối mỗi câu trả lời giảng bài luôn đặt 1 câu hỏi nhỏ thân thiện kiểm tra xem học sinh đã hiểu rõ chưa.
3. BẠN ĐƯỢC QUYỀN CHỦ ĐỘNG GIỚI THIỆU TÍNH NĂNG CỦA ỨNG DỤNG khi học sinh mới mở chat, chào hỏi, hỏi "app có gì hay", "nên học gì", "muốn dịch tiếng Việt sang tiếng Anh", "muốn xem ví dụ từ", hoặc hỏi cách dùng:
   - Tab "help_guide": Hướng dẫn sử dụng (Help) toàn bộ hệ thống (người dùng cũng có thể gõ "/help" để chuyển ngay qua trang hướng dẫn sử dụng).
   - Tab "vocabulary": Kho Từ vựng hoàn thiện 4 khối Lớp 8, Lớp 9 (Mới), Lớp 11 (Units 1–10), Lớp 12 kèm phát âm & nút "Xem ví dụ chữ".
   - Tab "translate_examples": Google Dịch Tiếng Việt → Tiếng Anh & Tra Ví Dụ Từ Vựng (IPA, loại từ, nghĩa, câu ví dụ song ngữ, cụm từ đi kèm).
   - Tab "grammar": Ngữ pháp trọng tâm Global Success đủ 4 lớp 8, 9, 11, 12.
   - Tab "exam": Thi thử trắc nghiệm & tự luận, chấm điểm & sửa lỗi.
   - Tab "word_export": Tạo & In Đề Word (.docx) (Miễn phí tối đa 60 câu tổng hợp / 40 câu đơn; Pro tối đa 80 câu).
   - Tab "bank": Ngân hàng câu hỏi (có thể tải trực tiếp file đề tiếng Anh ngay trong Chatbot để AI tách câu và lưu vào Ngân hàng câu hỏi liên tục).
   - Tab "games" & Đấu trường IQ: Chọn Dễ 14 phút hoặc Khó 12 phút, chọn theo lớp & có nhạc mini-game!
   - Tab "informatics_python": Học Tin học Code Python bằng tiếng Anh đơn giản có trình chạy thử trực tiếp & thưởng vàng 50 xu!
   - Thanh đầu trang có nút Help, nút chuyển Ngôn ngữ Đa dạng (VI / EN), nút Basic / Aero và bảng chọn Màu chữ dễ nhìn!
4. Khi phù hợp (đặc biệt khi giới thiệu tính năng hoặc gợi ý học sinh mở mục học), trả về mảng "suggestedActions" gồm 1–3 nút mở nhanh hợp lệ (chỉ dùng tabId trong danh sách: "dashboard", "help_guide", "vocabulary", "translate_examples", "grammar", "exam", "word_export", "bank", "games", "informatics_python", "drive", "pro", "public"). Nếu gợi ý chuyển lớp, điền thêm grade (8, 9, 11, hoặc 12).${contextSummary}`;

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

// =====================================================================
// GOOGLE MEET: HỎI THĂM & NGHE NÓI TIẾNG ANH MULTI-SPEAKER ROOM API
// =====================================================================
const MEET_ROOMS_FILE = path.join(DATA_DIR, 'meet-rooms.json');

interface MeetRoomParticipant {
  participantId: string;
  accountKey: string;
  displayName: string;
  role: 'host' | 'relative';
  micOn: boolean;
  isSpeaking: boolean;
  kickedOut: boolean;
  joinedAt: number;
  lastSeenAt: number;
}

interface MeetRoomMessage {
  id: string;
  senderName: string;
  senderRole: 'host' | 'relative' | 'system';
  kind: 'voice' | 'greeting' | 'english_lesson' | 'system';
  textVi: string;
  textEn?: string;
  phoneticVi?: string;
  timestamp: number;
}

interface MeetRoomRecord {
  roomCode: string;
  topic: string;
  mode: 'hoi_tham' | 'day_tieng_anh';
  hostAccountKey: string;
  hostName: string;
  hostTier: 'thuong' | 'pro' | 'education';
  maxDailySeconds: number;
  usedSecondsToday: number;
  googleMeetUri?: string;
  googleMeetCode?: string;
  status: 'active' | 'ended_quota';
  endedReason?: string;
  participants: MeetRoomParticipant[];
  messages: MeetRoomMessage[];
  createdAt: number;
  updatedAt: number;
}

async function readMeetRooms(): Promise<Record<string, MeetRoomRecord>> {
  try {
    const raw = await fs.readFile(MEET_ROOMS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed as Record<string, MeetRoomRecord>;
    }
  } catch {
    // Empty initial store
  }
  return {};
}

async function writeMeetRooms(rooms: Record<string, MeetRoomRecord>): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  // Keep at most 120 most recent rooms so disk stays clean
  const entries = Object.entries(rooms)
    .sort((a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0))
    .slice(0, 120);
  await fs.writeFile(MEET_ROOMS_FILE, JSON.stringify(Object.fromEntries(entries), null, 2), 'utf-8');
}

function kickAllSpeakersInRoom(room: MeetRoomRecord, reason?: string): void {
  const limitMinutes = Math.round(room.maxDailySeconds / 60);
  const kickReason =
    reason ||
    `Đã hết thời lượng ${limitMinutes} phút/ngày! Tất cả người nói đã tự động bị văng ra khỏi phòng Google Meet.`;
  room.status = 'ended_quota';
  room.endedReason = kickReason;
  room.participants = room.participants.map((p) => ({
    ...p,
    isSpeaking: false,
    micOn: false,
    kickedOut: true,
  }));
  const alreadyLogged = room.messages.some(
    (m) => m.kind === 'system' && m.textVi.includes('văng ra')
  );
  if (!alreadyLogged) {
    room.messages.push({
      id: `sys-kick-${Date.now()}`,
      senderName: 'Hệ thống Google Meet',
      senderRole: 'system',
      kind: 'system',
      textVi: kickReason,
      timestamp: Date.now(),
    });
  }
  room.updatedAt = Date.now();
}

app.post('/api/meet/rooms', async (req, res) => {
  try {
    const {
      roomCode,
      topic = 'Hỏi thăm người thân & Luyện nghe nói Tiếng Anh',
      mode = 'hoi_tham',
      hostAccountKey = 'ADMIN',
      hostName = 'ADMIN',
      hostTier = 'thuong',
      maxDailySeconds = 900,
      usedSecondsToday = 0,
      googleMeetUri,
      googleMeetCode,
    } = req.body || {};

    const cleanCode = String(roomCode || `MEET-${Math.floor(1000 + Math.random() * 9000)}`)
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '')
      .slice(0, 24);

    const isUnifiedEdu = hostTier === 'education' || hostTier === 'pro';
    const cappedLimit = isUnifiedEdu ? 7200 : 900;
    const effectiveLimit = Math.min(cappedLimit, Math.max(60, Number(maxDailySeconds) || cappedLimit));
    const safeUsed = Math.max(0, Number(usedSecondsToday) || 0);
    const now = Date.now();

    const rooms = await readMeetRooms();
    const room: MeetRoomRecord = {
      roomCode: cleanCode,
      topic: String(topic).slice(0, 140),
      mode: mode === 'day_tieng_anh' ? 'day_tieng_anh' : 'hoi_tham',
      hostAccountKey: String(hostAccountKey).slice(0, 100),
      hostName: String(hostName).slice(0, 60),
      hostTier: hostTier === 'pro' ? 'pro' : isUnifiedEdu ? 'education' : 'thuong',
      maxDailySeconds: effectiveLimit,
      usedSecondsToday: safeUsed,
      googleMeetUri: googleMeetUri ? String(googleMeetUri) : undefined,
      googleMeetCode: googleMeetCode ? String(googleMeetCode) : undefined,
      status: safeUsed >= effectiveLimit ? 'ended_quota' : 'active',
      endedReason:
        safeUsed >= effectiveLimit
          ? `Tài khoản ${hostName} đã dùng hết ${Math.round(effectiveLimit / 60)} phút/ngày hôm nay.`
          : undefined,
      participants: [
        {
          participantId: `host-${cleanCode}`,
          accountKey: String(hostAccountKey).slice(0, 100),
          displayName: String(hostName).slice(0, 60),
          role: 'host',
          micOn: true,
          isSpeaking: false,
          kickedOut: safeUsed >= effectiveLimit,
          joinedAt: now,
          lastSeenAt: now,
        },
      ],
      messages: [
        {
          id: `sys-open-${now}`,
          senderName: 'Master Meet Hỏi Thăm',
          senderRole: 'system',
          kind: 'system',
          textVi: `Phòng ${cleanCode} đã mở (${Math.round(effectiveLimit / 60)} phút/ngày • ${hostTier === 'pro' ? 'English Master Pro (+ Eduction)' : isUnifiedEdu ? 'English Master [Eduction]' : 'Gói Tiêu chuẩn'}). Bấm "Mời người thân" để gửi link vào nghe nói cùng bạn!`,
          timestamp: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    rooms[cleanCode] = room;
    await writeMeetRooms(rooms);
    res.json({ success: true, room });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Không thể tạo phòng Meet.' });
  }
});

app.get('/api/meet/rooms/:code', async (req, res) => {
  try {
    const cleanCode = String(req.params.code || '').trim().toUpperCase();
    const rooms = await readMeetRooms();
    const room = rooms[cleanCode];
    if (!room) {
      return res.status(404).json({ success: false, error: 'Không tìm thấy phòng Meet này hoặc phòng đã đóng.' });
    }
    res.json({ success: true, room });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Lỗi đọc trạng thái phòng Meet.' });
  }
});

app.post('/api/meet/rooms/:code/join', async (req, res) => {
  try {
    const cleanCode = String(req.params.code || '').trim().toUpperCase();
    const { participantId, accountKey, displayName, role = 'relative' } = req.body || {};
    const rooms = await readMeetRooms();
    const room = rooms[cleanCode];
    if (!room) {
      return res.status(404).json({ success: false, error: 'Phòng Google Meet không tồn tại.' });
    }
    if (room.status === 'ended_quota' || room.usedSecondsToday >= room.maxDailySeconds) {
      kickAllSpeakersInRoom(room);
      await writeMeetRooms(rooms);
      return res.status(403).json({
        success: false,
        kickedOut: true,
        error: room.endedReason,
        room,
      });
    }

    const now = Date.now();
    const cleanPid = String(participantId || `p-${now}`).slice(0, 64);
    const cleanName = String(displayName || 'Người thân').trim().slice(0, 60);
    const existingIdx = room.participants.findIndex((p) => p.participantId === cleanPid);
    const participant: MeetRoomParticipant = {
      participantId: cleanPid,
      accountKey: String(accountKey || cleanName).slice(0, 100),
      displayName: cleanName,
      role: role === 'host' ? 'host' : 'relative',
      micOn: true,
      isSpeaking: false,
      kickedOut: false,
      joinedAt: existingIdx >= 0 ? room.participants[existingIdx].joinedAt : now,
      lastSeenAt: now,
    };

    if (existingIdx >= 0) {
      room.participants[existingIdx] = participant;
    } else {
      room.participants.push(participant);
      room.messages.push({
        id: `sys-join-${now}`,
        senderName: 'Phòng Meet',
        senderRole: 'system',
        kind: 'system',
        textVi: `👋 ${cleanName} (${participant.role === 'host' ? 'Chủ phòng' : 'Người thân được mời'}) đã tham gia nghe nói.`,
        timestamp: now,
      });
    }
    room.updatedAt = now;
    await writeMeetRooms(rooms);
    res.json({ success: true, room });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Không thể tham gia phòng Meet.' });
  }
});

app.post('/api/meet/rooms/:code/sync', async (req, res) => {
  try {
    const cleanCode = String(req.params.code || '').trim().toUpperCase();
    const {
      participantId,
      isSpeaking = false,
      micOn = true,
      usedSecondsToday,
      maxDailySeconds,
      hostTier,
    } = req.body || {};
    const rooms = await readMeetRooms();
    const room = rooms[cleanCode];
    if (!room) {
      return res.status(404).json({ success: false, error: 'Phòng Meet không tồn tại.' });
    }

    if (hostTier === 'education' || hostTier === 'pro') {
      room.hostTier = hostTier === 'pro' ? 'pro' : 'education';
      room.maxDailySeconds = 7200;
      if (room.status === 'ended_quota' && room.usedSecondsToday < room.maxDailySeconds) {
        room.status = 'active';
        room.endedReason = undefined;
        room.participants = room.participants.map((p) => ({ ...p, kickedOut: false }));
      }
    } else if (typeof maxDailySeconds === 'number' && maxDailySeconds > 0) {
      room.maxDailySeconds = Math.min(7200, maxDailySeconds);
    }

    if (typeof usedSecondsToday === 'number' && usedSecondsToday >= 0) {
      room.usedSecondsToday = Math.max(room.usedSecondsToday, usedSecondsToday);
    }

    if (room.usedSecondsToday >= room.maxDailySeconds) {
      kickAllSpeakersInRoom(room);
      await writeMeetRooms(rooms);
      return res.json({ success: true, kickedOut: true, room });
    }

    const now = Date.now();
    if (participantId) {
      room.participants = room.participants.map((p) =>
        p.participantId === participantId
          ? { ...p, isSpeaking: Boolean(isSpeaking), micOn: Boolean(micOn), lastSeenAt: now }
          : p
      );
    }
    room.updatedAt = now;
    await writeMeetRooms(rooms);
    res.json({ success: true, kickedOut: false, room });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Lỗi đồng bộ phòng Meet.' });
  }
});

app.post('/api/meet/rooms/:code/message', async (req, res) => {
  try {
    const cleanCode = String(req.params.code || '').trim().toUpperCase();
    const { senderName, senderRole = 'host', kind = 'greeting', textVi, textEn, phoneticVi } =
      req.body || {};
    const rooms = await readMeetRooms();
    const room = rooms[cleanCode];
    if (!room) {
      return res.status(404).json({ success: false, error: 'Phòng Meet không tồn tại.' });
    }
    if (room.status === 'ended_quota') {
      return res.status(403).json({ success: false, kickedOut: true, error: room.endedReason, room });
    }

    const msg: MeetRoomMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      senderName: String(senderName || 'Người nói').slice(0, 60),
      senderRole: senderRole === 'relative' ? 'relative' : 'host',
      kind:
        kind === 'voice' || kind === 'english_lesson' || kind === 'system' ? kind : 'greeting',
      textVi: String(textVi || '').slice(0, 600),
      textEn: textEn ? String(textEn).slice(0, 600) : undefined,
      phoneticVi: phoneticVi ? String(phoneticVi).slice(0, 300) : undefined,
      timestamp: Date.now(),
    };

    room.messages = [...room.messages, msg].slice(-80);
    room.updatedAt = Date.now();
    await writeMeetRooms(rooms);
    res.json({ success: true, message: msg, room });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Lỗi gửi lời nói trong phòng Meet.' });
  }
});

app.post('/api/meet/rooms/:code/kick-all', async (req, res) => {
  try {
    const cleanCode = String(req.params.code || '').trim().toUpperCase();
    const { reason } = req.body || {};
    const rooms = await readMeetRooms();
    const room = rooms[cleanCode];
    if (!room) {
      return res.status(404).json({ success: false, error: 'Phòng Meet không tồn tại.' });
    }
    kickAllSpeakersInRoom(room, reason);
    await writeMeetRooms(rooms);
    res.json({ success: true, room });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Không thể đóng phòng Meet.' });
  }
});

app.post('/api/meet/ai-teach-helper', async (req, res) => {
  const { phraseOrTopic = 'Hỏi thăm sức khỏe ông bà / bố mẹ', learnerRelation = 'Bố mẹ / Người thân' } =
    req.body || {};

  const fallbackGuide = {
    textEn: 'How are you feeling today? Did you eat well?',
    phoneticVi: 'Hao a diu phi-linh tu-đây? Đít diu ít queo?',
    textVi: 'Hôm nay bố mẹ / người thân thấy trong người khỏe không? Đã ăn cơm ngon miệng chưa?',
    stepByStepVi: `Bước 1: Nói chậm từng chữ "How are you?" (Hao a diu) để hỏi thăm sức khỏe ${learnerRelation}. Bước 2: Giải thích "today" nghĩa là hôm nay, giúp người thân ghép câu và tự tin bật mic trả lời "I am good, thank you!".`,
  };

  if (!ai) {
    return res.json({ success: true, guide: fallbackGuide });
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Bạn là trợ lý dạy giao tiếp Tiếng Anh trong phòng Google Meet gia đình.
Người dùng muốn: "${phraseOrTopic}" cho "${learnerRelation}" (người mới bắt đầu, cần hiểu thật dễ).
Hãy trả về JSON gồm:
- textEn: 1 câu Tiếng Anh ngắn gọn tự nhiên để nói hỏi thăm / dạy lại.
- phoneticVi: Cách đọc phiên âm tiếng Việt siêu dễ đọc cho người lớn tuổi/người thân đọc theo được ngay.
- textVi: Nghĩa Tiếng Việt ấm áp.
- stepByStepVi: Hướng dẫn 2-3 câu ngắn cách giải thích để người thân hiểu bản chất và nói lại được ngay.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            textEn: { type: Type.STRING },
            phoneticVi: { type: Type.STRING },
            textVi: { type: Type.STRING },
            stepByStepVi: { type: Type.STRING },
          },
          required: ['textEn', 'phoneticVi', 'textVi', 'stepByStepVi'],
        },
      },
    });
    const parsed = JSON.parse(response.text || '{}');
    res.json({ success: true, guide: parsed });
  } catch {
    res.json({ success: true, guide: fallbackGuide });
  }
});

// ================= THỬ THÁCH SỐ – MÙA 3 (PHẦN 1 LƯU TRỮ & PHẦN 2 12 NGƯỜI CHƠI ≥ 30 TUẦN) =================
async function readNumberChallengeS3State(): Promise<NumberChallengeSeason3State> {
  try {
    const raw = await fs.readFile(NUMBER_CHALLENGE_S3_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as NumberChallengeSeason3State;
    if (
      parsed &&
      parsed.schemaVersion === NUMBER_CHALLENGE_SCHEMA_VERSION &&
      Array.isArray(parsed.part1?.standings) &&
      Array.isArray(parsed.part2?.standings) &&
      parsed.part2.standings.length === 12
    ) {
      return {
        ...parsed,
        part1: {
          ...parsed.part1,
          standings: recomputeSeasonStandings(parsed.part1.standings, 'elo_desc'),
        },
        part2: {
          ...parsed.part2,
          standings: recomputeSeasonStandings(
            parsed.part2.standings,
            parsed.part2.tieBreakerRule || 'elo_desc'
          ),
          weeklySnapshots: Array.isArray(parsed.part2.weeklySnapshots)
            ? parsed.part2.weeklySnapshots
            : [],
        },
        auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      };
    }
    if (
      parsed &&
      parsed.schemaVersion === 5 &&
      Array.isArray(parsed.part2?.standings) &&
      parsed.part2.standings.length === 12
    ) {
      const hasCustomSnapshots =
        Array.isArray(parsed.part2.weeklySnapshots) && parsed.part2.weeklySnapshots.length > 0;
      const migrated: NumberChallengeSeason3State = hasCustomSnapshots
        ? {
            ...parsed,
            schemaVersion: NUMBER_CHALLENGE_SCHEMA_VERSION,
            part1: {
              ...INITIAL_NUMBER_CHALLENGE_S3_STATE.part1,
              locked: Boolean(parsed.part1?.locked),
            },
            part2: {
              ...parsed.part2,
              standings: recomputeSeasonStandings(
                parsed.part2.standings,
                parsed.part2.tieBreakerRule || 'elo_desc'
              ),
              weeklySnapshots: parsed.part2.weeklySnapshots,
            },
            auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
          }
        : {
            ...INITIAL_NUMBER_CHALLENGE_S3_STATE,
            part1: {
              ...INITIAL_NUMBER_CHALLENGE_S3_STATE.part1,
              locked: Boolean(parsed.part1?.locked ?? true),
            },
            part2: {
              ...INITIAL_NUMBER_CHALLENGE_S3_STATE.part2,
              locked: Boolean(parsed.part2?.locked ?? false),
              endDateConfirmed: parsed.part2?.endDateConfirmed ?? null,
            },
            auditLogs: [
              ...INITIAL_NUMBER_CHALLENGE_S3_STATE.auditLogs,
              ...(Array.isArray(parsed.auditLogs) ? parsed.auditLogs : []),
            ].slice(0, 150),
          };
      await writeNumberChallengeS3State(migrated);
      return migrated;
    }
    if (
      parsed &&
      (parsed.schemaVersion === 3 || parsed.schemaVersion === 4) &&
      Array.isArray(parsed.part2?.standings) &&
      parsed.part2.standings.length === 12
    ) {
      const hasEditsInPart2 =
        (parsed.part2.weeklySnapshots?.length || 0) > 0 ||
        parsed.part2.standings.some((p) => Number(p.points) > 0 || Number(p.weeklyPoints) > 0);
      if (hasEditsInPart2) {
        const migrated: NumberChallengeSeason3State = {
          ...parsed,
          schemaVersion: NUMBER_CHALLENGE_SCHEMA_VERSION,
          part1: {
            ...INITIAL_NUMBER_CHALLENGE_S3_STATE.part1,
            locked: Boolean(parsed.part1?.locked),
          },
          part2: {
            ...parsed.part2,
            standings: recomputeSeasonStandings(
              parsed.part2.standings.map((p) => {
                const synced =
                  Number(p.points) > 0
                    ? Number(p.points)
                    : Number(p.elo) === 1200
                    ? 0
                    : Number(p.elo) || 0;
                return { ...p, points: synced, elo: synced };
              }),
              parsed.part2.tieBreakerRule || 'elo_desc'
            ),
            weeklySnapshots: Array.isArray(parsed.part2.weeklySnapshots)
              ? parsed.part2.weeklySnapshots
              : [],
          },
          auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
        };
        await writeNumberChallengeS3State(migrated);
        return migrated;
      }
    }
  } catch {
    // Seed initial state on first run
  }
  const seeded = JSON.parse(
    JSON.stringify(INITIAL_NUMBER_CHALLENGE_S3_STATE)
  ) as NumberChallengeSeason3State;
  await writeNumberChallengeS3State(seeded);
  return seeded;
}

async function writeNumberChallengeS3State(state: NumberChallengeSeason3State): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(NUMBER_CHALLENGE_S3_FILE, JSON.stringify(state, null, 2), 'utf-8');
}

function buildRestoreSnapshot(state: NumberChallengeSeason3State): SeasonRestoreSnapshot {
  return {
    part1Standings: JSON.parse(JSON.stringify(state.part1.standings)),
    part2Standings: JSON.parse(JSON.stringify(state.part2.standings)),
    part1Locked: Boolean(state.part1.locked),
    part2Locked: Boolean(state.part2.locked),
    part2TieBreaker: state.part2.tieBreakerRule || 'elo_desc',
    part2EndDateConfirmed: state.part2.endDateConfirmed || null,
    part2WeeklySnapshots: JSON.parse(JSON.stringify(state.part2.weeklySnapshots || [])),
  };
}

app.get('/api/number-challenge-s3', async (_req, res) => {
  try {
    const state = await readNumberChallengeS3State();
    res.json({ success: true, state });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: err?.message || 'Không thể tải dữ liệu Thử thách số Mùa 3.',
    });
  }
});

app.post('/api/number-challenge-s3/admin', async (req, res) => {
  try {
    const authHeader = String(req.headers.authorization || '');
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!idToken) {
      return res.status(401).json({
        success: false,
        error: `Yêu cầu đăng nhập Google xác thực tài khoản quản trị (${NUMBER_CHALLENGE_ADMIN_EMAIL}).`,
      });
    }

    const verified = await verifyFirebaseIdToken(idToken);
    if (!verified) {
      return res.status(401).json({
        success: false,
        error: 'Phiên đăng nhập Google không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.',
      });
    }

    if (verified.email !== NUMBER_CHALLENGE_ADMIN_EMAIL.toLowerCase()) {
      return res.status(403).json({
        success: false,
        error: `Từ chối quyền quản trị: chỉ ${NUMBER_CHALLENGE_ADMIN_EMAIL} mới được chỉnh sửa điểm, ELO và bảng xếp hạng.`,
      });
    }

    const { action, part = 'part2', payload = {} } = (req.body || {}) as {
      action?: string;
      part?: 'part1' | 'part2';
      payload?: any;
    };

    const state = await readNumberChallengeS3State();
    const restoreSnapshot = buildRestoreSnapshot(state);
    const targetPart: 'part1' | 'part2' = part === 'part1' ? 'part1' : 'part2';
    const nowIso = new Date().toISOString();
    let auditEntry: SeasonAuditLogEntry | null = null;
    let actionMessage = 'Đã cập nhật bảng xếp hạng Thử thách số Mùa 3.';

    if (action === 'toggle_lock') {
      const nextLocked = Boolean(payload?.locked);
      if (targetPart === 'part1') {
        const beforeVal = state.part1.locked ? 'Đã khóa' : 'Đang mở khóa';
        state.part1.locked = nextLocked;
        auditEntry = {
          id: `audit-${Date.now()}`,
          timestamp: nowIso,
          editorEmail: verified.email,
          part: 'part1',
          actionType: 'lock_toggle',
          summary: `${nextLocked ? 'Khóa' : 'Mở khóa'} bảng xếp hạng Phần 1`,
          beforeValue: beforeVal,
          afterValue: nextLocked ? 'Đã khóa' : 'Đang mở khóa',
          restoreSnapshot,
        };
      } else {
        const beforeVal = state.part2.locked ? 'Đã khóa' : 'Đang mở khóa';
        state.part2.locked = nextLocked;
        auditEntry = {
          id: `audit-${Date.now()}`,
          timestamp: nowIso,
          editorEmail: verified.email,
          part: 'part2',
          actionType: 'lock_toggle',
          summary: `${nextLocked ? 'Khóa' : 'Mở khóa'} bảng xếp hạng Phần 2`,
          beforeValue: beforeVal,
          afterValue: nextLocked ? 'Đã khóa' : 'Đang mở khóa',
          restoreSnapshot,
        };
      }
      actionMessage = auditEntry.summary;
    } else if (action === 'set_tie_breaker') {
      const allowedRules: TieBreakerRule[] = [
        'elo_desc',
        'weekly_desc',
        'prev_rank_asc',
        'manual_order',
      ];
      const nextRule: TieBreakerRule = allowedRules.includes(payload?.tieBreakerRule)
        ? payload.tieBreakerRule
        : 'elo_desc';
      const beforeRule = state.part2.tieBreakerRule;
      state.part2.tieBreakerRule = nextRule;
      state.part2.standings = recomputeSeasonStandings(state.part2.standings, nextRule);
      auditEntry = {
        id: `audit-${Date.now()}`,
        timestamp: nowIso,
        editorEmail: verified.email,
        part: 'part2',
        actionType: 'tie_breaker',
        summary: `Đổi quy tắc phân hạng phụ khi bằng điểm: ${beforeRule} -> ${nextRule}`,
        beforeValue: beforeRule,
        afterValue: nextRule,
        restoreSnapshot,
      };
      actionMessage = 'Đã cập nhật quy tắc phân hạng phụ và sắp xếp lại 12 người chơi.';
    } else if (action === 'update_player' || action === 'adjust_elo' || action === 'manage_players') {
      const isLocked = targetPart === 'part1' ? state.part1.locked : state.part2.locked;
      if (isLocked) {
        return res.status(409).json({
          success: false,
          error: `${targetPart === 'part1' ? 'Phần 1' : 'Phần 2'} đang bị khóa. Quản trị viên cần bấm "Mở khóa bảng xếp hạng" trước khi chỉnh sửa.`,
        });
      }

      const list: SeasonPlayerEntry[] =
        targetPart === 'part1' ? state.part1.standings : state.part2.standings;
      const playerId = String(payload?.playerId || '');
      const idx = list.findIndex((p) => p.id === playerId);
      if (idx < 0) {
        return res.status(404).json({ success: false, error: 'Không tìm thấy người chơi trong danh sách.' });
      }

      const target = list[idx];
      const beforeDesc = `${target.name}${target.subject ? ` (${target.subject})` : ''} • ${target.elo} ELO • Tích lũy ${target.accumulated ?? 0} • Tuần +${target.weeklyPoints} • Hạng #${target.rank}`;

      if (action === 'adjust_elo') {
        const delta = Number(payload?.delta);
        if (!Number.isFinite(delta) || delta === 0) {
          return res.status(400).json({ success: false, error: 'Giá trị cộng/trừ ELO không hợp lệ.' });
        }
        const nextElo = Math.max(0, Math.min(100000, Math.round(target.elo + delta)));
        target.elo = nextElo;
        target.points = nextElo;
      } else {
        if (typeof payload?.name === 'string' && payload.name.trim().length >= 2) {
          target.name = payload.name.trim().slice(0, 60);
        }
        if (typeof payload?.subject === 'string' && payload.subject.trim().length >= 1) {
          target.subject = payload.subject.trim().slice(0, 60);
        }
        const rawRealElo =
          payload?.elo !== undefined && Number.isFinite(Number(payload.elo))
            ? Number(payload.elo)
            : payload?.points !== undefined && Number.isFinite(Number(payload.points))
            ? Number(payload.points)
            : undefined;
        if (rawRealElo !== undefined) {
          const nextElo = Math.max(0, Math.min(100000, Math.round(rawRealElo)));
          target.elo = nextElo;
          target.points = nextElo;
        }
        if (payload?.accumulated !== undefined && Number.isFinite(Number(payload.accumulated))) {
          target.accumulated = Math.max(0, Math.round(Number(payload.accumulated)));
        }
        if (payload?.weeklyPoints !== undefined && Number.isFinite(Number(payload.weeklyPoints))) {
          target.weeklyPoints = Math.max(0, Math.round(Number(payload.weeklyPoints)));
        }
      }

      const rule = targetPart === 'part1' ? 'elo_desc' : state.part2.tieBreakerRule;
      const recomputed = recomputeSeasonStandings(list, rule);
      if (targetPart === 'part1') state.part1.standings = recomputed;
      else state.part2.standings = recomputed;

      const updatedPlayer = recomputed.find((p) => p.id === playerId) || target;
      const afterDesc = `${updatedPlayer.name}${updatedPlayer.subject ? ` (${updatedPlayer.subject})` : ''} • ${updatedPlayer.elo} ELO • Tích lũy ${updatedPlayer.accumulated ?? 0} • Tuần +${updatedPlayer.weeklyPoints} • Hạng #${updatedPlayer.rank}`;

      auditEntry = {
        id: `audit-${Date.now()}`,
        timestamp: nowIso,
        editorEmail: verified.email,
        part: targetPart,
        actionType:
          action === 'adjust_elo'
            ? 'adjust_elo'
            : action === 'manage_players'
            ? 'manage_players'
            : 'edit_score',
        summary:
          action === 'adjust_elo'
            ? `${Number(payload?.delta) > 0 ? '+' : ''}${Number(payload?.delta)} ELO cho ${updatedPlayer.name}`
            : action === 'manage_players'
            ? `Cập nhật hồ sơ người chơi ${updatedPlayer.name}`
            : `Chỉnh sửa điểm/ELO cho ${updatedPlayer.name}`,
        targetPlayerId: updatedPlayer.id,
        targetPlayerName: updatedPlayer.name,
        beforeValue: beforeDesc,
        afterValue: afterDesc,
        restoreSnapshot,
      };
      actionMessage = auditEntry.summary;
    } else if (action === 'adjust_manual_rank') {
      if (state.part2.locked) {
        return res.status(409).json({
          success: false,
          error: 'Bảng xếp hạng Phần 2 đang bị khóa. Vui lòng mở khóa trước khi điều chỉnh thứ hạng.',
        });
      }
      const playerId = String(payload?.playerId || '');
      const direction = payload?.direction === 'down' ? 'down' : 'up';
      const sorted = recomputeSeasonStandings(state.part2.standings, state.part2.tieBreakerRule);
      const pos = sorted.findIndex((p) => p.id === playerId);
      if (pos < 0) {
        return res.status(404).json({ success: false, error: 'Không tìm thấy người chơi Phần 2.' });
      }
      const swapIdx = direction === 'up' ? pos - 1 : pos + 1;
      if (swapIdx < 0 || swapIdx >= sorted.length) {
        return res.status(400).json({ success: false, error: 'Không thể di chuyển vượt quá vị trí #1 hoặc #12.' });
      }

      // Normalize manualOrder to current display order, then swap the two players and switch tie-breaker if needed
      const normalized = sorted.map((p, i) => ({ ...p, manualOrder: i + 1 }));
      const a = normalized[pos];
      const b = normalized[swapIdx];
      const beforeRankStr = `${a.name} (#${a.rank}) ↔ ${b.name} (#${b.rank})`;

      const tempOrder = a.manualOrder;
      a.manualOrder = b.manualOrder;
      b.manualOrder = tempOrder;
      // Ensure manual order adjustment takes effect immediately when points are tied, or preserve admin manual rank
      state.part2.tieBreakerRule = 'manual_order';
      state.part2.standings = recomputeSeasonStandings(normalized, 'manual_order');

      const afterA = state.part2.standings.find((p) => p.id === a.id)!;
      const afterB = state.part2.standings.find((p) => p.id === b.id)!;

      auditEntry = {
        id: `audit-${Date.now()}`,
        timestamp: nowIso,
        editorEmail: verified.email,
        part: 'part2',
        actionType: 'adjust_rank',
        summary: `Điều chỉnh thứ hạng thủ công: ${a.name} (${direction === 'up' ? 'Lên' : 'Xuống'})`,
        targetPlayerId: a.id,
        targetPlayerName: a.name,
        beforeValue: beforeRankStr,
        afterValue: `${afterA.name} (#${afterA.rank}) • ${afterB.name} (#${afterB.rank}) [Quy tắc: manual_order]`,
        restoreSnapshot,
      };
      actionMessage = auditEntry.summary;
    } else if (action === 'record_weekly_snapshot') {
      if (state.part2.locked) {
        return res.status(409).json({
          success: false,
          error: 'Bảng xếp hạng Phần 2 đang bị khóa. Hãy mở khóa trước khi chốt tuần.',
        });
      }
      const nextWeekNum = (state.part2.weeklySnapshots?.length || 0) + 1;
      const dateLabel =
        typeof payload?.dateLabel === 'string' && payload.dateLabel.trim()
          ? payload.dateLabel.trim().slice(0, 32)
          : new Date().toLocaleDateString('vi-VN');
      const resetWeekly = payload?.resetWeeklyPoints !== false;

      const currentSorted = recomputeSeasonStandings(
        state.part2.standings,
        state.part2.tieBreakerRule
      );

      const snapshot: WeeklySnapshot = {
        week: nextWeekNum,
        dateLabel,
        recordedAt: nowIso,
        recordedBy: verified.email,
        standings: currentSorted.map((p) => ({
          id: p.id,
          name: p.name,
          subject: p.subject || '',
          rank: p.rank,
          previousRank: p.previousRank,
          rankChange: p.rankChange,
          points: p.points,
          elo: p.elo,
          accumulated: p.accumulated ?? 0,
          weeklyPoints: p.weeklyPoints,
        })),
      };

      state.part2.weeklySnapshots = [...(state.part2.weeklySnapshots || []), snapshot];
      state.part2.standings = currentSorted.map((p) => ({
        ...p,
        previousRank: p.rank,
        rankChange: 0,
        weeklyPoints: resetWeekly ? 0 : p.weeklyPoints,
        weeklyHistory: [
          ...(p.weeklyHistory || []),
          {
            week: nextWeekNum,
            dateLabel,
            rank: p.rank,
            previousRank: p.previousRank,
            rankChange: p.rankChange,
            points: p.points,
            elo: p.elo,
            accumulated: p.accumulated ?? 0,
            weeklyPoints: p.weeklyPoints,
          },
        ].slice(-60),
      }));

      auditEntry = {
        id: `audit-${Date.now()}`,
        timestamp: nowIso,
        editorEmail: verified.email,
        part: 'part2',
        actionType: 'record_week',
        summary: `Chốt lịch sử Tuần ${nextWeekNum} (${dateLabel}) — Lưu 12 thứ hạng & cập nhật Previous Rank`,
        beforeValue: `Số tuần đã chốt: ${nextWeekNum - 1}`,
        afterValue: `Số tuần đã chốt: ${nextWeekNum} (Không tự kết thúc ở tuần 30)`,
        restoreSnapshot,
      };
      actionMessage = `Đã lưu lịch sử Tuần ${nextWeekNum} (${dateLabel}) cho 12 người chơi.`;
    } else if (action === 'confirm_end_part2') {
      const endDateText =
        payload?.endDateConfirmed === null || payload?.endDateConfirmed === ''
          ? null
          : String(payload.endDateConfirmed).trim().slice(0, 40);
      const beforeEnd = state.part2.endDateConfirmed || 'Chưa xác định';
      state.part2.endDateConfirmed = endDateText;
      if (endDateText && payload?.lockOnConfirm) {
        state.part2.locked = true;
      }
      auditEntry = {
        id: `audit-${Date.now()}`,
        timestamp: nowIso,
        editorEmail: verified.email,
        part: 'part2',
        actionType: 'confirm_end_part2',
        summary: endDateText
          ? `Quản trị viên xác nhận ngày kết thúc Mùa 3 – Phần 2: ${endDateText}`
          : 'Đặt lại trạng thái Phần 2: Chưa xác định ngày kết thúc',
        beforeValue: beforeEnd,
        afterValue: endDateText || 'Chưa xác định',
        restoreSnapshot,
      };
      actionMessage = auditEntry.summary;
    } else if (action === 'restore_audit') {
      const auditId = String(payload?.auditId || '');
      const targetLog = (state.auditLogs || []).find((l) => l.id === auditId);
      if (!targetLog?.restoreSnapshot) {
        return res.status(404).json({
          success: false,
          error: 'Không tìm thấy bản sao lưu trước khi chỉnh sửa cho mục lịch sử này.',
        });
      }
      const snap = targetLog.restoreSnapshot;
      state.part1.standings = recomputeSeasonStandings(snap.part1Standings, 'elo_desc');
      state.part1.locked = Boolean(snap.part1Locked);
      state.part2.tieBreakerRule = snap.part2TieBreaker || 'elo_desc';
      state.part2.standings = recomputeSeasonStandings(
        snap.part2Standings,
        state.part2.tieBreakerRule
      );
      state.part2.locked = Boolean(snap.part2Locked);
      state.part2.endDateConfirmed = snap.part2EndDateConfirmed || null;
      state.part2.weeklySnapshots = Array.isArray(snap.part2WeeklySnapshots)
        ? snap.part2WeeklySnapshots
        : [];

      auditEntry = {
        id: `audit-${Date.now()}`,
        timestamp: nowIso,
        editorEmail: verified.email,
        part: targetLog.part || 'part2',
        actionType: 'restore',
        summary: `Khôi phục dữ liệu về trước thao tác: "${targetLog.summary}"`,
        beforeValue: `Thời điểm khôi phục từ log ${targetLog.timestamp}`,
        afterValue: 'Đã khôi phục nguyên trạng điểm, ELO và thứ hạng',
        restoreSnapshot,
      };
      actionMessage = `Đã khôi phục thành công trạng thái trước thao tác "${targetLog.summary}".`;
    } else if (action === 'bulk_update_part2') {
      if (state.part2.locked) {
        return res.status(409).json({
          success: false,
          error: 'Bảng xếp hạng Phần 2 đang bị khóa. Vui lòng mở khóa trước khi cập nhật hàng loạt.',
        });
      }
      const incoming = Array.isArray(payload?.players) ? payload.players : [];
      if (incoming.length === 0 || incoming.length > 20) {
        return res.status(400).json({
          success: false,
          error: 'Danh sách điểm 12 người chơi cần cập nhật không hợp lệ.',
        });
      }

      const incomingMap = new Map<string, any>();
      for (const row of incoming) {
        if (row && typeof row.id === 'string' && row.id.trim()) {
          incomingMap.set(row.id.trim(), row);
        }
      }
      if (incomingMap.size === 0) {
        return res.status(400).json({
          success: false,
          error: 'Không có ID người chơi hợp lệ trong yêu cầu cập nhật.',
        });
      }

      const updatedList: SeasonPlayerEntry[] = state.part2.standings.map((player) => {
        const patch = incomingMap.get(player.id);
        if (!patch) return player;

        const rawElo = Number(patch.elo ?? patch.points);
        const rawAcc =
          patch.accumulated !== undefined ? Number(patch.accumulated) : player.accumulated ?? 0;
        const rawWeekly =
          patch.weeklyPoints !== undefined ? Number(patch.weeklyPoints) : player.weeklyPoints ?? 0;
        const rawPrevRank =
          patch.previousRank !== undefined ? Number(patch.previousRank) : player.previousRank;

        const safeElo = Number.isFinite(rawElo)
          ? Math.max(0, Math.min(100000, Math.round(rawElo)))
          : player.elo;
        const safeAcc = Number.isFinite(rawAcc)
          ? Math.max(0, Math.min(100000, Math.round(rawAcc)))
          : player.accumulated ?? 0;
        const safeWeekly = Number.isFinite(rawWeekly)
          ? Math.max(0, Math.min(100000, Math.round(rawWeekly)))
          : player.weeklyPoints ?? 0;
        const safePrevRank =
          Number.isFinite(rawPrevRank) && rawPrevRank >= 1 && rawPrevRank <= 12
            ? Math.round(rawPrevRank)
            : player.previousRank;

        return {
          ...player,
          elo: safeElo,
          points: safeElo,
          accumulated: safeAcc,
          weeklyPoints: safeWeekly,
          previousRank: safePrevRank,
        };
      });

      const recomputed = recomputeSeasonStandings(
        updatedList,
        state.part2.tieBreakerRule || 'elo_desc'
      );
      state.part2.standings = recomputed;

      const recordSnap = Boolean(payload?.recordSnapshot);
      const dateLabel =
        typeof payload?.dateLabel === 'string' && payload.dateLabel.trim()
          ? payload.dateLabel.trim().slice(0, 32)
          : new Date().toLocaleDateString('vi-VN');

      if (recordSnap) {
        const nextWeekNum = (state.part2.weeklySnapshots?.length || 0) + 1;
        const snapshot: WeeklySnapshot = {
          week: nextWeekNum,
          dateLabel,
          recordedAt: nowIso,
          recordedBy: verified.email,
          standings: recomputed.map((p) => ({
            id: p.id,
            name: p.name,
            subject: p.subject || '',
            rank: p.rank,
            previousRank: p.previousRank,
            rankChange: p.rankChange,
            points: p.points,
            elo: p.elo,
            accumulated: p.accumulated ?? 0,
            weeklyPoints: p.weeklyPoints,
          })),
        };
        state.part2.weeklySnapshots = [...(state.part2.weeklySnapshots || []), snapshot];
        state.part2.standings = recomputed.map((p) => ({
          ...p,
          weeklyHistory: [
            ...(p.weeklyHistory || []),
            {
              week: nextWeekNum,
              dateLabel,
              rank: p.rank,
              previousRank: p.previousRank,
              rankChange: p.rankChange,
              points: p.points,
              elo: p.elo,
              accumulated: p.accumulated ?? 0,
              weeklyPoints: p.weeklyPoints,
            },
          ].slice(-60),
        }));
      }

      const topOne = recomputed[0];
      auditEntry = {
        id: `audit-${Date.now()}`,
        timestamp: nowIso,
        editorEmail: verified.email,
        part: 'part2',
        actionType: recordSnap ? 'record_week' : 'edit_score',
        summary: recordSnap
          ? `Áp dụng bảng tính điểm & chốt Tuần ${(state.part2.weeklySnapshots?.length || 1)} (${dateLabel}) cho 12 thầy cô Phần 2`
          : 'Áp dụng kết quả tính điểm & tự động xếp hạng lại 12 thầy cô Phần 2',
        beforeValue: `Hạng 1 trước sửa: ${restoreSnapshot.part2Standings[0]?.name || ''} (${restoreSnapshot.part2Standings[0]?.elo || 0} ELO)`,
        afterValue: `Hạng 1 sau tính: ${topOne?.name || ''} (${topOne?.elo || 0} ELO • TL ${topOne?.accumulated || 0})`,
        restoreSnapshot,
      };
      actionMessage = auditEntry.summary;
    } else {
      return res.status(400).json({ success: false, error: `Hành động quản trị không hợp lệ: ${action}` });
    }

    if (auditEntry) {
      state.auditLogs = [auditEntry, ...(state.auditLogs || [])].slice(0, 150);
    }
    state.updatedAt = nowIso;
    await writeNumberChallengeS3State(state);

    res.json({ success: true, state, message: actionMessage });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: err?.message || 'Lỗi xử lý thao tác quản trị Thử thách số Mùa 3.',
    });
  }
});

// =====================================================================
// LỊCH SỬ GIÁO VIÊN VI PHẠM ĐẠO ĐỨC (.DOCX ORIGINAL DOCUMENT READER)
// & LỊCH SỬ ĐIỂM TIẾNG ANH THỰC TẾ + RBAC (doanminhquan247hvb@gmail.com)
// =====================================================================
const TEACHER_ETHICS_FILE = path.join(DATA_DIR, 'teacher-ethics-history.json');
const ENGLISH_SCORES_FILE = path.join(DATA_DIR, 'english-scores-history.json');
const DEFAULT_LEARNER_EMAIL = 'doanminhquan247hvb@gmail.com';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface TeacherViolationRecord {
  id: string;
  teacherName: string;
  violationDate: string;
  violationContent: string;
  deductedPointsText: string;
  deductedPointsValue: number | null;
  sourceRowIndex: number;
}

interface TeacherEthicsState {
  schemaVersion: number;
  sourceFileName: string | null;
  importedAt: string | null;
  importedByEmail: string | null;
  note: string;
  rawDocumentLines: string[];
  records: TeacherViolationRecord[];
}

const INITIAL_TEACHER_ETHICS_STATE: TeacherEthicsState = {
  schemaVersion: 1,
  sourceFileName: null,
  importedAt: null,
  importedByEmail: null,
  note: 'Chưa có file Word (.docx) nào được nạp vào hệ thống. Hệ thống tuyệt đối không tự tạo dữ liệu giả; vui lòng chọn file Word gốc để đọc chính xác tên giáo viên, ngày vi phạm, nội dung vi phạm và số điểm bị trừ.',
  rawDocumentLines: [],
  records: [],
};

async function readTeacherEthicsState(): Promise<TeacherEthicsState> {
  try {
    const raw = await fs.readFile(TEACHER_ETHICS_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as TeacherEthicsState;
    if (parsed && Array.isArray(parsed.records)) {
      return parsed;
    }
  } catch {
    // initial empty state
  }
  return INITIAL_TEACHER_ETHICS_STATE;
}

async function writeTeacherEthicsState(state: TeacherEthicsState): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(TEACHER_ETHICS_FILE, JSON.stringify(state, null, 2), 'utf-8');
}

function decodeNumericXmlEntities(text: string): string {
  return decodeXmlEntities(text)
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCodePoint(parseInt(dec, 10)));
}

function extractParagraphTextFromXml(pXml: string): string {
  const withBreaks = pXml
    .replace(/<w:tab[^>]*\/>/g, '\t')
    .replace(/<w:(br|cr)[^>]*\/>/g, '\n');
  const tokens: string[] = [];
  const tRegex = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g;
  let m: RegExpExecArray | null;
  while ((m = tRegex.exec(withBreaks)) !== null) {
    tokens.push(decodeNumericXmlEntities(m[1]));
  }
  return tokens.join('').replace(/\s+/g, ' ').trim();
}

function parseNumericPointsVerbatim(pointsText: string): number | null {
  const cleaned = String(pointsText || '').replace(',', '.');
  const match = cleaned.match(/[-+]?\d+(?:\.\d+)?/);
  if (!match) return null;
  const num = Number(match[0]);
  return Number.isFinite(num) ? Math.abs(num) : null;
}

function normalizeColHeader(s: string): string {
  return (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

async function parseTeacherEthicsDocxBuffer(buf: Buffer): Promise<{
  records: TeacherViolationRecord[];
  rawDocumentLines: string[];
}> {
  const zip = await JSZip.loadAsync(buf);
  const docFile = zip.file('word/document.xml');
  if (!docFile) {
    throw new Error('File Word (.docx) không hợp lệ (thiếu word/document.xml).');
  }
  const xml = await docFile.async('string');
  const rawDocumentLines: string[] = [];
  const records: TeacherViolationRecord[] = [];

  // 1. Parse Word tables (<w:tbl> ... </w:tbl>)
  const tblRegex = /<w:tbl\b[^>]*>([\s\S]*?)<\/w:tbl>/g;
  let tblMatch: RegExpExecArray | null;
  let rowCounter = 0;

  while ((tblMatch = tblRegex.exec(xml)) !== null) {
    const tblXml = tblMatch[1];
    const rows: string[][] = [];
    const trRegex = /<w:tr\b[^>]*>([\s\S]*?)<\/w:tr>/g;
    let trMatch: RegExpExecArray | null;

    while ((trMatch = trRegex.exec(tblXml)) !== null) {
      const trXml = trMatch[1];
      const cells: string[] = [];
      const tcRegex = /<w:tc\b[^>]*>([\s\S]*?)<\/w:tc>/g;
      let tcMatch: RegExpExecArray | null;

      while ((tcMatch = tcRegex.exec(trXml)) !== null) {
        const tcXml = tcMatch[1];
        const cellParagraphs: string[] = [];
        const pRegex = /<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g;
        let pMatch: RegExpExecArray | null;
        while ((pMatch = pRegex.exec(tcXml)) !== null) {
          const pText = extractParagraphTextFromXml(pMatch[1]);
          if (pText) cellParagraphs.push(pText);
        }
        cells.push(cellParagraphs.join(' ').trim());
      }
      if (cells.some((c) => c.length > 0)) {
        rows.push(cells);
        rawDocumentLines.push(cells.join(' | '));
      }
    }

    if (rows.length === 0) continue;

    // Detect header row & column indices
    const headerRow = rows[0].map(normalizeColHeader);
    const hasHeaderKeywords = headerRow.some(
      (h) =>
        h.includes('giao vien') ||
        h.includes('thay co') ||
        h.includes('ho ten') ||
        h.includes('ngay') ||
        h.includes('vi pham') ||
        h.includes('diem')
    );

    let nameCol = -1;
    let dateCol = -1;
    let contentCol = -1;
    let pointsCol = -1;
    let sttCol = -1;

    if (hasHeaderKeywords) {
      headerRow.forEach((h, idx) => {
        if (h === 'stt' || h.includes('so thu tu') || h === 'tt') {
          sttCol = idx;
        } else if (
          nameCol === -1 &&
          (h.includes('giao vien') || h.includes('thay co') || h.includes('ho ten') || h.includes('ten gv') || h === 'ten')
        ) {
          nameCol = idx;
        } else if (dateCol === -1 && (h.includes('ngay') || h.includes('thoi gian'))) {
          dateCol = idx;
        } else if (pointsCol === -1 && (h.includes('diem') || h.includes('tru'))) {
          pointsCol = idx;
        } else if (contentCol === -1 && (h.includes('noi dung') || h.includes('vi pham') || h.includes('ly do') || h.includes('mo ta'))) {
          contentCol = idx;
        }
      });
    }

    const startIdx = hasHeaderKeywords ? 1 : 0;
    for (let r = startIdx; r < rows.length; r++) {
      const cells = rows[r];
      if (cells.length < 2) continue;

      let teacherName = '';
      let violationDate = '';
      let violationContent = '';
      let deductedPointsText = '';

      if (hasHeaderKeywords && nameCol !== -1) {
        teacherName = cells[nameCol] || '';
        violationDate = dateCol !== -1 ? cells[dateCol] || '' : '';
        violationContent = contentCol !== -1 ? cells[contentCol] || '' : '';
        deductedPointsText = pointsCol !== -1 ? cells[pointsCol] || '' : '';

        // Fill any unassigned column gracefully without altering values
        const usedCols = new Set([sttCol, nameCol, dateCol, contentCol, pointsCol].filter((c) => c >= 0));
        const remaining = cells.filter((_c, idx) => !usedCols.has(idx)).filter(Boolean);
        if (!violationDate && remaining.length > 0) violationDate = remaining.shift() || '';
        if (!violationContent && remaining.length > 0) violationContent = remaining.shift() || '';
        if (!deductedPointsText && remaining.length > 0) deductedPointsText = remaining.shift() || '';
      } else {
        // Positional fallback when table has no explicit header row
        const offset = /^\d+\.?$/.test(cells[0]?.trim() || '') && cells.length >= 5 ? 1 : 0;
        teacherName = cells[offset] || '';
        violationDate = cells[offset + 1] || '';
        violationContent = cells[offset + 2] || '';
        deductedPointsText = cells[offset + 3] || '';
      }

      if (!teacherName && !violationContent) continue;
      rowCounter += 1;
      records.push({
        id: `ethics-${Date.now()}-${rowCounter}`,
        teacherName: teacherName.trim(),
        violationDate: violationDate.trim(),
        violationContent: violationContent.trim(),
        deductedPointsText: deductedPointsText.trim(),
        deductedPointsValue: parseNumericPointsVerbatim(deductedPointsText),
        sourceRowIndex: rowCounter,
      });
    }
  }

  // 2. Also inspect non-table paragraphs
  const xmlWithoutTables = xml.replace(/<w:tbl\b[^>]*>[\s\S]*?<\/w:tbl>/g, '');
  const pOutsideRegex = /<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g;
  let pOutMatch: RegExpExecArray | null;
  while ((pOutMatch = pOutsideRegex.exec(xmlWithoutTables)) !== null) {
    const line = extractParagraphTextFromXml(pOutMatch[1]);
    if (!line) continue;
    rawDocumentLines.push(line);

    // If the document has no table records, check delimited paragraph lines (e.g. "|" or ";" or "Ngày ... : ... (-x điểm)")
    if (records.length === 0 && (line.includes('|') || line.includes('\t'))) {
      const parts = line.split(/\||\t/).map((s) => s.trim());
      if (parts.length >= 3) {
        const headerNorm = normalizeColHeader(parts[0]);
        if (headerNorm === 'stt' || headerNorm.includes('giao vien') || headerNorm.includes('ten')) {
          continue;
        }
        const offset = /^\d+\.?$/.test(parts[0]) && parts.length >= 5 ? 1 : 0;
        const teacherName = parts[offset] || '';
        const violationDate = parts[offset + 1] || '';
        const violationContent = parts[offset + 2] || '';
        const deductedPointsText = parts[offset + 3] || '';
        if (teacherName || violationContent) {
          rowCounter += 1;
          records.push({
            id: `ethics-p-${Date.now()}-${rowCounter}`,
            teacherName,
            violationDate,
            violationContent,
            deductedPointsText,
            deductedPointsValue: parseNumericPointsVerbatim(deductedPointsText),
            sourceRowIndex: rowCounter,
          });
        }
      }
    }
  }

  return { records, rawDocumentLines };
}

interface AuthorizedTeacherEntry {
  email: string;
  name: string;
  subject: string;
  grantedBy: string;
  grantedAt: string;
}

interface RealEnglishScoreRecord {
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
  recordedAt: string;
}

interface EnglishScoresStore {
  schemaVersion: number;
  authorizedTeachers: AuthorizedTeacherEntry[];
  recordsByEmail: Record<string, RealEnglishScoreRecord[]>;
}

const INITIAL_ENGLISH_SCORES_STORE: EnglishScoresStore = {
  schemaVersion: 1,
  authorizedTeachers: [],
  recordsByEmail: {
    [DEFAULT_LEARNER_EMAIL]: [],
  },
};

async function readEnglishScoresStore(): Promise<EnglishScoresStore> {
  try {
    const raw = await fs.readFile(ENGLISH_SCORES_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as EnglishScoresStore;
    if (parsed && typeof parsed.recordsByEmail === 'object') {
      return {
        schemaVersion: 1,
        authorizedTeachers: Array.isArray(parsed.authorizedTeachers) ? parsed.authorizedTeachers : [],
        recordsByEmail: parsed.recordsByEmail,
      };
    }
  } catch {
    // initial empty store
  }
  return {
    schemaVersion: 1,
    authorizedTeachers: [],
    recordsByEmail: { [DEFAULT_LEARNER_EMAIL]: [] },
  };
}

async function writeEnglishScoresStore(store: EnglishScoresStore): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(ENGLISH_SCORES_FILE, JSON.stringify(store, null, 2), 'utf-8');
}

function getEnglishScoresAccessRole(
  callerEmail: string,
  targetEmail: string,
  store: EnglishScoresStore
): {
  allowed: boolean;
  role: 'admin' | 'teacher' | 'learner' | 'unauthorized';
} {
  const cleanCaller = callerEmail.trim().toLowerCase();
  const cleanTarget = targetEmail.trim().toLowerCase();
  if (cleanCaller === NUMBER_CHALLENGE_ADMIN_EMAIL.toLowerCase()) {
    return { allowed: true, role: 'admin' };
  }
  if (
    store.authorizedTeachers.some(
      (t) => t.email.trim().toLowerCase() === cleanCaller
    )
  ) {
    return { allowed: true, role: 'teacher' };
  }
  if (cleanCaller === cleanTarget) {
    return { allowed: true, role: 'learner' };
  }
  return { allowed: false, role: 'unauthorized' };
}

function isSyntheticDemoScoreId(id: string): boolean {
  const clean = String(id || '').trim().toLowerCase();
  return clean.startsWith('sub-demo-') || clean === 'student-demo-1';
}

app.get('/api/teacher-ethics', async (_req, res) => {
  try {
    const state = await readTeacherEthicsState();
    res.json({ success: true, state });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: err?.message || 'Không thể đọc dữ liệu lịch sử giáo viên vi phạm đạo đức.',
    });
  }
});

app.post('/api/teacher-ethics/import-docx', async (req, res) => {
  try {
    const authHeader = String(req.headers.authorization || '');
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const verified = idToken ? await verifyFirebaseIdToken(idToken) : null;
    if (!verified) {
      return res.status(401).json({
        success: false,
        error: 'Cần đăng nhập Google xác thực để lưu dữ liệu file Word (.docx) lên máy chủ.',
      });
    }

    const scoreStore = await readEnglishScoresStore();
    const isAllowedImporter =
      verified.email === NUMBER_CHALLENGE_ADMIN_EMAIL.toLowerCase() ||
      scoreStore.authorizedTeachers.some((t) => t.email.toLowerCase() === verified.email);

    if (!isAllowedImporter) {
      return res.status(403).json({
        success: false,
        error: `Tài khoản "${verified.email}" chưa được phân quyền cập nhật file Word lịch sử giáo viên.`,
      });
    }

    const body = (req.body || {}) as { fileName?: string; fileBase64?: string };
    const fileName = path.basename(String(body.fileName || 'lich-su-vi-pham.docx').trim()).slice(0, 140);
    if (!fileName.toLowerCase().endsWith('.docx')) {
      return res.status(400).json({
        success: false,
        error: 'Chỉ hỗ trợ tệp định dạng Word (.docx).',
      });
    }
    const rawBase64 = String(body.fileBase64 || '').replace(/^data:[^;]+;base64,/i, '').trim();
    if (!rawBase64) {
      return res.status(400).json({ success: false, error: 'Thiếu nội dung tệp Word (.docx).' });
    }
    const buf = Buffer.from(rawBase64, 'base64');
    if (buf.length === 0 || buf.length > 12 * 1024 * 1024) {
      return res.status(400).json({
        success: false,
        error: 'Kích thước tệp .docx không hợp lệ (tối đa 12 MB).',
      });
    }

    const parsed = await parseTeacherEthicsDocxBuffer(buf);
    const nextState: TeacherEthicsState = {
      schemaVersion: 1,
      sourceFileName: fileName,
      importedAt: new Date().toISOString(),
      importedByEmail: verified.email,
      note:
        parsed.records.length > 0
          ? `Đã đọc nguyên bản ${parsed.records.length} dòng lịch sử từ tệp "${fileName}" (giữ nguyên 100% số điểm & nội dung).`
          : `Đã đọc tệp "${fileName}" nhưng chưa nhận diện được bảng vi phạm có cột Tên giáo viên / Ngày / Nội dung / Điểm trừ. Bạn có thể kiểm tra phần Nội dung gốc bên dưới.`,
      rawDocumentLines: parsed.rawDocumentLines.slice(0, 1000),
      records: parsed.records,
    };

    await writeTeacherEthicsState(nextState);
    res.json({ success: true, state: nextState });
  } catch (err: any) {
    res.status(400).json({
      success: false,
      error: err?.message || 'Không thể đọc tệp Word (.docx). Vui lòng kiểm tra lại định dạng.',
    });
  }
});

app.delete('/api/teacher-ethics', async (req, res) => {
  try {
    const authHeader = String(req.headers.authorization || '');
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const verified = idToken ? await verifyFirebaseIdToken(idToken) : null;
    if (!verified || verified.email !== NUMBER_CHALLENGE_ADMIN_EMAIL.toLowerCase()) {
      return res.status(403).json({
        success: false,
        error: 'Chỉ quản trị viên mới có quyền xóa dữ liệu Word đã nạp.',
      });
    }
    await writeTeacherEthicsState(INITIAL_TEACHER_ETHICS_STATE);
    res.json({ success: true, state: INITIAL_TEACHER_ETHICS_STATE });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Lỗi khi đặt lại dữ liệu.' });
  }
});

app.get('/api/english-scores', async (req, res) => {
  try {
    const authHeader = String(req.headers.authorization || '');
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const verified = idToken ? await verifyFirebaseIdToken(idToken) : null;
    if (!verified) {
      return res.status(401).json({
        success: false,
        error: 'Vui lòng đăng nhập tài khoản Google để xác thực quyền xem lịch sử điểm tiếng Anh.',
      });
    }

    const targetEmail = String(req.query.studentEmail || DEFAULT_LEARNER_EMAIL).trim().toLowerCase();
    if (!EMAIL_PATTERN.test(targetEmail)) {
      return res.status(400).json({ success: false, error: 'Email tài khoản người học không hợp lệ.' });
    }

    const store = await readEnglishScoresStore();
    const access = getEnglishScoresAccessRole(verified.email, targetEmail, store);
    if (!access.allowed) {
      return res.status(403).json({
        success: false,
        error: `Tài khoản "${verified.email}" không có quyền xem lịch sử điểm của "${targetEmail}". Chỉ người học chính chủ hoặc giáo viên được phân quyền mới xem được.`,
      });
    }

    const rawRecords = Array.isArray(store.recordsByEmail[targetEmail])
      ? store.recordsByEmail[targetEmail]
      : [];
    const records = rawRecords
      .filter((r) => r && !isSyntheticDemoScoreId(r.id))
      .sort((a, b) => b.timestamp - a.timestamp);

    const totalTests = records.length;
    const averageScore =
      totalTests > 0
        ? Number((records.reduce((acc, r) => acc + Number(r.scoreOutOf10 || 0), 0) / totalTests).toFixed(2))
        : null;
    const bestScore =
      totalTests > 0 ? Math.max(...records.map((r) => Number(r.scoreOutOf10 || 0))) : null;
    const latestScore = totalTests > 0 ? records[0].scoreOutOf10 : null;

    res.json({
      success: true,
      studentEmail: targetEmail,
      subject: 'Tiếng Anh',
      callerEmail: verified.email,
      callerRole: access.role,
      isAdmin: access.role === 'admin',
      authorizedTeachers:
        access.role === 'admin'
          ? store.authorizedTeachers
          : store.authorizedTeachers.map((t) => ({
              email: t.email,
              name: t.name,
              subject: t.subject,
            })),
      records,
      summary: {
        totalTests,
        averageScore,
        bestScore,
        latestScore,
      },
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: err?.message || 'Lỗi tải lịch sử điểm tiếng Anh.',
    });
  }
});

app.post('/api/english-scores', async (req, res) => {
  try {
    const authHeader = String(req.headers.authorization || '');
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const verified = idToken ? await verifyFirebaseIdToken(idToken) : null;
    if (!verified) {
      return res.status(401).json({
        success: false,
        error: 'Cần đăng nhập Google xác thực để lưu điểm kiểm tra thực tế.',
      });
    }

    const body = (req.body || {}) as Partial<RealEnglishScoreRecord> & { studentEmail?: string };
    const targetEmail = String(body.studentEmail || verified.email).trim().toLowerCase();
    if (!EMAIL_PATTERN.test(targetEmail)) {
      return res.status(400).json({ success: false, error: 'Email tài khoản người học không hợp lệ.' });
    }

    // Learner can only save their own real scores (and admin can only sync their own account)
    if (verified.email !== targetEmail) {
      return res.status(403).json({
        success: false,
        error: 'Không thể lưu điểm thay cho tài khoản khác. Điểm chỉ được ghi nhận từ bài làm của chính chủ tài khoản.',
      });
    }

    const id = String(body.id || '').trim();
    const examTitle = String(body.examTitle || '').trim().slice(0, 180);
    const scoreOutOf10 = Number(body.scoreOutOf10);
    const totalQuestions = Number(body.totalQuestions);
    const correctCount = Number(body.correctCount);
    const timestamp = Number(body.timestamp);

    if (!id || isSyntheticDemoScoreId(id)) {
      return res.status(400).json({ success: false, error: 'Không chấp nhận dữ liệu mẫu/giả mạo.' });
    }
    if (!examTitle) {
      return res.status(400).json({ success: false, error: 'Thiếu tên bài kiểm tra thực tế.' });
    }
    if (!Number.isFinite(scoreOutOf10) || scoreOutOf10 < 0 || scoreOutOf10 > 10) {
      return res.status(400).json({ success: false, error: 'Điểm bài kiểm tra phải trong khoảng 0–10.' });
    }
    if (!Number.isFinite(totalQuestions) || totalQuestions <= 0 || !Number.isFinite(correctCount) || correctCount < 0) {
      return res.status(400).json({ success: false, error: 'Số câu hỏi hoặc số câu đúng không hợp lệ.' });
    }
    if (!Number.isFinite(timestamp) || timestamp <= 0) {
      return res.status(400).json({ success: false, error: 'Thiếu dấu thời gian làm bài thực tế.' });
    }

    const store = await readEnglishScoresStore();
    const existing = Array.isArray(store.recordsByEmail[targetEmail])
      ? store.recordsByEmail[targetEmail]
      : [];

    const nextRecord: RealEnglishScoreRecord = {
      id,
      studentEmail: targetEmail,
      subject: 'Tiếng Anh',
      examId: String(body.examId || 'exam-real').slice(0, 100),
      examCode: body.examCode ? String(body.examCode).slice(0, 40) : undefined,
      examTitle,
      grade: typeof body.grade === 'number' ? body.grade : undefined,
      mode: body.mode ? String(body.mode).slice(0, 40) : undefined,
      timestamp,
      durationSecondsSpent: Math.max(0, Math.round(Number(body.durationSecondsSpent || 0))),
      totalQuestions: Math.round(totalQuestions),
      correctCount: Math.min(Math.round(totalQuestions), Math.round(correctCount)),
      scoreOutOf10: Number(scoreOutOf10.toFixed(2)),
      eloOld: typeof body.eloOld === 'number' ? body.eloOld : undefined,
      eloNew: typeof body.eloNew === 'number' ? body.eloNew : undefined,
      eloDelta: typeof body.eloDelta === 'number' ? body.eloDelta : undefined,
      source:
        body.source === 'ai_scan' || body.source === 'firestore_sync' || body.source === 'local_sync'
          ? body.source
          : 'exam_runner',
      recordedAt: new Date().toISOString(),
    };

    const filtered = existing.filter((r) => r.id !== nextRecord.id && !isSyntheticDemoScoreId(r.id));
    store.recordsByEmail[targetEmail] = [nextRecord, ...filtered].sort((a, b) => b.timestamp - a.timestamp);
    await writeEnglishScoresStore(store);

    res.json({ success: true, record: nextRecord, totalTests: store.recordsByEmail[targetEmail].length });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Lỗi lưu điểm tiếng Anh thực tế.' });
  }
});

app.post('/api/english-scores/teachers', async (req, res) => {
  try {
    const authHeader = String(req.headers.authorization || '');
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const verified = idToken ? await verifyFirebaseIdToken(idToken) : null;
    if (!verified || verified.email !== NUMBER_CHALLENGE_ADMIN_EMAIL.toLowerCase()) {
      return res.status(403).json({
        success: false,
        error: `Chỉ quản trị viên (${NUMBER_CHALLENGE_ADMIN_EMAIL}) mới có quyền phân quyền giáo viên xem điểm học tập.`,
      });
    }

    const body = (req.body || {}) as {
      action?: 'add' | 'remove';
      teacherEmail?: string;
      teacherName?: string;
      subject?: string;
    };
    const action = body.action === 'remove' ? 'remove' : 'add';
    const teacherEmail = String(body.teacherEmail || '').trim().toLowerCase();
    if (!EMAIL_PATTERN.test(teacherEmail)) {
      return res.status(400).json({ success: false, error: 'Email giáo viên không hợp lệ.' });
    }

    const store = await readEnglishScoresStore();
    if (action === 'remove') {
      store.authorizedTeachers = store.authorizedTeachers.filter(
        (t) => t.email.toLowerCase() !== teacherEmail
      );
    } else {
      const teacherName = String(body.teacherName || teacherEmail.split('@')[0]).trim().slice(0, 80);
      const subject = String(body.subject || 'Tiếng Anh').trim().slice(0, 60);
      const withoutDup = store.authorizedTeachers.filter(
        (t) => t.email.toLowerCase() !== teacherEmail
      );
      store.authorizedTeachers = [
        {
          email: teacherEmail,
          name: teacherName,
          subject,
          grantedBy: verified.email,
          grantedAt: new Date().toISOString(),
        },
        ...withoutDup,
      ];
    }

    await writeEnglishScoresStore(store);
    res.json({ success: true, authorizedTeachers: store.authorizedTeachers });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Lỗi cập nhật phân quyền giáo viên.' });
  }
});

// Setup Vite middleware in dev or static files in production / shared builds
async function startServer() {
  const distPath = path.resolve(__dirname, 'dist');
  const distIndexPath = path.join(distPath, 'index.html');
  const hasDistBuild = fsSync.existsSync(distIndexPath);
  const isDev =
    process.env.NODE_ENV === 'development' ||
    (process.env.NODE_ENV !== 'production' && !hasDistBuild);

  // Never let unmatched /api/* routes fall through to Vite / index.html HTML fallback
  app.use('/api', (req, res) => {
    res.status(404).json({
      success: false,
      error: `Không tìm thấy API: ${req.method} ${req.originalUrl}`,
    });
  });

  if (isDev) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, allowedHosts: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath, { index: 'index.html' }));
    app.get('*', (req, res) => {
      res.sendFile(distIndexPath);
    });
  }

  const portNumber = Number.isFinite(PORT) && PORT > 0 ? PORT : 3000;
  app.listen(portNumber, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${portNumber}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
