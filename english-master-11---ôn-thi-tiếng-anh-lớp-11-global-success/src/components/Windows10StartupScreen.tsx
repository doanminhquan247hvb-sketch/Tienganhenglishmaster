import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Volume2, VolumeX, Crown, Monitor, ShieldCheck } from 'lucide-react';
import { LATEST_SITE_LABEL, LATEST_VERSION_TAG } from '../data/updateReleases';
import { isOwnerProEmail } from './EnglishMasterProHub';

export const WINDOWS_VISTA_STARTUP_AUDIO =
  '/assets/aistudio/Fake_Windows_Startup_and_Shutdown_sounds_with_the_real_counterpart__mp3cut.net__9e4caae1.mp3';
export const WINDOWS_LONGHORN_STARTUP_AUDIO =
  '/assets/aistudio/Windows_Longhorn_startup_sound_276de456.mp3';

export const PRO_STARTUP_YOUTUBE_VIDEO_ID = 'Ml7QsqyOlWo';
export const PRO_STARTUP_YOUTUBE_START_SEC = 197; // 3:17
export const PRO_STARTUP_YOUTUBE_END_SEC = 208; // 3:28

export type StartupEditionMode = 'standard' | 'pro';

interface Windows10StartupScreenProps {
  durationSeconds?: number;
  siteLabel?: string;
  versionTag?: string;
  isDowngraded?: boolean;
  isProOrEducationActive?: boolean;
  verifiedGoogleEmail?: string | null;
  initialTestModeOverride?: StartupEditionMode | null;
  onComplete: () => void;
}

