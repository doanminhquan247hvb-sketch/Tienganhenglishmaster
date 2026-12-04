import { Question } from '../types';
import { getStandardAnswerDisplay } from './answerFormatter';

export interface QuestionMistakeGuide {
  questionId: string;
  circledTokens: string[];
  userDisplay: string;
  correctDisplay: string;
  specificDiagnosis: string;
  adminContinuousSteps: string[];
  completedSentence: string;
  aiTeacherPromptQuestion: string;
  aiTeacherStepHint: string;
  acceptedAnswersLower: string[];
}

const SIGNAL_PATTERNS: RegExp[] = [
  /\byesterday\b/gi,
  /\blast\s+(?:night|week|month|year|summer|weekend)\b/gi,
  /\b\d+\s+(?:years?|months?|weeks?|days?)\s+ago\b/gi,
  /\bsince\s+(?:\d{4}|last\s+\w+|I\s+\w+|we\s+\w+)\b/gi,
  /\bsince\b/gi,
  /\bfor\s+\d+\s+\w+/gi,
  /\balready\b/gi,
  /\bjust\b/gi,
  /\byet\b/gi,
  /\bever\b/gi,
  /\bnever\b/gi,
  /\bso far\b/gi,
  /\brecently\b/gi,
  /\bat the moment\b/gi,
  /\bright now\b/gi,
  /\bwhile\b/gi,
  /\bwhen\b/gi,
  /\btomorrow\b/gi,
  /\bnext\s+(?:week|month|year)\b/gi,
  /\bby the time\b/gi,
  /\bbefore\b/gi,
  /\bafter\b/gi,
  /\bstarted\b/gi,
  /\bbegan\b/gi,
  /\bnot necessary\b/gi,
  /\bforbidden\b/gi,
  /\bprohibited\b/gi,
  /\bnot allowed\b/gi,
  /\badvised\b/gi,
  /\bobligatory\b/gi,
  /\bmandatory\b/gi,
  /\bin order to\b/gi,
  /\bused to\b/gi,
  /\blook forward to\b/gi,
  /\benjoy\b/gi,
  /\bavoid\b/gi,
  /\bsuggest\b/gi,
  /\bfinish\b/gi,
  /\bkeep\b/gi,
];

function extractAnchorTokens(q: Question): string[] {
  const prompt = q.question || '';
  const found = new Set<string>();

  if (q.signalWords) {
    q.signalWords
      .split(/[,;/]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2)
      .forEach((sig) => {
        if (prompt.toLowerCase().includes(sig.toLowerCase())) {
          found.add(sig);
        }
      });
  }

  for (const rx of SIGNAL_PATTERNS) {
    const matches = prompt.match(rx);
    if (matches) {
      matches.forEach((m) => {
        if (m.trim().length >= 2) found.add(m.trim());
      });
    }
  }

  // Words immediately adjacent to blank ____ for word_form / grammar
  const nearBlank = prompt.match(/([A-Za-z']+)\s+_{2,}|_{2,}\s+([A-Za-z']+)/g);
  if (nearBlank) {
    nearBlank.forEach((seg) => {
      const cleaned = seg.replace(/_{2,}/g, '').trim();
      if (cleaned.length >= 2) found.add(cleaned);
    });
  }

  // Root hint in parentheses e.g. (SUSTAIN)
  const paren = prompt.match(/\(([A-Za-z]+)\)/);
  if (paren?.[1]) found.add(`(${paren[1]})`);

  return Array.from(found).slice(0, 6);
}

function resolveDisplayOption(q: Question, rawAnswer: string | undefined): string {
  const trimmed = (rawAnswer || '').trim();
  if (!trimmed) return '(Chưa trả lời)';
  if (q.options && q.options.length >= 2) {
    const idx = ['A', 'B', 'C', 'D'].indexOf(trimmed.toUpperCase());
    if (idx >= 0 && q.options[idx]) {
      const text = q.options[idx].replace(/^[A-D]\.\s*/i, '').trim();
      return `${trimmed.toUpperCase()}. ${text}`;
    }
  }
  return trimmed;
}

