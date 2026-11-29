import React, { useEffect, useRef, useState, useMemo } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
  Video,
  Sparkles,
  Download,
  CheckCircle2,
  BookOpen,
  Lightbulb,
  SlidersHorizontal,
} from 'lucide-react';
import {
  VideoLessonScript,
  speakBilingualScene,
} from '../utils/videoLessonBuilder';
import {
  getStoredVoicePreferences,
  StoredVoicePreferences,
  getVoicePersonaDisplay,
  prefetchBilingualSegments,
  saveVoicePreferences,
} from '../utils/voiceManager';
import { VoicePersonaSelector } from './VoicePersonaSelector';

interface LessonVideoModalProps {
  isOpen: boolean;
  onClose: () => void;
  script: VideoLessonScript | null;
  isLoadingAi?: boolean;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 4
): number {
  const paragraphs = (text || '').split('\n');
  let cursorY = y;
  let renderedLines = 0;

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    let line = '';
    for (let n = 0; n < words.length; n++) {
      const testLine = line ? `${line} ${words[n]}` : words[n];
      const metrics = ctx.measureText(testLine);
      if (metrics.width > maxWidth && line) {
        ctx.fillText(line, x, cursorY);
        renderedLines++;
        if (renderedLines >= maxLines) return cursorY + lineHeight;
        cursorY += lineHeight;
        line = words[n];
      } else {
        line = testLine;
      }
    }
    if (line) {
      ctx.fillText(line, x, cursorY);
      renderedLines++;
      if (renderedLines >= maxLines) return cursorY + lineHeight;
      cursorY += lineHeight;
    }
  }
  return cursorY;
}