export const Windows10StartupScreen: React.FC<Windows10StartupScreenProps> = ({
  durationSeconds,
  siteLabel = LATEST_SITE_LABEL,
  versionTag = LATEST_VERSION_TAG,
  isDowngraded = false,
  isProOrEducationActive = false,
  verifiedGoogleEmail,
  initialTestModeOverride = null,
  onComplete,
}) => {
  const isTesterAdmin = isOwnerProEmail(verifiedGoogleEmail);
  const defaultEdition: StartupEditionMode =
    isTesterAdmin && initialTestModeOverride
      ? initialTestModeOverride
      : isProOrEducationActive
      ? 'pro'
      : 'standard';

  const [editionMode, setEditionMode] = useState<StartupEditionMode>(defaultEdition);
  const [cycleKey, setCycleKey] = useState<number>(0);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [needsTapUnlock, setNeedsTapUnlock] = useState<boolean>(false);
  const [isFadingOut, setIsFadingOut] = useState<boolean>(false);
  const [ytNonce, setYtNonce] = useState<number>(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ytIframeRef = useRef<HTMLIFrameElement | null>(null);
  const hasPlayedOnceRef = useRef<boolean>(false);
  const completedRef = useRef<boolean>(false);

  const effectiveDurationSeconds =
    typeof durationSeconds === 'number'
      ? durationSeconds
      : editionMode === 'pro'
      ? 11 // 3:17 - 3:28 (11s)
      : 10;
  const totalMs = effectiveDurationSeconds * 1000;

  const startupAudioSrc = isDowngraded
    ? WINDOWS_VISTA_STARTUP_AUDIO
    : WINDOWS_LONGHORN_STARTUP_AUDIO;

  const isProStartup = editionMode === 'pro' && !isDowngraded;

  const sendYouTubeCommand = useCallback((func: 'playVideo' | 'pauseVideo' | 'mute' | 'unMute') => {
    const win = ytIframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(
        JSON.stringify({
          event: 'command',
          func,
          args: '',
        }),
        'https://www.youtube.com'
      );
    } catch {
      // Ignore postMessage failures
    }
  }, []);

  // Play classic audio strictly ONCE per standard startup cycle
  const playStandardSound = useCallback((forcePlay = false) => {
    if (!forcePlay && hasPlayedOnceRef.current) return;
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.muted = false;
      setIsMuted(false);
      audioRef.current
        .play()
        .then(() => {
          hasPlayedOnceRef.current = true;
          setNeedsTapUnlock(false);
        })
        .catch(() => {
          setNeedsTapUnlock(true);
        });
    }
  }, []);

  const toggleMute = useCallback(() => {
    if (isProStartup) {
      const nextMuted = !isMuted;
      setIsMuted(nextMuted);
      sendYouTubeCommand(nextMuted ? 'mute' : 'unMute');
      return;
    }
    if (audioRef.current) {
      const nextMuted = !audioRef.current.muted;
      audioRef.current.muted = nextMuted;
      setIsMuted(nextMuted);
    }
  }, [isProStartup, isMuted, sendYouTubeCommand]);

  const finishStartup = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    sendYouTubeCommand('pauseVideo');
    setIsFadingOut(true);
    window.setTimeout(() => {
      onComplete();
    }, 320);
  }, [onComplete, sendYouTubeCommand]);

  const handleTesterSwitchEdition = (nextMode: StartupEditionMode) => {
    if (!isTesterAdmin) return;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    sendYouTubeCommand('pauseVideo');
    hasPlayedOnceRef.current = false;
    completedRef.current = false;
    setIsFadingOut(false);
    setIsMuted(false);
    setNeedsTapUnlock(false);
    setEditionMode(nextMode);
    setYtNonce((n) => n + 1);
    setCycleKey((k) => k + 1);
  };

  // Mount / cycle audio trigger
  useEffect(() => {
    if (isProStartup) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
      setNeedsTapUnlock(false);
      const t1 = window.setTimeout(() => {
        sendYouTubeCommand('playVideo');
        if (!isMuted) sendYouTubeCommand('unMute');
      }, 650);
      return () => window.clearTimeout(t1);
    }

    hasPlayedOnceRef.current = false;
    playStandardSound(false);

    const handleUserInteraction = () => {
      if (!hasPlayedOnceRef.current) {
        playStandardSound(true);
      }
    };

    window.addEventListener('pointerdown', handleUserInteraction, { once: true });
    window.addEventListener('keydown', handleUserInteraction, { once: true });
    return () => {
      window.removeEventListener('pointerdown', handleUserInteraction);
      window.removeEventListener('keydown', handleUserInteraction);
    };
  }, [isProStartup, cycleKey, playStandardSound, sendYouTubeCommand, isMuted]);

  // Single startup completion timer (resets cleanly if Tester Admin switches edition)
  useEffect(() => {
    completedRef.current = false;
    const doneTimer = window.setTimeout(() => {
      finishStartup();
    }, totalMs);

    return () => {
      window.clearTimeout(doneTimer);
    };
  }, [totalMs, cycleKey, finishStartup]);

  const youtubeEmbedSrc = `https://www.youtube.com/embed/${PRO_STARTUP_YOUTUBE_VIDEO_ID}?start=${PRO_STARTUP_YOUTUBE_START_SEC}&end=${PRO_STARTUP_YOUTUBE_END_SEC}&autoplay=1&controls=1&modestbranding=1&rel=0&playsinline=1&enablejsapi=1&v=${ytNonce}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={
        isDowngraded
          ? 'Màn hình khởi động Windows Whistler Setup'
          : isProStartup
          ? 'Màn hình khởi động Windows 7 H10-5 Pro'
          : 'Màn hình khởi động Windows 7 H10 - 5'
      }
      onClick={() => {
        if (!isProStartup && needsTapUnlock) {
          playStandardSound(true);
        } else if (isProStartup) {
          sendYouTubeCommand('playVideo');
          if (!isMuted) sendYouTubeCommand('unMute');
        }
      }}
      className={`fixed inset-0 z-[9999] bg-black text-white flex flex-col items-center justify-between py-8 px-6 select-none transition-opacity duration-300 ${
        isFadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Hidden audio element for standard / downgraded startup sound */}
      <audio ref={audioRef} src={startupAudioSrc} preload="auto" />

      <div className="w-full max-w-5xl flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400 font-mono">
        <span className="flex items-center gap-2">
          <span>
            {isDowngraded
              ? `WINDOWS WHISTLER SETUP • ${siteLabel}`
              : isProStartup
              ? `WINDOWS 7 H10-5 PRO • ${siteLabel}`
              : `WINDOWS 7 H10 - 5 • ${siteLabel}`}
          </span>
          {isProStartup && (
            <span className="px-2 py-0.5 rounded bg-amber-400 text-amber-950 font-sans font-black text-[10px]">
              PRO / EDUCTION
            </span>
          )}
        </span>
        <span>PHIÊN BẢN {versionTag}</span>
      </div>

      {/* Tester Admin Quick Switcher (Only doanminhquan247hvb@gmail.com) */}
      {isTesterAdmin && !isDowngraded && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="mt-2 px-3 py-2 rounded-2xl bg-zinc-900/90 border border-amber-400/40 flex flex-wrap items-center justify-center gap-2 text-xs shadow-lg"
        >
          <span className="inline-flex items-center gap-1 text-amber-300 font-bold text-[11px] mr-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>Thử nghiệm Startup ({verifiedGoogleEmail}):</span>
          </span>
          <button
            type="button"
            onClick={() => handleTesterSwitchEdition('standard')}
            className={`px-3 py-1.5 rounded-xl font-bold text-[11px] flex items-center gap-1.5 cursor-pointer transition-all ${
              editionMode === 'standard'
                ? 'bg-sky-500 text-slate-950 shadow-sm'
                : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>Chưa ĐK: Windows 7 H10 - 5 (Nhạc cũ ♪)</span>
          </button>
          <button
            type="button"
            onClick={() => handleTesterSwitchEdition('pro')}
            className={`px-3 py-1.5 rounded-xl font-bold text-[11px] flex items-center gap-1.5 cursor-pointer transition-all ${
              editionMode === 'pro'
                ? 'bg-amber-400 text-amber-950 shadow-sm'
                : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700'
            }`}
          >
            <Crown className="w-3.5 h-3.5" />
            <span>Pro/Edu: Windows 7 H10-5 Pro (Nhạc Pro ♪)</span>
          </button>
        </div>
      )}

      <div className="flex flex-col items-center justify-center gap-10 my-auto">
        <div className="flex flex-col items-center justify-center gap-4">
          <svg
            viewBox="0 0 120 120"
            className="w-28 h-28 sm:w-32 sm:h-32 drop-shadow-[0_0_24px_rgba(0,173,239,0.35)]"
            aria-label="Windows Logo"
          >
            <polygon points="10,24 54,18 54,57 10,57" fill="#00ADEF" />
            <polygon points="60,17 110,10 110,57 60,57" fill="#00ADEF" />
            <polygon points="10,63 54,63 54,102 10,96" fill="#00ADEF" />
            <polygon points="60,63 110,63 110,110 60,103" fill="#00ADEF" />
          </svg>

          {isDowngraded ? (
            <div className="text-3xl sm:text-4xl font-light tracking-tight text-white flex items-baseline gap-2">
              <span>Windows Whistler Setup</span>
            </div>
          ) : isProStartup ? (
            <div className="text-3xl sm:text-4xl tracking-tight flex items-baseline gap-2.5 flex-wrap justify-center">
              <span className="font-semibold text-[#00ADEF]">Windows 7</span>
              <span className="font-light text-white">H10-5</span>
              <span className="px-3 py-0.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 text-amber-950 font-black text-2xl sm:text-3xl shadow-md">
                Pro
              </span>
            </div>
          ) : (
            <div className="text-3xl sm:text-4xl tracking-tight flex items-baseline gap-2.5 flex-wrap justify-center">
              <span className="font-semibold text-[#00ADEF]">Windows 7</span>
              <span className="font-light text-white">H10 - 5</span>
            </div>
          )}
        </div>

        <div className="flex flex-col items-center gap-5">
          <svg viewBox="0 0 64 64" className="w-12 h-12" aria-label="Đang khởi động">
            {[0, 1, 2, 3, 4].map((dotIdx) => (
              <g key={dotIdx}>
                <circle
                  cx="32"
                  cy="8"
                  r="3.4"
                  fill="#FFFFFF"
                  opacity={1 - dotIdx * 0.14}
                />
                <animateTransform
                  attributeName="transform"
                  type="rotate"
                  from="0 32 32"
                  to="360 32 32"
                  dur="2.1s"
                  begin={`${dotIdx * 0.16}s`}
                  repeatCount="indefinite"
                  calcMode="spline"
                  keySplines="0.45 0.05 0.55 0.95"
                  keyTimes="0;1"
                />
              </g>
            ))}
          </svg>

          <p className="text-sm sm:text-base font-medium tracking-wide text-zinc-100 text-center">
            {isDowngraded
              ? 'Đang khởi động Windows Whistler Setup...'
              : isProStartup
              ? 'Đang khởi động Windows 7 H10-5 Pro...'
              : 'Đang khởi động Windows 7 H10 - 5...'}
          </p>
        </div>
      </div>

      {/* Hidden Background Pro Startup Audio Player (no visible video/thumbnail box) */}
      {isProStartup && (
        <div
          aria-hidden="true"
          className="fixed -left-[9999px] -top-[9999px] w-[200px] h-[200px] opacity-0 pointer-events-none overflow-hidden"
        >
          <iframe
            ref={ytIframeRef}
            key={`yt-pro-startup-${cycleKey}-${ytNonce}`}
            src={youtubeEmbedSrc}
            title="Windows 7 H10-5 Pro Startup Audio"
            allow="autoplay; encrypted-media"
            className="w-full h-full"
          />
        </div>
      )}

      {/* Bottom Audio Bar */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl flex flex-wrap items-end justify-between gap-4 text-xs"
      >
        <div className="flex items-center gap-2">
          {!isProStartup && needsTapUnlock ? (
            <button
              type="button"
              onClick={() => playStandardSound(true)}
              className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-black font-bold border border-sky-300 flex items-center gap-2 cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              <span>Chạm để bật âm thanh Startup ♪</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={toggleMute}
              className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 font-semibold flex items-center gap-2 transition-colors cursor-pointer"
            >
              {isMuted ? (
                <VolumeX className="w-4 h-4 text-rose-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-emerald-400" />
              )}
              <span>{isMuted ? 'Bật âm thanh (Unmute)' : 'Tắt âm thanh (Mute)'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
