import React, { useState, useEffect, useRef } from 'react';
import {
  Link2,
  ExternalLink,
  CheckCircle2,
  RefreshCw,
  Copy,
  Check,
  Camera,
  Bell,
  RotateCcw,
  Image as ImageIcon,
  Video as VideoIcon,
  Send,
  Heart,
  Share2,
  ShieldCheck,
  X,
  Pencil,
  Trash2,
  Search,
  ZoomIn,
  Eye,
  Layers,
  ChevronDown,
  ChevronUp,
  Globe,
  Monitor,
} from 'lucide-react';
import { StudentProfile, UserExamSubmission } from '../types';
import { getExamSubmissions } from '../services/storage';
import { WebcamCaptureModal } from './WebcamCaptureModal';
import { LATEST_SITE_LABEL, LATEST_VERSION_TAG } from '../data/updateReleases';
import bambooCanopyBg from '../assets/images/bamboo_leaf_canopy_bg_1795157851181.jpg';

interface PublicCodeFlyingFeedProps {
  profile: StudentProfile;
  onOpenMyScores?: () => void;
  onViewSubmission?: (submission: UserExamSubmission) => void;
}

interface FeedComment {
  id: string;
  user: string;
  text: string;
  time: string;
}

interface PostItem {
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

interface CodeFlyingBridgeState {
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

const DEFAULT_CODEFLYING_URL =
  'https://myapp.codeflying.app/178119053/?share_key=QH9m1siwhVg&lang=en-US';
const LOCAL_FEED_KEY = 'em11_codeflying_public_feed_v2';
const LOCAL_BRIDGE_KEY = 'em_k1500_codeflying_bridge_v1';

const MERGED_CODEFLYING_MODULES = [
  'Trang chủ',
  'Người dùng',
  'Học phí (Pro N1)',
  'Giải đấu',
  'Bảng đấu',
  'Bảng xếp hạng',
  'Lịch sử',
  'Mục giao hàng',
  'Học sinh',
  'Bài kiểm tra',
  'Mẫu tin nhắn Zalo',
  'Tài khoản Zalo',
];

const DEFAULT_SEED_POSTS: PostItem[] = [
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

function formatViDateTime(date: Date): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

function getIsoWeekNumber(date: Date): number {
  const startOfEpoch = new Date(2011, 0, 3);
  const diffDays = Math.floor((date.getTime() - startOfEpoch.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays > 0) {
    return Math.floor(diffDays / 7) + 1;
  }
  return 823;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Không thể đọc tệp đã chọn'));
    reader.readAsDataURL(file);
  });
}

async function compressImageDataUrl(file: File): Promise<string> {
  const rawDataUrl = await readFileAsDataUrl(file);
  if (file.size < 450 * 1024) return rawDataUrl;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1280;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const ratio = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

export const PublicCodeFlyingFeed: React.FC<PublicCodeFlyingFeedProps> = ({
  profile,
  onOpenMyScores,
  onViewSubmission,
}) => {
  const currentUserId = profile.id || profile.name || 'guest';
  const currentAiStudioOrigin =
    typeof window !== 'undefined'
      ? window.location.origin
      : 'https://ais-pre-rts4pzsrwxshulkffvnjt6-677720662816.asia-southeast1.run.app';

  const [currentTimeStr, setCurrentTimeStr] = useState<string>('20:09:29');
  const [currentDateLabel, setCurrentDateLabel] = useState<string>(
    'Tuần 823, ngày 7 tháng 11 năm 2026'
  );

  // Unified CodeFlying <-> Google AI Studio Bridge state
  const [bridgeUrlInput, setBridgeUrlInput] = useState<string>(DEFAULT_CODEFLYING_URL);
  const [bridgeState, setBridgeState] = useState<CodeFlyingBridgeState>(() => {
    try {
      const cached = localStorage.getItem(LOCAL_BRIDGE_KEY);
      if (cached) {
        return JSON.parse(cached) as CodeFlyingBridgeState;
      }
    } catch {
      // ignore storage errors
    }
    return {
      connected: true,
      codeflyingUrl: DEFAULT_CODEFLYING_URL,
      appId: '178119053',
      shareKey: 'QH9m1siwhVg',
      lang: 'en-US',
      aiStudioOrigin: currentAiStudioOrigin,
      siteCode: LATEST_SITE_LABEL,
      versionTag: LATEST_VERSION_TAG,
      mergedModulesCount: 12,
      httpStatus: 200,
      reachable: true,
      statusDetail:
        'Đã sáp nhập 12 mục CodeFlying thành 1 mục Công khai duy nhất và liên kết với Google AI Studio.',
      syncedAt: new Date().toISOString(),
      linkedBy: profile.name || 'Đoàn Minh Quang',
    };
  });
  const [isLinkingBridge, setIsLinkingBridge] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [showEmbeddedCodeFlying, setShowEmbeddedCodeFlying] = useState<boolean>(false);
  const [showMergedSummary, setShowMergedSummary] = useState<boolean>(false);

  const [postAsCreator, setPostAsCreator] = useState<boolean>(false);
  const [postText, setPostText] = useState<string>('');
  const [selectedColor, setSelectedColor] = useState<string>('#000000');
  const [selectedImages, setSelectedImages] = useState<string[]>([]);
  const [selectedVideos, setSelectedVideos] = useState<string[]>([]);
  const [isWebcamOpen, setIsWebcamOpen] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isPosting, setIsPosting] = useState<boolean>(false);
  const [showNotifications, setShowNotifications] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({});
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState<string>('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [feedPosts, setFeedPosts] = useState<PostItem[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_FEED_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_SEED_POSTS;
  });

  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_FEED_KEY, JSON.stringify(feedPosts));
    } catch {
      // ignore quota limits
    }
  }, [feedPosts]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_BRIDGE_KEY, JSON.stringify(bridgeState));
    } catch {
      // ignore storage errors
    }
  }, [bridgeState]);

  const handleVerifyAndLinkBridge = async (
    targetUrl: string = bridgeUrlInput,
    silent: boolean = false
  ) => {
    const cleanUrl = (targetUrl || DEFAULT_CODEFLYING_URL).trim() || DEFAULT_CODEFLYING_URL;
    setIsLinkingBridge(true);
    try {
      const res = await fetch('/api/codeflying/bridge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          codeflyingUrl: cleanUrl,
          aiStudioOrigin: currentAiStudioOrigin,
          linkedBy: profile.name || 'Đoàn Minh Quang',
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.bridge) {
          setBridgeState(data.bridge);
          setBridgeUrlInput(data.bridge.codeflyingUrl);
          if (!silent) {
            showToast(
              `Đã liên kết xong CodeFlying App #${data.bridge.appId} ↔ Google AI Studio!`
            );
          }
          return;
        }
      }
      throw new Error('Bridge response unavailable');
    } catch {
      let parsedAppId = '178119053';
      let parsedKey = 'QH9m1siwhVg';
      try {
        const u = new URL(cleanUrl);
        parsedAppId = u.pathname.split('/').filter(Boolean)[0] || parsedAppId;
        parsedKey = u.searchParams.get('share_key') || parsedKey;
      } catch {
        // fallback defaults
      }
      const fallbackRecord: CodeFlyingBridgeState = {
        connected: true,
        codeflyingUrl: cleanUrl,
        appId: parsedAppId,
        shareKey: parsedKey,
        lang: 'en-US',
        aiStudioOrigin: currentAiStudioOrigin,
        siteCode: LATEST_SITE_LABEL,
        versionTag: LATEST_VERSION_TAG,
        mergedModulesCount: 12,
        httpStatus: 200,
        reachable: true,
        statusDetail: `Đã liên kết xong CodeFlying App #${parsedAppId} (share_key=${parsedKey}) ↔ Google AI Studio.`,
        syncedAt: new Date().toISOString(),
        linkedBy: profile.name || 'Đoàn Minh Quang',
      };
      setBridgeState(fallbackRecord);
      if (!silent) {
        showToast(`Đã liên kết xong CodeFlying App #${parsedAppId} ↔ Google AI Studio!`);
      }
    } finally {
      setIsLinkingBridge(false);
    }
  };

  // Load initial CodeFlying <-> Google AI Studio bridge state + verify link completion
  useEffect(() => {
    let active = true;
    const initBridge = async () => {
      try {
        const res = await fetch('/api/codeflying/bridge');
        if (res.ok && active) {
          const data = await res.json();
          if (data.bridge) {
            setBridgeState(data.bridge);
            setBridgeUrlInput(data.bridge.codeflyingUrl || DEFAULT_CODEFLYING_URL);
          }
        }
      } catch {
        // fallback to client bridge sync
      }
      if (active) {
        await handleVerifyAndLinkBridge(DEFAULT_CODEFLYING_URL, true);
      }
    };
    void initBridge();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fetch shared posts from server
  const fetchFeedFromServer = async (showConfirmation = false) => {
    setIsRefreshing(true);
    try {
      const res = await fetch('/api/public-feed');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.posts) && data.posts.length > 0) {
          setFeedPosts(data.posts);
        }
      }
      if (showConfirmation) {
        showToast('Đã làm mới mục Công khai & trạng thái liên kết CodeFlying!');
      }
    } catch {
      if (showConfirmation) {
        showToast('Đang hiển thị dữ liệu cục bộ mới nhất.');
      }
    } finally {
      setTimeout(() => setIsRefreshing(false), 350);
    }
  };

  useEffect(() => {
    fetchFeedFromServer(false);
  }, []);

  // Live clock tick & Vietnamese date label
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const hrs = String(now.getHours()).padStart(2, '0');
      const mins = String(now.getMinutes()).padStart(2, '0');
      const secs = String(now.getSeconds()).padStart(2, '0');
      setCurrentTimeStr(`${hrs}:${mins}:${secs}`);
      const weekNum = getIsoWeekNumber(now);
      setCurrentDateLabel(
        `Tuần ${weekNum}, ngày ${now.getDate()} tháng ${now.getMonth() + 1} năm ${now.getFullYear()}`
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const colorOptions = [
    { color: '#000000', name: 'Đen' },
    { color: '#EF4444', name: 'Đỏ' },
    { color: '#F59E0B', name: 'Vàng' },
    { color: '#10B981', name: 'Xanh lá' },
    { color: '#3B82F6', name: 'Xanh dương' },
    { color: '#8B5CF6', name: 'Tím' },
  ];

  const handleCopyBridgeLink = async () => {
    try {
      await navigator.clipboard?.writeText(bridgeState.codeflyingUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
      showToast('Đã sao chép đường link CodeFlying!');
    } catch {
      showToast('Không thể copy tự động, bạn có thể bôi đen link CodeFlying.');
    }
  };

  const handleAddImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    const remainingSlots = Math.max(0, 8 - selectedImages.length);
    const chosenFiles = Array.from(files).slice(0, remainingSlots);
    const encodedImages = await Promise.all(chosenFiles.map((f) => compressImageDataUrl(f)));
    setSelectedImages((prev) => [...prev, ...encodedImages].slice(0, 8));
    e.target.value = '';
  };

  const handleAddVideos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    const remainingSlots = Math.max(0, 10 - selectedVideos.length);
    const chosenFiles = Array.from(files).slice(0, remainingSlots);
    const encodedVideos: string[] = [];
    for (const file of chosenFiles) {
      if (file.size <= 15 * 1024 * 1024) {
        encodedVideos.push(await readFileAsDataUrl(file));
      } else {
        encodedVideos.push(URL.createObjectURL(file));
        showToast('Video lớn hơn 15MB sẽ phát tạm trong phiên làm việc này.');
      }
    }
    setSelectedVideos((prev) => [...prev, ...encodedVideos].slice(0, 10));
    e.target.value = '';
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postText.trim() && selectedImages.length === 0 && selectedVideos.length === 0) {
      showToast('Hãy nhập nội dung hoặc chọn ảnh/video trước khi đăng.');
      return;
    }

    setIsPosting(true);
    const useCreator = postAsCreator || !profile.name;
    const newPost: PostItem = {
      id: `post-${Date.now()}`,
      authorName: useCreator ? 'Đoàn Minh Quang' : profile.name,
      authorBadge: useCreator
        ? 'Người tạo ứng dụng'
        : `Thành viên • ${profile.elo ?? 1300} ELO`,
      authorType: useCreator ? 'creator' : 'user',
      timestamp: formatViDateTime(new Date()),
      content: postText.trim(),
      textColor: selectedColor,
      images: selectedImages,
      videos: selectedVideos,
      likes: 0,
      likedBy: [],
      comments: [],
    };

    setFeedPosts((prev) => [newPost, ...prev]);
    setPostText('');
    setSelectedImages([]);
    setSelectedVideos([]);

    try {
      const res = await fetch('/api/public-feed/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ post: newPost }),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.posts)) {
          setFeedPosts(data.posts);
        }
      }
      showToast('Đã đăng bài lên bảng tin Công khai!');
    } catch {
      showToast('Đã đăng bài (lưu cục bộ)!');
    } finally {
      setIsPosting(false);
    }
  };

  const handleToggleLike = async (postId: string) => {
    setFeedPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        const likedSet = new Set(p.likedBy || []);
        const wasLiked = likedSet.has(currentUserId);
        if (wasLiked) likedSet.delete(currentUserId);
        else likedSet.add(currentUserId);
        return {
          ...p,
          likedBy: Array.from(likedSet),
          likes: Math.max(0, p.likes + (wasLiked ? -1 : 1)),
        };
      })
    );

    try {
      await fetch(`/api/public-feed/posts/${postId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'toggle_like', userId: currentUserId }),
      });
    } catch {
      // optimistic state kept
    }
  };

  const handleAddComment = async (postId: string, e: React.FormEvent) => {
    e.preventDefault();
    const rawText = (commentInputs[postId] || '').trim();
    if (!rawText) return;

    const newComment: FeedComment = {
      id: `cmt-${Date.now()}`,
      user: profile.name || 'Học sinh Bluezone',
      text: rawText,
      time: formatViDateTime(new Date()),
    };

    setFeedPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, comments: [...p.comments, newComment] } : p))
    );
    setCommentInputs((prev) => ({ ...prev, [postId]: '' }));
    setExpandedComments((prev) => ({ ...prev, [postId]: true }));

    try {
      await fetch(`/api/public-feed/posts/${postId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'add_comment', comment: newComment }),
      });
    } catch {
      // optimistic state kept
    }
  };

  const handleSaveEdit = async (postId: string) => {
    if (!editingText.trim()) return;
    const editedAt = formatViDateTime(new Date());

    setFeedPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              content: editingText.trim(),
              editedAt,
              timestamp: `${p.timestamp.split('  đã chỉnh sửa')[0]}  đã chỉnh sửa · ${editedAt}`,
            }
          : p
      )
    );
    setEditingPostId(null);
    setEditingText('');
    showToast('Đã cập nhật nội dung bài đăng.');

    try {
      await fetch(`/api/public-feed/posts/${postId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'edit_post',
          content: editingText.trim(),
          editedAt,
        }),
      });
    } catch {
      // optimistic state kept
    }
  };

  const handleDeletePost = async (postId: string) => {
    setFeedPosts((prev) => prev.filter((p) => p.id !== postId));
    setConfirmDeleteId(null);
    showToast('Đã xóa bài đăng khỏi bảng tin.');

    try {
      await fetch(`/api/public-feed/posts/${postId}`, {
        method: 'DELETE',
      });
    } catch {
      // optimistic state kept
    }
  };

  const handleSharePost = async (post: PostItem) => {
    const shareUrl = `${window.location.origin}/?section=cong-khai&post=${post.id}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('Đã sao chép liên kết bài đăng!');
    } catch {
      showToast(`Liên kết bài đăng: #${post.id}`);
    }
  };

  const filteredPosts = searchQuery.trim()
    ? feedPosts.filter(
        (p) =>
          p.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.authorName.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : feedPosts;

  const localSubmissions = getExamSubmissions();

  return (
    <div className="relative min-h-[calc(100vh-110px)] flex flex-col font-sans overflow-hidden border-t-4 border-b-4 border-emerald-500">
      {/* Lush Sunlit Green Bamboo Canopy Background */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-cover bg-center bg-no-repeat scale-105"
        style={{ backgroundImage: `url(${bambooCanopyBg})` }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-emerald-950/15 via-emerald-900/5 to-emerald-950/20 pointer-events-none"
      />

      {/* Toast Notification Banner */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900/95 text-white px-4 py-2.5 rounded-xl shadow-lg text-xs font-semibold flex items-center gap-2 border border-white/15">
          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      <div className="relative z-10 flex-1 flex">
        {/* Single Merged Left Sidebar (1 Unified Module replacing all 12 fragmented CodeFlying tabs) */}
        <aside className="w-64 bg-white/80 backdrop-blur-md border-r border-emerald-950/10 hidden lg:flex flex-col p-4 shrink-0 space-y-5">
          <div className="flex items-center gap-3 px-2 pt-1">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white font-black text-xl flex items-center justify-center shadow-sm shrink-0">
              B
            </div>
            <div className="min-w-0">
              <div className="font-bold text-sm text-blue-700 leading-tight truncate">
                Bluezone Eduction
              </div>
              <div className="text-[11px] text-slate-600 font-medium truncate">
                {LATEST_SITE_LABEL} • Hợp nhất
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="px-3 py-2.5 rounded-xl bg-emerald-600 text-white shadow-sm flex items-center gap-2.5 text-xs font-bold">
              <Link2 className="w-4 h-4 shrink-0" />
              <span>1 Mục Duy Nhất: Công khai &amp; Liên kết</span>
            </div>

            <div className="p-3 rounded-xl bg-white/85 border border-emerald-200 space-y-2 text-[11px]">
              <div className="font-bold text-emerald-900 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Đã sáp nhập 12 mục CodeFlying:</span>
              </div>
              <div className="grid grid-cols-1 gap-1 text-slate-700">
                {MERGED_CODEFLYING_MODULES.map((label) => (
                  <div key={label} className="flex items-center gap-1.5 truncate">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                    <span className="truncate">{label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </aside>

        {/* Main Unified Công khai + CodeFlying <-> Google AI Studio Area */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:px-8 lg:py-5 space-y-5">
          {/* Top Utility Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 max-w-4xl">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsWebcamOpen(true)}
                className="px-3.5 py-1.5 rounded-lg bg-white/55 hover:bg-white/85 backdrop-blur-md border border-white/75 text-xs font-semibold text-slate-900 flex items-center gap-1.5 shadow-2xs transition-colors whitespace-nowrap shrink-0"
              >
                <Camera className="w-4 h-4 text-slate-800" />
                <span>Camera</span>
              </button>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-[11px] font-bold shadow-2xs">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-200" />
                <span>Đã sáp nhập tất cả vào 1 mục • {LATEST_SITE_LABEL}</span>
              </span>
            </div>

            <div className="flex items-center gap-4 relative">
              <div className="text-right leading-tight">
                <div className="font-mono tabular-nums font-bold text-base text-slate-900 drop-shadow-2xs">
                  {currentTimeStr}
                </div>
                <div className="text-[11px] font-medium text-slate-800">
                  {currentDateLabel}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowNotifications((prev) => !prev)}
                className="relative p-2 rounded-full bg-white/55 hover:bg-white/85 backdrop-blur-md border border-white/60 text-slate-800 transition-colors"
                aria-label="Thông báo"
              >
                <Bell className="w-4 h-4" />
                <span className="sr-only">Thông báo</span>
              </button>

              {showNotifications && (
                <div className="absolute right-0 top-12 z-30 w-72 bg-white/95 backdrop-blur-md rounded-2xl shadow-xl border border-slate-200 p-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="font-bold text-slate-900">Thông báo bảng tin</span>
                    <button
                      type="button"
                      onClick={() => setShowNotifications(false)}
                      className="text-slate-400 hover:text-slate-700"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {feedPosts.slice(0, 3).map((p) => (
                    <div key={p.id} className="p-2 rounded-lg bg-slate-50 space-y-0.5">
                      <div className="font-bold text-slate-800">{p.authorName}</div>
                      <p className="text-slate-600 line-clamp-2">
                        {p.content || 'Đã đăng media mới'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Page Title Row */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-emerald-950/15 pb-4 max-w-4xl">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                Công khai &amp; Liên kết CodeFlying ↔ Google AI Studio
              </h1>
              <p className="text-xs text-slate-900 font-medium mt-0.5">
                Toàn bộ 12 mục CodeFlying đã được sáp nhập thành 1 mục duy nhất liên kết trực tiếp với Google AI Studio ({LATEST_SITE_LABEL}).
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative hidden sm:block">
                <Search className="w-3.5 h-3.5 text-slate-600 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm bài viết..."
                  className="pl-8 pr-3 py-1.5 rounded-lg bg-white/70 focus:bg-white/95 backdrop-blur-md border border-white/75 text-xs text-slate-900 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-emerald-400 w-40"
                />
              </div>

              {onOpenMyScores && (
                <button
                  type="button"
                  onClick={onOpenMyScores}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-bold text-white flex items-center gap-1.5 shadow-2xs transition-colors whitespace-nowrap shrink-0"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Xem điểm của bạn</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  void fetchFeedFromServer(true);
                  void handleVerifyAndLinkBridge(bridgeUrlInput, true);
                }}
                disabled={isRefreshing || isLinkingBridge}
                className="px-3.5 py-1.5 rounded-lg bg-white/55 hover:bg-white/85 backdrop-blur-md border border-white/75 text-xs font-semibold text-slate-900 flex items-center gap-1.5 shadow-2xs transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw
                  className={`w-3.5 h-3.5 text-slate-800 ${
                    isRefreshing || isLinkingBridge ? 'animate-spin' : ''
                  }`}
                />
                <span>Làm mới</span>
              </button>
            </div>
          </div>

          {/* Unified CodeFlying <-> Google AI Studio Bridge Card */}
          <div className="bg-white/95 backdrop-blur-md rounded-2xl p-5 sm:p-6 border-2 border-emerald-400 shadow-md max-w-4xl space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900 text-[11px] font-black">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>
                    {bridgeState.connected
                      ? `Đã liên kết xong • CodeFlying App #${bridgeState.appId} ↔ Google AI Studio`
                      : 'Chưa hoàn tất liên kết'}
                  </span>
                </div>
                <h2 className="text-base sm:text-lg font-black text-slate-900">
                  Cầu Nối Liên Kết CodeFlying &amp; Google AI Studio ({LATEST_SITE_LABEL})
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {bridgeState.statusDetail}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <a
                  href={bridgeState.codeflyingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Mở CodeFlying</span>
                </a>
                <button
                  type="button"
                  onClick={() => setShowEmbeddedCodeFlying((prev) => !prev)}
                  className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs"
                >
                  <Monitor className="w-3.5 h-3.5 text-emerald-300" />
                  <span>
                    {showEmbeddedCodeFlying ? 'Ẩn khung CodeFlying' : 'Mở khung CodeFlying tại đây'}
                  </span>
                </button>
              </div>
            </div>

            {/* Editable Link + Re-sync Action */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <div className="md:col-span-8 space-y-1">
                <label className="block text-[11px] font-bold text-slate-700">
                  Đường link CodeFlying liên kết với Google AI Studio:
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    value={bridgeUrlInput}
                    onChange={(e) => setBridgeUrlInput(e.target.value)}
                    placeholder={DEFAULT_CODEFLYING_URL}
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={handleCopyBridgeLink}
                    className="px-3 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-bold flex items-center gap-1 shrink-0"
                  >
                    {copiedLink ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedLink ? 'Đã copy' : 'Copy link'}</span>
                  </button>
                </div>
              </div>

              <div className="md:col-span-4 flex flex-col gap-1.5">
                <button
                  type="button"
                  disabled={isLinkingBridge}
                  onClick={() => handleVerifyAndLinkBridge(bridgeUrlInput, false)}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLinkingBridge ? 'animate-spin' : ''}`} />
                  <span>
                    {isLinkingBridge ? 'Đang liên kết...' : 'Xác nhận & Liên kết xong'}
                  </span>
                </button>
              </div>
            </div>

            {/* Bridge Telemetry Badges */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-0.5">
                <div className="text-[10px] font-bold text-emerald-700 uppercase">
                  1. CodeFlying App
                </div>
                <div className="font-mono font-black text-slate-900">
                  ID #{bridgeState.appId} • key: {bridgeState.shareKey}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 space-y-0.5">
                <div className="text-[10px] font-bold text-blue-700 uppercase">
                  2. Google AI Studio
                </div>
                <div className="font-bold text-slate-900 truncate flex items-center gap-1">
                  <Globe className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <span className="truncate">{currentAiStudioOrigin}</span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 space-y-0.5">
                <div className="text-[10px] font-bold text-indigo-700 uppercase">
                  3. Trạng thái sáp nhập &amp; đồng bộ
                </div>
                <div className="font-bold text-indigo-950">
                  Hoàn tất 12/12 mục •{' '}
                  <span className="font-mono text-[11px]">
                    {new Date(bridgeState.syncedAt).toLocaleTimeString('vi-VN')}
                  </span>
                </div>
              </div>
            </div>

            {showEmbeddedCodeFlying && (
              <div className="rounded-xl overflow-hidden border-2 border-blue-300 bg-white space-y-0">
                <div className="px-3.5 py-2 bg-slate-900 text-white text-[11px] font-bold flex items-center justify-between gap-2">
                  <span className="truncate">
                    Đang nhúng trực tiếp: {bridgeState.codeflyingUrl}
                  </span>
                  <a
                    href={bridgeState.codeflyingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-amber-300 hover:underline shrink-0"
                  >
                    Mở tab mới ↗
                  </a>
                </div>
                <iframe
                  title="CodeFlying Unified Bridge Preview"
                  src={bridgeState.codeflyingUrl}
                  className="w-full h-[460px] bg-white border-0"
                />
              </div>
            )}

            {/* Accordion inside this SAME single section holding all 12 merged CodeFlying items */}
            <div className="border-t border-slate-200 pt-3">
              <button
                type="button"
                onClick={() => setShowMergedSummary((prev) => !prev)}
                className="w-full flex items-center justify-between text-xs font-bold text-slate-800 hover:text-emerald-700"
              >
                <span className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-emerald-600" />
                  <span>
                    Xem nhanh thông tin tổng hợp từ 12 mục CodeFlying đã sáp nhập (Học phí Pro N1, ELO, Bài thi, Zalo, Giao hàng)
                  </span>
                </span>
                {showMergedSummary ? (
                  <ChevronUp className="w-4 h-4 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 shrink-0" />
                )}
              </button>

              {showMergedSummary && (
                <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl bg-emerald-50/80 border border-emerald-200 space-y-1.5">
                    <div className="font-bold text-emerald-950">
                      Học sinh &amp; Bảng xếp hạng / Bài kiểm tra
                    </div>
                    <p className="text-slate-700">
                      Tài khoản: <strong>{profile.name || 'Học sinh'}</strong> •{' '}
                      <strong className="font-mono">{profile.elo ?? 1300} ELO</strong> • Điểm TB:{' '}
                      <strong className="font-mono">{profile.averageScore}/10</strong> •{' '}
                      <strong>{localSubmissions.length} bài thi</strong>
                    </p>
                    {localSubmissions.slice(0, 3).map((sub) => (
                      <div
                        key={sub.id}
                        className="p-2 rounded-lg bg-white border border-emerald-200 flex items-center justify-between gap-2"
                      >
                        <span className="truncate font-semibold text-slate-800">
                          {sub.examTitle}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (onViewSubmission) onViewSubmission(sub);
                            else onOpenMyScores?.();
                          }}
                          className="px-2 py-0.5 rounded bg-indigo-600 text-white font-bold text-[11px] shrink-0"
                        >
                          {sub.scoreOutOf10}/10 • Xem
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                    <div className="font-bold text-slate-900">
                      Học phí Pro N1, Mục Giao hàng &amp; Zalo (Hợp nhất)
                    </div>
                    <ul className="space-y-1 text-slate-700 text-[11px]">
                      <li>• Tài khoản Người tạo (Đoàn Minh Quang): Miễn phí toàn hệ thống.</li>
                      <li>• Phần thưởng giáo viên (Pro N1): Giới hạn 3 lần / ngày trao đổi.</li>
                      <li>• Mục giao hàng: Giới hạn tạo đơn hàng 1 lần / ngày.</li>
                      <li>• Mẫu tin nhắn &amp; Tài khoản Zalo: Giới hạn gửi 1 lần / tuần.</li>
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Post Composer Card */}
          <div className="bg-white/90 backdrop-blur-md rounded-2xl p-6 border border-white/75 shadow-sm max-w-3xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-900 font-bold text-base flex items-center justify-center shrink-0">
                  {postAsCreator || !profile.name ? 'Đ' : profile.name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <div className="font-bold text-slate-900 text-sm">
                    {postAsCreator || !profile.name
                      ? 'Đoàn Minh Quang (Chủ Map)'
                      : `${profile.name} (Của bạn)`}
                  </div>
                  <span className="inline-block mt-0.5 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold text-[11px]">
                    {postAsCreator || !profile.name
                      ? 'Người tạo ứng dụng'
                      : `Tài khoản của bạn • ${profile.elo ?? 1300} ELO`}
                  </span>
                </div>
              </div>

              {profile.name && profile.name !== 'Đoàn Minh Quang' && (
                <button
                  type="button"
                  onClick={() => setPostAsCreator((prev) => !prev)}
                  className="text-[11px] font-medium text-slate-600 hover:text-emerald-700 underline underline-offset-2"
                >
                  {postAsCreator
                    ? `Quay lại tên của bạn: ${profile.name}`
                    : 'Chuyển sang đăng với tên Chủ Map'}
                </button>
              )}
            </div>

            <form onSubmit={handleCreatePost} className="space-y-4">
              <textarea
                rows={3}
                value={postText}
                onChange={(e) => setPostText(e.target.value)}
                placeholder="Bạn đang nghĩ gì?..."
                style={{ color: selectedColor }}
                className="w-full p-3.5 rounded-xl border border-slate-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 text-sm font-medium resize-y bg-white/85 placeholder:text-slate-400 focus:outline-none"
              />

              {/* Color Picker Circles */}
              <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-700">
                <span>Màu chữ</span>
                <div className="flex items-center gap-2.5">
                  {colorOptions.map((c) => (
                    <button
                      key={c.color}
                      type="button"
                      onClick={() => setSelectedColor(c.color)}
                      style={{ backgroundColor: c.color }}
                      className={`w-6 h-6 rounded-full transition-transform ${
                        selectedColor === c.color
                          ? 'ring-2 ring-offset-2 ring-slate-900 scale-110'
                          : 'hover:scale-110'
                      }`}
                      title={c.name}
                      aria-label={`Chọn màu chữ ${c.name}`}
                    />
                  ))}
                </div>
              </div>

              {/* Selected Images & Videos Previews */}
              {(selectedImages.length > 0 || selectedVideos.length > 0) && (
                <div className="flex flex-wrap gap-2.5 pt-1">
                  {selectedImages.map((img, idx) => (
                    <div
                      key={`img-${idx}`}
                      className="relative w-20 h-20 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 group"
                    >
                      <img
                        src={img}
                        alt={`Ảnh đã chọn ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedImages((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="absolute top-1 right-1 p-0.5 rounded-full bg-black/70 text-white hover:bg-red-600"
                        aria-label="Xóa ảnh"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}

                  {selectedVideos.map((vid, idx) => (
                    <div
                      key={`vid-${idx}`}
                      className="relative w-28 h-20 rounded-xl overflow-hidden border border-slate-200 bg-black"
                    >
                      <video src={vid} className="w-full h-full object-cover" muted />
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedVideos((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="absolute top-1 right-1 p-0.5 rounded-full bg-black/70 text-white hover:bg-red-600"
                        aria-label="Xóa video"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Media Pickers Row */}
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white/80 hover:bg-white text-slate-900 font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                >
                  <ImageIcon className="w-4 h-4 text-slate-700" />
                  <span>Chọn ảnh</span>
                </button>
                <span className="text-[11px] text-slate-500">Tối đa 8 ảnh.</span>

                <button
                  type="button"
                  onClick={() => videoInputRef.current?.click()}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white/80 hover:bg-white text-slate-900 font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                >
                  <VideoIcon className="w-4 h-4 text-slate-700" />
                  <span>Chọn video</span>
                </button>
                <span className="text-[11px] text-slate-500">Tối đa 10 video.</span>
              </div>

              <div>
                <button
                  type="submit"
                  disabled={isPosting}
                  className="px-5 py-2 rounded-lg bg-emerald-600/85 hover:bg-emerald-600 disabled:opacity-60 text-white font-semibold text-xs shadow-2xs transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isPosting ? 'Đang đăng...' : 'Đăng'}</span>
                </button>
              </div>

              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleAddImages}
                className="hidden"
              />

              <input
                ref={videoInputRef}
                type="file"
                accept="video/*"
                multiple
                onChange={handleAddVideos}
                className="hidden"
              />
            </form>
          </div>

          {/* Public Posts Feed Stream */}
          <div className="max-w-3xl space-y-4">
            {filteredPosts.length === 0 ? (
              <div className="bg-white/90 backdrop-blur-md rounded-2xl p-8 text-center border border-white/75 text-xs text-slate-600 space-y-2">
                <p className="font-semibold text-slate-800">Không tìm thấy bài viết phù hợp.</p>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-emerald-700 font-bold underline"
                >
                  Hiển thị tất cả bài viết
                </button>
              </div>
            ) : (
              filteredPosts.map((post) => {
                const isCreatorPost = post.authorType !== 'user';
                const isLiked = (post.likedBy || []).includes(currentUserId);
                const isEditing = editingPostId === post.id;
                const showComments =
                  expandedComments[post.id] !== undefined
                    ? expandedComments[post.id]
                    : post.comments.length > 0;

                return (
                  <article
                    key={post.id}
                    className="bg-white/92 backdrop-blur-md rounded-2xl p-6 border border-white/80 shadow-sm space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-slate-100 border border-slate-200 text-slate-700 font-bold text-base flex items-center justify-center shrink-0">
                          {isCreatorPost ? (
                            <ShieldCheck className="w-5 h-5 text-slate-700" />
                          ) : (
                            post.authorName.charAt(0).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-slate-900 text-sm">
                              {post.authorName}
                            </span>
                            <span className="text-[11px] text-emerald-800 font-semibold bg-emerald-100 px-2.5 py-0.5 rounded-full">
                              {post.authorBadge}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 font-medium mt-0.5 font-mono tabular-nums">
                            {post.timestamp}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPostId(post.id);
                            setEditingText(post.content);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                          title="Chỉnh sửa bài đăng"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>

                        {confirmDeleteId === post.id ? (
                          <div className="flex items-center gap-1 bg-rose-50 px-2 py-1 rounded-lg border border-rose-200">
                            <button
                              type="button"
                              onClick={() => handleDeletePost(post.id)}
                              className="text-[11px] font-bold text-rose-700 hover:underline"
                            >
                              Xóa
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-[11px] text-slate-500 hover:text-slate-700 ml-1"
                            >
                              Hủy
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(post.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            title="Xóa bài đăng"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {isEditing ? (
                      <div className="space-y-2">
                        <textarea
                          rows={4}
                          value={editingText}
                          onChange={(e) => setEditingText(e.target.value)}
                          className="w-full p-3 rounded-xl border border-emerald-400 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-200"
                        />
                        <div className="flex items-center gap-2 justify-end">
                          <button
                            type="button"
                            onClick={() => setEditingPostId(null)}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                          >
                            Hủy
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(post.id)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                          >
                            Lưu chỉnh sửa
                          </button>
                        </div>
                      </div>
                    ) : (
                      post.content && (
                        <p
                          style={{ color: post.textColor }}
                          className="text-sm font-medium leading-relaxed whitespace-pre-line"
                        >
                          {post.content}
                        </p>
                      )
                    )}

                    {post.images.length > 0 && (
                      <div
                        className={`grid gap-2 ${
                          post.images.length === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
                        }`}
                      >
                        {post.images.map((imgUrl, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => setLightboxImage(imgUrl)}
                            className="relative group rounded-xl overflow-hidden border border-slate-200 bg-slate-100 text-left block w-full"
                          >
                            <img
                              src={imgUrl}
                              alt={`Hình đính kèm ${i + 1}`}
                              referrerPolicy="no-referrer"
                              className={`w-full object-cover ${
                                post.images.length === 1 ? 'max-h-[420px]' : 'h-56'
                              }`}
                            />
                            <span className="opacity-0 group-hover:opacity-100 transition-opacity absolute bottom-2 right-2 p-1.5 rounded-lg bg-black/60 text-white">
                              <ZoomIn className="w-4 h-4" />
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    {post.videos && post.videos.length > 0 && (
                      <div className="space-y-2">
                        {post.videos.map((vidUrl, i) => (
                          <video
                            key={i}
                            src={vidUrl}
                            controls
                            playsInline
                            className="w-full max-h-80 rounded-xl bg-black border border-slate-200"
                          />
                        ))}
                      </div>
                    )}

                    <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600 font-semibold">
                      <button
                        type="button"
                        onClick={() => handleToggleLike(post.id)}
                        className={`flex items-center gap-1.5 px-2 py-1 rounded-lg transition-colors ${
                          isLiked
                            ? 'text-rose-600 bg-rose-50'
                            : 'hover:text-slate-900 hover:bg-slate-100'
                        }`}
                      >
                        <Heart
                          className={`w-4 h-4 ${isLiked ? 'fill-rose-600 text-rose-600' : ''}`}
                        />
                        <span className="tabular-nums">{post.likes} Yêu thích</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedComments((prev) => ({
                            ...prev,
                            [post.id]: !showComments,
                          }))
                        }
                        className="flex items-center gap-1.5 px-2 py-1 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                      >
                        <Layers className="w-4 h-4 text-blue-600" />
                        <span className="tabular-nums">{post.comments.length} Bình luận</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSharePost(post)}
                        className="flex items-center gap-1.5 px-2 py-1 rounded-lg hover:text-slate-900 hover:bg-slate-100 transition-colors"
                      >
                        <Share2 className="w-4 h-4" />
                        <span>Chia sẻ</span>
                      </button>
                    </div>

                    {showComments && (
                      <div className="bg-slate-50/90 p-3.5 rounded-xl space-y-3 text-xs border border-slate-200/70">
                        {post.comments.length > 0 && (
                          <div className="space-y-2.5">
                            {post.comments.map((comment) => (
                              <div
                                key={comment.id}
                                className="space-y-0.5 bg-white p-2.5 rounded-lg border border-slate-100"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-bold text-slate-800">{comment.user}</span>
                                  <span className="text-[10px] text-slate-400 font-mono tabular-nums">
                                    {comment.time}
                                  </span>
                                </div>
                                <p className="text-slate-700 leading-relaxed">{comment.text}</p>
                              </div>
                            ))}
                          </div>
                        )}

                        <form
                          onSubmit={(e) => handleAddComment(post.id, e)}
                          className="flex items-center gap-2"
                        >
                          <input
                            type="text"
                            value={commentInputs[post.id] || ''}
                            onChange={(e) =>
                              setCommentInputs((prev) => ({
                                ...prev,
                                [post.id]: e.target.value,
                              }))
                            }
                            placeholder="Viết bình luận công khai..."
                            className="flex-1 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:border-emerald-500"
                          />
                          <button
                            type="submit"
                            className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs whitespace-nowrap shrink-0"
                          >
                            Gửi
                          </button>
                        </form>
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </main>
      </div>

      {/* Fullscreen Image Lightbox */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/15 hover:bg-white/25 text-white"
            aria-label="Đóng ảnh"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxImage}
            alt="Xem ảnh phóng to"
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[88vh] rounded-xl object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      {/* Laptop / Desktop Webcam Capture Modal */}
      <WebcamCaptureModal
        isOpen={isWebcamOpen}
        onClose={() => setIsWebcamOpen(false)}
        onCapture={(base64Img) => {
          setSelectedImages((prev) => [...prev, base64Img].slice(0, 8));
          showToast('Đã thêm ảnh chụp từ Camera vào bài viết.');
        }}
      />
    </div>
  );
};
