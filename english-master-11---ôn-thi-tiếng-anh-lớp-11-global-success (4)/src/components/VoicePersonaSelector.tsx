import React, { useEffect, useRef, useState } from 'react';
import { Volume2, UserCheck, RefreshCw, Play, Square, Gauge } from 'lucide-react';
import {
  AI_VIETNAMESE_PERSONAS,
  AI_ENGLISH_PERSONAS,
  getAvailableBrowserVoices,
  getStoredVoicePreferences,
  saveVoicePreferences,
  StoredVoicePreferences,
  VoicePersonaOption,
  playBilingualVoiceSequence,
  prefetchBilingualSegments,
} from '../utils/voiceManager';

interface VoicePersonaSelectorProps {
  compact?: boolean;
  onPrefsChanged?: (prefs: StoredVoicePreferences) => void;
}

const PRESET_TEAMS: Array<{
  label: string;
  viId: string;
  enId: string;
}> = [
  { label: 'Cô Lan (Việt) + Cô Sarah (Anh)', viId: 'co-lan', enId: 'en-sarah' },
  { label: 'Thầy Minh (Việt) + Thầy David (Anh)', viId: 'thay-minh', enId: 'en-david' },
  { label: 'Chị Mai (Việt) + Cô Emma (Anh)', viId: 'chi-mai', enId: 'en-emma' },
  { label: 'Anh Khoa (Việt) + Thầy Leo (Anh)', viId: 'anh-khoa', enId: 'en-leo' },
];

const VI_SPEED_PRESETS = [
  { label: 'Chậm rõ', value: 0.92 },
  { label: 'Vừa', value: 1.05 },
  { label: 'Người Việt nhanh', value: 1.18 },
  { label: 'Nhanh+', value: 1.32 },
];

const EN_SPEED_PRESETS = [
  { label: 'Chậm dễ nghe', value: 0.84 },
  { label: 'Vừa', value: 0.96 },
  { label: 'Nhanh', value: 1.12 },
];

const SAMPLE_VI =
  'Xin chào bạn, mình là người Việt hỗ trợ. Mình nói tốc độ tự nhiên và rõ chữ để bạn nghe hiểu ngay lập tức.';
const SAMPLE_EN =
  'Hello! Each applicant must submit an official application form before Friday.';

