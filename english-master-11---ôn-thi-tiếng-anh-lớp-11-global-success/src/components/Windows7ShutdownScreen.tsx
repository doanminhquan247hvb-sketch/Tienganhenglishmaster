import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { LATEST_SITE_LABEL, LATEST_VERSION_TAG } from '../data/updateReleases';

export const WINDOWS_LONGHORN_SHUTDOWN_AUDIO =
  '/assets/aistudio/Microsoft_Windows_Longhorn_Shutdown_-_Sound_Effect__HD__f9ca8028.mp3';

interface Windows7ShutdownScreenProps {
  durationSeconds?: number;
  siteLabel?: string;
  versionTag?: string;
  onComplete: () => void;
}

export const Windows7ShutdownScreen: React.FC<Windows7ShutdownScreenProps> = ({
  durationSeconds = 9.5,
  siteLabel = LATEST_SITE_LABEL,
  versionTag = LATEST_VERSION_TAG,
  onComplete,
}) => {
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [needsTapUnlock, setNeedsTapUnlock] = useState<boolean>(false);
  const [isFadingOut, setIsFadingOut] = useState<boolean>(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const hasPlayedRef = useRef<boolean>(false);
  const completedRef = useRef<boolean>(false);

  const playShutdownAudio = useCallback((forcePlay = false) => {
    if (!forcePlay && hasPlayedRef.current) return;
    if (!audioRef.current) return;
    audioRef.current.currentTime = 0;
    audioRef.current.muted = false;
    setIsMuted(false);
    audioRef.current
      .play()
      .then(() => {
        hasPlayedRef.current = true;
        setNeedsTapUnlock(false);
      })
      .catch(() => {
        setNeedsTapUnlock(true);
      });
  }, []);

  const toggleMute = useCallback(() => {
    if (!audioRef.current) return;
    const nextMuted = !audioRef.current.muted;
    audioRef.current.muted = nextMuted;
    setIsMuted(nextMuted);
  }, []);

  const finishShutdown = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setIsFadingOut(true);
    window.setTimeout(() => {
      onComplete();
    }, 320);
  }, [onComplete]);

  useEffect(() => {
    playShutdownAudio(false);
    const unlock = () => {
      if (!hasPlayedRef.current) {
        playShutdownAudio(true);
      }
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [playShutdownAudio]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      finishShutdown();
    }, Math.round(durationSeconds * 1000));
    return () => window.clearTimeout(timer);
  }, [durationSeconds, finishShutdown]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Windows 7 End Season Please Wait"
      onClick={() => {
        if (needsTapUnlock) playShutdownAudio(true);
      }}
      style={{
        background:
          'radial-gradient(ellipse at 50% 35%, #2389da 0%, #0e52a1 45%, #062a64 82%, #021436 100%)',
      }}
      className={`fixed inset-0 z-[9999] text-white flex flex-col items-center justify-between py-10 px-6 overflow-hidden select-none transition-opacity duration-300 ${
        isFadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <audio ref={audioRef} src={WINDOWS_LONGHORN_SHUTDOWN_AUDIO} preload="auto" />

      {/* Authentic Windows 7 Aero Curved Light Aurora Beams */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute -top-32 -left-24 w-[620px] h-[620px] rounded-full opacity-35 blur-3xl"
          style={{
            background: 'radial-gradient(circle, rgba(125,225,255,0.75) 0%, rgba(18,125,220,0) 70%)',
          }}
        />
        <div
          className="absolute -bottom-40 -right-20 w-[680px] h-[680px] rounded-full opacity-30 blur-3xl"
          style={{
            background: 'radial-gradient(circle, rgba(45,212,191,0.55) 0%, rgba(6,42,100,0) 72%)',
          }}
        />
        <svg
          viewBox="0 0 1440 900"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full opacity-25"
        >
          <path
            d="M-120,760 C240,560 520,690 880,470 C1150,305 1320,250 1560,290"
            fill="none"
            stroke="url(#win7Aurora1)"
            strokeWidth="44"
            strokeLinecap="round"
          />
          <path
            d="M-80,820 C310,630 620,750 1010,540 C1230,420 1380,390 1580,410"
            fill="none"
            stroke="url(#win7Aurora2)"
            strokeWidth="22"
            strokeLinecap="round"
          />
          <defs>
            <linearGradient id="win7Aurora1" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#7dd3fc" stopOpacity="0" />
              <stop offset="50%" stopColor="#bae6fd" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="win7Aurora2" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#5eead4" stopOpacity="0" />
              <stop offset="55%" stopColor="#a5f3fc" stopOpacity="0.7" />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
            </linearGradient>
          </defs>
        </svg>
      </div>

      {/* Subtle Top Tag */}
      <div className="relative z-10 w-full max-w-4xl flex items-center justify-between text-[11px] text-sky-200/80 font-mono">
        <span>WINDOWS 7 AERO SHUTDOWN • {siteLabel}</span>
        <span>PHIÊN BẢN {versionTag}</span>
      </div>

      {/* Center Classic Windows 7 Ring Spinner + "Windows 7 End Season Please Wait!" */}
      <div className="relative z-10 flex flex-col items-center justify-center gap-6 my-auto text-center">
        <div className="relative flex items-center justify-center">
          {/* Outer Aero Halo */}
          <div className="absolute w-20 h-20 rounded-full bg-sky-300/20 blur-md animate-pulse" />
          {/* Classic Windows 7 Glowing Blue Ring Spinner */}
          <svg
            viewBox="0 0 64 64"
            className="w-16 h-16 drop-shadow-[0_0_14px_rgba(125,211,252,0.85)]"
            aria-label="Đang kết thúc bài thi"
          >
            <circle
              cx="32"
              cy="32"
              r="24"
              fill="none"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="4.5"
            />
            <circle
              cx="32"
              cy="32"
              r="24"
              fill="none"
              stroke="url(#win7RingGrad)"
              strokeWidth="4.8"
              strokeLinecap="round"
              strokeDasharray="95 60"
            >
              <animateTransform
                attributeName="transform"
                type="rotate"
                from="0 32 32"
                to="360 32 32"
                dur="1.05s"
                repeatCount="indefinite"
              />
            </circle>
            <defs>
              <linearGradient id="win7RingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="55%" stopColor="#7DD3FC" />
                <stop offset="100%" stopColor="#0284C7" stopOpacity="0.1" />
              </linearGradient>
            </defs>
          </svg>
        </div>

        <div className="space-y-2">
          <h2
            className="text-2xl sm:text-4xl font-light tracking-wide text-white"
            style={{ textShadow: '0 2px 12px rgba(0, 18, 56, 0.75)' }}
          >
            Windows 7 End Season Please Wait!
          </h2>
          <p className="text-xs sm:text-sm text-sky-100/90 font-medium tracking-wide">
            Đang lưu kết quả bài thi &amp; phát âm thanh Windows Longhorn Shutdown ♪
          </p>
        </div>
      </div>

      {/* Bottom Windows 7 Aero Flag + Audio Control */}
      <div className="relative z-10 w-full max-w-4xl flex flex-wrap items-center justify-between gap-4">
        <div>
          {needsTapUnlock ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                playShutdownAudio(true);
              }}
              className="px-4 py-2 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold text-xs flex items-center gap-2 shadow-lg cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              <span>Chạm để bật âm thanh Longhorn Shutdown ♪</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleMute();
              }}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/25 text-xs font-semibold flex items-center gap-2 backdrop-blur-xs transition-colors cursor-pointer"
            >
              {isMuted ? (
                <VolumeX className="w-4 h-4 text-rose-300" />
              ) : (
                <Volume2 className="w-4 h-4 text-sky-200" />
              )}
              <span>{isMuted ? 'Bật âm thanh (Unmute)' : 'Tắt âm thanh (Mute)'}</span>
            </button>
          )}
        </div>

        {/* Classic Windows 7 Wordmark & 4-Color Aero Flag */}
        <div className="flex items-center gap-2.5 ml-auto">
          <svg viewBox="0 0 44 44" className="w-7 h-7 drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]" aria-hidden="true">
            <path d="M4,9 Q13,5 20,9 L18,21 Q11,17 2,21 Z" fill="#F25022" />
            <path d="M23,10 Q32,14 40,9 L38,21 Q30,26 21,21 Z" fill="#7FBA00" />
            <path d="M2,24 Q11,20 18,24 L16,36 Q9,32 0,36 Z" fill="#00A4EF" />
            <path d="M21,24 Q30,29 38,24 L36,36 Q28,41 19,36 Z" fill="#FFB900" />
          </svg>
          <span
            className="text-xl sm:text-2xl font-light tracking-tight text-white/95"
            style={{ textShadow: '0 2px 8px rgba(0, 18, 56, 0.7)' }}
          >
            Windows<strong className="font-semibold ml-1">7</strong>
          </span>
        </div>
      </div>
    </div>
  );
};
