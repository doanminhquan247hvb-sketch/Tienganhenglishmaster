import { Question } from '../types';
import { getStandardAnswerDisplay } from './answerFormatter';
import { playBilingualVoiceSequence } from './voiceManager';

export interface Ai60sLesson {
  questionId: string;
  headline: string;
  diagnosis: string;
  fixRule: string;
  quickTip: string;
  spokenScript: string;
  estimatedSeconds: number;
  isCorrect?: boolean;
}

function stripMarkdown(input: string): string {
  return (input || '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/[_~]/g, '')
    .replace(/\s+\n/g, '\n')
    .trim();
}

function truncateAtWordBoundary(text: string, maxChars: number): string {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxChars) return clean;
  const sliced = clean.slice(0, maxChars);
  const lastSpace = sliced.lastIndexOf(' ');
  const base = lastSpace > Math.floor(maxChars * 0.5) ? sliced.slice(0, lastSpace) : sliced;
  return base.replace(/[.,;:!?-]+$/g, '').trim() + '...';
}

function normalizeTextForSpeech(text: string): string {
  return stripMarkdown(text)
    .replace(/\s*(?:->|➔|=>|→)\s*/g, ' thành ')
    .replace(/≤\s*60\s*s/gi, 'dưới 60 giây')
    .replace(/≤/g, 'tối đa ')
    .replace(/&/g, ' và ')
    .replace(/\s*\/\s*/g, ' hoặc ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a: string, b: string): number {
  const s = a.toLowerCase();
  const t = b.toLowerCase();
  const m = s.length;
  const n = t.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function extractRootWord(q: Question): string {
  if (q.targetWord && q.targetWord.trim()) return q.targetWord.trim().toUpperCase();
  const match = (q.question || '').match(/\(([A-Za-z]+)\)\s*$/);
  return match ? match[1].toUpperCase() : '';
}

function resolveUserAnswerDisplay(q: Question, rawAnswer: string | undefined): string {
  const trimmed = (rawAnswer || '').trim();
  if (!trimmed) return '(Chưa trả lời)';

  if (q.options && q.options.length >= 2) {
    const upper = trimmed.toUpperCase();
    const idx = ['A', 'B', 'C', 'D'].indexOf(upper);
    if (idx >= 0 && q.options[idx]) {
      const optClean = q.options[idx].replace(/^[A-D]\.\s*/i, '').trim();
      return `${upper} (${optClean})`;
    }
  }
  return trimmed;
}

function parseServer3LineExplanation(raw: string): {
  diagnosis?: string;
  fixRule?: string;
  quickTip?: string;
} {
  const clean = stripMarkdown(raw);
  const diagMatch = clean.match(/(?:1\)|1\.)\s*Chẩn đoán\s*:\s*([\s\S]*?)(?=(?:2\)|2\.)\s*Công thức|$)/i);
  const fixMatch = clean.match(/(?:2\)|2\.)\s*Công thức[^:]*:\s*([\s\S]*?)(?=(?:3\)|3\.)\s*Mẹo|$)/i);
  const tipMatch = clean.match(/(?:3\)|3\.)\s*Mẹo[^:]*:\s*([\s\S]*)$/i);

  if (diagMatch || fixMatch || tipMatch) {
    return {
      diagnosis: diagMatch?.[1]?.trim(),
      fixRule: fixMatch?.[1]?.trim(),
      quickTip: tipMatch?.[1]?.trim(),
    };
  }
  return {};
}

/**
 * Tạo bài giảng sửa lỗi sai ngắn gọn (đọc/nghe không vượt quá 60 giây) cho 1 câu hỏi.
 * Ưu tiên gọi API /api/explain-question bám sát đáp án chuẩn với timeout 7s,
 * tự động fallback cục bộ tức thì và chuẩn xác nếu chưa có API key.
 */