export const VoicePersonaSelector: React.FC<VoicePersonaSelectorProps> = ({
  compact = false,
  onPrefsChanged,
}) => {
  const [prefs, setPrefs] = useState<StoredVoicePreferences>(() => getStoredVoicePreferences());
  const [browserVi, setBrowserVi] = useState<VoicePersonaOption[]>([]);
  const [browserEn, setBrowserEn] = useState<VoicePersonaOption[]>([]);
  const [testingLang, setTestingLang] = useState<'vi' | 'en' | null>(null);
  const stopTestRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const refreshVoices = () => {
      setBrowserVi(getAvailableBrowserVoices('vi'));
      setBrowserEn(getAvailableBrowserVoices('en'));
    };
    refreshVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', refreshVoices);
    }

    const handleUpdated = (e: any) => {
      if (e?.detail) setPrefs(e.detail);
    };
    window.addEventListener('em11_voice_prefs_updated', handleUpdated);

    // Pre-warm test audio silently so preview speaks with zero download delay
    prefetchBilingualSegments([{ viText: SAMPLE_VI, enText: SAMPLE_EN }]);

    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.removeEventListener?.('voiceschanged', refreshVoices);
      }
      window.removeEventListener('em11_voice_prefs_updated', handleUpdated);
      stopTestRef.current?.();
    };
  }, []);

  const updatePrefs = (next: StoredVoicePreferences) => {
    setPrefs(next);
    saveVoicePreferences(next);
    onPrefsChanged?.(next);
  };

  const handleCycleAiTeam = () => {
    const currentIdx = PRESET_TEAMS.findIndex(
      (t) => t.viId === prefs.viPersonaId && t.enId === prefs.enPersonaId
    );
    const nextTeam = PRESET_TEAMS[(currentIdx + 1) % PRESET_TEAMS.length];
    updatePrefs({
      ...prefs,
      viPersonaId: nextTeam.viId,
      enPersonaId: nextTeam.enId,
    });
  };

  const handleTestVoice = (lang: 'vi' | 'en') => {
    if (testingLang === lang) {
      stopTestRef.current?.();
      stopTestRef.current = null;
      setTestingLang(null);
      return;
    }

    stopTestRef.current?.();
    setTestingLang(lang);

    stopTestRef.current = playBilingualVoiceSequence({
      viText: lang === 'vi' ? SAMPLE_VI : undefined,
      enText: lang === 'en' ? SAMPLE_EN : undefined,
      viPersonaId: prefs.viPersonaId,
      enPersonaId: prefs.enPersonaId,
      viSpeed: prefs.viSpeed,
      enSpeed: prefs.enSpeed,
      gentle: prefs.gentle,
      onComplete: () => setTestingLang(null),
    });
  };

  const viOptions = [...AI_VIETNAMESE_PERSONAS, ...browserVi];
  const enOptions = [...AI_ENGLISH_PERSONAS, ...browserEn];

  return (
    <div
      className={`rounded-2xl border border-indigo-200 bg-white ${
        compact ? 'p-3 space-y-2.5' : 'p-4 space-y-3'
      } shadow-2xs`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-black text-indigo-950">
          <UserCheck className="w-4 h-4 text-emerald-600" />
          <span>Chọn Giọng Việt + Anh & Tốc Độ Dễ Nghe (Nói ngay, không chờ tải)</span>
        </div>
        <button
          type="button"
          onClick={handleCycleAiTeam}
          className="px-3 py-1 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-[11px] font-black flex items-center gap-1.5 transition-colors"
          title="Đổi nhanh cặp giáo viên AI Việt + Anh"
        >
          <RefreshCw className="w-3 h-3" />
          <span>Thay người AI khác</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        {/* Vietnamese Supporter Voice & Speed */}
        <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-[11px] font-black text-emerald-900">
              🇻🇳 Người Việt hỗ trợ (Nói tự nhiên):
            </label>
            <button
              type="button"
              onClick={() => handleTestVoice('vi')}
              className="px-2 py-0.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black flex items-center gap-1"
            >
              {testingLang === 'vi' ? <Square className="w-2.5 h-2.5" /> : <Play className="w-2.5 h-2.5" />}
              <span>{testingLang === 'vi' ? 'Dừng' : 'Nghe thử Việt'}</span>
            </button>
          </div>
          <select
            value={prefs.viPersonaId}
            onChange={(e) => updatePrefs({ ...prefs, viPersonaId: e.target.value })}
            className="w-full px-2.5 py-1.5 rounded-lg border border-emerald-300 bg-white text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            {viOptions.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>

          {/* Vietnamese Speed Control */}
          <div className="space-y-1 pt-0.5">
            <div className="flex items-center justify-between text-[10px] font-bold text-emerald-900">
              <span className="flex items-center gap-1">
                <Gauge className="w-3 h-3 text-emerald-700" />
                Tốc độ nói tiếng Việt:
              </span>
              <span className="font-mono font-black text-emerald-800">{prefs.viSpeed.toFixed(2)}x</span>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {VI_SPEED_PRESETS.map((p) => {
                const active = Math.abs(prefs.viSpeed - p.value) < 0.04;
                return (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => updatePrefs({ ...prefs, viSpeed: p.value })}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition-colors ${
                      active
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-emerald-900 border-emerald-200 hover:bg-emerald-100'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
            <input
              type="range"
              min={0.85}
              max={1.45}
              step={0.05}
              value={prefs.viSpeed}
              onChange={(e) => updatePrefs({ ...prefs, viSpeed: parseFloat(e.target.value) })}
              className="w-full accent-emerald-600 cursor-pointer h-1.5"
              title="Kéo chỉnh tốc độ giọng tiếng Việt"
            />
          </div>
        </div>

        {/* English Speaker Voice & Speed */}
        <div className="p-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-[11px] font-black text-indigo-900">
              🇺🇸 Giọng Tiếng Anh (Đọc mẫu câu):
            </label>
            <button
              type="button"
              onClick={() => handleTestVoice('en')}
              className="px-2 py-0.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-black flex items-center gap-1"
            >
              {testingLang === 'en' ? <Square className="w-2.5 h-2.5" /> : <Play className="w-2.5 h-2.5" />}
              <span>{testingLang === 'en' ? 'Dừng' : 'Nghe thử Anh'}</span>
            </button>
          </div>
          <select
            value={prefs.enPersonaId}
            onChange={(e) => updatePrefs({ ...prefs, enPersonaId: e.target.value })}
            className="w-full px-2.5 py-1.5 rounded-lg border border-indigo-300 bg-white text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {enOptions.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>

          {/* English Speed Control */}
          <div className="space-y-1 pt-0.5">
            <div className="flex items-center justify-between text-[10px] font-bold text-indigo-900">
              <span className="flex items-center gap-1">
                <Gauge className="w-3 h-3 text-indigo-700" />
                Tốc độ đọc tiếng Anh:
              </span>
              <span className="font-mono font-black text-indigo-800">{prefs.enSpeed.toFixed(2)}x</span>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {EN_SPEED_PRESETS.map((p) => {
                const active = Math.abs(prefs.enSpeed - p.value) < 0.04;
                return (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => updatePrefs({ ...prefs, enSpeed: p.value })}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition-colors ${
                      active
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white text-indigo-900 border-indigo-200 hover:bg-indigo-100'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
            <input
              type="range"
              min={0.75}
              max={1.30}
              step={0.05}
              value={prefs.enSpeed}
              onChange={(e) => updatePrefs({ ...prefs, enSpeed: parseFloat(e.target.value) })}
              className="w-full accent-indigo-600 cursor-pointer h-1.5"
              title="Kéo chỉnh tốc độ giọng tiếng Anh"
            />
          </div>
        </div>
      </div>

      {browserVi.length === 0 && (
        <div className="text-[11px] text-emerald-800 bg-emerald-50 px-2.5 py-1.5 rounded-lg border border-emerald-200 flex items-center gap-1.5">
          <Volume2 className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
          <span>
            Đã bật <strong>tải sẵn âm thanh thông minh</strong> & giọng{' '}
            <strong>Người Việt thật</strong> — bấm là nói ngay, có thể chỉnh tốc độ Việt/Anh độc lập ngay bên trên.
          </span>
        </div>
      )}
    </div>
  );
};
