export interface VoicePersonaOption {
  id: string;
  label: string;
  roleTitle: string;
  gender: 'female' | 'male';
  lang: 'vi' | 'en';
  source: 'ai' | 'browser';
  browserVoiceName?: string;
}

export interface StoredVoicePreferences {
  viPersonaId: string;
  enPersonaId: string;
  gentle: boolean;
  viSpeed: number; // Default 1.15 ("Người Việt nói nhanh tự nhiên, rõ chữ")
  enSpeed: number; // Default 0.96 ("Tiếng Anh vừa phải, dễ nghe")
}

const STORAGE_KEY = 'em11_voice_preferences_v1';

export const AI_VIETNAMESE_PERSONAS: VoicePersonaOption[] = [
  {
    id: 'co-lan',
    label: 'Cô Lan (Nữ Việt dịu dàng)',
    roleTitle: 'Người Việt hỗ trợ • Cô giáo Lan',
    gender: 'female',
    lang: 'vi',
    source: 'ai',
  },
  {
    id: 'thay-minh',
    label: 'Thầy Minh (Nam Việt trầm ấm)',
    roleTitle: 'Người Việt hỗ trợ • Thầy giáo Minh',
    gender: 'male',
    lang: 'vi',
    source: 'ai',
  },
  {
    id: 'chi-mai',
    label: 'Chị Mai (Nữ Việt trẻ trung)',
    roleTitle: 'Người Việt hỗ trợ • Trợ giảng Mai',
    gender: 'female',
    lang: 'vi',
    source: 'ai',
  },
  {
    id: 'anh-khoa',
    label: 'Anh Khoa (Nam Việt năng động)',
    roleTitle: 'Người Việt hỗ trợ • Trợ giảng Khoa',
    gender: 'male',
    lang: 'vi',
    source: 'ai',
  },
  {
    id: 'thay-nam',
    label: 'Thầy Nam (Nam Việt điềm đạm)',
    roleTitle: 'Người Việt hỗ trợ • Cố vấn Nam',
    gender: 'male',
    lang: 'vi',
    source: 'ai',
  },
];

export const AI_ENGLISH_PERSONAS: VoicePersonaOption[] = [
  {
    id: 'en-sarah',
    label: 'Cô Sarah (Giọng Mỹ tự nhiên)',
    roleTitle: 'English Coach • Ms. Sarah',
    gender: 'female',
    lang: 'en',
    source: 'ai',
  },
  {
    id: 'en-david',
    label: 'Thầy David (Giọng Anh-Mỹ ấm)',
    roleTitle: 'English Coach • Mr. David',
    gender: 'male',
    lang: 'en',
    source: 'ai',
  },
  {
    id: 'en-emma',
    label: 'Cô Emma (Nữ Tiếng Anh trẻ trung)',
    roleTitle: 'English Coach • Ms. Emma',
    gender: 'female',
    lang: 'en',
    source: 'ai',
  },
  {
    id: 'en-leo',
    label: 'Thầy Leo (Nam Tiếng Anh rõ nét)',
    roleTitle: 'English Coach • Mr. Leo',
    gender: 'male',
    lang: 'en',
    source: 'ai',
  },
];

export function getStoredVoicePreferences(): StoredVoicePreferences {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const viSpeed = Number(parsed.viSpeed);
        const enSpeed = Number(parsed.enSpeed);
        return {
          viPersonaId: parsed.viPersonaId || 'co-lan',
          enPersonaId: parsed.enPersonaId || 'en-sarah',
          gentle: parsed.gentle !== undefined ? Boolean(parsed.gentle) : true,
          viSpeed: Number.isFinite(viSpeed) ? Math.min(1.5, Math.max(0.8, viSpeed)) : 1.15,
          enSpeed: Number.isFinite(enSpeed) ? Math.min(1.4, Math.max(0.75, enSpeed)) : 0.96,
        };
      }
    }
  } catch {
    // ignore
  }
  return {
    viPersonaId: 'co-lan',
    enPersonaId: 'en-sarah',
    gentle: true,
    viSpeed: 1.15,
    enSpeed: 0.96,
  };
}

export function saveVoicePreferences(prefs: StoredVoicePreferences): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
      window.dispatchEvent(new CustomEvent('em11_voice_prefs_updated', { detail: prefs }));
    }
  } catch {
    // ignore
  }
}