function charMismatchSummary(attempt: string, target: string): string {
  const a = attempt.toLowerCase().trim();
  const t = target.toLowerCase().trim();
  if (!a) return 'Bạn chưa điền đáp án cho câu này.';
  if (a === t) return 'Chính xác!';

  // Check suffix difference for word_form
  const commonPrefixLen = (() => {
    let i = 0;
    while (i < a.length && i < t.length && a[i] === t[i]) i++;
    return i;
  })();

  if (commonPrefixLen >= 3) {
    return `Bạn đã nhận ra đúng gốc "${t.slice(0, commonPrefixLen)}...", nhưng sai phần đuôi/biến thể: bạn viết "${attempt}" thay vì "${target}".`;
  }
  return `Bạn trả lời "${attempt}", chưa khớp với đáp án chuẩn "${target}".`;
}

export function analyzeQuestionMistake(
  q: Question,
  userAnswer: string | undefined
): QuestionMistakeGuide {
  const std = getStandardAnswerDisplay(q);
  const rawTrimmed = (userAnswer || '').trim();
  const userDisplay = resolveDisplayOption(q, userAnswer);
  const correctWord = (std.wordOnly || q.correctAnswer || '').trim();
  const correctDisplay = std.fullDisplay || correctWord;
  const circledTokens = extractAnchorTokens(q);
  const isBlank = !rawTrimmed;

  const rootMatch = (q.question || '').match(/\(([A-Za-z]+)\)\s*$/);
  const rootWord = (q.targetWord || rootMatch?.[1] || '').trim();

  // Build completed sentence
  const completedSentence = q.question.includes('__')
    ? q.question.replace(/_{2,}/, `[${correctWord}]`)
    : `${q.question} => ${correctWord}`;

  let specificDiagnosis = '';
  const steps: string[] = [];
  let aiTeacherPromptQuestion = '';
  let aiTeacherStepHint = '';

  const signalSummary =
    circledTokens.length > 0
      ? `Khoanh tròn ngay các điểm neo trong câu: ${circledTokens.map((t) => `[${t}]`).join(' • ')}.`
      : `Khoanh tròn ngữ cảnh trọng tâm của câu tại Unit ${q.unit} (${q.topic}).`;

  if (q.questionType === 'word_form') {
    specificDiagnosis = isBlank
      ? `Bạn bỏ trống ô Word Form. Cần biến đổi từ gốc (${rootWord || 'trong ngoặc'}) thành "${correctWord}".`
      : rootWord && rawTrimmed.toLowerCase() === rootWord.toLowerCase()
      ? `Bạn chép nguyên từ gốc "${rawTrimmed}" mà chưa đổi sang từ loại phù hợp ("${correctWord}").`
      : charMismatchSummary(rawTrimmed, correctWord);

    steps.push(`Bước 1 (Khoanh tròn vị trí chỗ trống): ${signalSummary}`);
    steps.push(`Bước 2 (Phát hiện lỗi sai cụ thể): ${specificDiagnosis}`);
    steps.push(
      `Bước 3 (Cách biến đổi & nghĩa chuẩn): ${
        q.explanationVi ||
        `Từ gốc "${rootWord}" biến đổi đúng thành "${correctWord}" để khớp ngữ pháp và nghĩa câu.`
      }`
    );
    steps.push(`Bước 4 (Chốt câu hoàn chỉnh): ${completedSentence}`);

    aiTeacherPromptQuestion = `Thầy/Cô AI hỏi bạn: Nhìn từ khoanh tròn cạnh chỗ trống, hãy tự gõ lại dạng Word Form đúng của (${rootWord || 'từ gốc'}) cho câu này nhé!`;
    aiTeacherStepHint = `Chú ý hậu tố biến đổi của "${rootWord || correctWord.slice(0, 4)}" và kiểm tra chính tả từng chữ trước khi xác nhận.`;
  } else if (q.questionType === 'tenses' || q.questionType === 'tense_form') {
    specificDiagnosis = isBlank
      ? `Bạn chưa chia động từ trong câu này. Động từ chia chuẩn là "${correctWord}"${q.tenseName ? ` (${q.tenseName})` : ''}.`
      : `Bạn chia thành "${rawTrimmed}", nhưng dấu hiệu thời gian của câu bắt buộc dùng "${correctWord}"${q.tenseName ? ` (${q.tenseName})` : ''}.`;

    steps.push(`Bước 1 (Khoanh tròn dấu hiệu chia thì): ${signalSummary}`);
    steps.push(`Bước 2 (Đối chiếu lỗi chia thì của bạn): ${specificDiagnosis}`);
    steps.push(
      `Bước 3 (Giải thích liền mạch cho câu này): ${
        q.explanationVi ||
        `Dựa vào dấu hiệu thời gian và chủ ngữ trong câu, động từ phải chia là "${correctWord}".`
      }`
    );
    steps.push(`Bước 4 (Đọc lại câu đúng): ${completedSentence}`);

    aiTeacherPromptQuestion = `Giáo viên AI hướng dẫn sửa: Dựa vào chữ được khoanh tròn trong câu, hãy gõ lại động từ chia thì đúng (không nhìn đáp án phía trên nhé)!`;
    aiTeacherStepHint = `Kiểm tra: (1) Chủ ngữ số ít hay nhiều? (2) Có trợ động từ/V3-ed đúng chưa?`;
  } else if (q.questionType === 'modal_verb_order' || q.questionType === 'sentence_transformation') {
    specificDiagnosis = isBlank
      ? `Bạn chưa viết lại câu này. Câu chuẩn ngữ pháp là: "${correctWord}".`
      : `Câu bạn viết "${rawTrimmed}" chưa đúng cấu trúc/trợ động từ so với câu chuẩn "${correctWord}".`;

    steps.push(`Bước 1 (Khoanh tròn từ khóa câu gốc cần chuyển đổi): ${signalSummary}`);
    steps.push(`Bước 2 (Chỉ ra điểm lệch trong câu viết của bạn): ${specificDiagnosis}`);
    steps.push(
      `Bước 3 (Công thức chuyển đổi chuẩn): ${
        q.explanationVi ||
        `Chuyển cấu trúc gốc tương ứng sang "${correctWord}" nhưng vẫn giữ nguyên nghĩa ban đầu.`
      }`
    );
    steps.push(`Bước 4 (Kiểm tra lại câu hoàn chỉnh): "${correctWord}".`);

    aiTeacherPromptQuestion = `Giáo viên AI cùng sửa câu viết: Hãy gõ lại câu hoàn chỉnh đúng cấu trúc để ghi nhớ phản xạ cho câu này!`;
    aiTeacherStepHint = `Bắt đầu câu với "${correctWord.split(/\s+/).slice(0, 2).join(' ')}..." và chú ý động từ theo sau.`;
  } else {
    specificDiagnosis = isBlank
      ? `Bạn bỏ trống câu trắc nghiệm này. Đáp án chính xác phải là ${correctDisplay}.`
      : `Bạn chọn ${userDisplay}, nhưng phương án đó không khớp với ngữ cảnh/cấu trúc của câu này. Đáp án đúng là ${correctDisplay}.`;

    steps.push(`Bước 1 (Khoanh tròn manh mối trong đề): ${signalSummary}`);
    steps.push(`Bước 2 (Vì sao ${isBlank ? 'cần chọn đúng' : `${userDisplay} bị sai`} ở câu này): ${specificDiagnosis}`);
    steps.push(
      `Bước 3 (Chốt kiến thức trực tiếp cho câu #${q.unit}): ${
        q.explanationVi || `Phương án ${correctDisplay} thỏa mãn cả ngữ pháp lẫn ngữ nghĩa của câu.`
      }`
    );
    steps.push(`Bước 4 (Câu hoàn chỉnh sau khi chọn đúng): ${completedSentence}`);

    aiTeacherPromptQuestion = `Giáo viên AI kiểm tra hiểu bài: Hãy nhập lại chữ cái (A/B/C/D) hoặc từ đáp án đúng cho câu này để xác nhận bạn đã hiểu lỗi sai!`;
    aiTeacherStepHint = `Đối chiếu lại cụm từ đã khoanh tròn với ${correctDisplay}.`;
  }

  const accepted = Array.from(
    new Set(
      [
        correctWord.toLowerCase(),
        (q.correctAnswer || '').trim().toLowerCase(),
        std.letter?.toLowerCase() || '',
      ].filter(Boolean)
    )
  );

  return {
    questionId: q.id,
    circledTokens,
    userDisplay,
    correctDisplay,
    specificDiagnosis,
    adminContinuousSteps: steps,
    completedSentence,
    aiTeacherPromptQuestion,
    aiTeacherStepHint,
    acceptedAnswersLower: accepted,
  };
}
