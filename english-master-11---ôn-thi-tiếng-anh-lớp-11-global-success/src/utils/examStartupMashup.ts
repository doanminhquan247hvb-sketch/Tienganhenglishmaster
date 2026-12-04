export const WINDOWS_11_STARTUP_AUDIO =
  '/assets/aistudio/Windows_11_Startup_sound_cc72f288.mp3';
export const WINDOWS_2000_STARTUP_AUDIO =
  '/assets/aistudio/Microsoft_Windows_2000_Startup_Sound_03d1c7bb.mp3';

export interface ExamMashupController {
  stop: () => void;
  setMuted: (muted: boolean) => void;
  modePromise: Promise<'webaudio_remix' | 'dual_audio_fallback'>;
}

/**
 * Tự chế bản phối Setup bài thi kết hợp:
 * - Pad harmonic mở đầu êm (0.0s - 0.65s)
 * - Windows 11 Startup Sound lọc stereo dịu & mở dải tần (0.12s - 3.35s)
 * - Crossfade hòa quyện vào Windows 2000 Startup Sound (1.80s - 5.4s)
 * - Đuôi chuông tinh thể khép lại trước khi vào đề (4.35s - 5.55s)
 * Có fallback tự động sang 2 <audio> crossfade nếu trình duyệt không hỗ trợ decodeAudioData.
 */
