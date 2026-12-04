import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  Music,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Sparkles,
  Repeat,
  Headphones,
  ChevronUp,
  ChevronDown,
  Wand2,
  Radio,
  EyeOff,
  Eye,
  GripVertical,
  SkipBack,
  SkipForward,
  RotateCcw,
  Crown,
  Lock,
} from 'lucide-react';
import {
  createProceduralStudyAudioUrl,
  WebAudioStyleId,
} from '../utils/webAudioMusic';
import {
  ProMembershipState,
  getProMembershipState,
  hasActiveProTier,
} from './EnglishMasterProHub';

export type BackgroundMusicTier = 'free' | 'pro';

export interface BackgroundTrack {
  id: string;
  title: string;
  vibe: string;
  genre: string;
  url: string;
  fallbackStyle: WebAudioStyleId;
  tier: BackgroundMusicTier;
  isAiGenerated?: boolean;
  isWebAudio?: boolean;
}

interface BackgroundMusicPlayerProps {
  proMembership?: ProMembershipState;
  onOpenProUpgrade?: () => void;
}

const POSITION_STORAGE_KEY = 'em_bg_music_pos_v1';

const PRESET_BACKGROUND_TRACKS: BackgroundTrack[] = [
  // ===== KHO NHẠC NỀN THƯỜNG (KHÔNG PRO • 4 BÀI CƠ BẢN) =====
  {
    id: 'bg-lofi-1',
    title: '1. Lofi Study Chill • Tập Trung Ôn Thi',
    vibe: 'Giai điệu Lofi Rhodes cơ bản nhẹ nhàng cho tài khoản Thường (Không Pro)',
    genre: 'Nhạc Thường #1 • Lofi Ambient',
    url: 'procedural://lofi',
    fallbackStyle: 'lofi',
    tier: 'free',
    isWebAudio: true,
  },
  {
    id: 'bg-acoustic-2',
    title: '2. Acoustic Calm • Thư Giãn Cơ Bản',
    vibe: 'Tiếng đàn guitar mộc êm dịu giúp giữ bình tĩnh khi làm bài tập Tiếng Anh',
    genre: 'Nhạc Thường #2 • Acoustic Guitar',
    url: 'procedural://acoustic',
    fallbackStyle: 'acoustic',
    tier: 'free',
    isWebAudio: true,
  },
  {
    id: 'bg-classical-3',
    title: '3. Classical Piano Focus • Ôn Từ Vựng',
    vibe: 'Âm hưởng Piano cơ bản hỗ trợ ghi nhớ từ vựng & ngữ pháp',
    genre: 'Nhạc Thường #3 • Classical Piano',
    url: 'procedural://piano',
    fallbackStyle: 'piano',
    tier: 'free',
    isWebAudio: true,
  },
  {
    id: 'bg-rain-4',
    title: '4. Mưa Nhẹ Ban Chiều • Nền Tĩnh Lặng',
    vibe: 'Tiếng mưa rơi êm nhẹ giúp tập trung ôn đề trên bản Thường',
    genre: 'Nhạc Thường #4 • Nature Rain',
    url: 'procedural://rain',
    fallbackStyle: 'rain',
    tier: 'free',
    isWebAudio: true,
  },

  // ===== KHO NHẠC NỀN PRO (ĐỘC QUYỀN TÀI KHOẢN PRO • 6 BÀI ĐẶC QUYỀN) =====
  {
    id: 'bg-theta-5',
    title: '5. [PRO] Sóng Alpha 432Hz • Deep Memory Boost',
    vibe: 'Tần số hài hòa độc quyền Pro giúp trí nhớ dài hạn hoạt động tối đa khi học Word Form',
    genre: 'Nhạc Nền Pro #1 • Alpha Brainwave',
    url: 'procedural://theta_focus',
    fallbackStyle: 'theta_focus',
    tier: 'pro',
    isWebAudio: true,
  },
  {
    id: 'bg-sakura-6',
    title: '6. [PRO] Sakura Chill • Hứng Khởi Đọc Hiểu',
    vibe: 'Âm sắc ngũ cung tươi sáng độc quyền cho thành viên English Master Pro',
    genre: 'Nhạc Nền Pro #2 • Sakura Chill',
    url: 'procedural://sakura_chill',
    fallbackStyle: 'sakura_chill',
    tier: 'pro',
    isWebAudio: true,
  },
  {
    id: 'bg-jazz-7',
    title: '7. [PRO] Jazz Cafe Ôn Thi • Nhịp Điệu Sáng Tạo',
    vibe: 'Hòa âm Jazz Lounge Pro ấm áp như ngồi học ở quán cà phê cao cấp, chống buồn ngủ',
    genre: 'Nhạc Nền Pro #3 • Jazz Study Cafe',
    url: 'procedural://jazz_cafe',
    fallbackStyle: 'jazz_cafe',
    tier: 'pro',
    isWebAudio: true,
  },
  {
    id: 'bg-forest-8',
    title: '8. [PRO] Suối Rừng Trong Lành • Thanh Lọc Tâm Trí',
    vibe: 'Tiếng chuông tinh thể độc quyền Pro cùng hơi thở thiên nhiên giải tỏa áp lực thi cử',
    genre: 'Nhạc Nền Pro #4 • Crystal Forest',
    url: 'procedural://crystal_forest',
    fallbackStyle: 'crystal_forest',
    tier: 'pro',
    isWebAudio: true,
  },
  {
    id: 'bg-synth-9',
    title: '9. [PRO] Đêm Khuya Yên Tĩnh • Chạy Nước Rút 80 Câu',
    vibe: 'Giai điệu Synth Pad Pro trầm ấm giữ nhịp độ ổn định làm trọn đề Pro 80 câu',
    genre: 'Nhạc Nền Pro #5 • Deep Night Pad',
    url: 'procedural://synth_night',
    fallbackStyle: 'synth_night',
    tier: 'pro',
    isWebAudio: true,
  },
  {
    id: 'bg-strings-10',
    title: '10. [PRO] Dàn Dây Cổ Điển • Bứt Phá Điểm 9–10',
    vibe: 'Hợp âm dàn dây giao hưởng Pro truyền cảm hứng học tập đỉnh cao không giới hạn',
    genre: 'Nhạc Nền Pro #6 • Classical Strings',
    url: 'procedural://classical_strings',
    fallbackStyle: 'classical_strings',
    tier: 'pro',
    isWebAudio: true,
  },
];

