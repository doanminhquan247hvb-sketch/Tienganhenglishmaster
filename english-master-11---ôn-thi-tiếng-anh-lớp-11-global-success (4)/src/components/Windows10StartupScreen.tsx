import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Volume2, VolumeX, RotateCcw, SkipForward } from 'lucide-react';
import { LATEST_SITE_LABEL, LATEST_VERSION_TAG } from '../data/updateReleases';

export const WINDOWS_VISTA_STARTUP_AUDIO = '/assets/aistudio/Fake_Windows_Startup_and_Shutdown_sounds_with_the_real_counterpart__mp3cut.net__9e4caae1.mp3';

interface Windows10StartupScreenProps {
  durationSeconds?: number;
  siteLabel?: string;
  versionTag?: string;
  onComplete: () => void;
}

export const Windows10StartupScreen: React.FC<Windows10StartupScreenProps> = ({
  durationSeconds = 10, // 10s startup as requested
  siteLabel = LATEST_SITE_LABEL,
  versionTag = LATEST_VERSION_TAG,
  onComplete,
}) => {
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const [soundStatus, setSoundStatus] = useState<'playing' | 'tap_to_play' | 'muted' | 'played'>('playing');
  const [isFadingOut, setIsFadingOut] = useState<boolean>(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const hasPlayedOnceRef = useRef<boolean>(false);
  const completedRef = useRef<boolean>(false);
  const totalMs = durationSeconds * 1000;

  // Play startup sound strictly ONCE per startup cycle, handling autoplay restrictions
  const playStartupSound = useCallback((forcePlay = false) => {
    if (!forcePlay && hasPlayedOnceRef.current) return;
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.muted = false;
      audioRef.current.play().then(() => {
        hasPlayedOnceRef.current = true;
        setSoundStatus('played');
      }).catch(() => {
        // Autoplay blocked by browser policy
        setSoundStatus('tap_to_play');
      });
    }
  }, []);

  const toggleMute = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.muted = !audioRef.current.muted;
      setSoundStatus(audioRef.current.muted ? 'muted' : 'played');
    }
  }, []);

  const finishStartup = useCallback(() => {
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

  // Mount effect: try playing once, add user gesture listeners for autoplay unlock
  useEffect(() => {
    playStartupSound(false);

    const handleUserInteraction = () => {
      if (!hasPlayedOnceRef.current) {
        playStartupSound(true);
      }
    };

    window.addEventListener('pointerdown', handleUserInteraction, { once: true });
    window.addEventListener('keydown', handleUserInteraction, { once: true });
    return () => {
      window.removeEventListener('pointerdown', handleUserInteraction);
      window.removeEventListener('keydown', handleUserInteraction);
    };
  }, [playStartupSound]);

  // Startup progress timer (10s)
  useEffect(() => {
    const startAt = Date.now();
    const interval = window.setInterval(() => {
      const nextElapsed = Math.min(totalMs, Date.now() - startAt);
      setElapsedMs(nextElapsed);
      if (nextElapsed >= totalMs) {
        window.clearInterval(interval);
        finishStartup();
      }
    }, 100);

    return () => {
      window.clearInterval(interval);
    };
  }, [totalMs, finishStartup]);

  const progressPct = Math.min(100, Math.round((elapsedMs / totalMs) * 100));
  const secondsLeft = Math.max(0, Math.ceil((totalMs - elapsedMs) / 1000));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Màn hình khởi động Windows Vista Startup"
      onClick={() => {
        if (soundStatus === 'tap_to_play') {
          playStartupSound(true);
        }
      }}
      className={`fixed inset-0 z-[9999] bg-black text-white flex flex-col items-center justify-between py-10 px-6 select-none transition-opacity duration-300 ${
        isFadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Hidden audio element for authentic Windows Vista Startup sound (plays strictly once) */}
      <audio
        ref={audioRef}
        src={WINDOWS_VISTA_STARTUP_AUDIO}
        preload="auto"
        onEnded={() => setSoundStatus('played')}
      />

      <div className="w-full max-w-4xl flex items-center justify-between text-[11px] text-zinc-400 font-mono">
        <span>WINDOWS 7 SETUP R1 • {siteLabel}</span>
        <span>PHIÊN BẢN {versionTag} • {durationSeconds}s STARTUP SOUND</span>
      </div>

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

          <div className="text-3xl sm:text-4xl font-light tracking-tight text-white flex items-baseline gap-2">
            <span>Windows 7</span>
            <span className="font-semibold text-[#00ADEF]">Setup R1</span>
          </div>
        </div>

        <div className="flex flex-col items-center gap-5">
          <svg viewBox="0 0 64 64" className="w-12 h-12" aria-label="Đang khởi động">
            {[0, 1, 2, 3, 4].map((dotIdx) => (
              <g key={dotIdx}>
                <circle cx="32" cy="8" r="3.4" fill="#FFFFFF" opacity={1 - dotIdx * 0.14} />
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

          <div className="text-center space-y-2">
            <p className="text-sm sm:text-base font-medium tracking-wide text-zinc-100">
              Đang khởi động Windows 7 Setup R1 &amp; Phát âm thanh Startup ({durationSeconds}s)...
            </p>
            <div className="flex items-center justify-center gap-3 text-xs text-zinc-400 font-mono">
              <span>Trạng thái âm thanh: <strong className="text-sky-400">{soundStatus === 'tap_to_play' ? 'Cần chạm để bật (Autoplay bị chặn)' : 'Đã phát chuẩn 1 lần'}</strong></span>
              <span>•</span>
              <span>Còn <strong className="text-white">{secondsLeft}s</strong> / {durationSeconds}s</span>
            </div>
          </div>

          <div className="w-64 sm:w-80 h-1.5 bg-zinc-800 rounded-full overflow-hidden border border-zinc-700">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-[#00ADEF] transition-all duration-150"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      <div className="w-full max-w-4xl flex flex-wrap items-center justify-between gap-3 text-xs">
        {soundStatus === 'tap_to_play' ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              playStartupSound(true);
            }}
            className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-black font-bold border border-sky-300 flex items-center gap-2 animate-pulse shadow-lg cursor-pointer"
          >
            <Volume2 className="w-4 h-4" />
            <span>Trình duyệt chặn Autoplay • Chạm để bật Startup Sound ♪</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleMute();
            }}
            className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 font-semibold flex items-center gap-2 transition-colors cursor-pointer"
          >
            {audioRef.current?.muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
            <span>{audioRef.current?.muted ? 'Bật lại âm thanh (Unmute)' : 'Tắt âm thanh Startup (Mute)'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            finishStartup();
          }}
          className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border border-zinc-700 font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <SkipForward className="w-3.5 h-3.5" />
          <span>Vào ứng dụng ({secondsLeft}s)</span>
        </button>
      </div>
    </div>
  );
};