export function playExamStartupMashup(): ExamMashupController {
  let stopped = false;
  let isMuted = false;

  let audioCtx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  const activeNodes: Array<{ stop?: () => void; disconnect?: () => void }> = [];
  const activeTimers: number[] = [];
  const fallbackAudios: HTMLAudioElement[] = [];

  const cleanupAll = () => {
    stopped = true;
    while (activeTimers.length > 0) {
      const id = activeTimers.pop();
      if (id !== undefined) {
        window.clearTimeout(id);
        window.clearInterval(id);
      }
    }
    while (activeNodes.length > 0) {
      const node = activeNodes.pop();
      try {
        node?.stop?.();
      } catch {
        // already stopped
      }
      try {
        node?.disconnect?.();
      } catch {
        // ignore
      }
    }
    while (fallbackAudios.length > 0) {
      const a = fallbackAudios.pop();
      if (a) {
        try {
          a.pause();
          a.currentTime = 0;
          a.src = '';
        } catch {
          // ignore
        }
      }
    }
    if (audioCtx && audioCtx.state !== 'closed') {
      audioCtx.close().catch(() => {});
    }
    audioCtx = null;
    masterGain = null;
  };

  const applyMute = (muted: boolean) => {
    isMuted = muted;
    if (masterGain && audioCtx) {
      try {
        masterGain.gain.setTargetAtTime(muted ? 0 : 0.92, audioCtx.currentTime, 0.04);
      } catch {
        masterGain.gain.value = muted ? 0 : 0.92;
      }
    }
    for (const a of fallbackAudios) {
      a.muted = muted;
    }
  };

  const startDualAudioFallback = (): 'dual_audio_fallback' => {
    if (stopped) return 'dual_audio_fallback';
    const win11 = new Audio(WINDOWS_11_STARTUP_AUDIO);
    const win2000 = new Audio(WINDOWS_2000_STARTUP_AUDIO);
    win11.preload = 'auto';
    win2000.preload = 'auto';
    win11.muted = isMuted;
    win2000.muted = isMuted;
    win11.volume = 0.85;
    win2000.volume = 0.0;
    fallbackAudios.push(win11, win2000);

    win11.play().catch(() => {});

    const fadeStartTimer = window.setTimeout(() => {
      if (stopped) return;
      win2000.play().catch(() => {});
      let step = 0;
      const crossTimer = window.setInterval(() => {
        if (stopped) {
          window.clearInterval(crossTimer);
          return;
        }
        step += 1;
        const ratio = Math.min(1, step / 12);
        win11.volume = Math.max(0.05, Number((0.85 * (1 - ratio * 0.85)).toFixed(2)));
        win2000.volume = Math.min(0.92, Number((ratio * 0.92).toFixed(2)));
        if (ratio >= 1) {
          window.clearInterval(crossTimer);
          win11.pause();
        }
      }, 65);
      activeTimers.push(crossTimer);
    }, 1200);
    activeTimers.push(fadeStartTimer);

    return 'dual_audio_fallback';
  };

  const modePromise: Promise<'webaudio_remix' | 'dual_audio_fallback'> = (async () => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) {
        return startDualAudioFallback();
      }

      const ctx = new AudioCtx();
      audioCtx = ctx;
      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }

      const [res11, res2000] = await Promise.all([
        fetch(WINDOWS_11_STARTUP_AUDIO),
        fetch(WINDOWS_2000_STARTUP_AUDIO),
      ]);
      if (!res11.ok || !res2000.ok) {
        throw new Error('Failed to load startup audio files');
      }

      const [arr11, arr2000] = await Promise.all([res11.arrayBuffer(), res2000.arrayBuffer()]);
      if (stopped) return 'webaudio_remix';

      const [buf11, buf2000] = await Promise.all([
        ctx.decodeAudioData(arr11.slice(0)),
        ctx.decodeAudioData(arr2000.slice(0)),
      ]);
      if (stopped) return 'webaudio_remix';

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 3.5;
      compressor.attack.value = 0.01;
      compressor.release.value = 0.25;

      const mGain = ctx.createGain();
      mGain.gain.value = isMuted ? 0 : 0.92;
      masterGain = mGain;

      compressor.connect(mGain);
      mGain.connect(ctx.destination);
      activeNodes.push(compressor, mGain);

      const t0 = ctx.currentTime + 0.02;

      // 1) Soft atmospheric harmonic pad intro (D4 - A4 - E5)
      const introNotes = [293.66, 440.0, 659.25];
      introNotes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const padGain = ctx.createGain();
        osc.type = idx === 1 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        padGain.gain.setValueAtTime(0.0001, t0);
        padGain.gain.exponentialRampToValueAtTime(0.032, t0 + 0.22);
        padGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.95);
        osc.connect(padGain);
        padGain.connect(compressor);
        osc.start(t0);
        osc.stop(t0 + 1.0);
        activeNodes.push(osc, padGain);
      });

      // 2) Windows 11 Startup Sound (0.05s - 2.35s) with smooth lowpass sweep & crossfade out
      const src11 = ctx.createBufferSource();
      src11.buffer = buf11;
      const filter11 = ctx.createBiquadFilter();
      filter11.type = 'lowpass';
      filter11.frequency.setValueAtTime(1600, t0 + 0.05);
      filter11.frequency.exponentialRampToValueAtTime(16000, t0 + 0.7);

      const gain11 = ctx.createGain();
      const dur11 = Math.min(buf11.duration, 2.35);
      gain11.gain.setValueAtTime(0.001, t0 + 0.05);
      gain11.gain.linearRampToValueAtTime(0.86, t0 + 0.3);
      gain11.gain.setValueAtTime(0.82, t0 + Math.max(0.7, dur11 - 0.8));
      gain11.gain.linearRampToValueAtTime(0.001, t0 + dur11);

      src11.connect(filter11);
      filter11.connect(gain11);
      gain11.connect(compressor);
      src11.start(t0 + 0.05);
      src11.stop(t0 + dur11 + 0.05);
      activeNodes.push(src11, filter11, gain11);

      // 3) Windows 2000 Startup Sound overlapping at t0 + 1.25s -> ~3.88s
      const src2000 = ctx.createBufferSource();
      src2000.buffer = buf2000;
      const gain2000 = ctx.createGain();
      const start2000 = t0 + 1.25;
      const dur2000 = Math.min(buf2000.duration, 2.65);
      gain2000.gain.setValueAtTime(0.001, start2000);
      gain2000.gain.linearRampToValueAtTime(0.95, start2000 + 0.32);
      gain2000.gain.setValueAtTime(0.9, start2000 + Math.max(0.9, dur2000 - 0.6));
      gain2000.gain.linearRampToValueAtTime(0.001, start2000 + dur2000);

      src2000.connect(gain2000);
      gain2000.connect(compressor);
      src2000.start(start2000);
      src2000.stop(start2000 + dur2000 + 0.05);
      activeNodes.push(src2000, gain2000);

      // 4) Crystalline bell resolution shimmer tail at t0 + 3.15s -> 3.90s
      const tailNotes = [880.0, 1318.5];
      tailNotes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const tailGain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t0 + 3.15 + idx * 0.1);
        tailGain.gain.setValueAtTime(0.0001, t0 + 3.15 + idx * 0.1);
        tailGain.gain.exponentialRampToValueAtTime(0.026, t0 + 3.24 + idx * 0.1);
        tailGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 3.9);
        osc.connect(tailGain);
        tailGain.connect(compressor);
        osc.start(t0 + 3.15 + idx * 0.1);
        osc.stop(t0 + 3.95);
        activeNodes.push(osc, tailGain);
      });

      return 'webaudio_remix';
    } catch {
      return startDualAudioFallback();
    }
  })();

  return {
    stop: cleanupAll,
    setMuted: applyMute,
    modePromise,
  };
}