export function getAvailableBrowserVoices(langPrefix: 'vi' | 'en'): VoicePersonaOption[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  try {
    const voices = window.speechSynthesis.getVoices() || [];
    return voices
      .filter((v) => v.lang.toLowerCase().startsWith(langPrefix))
      .slice(0, 8)
      .map((v) => ({
        id: `browser:${v.name}`,
        label: `Thiết bị: ${v.name} (${v.lang})`,
        roleTitle: langPrefix === 'vi' ? `Giọng Việt thiết bị (${v.name})` : `English (${v.name})`,
        gender: /male|david|daniel|mark|guy|minh|an/i.test(v.name) ? 'male' : 'female',
        lang: langPrefix,
        source: 'browser' as const,
        browserVoiceName: v.name,
      }));
  } catch {
    return [];
  }
}

export function getVoicePersonaDisplay(personaId: string, lang: 'vi' | 'en'): VoicePersonaOption {
  const pool = lang === 'vi' ? AI_VIETNAMESE_PERSONAS : AI_ENGLISH_PERSONAS;
  const aiHit = pool.find((p) => p.id === personaId);
  if (aiHit) return aiHit;
  const browserHit = getAvailableBrowserVoices(lang).find((b) => b.id === personaId);
  if (browserHit) return browserHit;
  return pool[0];
}

// Client-side memory cache & in-flight deduplication so prefetched clips start in 0ms
const ttsAudioCache = new Map<string, { dataUrl: string; provider: string }>();
const inFlightTts = new Map<string, Promise<{ dataUrl: string; provider: string } | null>>();

/**
 * Tách đoạn văn dài thành các câu/cụm ngắn để câu đầu tiên phát ngay lập tức (~150ms)
 * trong lúc các cụm kế tiếp được tải song song phía sau.
 */
function splitSpeechUnits(text: string): string[] {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= 85) return [clean];

  const rawSentences = clean
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const units: string[] = [];
  for (const s of rawSentences) {
    if (s.length <= 120) {
      units.push(s);
    } else {
      // Further split long sentences cleanly at commas/colons
      const subParts = s.split(/(?<=[,;:])\s+/).map((x) => x.trim()).filter(Boolean);
      let acc = '';
      for (const part of subParts) {
        if (!acc) {
          acc = part;
        } else if (acc.length + 1 + part.length <= 115) {
          acc = `${acc} ${part}`;
        } else {
          units.push(acc);
          acc = part;
        }
      }
      if (acc) units.push(acc);
    }
  }
  return units.length > 0 ? units : [clean];
}

async function fetchServerTtsAudio(
  text: string,
  lang: 'vi' | 'en',
  personaId: string,
  gentle: boolean
): Promise<{ dataUrl: string; provider: string } | null> {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return null;

  const cacheKey = `${lang}::${personaId}::${clean}`;
  const cached = ttsAudioCache.get(cacheKey);
  if (cached) return cached;

  const existingPromise = inFlightTts.get(cacheKey);
  if (existingPromise) return existingPromise;

  const requestPromise = (async () => {
    try {
      const resp = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: clean, lang, personaId, gentle }),
      });
      if (!resp.ok) return null;
      const data = await resp.json();
      if (data?.success && data?.audioBase64) {
        const mimeType = data.mimeType || 'audio/wav';
        const item = {
          dataUrl: `data:${mimeType};base64,${data.audioBase64}`,
          provider: String(data.provider || 'server-tts'),
        };
        if (ttsAudioCache.size >= 250) {
          const oldest = ttsAudioCache.keys().next().value;
          if (oldest) ttsAudioCache.delete(oldest);
        }
        ttsAudioCache.set(cacheKey, item);
        return item;
      }
      return null;
    } catch {
      return null;
    } finally {
      inFlightTts.delete(cacheKey);
    }
  })();

  inFlightTts.set(cacheKey, requestPromise);
  return requestPromise;
}

/**
 * Tải trước âm thanh vào bộ nhớ đệm ngay khi mở bài giảng hoặc trang kết quả,
 * giúp người dùng bấm Nghe là nói ngay (0ms chờ tải).
 */