export async function generateAi60sQuestionCoach(
  q: Question,
  userAnswer: string | undefined,
  explicitIsCorrect?: boolean
): Promise<Ai60sLesson> {
  const std = getStandardAnswerDisplay(q);
  const rawTrimmed = (userAnswer || '').trim();
  const userDisplay = resolveUserAnswerDisplay(q, userAnswer);
  const correctWord = std.wordOnly || q.correctAnswer;
  const correctDisplay = std.fullDisplay || correctWord;
  const isBlank = !rawTrimmed || rawTrimmed === '(Chưa làm)' || rawTrimmed === '(Bỏ trống)';

  const inferredCorrect =
    explicitIsCorrect !== undefined
      ? explicitIsCorrect
      : !isBlank &&
        (rawTrimmed.toLowerCase() === correctWord.toLowerCase() ||
          rawTrimmed.toLowerCase() === (q.correctAnswer || '').trim().toLowerCase());

  const rootWord = extractRootWord(q);

  let diagnosis = '';
  const fixRule = q.explanationVi || `Đáp án chuẩn là "${correctDisplay}".`;
  let quickTip = 'Đọc kỹ từ khóa trước/sau chỗ trống và kiểm tra lại thì/từ loại trước khi nộp.';

  if (inferredCorrect) {
    diagnosis = `Chính xác! Bạn đã làm đúng "${correctDisplay}".`;
    if (q.questionType === 'word_form') {
      quickTip = rootWord
        ? `Ghi nhớ nhanh họ từ ${rootWord} -> "${correctWord}" để làm các câu tương tự trong 5 giây.`
        : 'Tiếp tục giữ thói quen xác định Danh - Động - Tính - Trạng trước khi điền từ.';
    } else if (q.questionType === 'tenses' || q.questionType === 'tense_form') {
      quickTip = q.signalWords
        ? `Bạn đã bắt đúng dấu hiệu "${q.signalWords}" cho thì ${q.tenseName || 'chuẩn xác'}.`
        : 'Tiếp tục kiểm tra mốc thời gian và sự hòa hợp chủ - vị như vừa rồi.';
    } else {
      quickTip = 'Giữ vững phản xạ nhận diện cấu trúc này khi đổi đề mới nhé!';
    }
  } else if (q.questionType === 'word_form') {
    if (isBlank) {
      diagnosis = `Bạn chưa điền câu này. Đáp án Word Form đúng${rootWord ? ` từ gốc (${rootWord})` : ''} là "${correctWord}".`;
    } else if (rootWord && rawTrimmed.toLowerCase() === rootWord.toLowerCase()) {
      diagnosis = `Bạn giữ nguyên từ gốc "${rawTrimmed}", chưa biến đổi từ loại thành "${correctWord}".`;
    } else if (levenshtein(rawTrimmed, correctWord) <= 2) {
      diagnosis = `Gần đúng! Bạn gõ nhầm chính tả "${rawTrimmed}", chữ đúng chuẩn là "${correctWord}".`;
    } else {
      diagnosis = `Sai từ loại: Bạn ghi "${rawTrimmed}"${rootWord ? ` (từ gốc ${rootWord})` : ''}, đáp án đúng là "${correctWord}".`;
    }
    quickTip =
      'Xác định vị trí cần Danh từ (sau a/an/the/each/tính từ), Động từ (sau chủ ngữ/to), Tính từ (sau be / trước danh từ), hay Trạng từ (bổ nghĩa động từ).';
  } else if (q.questionType === 'tenses' || q.questionType === 'tense_form') {
    if (isBlank) {
      diagnosis = `Bạn bỏ trống câu chia thì này. Đáp án đúng là "${correctWord}".`;
    } else {
      diagnosis = `Bạn chia "${rawTrimmed}", đáp án đúng phải là "${correctWord}"${q.tenseName ? ` (${q.tenseName})` : ''}.`;
    }
    quickTip = q.signalWords
      ? `Khoanh ngay dấu hiệu "${q.signalWords}" để chốt thì ${q.tenseName || ''}. Lưu ý: đề K1183 không dùng HTHT tiếp diễn hay QKHT tiếp diễn.`
      : 'Kiểm tra chủ ngữ số ít/số nhiều và mốc thời gian (quá khứ, hiện tại, tương lai).';
  } else if (q.questionType === 'modal_verb_order') {
    diagnosis = isBlank
      ? `Bạn chưa viết lại câu Modal Verb. Câu đúng là: "${correctWord}".`
      : `Bạn viết "${rawTrimmed}", câu chuẩn là: "${correctWord}".`;
    quickTip =
      "Nhớ Ý nghĩa 1: Bắt buộc (must / have to), Cấm (mustn't), Không cần (don't have to), Khuyên bảo (should / ought to) + V-nguyên thể.";
  } else if (q.questionType === 'sentence_transformation') {
    diagnosis = isBlank
      ? `Bạn chưa viết lại câu này. Câu chuẩn là: "${correctWord}".`
      : `Bạn viết "${rawTrimmed}", câu đúng chuẩn là: "${correctWord}".`;
    quickTip =
      'Nhớ Ý nghĩa 2: Người cảm nhận dùng V-ed + giới từ; Vật/sự việc gây cảm giác dùng V-ing; started + V-ing + in chuyển thành has/have + V3/ed + since.';
  } else {
    diagnosis = isBlank
      ? `Bạn chưa chọn đáp án. Đáp án đúng là "${correctDisplay}".`
      : `Bạn chọn ${userDisplay}, nhưng đáp án đúng là "${correctDisplay}".`;
    quickTip = 'Đọc kỹ ngữ cảnh câu, loại bỏ ngay 2 phương án sai về thì hoặc từ loại trước khi chọn.';
  }

  // Try server AI with strict 7s abort timeout so UX stays fast & <= 60s
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);

    const response = await fetch('/api/explain-question', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        question: q.question,
        options: q.options,
        selectedAnswer: userDisplay,
        correctAnswer: correctDisplay,
        topic: `${q.topic} (Unit ${q.unit})`,
        referenceExplanation: q.explanationVi,
        questionType: q.questionType,
        grade: q.grade || 11,
        concise60s: true,
        isCorrect: inferredCorrect,
      }),
    });
    clearTimeout(timer);

    if (response.ok) {
      const data = await response.json();
      if (data?.success && data?.explanation) {
        const cleaned = stripMarkdown(String(data.explanation));
        const parsed = parseServer3LineExplanation(cleaned);
        const finalDiag = parsed.diagnosis || diagnosis;
        const finalFix = parsed.fixRule || cleaned;
        const finalTip = parsed.quickTip || quickTip;

        const speechRaw = `Cô Lan AI hướng dẫn nhanh trong dưới 60 giây. ${finalDiag}. ${finalFix}. Mẹo nhớ: ${finalTip}`;
        const truncatedSpeech = normalizeTextForSpeech(speechRaw)
          .split(/\s+/)
          .slice(0, 130)
          .join(' ');
        const words = truncatedSpeech.split(/\s+/).filter(Boolean).length;

        return {
          questionId: q.id,
          headline: inferredCorrect
            ? `Chatbot củng cố kiến thức (≤ 60s) • Unit ${q.unit}`
            : `Chatbot sửa lỗi (≤ 60s) • Unit ${q.unit}`,
          diagnosis: finalDiag,
          fixRule: finalFix,
          quickTip: finalTip,
          spokenScript: truncatedSpeech,
          estimatedSeconds: Math.min(55, Math.max(12, Math.round(words * 0.42))),
          isCorrect: inferredCorrect,
        };
      }
    }
  } catch {
    // Silent fallback to accurate local AI pedagogical guide
  }

  const speechRaw = inferredCorrect
    ? `Cô Lan AI khen bạn đã làm đúng! ${diagnosis} Giải thích nhanh: ${fixRule} Mẹo giữ phong độ: ${quickTip}`
    : `Cô Lan AI giảng nhanh trong dưới 60 giây. ${diagnosis} Cách sửa đúng: ${fixRule} Mẹo làm lại không sai: ${quickTip}`;
  const spokenScript = normalizeTextForSpeech(speechRaw);
  const wordCount = spokenScript.split(/\s+/).filter(Boolean).length;

  return {
    questionId: q.id,
    headline: inferredCorrect
      ? `AI Củng Cố Kiến Thức (≤ 60s) • Unit ${q.unit}`
      : `AI Giảng Sửa Lỗi Nhanh (≤ 60s) • Unit ${q.unit}`,
    diagnosis,
    fixRule,
    quickTip,
    spokenScript,
    estimatedSeconds: Math.min(58, Math.max(12, Math.round(wordCount * 0.42))),
    isCorrect: inferredCorrect,
  };
}

