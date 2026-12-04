import React, { useEffect, useMemo, useState, useCallback } from 'react';
import {
  Tv,
  Play,
  Lock,
  Unlock,
  EyeOff,
  Eye,
  UserCheck,
  Link2,
  ShieldCheck,
  ExternalLink,
  Plus,
  Trash2,
  KeyRound,
  Video,
  CheckCircle2,
  AlertCircle,
  Edit3,
  Save,
  Sparkles,
  Youtube,
  Music2,
  RefreshCw,
  UploadCloud,
} from 'lucide-react';
import { StudentProfile } from '../types';
import { LATEST_SITE_CODE, LATEST_SITE_LABEL, LATEST_VERSION_TAG } from '../data/updateReleases';
import {
  OFFICIAL_CHANNEL_FREE_EMAILS,
  ProMembershipState,
  canAccessOfficialChannel,
  getProMembershipState,
} from './EnglishMasterProHub';

interface OfficialChannelHubProps {
  profile: StudentProfile;
  activeSiteCode?: string;
  activeVersionTag?: string;
  proMembership?: ProMembershipState;
  verifiedGoogleEmail?: string | null;
  getFirebaseIdToken?: () => Promise<string | null>;
  onNavigatePro?: () => void;
}

interface SavedClipItem {
  id: string;
  title: string;
  url: string;
  thumbnailUrl?: string;
  publishedAt?: string;
  views?: number;
  privacyStatus?: 'unlisted' | 'private' | 'public' | 'rss';
  studioEditUrl?: string;
  addedAt: string;
}

interface YouTubePlayer2State {
  connected: boolean;
  accountName: string;
  channelId: string;
  channelHandle: string;
  channelAvatar: string;
  channelDescription: string;
  channelUrl: string;
  studioUrl: string;
  activeVideoUrl: string;
  unlistedInWeb: boolean;
  hideAccountPublicly: boolean;
  clips: SavedClipItem[];
  updatedAt: string;
}

interface TikTokPlayer1State {
  connected: boolean;
  accountName: string;
  handle: string;
  profileUrl: string;
  activeVideoUrl: string;
  privacyEnabled: boolean;
  privacyPin: string;
  clips: SavedClipItem[];
  updatedAt: string;
}

interface OfficialChannelStorageState {
  player1TikTok: TikTokPlayer1State;
  player2YouTube: YouTubePlayer2State;
}

const REAL_YOUTUBE_CHANNEL_ID = 'UCbgAlgoIo7jNXEMg9fMR1Sg';
const REAL_YOUTUBE_STUDIO_URL =
  'https://studio.youtube.com/channel/UCbgAlgoIo7jNXEMg9fMR1Sg/videos/upload?filter=%5B%5D&sort=%7B%22columnType%22%3A%22date%22%2C%22sortOrder%22%3A%22DESCENDING%22%7D';
const REAL_YOUTUBE_CHANNEL_URL =
  'https://www.youtube.com/channel/UCbgAlgoIo7jNXEMg9fMR1Sg';

const REAL_TIKTOK_HANDLE = '@playerwindows8';
const REAL_TIKTOK_PROFILE_URL = 'https://www.tiktok.com/@playerwindows8';

const STORAGE_KEY = 'em_official_channel_k1999_3372_v3';
const LEGACY_STORAGE_KEY_V2 = 'em_official_channel_k1999_3372_v2';
const DEFAULT_TIKTOK_PRIVACY_PIN = '241109';

const DEFAULT_STATE: OfficialChannelStorageState = {
  player1TikTok: {
    connected: true,
    accountName: 'Player 1 (Windows 8)',
    handle: REAL_TIKTOK_HANDLE,
    profileUrl: REAL_TIKTOK_PROFILE_URL,
    activeVideoUrl: '',
    privacyEnabled: true,
    privacyPin: DEFAULT_TIKTOK_PRIVACY_PIN,
    clips: [],
    updatedAt: '',
  },
  player2YouTube: {
    connected: true,
    accountName: 'Player 2',
    channelId: REAL_YOUTUBE_CHANNEL_ID,
    channelHandle: REAL_YOUTUBE_CHANNEL_ID,
    channelAvatar: '',
    channelDescription: 'Cùng tới với Player 1 nào?',
    channelUrl: REAL_YOUTUBE_CHANNEL_URL,
    studioUrl: REAL_YOUTUBE_STUDIO_URL,
    activeVideoUrl: '',
    unlistedInWeb: true,
    hideAccountPublicly: true,
    clips: [],
    updatedAt: '',
  },
};

function loadOfficialChannelState(): OfficialChannelStorageState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY_V2);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw);
    const savedPin = String(parsed?.player1TikTok?.privacyPin || '').trim();
    const migratedPin =
      !savedPin || savedPin === '1234' ? DEFAULT_TIKTOK_PRIVACY_PIN : savedPin;
    return {
      player1TikTok: {
        ...DEFAULT_STATE.player1TikTok,
        ...(parsed?.player1TikTok || {}),
        privacyPin: migratedPin,
        clips: Array.isArray(parsed?.player1TikTok?.clips) ? parsed.player1TikTok.clips : [],
      },
      player2YouTube: {
        ...DEFAULT_STATE.player2YouTube,
        ...(parsed?.player2YouTube || {}),
        unlistedInWeb:
          typeof parsed?.player2YouTube?.unlistedInWeb === 'boolean'
            ? parsed.player2YouTube.unlistedInWeb
            : true,
        clips: Array.isArray(parsed?.player2YouTube?.clips) ? parsed.player2YouTube.clips : [],
      },
    };
  } catch {
    return DEFAULT_STATE;
  }
}

function saveOfficialChannelState(state: OfficialChannelStorageState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

function extractYouTubeVideoId(rawUrl: string): string | null {
  const input = (rawUrl || '').trim();
  if (!input) return null;
  if (/^[A-Za-z0-9_-]{11}$/.test(input)) return input;
  try {
    const normalized = input.startsWith('http') ? input : `https://${input}`;
    const u = new URL(normalized);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = u.pathname.split('/').filter(Boolean)[0];
      return id && id.length >= 6 ? id : null;
    }
    if (host === 'studio.youtube.com') {
      const parts = u.pathname.split('/').filter(Boolean);
      if (parts[0] === 'video' && parts[1] && parts[1].length >= 6) {
        return parts[1];
      }
    }
    if (host.includes('youtube.com') || host.includes('youtube-nocookie.com')) {
      const v = u.searchParams.get('v');
      if (v) return v;
      const parts = u.pathname.split('/').filter(Boolean);
      if (parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live') {
        return parts[1] || null;
      }
    }
  } catch {
    // fallback regex
  }
  const match = input.match(
    /(?:v=|youtu\.be\/|shorts\/|embed\/|live\/|studio\.youtube\.com\/video\/)([A-Za-z0-9_-]{6,15})/
  );
  return match ? match[1] : null;
}

function buildSafeYouTubeUrl(handleOrUrl: string): string {
  const trimmed = handleOrUrl.trim();
  if (!trimmed) return REAL_YOUTUBE_CHANNEL_URL;
  if (/^UC[A-Za-z0-9_-]{18,30}$/.test(trimmed)) {
    return `https://www.youtube.com/channel/${trimmed}`;
  }
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('@')) return `https://www.youtube.com/${trimmed}`;
  if (trimmed.includes('youtube.com') || trimmed.includes('youtu.be')) {
    return `https://${trimmed}`;
  }
  return `https://www.youtube.com/@${trimmed.replace(/\s+/g, '')}`;
}

function extractTikTokVideoId(rawUrl: string): string | null {
  const input = (rawUrl || '').trim();
  if (!input) return null;
  const match = input.match(/\/video\/(\d{8,25})/);
  return match ? match[1] : null;
}