interface WidgetPos {
  x: number;
  y: number;
}

function loadSavedPosition(): WidgetPos | null {
  try {
    const raw = localStorage.getItem(POSITION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.x === 'number' && typeof parsed?.y === 'number') {
      return { x: parsed.x, y: parsed.y };
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export const BackgroundMusicPlayer: React.FC<BackgroundMusicPlayerProps> = ({
  proMembership,
  onOpenProUpgrade,
}) => {
  const [localProMembership, setLocalProMembership] = useState<ProMembershipState>(() =>
    getProMembershipState()
  );

  useEffect(() => {
    const syncPro = (e: Event) => {
      const detail = (e as CustomEvent<ProMembershipState>).detail;
      setLocalProMembership(detail || getProMembershipState());
    };
    window.addEventListener('em_pro_status_changed', syncPro);
    return () => window.removeEventListener('em_pro_status_changed', syncPro);
  }, []);

  const effectiveProMembership = proMembership ?? localProMembership;
  const isProUnlocked = hasActiveProTier(effectiveProMembership);

  const [tracks, setTracks] = useState<BackgroundTrack[]>(PRESET_BACKGROUND_TRACKS);
  const [activeTrackId, setActiveTrackId] = useState<string>(PRESET_BACKGROUND_TRACKS[0].id);
  const [activePoolTab, setActivePoolTab] = useState<'all' | 'free' | 'pro'>('all');
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [volume, setVolume] = useState<number>(0.4);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isLooping, setIsLooping] = useState<boolean>(true);
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [isTrackListOpen, setIsTrackListOpen] = useState<boolean>(true);
  const [isWidgetHidden, setIsWidgetHidden] = useState<boolean>(false);

  // Draggable viewport position state (used for BOTH hidden pill and expanded/mini bar)
  const [position, setPosition] = useState<WidgetPos | null>(() => loadSavedPosition());
  const [isDraggingWidget, setIsDraggingWidget] = useState<boolean>(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startPointerX: number;
    startPointerY: number;
    originLeft: number;
    originTop: number;
    moved: boolean;
  } | null>(null);
  const suppressNextClickRef = useRef<boolean>(false);

  // Custom AI & Web Audio Music Generation State
  const [aiPrompt, setAiPrompt] = useState<string>(
    'Soft lofi study beat with acoustic piano for exam focus'
  );
  const [isGeneratingAi, setIsGeneratingAi] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [isQuotaLimited, setIsQuotaLimited] = useState<boolean>(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const generatedBlobUrlsRef = useRef<string[]>([]);

  const freeTracks = useMemo(
    () => tracks.filter((t) => t.tier === 'free'),
    [tracks]
  );
  const proTracks = useMemo(
    () => tracks.filter((t) => t.tier === 'pro'),
    [tracks]
  );
  const accessibleTracks = useMemo(
    () => (isProUnlocked ? tracks : freeTracks),
    [isProUnlocked, tracks, freeTracks]
  );

  // If account loses Pro status (or switches back to Thường), automatically revert away from Pro tracks
  useEffect(() => {
    const current = tracks.find((t) => t.id === activeTrackId);
    if (!isProUnlocked && current && current.tier === 'pro') {
      const fallbackFree = freeTracks[0] || PRESET_BACKGROUND_TRACKS[0];
      setActiveTrackId(fallbackFree.id);
      setIsPlaying(false);
      setStatusNotice(
        'Đã chuyển về kho Nhạc Nền Thường (Không Pro). Nâng cấp Tài khoản Pro để mở lại kho Nhạc Nền Pro độc quyền.'
      );
    }
  }, [isProUnlocked, activeTrackId, tracks, freeTracks]);

  const activeTrackIndex = Math.max(
    0,
    accessibleTracks.findIndex((t) => t.id === activeTrackId)
  );
  const activeTrack =
    accessibleTracks[activeTrackIndex] || freeTracks[0] || tracks[0];

  const displayedTracks = useMemo(() => {
    if (activePoolTab === 'free') return freeTracks;
    if (activePoolTab === 'pro') return proTracks;
    return tracks;
  }, [activePoolTab, freeTracks, proTracks, tracks]);

  const clampPosition = useCallback((x: number, y: number): WidgetPos => {
    if (typeof window === 'undefined') return { x, y };
    const rect = containerRef.current?.getBoundingClientRect();
    const width = rect?.width || (isWidgetHidden ? 280 : 380);
    const height = rect?.height || (isWidgetHidden ? 48 : 64);
    const margin = 8;
    const maxX = Math.max(margin, window.innerWidth - width - margin);
    const maxY = Math.max(margin, window.innerHeight - height - margin);
    return {
      x: Math.round(Math.min(maxX, Math.max(margin, x))),
      y: Math.round(Math.min(maxY, Math.max(margin, y))),
    };
  }, [isWidgetHidden]);

  // Keep dragged widget inside viewport on resize or state toggle (hidden <-> visible)
  useEffect(() => {
    if (!position) return;
    const raf = window.requestAnimationFrame(() => {
      setPosition((prev) => {
        if (!prev) return prev;
        const clamped = clampPosition(prev.x, prev.y);
        if (clamped.x === prev.x && clamped.y === prev.y) return prev;
        try {
          localStorage.setItem(POSITION_STORAGE_KEY, JSON.stringify(clamped));
        } catch {
          // ignore
        }
        return clamped;
      });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [isWidgetHidden, isExpanded, clampPosition]);

  useEffect(() => {
    const onResize = () => {
      setPosition((prev) => (prev ? clampPosition(prev.x, prev.y) : prev));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [clampPosition]);

  // Cleanup generated Blob URLs on unmount
  useEffect(() => {
    return () => {
      generatedBlobUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  // Materialize procedural:// URLs lazily into offline Blob WAV URLs when selected
  useEffect(() => {
    let resolvedUrl = activeTrack.url;
    if (resolvedUrl.startsWith('procedural://')) {
      const generated = createProceduralStudyAudioUrl(
        activeTrack.title,
        activeTrack.fallbackStyle
      );
      generatedBlobUrlsRef.current.push(generated.audioUrl);
      resolvedUrl = generated.audioUrl;
      setTracks((prev) =>
        prev.map((t) =>
          t.id === activeTrack.id ? { ...t, url: resolvedUrl, isWebAudio: true } : t
        )
      );
    }

    if (!audioRef.current) {
      audioRef.current = new Audio(resolvedUrl);
    } else {
      audioRef.current.src = resolvedUrl;
    }

    const audio = audioRef.current;
    audio.volume = isMuted ? 0 : volume;
    audio.loop = isLooping;

    const handleAudioError = () => {
      if (resolvedUrl.startsWith('blob:') || resolvedUrl.startsWith('data:')) {
        return;
      }
      const fallback = createProceduralStudyAudioUrl(
        activeTrack.title,
        activeTrack.fallbackStyle
      );
      generatedBlobUrlsRef.current.push(fallback.audioUrl);
      setTracks((prev) =>
        prev.map((t) =>
          t.id === activeTrack.id
            ? { ...t, url: fallback.audioUrl, isWebAudio: true }
            : t
        )
      );
      audio.src = fallback.audioUrl;
      if (isPlaying) {
        audio.play().catch(() => setIsPlaying(false));
      }
    };

    audio.addEventListener('error', handleAudioError);

    if (isPlaying) {
      audio.play().catch((err) => {
        console.warn('Audio auto-play prevented:', err);
        setIsPlaying(false);
      });
    }

    return () => {
      audio.removeEventListener('error', handleAudioError);
      audio.pause();
    };
  }, [activeTrackId, activeTrack.url]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : volume;
    }
  }, [volume, isMuted]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.loop = isLooping;
    }
  }, [isLooping]);

  const notifyProRequired = (featureLabel: string) => {
    setAiError(null);
    setStatusNotice(
      `🔒 "${featureLabel}" thuộc gói Nhạc Nền Pro độc quyền! Tài khoản Thường / Eduction-only chỉ dùng kho Nhạc Nền Thường (4 bài cơ bản). Hãy đăng ký English Master Pro để mở khóa.`
    );
  };

  const togglePlayPause = () => {
    if (!audioRef.current) return;
    if (activeTrack.tier === 'pro' && !isProUnlocked) {
      notifyProRequired(activeTrack.title);
      return;
    }

    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current
        .play()
        .then(() => {
          setIsPlaying(true);
        })
        .catch((err) => {
          console.warn('Playback blocked by browser policy:', err);
        });
    }
  };

  const handleSelectTrack = (track: BackgroundTrack) => {
    if (track.tier === 'pro' && !isProUnlocked) {
      notifyProRequired(track.title);
      return;
    }
    setStatusNotice(null);
    setActiveTrackId(track.id);
    setIsPlaying(true);
  };

  const handleSwitchTrack = (direction: -1 | 1) => {
    if (accessibleTracks.length === 0) return;
    const nextIdx =
      (activeTrackIndex + direction + accessibleTracks.length) %
      accessibleTracks.length;
    setActiveTrackId(accessibleTracks[nextIdx].id);
    setIsPlaying(true);
  };

  // Pointer drag handlers for moving both hidden & visible player freely anywhere
  const handleStartDrag = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unsupported
    }

    dragStateRef.current = {
      pointerId: e.pointerId,
      startPointerX: e.clientX,
      startPointerY: e.clientY,
      originLeft: rect.left,
      originTop: rect.top,
      moved: false,
    };
    setIsDraggingWidget(true);
  };

  const handleMoveDrag = (e: React.PointerEvent<HTMLElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startPointerX;
    const dy = e.clientY - drag.startPointerY;

    if (!drag.moved && Math.hypot(dx, dy) > 5) {
      drag.moved = true;
    }
    if (drag.moved) {
      const clamped = clampPosition(drag.originLeft + dx, drag.originTop + dy);
      setPosition(clamped);
    }
  };

  const handleEndDrag = (e: React.PointerEvent<HTMLElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    if (drag.moved) {
      suppressNextClickRef.current = true;
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 120);
      setPosition((prev) => {
        if (!prev) return prev;
        try {
          localStorage.setItem(POSITION_STORAGE_KEY, JSON.stringify(prev));
        } catch {
          // ignore
        }
        return prev;
      });
    }

    dragStateRef.current = null;
    setIsDraggingWidget(false);
  };

  const handleResetPosition = () => {
    setPosition(null);
    try {
      localStorage.removeItem(POSITION_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  // Web Audio Studio Generator — strictly split between Free basic presets and Pro Custom Studio
  const handleCreateWebAudio = (
    tier: BackgroundMusicTier,
    forcedStyle?: WebAudioStyleId,
    customLabel?: string
  ) => {
    if (tier === 'pro' && !isProUnlocked) {
      notifyProRequired('Web Audio Studio Pro (Tạo nhạc tùy chỉnh theo mô tả)');
      return;
    }

    const promptText = (customLabel || aiPrompt || 'Lofi study focus').trim();
    const generated = createProceduralStudyAudioUrl(promptText, forcedStyle);
    generatedBlobUrlsRef.current.push(generated.audioUrl);

    const newWebTrack: BackgroundTrack = {
      id: `webaudio-${tier}-${Date.now()}`,
      title:
        tier === 'pro'
          ? `👑 [PRO] Studio: ${promptText.slice(0, 26)}${promptText.length > 26 ? '...' : ''}`
          : `🎵 [Thường] ${promptText.slice(0, 28)}${promptText.length > 28 ? '...' : ''}`,
      vibe: `${generated.styleLabelVi} — Tạo bằng Web Audio (${
        tier === 'pro' ? 'Bản Pro Studio' : 'Bản Thường Không Pro'
      })`,
      genre:
        tier === 'pro'
          ? 'Web Audio Studio Pro (Độc quyền Pro)'
          : 'Web Audio Thường (Không Pro)',
      url: generated.audioUrl,
      fallbackStyle: generated.style,
      tier,
      isAiGenerated: true,
      isWebAudio: true,
    };

    setTracks((prev) => [newWebTrack, ...prev]);
    setActiveTrackId(newWebTrack.id);
    setIsPlaying(true);
    setIsTrackListOpen(true);
    setAiError(null);
    setIsQuotaLimited(false);
    setStatusNotice(
      `Đã tạo bản nhạc ${tier === 'pro' ? 'Pro Studio' : 'Thường'} "${generated.styleLabelVi}" và bắt đầu phát!`
    );
    window.setTimeout(() => setStatusNotice(null), 5000);
  };

  // Pro Exclusive Lyria AI Study Music Generator via /api/generate-background-music
  const handleGenerateLyriaMusic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isProUnlocked) {
      notifyProRequired('Sáng tạo Nhạc Nền Lyria AI Pro');
      return;
    }
    if (!aiPrompt.trim() || isGeneratingAi) return;

    setIsGeneratingAi(true);
    setAiError(null);
    setIsQuotaLimited(false);
    setStatusNotice(null);

    try {
      const res = await fetch('/api/generate-background-music', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: aiPrompt.trim() }),
      });

      const resData = await res.json().catch(() => ({}));
      if (!res.ok || !resData.success) {
        if (res.status === 429 || resData.errorCode === 'QUOTA_EXCEEDED' || resData.requiresPaidKey) {
          setIsQuotaLimited(true);
        }
        throw new Error(
          resData.error ||
            'Lyria-3 AI cần API Key trả phí hỗ trợ Lyria-3. Tài khoản Pro có thể tạo ngay nhạc Web Audio Studio Pro miễn phí hạn mức bên dưới!'
        );
      }

      const newAiTrack: BackgroundTrack = {
        id: `ai-lyria-${Date.now()}`,
        title: `✨ [PRO] Lyria AI: ${aiPrompt.trim().slice(0, 26)}...`,
        vibe: `Âm thanh nhạc nền Pro được sáng tạo riêng bởi Lyria AI: "${aiPrompt.trim()}"`,
        genre: 'Lyria AI Pro Exclusive',
        url: resData.audioDataUrl,
        fallbackStyle: 'lofi',
        tier: 'pro',
        isAiGenerated: true,
      };

      setTracks((prev) => [newAiTrack, ...prev]);
      setActiveTrackId(newAiTrack.id);
      setIsPlaying(true);
      setIsTrackListOpen(true);
      setStatusNotice('Đã sáng tạo xong bản nhạc Lyria AI Pro mới và bắt đầu phát!');
    } catch (err: any) {
      console.error('Lyria Music error:', err);
      setAiError(err.message || 'Lỗi khi tạo nhạc nền bằng Lyria AI.');
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const wrapperPositionStyle: React.CSSProperties = position
    ? { left: `${position.x}px`, top: `${position.y}px` }
    : { right: '16px', bottom: '16px' };

  // HIDDEN / MINIMIZED MODE: Freely draggable anywhere + quick track switching!
  if (isWidgetHidden) {
    return (
      <div
        ref={containerRef}
        style={wrapperPositionStyle}
        className={`fixed z-40 font-sans select-none ${
          isDraggingWidget ? 'cursor-grabbing scale-[1.02]' : ''
        }`}
      >
        <div
          onPointerDown={handleStartDrag}
          onPointerMove={handleMoveDrag}
          onPointerUp={handleEndDrag}
          onPointerCancel={handleEndDrag}
          className={`flex items-center gap-1.5 px-2.5 py-2 rounded-full bg-slate-900/95 backdrop-blur-md text-white shadow-2xl touch-none cursor-grab active:cursor-grabbing border ${
            isProUnlocked ? 'border-amber-400/70' : 'border-indigo-500/50'
          }`}
          title="Kéo thả tự do đến mọi vị trí trên màn hình • Chuyển bài nhanh ngay cả khi đang ẩn"
        >
          <span className="text-slate-400 hover:text-amber-300 px-0.5 flex items-center" aria-label="Kéo di chuyển">
            <GripVertical className="w-4 h-4" />
          </span>

          <span
            className={`px-1.5 py-0.5 rounded-full text-[9px] font-black shrink-0 ${
              isProUnlocked
                ? 'bg-amber-400 text-amber-950'
                : 'bg-slate-700 text-slate-200'
            }`}
          >
            {isProUnlocked ? 'PRO' : 'THƯỜNG'}
          </span>

          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => {
              if (suppressNextClickRef.current) return;
              handleSwitchTrack(-1);
            }}
            className="p-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
            title="Chuyển sang bài trước"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => {
              if (suppressNextClickRef.current) return;
              togglePlayPause();
            }}
            className={`p-1.5 rounded-full transition-colors ${
              isPlaying
                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                : 'bg-indigo-600 hover:bg-indigo-500 text-white'
            }`}
            title={isPlaying ? 'Tạm dừng nhạc' : 'Phát nhạc'}
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => {
              if (suppressNextClickRef.current) return;
              handleSwitchTrack(1);
            }}
            className="p-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
            title="Chuyển sang bài tiếp theo"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>

          <div className="px-1.5 max-w-[125px] sm:max-w-[165px] truncate text-[11px] font-bold text-amber-300 flex items-center gap-1">
            <Music className={`w-3.5 h-3.5 shrink-0 ${isPlaying ? 'animate-pulse text-emerald-400' : 'text-amber-300'}`} />
            <span className="truncate">
              {activeTrackIndex + 1}/{accessibleTracks.length} • {activeTrack.title.replace(/^\d+\.\s*/, '')}
            </span>
          </div>

          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => {
              if (suppressNextClickRef.current) return;
              setIsWidgetHidden(false);
            }}
            className="px-2.5 py-1 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[10px] flex items-center gap-1 transition-colors shrink-0"
            title="Hiện đầy đủ trình phát nhạc"
          >
            <Eye className="w-3 h-3" />
            <span>Hiện</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      style={wrapperPositionStyle}
      className={`fixed z-40 max-w-md w-[calc(100%-2rem)] sm:w-full font-sans flex flex-col gap-2 ${
        isDraggingWidget ? 'select-none' : 'transition-[box-shadow] duration-150'
      }`}
    >
      {/* Expanded Track Selection & Split Free vs Pro Music Panel */}
      {isExpanded && (
        <div
          className={`bg-slate-900/98 backdrop-blur-md rounded-3xl p-4 sm:p-5 text-white shadow-2xl space-y-3.5 text-xs animate-fade-in max-h-[75vh] overflow-y-auto border ${
            isProUnlocked ? 'border-amber-400/50' : 'border-indigo-500/40'
          }`}
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5 gap-2">
            <span className="font-black text-amber-300 flex items-center gap-1.5 uppercase text-[11px] tracking-wide">
              <Radio className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                {isProUnlocked ? 'Nhạc Nền Pro (Độc Quyền)' : 'Nhạc Nền Thường (Không Pro)'}
              </span>
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              {position && (
                <button
                  type="button"
                  onClick={handleResetPosition}
                  className="px-2 py-1 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-[10px] flex items-center gap-1"
                  title="Đặt lại vị trí góc dưới phải"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsLooping(!isLooping)}
                className={`px-2.5 py-1 rounded-full font-bold text-[10px] flex items-center gap-1 ${
                  isLooping ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'
                }`}
              >
                <Repeat className="w-3 h-3" />
                <span>{isLooping ? 'Lặp lại' : 'Tắt lặp'}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsExpanded(false)}
                className="px-2.5 py-1 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-[10px] flex items-center gap-1"
                title="Thu gọn bảng nhạc"
              >
                <ChevronDown className="w-3 h-3" />
                <span>Thu</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsExpanded(false);
                  setIsWidgetHidden(true);
                }}
                className="px-2.5 py-1 rounded-full bg-slate-800 hover:bg-rose-900/80 text-slate-200 hover:text-rose-200 font-bold text-[10px] flex items-center gap-1 transition-colors"
                title="Thu thành thanh nhỏ kéo thả tự do"
              >
                <EyeOff className="w-3 h-3" />
                <span>Ẩn đi</span>
              </button>
            </div>
          </div>

          {/* Account Tier Separation Banner: Pro vs Non-Pro */}
          <div
            className={`p-2.5 rounded-2xl border flex items-center justify-between gap-2 ${
              isProUnlocked
                ? 'bg-amber-500/15 border-amber-400/50 text-amber-100'
                : 'bg-slate-800/90 border-slate-700 text-slate-200'
            }`}
          >
            <div className="space-y-0.5 min-w-0">
              <div className="font-black text-[11px] flex items-center gap-1.5">
                {isProUnlocked ? (
                  <>
                    <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span className="text-amber-300">
                      Tài Khoản Pro • Mở Khóa Toàn Bộ ({accessibleTracks.length} bài)
                    </span>
                  </>
                ) : (
                  <>
                    <Music className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    <span className="text-sky-300">
                      Tài Khoản Thường / Không Pro ({freeTracks.length}/{tracks.length} bài cơ bản)
                    </span>
                  </>
                )}
              </div>
              <p className="text-[10px] text-slate-300 leading-snug">
                {isProUnlocked
                  ? `Gồm ${freeTracks.length} bài Thường + ${proTracks.length} bài Nhạc Nền Pro độc quyền + Web Audio Studio & Lyria AI.`
                  : `Tách riêng rõ ràng: Không Pro chỉ nghe ${freeTracks.length} bài Thường. ${proTracks.length} bài Pro & Studio tùy chỉnh cần Tài khoản Pro.`}
              </p>
            </div>
            {!isProUnlocked && onOpenProUpgrade && (
              <button
                type="button"
                onClick={onOpenProUpgrade}
                className="px-2.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-amber-950 font-black text-[10px] shrink-0 transition-colors"
              >
                Mở Pro
              </button>
            )}
          </div>

          {/* Volume Control Slider */}
          <div className="flex items-center gap-3 bg-slate-800/80 p-2.5 rounded-2xl border border-slate-700">
            <Volume2 className="w-4 h-4 text-indigo-400 shrink-0" />
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={isMuted ? 0 : volume}
              onChange={(e) => {
                setVolume(parseFloat(e.target.value));
                setIsMuted(false);
              }}
              className="w-full accent-indigo-500 h-1.5 bg-slate-700 rounded-lg cursor-pointer"
            />
            <span className="font-mono text-[10px] text-slate-300 shrink-0 w-8 text-right">
              {Math.round((isMuted ? 0 : volume) * 100)}%
            </span>
          </div>

          {/* Pool Filter Tabs + Collapsible Track List */}
          <div className="space-y-2">
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setActivePoolTab('all');
                  setIsTrackListOpen(true);
                }}
                className={`py-1.5 px-2 rounded-xl font-bold text-[10px] transition-colors ${
                  activePoolTab === 'all'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
              >
                Tất cả ({tracks.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setActivePoolTab('free');
                  setIsTrackListOpen(true);
                }}
                className={`py-1.5 px-2 rounded-xl font-bold text-[10px] transition-colors ${
                  activePoolTab === 'free'
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
              >
                Nhạc Thường ({freeTracks.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setActivePoolTab('pro');
                  setIsTrackListOpen(true);
                }}
                className={`py-1.5 px-2 rounded-xl font-bold text-[10px] transition-colors flex items-center justify-center gap-1 ${
                  activePoolTab === 'pro'
                    ? 'bg-amber-400 text-amber-950'
                    : 'bg-slate-800 hover:bg-slate-700 text-amber-300'
                }`}
              >
                <Crown className="w-3 h-3" />
                <span>Nhạc Pro ({proTracks.length})</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsTrackListOpen(!isTrackListOpen)}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700/90 border border-slate-700 text-left transition-all"
            >
              <div className="min-w-0">
                <div className="text-[11px] font-black text-amber-300 uppercase tracking-wide">
                  Danh Sách Nhạc ({displayedTracks.length} bài)
                </div>
                <div className="text-[10px] text-slate-300 truncate">
                  {isTrackListOpen
                    ? isProUnlocked
                      ? 'Bạn đang ở gói Pro — chọn bất kỳ bài Thường hoặc Pro'
                      : 'Tài khoản Thường chỉ phát nhóm Thường; nhóm Pro đã khóa'
                    : `Đang chọn: ${activeTrack.title}`}
                </div>
              </div>
              <span className="ml-2 px-2.5 py-1 rounded-lg bg-indigo-600/90 text-white text-[10px] font-extrabold flex items-center gap-1 shrink-0">
                <span>{isTrackListOpen ? 'Thu bớt' : 'Mở list'}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    isTrackListOpen ? 'rotate-180' : ''
                  }`}
                />
              </span>
            </button>

            {isTrackListOpen && (
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1 pt-0.5 animate-fade-in">
                {displayedTracks.map((track) => {
                  const isSelected = track.id === activeTrack.id;
                  const isLocked = track.tier === 'pro' && !isProUnlocked;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => handleSelectTrack(track)}
                      className={`w-full text-left p-2.5 rounded-2xl border transition-all space-y-0.5 ${
                        isLocked
                          ? 'bg-slate-900/90 border-amber-500/30 text-slate-400 hover:border-amber-400/60'
                          : isSelected
                          ? 'bg-indigo-600/90 border-indigo-400 text-white font-bold shadow-md'
                          : 'bg-slate-800/60 hover:bg-slate-800 border-slate-700 text-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between font-black text-xs gap-2">
                        <span className="truncate flex items-center gap-1.5">
                          {isLocked && <Lock className="w-3 h-3 text-amber-400 shrink-0" />}
                          <span className="truncate">{track.title}</span>
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                              track.tier === 'pro'
                                ? isLocked
                                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                  : 'bg-amber-400 text-amber-950'
                                : 'bg-sky-500/20 text-sky-300 border border-sky-400/40'
                            }`}
                          >
                            {track.tier === 'pro' ? (isLocked ? '🔒 PRO' : 'PRO') : 'THƯỜNG'}
                          </span>
                          {isSelected && isPlaying && !isLocked && (
                            <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping shrink-0" />
                          )}
                        </div>
                      </div>
                      <p className="text-[10px] text-slate-300/90 leading-tight line-clamp-2">
                        {track.vibe}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Separated Generators: Basic Free Presets vs Pro Exclusive Studio + Lyria AI */}
          <form onSubmit={handleGenerateLyriaMusic} className="pt-2 border-t border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-black text-amber-300 flex items-center gap-1.5 text-[11px]">
                <Wand2 className="w-3.5 h-3.5 text-purple-400" />
                <span>Tạo Nhạc Nền (Tách Riêng Thường &amp; Pro)</span>
              </span>
            </div>

            {/* Free basic quick presets (Available to Non-Pro) */}
            <div className="space-y-1">
              <div className="text-[10px] font-bold text-sky-300">
                Mẫu Nhạc Thường (Không Pro — 2 kiểu cơ bản):
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { style: 'lofi' as const, label: 'Lofi Rhodes' },
                    { style: 'piano' as const, label: 'Piano Focus' },
                  ]
                ).map((preset) => (
                  <button
                    key={preset.style}
                    type="button"
                    onClick={() => handleCreateWebAudio('free', preset.style, preset.label)}
                    className="px-2.5 py-1 rounded-lg bg-sky-950/70 hover:bg-sky-900 border border-sky-700/70 text-sky-200 text-[10px] font-bold transition-colors"
                  >
                    + {preset.label} (Thường)
                  </button>
                ))}
              </div>
            </div>

            {/* Pro-only quick studio presets */}
            <div className="space-y-1">
              <div className="text-[10px] font-bold text-amber-300 flex items-center gap-1">
                <Crown className="w-3 h-3" />
                <span>Mẫu Nhạc Pro Studio (Chỉ dành cho Tài khoản Pro):</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { style: 'jazz_cafe' as const, label: 'Jazz Cafe Pro' },
                    { style: 'theta_focus' as const, label: 'Alpha 432Hz Pro' },
                    { style: 'crystal_forest' as const, label: 'Suối Rừng Pro' },
                    { style: 'classical_strings' as const, label: 'Dàn Dây Pro' },
                  ]
                ).map((preset) => (
                  <button
                    key={preset.style}
                    type="button"
                    onClick={() => handleCreateWebAudio('pro', preset.style, preset.label)}
                    className={`px-2.5 py-1 rounded-lg border text-[10px] font-bold transition-colors flex items-center gap-1 ${
                      isProUnlocked
                        ? 'bg-amber-500/20 hover:bg-amber-500/35 border-amber-400/60 text-amber-200'
                        : 'bg-slate-800/80 border-slate-700 text-slate-400'
                    }`}
                  >
                    {!isProUnlocked && <Lock className="w-2.5 h-2.5 text-amber-400" />}
                    <span>+ {preset.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Pro Custom Prompt Studio + Lyria AI */}
            <div className="relative">
              <input
                type="text"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                disabled={!isProUnlocked}
                placeholder={
                  isProUnlocked
                    ? 'Nhập mô tả nhạc nền Pro (Ví dụ: Nhạc Lofi piano nhẹ nhàng mưa rơi)...'
                    : '🔒 Nhập mô tả tạo nhạc tùy chỉnh chỉ mở cho Tài khoản Pro...'
                }
                className="w-full p-2.5 rounded-xl border border-slate-700 bg-slate-800 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 disabled:opacity-60"
              />
            </div>

            {statusNotice && (
              <div className="text-[11px] text-amber-200 font-bold bg-amber-950/60 p-2.5 rounded-xl border border-amber-500/60 flex items-center justify-between gap-2">
                <span>{statusNotice}</span>
                {!isProUnlocked && onOpenProUpgrade && (
                  <button
                    type="button"
                    onClick={onOpenProUpgrade}
                    className="px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-amber-950 font-black text-[10px] shrink-0"
                  >
                    Nâng cấp Pro
                  </button>
                )}
              </div>
            )}

            {aiError && (
              <div className="space-y-2 text-[11px] text-amber-200 font-semibold bg-rose-950/60 p-2.5 rounded-xl border border-rose-700/80">
                <p>{aiError}</p>
                {isQuotaLimited && isProUnlocked && (
                  <button
                    type="button"
                    onClick={() => handleCreateWebAudio('pro', undefined, aiPrompt)}
                    className="w-full py-2 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-amber-950 font-black text-[11px] transition-colors"
                  >
                    Tạo Ngay Bản Này Bằng Web Audio Studio Pro
                  </button>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleCreateWebAudio('pro', undefined, aiPrompt)}
                className={`w-full py-2.5 px-3 rounded-xl font-black text-[11px] shadow-md transition-all flex items-center justify-center gap-1.5 ${
                  isProUnlocked
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'bg-slate-800 border border-amber-500/40 text-amber-300 hover:bg-slate-700'
                }`}
              >
                {!isProUnlocked ? (
                  <Lock className="w-3.5 h-3.5 text-amber-400" />
                ) : (
                  <Music className="w-3.5 h-3.5 text-emerald-100" />
                )}
                <span>{isProUnlocked ? 'Studio Tùy Chỉnh (Pro)' : 'Studio Tùy Chỉnh (🔒 Pro)'}</span>
              </button>

              <button
                type="submit"
                disabled={isGeneratingAi}
                className={`w-full py-2.5 px-3 rounded-xl font-black text-[11px] shadow-md transition-all flex items-center justify-center gap-1.5 ${
                  isProUnlocked
                    ? 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:opacity-50 text-white'
                    : 'bg-slate-800 border border-amber-500/40 text-amber-300 hover:bg-slate-700'
                }`}
                title="Dành riêng cho Tài khoản Pro + API Key hỗ trợ Lyria-3"
              >
                {isGeneratingAi ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-amber-300 border-t-transparent rounded-full animate-spin" />
                    <span>Đang gọi Lyria AI...</span>
                  </>
                ) : (
                  <>
                    {!isProUnlocked ? (
                      <Lock className="w-3.5 h-3.5 text-amber-400" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    )}
                    <span>{isProUnlocked ? 'Tạo Lyria AI (Pro)' : 'Lyria AI (🔒 Pro)'}</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Floating Mini Controller Bar (Draggable + Switch Tracks + Hide) */}
      <div
        className={`bg-slate-900/95 backdrop-blur-md text-white rounded-2xl p-2 sm:p-2.5 shadow-2xl flex items-center justify-between gap-1.5 border ${
          isProUnlocked ? 'border-amber-400/60' : 'border-indigo-500/40'
        }`}
      >
        {/* Drag Handle */}
        <div
          onPointerDown={handleStartDrag}
          onPointerMove={handleMoveDrag}
          onPointerUp={handleEndDrag}
          onPointerCancel={handleEndDrag}
          className="p-1.5 rounded-xl text-slate-400 hover:text-amber-300 hover:bg-slate-800 cursor-grab active:cursor-grabbing touch-none shrink-0"
          title="Kéo thả di chuyển thanh nhạc đến bất kỳ đâu"
        >
          <GripVertical className="w-4 h-4" />
        </div>

        {/* Track Icon & Info */}
        <div
          onClick={() => {
            if (suppressNextClickRef.current) return;
            setIsExpanded(!isExpanded);
          }}
          className="flex items-center gap-2 overflow-hidden cursor-pointer group flex-1 min-w-0"
        >
          <div
            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${
              isPlaying
                ? isProUnlocked
                  ? 'bg-gradient-to-tr from-amber-400 to-orange-500 animate-pulse'
                  : 'bg-gradient-to-tr from-indigo-500 to-purple-600 animate-pulse'
                : 'bg-slate-800'
            }`}
          >
            {isProUnlocked ? (
              <Crown className={`w-4 h-4 ${isPlaying ? 'text-amber-950' : 'text-amber-300'}`} />
            ) : (
              <Headphones className="w-4 h-4 text-sky-300" />
            )}
          </div>

          <div className="overflow-hidden text-left">
            <div className="text-xs font-black truncate text-amber-300 flex items-center gap-1">
              <span
                className={`px-1 py-0.2 rounded text-[9px] font-black shrink-0 ${
                  isProUnlocked
                    ? 'bg-amber-400 text-amber-950'
                    : 'bg-sky-500/20 text-sky-300 border border-sky-400/40'
                }`}
              >
                {isProUnlocked ? 'PRO' : 'THƯỜNG'}
              </span>
              <span className="truncate">{activeTrack.title}</span>
            </div>
            <div className="text-[10px] text-slate-300 truncate">
              {isPlaying ? 'Đang phát' : 'Tạm dừng'} • {activeTrackIndex + 1}/{accessibleTracks.length} ({isProUnlocked ? 'Kho Pro' : 'Kho Thường'})
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => handleSwitchTrack(-1)}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 transition-all"
            title="Bài trước"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={togglePlayPause}
            className="px-2.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold transition-all shadow-md active:scale-95 flex items-center gap-1"
            title={isPlaying ? 'Tạm dừng nhạc nền' : 'Phát nhạc nền'}
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{isPlaying ? 'Dừng' : 'Phát'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleSwitchTrack(1)}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 transition-all"
            title="Bài tiếp theo"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setIsMuted(!isMuted)}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-all"
            title={isMuted ? 'Bật âm thanh' : 'Tắt tiếng'}
          >
            {isMuted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="px-2 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 text-[11px] font-bold transition-all flex items-center gap-0.5 border border-slate-700"
            title={isExpanded ? 'Thu gọn bảng nhạc' : 'Mở kho nhạc Thường & Pro'}
          >
            {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => {
              setIsExpanded(false);
              setIsWidgetHidden(true);
            }}
            className="px-2 py-1.5 rounded-xl bg-slate-800 hover:bg-rose-900/70 text-slate-300 hover:text-rose-200 text-[11px] font-bold transition-all flex items-center gap-1 border border-slate-700"
            title="Thu thành nút kéo thả tự do"
          >
            <EyeOff className="w-3.5 h-3.5" />
            <span>Ẩn</span>
          </button>
        </div>
      </div>
    </div>
  );
};