/**
 * Tạo bài giảng tổng hợp tất cả câu làm sai trong giới hạn tối đa 60 giây.
 * Bao phủ đầy đủ danh sách lỗi (không cắt mất chữ giữa chừng, không bỏ sót lỗi khi đọc).
 */
export function buildAllMistakes60sScript(
  wrongQuestions: Question[],
  answers: { [qId: string]: string }
): {
  summaryIntro: string;
  items: Array<{
    index: number;
    question: Question;
    userAns: string;
    correctAns: string;
    shortFixVi: string;
  }>;
  fullSpokenText: string;
} {
  const items = wrongQuestions.map((q, idx) => {
    const std = getStandardAnswerDisplay(q);
    const userDisplay = resolveUserAnswerDisplay(q, answers[q.id]);
    const correctDisplay = std.wordOnly || q.correctAnswer;
    const rawFix = stripMarkdown(q.explanationVi || `Đáp án chuẩn là "${correctDisplay}".`);

    return {
      index: idx + 1,
      question: q,
      userAns: userDisplay,
      correctAns: correctDisplay,
      shortFixVi: rawFix,
    };
  });

  // Build concise TTS narration that fits comfortably within ~135 words (<= 58s)
  // and covers all wrong items proportionally without mid-word chopping.
  const summaryIntro = `Cô Lan AI tổng kết ${wrongQuestions.length} câu làm sai cần sửa ngay (bài giảng tinh gọn ≤ 60 giây):`;
  const closing = 'Hãy bấm nút Làm lại chỗ sai ngay để ôn tập lại chính xác các câu này nhé!';

  const maxNarrationWords = 120;
  const maxReasonCharsPerItem = items.length <= 3 ? 120 : items.length <= 6 ? 70 : 40;
  const narrationParts: string[] = [];
  let accumulatedWords = 0;

  for (const it of items) {
    const conciseReason = truncateAtWordBoundary(it.shortFixVi, maxReasonCharsPerItem);
    const line =
      items.length <= 6
        ? `Câu sai số ${it.index}: Bạn làm ${it.userAns}, sửa thành ${it.correctAns}. ${conciseReason}`
        : `Câu ${it.index} sửa thành ${it.correctAns}.`;
    const wordsInLine = normalizeTextForSpeech(line).split(/\s+/).length;
    if (accumulatedWords + wordsInLine > maxNarrationWords && narrationParts.length >= 3) {
      const remaining = items.length - narrationParts.length;
      narrationParts.push(`Và ${remaining} câu còn lại đã hiển thị chi tiết bên dưới để bạn xem sửa ngay.`);
      break;
    }
    narrationParts.push(line);
    accumulatedWords += wordsInLine;
  }

  const fullSpokenText = normalizeTextForSpeech(
    `${summaryIntro} ${narrationParts.join(' ')} ${closing}`
  );

  return {
    summaryIntro,
    items,
    fullSpokenText,
  };
}