export function prefetchBilingualSegments(
  segments: Array<{ viText?: string; enText?: string }>
): void {
  const prefs = getStoredVoicePreferences();
  const tasks: Array<() => Promise<void>> = [];

  for (const seg of segments) {
    if (seg.viText && seg.viText.trim() && !prefs.viPersonaId.startsWith('browser:')) {
      const units = splitSpeechUnits(seg.viText.trim());
      for (const u of units) {
        tasks.push(async () => {
          await fetchServerTtsAudio(u, 'vi', prefs.viPersonaId, prefs.gentle);
        });
      }
    }
    if (seg.enText && seg.enText.trim() && !prefs.enPersonaId.startsWith('browser:')) {
      const units = splitSpeechUnits(seg.enText.trim());
      for (const u of units) {
        tasks.push(async () => {
          await fetchServerTtsAudio(u, 'en', prefs.enPersonaId, prefs.gentle);
        });
      }
    }
  }

  // Run with controlled concurrency (max 3 concurrent requests)
  let cursor = 0;
  const workerCount = Math.min(3, tasks.length);
  for (let i = 0; i < workerCount; i++) {
    void (async () => {
      while (cursor < tasks.length) {
        const nextTask = tasks[cursor++];
        if (nextTask) await nextTask();
      }
    })();
  }
}

function speakStrictlyWithBrowserVoice(
  text: string,
  lang: 'vi' | 'en',
  rate: number,
  gentle: boolean,
  preferredVoiceName?: string,
  onDone?: () => void
): (() => void) | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  const matching = voices.filter((v) => v.lang.toLowerCase().startsWith(lang));

  // CRITICAL: For Vietnamese, NEVER speak using an English fallback voice!
  if (lang === 'vi' && matching.length === 0) {
    return null;
  }

  let selectedVoice = preferredVoiceName
    ? matching.find((v) => v.name === preferredVoiceName)
    : undefined;

  if (!selectedVoice && matching.length > 0) {
    selectedVoice =
      matching.find((v) => /natural|hoaimy|linh|google|samantha|jenny|aria/i.test(v.name)) ||
      matching[0];
  }

  const utt = new SpeechSynthesisUtterance(text);
  utt.lang = lang === 'vi' ? 'vi-VN' : 'en-US';
  if (selectedVoice) utt.voice = selectedVoice;
  utt.rate = Math.min(1.6, Math.max(0.72, rate));
  utt.pitch = gentle ? 1.04 : 1.0;
  utt.volume = gentle ? 0.94 : 1.0;

  let finished = false;
  const finish = () => {
    if (!finished) {
      finished = true;
      onDone?.();
    }
  };
  utt.onend = finish;
  utt.onerror = finish;

  try {
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utt);
  } catch {
    finish();
    return null;
  }

  return () => {
    finished = true;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  };
}

export interface PlaySegmentOptions {
  viText?: string;
  enText?: string;
  viPersonaId?: string;
  enPersonaId?: string;
  gentle?: boolean;
  speedMultiplier?: number;
  viSpeed?: number;
  enSpeed?: number;
  onSpeakingState?: (info: { lang: 'vi' | 'en' | null; speakerName?: string }) => void;
  onComplete?: () => void;
}

/**
 * Phát âm song ngữ tức thì & tự nhiên:
 * - Tự chia câu ngắn & tải song song để câu đầu bắt đầu nói gần như lập tức.
 * - Áp dụng riêng tốc độ Tiếng Việt (mặc định 1.15x - người Việt nói nhanh, dễ nghe)
 *   và tốc độ Tiếng Anh (mặc định 0.96x - rõ từng âm), cập nhật theo thời gian thực khi kéo thanh tốc độ.
 * - Không bao giờ lấy giọng tiếng Anh đọc chữ tiếng Việt.
 */