export const LessonVideoModal: React.FC<LessonVideoModalProps> = ({
  isOpen,
  onClose,
  script,
  isLoadingAi = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stopAudioRef = useRef<(() => void) | null>(null);

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [voiceProfile, setVoiceProfile] = useState<'gentle' | 'standard'>('gentle');
  const [voicePrefs, setVoicePrefs] = useState<StoredVoicePreferences>(() => getStoredVoicePreferences());
  const [speakingLang, setSpeakingLang] = useState<'vi' | 'en' | null>(null);
  const [speakingSpeakerName, setSpeakingSpeakerName] = useState<string>('');
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const sceneRanges = useMemo(() => {
    if (!script) return [];
    let cursor = 0;
    return script.scenes.map((sc, idx) => {
      const start = cursor;
      const end = cursor + sc.durationSec;
      cursor = end;
      return { idx, start, end, scene: sc };
    });
  }, [script]);

  const totalDuration = useMemo(() => {
    if (!script) return 0;
    return sceneRanges.length > 0 ? sceneRanges[sceneRanges.length - 1].end : script.totalDurationSec;
  }, [script, sceneRanges]);

  const activeRange = useMemo(() => {
    if (sceneRanges.length === 0) return null;
    return (
      sceneRanges.find((r) => elapsedSec >= r.start && elapsedSec < r.end) ||
      sceneRanges[sceneRanges.length - 1]
    );
  }, [sceneRanges, elapsedSec]);

  const activeSceneIdx = activeRange?.idx ?? 0;
  const activeScene = activeRange?.scene ?? script?.scenes[0] ?? null;

  // Initialize defaults and immediately prefetch all scenes in background so audio starts with 0ms delay
  useEffect(() => {
    if (!isOpen || !script) return;
    stopAudioRef.current?.();
    stopAudioRef.current = null;
    setElapsedSec(0);
    setVoiceProfile(script.gentleVoice || script.mode === 'sentence_rewrite' ? 'gentle' : 'gentle');
    setIsPlaying(true);
    setExportStatus(null);

    prefetchBilingualSegments(
      script.scenes.map((sc) => ({ viText: sc.spokenVi, enText: sc.spokenEn }))
    );

    return () => {
      stopAudioRef.current?.();
      stopAudioRef.current = null;
    };
  }, [isOpen, script]);

  // Independent timeline clock so video playback never stalls even if TTS is unavailable
  useEffect(() => {
    if (!isOpen || !isPlaying || !script || totalDuration <= 0) return;

    const timer = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + 0.1;
        if (next >= totalDuration) {
          setIsPlaying(false);
          stopAudioRef.current?.();
          return totalDuration;
        }
        return next;
      });
    }, 100);

    return () => window.clearInterval(timer);
  }, [isOpen, isPlaying, script, totalDuration]);

  // Trigger bilingual speech cleanly whenever scene or voice persona changes while playing
  useEffect(() => {
    if (!isOpen || !isPlaying || !activeScene || isMuted || !script) {
      stopAudioRef.current?.();
      stopAudioRef.current = null;
      setSpeakingLang(null);
      setSpeakingSpeakerName('');
      return;
    }

    stopAudioRef.current?.();
    const useGentle = voiceProfile === 'gentle';
    stopAudioRef.current = speakBilingualScene({
      viText: activeScene.spokenVi,
      enText: activeScene.spokenEn,
      gentle: useGentle,
      speedMultiplier: 1,
      viSpeed: voicePrefs.viSpeed,
      enSpeed: voicePrefs.enSpeed,
      viPersonaId: voicePrefs.viPersonaId,
      enPersonaId: voicePrefs.enPersonaId,
      onSpeakingLang: (lang, speakerName) => {
        setSpeakingLang(lang);
        setSpeakingSpeakerName(speakerName || '');
      },
    });

    return () => {
      stopAudioRef.current?.();
      stopAudioRef.current = null;
    };
  }, [isOpen, isPlaying, activeSceneIdx, isMuted, voiceProfile, script, voicePrefs.viPersonaId, voicePrefs.enPersonaId, voicePrefs.viSpeed, voicePrefs.enSpeed]);

  // Draw live crisp educational video frame on <canvas>
  useEffect(() => {
    if (!isOpen || !script || !activeScene || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    const isRewrite = script.mode === 'sentence_rewrite';
    const isWf120 = script.mode === 'word_form_120s';
    const isStressPlural = script.mode === 'stress_plural_60s';
    const isAiGuide = script.mode === 'how_to_learn_ai_60s';
    const isWhiteboard = script.mode === 'mistake_whiteboard';

    // Gradient Background
    const grad = ctx.createLinearGradient(0, 0, W, H);
    if (isWhiteboard) {
      grad.addColorStop(0, '#09241b'); // deep teacher chalkboard green
      grad.addColorStop(0.55, '#0f362b');
      grad.addColorStop(1, '#0f172a');
    } else if (isRewrite) {
      grad.addColorStop(0, '#1e1b4b'); // deep indigo
      grad.addColorStop(0.55, '#312e81');
      grad.addColorStop(1, '#0f172a');
    } else if (isAiGuide) {
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(0.55, '#1d4ed8');
      grad.addColorStop(1, '#1e1b4b');
    } else if (isStressPlural) {
      grad.addColorStop(0, '#4c1d95');
      grad.addColorStop(0.55, '#0f766e');
      grad.addColorStop(1, '#0f172a');
    } else if (isWf120) {
      grad.addColorStop(0, '#0f172a'); // deep slate-teal
      grad.addColorStop(0.55, '#065f46');
      grad.addColorStop(1, '#115e59');
    } else {
      grad.addColorStop(0, '#064e3b'); // deep emerald
      grad.addColorStop(0.55, '#134e4a');
      grad.addColorStop(1, '#0f172a');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle decorative circles
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.beginPath();
    ctx.arc(W - 90, 90, 180, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(100, H - 80, 140, 0, Math.PI * 2);
    ctx.fill();

    // Top Header Bar
    ctx.fillStyle = 'rgba(15,23,42,0.55)';
    ctx.fillRect(0, 0, W, 68);

    // Mode Badge
    ctx.fillStyle = isWhiteboard
      ? '#fca5a5'
      : isRewrite
      ? '#fbbf24'
      : isAiGuide
      ? '#38bdf8'
      : isStressPlural
      ? '#f472b6'
      : isWf120
      ? '#2dd4bf'
      : '#34d399';
    ctx.beginPath();
    ctx.roundRect(28, 16, 360, 36, 10);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 16px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      isWhiteboard
        ? 'BẢNG TRẮNG SỬA LỖI AI (≤ 30s/LỖI)'
        : isRewrite
        ? 'VIDEO VIẾT CÂU & CHÚ THÍCH (≤ 90s)'
        : isWf120
        ? 'WORD FORM 8 CÂU K1183 (≤ 120s)'
        : isStressPlural
        ? 'NHẤN ÂM & SỐ NHIỀU -S/-ES (≤ 60s)'
        : isAiGuide
        ? 'DẠY CÁCH HỌC VỚI AI (≤ 60s)'
        : 'VIDEO WORD FORM SONG NGỮ (≤ 60s)',
      42,
      40
    );

    // Part of speech / Category chip
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.roundRect(404, 16, 420, 36, 10);
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 16px system-ui, -apple-system, sans-serif';
    ctx.fillText(script.badgeLabel.slice(0, 42), 420, 40);

    // Timer Pill top-right
    const secStr = `${Math.min(Math.floor(elapsedSec), totalDuration)}s / ${totalDuration}s`;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.roundRect(W - 210, 16, 182, 36, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px monospace';
    ctx.fillText(`⏱ ${secStr}`, W - 192, 40);

    // Chapter indicator
    ctx.fillStyle = '#a5f3fc';
    ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
    ctx.fillText(activeScene.chapterTitle, 42, 114);

    // Headline
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px system-ui, -apple-system, sans-serif';
    const nextY = wrapCanvasText(ctx, activeScene.visualHeadline, 42, 156, W - 84, 38, 2);

    // Main Card Container
    const cardY = Math.max(205, nextY + 8);
    const cardH = 210;
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(42, cardY, W - 84, cardH, 18);
    ctx.fill();
    ctx.stroke();

    // Card Body
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '500 21px system-ui, -apple-system, sans-serif';
    if (isWhiteboard) {
      wrapCanvasText(ctx, activeScene.visualBody, 66, cardY + 34, W - 132, 28, 3);

      // Chalkboard Drawing Row: Red Chalk Underline (mistake) + Amber/Green Ellipse Circle (clue) -> Correct Answer
      const chalkRowY = cardY + 158;
      const wrongTxt = (activeScene.whiteboardWrongText || 'Lỗi sai').slice(0, 34);
      const circleTxt = (activeScene.whiteboardCircleText || 'Dấu hiệu').slice(0, 30);
      const correctTxt = (activeScene.whiteboardCorrectText || 'Đáp án đúng').slice(0, 32);

      // 1) Wrong answer text with red wavy/double underline
      ctx.font = 'bold 19px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = '#fecaca';
      ctx.fillText(wrongTxt, 66, chalkRowY);
      const wrongWidth = Math.min(320, ctx.measureText(wrongTxt).width);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let x = 64; x <= 68 + wrongWidth; x += 10) {
        const wy = chalkRowY + 8 + ((x / 10) % 2 === 0 ? 2 : -2);
        if (x === 64) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();

      // 2) Key clue circled with chalk yellow oval ellipse
      const circleX = 430;
      ctx.font = 'bold 19px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = '#fef08a';
      ctx.fillText(circleTxt, circleX, chalkRowY);
      const clueWidth = Math.min(280, ctx.measureText(circleTxt).width);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(
        circleX + clueWidth / 2,
        chalkRowY - 6,
        clueWidth / 2 + 16,
        20,
        -0.03,
        0,
        Math.PI * 2
      );
      ctx.stroke();

      // 3) Chalk arrow & correct answer
      const ansX = Math.max(circleX + clueWidth + 32, 740);
      ctx.fillStyle = '#6ee7b7';
      ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
      ctx.fillText(`➔ ${correctTxt}`, Math.min(ansX, W - 320), chalkRowY);
    } else {
      wrapCanvasText(ctx, activeScene.visualBody, 66, cardY + 40, W - 132, 31, 5);
    }

    // Example / Sentence Highlight Box
    const exY = cardY + cardH + 18;
    ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
    ctx.strokeStyle = isWhiteboard ? '#facc15' : isRewrite ? '#fbbf24' : '#34d399';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(42, exY, W - 84, 98, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isWhiteboard ? '#fef08a' : isRewrite ? '#fde68a' : '#6ee7b7';
    ctx.font = 'bold 14px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      isWhiteboard
        ? 'CÂU HOÀN CHỈNH SAU KHI SỬA LỖI TRÊN BẢNG:'
        : isRewrite
        ? 'VÍ DỤ / ĐÁP ÁN CHUẨN:'
        : `VÍ DỤ MINH HỌA • ĐÁP ÁN: ${script.targetAnswer.toUpperCase()}`,
      64,
      exY + 26
    );
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
    wrapCanvasText(
      ctx,
      activeScene.exampleSentence || script.completedExampleEn,
      64,
      exY + 56,
      W - 128,
      26,
      2
    );

    // Bottom Subtitle Bar (Bilingual Voice Status)
    const subY = H - 108;
    ctx.fillStyle = 'rgba(0,0,0,0.68)';
    ctx.fillRect(0, subY, W, 108);

    // Audio active badge with current Vietnamese supporter / English coach persona name
    const activeViLabel = getVoicePersonaDisplay(voicePrefs.viPersonaId, 'vi').label.split(' (')[0];
    const activeEnLabel = getVoicePersonaDisplay(voicePrefs.enPersonaId, 'en').label.split(' (')[0];
    ctx.fillStyle = speakingLang === 'en' ? '#38bdf8' : '#34d399';
    ctx.beginPath();
    ctx.roundRect(28, subY + 14, 198, 26, 8);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 13px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      isMuted
        ? '🔇 Đang tắt tiếng'
        : speakingLang === 'en'
        ? `🇺🇸 ${activeEnLabel} (Anh)`
        : `🇻🇳 ${activeViLabel} (Việt)`,
      38,
      subY + 32
    );

    const subText =
      speakingLang === 'en' && activeScene.spokenEn
        ? `English: "${activeScene.spokenEn}"`
        : activeScene.spokenVi + (activeScene.spokenEn ? `  |  🇺🇸 "${activeScene.spokenEn}"` : '');

    ctx.fillStyle = '#f8fafc';
    ctx.font = '500 18px system-ui, -apple-system, sans-serif';
    wrapCanvasText(ctx, subText, 240, subY + 34, W - 268, 24, 3);

    // Progress Bar at very bottom
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(0, H - 8, W, 8);
    const pct = totalDuration > 0 ? Math.min(1, elapsedSec / totalDuration) : 0;
    ctx.fillStyle = isRewrite ? '#fbbf24' : '#34d399';
    ctx.fillRect(0, H - 8, W * pct, 8);
  }, [isOpen, script, activeScene, elapsedSec, totalDuration, speakingLang, isMuted, voicePrefs.viPersonaId, voicePrefs.enPersonaId, speakingSpeakerName]);

  const handleTogglePlay = () => {
    if (!script) return;
    if (elapsedSec >= totalDuration - 0.15) {
      setElapsedSec(0);
      setIsPlaying(true);
      return;
    }
    setIsPlaying((prev) => !prev);
  };

  const handleRestart = () => {
    stopAudioRef.current?.();
    setElapsedSec(0);
    setIsPlaying(true);
  };

  const handleJumpScene = (startSec: number) => {
    stopAudioRef.current?.();
    setElapsedSec(startSec);
    setIsPlaying(true);
  };

  const handleExportWebm = () => {
    if (!canvasRef.current || !script || isExporting) return;
    if (typeof (canvasRef.current as any).captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      setExportStatus('Trình duyệt hiện tại không hỗ trợ xuất tệp WebM trực tiếp — bạn vẫn xem video tương tác mượt mà ngay tại đây.');
      return;
    }

    setIsExporting(true);
    setExportStatus('Đang ghi hình video bài giảng (.webm)... Vui lòng chờ vài giây.');

    try {
      const stream = (canvasRef.current as any).captureStream(24);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      const recorder = new MediaRecorder(stream, { mimeType });
      const chunks: BlobPart[] = [];

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${
          script.mode === 'mistake_whiteboard'
            ? 'SuaLoiBangTrangAI'
            : script.mode === 'word_form_120s'
            ? 'K1183_WordForm_8Cau_120s'
            : script.mode === 'stress_plural_60s'
            ? 'NhanAm_SoNhieu_ES_60s'
            : script.mode === 'how_to_learn_ai_60s'
            ? 'DayCachHocAI_60s'
            : script.mode === 'word_form'
            ? 'WordForm_60s'
            : 'VietCau_90s'
        }_${Date.now()}.webm`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        setIsExporting(false);
        setExportStatus('Đã tải xuống video bài giảng (.webm) tương thích phát trên mọi thiết bị!');
      };

      // Restart playback and record a crisp pass (10s quick capture or current cycle)
      setElapsedSec(0);
      setIsPlaying(true);
      recorder.start();
      const recordMs = Math.min(12000, Math.max(5000, totalDuration * 220));
      window.setTimeout(() => {
        if (recorder.state === 'recording') recorder.stop();
      }, recordMs);
    } catch {
      setIsExporting(false);
      setExportStatus('Không thể ghi tệp WebM trên thiết bị này, hãy xem trực tiếp trên trình phát bên trên.');
    }
  };

  if (!isOpen || !script) return null;

  const isRewrite = script.mode === 'sentence_rewrite';
  const isWf120 = script.mode === 'word_form_120s';
  const isStressPlural = script.mode === 'stress_plural_60s';
  const isAiGuide = script.mode === 'how_to_learn_ai_60s';
  const isWhiteboard = script.mode === 'mistake_whiteboard';

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[94vh] flex flex-col shadow-2xl border border-indigo-200 overflow-hidden">
        {/* Top Modal Header */}
        <div
          className={`px-5 py-4 text-white flex items-center justify-between gap-3 ${
            isWhiteboard
              ? 'bg-gradient-to-r from-emerald-950 via-teal-900 to-slate-900'
              : isRewrite
              ? 'bg-gradient-to-r from-indigo-900 via-purple-900 to-slate-900'
              : isAiGuide
              ? 'bg-gradient-to-r from-sky-900 via-indigo-900 to-slate-900'
              : 'bg-gradient-to-r from-emerald-800 via-teal-800 to-slate-900'
          }`}
        >
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-black">
              <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-amber-300 flex items-center gap-1">
                <Video className="w-3.5 h-3.5" />
                <span>
                  {isWhiteboard
                    ? 'BẢNG TRẮNG SỬA LỖI AI (≤ 30s/LỖI)'
                    : isRewrite
                    ? 'VIDEO VIẾT CÂU ≤ 90 GIÂY'
                    : isWf120
                    ? 'NGHE GIẢNG 8 CÂU K1183 ≤ 120 GIÂY'
                    : isStressPlural
                    ? 'NHẤN ÂM & SỐ NHIỀU -S/-ES ≤ 60 GIÂY'
                    : isAiGuide
                    ? 'DẠY CÁCH HỌC AI ≤ 60 GIÂY'
                    : 'VIDEO WORD FORM ≤ 60 GIÂY'}
                </span>
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-cyan-200">
                {script.badgeLabel}
              </span>
              {isLoadingAi && (
                <span className="px-2 py-0.5 rounded-full bg-amber-400 text-amber-950 animate-pulse">
                  Đang đồng bộ AI...
                </span>
              )}
            </div>
            <h3 className="text-sm sm:text-base font-black truncate">{script.title}</h3>
          </div>

          <button
            type="button"
            onClick={() => {
              stopAudioRef.current?.();
              setIsPlaying(false);
              onClose();
            }}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white shrink-0"
            title="Đóng trình phát video"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto p-4 sm:p-5 space-y-4 flex-1 bg-slate-50">
          {/* Canvas Video Player Frame */}
          <div className="rounded-2xl overflow-hidden bg-slate-950 border-2 border-slate-800 shadow-lg relative">
            <canvas
              ref={canvasRef}
              width={1120}
              height={630}
              className="w-full aspect-video block"
            />
          </div>

          {/* Player Controls & Voice Profile Bar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleTogglePlay}
                className={`px-4 py-2 rounded-xl text-xs font-black text-white flex items-center gap-1.5 shadow-xs transition-colors ${
                  isRewrite ? 'bg-indigo-600 hover:bg-indigo-700' : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{isPlaying ? 'Tạm dừng' : elapsedSec >= totalDuration - 0.15 ? 'Xem lại' : 'Phát tiếp'}</span>
              </button>

              <button
                type="button"
                onClick={handleRestart}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Từ đầu</span>
              </button>

              <button
                type="button"
                onClick={() => setIsMuted((m) => !m)}
                className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border ${
                  isMuted
                    ? 'bg-rose-50 border-rose-200 text-rose-700'
                    : 'bg-cyan-50 border-cyan-200 text-cyan-800'
                }`}
              >
                {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                <span>{isMuted ? 'Đang tắt tiếng' : 'Song ngữ Việt + Anh'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-[11px] font-bold">
                <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500 ml-1" />
                <button
                  type="button"
                  onClick={() => {
                    setVoiceProfile('gentle');
                    const updated = { ...voicePrefs, gentle: true, viSpeed: 1.05, enSpeed: 0.92 };
                    setVoicePrefs(updated);
                    saveVoicePreferences(updated);
                  }}
                  className={`px-2.5 py-1 rounded-lg transition-colors ${
                    voiceProfile === 'gentle'
                      ? 'bg-white text-indigo-700 shadow-2xs font-black'
                      : 'text-slate-600'
                  }`}
                >
                  Dễ nghe (1.05x)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setVoiceProfile('standard');
                    const updated = { ...voicePrefs, gentle: false, viSpeed: 1.20, enSpeed: 1.02 };
                    setVoicePrefs(updated);
                    saveVoicePreferences(updated);
                  }}
                  className={`px-2.5 py-1 rounded-lg transition-colors ${
                    voiceProfile === 'standard'
                      ? 'bg-white text-indigo-700 shadow-2xs font-black'
                      : 'text-slate-600'
                  }`}
                >
                  Người Việt nhanh (1.20x)
                </button>
              </div>

              <button
                type="button"
                onClick={handleExportWebm}
                disabled={isExporting}
                className="px-3 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-black flex items-center gap-1.5 disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isExporting ? 'Đang tạo WebM...' : 'Tải Video'}</span>
              </button>
            </div>
          </div>

          {exportStatus && (
            <div className="px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900">
              {exportStatus}
            </div>
          )}

          {/* Voice Persona Switcher: Người Việt hỗ trợ & Giọng Tiếng Anh */}
          <VoicePersonaSelector
            compact
            onPrefsChanged={(next) => {
              setVoicePrefs(next);
            }}
          />

          {/* Scene Chapter Pills */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-40 overflow-y-auto pr-1">
            {sceneRanges.map((r) => {
              const isCurrent = r.idx === activeSceneIdx;
              return (
                <button
                  key={r.scene.id}
                  type="button"
                  onClick={() => handleJumpScene(r.start)}
                  className={`p-2.5 rounded-xl border text-left transition-all ${
                    isCurrent
                      ? isRewrite
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                        : 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300'
                  }`}
                >
                  <div className="text-[11px] font-black truncate">{r.scene.chapterTitle}</div>
                  <div className={`text-[10px] mt-0.5 ${isCurrent ? 'text-white/85' : 'text-slate-400'}`}>
                    {r.start}s – {r.end}s ({r.scene.durationSec}s)
                  </div>
                </button>
              );
            })}
          </div>

          {/* Dedicated Explanation Grid: Annotations ("Hiểu chú thích là gì") + Experience Tip */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            {/* Annotations Breakdown */}
            <div className="md:col-span-7 bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-black text-indigo-950">
                <BookOpen className="w-4 h-4 text-indigo-600" />
                <span>
                  {isRewrite
                    ? 'Giải mã Chú thích câu & Công thức (Hiểu mình chú thích là gì):'
                    : `Phân tích loại Word Form (${script.partOfSpeechLabel}):`}
                </span>
              </div>
              <div className="space-y-2">
                {script.annotations.map((ann, idx) => (
                  <div
                    key={idx}
                    className={`p-2.5 rounded-xl border text-xs flex flex-col gap-1 ${
                      ann.role === 'transform'
                        ? 'bg-amber-50/70 border-amber-200 text-amber-950'
                        : ann.role === 'keep'
                        ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                        : 'bg-indigo-50/70 border-indigo-200 text-indigo-950'
                    }`}
                  >
                    <span className="font-black font-mono text-[11px]">{ann.symbol}</span>
                    <span className="leading-relaxed">{ann.meaningVi}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Experience & Bilingual Dialogue Box */}
            <div className="md:col-span-5 space-y-3">
              <div className="bg-gradient-to-br from-amber-50 to-orange-50 rounded-2xl border border-amber-200 p-4 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-black text-amber-900">
                  <Lightbulb className="w-4 h-4 text-amber-600" />
                  <span>Kinh nghiệm thực chiến:</span>
                </div>
                <p className="text-xs text-amber-950 leading-relaxed">{script.experienceTip}</p>
              </div>

              {activeScene && (
                <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2 text-xs">
                  <div className="font-black text-slate-900 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Lời thoại cảnh hiện tại (Việt + Anh):</span>
                  </div>
                  <p className="text-slate-700 leading-relaxed">
                    <strong className="text-emerald-700">🇻🇳 Việt:</strong> {activeScene.spokenVi}
                  </p>
                  {activeScene.spokenEn && (
                    <p className="text-indigo-900 font-semibold leading-relaxed bg-indigo-50 p-2 rounded-lg">
                      <strong>🇺🇸 Anh:</strong> "{activeScene.spokenEn}"
                    </p>
                  )}
                </div>
              )}

              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3 text-xs flex items-center gap-2 text-emerald-900">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  Đáp án chuẩn: <strong className="font-mono">{script.targetAnswer}</strong>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