function normalizeTikTokHandle(raw: string): string {
  const clean = (raw || '').trim();
  if (!clean) return REAL_TIKTOK_HANDLE;
  if (clean.startsWith('@')) return clean;
  const match = clean.match(/tiktok\.com\/(@[A-Za-z0-9_.-]+)/i);
  if (match) return match[1];
  return `@${clean.replace(/^@+/, '').replace(/\s+/g, '')}`;
}

function buildSafeTikTokUrl(handleOrUrl: string): string {
  const trimmed = handleOrUrl.trim();
  if (!trimmed) return REAL_TIKTOK_PROFILE_URL;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.includes('tiktok.com')) return `https://${trimmed}`;
  const h = normalizeTikTokHandle(trimmed);
  return `https://www.tiktok.com/${h}`;
}

async function safeParseJson<T = any>(resp: Response): Promise<T | null> {
  try {
    const text = await resp.text();
    const trimmed = (text || '').trim();
    if (!trimmed || trimmed.startsWith('<')) {
      return null;
    }
    return JSON.parse(trimmed) as T;
  } catch {
    return null;
  }
}

export const OfficialChannelHub: React.FC<OfficialChannelHubProps> = ({
  profile,
  activeSiteCode,
  activeVersionTag = LATEST_VERSION_TAG,
  proMembership,
  verifiedGoogleEmail,
  getFirebaseIdToken,
  onNavigatePro,
}) => {
  const effectivePro = proMembership || getProMembershipState();
  const hasOfficialAccess = canAccessOfficialChannel(effectivePro, verifiedGoogleEmail);
  const [channelState, setChannelState] = useState<OfficialChannelStorageState>(() =>
    loadOfficialChannelState()
  );

  // Player 2 (YouTube) Form & Live Sync State
  const [ytNameInput, setYtNameInput] = useState<string>(
    channelState.player2YouTube.accountName || 'Player 2'
  );
  const [ytHandleInput, setYtHandleInput] = useState<string>(
    channelState.player2YouTube.channelHandle || REAL_YOUTUBE_CHANNEL_ID
  );
  const [ytUrlInput, setYtUrlInput] = useState<string>(
    channelState.player2YouTube.studioUrl ||
      channelState.player2YouTube.channelUrl ||
      REAL_YOUTUBE_STUDIO_URL
  );
  const [ytClipTitle, setYtClipTitle] = useState<string>('');
  const [ytClipUrl, setYtClipUrl] = useState<string>('');
  const [ytBatchInput, setYtBatchInput] = useState<string>('');
  const [ytRevealInSession, setYtRevealInSession] = useState<boolean>(true);
  const [isSyncingYouTube, setIsSyncingYouTube] = useState<boolean>(false);
  const [ytPrivacyFilter, setYtPrivacyFilter] = useState<'all' | 'unlisted' | 'private' | 'public'>('all');
  const [allowOthersInChannelTab, setAllowOthersInChannelTab] = useState<boolean>(true);
  const [ytNotice, setYtNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Player 1 (TikTok) Form & Privacy Unlock State
  const [ttNameInput, setTtNameInput] = useState<string>(
    channelState.player1TikTok.accountName || 'Player 1 (Windows 8)'
  );
  const [ttHandleInput, setTtHandleInput] = useState<string>(
    channelState.player1TikTok.handle || REAL_TIKTOK_HANDLE
  );
  const [ttUrlInput, setTtUrlInput] = useState<string>(
    channelState.player1TikTok.profileUrl || REAL_TIKTOK_PROFILE_URL
  );
  const [ttPrivacyEnabledInput, setTtPrivacyEnabledInput] = useState<boolean>(
    channelState.player1TikTok.privacyEnabled
  );
  const [ttPinSetupInput, setTtPinSetupInput] = useState<string>(
    channelState.player1TikTok.privacyPin || DEFAULT_TIKTOK_PRIVACY_PIN
  );
  const [ttUnlockPinInput, setTtUnlockPinInput] = useState<string>('');
  const [isPlayer1Unlocked, setIsPlayer1Unlocked] = useState<boolean>(
    !channelState.player1TikTok.privacyEnabled || !channelState.player1TikTok.connected
  );
  const [isSyncingTikTok, setIsSyncingTikTok] = useState<boolean>(false);
  const [ttClipTitle, setTtClipTitle] = useState<string>('');
  const [ttClipUrl, setTtClipUrl] = useState<string>('');
  const [ttNotice, setTtNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    saveOfficialChannelState(channelState);
  }, [channelState]);

  const yt = channelState.player2YouTube;
  const tt = channelState.player1TikTok;

  const syncRealYouTubeChannel = useCallback(
    async (targetUrlOrId?: string, customAccountName?: string, silent = false) => {
      setIsSyncingYouTube(true);
      if (!silent) setYtNotice(null);
      try {
        const queryVal = (
          targetUrlOrId ||
          yt.channelUrl ||
          yt.channelId ||
          REAL_YOUTUBE_CHANNEL_ID
        ).trim();
        const resp = await fetch(
          `/api/official-channel/youtube-channel?url=${encodeURIComponent(queryVal)}`
        );
        const data = await safeParseJson<any>(resp);
        if (!resp.ok || !data?.success) {
          throw new Error(data?.error || 'Không thể lấy danh sách video thật từ YouTube.');
        }

        const fetchedClips: SavedClipItem[] = Array.isArray(data.videos)
          ? data.videos.map((v: any) => ({
              id: `yt-real-${v.videoId}`,
              title: v.title || 'Video YouTube',
              url: v.watchUrl,
              thumbnailUrl: v.thumbnailUrl,
              publishedAt: v.publishedAt,
              views: typeof v.views === 'number' ? v.views : 0,
              privacyStatus: 'public',
              addedAt: v.publishedAt
                ? new Date(v.publishedAt).toLocaleDateString('vi-VN')
                : 'YouTube',
            }))
          : [];

        const resolvedName =
          (customAccountName && customAccountName.trim()) ||
          data.channelTitle ||
          'Player 2';

        setChannelState((prev) => {
          const existingSpecial = prev.player2YouTube.clips.filter(
            (c) => !c.id.startsWith('yt-real-')
          );
          const mergedClips = [...existingSpecial, ...fetchedClips].slice(0, 30);
          const firstRealUrl = fetchedClips[0]?.url || '';
          return {
            ...prev,
            player2YouTube: {
              ...prev.player2YouTube,
              connected: true,
              accountName: resolvedName,
              channelId: data.channelId || REAL_YOUTUBE_CHANNEL_ID,
              channelHandle: data.channelId || prev.player2YouTube.channelHandle,
              channelAvatar: data.channelAvatar || prev.player2YouTube.channelAvatar,
              channelDescription:
                data.channelDescription || prev.player2YouTube.channelDescription,
              channelUrl: data.channelUrl || REAL_YOUTUBE_CHANNEL_URL,
              studioUrl: data.studioUrl || REAL_YOUTUBE_STUDIO_URL,
              activeVideoUrl: prev.player2YouTube.activeVideoUrl || firstRealUrl,
              unlistedInWeb: true,
              clips: mergedClips,
              updatedAt: new Date().toISOString(),
            },
          };
        });

        setYtNameInput(resolvedName);
        if (data.channelId) setYtHandleInput(data.channelId);

        if (!silent) {
          setYtNotice({
            type: 'ok',
            text: `Đã đồng bộ kênh "${resolvedName}" (${fetchedClips.length} video công khai). Để nạp video Không công khai (Unlisted), hãy dán link video YouTube Studio hoặc Playlist Không công khai (list=PL...) ở khung bên dưới.`,
          });
        }
      } catch (err: any) {
        if (!silent) {
          setYtNotice({
            type: 'err',
            text: err?.message || 'Lỗi đồng bộ dữ liệu thật từ YouTube.',
          });
        }
      } finally {
        setIsSyncingYouTube(false);
      }
    },
    [yt.channelId, yt.channelUrl]
  );

  const buildOfficialAuthHeaders = useCallback(async () => {
    const headers: Record<string, string> = {};
    if (getFirebaseIdToken) {
      try {
        const idToken = await getFirebaseIdToken();
        if (idToken) headers.Authorization = `Bearer ${idToken}`;
      } catch {
        // Ignore token fetch errors
      }
    }
    if (effectivePro?.entitlementToken) {
      headers['x-em-entitlement'] = effectivePro.entitlementToken;
    }
    return headers;
  }, [effectivePro?.entitlementToken, getFirebaseIdToken]);

  const persistUnlistedClipsToChannelTab = useCallback(
    async (clipsList: SavedClipItem[], channelIdVal: string, accountNameVal: string, enabled: boolean) => {
      if (!hasOfficialAccess) return;
      const sharePayload = clipsList
        .filter((c) => c.privacyStatus === 'unlisted')
        .map((c) => {
          const vid = extractYouTubeVideoId(c.url) || '';
          return {
            id: c.id,
            videoId: vid,
            title: c.title,
            url: c.url,
            embedUrl: `https://www.youtube-nocookie.com/embed/${vid}?rel=0`,
            thumbnailUrl: c.thumbnailUrl,
            publishedAt: c.publishedAt,
            views: c.views,
            privacyStatus: 'unlisted' as const,
            addedAt: c.addedAt,
          };
        });
      const authHeaders = await buildOfficialAuthHeaders();
      fetch('/api/official-channel/player2-unlisted-share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          channelId: channelIdVal || REAL_YOUTUBE_CHANNEL_ID,
          channelTitle: accountNameVal || 'Player 2',
          allowOthersInChannelTab: enabled,
          clips: enabled ? sharePayload : [],
          entitlementToken: effectivePro?.entitlementToken,
        }),
      }).catch(() => {});
    },
    [buildOfficialAuthHeaders, effectivePro?.entitlementToken, hasOfficialAccess]
  );

  const handleBatchImportUnlisted = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = ytBatchInput.trim();
    if (!raw) {
      setYtNotice({
        type: 'err',
        text: 'Hãy dán link video YouTube Studio (studio.youtube.com/video/...), youtu.be/..., watch?v=... hoặc Playlist Không công khai (list=PL...).',
      });
      return;
    }

    setIsSyncingYouTube(true);
    setYtNotice(null);
    try {
      const resp = await fetch('/api/official-channel/youtube-unlisted-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: raw }),
      });
      const data = await safeParseJson<any>(resp);
      if (!resp.ok || !data?.success || !Array.isArray(data.videos) || data.videos.length === 0) {
        throw new Error(
          data?.error || 'Không nạp được link Không công khai. Hãy kiểm tra lại link video hoặc Playlist (list=PL...).'
        );
      }

      const importedClips: SavedClipItem[] = data.videos.map((v: any) => ({
        id: v.id || `yt-unlisted-${v.videoId || Date.now()}`,
        title: v.title || 'Video YouTube Không công khai (Player 2)',
        url: v.url,
        thumbnailUrl: v.thumbnailUrl,
        publishedAt: v.publishedAt,
        views: typeof v.views === 'number' ? v.views : 0,
        privacyStatus: 'unlisted',
        studioEditUrl: v.videoId ? `https://studio.youtube.com/video/${v.videoId}/edit` : undefined,
        addedAt: v.addedAt || new Date().toLocaleDateString('vi-VN'),
      }));

      const firstUrl = importedClips[0]?.url || '';
      setChannelState((prev) => {
        const incomingUrls = new Set(importedClips.map((c) => c.url));
        const merged = [
          ...importedClips,
          ...prev.player2YouTube.clips.filter((c) => !incomingUrls.has(c.url)),
        ].slice(0, 35);
        if (allowOthersInChannelTab) {
          persistUnlistedClipsToChannelTab(
            merged,
            prev.player2YouTube.channelId,
            prev.player2YouTube.accountName,
            true
          );
        }
        return {
          ...prev,
          player2YouTube: {
            ...prev.player2YouTube,
            connected: true,
            activeVideoUrl: firstUrl || prev.player2YouTube.activeVideoUrl,
            unlistedInWeb: true,
            clips: merged,
            updatedAt: new Date().toISOString(),
          },
        };
      });

      setYtPrivacyFilter('unlisted');
      setYtBatchInput('');
      setYtNotice({
        type: 'ok',
        text: `Đã nạp ${importedClips.length} video Không công khai vào Player 2 (không dùng Google OAuth nên không bị lỗi chặn 400/403).`,
      });
    } catch (err: any) {
      setYtNotice({
        type: 'err',
        text: err?.message || 'Không thể nạp danh sách video Không công khai.',
      });
    } finally {
      setIsSyncingYouTube(false);
    }
  };

  // Nạp danh sách Không công khai khi tài khoản có quyền Eduction / Pro / 3 Gmail miễn phí
  useEffect(() => {
    if (!hasOfficialAccess) return;
    let active = true;
    buildOfficialAuthHeaders()
      .then((headers) =>
        fetch('/api/official-channel/player2-unlisted-share', { headers })
      )
      .then((r) => (r.ok ? safeParseJson<any>(r) : null))
      .then((data) => {
        if (!active || !data?.success || !data.allowOthersInChannelTab || !Array.isArray(data.clips) || data.clips.length === 0) {
          return;
        }
        setChannelState((prev) => {
          const existingIds = new Set(prev.player2YouTube.clips.map((c) => c.url));
          const incoming: SavedClipItem[] = data.clips
            .filter((c: any) => c?.url && !existingIds.has(c.url))
            .map((c: any) => ({
              id: c.id || `yt-shared-${c.videoId || Date.now()}`,
              title: c.title || 'Video Không công khai (Player 2)',
              url: c.url,
              thumbnailUrl: c.thumbnailUrl,
              publishedAt: c.publishedAt,
              views: typeof c.views === 'number' ? c.views : 0,
              privacyStatus: c.privacyStatus === 'unlisted' ? 'unlisted' : 'public',
              addedAt: c.addedAt || 'Không công khai',
            }));
          if (incoming.length === 0) return prev;
          return {
            ...prev,
            player2YouTube: {
              ...prev.player2YouTube,
              clips: [...incoming, ...prev.player2YouTube.clips].slice(0, 35),
              activeVideoUrl: prev.player2YouTube.activeVideoUrl || incoming[0]?.url || '',
            },
          };
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [buildOfficialAuthHeaders, hasOfficialAccess]);

  // Tự động đồng bộ kênh YouTube thật "Player 2" (UCbgAlgoIo7jNXEMg9fMR1Sg) khi đã mở quyền Kênh chính thống
  useEffect(() => {
    if (hasOfficialAccess && yt.connected && yt.channelId && yt.clips.length === 0) {
      syncRealYouTubeChannel(yt.channelUrl || yt.channelId, yt.accountName, true);
    }
  }, [hasOfficialAccess, yt.connected, yt.channelId, yt.clips.length, yt.channelUrl, yt.accountName, syncRealYouTubeChannel]);

  const filteredYouTubeClips = useMemo(() => {
    if (ytPrivacyFilter === 'all') return yt.clips;
    return yt.clips.filter((clip) => clip.privacyStatus === ytPrivacyFilter);
  }, [yt.clips, ytPrivacyFilter]);

  const ytEmbedId = useMemo(
    () => extractYouTubeVideoId(yt.activeVideoUrl || yt.channelUrl),
    [yt.activeVideoUrl, yt.channelUrl]
  );

  const ttEmbedId = useMemo(
    () => extractTikTokVideoId(tt.activeVideoUrl || tt.profileUrl),
    [tt.activeVideoUrl, tt.profileUrl]
  );

  const isPlayer1LockedView = tt.connected && tt.privacyEnabled && !isPlayer1Unlocked;

  // Player 2 (YouTube) Handlers
  const handleConnectYouTubePlayer2 = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = ytNameInput.trim();
    const cleanHandle = ytHandleInput.trim();
    const cleanUrl = ytUrlInput.trim();

    if (!cleanName && !cleanHandle && !cleanUrl) {
      setYtNotice({
        type: 'err',
        text: 'Vui lòng nhập Tên tài khoản YouTube hoặc link kênh YouTube cho Player 2.',
      });
      return;
    }

    const videoId = extractYouTubeVideoId(cleanUrl);
    if (videoId) {
      setChannelState((prev) => ({
        ...prev,
        player2YouTube: {
          ...prev.player2YouTube,
          connected: true,
          accountName: cleanName || prev.player2YouTube.accountName || 'Player 2',
          activeVideoUrl: cleanUrl,
          unlistedInWeb: true,
          updatedAt: new Date().toISOString(),
        },
      }));
      setYtNotice({
        type: 'ok',
        text: 'Đã nạp link video YouTube thật vào Player 2 (Không công khai).',
      });
      return;
    }

    await syncRealYouTubeChannel(cleanUrl || cleanHandle, cleanName, false);
  };

  const handleAddYouTubeClip = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = ytClipUrl.trim();
    if (!url) {
      setYtNotice({ type: 'err', text: 'Hãy dán link video hoặc playlist YouTube Không công khai cần phát trong Player 2.' });
      return;
    }

    setIsSyncingYouTube(true);
    setYtNotice(null);
    try {
      const resp = await fetch(
        `/api/official-channel/youtube-unlisted-playlist?url=${encodeURIComponent(url)}`
      );
      const data = await safeParseJson<any>(resp);
      if (resp.ok && data?.success && Array.isArray(data.videos) && data.videos.length > 0) {
        const resolvedClips: SavedClipItem[] = data.videos.map((v: any) => ({
          id: v.id || `yt-clip-${Date.now()}`,
          title: (data.mode === 'video' && ytClipTitle.trim()) || v.title || 'Video YouTube Không công khai (Player 2)',
          url: v.url,
          thumbnailUrl: v.thumbnailUrl,
          publishedAt: v.publishedAt,
          views: typeof v.views === 'number' ? v.views : 0,
          privacyStatus: 'unlisted',
          addedAt: v.addedAt || new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
        }));
        const firstUrl = resolvedClips[0]?.url || url;
        setChannelState((prev) => {
          const existingUrls = new Set(resolvedClips.map((c) => c.url));
          const merged = [
            ...resolvedClips,
            ...prev.player2YouTube.clips.filter((c) => !existingUrls.has(c.url)),
          ].slice(0, 35);
          if (allowOthersInChannelTab) {
            persistUnlistedClipsToChannelTab(
              merged,
              prev.player2YouTube.channelId,
              prev.player2YouTube.accountName,
              true
            );
          }
          return {
            ...prev,
            player2YouTube: {
              ...prev.player2YouTube,
              activeVideoUrl: firstUrl,
              clips: merged,
              updatedAt: new Date().toISOString(),
            },
          };
        });
        setYtPrivacyFilter('unlisted');
        setYtClipTitle('');
        setYtClipUrl('');
        setYtNotice({
          type: 'ok',
          text:
            data.mode === 'playlist'
              ? `Đã nạp ${resolvedClips.length} video Không công khai từ Playlist "${data.playlistTitle || ''}" vào Player 2 (không bị chặn OAuth).`
              : `Đã nạp video Không công khai "${resolvedClips[0].title}" vào Player 2.`,
        });
        return;
      }
      throw new Error(data?.error || 'Không thể nạp link.');
    } catch {
      const vid = extractYouTubeVideoId(url);
      const newClip: SavedClipItem = {
        id: `yt-clip-${Date.now()}`,
        title: ytClipTitle.trim() || 'Video YouTube Không công khai (Player 2)',
        url,
        thumbnailUrl: vid ? `https://i.ytimg.com/vi/${vid}/hqdefault.jpg` : undefined,
        privacyStatus: 'unlisted',
        addedAt: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      };
      setChannelState((prev) => ({
        ...prev,
        player2YouTube: {
          ...prev.player2YouTube,
          activeVideoUrl: url,
          clips: [newClip, ...prev.player2YouTube.clips].slice(0, 35),
          updatedAt: new Date().toISOString(),
        },
      }));
      setYtClipTitle('');
      setYtClipUrl('');
      setYtNotice({ type: 'ok', text: 'Đã nạp link video vào Player 2 (Không công khai).' });
    } finally {
      setIsSyncingYouTube(false);
    }
  };

  const handleDisconnectYouTube = () => {
    setChannelState((prev) => ({
      ...prev,
      player2YouTube: {
        connected: false,
        accountName: '',
        channelId: '',
        channelHandle: '',
        channelAvatar: '',
        channelDescription: '',
        channelUrl: '',
        studioUrl: '',
        activeVideoUrl: '',
        unlistedInWeb: true,
        hideAccountPublicly: true,
        clips: [],
        updatedAt: '',
      },
    }));
    setYtNameInput('');
    setYtHandleInput('');
    setYtUrlInput('');
    setYtNotice({ type: 'ok', text: 'Đã ngắt kết nối tài khoản YouTube Player 2.' });
  };

  // Player 1 (TikTok) Handlers
  const handleConnectTikTokPlayer1 = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = ttNameInput.trim();
    const cleanUrl = ttUrlInput.trim();
    const cleanHandle = normalizeTikTokHandle(ttHandleInput || cleanUrl || cleanName);
    const cleanPin = (ttPinSetupInput || DEFAULT_TIKTOK_PRIVACY_PIN).trim();

    if (!cleanName && !ttHandleInput.trim() && !cleanUrl) {
      setTtNotice({
        type: 'err',
        text: 'Vui lòng nhập Tên tài khoản hoặc @ID TikTok cho Player 1.',
      });
      return;
    }
    if (ttPrivacyEnabledInput && cleanPin.length < 3) {
      setTtNotice({
        type: 'err',
        text: 'Mã PIN mở khóa Riêng tư cho Player 1 cần tối thiểu 3 ký tự.',
      });
      return;
    }

    setIsSyncingTikTok(true);
    setTtNotice(null);
    try {
      const targetUrl = cleanUrl
        ? buildSafeTikTokUrl(cleanUrl)
        : buildSafeTikTokUrl(cleanHandle);
      const resp = await fetch(
        `/api/official-channel/tiktok-resolve?url=${encodeURIComponent(targetUrl)}`
      );
      const data = await safeParseJson<any>(resp);

      const resolvedHandle = data?.handle || cleanHandle;
      const resolvedProfileUrl = data?.profileUrl || targetUrl;
      const finalAccountName = cleanName || data?.authorName || resolvedHandle;
      const videoId = extractTikTokVideoId(cleanUrl);

      setChannelState((prev) => ({
        ...prev,
        player1TikTok: {
          ...prev.player1TikTok,
          connected: true,
          accountName: finalAccountName,
          handle: resolvedHandle,
          profileUrl: resolvedProfileUrl,
          activeVideoUrl: videoId ? cleanUrl : prev.player1TikTok.activeVideoUrl,
          privacyEnabled: ttPrivacyEnabledInput,
          privacyPin: cleanPin,
          updatedAt: new Date().toISOString(),
        },
      }));
      setIsPlayer1Unlocked(true);
      setTtNotice({
        type: 'ok',
        text: ttPrivacyEnabledInput
          ? `Đã kết nối TikTok thật (${resolvedHandle}) cho Player 1 với chế độ Riêng tư (đã cập nhật mã PIN bảo vệ).`
          : `Đã kết nối TikTok thật (${resolvedHandle}) cho Player 1.`,
      });
    } catch {
      const resolvedProfileUrl = cleanUrl
        ? buildSafeTikTokUrl(cleanUrl)
        : buildSafeTikTokUrl(cleanHandle);
      setChannelState((prev) => ({
        ...prev,
        player1TikTok: {
          ...prev.player1TikTok,
          connected: true,
          accountName: cleanName || cleanHandle,
          handle: cleanHandle,
          profileUrl: resolvedProfileUrl,
          privacyEnabled: ttPrivacyEnabledInput,
          privacyPin: cleanPin,
          updatedAt: new Date().toISOString(),
        },
      }));
      setIsPlayer1Unlocked(true);
      setTtNotice({
        type: 'ok',
        text: `Đã lưu kết nối TikTok ${cleanHandle} cho Player 1.`,
      });
    } finally {
      setIsSyncingTikTok(false);
    }
  };

  const handleUnlockPlayer1 = (e: React.FormEvent) => {
    e.preventDefault();
    const expected = (tt.privacyPin || DEFAULT_TIKTOK_PRIVACY_PIN).trim();
    if (ttUnlockPinInput.trim() === expected) {
      setIsPlayer1Unlocked(true);
      setTtUnlockPinInput('');
      setTtNotice({
        type: 'ok',
        text: `Đã mở khóa chế độ Riêng tư Player 1 TikTok (${tt.handle})!`,
      });
    } else {
      setTtNotice({
        type: 'err',
        text: 'Sai mã PIN mở khóa Riêng tư TikTok Player 1. Vui lòng thử lại.',
      });
    }
  };

  const handleLockPlayer1Now = () => {
    setIsPlayer1Unlocked(false);
    setTtUnlockPinInput('');
    setTtNotice({
      type: 'ok',
      text: 'Đã khóa Player 1 TikTok ở chế độ Riêng tư. Cần nhập mã PIN để mở lại.',
    });
  };

  const handleAddTikTokClip = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = ttClipUrl.trim();
    if (!url) {
      setTtNotice({ type: 'err', text: 'Hãy dán link video TikTok cần mở trong Player 1.' });
      return;
    }

    let resolvedTitle = ttClipTitle.trim();
    let resolvedThumb = '';
    try {
      const resp = await fetch(
        `/api/official-channel/tiktok-resolve?url=${encodeURIComponent(url)}`
      );
      const data = await safeParseJson<any>(resp);
      if (!resolvedTitle && data?.title) resolvedTitle = data.title;
      if (data?.thumbnailUrl) resolvedThumb = data.thumbnailUrl;
    } catch {
      // ignore oEmbed fallback error
    }

    const newClip: SavedClipItem = {
      id: `tt-clip-${Date.now()}`,
      title: resolvedTitle || `Video TikTok ${tt.handle} (Player 1)`,
      url,
      thumbnailUrl: resolvedThumb,
      addedAt: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
    };
    setChannelState((prev) => ({
      ...prev,
      player1TikTok: {
        ...prev.player1TikTok,
        activeVideoUrl: url,
        clips: [newClip, ...prev.player1TikTok.clips].slice(0, 12),
        updatedAt: new Date().toISOString(),
      },
    }));
    setTtClipTitle('');
    setTtClipUrl('');
    setTtNotice({ type: 'ok', text: 'Đã nạp video TikTok thật vào Player 1 (Riêng tư).' });
  };

  const handleDisconnectTikTok = () => {
    setChannelState((prev) => ({
      ...prev,
      player1TikTok: {
        connected: false,
        accountName: '',
        handle: '',
        profileUrl: '',
        activeVideoUrl: '',
        privacyEnabled: true,
        privacyPin: DEFAULT_TIKTOK_PRIVACY_PIN,
        clips: [],
        updatedAt: '',
      },
    }));
    setTtNameInput('');
    setTtHandleInput('');
    setTtUrlInput('');
    setIsPlayer1Unlocked(true);
    setTtNotice({ type: 'ok', text: 'Đã ngắt kết nối tài khoản TikTok Player 1.' });
  };

  const siteLabelDisplay =
    activeSiteCode === LATEST_SITE_CODE
      ? LATEST_SITE_LABEL
      : activeSiteCode
      ? `${activeSiteCode}`
      : LATEST_SITE_LABEL;

  if (!hasOfficialAccess) {
    return (
      <div className="max-w-3xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-gradient-to-br from-slate-950 via-rose-950 to-slate-900 text-white p-8 shadow-2xl border border-rose-500/40 text-center space-y-5">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-500/20 border border-rose-400/50 flex items-center justify-center">
            <Lock className="w-8 h-8 text-rose-300" />
          </div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs font-black">
            <span>KÊNH CHÍNH THỐNG MARBLE RACE • KHÔNG CÔNG KHAI</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            Bạn phải mua Eduction hoặc Pro mới mở được
          </h1>
          <p className="text-xs sm:text-sm text-slate-200 leading-relaxed max-w-xl mx-auto">
            Kênh chính thống Marble Race (gồm video Không công khai Player 2 YouTube &amp; Player 1 TikTok) dành riêng cho tài khoản{' '}
            <strong className="text-emerald-300">Eduction</strong> và <strong className="text-amber-300">Pro</strong>. Tài khoản khác không thể nhấn vào hoặc xem nội dung Không công khai.
          </p>
          <div className="p-4 rounded-2xl bg-white/5 border border-white/15 text-xs text-slate-300 space-y-1 text-left max-w-lg mx-auto">
            <div className="font-black text-amber-300">
              3 tài khoản Google được xem tự do (không cần mua Pro/Eduction):
            </div>
            <ul className="list-disc list-inside space-y-0.5 text-slate-200 font-mono text-[11px]">
              {OFFICIAL_CHANNEL_FREE_EMAILS.map((email) => (
                <li key={email}>{email}</li>
              ))}
            </ul>
          </div>
          {onNavigatePro && (
            <button
              type="button"
              onClick={onNavigatePro}
              className="px-6 py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-300 hover:from-amber-300 hover:to-yellow-200 text-slate-950 font-black text-sm shadow-lg cursor-pointer transition-transform hover:scale-[1.02]"
            >
              Mua gói Eduction hoặc Pro để mở khóa ngay
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8 space-y-6">
      {/* Header Banner: Kênh chính thống */}
      <div className="rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-6 sm:p-8 shadow-xl border border-indigo-700/50">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-bold text-amber-300">
              <Tv className="w-3.5 h-3.5" />
              <span>Kênh chính thống • {siteLabelDisplay} • Phiên bản {activeVersionTag}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              Kênh chính thống — Player 1 (TikTok @playerwindows8) &amp; Player 2 (YouTube thật)
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Kết nối thật cho người dùng <strong className="text-white">{profile.name || 'ADMIN'}</strong>:
              <strong className="text-cyan-300"> Player 1 (TikTok {tt.handle || REAL_TIKTOK_HANDLE})</strong> hỗ trợ chế độ{' '}
              <strong className="text-cyan-300">Riêng tư để mở khóa</strong>, và{' '}
              <strong className="text-rose-300">Player 2 (YouTube {yt.accountName || 'Player 2'})</strong> đồng bộ video thật từ kênh{' '}
              <code className="text-amber-300">{yt.channelId || REAL_YOUTUBE_CHANNEL_ID}</code> hiển thị{' '}
              <strong className="text-rose-300">Không công khai trong web</strong>.
            </p>
          </div>

          <div className="flex flex-col gap-2 bg-white/5 border border-white/15 rounded-2xl p-3.5 text-xs shrink-0">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-400" />
              <span className="font-bold">Player 1 (TikTok):</span>
              <span className={tt.connected ? 'text-emerald-300 font-black' : 'text-slate-400'}>
                {tt.connected
                  ? tt.privacyEnabled
                    ? isPlayer1Unlocked
                      ? `${tt.handle} • Đã mở Riêng tư`
                      : `${tt.handle} • Đang khóa Riêng tư`
                    : `${tt.handle} • Đã kết nối`
                  : 'Chưa kết nối'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
              <span className="font-bold">Player 2 (YouTube):</span>
              <span className={yt.connected ? 'text-emerald-300 font-black' : 'text-slate-400'}>
                {yt.connected
                  ? `${yt.accountName} • Không công khai (${yt.clips.length} video)`
                  : 'Chưa kết nối'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main 2-Column Players Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* ================= PLAYER 1: TIKTOK THẬT (@playerwindows8 • CÓ RIÊNG TƯ ĐỂ MỞ) ================= */}
        <section className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-cyan-950 text-white p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-cyan-500/20 border border-cyan-400/50 flex items-center justify-center shrink-0">
                <Music2 className="w-6 h-6 text-cyan-300" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-cyan-400 text-slate-950 text-[10px] font-black uppercase">
                    PLAYER 1
                  </span>
                  <h2 className="text-lg font-black">TikTok thật ({tt.handle || REAL_TIKTOK_HANDLE})</h2>
                </div>
                <p className="text-xs text-cyan-200/80">
                  Hỗ trợ Chế độ Riêng tư — khóa bảo vệ &amp; nhập mã để mở xem
                </p>
              </div>
            </div>

            {tt.connected && tt.privacyEnabled && (
              <div className="flex items-center gap-2">
                {isPlayer1Unlocked ? (
                  <button
                    type="button"
                    onClick={handleLockPlayer1Now}
                    className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-amber-950 text-xs font-black flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Khóa Riêng tư</span>
                  </button>
                ) : (
                  <span className="px-3 py-1.5 rounded-xl bg-rose-500/25 border border-rose-400/60 text-rose-200 text-xs font-black flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" />
                    <span>Đang Riêng tư</span>
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            {ttNotice && (
              <div
                className={`p-3 rounded-2xl text-xs font-bold flex items-start gap-2 border ${
                  ttNotice.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}
              >
                {ttNotice.type === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                )}
                <span>{ttNotice.text}</span>
              </div>
            )}

            {/* Locked Gate when TikTok Player 1 is Private & Locked */}
            {isPlayer1LockedView ? (
              <div className="rounded-2xl bg-slate-950 text-white p-6 border border-cyan-500/40 space-y-4 text-center">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-cyan-500/15 border border-cyan-400/50 flex items-center justify-center">
                  <Lock className="w-7 h-7 text-cyan-300" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-black text-white">
                    Player 1 (TikTok) đang ở Chế độ Riêng tư
                  </h3>
                  <p className="text-xs text-slate-300">
                    Kênh TikTok thật đang được khóa riêng tư. Nhập mã PIN riêng tư của bạn để mở Player 1.
                  </p>
                </div>

                <form onSubmit={handleUnlockPlayer1} className="max-w-xs mx-auto space-y-2.5">
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-cyan-300 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      value={ttUnlockPinInput}
                      onChange={(e) => setTtUnlockPinInput(e.target.value)}
                      placeholder="Nhập mã PIN riêng tư TikTok..."
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Unlock className="w-4 h-4" />
                    <span>Mở khóa Riêng tư Player 1 (TikTok)</span>
                  </button>
                </form>
              </div>
            ) : (
              <>
                {/* Connected TikTok Player 1 Status Card */}
                {tt.connected && (
                  <div className="rounded-2xl bg-gradient-to-br from-cyan-50 to-slate-50 border border-cyan-200 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-xl bg-slate-900 text-cyan-300 font-black flex items-center justify-center">
                          P1
                        </div>
                        <div>
                          <div className="text-sm font-black text-slate-900 flex flex-wrap items-center gap-1.5">
                            <span>{tt.accountName}</span>
                            <span className="px-2 py-0.5 rounded-full bg-cyan-100 text-cyan-900 text-[10px] font-black">
                              {tt.handle}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-600 flex items-center gap-1.5">
                            {tt.privacyEnabled ? (
                              <>
                                <Unlock className="w-3 h-3 text-emerald-600" />
                                <span>Riêng tư: Đang mở cho riêng bạn</span>
                              </>
                            ) : (
                              <>
                                <UserCheck className="w-3 h-3 text-cyan-600" />
                                <span>Đã kết nối TikTok thật Player 1</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <a
                          href={tt.profileUrl || REAL_TIKTOK_PROFILE_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-cyan-300 text-xs font-black flex items-center gap-1.5 transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Mở {tt.handle}</span>
                        </a>
                        <button
                          type="button"
                          onClick={handleDisconnectTikTok}
                          className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 cursor-pointer"
                          title="Ngắt kết nối TikTok Player 1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Embedded TikTok Player 1 Frame (when video ID exists) */}
                    {ttEmbedId ? (
                      <div className="rounded-2xl overflow-hidden bg-black border border-slate-800">
                        <iframe
                          src={`https://www.tiktok.com/embed/v2/${ttEmbedId}`}
                          title={`TikTok Player 1 - ${tt.accountName}`}
                          className="w-full h-[420px] bg-black"
                          allow="encrypted-media;"
                          allowFullScreen
                        />
                      </div>
                    ) : (
                      <div className="p-3.5 rounded-xl bg-white border border-cyan-200 text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
                        <div className="space-y-0.5">
                          <div className="font-bold text-slate-900">
                            Kênh TikTok thật đã kết nối: {tt.profileUrl || REAL_TIKTOK_PROFILE_URL}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Bấm mở trang TikTok {tt.handle} hoặc dán 1 link video từ kênh {tt.handle} bên dưới để phát trực tiếp trong Player 1.
                          </div>
                        </div>
                        <a
                          href={tt.profileUrl || REAL_TIKTOK_PROFILE_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-[11px] shrink-0"
                        >
                          Mở kênh thật
                        </a>
                      </div>
                    )}

                    {/* Quick Add TikTok Clip */}
                    <form onSubmit={handleAddTikTokClip} className="grid grid-cols-1 sm:grid-cols-5 gap-2 pt-1">
                      <input
                        type="text"
                        value={ttClipTitle}
                        onChange={(e) => setTtClipTitle(e.target.value)}
                        placeholder="Tên clip (tùy chọn)..."
                        className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:border-cyan-500"
                      />
                      <input
                        type="text"
                        value={ttClipUrl}
                        onChange={(e) => setTtClipUrl(e.target.value)}
                        placeholder={`Dán link video TikTok ${tt.handle}/video/...`}
                        className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:border-cyan-500"
                      />
                      <button
                        type="submit"
                        className="px-3 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-black flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Phát P1</span>
                      </button>
                    </form>

                    {tt.clips.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        <div className="text-[11px] font-black text-slate-500 uppercase">
                          Danh sách clip riêng tư Player 1 ({tt.clips.length})
                        </div>
                        <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
                          {tt.clips.map((clip) => (
                            <div
                              key={clip.id}
                              className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs"
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setChannelState((prev) => ({
                                    ...prev,
                                    player1TikTok: {
                                      ...prev.player1TikTok,
                                      activeVideoUrl: clip.url,
                                    },
                                  }))
                                }
                                className="text-left font-bold text-slate-800 hover:text-cyan-700 truncate flex-1 cursor-pointer"
                              >
                                ▶ {clip.title}
                              </button>
                              <a
                                href={buildSafeTikTokUrl(clip.url)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[11px] font-bold text-cyan-700 hover:underline shrink-0"
                              >
                                Mở
                              </a>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Connect / Edit Player 1 TikTok Form */}
                <form onSubmit={handleConnectTikTokPlayer1} className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                  <div className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                    <Edit3 className="w-3.5 h-3.5 text-cyan-600" />
                    <span>{tt.connected ? 'Cập nhật tài khoản TikTok (Player 1)' : 'Thiết lập kết nối TikTok thật (Player 1)'}</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Tên tài khoản TikTok (Player 1)
                      </label>
                      <input
                        type="text"
                        value={ttNameInput}
                        onChange={(e) => setTtNameInput(e.target.value)}
                        placeholder="Player 1 (Windows 8)"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:border-cyan-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        TikTok ID (@handle)
                      </label>
                      <input
                        type="text"
                        value={ttHandleInput}
                        onChange={(e) => setTtHandleInput(e.target.value)}
                        placeholder="@playerwindows8"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:border-cyan-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Link kênh / video TikTok thật
                    </label>
                    <input
                      type="text"
                      value={ttUrlInput}
                      onChange={(e) => setTtUrlInput(e.target.value)}
                      placeholder="https://www.tiktok.com/@playerwindows8"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:border-cyan-500"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-200">
                    <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ttPrivacyEnabledInput}
                        onChange={(e) => setTtPrivacyEnabledInput(e.target.checked)}
                        className="rounded border-slate-300 text-cyan-600 focus:ring-cyan-500"
                      />
                      <Lock className="w-3.5 h-3.5 text-cyan-700" />
                      <span>Bật chế độ Riêng tư để mở khóa</span>
                    </label>

                    {ttPrivacyEnabledInput && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-bold text-slate-600">Mã PIN mở:</span>
                        <input
                          type="text"
                          value={ttPinSetupInput}
                          onChange={(e) => setTtPinSetupInput(e.target.value)}
                          maxLength={12}
                          className="w-24 px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-mono font-bold text-slate-900 text-center"
                        />
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={isSyncingTikTok}
                    className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-cyan-300 font-black text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {isSyncingTikTok ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    <span>{tt.connected ? 'Lưu & Đồng bộ TikTok Player 1' : 'Kết nối TikTok thật Player 1'}</span>
                  </button>
                </form>
              </>
            )}
          </div>
        </section>

        {/* ================= PLAYER 2: YOUTUBE THẬT (UCbgAlgoIo7jNXEMg9fMR1Sg • KHÔNG CÔNG KHAI TRONG WEB) ================= */}
        <section className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="bg-gradient-to-r from-rose-950 via-red-900 to-slate-900 text-white p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-rose-500/25 border border-rose-400/50 flex items-center justify-center shrink-0 overflow-hidden">
                {yt.channelAvatar ? (
                  <img
                    src={yt.channelAvatar}
                    alt={yt.accountName || 'Player 2'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Youtube className="w-6 h-6 text-rose-300" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-rose-500 text-white text-[10px] font-black uppercase">
                    PLAYER 2
                  </span>
                  <h2 className="text-lg font-black">YouTube thật — Kênh chính thống</h2>
                </div>
                <p className="text-xs text-rose-200/85">
                  {yt.accountName || 'Player 2'} • Hiển thị Không công khai trong web
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isSyncingYouTube}
                onClick={() => syncRealYouTubeChannel(yt.channelUrl || REAL_YOUTUBE_CHANNEL_ID, yt.accountName, false)}
                className="px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                title="Tải lại video thật mới nhất từ YouTube"
              >
                <RefreshCw className={`w-3 h-3 ${isSyncingYouTube ? 'animate-spin' : ''}`} />
                <span>Đồng bộ</span>
              </button>
              <span className="px-3 py-1 rounded-full bg-white/10 border border-white/20 text-amber-300 text-[11px] font-black flex items-center gap-1.5">
                <EyeOff className="w-3.5 h-3.5" />
                <span>Không công khai</span>
              </span>
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            {ytNotice && (
              <div
                className={`p-3 rounded-2xl text-xs font-bold flex items-start gap-2 border ${
                  ytNotice.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}
              >
                {ytNotice.type === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                )}
                <span>{ytNotice.text}</span>
              </div>
            )}

            {/* Zero-OAuth Unlisted Importer (Studio Links & Playlists) — Không lỗi Google 400/403 */}
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-3 text-xs text-amber-950">
              <div className="flex items-start justify-between gap-2.5 flex-wrap">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="font-black">
                      Nạp video Không công khai (Unlisted) — Đã bỏ Google OAuth để hết chặn 400/403
                    </div>
                    <p className="text-[11px] text-amber-900 leading-relaxed">
                      Dán 1 hoặc nhiều link video từ{' '}
                      <strong>YouTube Studio</strong> (<code>studio.youtube.com/video/...</code>),{' '}
                      <code>youtu.be/...</code>, <code>watch?v=...</code> hoặc link{' '}
                      <strong>Playlist Không công khai</strong> (<code>list=PL...</code>) để phát ngay cho bạn &amp; mọi người trong mục <strong>Kênh chính thống</strong>.
                    </p>
                  </div>
                </div>
                <a
                  href={yt.studioUrl || REAL_YOUTUBE_STUDIO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-black text-[11px] inline-flex items-center gap-1.5 shrink-0 transition-colors"
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  <span>Mở YouTube Studio ({yt.accountName || 'Player 2'})</span>
                </a>
              </div>

              <form onSubmit={handleBatchImportUnlisted} className="space-y-2">
                <textarea
                  rows={2}
                  value={ytBatchInput}
                  onChange={(e) => setYtBatchInput(e.target.value)}
                  placeholder="Dán 1 hoặc nhiều link Không công khai (mỗi dòng 1 link: studio.youtube.com/video/.../edit, youtu.be/..., watch?v=..., hoặc playlist?list=PL...)"
                  className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-rose-500"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="submit"
                    disabled={isSyncingYouTube}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white font-black text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    {isSyncingYouTube ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Plus className="w-3.5 h-3.5" />
                    )}
                    <span>Nạp Video / Playlist Không công khai</span>
                  </button>

                  <label className="inline-flex items-center gap-2 font-bold text-[11px] text-amber-950 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allowOthersInChannelTab}
                      onChange={(e) => {
                        const nextVal = e.target.checked;
                        setAllowOthersInChannelTab(nextVal);
                        persistUnlistedClipsToChannelTab(
                          yt.clips,
                          yt.channelId,
                          yt.accountName,
                          nextVal
                        );
                      }}
                      className="rounded border-amber-400 text-rose-600 focus:ring-rose-500"
                    />
                    <span>Cho phép người khác xem danh sách Không công khai ngay trong Kênh chính thống</span>
                  </label>
                </div>
              </form>
            </div>

            {/* Connected YouTube Player 2 Card */}
            {yt.connected && (
              <div className="rounded-2xl bg-gradient-to-br from-rose-50 to-white border border-rose-200 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    {yt.channelAvatar ? (
                      <img
                        src={yt.channelAvatar}
                        alt={yt.accountName}
                        className="w-10 h-10 rounded-xl object-cover border border-rose-300 shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-xl bg-rose-600 text-white font-black flex items-center justify-center">
                        P2
                      </div>
                    )}
                    <div>
                      <div className="text-sm font-black text-slate-900 flex flex-wrap items-center gap-1.5">
                        <span>
                          {yt.hideAccountPublicly && !ytRevealInSession
                            ? `Player 2 (${yt.accountName.slice(0, 2)}•••• • Không công khai)`
                            : yt.accountName}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-900 text-[10px] font-black">
                          Không công khai
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600 flex flex-wrap items-center gap-2">
                        <span>
                          {yt.hideAccountPublicly && !ytRevealInSession
                            ? 'ID: ••••••••'
                            : yt.channelDescription || yt.channelId || REAL_YOUTUBE_CHANNEL_ID}
                        </span>
                        <button
                          type="button"
                          onClick={() => setYtRevealInSession((v) => !v)}
                          className="inline-flex items-center gap-1 text-indigo-700 hover:underline font-bold cursor-pointer"
                        >
                          {ytRevealInSession ? (
                            <>
                              <EyeOff className="w-3 h-3" />
                              <span>Che bớt tên</span>
                            </>
                          ) : (
                            <>
                              <Eye className="w-3 h-3" />
                              <span>Hiện tên trong web</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <a
                      href={yt.studioUrl || REAL_YOUTUBE_STUDIO_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 text-xs font-black flex items-center gap-1 transition-colors"
                      title="Mở YouTube Studio Upload của kênh Player 2"
                    >
                      <UploadCloud className="w-3.5 h-3.5" />
                      <span>Studio</span>
                    </a>
                    <a
                      href={yt.channelUrl || REAL_YOUTUBE_CHANNEL_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black flex items-center gap-1 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Kênh YT</span>
                    </a>
                    <button
                      type="button"
                      onClick={handleDisconnectYouTube}
                      className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 cursor-pointer"
                      title="Ngắt kết nối YouTube Player 2"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Embedded Player 2 YouTube Video */}
                {ytEmbedId ? (
                  <div className="rounded-2xl overflow-hidden bg-black border border-slate-800 aspect-video">
                    <iframe
                      src={`https://www.youtube-nocookie.com/embed/${ytEmbedId}?rel=0`}
                      title={`YouTube Player 2 - ${yt.accountName}`}
                      className="w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-white border border-rose-200 text-xs text-slate-600 flex items-center justify-between gap-2">
                    <span>
                      Đang đồng bộ video từ kênh thật <strong>{yt.accountName}</strong>... Hoặc chọn video bên dưới để phát ngay.
                    </span>
                    <Video className="w-4 h-4 text-rose-500 shrink-0" />
                  </div>
                )}

                {/* Quick Add Unlisted YouTube Video or Unlisted Playlist */}
                <form onSubmit={handleAddYouTubeClip} className="grid grid-cols-1 sm:grid-cols-5 gap-2 pt-1">
                  <input
                    type="text"
                    value={ytClipTitle}
                    onChange={(e) => setYtClipTitle(e.target.value)}
                    placeholder="Tiêu đề (tùy chọn)..."
                    className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:border-rose-500"
                  />
                  <input
                    type="text"
                    value={ytClipUrl}
                    onChange={(e) => setYtClipUrl(e.target.value)}
                    placeholder="Dán link video hoặc Playlist Không công khai (list=PL...)..."
                    className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:border-rose-500"
                  />
                  <button
                    type="submit"
                    disabled={isSyncingYouTube}
                    className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-black flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Phát P2</span>
                  </button>
                </form>

                {yt.clips.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <div className="text-[11px] font-black text-slate-500 uppercase flex flex-wrap items-center justify-between gap-2">
                      <span>Video trên kênh {yt.accountName} ({filteredYouTubeClips.length}/{yt.clips.length})</span>
                      <div className="flex flex-wrap items-center gap-1 normal-case">
                        {(
                          [
                            { id: 'all', label: 'Tất cả' },
                            { id: 'unlisted', label: 'Không công khai' },
                            { id: 'private', label: 'Riêng tư' },
                            { id: 'public', label: 'Công khai' },
                          ] as const
                        ).map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setYtPrivacyFilter(tab.id)}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-black cursor-pointer transition-colors ${
                              ytPrivacyFilter === tab.id
                                ? 'bg-rose-600 text-white'
                                : 'bg-slate-200/80 text-slate-700 hover:bg-slate-300'
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                      {filteredYouTubeClips.length === 0 ? (
                        <div className="p-3 rounded-xl bg-white border border-dashed border-slate-300 text-center text-[11px] text-slate-500">
                          Chưa có video nào ở mục lọc này. Hãy dán link video YouTube Studio (<code>studio.youtube.com/video/...</code>) hoặc Playlist Không công khai (<code>list=PL...</code>) ở khung phía trên để nạp ngay.
                        </div>
                      ) : (
                        filteredYouTubeClips.map((clip) => {
                          const isPlayingNow = yt.activeVideoUrl === clip.url;
                          const badge =
                            clip.privacyStatus === 'unlisted'
                              ? { text: 'Không công khai', cls: 'bg-amber-100 text-amber-900 border-amber-300' }
                              : clip.privacyStatus === 'private'
                              ? { text: 'Riêng tư', cls: 'bg-slate-800 text-white border-slate-700' }
                              : { text: 'Công khai', cls: 'bg-emerald-100 text-emerald-900 border-emerald-200' };
                          return (
                            <div
                              key={clip.id}
                              className={`flex items-center justify-between gap-2.5 p-2 rounded-xl border text-xs transition-colors ${
                                isPlayingNow
                                  ? 'bg-rose-100/80 border-rose-400'
                                  : 'bg-white border-slate-200 hover:border-rose-300'
                              }`}
                            >
                              {clip.thumbnailUrl && (
                                <img
                                  src={clip.thumbnailUrl}
                                  alt={clip.title}
                                  className="w-16 h-10 rounded-lg object-cover shrink-0 border border-slate-200"
                                />
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  setChannelState((prev) => ({
                                    ...prev,
                                    player2YouTube: {
                                      ...prev.player2YouTube,
                                      activeVideoUrl: clip.url,
                                    },
                                  }))
                                }
                                className="text-left flex-1 min-w-0 cursor-pointer"
                              >
                                <div className="font-bold text-slate-900 hover:text-rose-700 truncate flex items-center gap-1.5">
                                  <span className="truncate">▶ {clip.title}</span>
                                </div>
                                <div className="text-[10px] text-slate-500 flex flex-wrap items-center gap-1.5 mt-0.5">
                                  <span className={`px-1.5 py-0.5 rounded border font-black text-[9px] ${badge.cls}`}>
                                    {badge.text}
                                  </span>
                                  <span>{clip.addedAt}</span>
                                  {typeof clip.views === 'number'
                                    ? ` • ${clip.views.toLocaleString('vi-VN')} lượt xem`
                                    : ''}
                                </div>
                              </button>
                              <a
                                href={clip.studioEditUrl || buildSafeYouTubeUrl(clip.url)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[11px] font-bold text-rose-600 hover:underline shrink-0 px-1.5"
                              >
                                {clip.privacyStatus === 'private' ? 'Studio' : 'Mở'}
                              </a>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Connect / Edit Player 2 YouTube Form */}
            <form onSubmit={handleConnectYouTubePlayer2} className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
              <div className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-rose-600" />
                <span>
                  {yt.connected
                    ? 'Cập nhật / Đồng bộ kênh YouTube thật (Player 2)'
                    : 'Nhập & kết nối kênh YouTube thật (Player 2)'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Tên tài khoản YouTube (Player 2 sắp nhập)
                  </label>
                  <input
                    type="text"
                    value={ytNameInput}
                    onChange={(e) => setYtNameInput(e.target.value)}
                    placeholder="Player 2"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:border-rose-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Channel ID hoặc @Handle
                  </label>
                  <input
                    type="text"
                    value={ytHandleInput}
                    onChange={(e) => setYtHandleInput(e.target.value)}
                    placeholder={REAL_YOUTUBE_CHANNEL_ID}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:border-rose-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Link YouTube Studio hoặc Kênh YouTube thật
                </label>
                <input
                  type="text"
                  value={ytUrlInput}
                  onChange={(e) => setYtUrlInput(e.target.value)}
                  placeholder="https://studio.youtube.com/channel/UC..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:border-rose-500"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={yt.hideAccountPublicly}
                    onChange={(e) =>
                      setChannelState((prev) => ({
                        ...prev,
                        player2YouTube: {
                          ...prev.player2YouTube,
                          hideAccountPublicly: e.target.checked,
                        },
                      }))
                    }
                    className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                  />
                  <EyeOff className="w-3.5 h-3.5 text-rose-700" />
                  <span>Che tên &amp; hiển thị Không công khai trong web</span>
                </label>

                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                  <Sparkles className="w-3 h-3" />
                  <span>Tên mục: Kênh chính thống</span>
                </span>
              </div>

              <button
                type="submit"
                disabled={isSyncingYouTube}
                className="w-full py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white font-black text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                {isSyncingYouTube ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>
                  {yt.connected
                    ? 'Đồng bộ & Lưu YouTube thật Player 2 (Không công khai)'
                    : 'Kết nối YouTube thật Player 2 (Không công khai)'}
                </span>
              </button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
};