export function playBilingualVoiceSequence(options: PlaySegmentOptions): () => void {
  const prefs = getStoredVoicePreferences();
  const viPersonaId = options.viPersonaId || prefs.viPersonaId;
  const enPersonaId = options.enPersonaId || prefs.enPersonaId;
  const gentle = options.gentle !== undefined ? options.gentle : prefs.gentle;
  const mult = options.speedMultiplier || 1;
  let liveViRate = Math.min(1.55, Math.max(0.75, (options.viSpeed ?? prefs.viSpeed) * mult));
  let liveEnRate = Math.min(1.45, Math.max(0.72, (options.enSpeed ?? prefs.enSpeed) * mult));

  const queue: Array<{ text: string; lang: 'vi' | 'en'; personaId: string }> = [];

  if (options.viText && options.viText.trim()) {
    const units = viPersonaId.startsWith('browser:')
      ? [options.viText.trim()]
      : splitSpeechUnits(options.viText.trim());
    for (const u of units) {
      queue.push({ text: u, lang: 'vi', personaId: viPersonaId });
    }
  }
  if (options.enText && options.enText.trim()) {
    const units = enPersonaId.startsWith('browser:')
      ? [options.enText.trim()]
      : splitSpeechUnits(options.enText.trim());
    for (const u of units) {
      queue.push({ text: u, lang: 'en', personaId: enPersonaId });
    }
  }

  if (queue.length === 0) {
    options.onSpeakingState?.({ lang: null });
    options.onComplete?.();
    return () => {};
  }

  // Kick off background parallel prefetch for all queue items immediately!
  for (const item of queue) {
    if (!item.personaId.startsWith('browser:')) {
      void fetchServerTtsAudio(item.text, item.lang, item.personaId, gentle);
    }
  }

  let cancelled = false;
  let activeAudio: HTMLAudioElement | null = null;
  let activeLang: 'vi' | 'en' | null = null;
  let activeSpeechCancel: (() => void) | null = null;

  // Live listener so adjusting speed slider updates the currently playing <audio> immediately!
  const handleLivePrefsUpdate = (e: any) => {
    const next = e?.detail as StoredVoicePreferences | undefined;
    if (!next) return;
    liveViRate = Math.min(1.55, Math.max(0.75, next.viSpeed * mult));
    liveEnRate = Math.min(1.45, Math.max(0.72, next.enSpeed * mult));
    if (activeAudio && activeLang) {
      try {
        activeAudio.playbackRate = activeLang === 'vi' ? liveViRate : liveEnRate;
      } catch {
        // ignore
      }
    }
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('em11_voice_prefs_updated', handleLivePrefsUpdate);
  }

  const cleanupCurrent = () => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('em11_voice_prefs_updated', handleLivePrefsUpdate);
    }
    if (activeAudio) {
      try {
        activeAudio.pause();
        activeAudio.src = '';
      } catch {}
      activeAudio = null;
    }
    if (activeSpeechCancel) {
      activeSpeechCancel();
      activeSpeechCancel = null;
    }
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {}
  };

  let idx = 0;
  const playNext = async () => {
    if (cancelled || idx >= queue.length) {
      activeLang = null;
      options.onSpeakingState?.({ lang: null });
      if (!cancelled) {
        cleanupCurrent();
        options.onComplete?.();
      }
      return;
    }

    const seg = queue[idx++];
    const prevLang = activeLang;
    activeLang = seg.lang;
    const targetRate = seg.lang === 'vi' ? liveViRate : liveEnRate;
    const personaInfo = getVoicePersonaDisplay(seg.personaId, seg.lang);
    options.onSpeakingState?.({ lang: seg.lang, speakerName: personaInfo.label });

    // If user explicitly picked an installed browser voice
    if (seg.personaId.startsWith('browser:')) {
      const voiceName = seg.personaId.slice('browser:'.length);
      const cancelBrowser = speakStrictlyWithBrowserVoice(
        seg.text,
        seg.lang,
        targetRate,
        gentle,
        voiceName,
        () => {
          if (!cancelled) window.setTimeout(playNext, 70);
        }
      );
      if (cancelBrowser) {
        activeSpeechCancel = cancelBrowser;
        return;
      }
    }

    // Read from cache or await the already-running parallel fetch
    const result = await fetchServerTtsAudio(seg.text, seg.lang, seg.personaId, gentle);
    if (cancelled) return;

    if (result?.dataUrl) {
      try {
        const audio = new Audio(result.dataUrl);
        activeAudio = audio;
        audio.playbackRate = seg.lang === 'vi' ? liveViRate : liveEnRate;
        audio.volume = gentle ? 0.94 : 1.0;

        await new Promise<void>((resolve) => {
          audio.onended = () => resolve();
          audio.onerror = () => resolve();
          audio.play().catch(() => resolve());
        });

        activeAudio = null;
        if (!cancelled) {
          // Tiny breath only when switching language, tight 40ms gap within same language
          const gapMs = prevLang && prevLang !== seg.lang ? 120 : 40;
          window.setTimeout(playNext, gapMs);
        }
        return;
      } catch {
        activeAudio = null;
      }
    }

    // Last fallback: browser voice ONLY if matching language (never English reading Vietnamese)
    const cancelFallback = speakStrictlyWithBrowserVoice(
      seg.text,
      seg.lang,
      targetRate,
      gentle,
      undefined,
      () => {
        if (!cancelled) window.setTimeout(playNext, 60);
      }
    );
    if (cancelFallback) {
      activeSpeechCancel = cancelFallback;
    } else if (!cancelled) {
      window.setTimeout(playNext, 120);
    }
  };

  void playNext();

  return () => {
    cancelled = true;
    cleanupCurrent();
    options.onSpeakingState?.({ lang: null });
  };
}