/**
 * Đọc giọng nói tiếng Việt từ Người Việt hỗ trợ / AI TTS (tự ngắt sau tối đa 58 giây,
 * không bao giờ fallback sang giọng tiếng Anh đọc tiếng Việt).
 */
export function speakVietnameseUnder60s(
  text: string,
  onEnd?: () => void,
  speedMultiplier = 1.0
): () => void {
  const normalized = normalizeTextForSpeech(text);
  const words = normalized.split(/\s+/).filter(Boolean);
  const trimmed = words.slice(0, 145).join(' ');

  let stopped = false;
  let cancelAudio: (() => void) | null = null;

  const hardCapTimer = window.setTimeout(() => {
    if (!stopped) {
      stopped = true;
      cancelAudio?.();
      onEnd?.();
    }
  }, 58000);

  cancelAudio = playBilingualVoiceSequence({
    viText: trimmed,
    gentle: true,
    speedMultiplier,
    onComplete: () => {
      if (!stopped) {
        stopped = true;
        window.clearTimeout(hardCapTimer);
        onEnd?.();
      }
    },
  });

  return () => {
    stopped = true;
    window.clearTimeout(hardCapTimer);
    cancelAudio?.();
  };
}

/**
 * Đọc bài giảng lại tăng cường bằng tiếng Việt, tự động ngắt tối đa 120 giây (không bao giờ vượt quá 120s).
 */
export function speakVietnameseUnder120s(
  text: string,
  onEnd?: () => void,
  speedMultiplier = 0.95
): () => void {
  const normalized = normalizeTextForSpeech(text);
  const words = normalized.split(/\s+/).filter(Boolean);
  const trimmed = words.slice(0, 275).join(' ');

  let stopped = false;
  let cancelAudio: (() => void) | null = null;

  const hardCapTimer = window.setTimeout(() => {
    if (!stopped) {
      stopped = true;
      cancelAudio?.();
      onEnd?.();
    }
  }, 118000);

  cancelAudio = playBilingualVoiceSequence({
    viText: trimmed,
    gentle: true,
    speedMultiplier,
    onComplete: () => {
      if (!stopped) {
        stopped = true;
        window.clearTimeout(hardCapTimer);
        onEnd?.();
      }
    },
  });

  return () => {
    stopped = true;
    window.clearTimeout(hardCapTimer);
    cancelAudio?.();
  };
}
