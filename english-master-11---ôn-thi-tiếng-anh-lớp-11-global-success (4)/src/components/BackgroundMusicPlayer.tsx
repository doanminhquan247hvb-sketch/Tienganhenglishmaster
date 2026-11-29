import React, { useState, useRef, useEffect, useCallback } from 'react';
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
} from 'lucide-react';
import {
  createProceduralStudyAudioUrl,
  WebAudioStyleId,
} from '../utils/webAudioMusic';

export interface BackgroundTrack {
  id: string;
  title: string;
  vibe: string;
  genre: string;
  url: string;
  fallbackStyle: WebAudioStyleId;
  isAiGenerated?: boolean;
  isWebAudio?: boolean;
}

const POSITION_STORAGE_KEY = 'em_bg_music_pos_v1';

const PRESET_BACKGROUND_TRACKS: BackgroundTrack[] = [
  {
    id: 'bg-lofi-1',
    title: '1. Lofi Study Chill • Tập Trung Ôn Thi',
    vibe: 'Giai điệu Lofi nhẹ nhàng, thư thái giúp não bộ tập trung làm bài tập Tiếng Anh 8, 11, 12',
    genre: 'Lofi Ambient Beats',
    url: 'https://cdn.pixabay.com/download/audio/2022/05/27/audio_1808fbf07a.mp3?filename=lofi-study-112191.mp3',
    fallbackStyle: 'lofi',
  },
  {
    id: 'bg-acoustic-2',
    title: '2. Acoustic Calm • Thư Giãn Giảm Căng Thẳng',
    vibe: 'Tiếng đàn guitar acoustic êm dịu giúp học sinh giữ bình tĩnh trước kì thi Giữa kì & Cuối kì',
    genre: 'Acoustic Harmonies',
    url: 'https://cdn.pixabay.com/download/audio/2022/03/15/audio_c8c8a73138.mp3?filename=relaxing-guitar-loop-20388.mp3',
    fallbackStyle: 'acoustic',
  },
  {
    id: 'bg-classical-3',
    title: '3. Classical Piano Focus • Kích Thích Tư Duy',
    vibe: 'Âm hưởng Piano cổ điển mượt mà hỗ trợ ghi nhớ từ vựng & cấu trúc ngữ pháp nhanh hơn',
    genre: 'Classical Piano',
    url: 'https://cdn.pixabay.com/download/audio/2022/11/06/audio_c89b4f2c81.mp3?filename=calm-piano-126284.mp3',
    fallbackStyle: 'piano',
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

export const BackgroundMusicPlayer: React.FC = () => {
  const [tracks, setTracks] = useState<BackgroundTrack[]>(PRESET_BACKGROUND_TRACKS);
  const [activeTrackId, setActiveTrackId] = useState<string>(PRESET_BACKGROUND_TRACKS[0].id);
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

  const activeTrackIndex = Math.max(
    0,
    tracks.findIndex((t) => t.id === activeTrackId)
  );
  const activeTrack = tracks[activeTrackIndex] || tracks[0];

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

  // Setup Audio instance + automatic local Web Audio fallback if external CDN fails
  useEffect(() => {
    if (!audioRef.current) {
      audioRef.current = new Audio(activeTrack.url);
    } else {
      audioRef.current.src = activeTrack.url;
    }

    const audio = audioRef.current;
    audio.volume = isMuted ? 0 : volume;
    audio.loop = isLooping;

    const handleAudioError = () => {
      // Fallback seamlessly to local procedural Web Audio WAV if remote CDN fails
      if (activeTrack.url.startsWith('blob:') || activeTrack.url.startsWith('data:')) {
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

  const togglePlayPause = () => {
    if (!audioRef.current) return;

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

  const handleSelectTrack = (trackId: string) => {
    setActiveTrackId(trackId);
    setIsPlaying(true);
  };

  const handleSwitchTrack = (direction: -1 | 1) => {
    if (tracks.length === 0) return;
    const nextIdx = (activeTrackIndex + direction + tracks.length) % tracks.length;
    setActiveTrackId(tracks[nextIdx].id);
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

  // Free Client-side Web Audio Studio Generator (0 quota, instant playback)
  const handleCreateFreeWebAudio = (forcedStyle?: WebAudioStyleId, customLabel?: string) => {
    const promptText = (customLabel || aiPrompt || 'Lofi study focus').trim();
    const generated = createProceduralStudyAudioUrl(promptText, forcedStyle);
    generatedBlobUrlsRef.current.push(generated.audioUrl);

    const newWebTrack: BackgroundTrack = {
      id: `webaudio-${Date.now()}`,
      title: `🎵 Studio Miễn Phí: ${promptText.slice(0, 28)}${promptText.length > 28 ? '...' : ''}`,
      vibe: `${generated.styleLabelVi} — Tạo trực tiếp bằng Web Audio API không tốn hạn mức`,
      genre: 'Web Audio Studio (Miễn phí)',
      url: generated.audioUrl,
      fallbackStyle: generated.style,
      isAiGenerated: true,
      isWebAudio: true,
    };

    setTracks((prev) => [newWebTrack, ...prev]);
    setActiveTrackId(newWebTrack.id);
    setIsPlaying(true);
    setIsTrackListOpen(true);
    setAiError(null);
    setIsQuotaLimited(false);
    setStatusNotice(`Đã tạo thành công bản nhạc nền "${generated.styleLabelVi}" và bắt đầu phát!`);
    window.setTimeout(() => setStatusNotice(null), 5000);
  };

  // Paid Lyria AI Study Music Generator via /api/generate-background-music
  const handleGenerateLyriaMusic = async (e: React.FormEvent) => {
    e.preventDefault();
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
            'Lyria-3 AI cần API Key trả phí (Free Tier giới hạn 0 lượt). Bạn có thể tạo ngay nhạc nền bằng Web Audio Studio miễn phí bên dưới!'
        );
      }

      const newAiTrack: BackgroundTrack = {
        id: `ai-lyria-${Date.now()}`,
        title: `✨ Lyria AI: ${aiPrompt.trim().slice(0, 30)}...`,
        vibe: `Âm thanh nhạc nền được sáng tạo riêng bởi Lyria AI: "${aiPrompt.trim()}"`,
        genre: 'Lyria AI Study Sound',
        url: resData.audioDataUrl,
        fallbackStyle: 'lofi',
        isAiGenerated: true,
      };

      setTracks((prev) => [newAiTrack, ...prev]);
      setActiveTrackId(newAiTrack.id);
      setIsPlaying(true);
      setIsTrackListOpen(true);
      setStatusNotice('Đã sáng tạo xong bản nhạc Lyria AI mới và bắt đầu phát!');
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
          className="flex items-center gap-1.5 px-2.5 py-2 rounded-full bg-slate-900/95 backdrop-blur-md text-white border border-indigo-500/50 shadow-2xl touch-none cursor-grab active:cursor-grabbing"
          title="Kéo thả tự do đến mọi vị trí trên màn hình • Chuyển bài nhanh ngay cả khi đang ẩn"
        >
          <span className="text-slate-400 hover:text-amber-300 px-0.5 flex items-center" aria-label="Kéo di chuyển">
            <GripVertical className="w-4 h-4" />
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

          <div className="px-1.5 max-w-[130px] sm:max-w-[170px] truncate text-[11px] font-bold text-amber-300 flex items-center gap-1">
            <Music className={`w-3.5 h-3.5 shrink-0 ${isPlaying ? 'animate-pulse text-emerald-400' : 'text-amber-300'}`} />
            <span className="truncate">
              {activeTrackIndex + 1}/{tracks.length} • {activeTrack.title.replace(/^\d+\.\s*/, '')}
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
      {/* Expanded Track Selection & Web Audio + Lyria AI Music Panel */}
      {isExpanded && (
        <div className="bg-slate-900/98 backdrop-blur-md border border-indigo-500/40 rounded-3xl p-4 sm:p-5 text-white shadow-2xl space-y-3.5 text-xs animate-fade-in max-h-[75vh] overflow-y-auto">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5 gap-2">
            <span className="font-black text-amber-300 flex items-center gap-1.5 uppercase text-[11px] tracking-wide">
              <Radio className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Âm Nhạc Nền • Web Audio &amp; Lyria AI</span>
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

          {/* Track List Toggle + Collapsible List */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setIsTrackListOpen(!isTrackListOpen)}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700/90 border border-slate-700 text-left transition-all"
            >
              <div className="min-w-0">
                <div className="text-[11px] font-black text-amber-300 uppercase tracking-wide">
                  Danh Sách Nhạc Nền ({tracks.length} bài)
                </div>
                <div className="text-[10px] text-slate-300 truncate">
                  {isTrackListOpen ? 'Chọn bài để chuyển ngay' : `Đang chọn: ${activeTrack.title}`}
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
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1 pt-0.5 animate-fade-in">
                {tracks.map((track) => {
                  const isSelected = track.id === activeTrackId;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => handleSelectTrack(track.id)}
                      className={`w-full text-left p-2.5 rounded-2xl border transition-all space-y-0.5 ${
                        isSelected
                          ? 'bg-indigo-600/90 border-indigo-400 text-white font-bold shadow-md'
                          : 'bg-slate-800/60 hover:bg-slate-800 border-slate-700 text-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between font-black text-xs gap-2">
                        <span className="truncate">{track.title}</span>
                        {isSelected && isPlaying && (
                          <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping shrink-0" />
                        )}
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

          {/* Free Web Audio Studio + Paid Lyria AI Music Generator Box */}
          <form onSubmit={handleGenerateLyriaMusic} className="pt-2 border-t border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-black text-amber-300 flex items-center gap-1.5 text-[11px]">
                <Wand2 className="w-3.5 h-3.5 text-purple-400" />
                Tạo Âm Thanh Tập Trung (Web Audio + Lyria AI)
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { style: 'lofi' as const, label: 'Lofi Rhodes' },
                  { style: 'piano' as const, label: 'Piano Focus' },
                  { style: 'acoustic' as const, label: 'Acoustic Mộc' },
                  { style: 'rain' as const, label: 'Mưa Nhẹ Thư Giãn' },
                ]
              ).map((preset) => (
                <button
                  key={preset.style}
                  type="button"
                  onClick={() => handleCreateFreeWebAudio(preset.style, preset.label)}
                  className="px-2.5 py-1 rounded-lg bg-emerald-950/70 hover:bg-emerald-900 border border-emerald-700/70 text-emerald-200 text-[10px] font-bold transition-colors"
                >
                  + {preset.label} (Miễn phí)
                </button>
              ))}
            </div>

            <div className="relative">
              <input
                type="text"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="Nhập mô tả nhạc nền (Ví dụ: Nhạc Lofi piano nhẹ nhàng mưa rơi)..."
                className="w-full p-2.5 rounded-xl border border-slate-700 bg-slate-800 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            {statusNotice && (
              <p className="text-[11px] text-emerald-300 font-bold bg-emerald-950/60 p-2 rounded-xl border border-emerald-700">
                {statusNotice}
              </p>
            )}

            {aiError && (
              <div className="space-y-2 text-[11px] text-amber-200 font-semibold bg-rose-950/60 p-2.5 rounded-xl border border-rose-700/80">
                <p>{aiError}</p>
                {isQuotaLimited && (
                  <button
                    type="button"
                    onClick={() => handleCreateFreeWebAudio(undefined, aiPrompt)}
                    className="w-full py-2 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[11px] transition-colors"
                  >
                    Tạo Ngay Bản Này Bằng Web Audio Studio (Miễn Phí 100%)
                  </button>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleCreateFreeWebAudio(undefined, aiPrompt)}
                className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-[11px] shadow-md transition-all flex items-center justify-center gap-1.5"
              >
                <Music className="w-3.5 h-3.5 text-emerald-100" />
                <span>Tạo Web Audio (Miễn phí)</span>
              </button>

              <button
                type="submit"
                disabled={isGeneratingAi}
                className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:opacity-50 text-white font-black text-[11px] shadow-md transition-all flex items-center justify-center gap-1.5"
                title="Yêu cầu API Key trả phí hỗ trợ Lyria-3"
              >
                {isGeneratingAi ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-amber-300 border-t-transparent rounded-full animate-spin" />
                    <span>Đang gọi Lyria AI...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span>Tạo Lyria AI (Trả phí)</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Floating Mini Controller Bar (Draggable + Switch Tracks + Hide) */}
      <div className="bg-slate-900/95 backdrop-blur-md text-white rounded-2xl p-2 sm:p-2.5 border border-indigo-500/40 shadow-2xl flex items-center justify-between gap-1.5">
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
              isPlaying ? 'bg-gradient-to-tr from-indigo-500 to-purple-600 animate-pulse' : 'bg-slate-800'
            }`}
          >
            <Headphones className="w-4 h-4 text-amber-300" />
          </div>

          <div className="overflow-hidden text-left">
            <div className="text-xs font-black truncate text-amber-300">
              {activeTrack.title}
            </div>
            <div className="text-[10px] text-slate-300 truncate">
              {isPlaying ? 'Đang phát nhạc nền' : 'Tạm dừng'} • {activeTrackIndex + 1}/{tracks.length}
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
            title={isExpanded ? 'Thu gọn bảng nhạc' : 'Mở studio & danh sách nhạc'}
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
