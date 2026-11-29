import { Question, WordFormEntry } from '../types';
import { getStandardAnswerDisplay } from './answerFormatter';
import { playBilingualVoiceSequence } from './voiceManager';
import { K1183_EXAM_QUESTIONS, K1883_EXTRA_POOL_QUESTIONS } from '../data/k1173WordFormBank';

export type VideoLessonMode =
  | 'word_form'
  | 'sentence_rewrite'
  | 'word_form_120s'
  | 'stress_plural_60s'
  | 'how_to_learn_ai_60s'
  | 'mistake_whiteboard';

export interface VideoAnnotationItem {
  symbol: string;
  meaningVi: string;
  role: 'keep' | 'transform' | 'rule';
}

export interface VideoScene {
  id: string;
  chapterTitle: string;
  visualHeadline: string;
  visualBody: string;
  exampleSentence?: string;
  highlightTokens: string[];
  spokenVi: string;
  spokenEn?: string;
  durationSec: number;
  whiteboardWrongText?: string;
  whiteboardCircleText?: string;
  whiteboardCorrectText?: string;
  whiteboardRuleNote?: string;
}

export interface VideoLessonScript {
  mode: VideoLessonMode;
  maxDurationSec: number;
  totalDurationSec: number;
  title: string;
  badgeLabel: string;
  partOfSpeechLabel: string;
  rootWord?: string;
  targetAnswer: string;
  userAnswer?: string;
  completedExampleEn: string;
  annotations: VideoAnnotationItem[];
  experienceTip: string;
  gentleVoice: boolean;
  scenes: VideoScene[];
  source: 'local' | 'ai';
}

function cleanText(text: string | undefined): string {
  return (text || '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripLeadingPromptTag(questionText: string): string {
  return cleanText(questionText).replace(/^\s*(?:\([A-Za-z]+\)|Câu\s*\d+[:.]?)\s*/i, '');
}

function extractRootWord(q: Question): string {
  if (q.targetWord && q.targetWord.trim()) return q.targetWord.trim().toUpperCase();
  const trailing = (q.question || '').match(/\(([A-Za-z-]+)\)\s*$/);
  if (trailing) return trailing[1].toUpperCase();
  const inline = (q.question || '').match(/_{2,}\s*\(([A-Za-z-]+)\)/);
  if (inline) return inline[1].toUpperCase();
  return '';
}

function detectWordFormPos(targetWord: string, explanationVi: string, questionText: string): {
  posCode: 'Noun' | 'Verb' | 'Adjective' | 'Adverb';
  posLabelVi: string;
  posBadge: string;
  clueReasonVi: string;
  experienceVi: string;
} {
  const word = targetWord.toLowerCase().trim();
  const expl = (explanationVi || '').toLowerCase();
  const qLower = (questionText || '').toLowerCase();

  // Check explicit Vietnamese labels in explanation or clear morphological clues
  if (
    expl.includes('danh từ') ||
    expl.includes('(n)') ||
    expl.includes('noun') ||
    /\b(each|a|an|the|my|your|our|their|his|her|its|many|some|several)\s+_+/.test(qLower) ||
    /(tion|sion|ment|ness|ity|ance|ence|ship|ism|ist|ant|ent|er|or|ee|participants|applicants?|volunteers?|qualifications?|contributions?)$/i.test(word)
  ) {
    // Disambiguate -ant/-ent adjectives like efficient/different if expl mentions tính từ
    if (expl.includes('tính từ') || expl.includes('(adj)')) {
      return {
        posCode: 'Adjective',
        posLabelVi: 'TÍNH TỪ (Adjective)',
        posBadge: 'Word Form • Tính từ (Adj)',
        clueReasonVi: 'Đứng trước danh từ để bổ nghĩa hoặc đứng sau động từ nối (be, look, become, seem).',
        experienceVi: 'Kinh nghiệm: Thấy "be / become / look + ___" hoặc "___ + Danh từ" thì 90% điền Tính từ (đuôi -ful, -able, -ive, -al, -ous, -ent).',
      };
    }
    const isPerson = /(applicant|participant|volunteer|organizer|assistant|specialist|resident|scientist|students?|applicants?|volunteers?|participants?)$/i.test(word) || expl.includes('chỉ người');
    return {
      posCode: 'Noun',
      posLabelVi: isPerson ? 'DANH TỪ CHỈ NGƯỜI (Noun)' : 'DANH TỪ (Noun)',
      posBadge: isPerson ? 'Word Form • Danh từ chỉ người (N)' : 'Word Form • Danh từ (Noun)',
      clueReasonVi: isPerson
        ? 'Sau từ hạn định (each, a, an, the, many...) hoặc làm chủ ngữ chỉ người thực hiện hành động.'
        : 'Đứng sau mạo từ (a, an, the), tính từ sở hữu, tính từ, hoặc giới từ (of, in, for...).',
      experienceVi: isPerson
        ? 'Kinh nghiệm: Phân biệt kỹ Danh từ chỉ vật (-tion/-ment) với Danh từ chỉ người (-ant/-er/-or/-ist) dựa vào động từ đi kèm!'
        : 'Kinh nghiệm: Thấy "a/an/the/each/tính từ sở hữu + ___" mà chưa có danh từ phía sau thì điền ngay Danh từ.',
    };
  }

  if (
    expl.includes('trạng từ') ||
    expl.includes('(adv)') ||
    expl.includes('adverb') ||
    /ly$/i.test(word)
  ) {
    return {
      posCode: 'Adverb',
      posLabelVi: 'TRẠNG TỪ (Adverb)',
      posBadge: 'Word Form • Trạng từ (Adv)',
      clueReasonVi: 'Dùng để bổ nghĩa cho động từ thường, bổ nghĩa cho tính từ, hoặc đứng đầu câu trước dấu phẩy.',
      experienceVi: 'Kinh nghiệm: Khi câu đã đủ Chủ ngữ + Động từ + Tân ngữ rồi mà vẫn còn chỗ trống, hãy nghĩ ngay tới Trạng từ (đuôi -ly)!',
    };
  }

  if (
    expl.includes('tính từ') ||
    expl.includes('(adj)') ||
    expl.includes('adjective') ||
    /(able|ible|ful|less|ous|ive|ic|al|ed|ing|unqualified|qualified|efficient|renewable|sustainable)$/i.test(word)
  ) {
    return {
      posCode: 'Adjective',
      posLabelVi: 'TÍNH TỪ (Adjective)',
      posBadge: 'Word Form • Tính từ (Adj)',
      clueReasonVi: 'Đứng sau động từ "to be" / linking verb hoặc đứng ngay trước danh từ để miêu tả tính chất.',
      experienceVi: 'Kinh nghiệm: Kiểm tra nghĩa khẳng định hay phủ định (thêm tiền tố un-, in-, im- như unqualified) trước khi chốt tính từ!',
    };
  }

  return {
    posCode: 'Verb',
    posLabelVi: 'ĐỘNG TỪ (Verb)',
    posBadge: 'Word Form • Động từ (Verb)',
    clueReasonVi: 'Đứng sau chủ ngữ, sau "to", hoặc sau động từ khuyết thiếu (must, can, should, will...) để chỉ hành động.',
    experienceVi: 'Kinh nghiệm: Đã xác định là Động từ thì nhớ chia thêm "s/es", "V-ed/V2" hoặc "V-ing" theo thì và chủ ngữ của câu!',
  };
}

function buildCompletedSentence(questionText: string, answer: string): string {
  const cleaned = stripLeadingPromptTag(questionText)
    .replace(/\s*\([A-Za-z-]+\)\s*$/g, '')
    .trim();
  if (/_{2,}/.test(cleaned)) {
    return cleaned.replace(/_{2,}/, answer).replace(/\s+/g, ' ').trim();
  }
  return answer;
}

/**
 * Clamp all scene durations smoothly so totalDurationSec NEVER exceeds maxDurationSec
 * (< 60s for Word Form, < 90s for Sentence Rewrite).
 */
function clampScenesDuration(scenes: VideoScene[], maxSec: number): VideoScene[] {
  const rawTotal = scenes.reduce((acc, s) => acc + Math.max(6, s.durationSec), 0);
  if (rawTotal <= maxSec) return scenes;
  const ratio = maxSec / rawTotal;
  return scenes.map((s) => ({
    ...s,
    durationSec: Math.max(6, Math.floor(s.durationSec * ratio)),
  }));
}

/**
 * Xác định chế độ video phù hợp cho 1 câu hỏi bất kỳ.
 */
export function detectVideoModeForQuestion(q: Question): VideoLessonMode {
  if (
    q.questionType === 'sentence_transformation' ||
    q.questionType === 'modal_verb_order' ||
    /viết lại câu|chuyển đổi câu|modal verb/i.test(q.topic || '')
  ) {
    return 'sentence_rewrite';
  }
  return 'word_form';
}

/**
 * Tạo kịch bản Video giảng Word Form (< 60 giây) song ngữ Việt - Anh từ câu hỏi.
 */
export function buildLocalWordFormVideoScript(
  q: Question,
  userAnswer?: string
): VideoLessonScript {
  const std = getStandardAnswerDisplay(q);
  const targetAnswer = std.wordOnly || q.correctAnswer;
  const rootWord = extractRootWord(q);
  const pos = detectWordFormPos(targetAnswer, q.explanationVi || '', q.question || '');
  const completedEn = buildCompletedSentence(q.question, targetAnswer);
  const cleanUser = (userAnswer || '').trim();

  // Extract neighboring clue words around the blank
  const blankMatch = (q.question || '').match(/(\b[A-Za-z']+\s+)?_{2,}(\s+[A-Za-z']+)?/);
  const leftWord = blankMatch?.[1]?.trim() || '';
  const rightWord = blankMatch?.[2]?.trim() || '';
  const surroundHint = [leftWord, '______', rightWord].filter(Boolean).join(' ');

  const annotations: VideoAnnotationItem[] = [
    {
      symbol: pos.posCode,
      meaningVi: `Đây là Word Form dạng ${pos.posLabelVi}`,
      role: 'rule',
    },
    ...(rootWord
      ? [
          {
            symbol: `${rootWord} ➔ ${targetAnswer}`,
            meaningVi: `Biến đổi từ gốc "${rootWord}" sang ${pos.posCode.toLowerCase()} "${targetAnswer}"`,
            role: 'transform' as const,
          },
        ]
      : []),
    ...(surroundHint
      ? [
          {
            symbol: surroundHint,
            meaningVi: pos.clueReasonVi,
            role: 'keep' as const,
          },
        ]
      : []),
  ];

  const userComparisonVi =
    cleanUser && cleanUser.toLowerCase() !== targetAnswer.toLowerCase()
      ? `Bạn vừa điền "${cleanUser}", chưa đúng từ loại hoặc chính tả.`
      : '';

  const scenes: VideoScene[] = [
    {
      id: 'wf-scene-1',
      chapterTitle: '1. Đây là Word Form gì?',
      visualHeadline: `Đây là dạng ${pos.posLabelVi}`,
      visualBody: rootWord
        ? `Từ gốc: ${rootWord}  ➔  Đáp án đúng: "${targetAnswer}"\nLoại từ cần điền: ${pos.posLabelVi}`
        : `Đáp án đúng: "${targetAnswer}" (${pos.posLabelVi})`,
      exampleSentence: stripLeadingPromptTag(q.question),
      highlightTokens: [targetAnswer, rootWord, pos.posCode].filter(Boolean),
      spokenVi: `Chào bạn! Ví dụ này là bài tập Word Form thuộc dạng ${pos.posLabelVi}. ${userComparisonVi} Từ chuẩn cần điền là:`,
      spokenEn: rootWord ? `${rootWord} becomes ${targetAnswer}` : targetAnswer,
      durationSec: 13,
    },
    {
      id: 'wf-scene-2',
      chapterTitle: '2. Dấu hiệu nhận biết vị trí',
      visualHeadline: `Cụm dấu hiệu: "${surroundHint || targetAnswer}"`,
      visualBody: `${pos.clueReasonVi}\nGiải thích cụ thể: ${cleanText(q.explanationVi)}`,
      exampleSentence: stripLeadingPromptTag(q.question),
      highlightTokens: [leftWord, rightWord, targetAnswer].filter(Boolean),
      spokenVi: `Tại sao lại chọn ${pos.posLabelVi}? Hãy nhìn cụm ${surroundHint || 'quanh chỗ trống'}: ${pos.clueReasonVi}`,
      spokenEn: surroundHint.replace('______', targetAnswer) || targetAnswer,
      durationSec: 14,
    },
    {
      id: 'wf-scene-3',
      chapterTitle: '3. Video ví dụ & Nghe Anh – Việt',
      visualHeadline: 'Câu ví dụ hoàn chỉnh (Song ngữ Anh – Việt)',
      visualBody: `Nghe phát âm chuẩn câu tiếng Anh và ghi nhớ ngữ cảnh sử dụng "${targetAnswer}".`,
      exampleSentence: completedEn,
      highlightTokens: [targetAnswer],
      spokenVi: 'Bây giờ mời bạn nghe câu ví dụ hoàn chỉnh bằng tiếng Anh nhé:',
      spokenEn: completedEn,
      durationSec: 15,
    },
    {
      id: 'wf-scene-4',
      chapterTitle: '4. Kinh nghiệm làm nhanh',
      visualHeadline: 'Kinh nghiệm ghi nhớ trong 5 giây',
      visualBody: pos.experienceVi,
      exampleSentence: completedEn,
      highlightTokens: [targetAnswer, rootWord].filter(Boolean),
      spokenVi: `${pos.experienceVi} Chúc bạn áp dụng thật chắc cho bài thi nhé!`,
      spokenEn: targetAnswer,
      durationSec: 12,
    },
  ];

  const clamped = clampScenesDuration(scenes, 56);
  const totalDurationSec = clamped.reduce((sum, s) => sum + s.durationSec, 0);

  return {
    mode: 'word_form',
    maxDurationSec: 58,
    totalDurationSec,
    title: `Video Giảng Word Form: ${pos.posLabelVi} (< 60s)`,
    badgeLabel: pos.posBadge,
    partOfSpeechLabel: pos.posLabelVi,
    rootWord: rootWord || undefined,
    targetAnswer,
    userAnswer: cleanUser || undefined,
    completedExampleEn: completedEn,
    annotations,
    experienceTip: pos.experienceVi,
    gentleVoice: false,
    scenes: clamped,
    source: 'local',
  };
}

/**
 * Tạo kịch bản Video giảng Word Form (< 60s) trực tiếp từ thẻ WordFormEntry trong WordFormHub.
 */
export function buildVideoScriptFromWordFormEntry(entry: WordFormEntry): VideoLessonScript {
  const nounSample = entry.noun.words[0] || entry.baseWord;
  const adjSample = entry.adjective.words[0] || '';
  const verbSample = entry.verb.words[0] || entry.baseWord;
  const advSample = entry.adverb.words[0] || '';

  const annotations: VideoAnnotationItem[] = [
    {
      symbol: `Danh từ (Noun): ${entry.noun.words.join(', ')}`,
      meaningVi: entry.noun.meaningVi || 'Đứng sau a/an/the/each/tính từ hoặc làm chủ ngữ',
      role: 'rule',
    },
    {
      symbol: `Động từ (Verb): ${entry.verb.words.join(', ')}`,
      meaningVi: entry.verb.meaningVi || 'Đứng sau chủ ngữ, sau "to" hoặc modal verb',
      role: 'keep',
    },
    {
      symbol: `Tính từ (Adj): ${entry.adjective.words.join(', ')}`,
      meaningVi: entry.adjective.meaningVi || 'Đứng sau "be" hoặc trước danh từ',
      role: 'transform',
    },
  ];

  const scenes: VideoScene[] = [
    {
      id: 'wf-entry-1',
      chapterTitle: '1. Nhận diện họ Word Form',
      visualHeadline: `Họ từ gốc: "${entry.baseWord.toUpperCase()}" (${entry.vietnameseMeaning})`,
      visualBody: `• Danh từ (Noun): ${entry.noun.words.join(', ')}\n• Động từ (Verb): ${entry.verb.words.join(', ')}\n• Tính từ (Adj): ${entry.adjective.words.join(', ')}${advSample ? `\n• Trạng từ (Adv): ${entry.adverb.words.join(', ')}` : ''}`,
      exampleSentence: entry.sampleSentence,
      highlightTokens: [entry.baseWord, nounSample, adjSample, verbSample].filter(Boolean),
      spokenVi: `Đây là bảng Word Form cho từ gốc ${entry.baseWord}, nghĩa là ${entry.vietnameseMeaning}. Hãy nghe các dạng Danh từ, Động từ và Tính từ:`,
      spokenEn: `${nounSample}. ${verbSample}. ${adjSample || ''}`.trim(),
      durationSec: 15,
    },
    {
      id: 'wf-entry-2',
      chapterTitle: '2. Phân biệt vị trí từ loại',
      visualHeadline: 'Khi nào dùng Noun, Verb, hay Adj?',
      visualBody: `• Cần Danh từ (${nounSample}): sau a/an/the, each, tính từ sở hữu.\n• Cần Động từ (${verbSample}): sau chủ ngữ hoặc "to".\n• Cần Tính từ (${adjSample || '—'}): sau "to be" hoặc trước Danh từ.`,
      exampleSentence: entry.sampleSentence,
      highlightTokens: [nounSample, verbSample, adjSample].filter(Boolean),
      spokenVi: `Mẹo phân biệt nhanh: Dùng danh từ ${nounSample} sau mạo từ hoặc từ chỉ số lượng; dùng động từ ${verbSample} sau chủ ngữ hoặc chữ to.`,
      spokenEn: entry.collocations[0] || nounSample,
      durationSec: 14,
    },
    {
      id: 'wf-entry-3',
      chapterTitle: '3. Ví dụ thực tế song ngữ',
      visualHeadline: 'Câu ví dụ chuẩn ngữ cảnh',
      visualBody: `Cụm hay gặp: ${entry.collocations.join(' • ')}`,
      exampleSentence: entry.sampleSentence,
      highlightTokens: [entry.baseWord, nounSample, adjSample].filter(Boolean),
      spokenVi: 'Mời bạn nghe câu ví dụ mẫu bằng tiếng Anh và xem nghĩa ngữ cảnh trên màn hình:',
      spokenEn: entry.sampleSentence,
      durationSec: 14,
    },
    {
      id: 'wf-entry-4',
      chapterTitle: '4. Kinh nghiệm nhớ lâu',
      visualHeadline: 'Kinh nghiệm luyện thi không sai chính tả',
      visualBody: `Ghi nhớ các cụm cố định: ${entry.collocations.join(', ')}. Luôn kiểm tra số ít/nhiều nếu là danh từ đếm được.`,
      exampleSentence: entry.sampleSentence,
      highlightTokens: [nounSample],
      spokenVi: `Kinh nghiệm thực chiến: hãy học luôn cụm từ đi kèm để làm bài Word Form trong 5 giây. Chúc bạn học tốt!`,
      spokenEn: entry.collocations.slice(0, 2).join(', '),
      durationSec: 12,
    },
  ];

  const clamped = clampScenesDuration(scenes, 56);
  return {
    mode: 'word_form',
    maxDurationSec: 58,
    totalDurationSec: clamped.reduce((s, x) => s + x.durationSec, 0),
    title: `Video Word Form < 60s • ${entry.baseWord.toUpperCase()}`,
    badgeLabel: 'Word Form • Bộ 4 Từ Loại',
    partOfSpeechLabel: 'Danh từ / Động từ / Tính từ / Trạng từ',
    rootWord: entry.baseWord.toUpperCase(),
    targetAnswer: nounSample,
    completedExampleEn: entry.sampleSentence,
    annotations,
    experienceTip: `Học theo cụm từ cố định: ${entry.collocations.join(' • ')}`,
    gentleVoice: false,
    scenes: clamped,
    source: 'local',
  };
}

/**
 * Phân tích chú thích viết lại câu ("hiểu mình chú thích là gì")
 */
function buildRewriteAnnotations(q: Question, targetSentence: string): {
  categoryLabel: string;
  annotations: VideoAnnotationItem[];
  structureFormula: string;
  experienceTip: string;
} {
  const text = `${q.question} ${q.explanationVi} ${targetSentence}`.toLowerCase();

  // Case 1: Modal verbs (must, have to, mustn't, don't have to, should, ought to)
  if (
    q.questionType === 'modal_verb_order' ||
    /(mustn't|don't have to|doesn't have to|ought to|should|have to|must|modal verb|forbidden|not necessary|advisable)/i.test(text)
  ) {
    return {
      categoryLabel: 'Viết lại câu Modal Verb (Động từ khuyết thiếu)',
      structureFormula: 'S + [Modal Verb] + V0 (động từ nguyên thể không "to")',
      annotations: [
        {
          symbol: 'V0 (V-nguyên thể)',
          meaningVi: 'Chú thích V0 nghĩa là động từ giữ nguyên dạng gốc, KHÔNG chia thì, KHÔNG thêm -s/-ed/-ing.',
          role: 'rule',
        },
        {
          symbol: "mustn't vs don't have to",
          meaningVi: "Chú thích: \"mustn't\" là CẤM tuyệt đối (forbidden); còn \"don't/doesn't have to\" là KHÔNG CẦN THIẾT (not necessary).",
          role: 'transform',
        },
        {
          symbol: 'should / ought to',
          meaningVi: 'Chú thích: dùng thay cho "It is advisable / I suggest / had better" — nhớ "ought" luôn phải đi với "to".',
          role: 'transform',
        },
        {
          symbol: 'Thành phần giữ nguyên',
          meaningVi: 'Các cụm danh từ, tân ngữ và trạng ngữ thời gian/nơi chốn ở vế sau giữ nguyên trật tự.',
          role: 'keep',
        },
      ],
      experienceTip:
        'Đọc kỹ câu gốc xem đó là "Bắt buộc (must/have to)", "Cấm (mustn\'t)", "Không cần (don\'t have to)" hay "Lời khuyên (should/ought to)", rồi ghép V0 đằng sau.',
    };
  }

  // Case 2: V-ing vs V-ed participle transformation
  if (/(v-ing|v-ed|participle|interested|interesting|bored|boring|excited|exciting|surprised|surprising|tired|tiring)/i.test(text)) {
    return {
      categoryLabel: 'Viết lại câu Phân từ V-ing / V-ed (Người vs Vật)',
      structureFormula: 'Chủ ngữ Vật/Sự việc ➔ V-ing | Chủ ngữ Người ➔ V-ed + giới từ',
      annotations: [
        {
          symbol: 'V-ing (Chủ động / Vật)',
          meaningVi: 'Chú thích V-ing dùng khi chủ ngữ là SỰ VẬT / TÍNH CHẤT gây ra cảm xúc (VD: The film is interesting).',
          role: 'transform',
        },
        {
          symbol: 'V-ed (Bị tác động / Người)',
          meaningVi: 'Chú thích V-ed dùng khi chủ ngữ là CON NGƯỜI cảm nhận cảm xúc đó (VD: She is interested in...).',
          role: 'transform',
        },
        {
          symbol: '➔ (Mũi tên biến đổi)',
          meaningVi: 'Chú thích mũi tên chỉ cách đảo chủ ngữ từ Vật sang Người (hoặc ngược lại) mà giữ nguyên nghĩa.',
          role: 'rule',
        },
      ],
      experienceTip:
        'Xác định chủ ngữ mới đứng đầu câu là NGƯỜI (chọn V-ed + giới từ in/at/with/about) hay VẬT/SỰ VIỆC (chọn V-ing).',
    };
  }

  // Case 3: Past Simple <-> Present Perfect (started/began + V-ing + in/ago -> have/has + V3/ed + since/for)
  if (/(started|began|since|for|last|ago|have\s+\w+|has\s+\w+|hiện tại hoàn thành|quá khứ đơn)/i.test(text)) {
    return {
      categoryLabel: 'Viết lại câu Quá khứ đơn ➔ Hiện tại hoàn thành',
      structureFormula: 'S + started/began + V-ing + in/ago  ➔  S + have/has + V3/ed + since/for',
      annotations: [
        {
          symbol: 'V3/ed (Quá khứ phân từ)',
          meaningVi: 'Chú thích V3/ed là cột 3 bảng động từ bất quy tắc hoặc thêm -ed sau have/has.',
          role: 'transform',
        },
        {
          symbol: 'ago / in ➔ for / since',
          meaningVi: 'Chú thích đổi mốc thời gian: "... ago" đổi thành "for + khoảng thời gian"; "in + năm" đổi thành "since + năm".',
          role: 'transform',
        },
        {
          symbol: 'Bỏ "started / began"',
          meaningVi: 'Chú thích lược bỏ động từ started/began, lấy động từ chính chia thành V3/ed.',
          role: 'rule',
        },
        {
          symbol: 'Chủ ngữ (S)',
          meaningVi: 'Giữ nguyên chủ ngữ ban đầu để chia "have" (số nhiều/I/you) hoặc "has" (số ít).',
          role: 'keep',
        },
      ],
      experienceTip:
        'Luôn kiểm tra 3 điểm chốt: đổi have/has theo chủ ngữ, chia đúng V3/ed, và đổi chính xác ago->for hoặc in->since!',
    };
  }

  // Case 4: General sentence rewrite / cleft / passive / conditional
  return {
    categoryLabel: 'Viết lại câu Giữ nguyên nghĩa (Sentence Rewrite)',
    structureFormula: 'Câu gốc (Chú thích ý nghĩa)  ➔  Câu viết lại chuẩn cấu trúc',
    annotations: [
      {
        symbol: '[Chú thích trong ngoặc]',
        meaningVi: 'Phần trong ngoặc là từ gợi ý bắt buộc phải xuất hiện hoặc cấu trúc cần áp dụng vào câu mới.',
        role: 'rule',
      },
      {
        symbol: 'Từ khóa biến đổi',
        meaningVi: 'Động từ chính, thì của động từ hoặc liên từ sẽ biến đổi tương ứng để giữ nguyên nghĩa gốc.',
        role: 'transform',
      },
      {
        symbol: 'Thành phần giữ nguyên',
        meaningVi: 'Chủ thể, danh từ chính và ý nghĩa cốt lõi của câu gốc không được làm sai lệch.',
        role: 'keep',
      },
    ],
    experienceTip:
      'Đọc trọn câu gốc để nắm thì (quá khứ/hiện tại) và ý nghĩa trước, giữ nguyên thì tương ứng rồi ráp đúng từ gợi ý.',
  };
}

/**
 * Tạo kịch bản Video giảng Viết Lại Câu (< 90 giây) giải thích rõ chú thích, giọng nhẹ nhàng & tương thích.
 */
export function buildLocalSentenceRewriteVideoScript(
  q: Question,
  userAnswer?: string
): VideoLessonScript {
  const std = getStandardAnswerDisplay(q);
  const targetSentence = std.wordOnly || q.expectedTextAnswer || q.correctAnswer;
  const cleanUser = (userAnswer || '').trim();
  const originalPrompt = stripLeadingPromptTag(q.question);
  const info = buildRewriteAnnotations(q, targetSentence);

  const diagVi =
    cleanUser && cleanUser.toLowerCase() !== targetSentence.toLowerCase()
      ? `Câu bạn vừa viết là "${cleanUser}", có chỗ biến đổi chưa khớp công thức chuẩn.`
      : 'Hãy cùng xem từng bước chuyển câu nhẹ nhàng để nắm chắc cấu trúc nhé.';

  const scenes: VideoScene[] = [
    {
      id: 'rw-scene-1',
      chapterTitle: '1. Hiểu các chú thích là gì?',
      visualHeadline: 'Giải mã chú thích trong đề viết câu',
      visualBody: info.annotations
        .slice(0, 3)
        .map((a) => `• ${a.symbol}: ${a.meaningVi}`)
        .join('\n'),
      exampleSentence: originalPrompt,
      highlightTokens: info.annotations.map((a) => a.symbol),
      spokenVi: `Chào bạn, mình cùng xem chậm rãi bài viết câu này nhé. Trước hết, hãy hiểu các chú thích trong công thức: ${info.annotations[0]?.meaningVi || ''} ${info.annotations[1]?.meaningVi || ''}`,
      spokenEn: '',
      durationSec: 18,
    },
    {
      id: 'rw-scene-2',
      chapterTitle: '2. Công thức chuyển câu từng bước',
      visualHeadline: info.structureFormula,
      visualBody: `${diagVi}\nGiải thích ngữ pháp: ${cleanText(q.explanationVi)}`,
      exampleSentence: originalPrompt,
      highlightTokens: ['V0', 'V3/ed', 'V-ing', 'V-ed', 'since', 'for', "mustn't", "don't have to"],
      spokenVi: `Bây giờ ta áp dụng công thức: ${cleanText(q.explanationVi)}. Chú ý giữ nguyên phần chủ thể và chỉ biến đổi cụm từ khóa chính.`,
      spokenEn: '',
      durationSec: 18,
    },
    {
      id: 'rw-scene-3',
      chapterTitle: '3. So sánh Câu gốc ➔ Câu chuẩn',
      visualHeadline: 'Câu viết lại hoàn chỉnh',
      visualBody: `Câu gốc: ${originalPrompt}\n➔ Đáp án chuẩn: ${targetSentence}`,
      exampleSentence: targetSentence,
      highlightTokens: [targetSentence],
      spokenVi: 'Mời bạn nghe chậm câu viết lại hoàn chỉnh bằng tiếng Anh nhé:',
      spokenEn: targetSentence,
      durationSec: 18,
    },
    {
      id: 'rw-scene-4',
      chapterTitle: '4. Kinh nghiệm viết câu không mất điểm',
      visualHeadline: 'Mẹo kiểm tra trước khi nộp bài',
      visualBody: info.experienceTip,
      exampleSentence: targetSentence,
      highlightTokens: [targetSentence],
      spokenVi: `Kinh nghiệm nhẹ nhàng dành cho bạn: ${info.experienceTip} Chúc bạn làm lại câu này thật chính xác!`,
      spokenEn: targetSentence,
      durationSec: 16,
    },
  ];

  const clamped = clampScenesDuration(scenes, 86);
  const totalDurationSec = clamped.reduce((s, x) => s + x.durationSec, 0);

  return {
    mode: 'sentence_rewrite',
    maxDurationSec: 88,
    totalDurationSec,
    title: `Video Viết Câu & Chú Thích (< 90s)`,
    badgeLabel: info.categoryLabel,
    partOfSpeechLabel: info.structureFormula,
    targetAnswer: targetSentence,
    userAnswer: cleanUser || undefined,
    completedExampleEn: targetSentence,
    annotations: info.annotations,
    experienceTip: info.experienceTip,
    gentleVoice: true,
    scenes: clamped,
    source: 'local',
  };
}

/**
 * Tạo kịch bản Video giảng Viết Câu (< 90s) từ thẻ GrammarRule trong GrammarHub.
 */
export function buildVideoScriptFromGrammarRule(
  rule: {
    unit: number;
    title: string;
    formula: string;
    usageVi: string;
    signalsVi: string;
    exampleEn: string;
    exampleVi: string;
    examTrapVi: string;
  },
  grade: number
): VideoLessonScript {
  const annotations: VideoAnnotationItem[] = [
    {
      symbol: 'Công thức (Formula)',
      meaningVi: rule.formula,
      role: 'rule',
    },
    {
      symbol: 'Dấu hiệu nhận biết',
      meaningVi: cleanText(rule.signalsVi),
      role: 'transform',
    },
    {
      symbol: 'Bẫy đề thi cần tránh',
      meaningVi: cleanText(rule.examTrapVi),
      role: 'keep',
    },
  ];

  const cleanExample = cleanText(rule.exampleEn).replace(/\([^)]*\)\s*$/g, '').trim();

  const scenes: VideoScene[] = [
    {
      id: 'gr-1',
      chapterTitle: '1. Hiểu chú thích công thức',
      visualHeadline: `Unit ${rule.unit} (Lớp ${grade}): ${rule.title}`,
      visualBody: `Công thức chuẩn: ${rule.formula}\nChú thích các ký hiệu: S là Chủ ngữ, V là Động từ (V0 nguyên thể, V2/ed quá khứ, V3/ed phân từ hai).`,
      exampleSentence: cleanExample,
      highlightTokens: ['V-ing', 'V-ed', 'V3/ed', 'V0', 'should', 'must', 'have to'],
      spokenVi: `Chào bạn, cùng học nhẹ nhàng chuyên đề Unit ${rule.unit}: ${rule.title}. Trong công thức ${cleanText(rule.formula)}, các ký hiệu chú thích cho biết cách chia động từ phù hợp với chủ ngữ.`,
      spokenEn: '',
      durationSec: 20,
    },
    {
      id: 'gr-2',
      chapterTitle: '2. Cách dùng & Dấu hiệu viết câu',
      visualHeadline: 'Dấu hiệu nhận biết khi viết lại câu',
      visualBody: `${cleanText(rule.usageVi)}\nDấu hiệu: ${cleanText(rule.signalsVi)}`,
      exampleSentence: cleanExample,
      highlightTokens: [],
      spokenVi: `Khi gặp bài tập viết lại câu hoặc trắc nghiệm, bạn tìm ngay các dấu hiệu sau: ${cleanText(rule.signalsVi)}.`,
      spokenEn: '',
      durationSec: 20,
    },
    {
      id: 'gr-3',
      chapterTitle: '3. Ví dụ song ngữ Anh – Việt',
      visualHeadline: 'Nghe mẫu câu tiếng Anh chuẩn',
      visualBody: `Nghĩa tiếng Việt: ${cleanText(rule.exampleVi)}`,
      exampleSentence: cleanExample,
      highlightTokens: [cleanExample],
      spokenVi: `Hãy nghe ví dụ minh họa nhẹ nhàng bằng tiếng Anh: ${cleanText(rule.exampleVi)}`,
      spokenEn: cleanExample,
      durationSec: 20,
    },
    {
      id: 'gr-4',
      chapterTitle: '4. Kinh nghiệm tránh bẫy',
      visualHeadline: 'Lưu ý quan trọng không bị trừ điểm',
      visualBody: cleanText(rule.examTrapVi),
      exampleSentence: cleanExample,
      highlightTokens: [],
      spokenVi: `Kinh nghiệm cuối cùng dành cho bạn: ${cleanText(rule.examTrapVi)}`,
      spokenEn: cleanExample,
      durationSec: 16,
    },
  ];

  const clamped = clampScenesDuration(scenes, 86);
  return {
    mode: 'sentence_rewrite',
    maxDurationSec: 88,
    totalDurationSec: clamped.reduce((s, x) => s + x.durationSec, 0),
    title: `Video Giảng Ngữ Pháp & Viết Câu Unit ${rule.unit} (< 90s)`,
    badgeLabel: `Lớp ${grade} • Unit ${rule.unit}`,
    partOfSpeechLabel: rule.formula,
    targetAnswer: cleanExample,
    completedExampleEn: cleanExample,
    annotations,
    experienceTip: cleanText(rule.examTrapVi),
    gentleVoice: true,
    scenes: clamped,
    source: 'local',
  };
}

/**
 * Thử làm giàu kịch bản video bằng Gemini trên server (tối đa 5 giây);
 * luôn trả về script chuẩn xác và tôn trọng giới hạn thời lượng <60s / <90s.
 */
export async function enhanceVideoScriptWithAI(
  localScript: VideoLessonScript,
  q: Question
): Promise<VideoLessonScript> {
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5500);
    const response = await fetch('/api/explain-video-script', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        mode: localScript.mode,
        question: q.question,
        correctAnswer: localScript.targetAnswer,
        userAnswer: localScript.userAnswer || '',
        rootWord: localScript.rootWord || '',
        topic: `${q.topic} (Unit ${q.unit})`,
        referenceExplanation: q.explanationVi || '',
        grade: q.grade || 11,
      }),
    });
    window.clearTimeout(timer);

    if (!response.ok) return localScript;
    const data = await response.json();
    const aiScript = data?.script;
    if (!aiScript || !Array.isArray(aiScript.scenes) || aiScript.scenes.length < 3) {
      return localScript;
    }

    const mappedScenes: VideoScene[] = aiScript.scenes.map((sc: any, idx: number) => ({
      id: `ai-scene-${idx + 1}`,
      chapterTitle: cleanText(sc.chapterTitle) || `Phần ${idx + 1}`,
      visualHeadline: cleanText(sc.visualHeadline) || localScript.title,
      visualBody: cleanText(sc.visualBody) || '',
      exampleSentence: localScript.completedExampleEn,
      highlightTokens: Array.isArray(sc.highlightTokens) ? sc.highlightTokens.map(String) : [],
      spokenVi: cleanText(sc.spokenVi) || '',
      spokenEn: cleanText(sc.spokenEn) || '',
      durationSec: Math.max(7, Math.min(24, Number(sc.durationSec) || 14)),
    }));

    const cap = localScript.mode === 'word_form' ? 56 : 86;
    const clamped = clampScenesDuration(mappedScenes, cap);

    return {
      ...localScript,
      title: cleanText(aiScript.title) || localScript.title,
      badgeLabel: cleanText(aiScript.badgeLabel) || localScript.badgeLabel,
      partOfSpeechLabel: cleanText(aiScript.partOfSpeechLabel) || localScript.partOfSpeechLabel,
      annotations:
        Array.isArray(aiScript.annotations) && aiScript.annotations.length > 0
          ? aiScript.annotations.map((a: any) => ({
              symbol: cleanText(a.symbol),
              meaningVi: cleanText(a.meaningVi),
              role: a.role === 'keep' || a.role === 'transform' ? a.role : 'rule',
            }))
          : localScript.annotations,
      experienceTip: cleanText(aiScript.experienceTip) || localScript.experienceTip,
      scenes: clamped,
      totalDurationSec: clamped.reduce((s, x) => s + x.durationSec, 0),
      source: 'ai',
    };
  } catch {
    return localScript;
  }
}

/**
 * Phát âm song ngữ tuần tự (Người Việt hỗ trợ giảng Tiếng Việt -> Giáo viên Tiếng Anh đọc mẫu)
 * sử dụng /api/tts + giọng thiết bị tương thích, không bao giờ đọc tiếng Việt bằng giọng tiếng Anh.
 */
export function speakBilingualScene(options: {
  viText?: string;
  enText?: string;
  gentle: boolean;
  speedMultiplier?: number;
  viSpeed?: number;
  enSpeed?: number;
  viPersonaId?: string;
  enPersonaId?: string;
  onSpeakingLang?: (lang: 'vi' | 'en' | null, speakerName?: string) => void;
}): () => void {
  const {
    viText,
    enText,
    gentle,
    speedMultiplier = 1,
    viSpeed,
    enSpeed,
    viPersonaId,
    enPersonaId,
    onSpeakingLang,
  } = options;

  const cleanVi = cleanText(viText)
    .replace(/\s*(?:->|➔|=>|→)\s*/g, ' thành ')
    .replace(/V3\/ed/gi, 'V3 hoặc V-ed')
    .replace(/V0/gi, 'động từ nguyên thể')
    .replace(/V-ing/gi, 'V-ing')
    .replace(/V-ed/gi, 'V-ed');
  const cleanEn = cleanText(enText);

  return playBilingualVoiceSequence({
    viText: cleanVi,
    enText: cleanEn,
    viPersonaId,
    enPersonaId,
    gentle,
    speedMultiplier,
    viSpeed,
    enSpeed,
    onSpeakingState: (info) => onSpeakingLang?.(info.lang, info.speakerName),
  });
}

/**
 * Lấy danh sách 8 câu Word Form tiêu biểu của bộ đề K1183 (Unit 4 ASEAN & K1173)
 * kèm câu ví dụ thực tế để giảng trọn vẹn trong vòng <= 120 giây.
 */
export function getK1183EightWordFormQuestions(): Question[] {
  const coreFive = K1183_EXAM_QUESTIONS.filter((q) => q.questionType === 'word_form').slice(0, 5);
  const extraThree = K1883_EXTRA_POOL_QUESTIONS.filter(
    (q) => q.questionType === 'word_form' && ['k1883-wf-ext-2', 'k1883-wf-ext-4', 'k1883-wf-ext-5'].includes(q.id)
  );
  const combined = [...coreFive, ...extraThree];
  if (combined.length >= 8) return combined.slice(0, 8);
  const more = K1883_EXTRA_POOL_QUESTIONS.filter(
    (q) => q.questionType === 'word_form' && !combined.some((c) => c.id === q.id)
  );
  return [...combined, ...more].slice(0, 8);
}

const K1183_EXTRA_EXAMPLES_MAP: Record<string, string> = {
  applicant: 'Each applicant should prepare a portfolio before the ASEAN interview.',
  contribution: 'Every small contribution makes our school community stronger.',
  voluntarily: 'Young doctors worked voluntarily in remote villages last summer.',
  promotion: 'ASEAN prioritizes the promotion of peace and cultural diversity.',
  unqualified: 'Without digital skills, candidates may feel unqualified for the modern workplace.',
  contributor: 'Technology has become a major contributor to green education.',
  qualification: 'An English certificate is an important qualification for exchange students.',
  participation: 'Active participation in class discussions boosts your confidence quickly.',
  application: 'Please submit your scholarship application online before Friday.',
  voluntary: 'Students take part in voluntary clean-up activities every weekend.',
};

/**
 * Tạo bài giảng Video & Giọng nói song ngữ trọn bộ Word Form 8 câu của K1183
 * Nghe giảng hết toàn bộ 8 câu + giải thích loại từ + câu ví dụ trong <= 120 giây (tổng 112 giây).
 */
export function buildK1183WordForm8QuestionsLectureScript(customQuestions?: Question[]): VideoLessonScript {
  const eightQs =
    customQuestions && customQuestions.length >= 8
      ? customQuestions.slice(0, 8)
      : getK1183EightWordFormQuestions();

  const scenes: VideoScene[] = eightQs.map((q, idx) => {
    const std = getStandardAnswerDisplay(q);
    const targetAnswer = std.wordOnly || q.expectedTextAnswer || q.correctAnswer;
    const rootWord = extractRootWord(q) || targetAnswer.toUpperCase();
    const pos = detectWordFormPos(targetAnswer, q.explanationVi || '', q.question || '');
    const filledQuestion = buildCompletedSentence(q.question, targetAnswer);
    const extraExample = K1183_EXTRA_EXAMPLES_MAP[targetAnswer.toLowerCase()] || filledQuestion;

    return {
      id: `k1183-8wf-${idx + 1}`,
      chapterTitle: `Câu ${idx + 1}/8: ${rootWord} ➔ ${targetAnswer}`,
      visualHeadline: `Câu ${idx + 1}: ${pos.posLabelVi} — "${targetAnswer}"`,
      visualBody: `• Mẹo vị trí: ${pos.clueReasonVi}\n• Giải thích đề K1183: ${cleanText(q.explanationVi)}\n• Câu ví dụ thêm: ${extraExample}`,
      exampleSentence: filledQuestion,
      highlightTokens: [targetAnswer, rootWord, pos.posCode].filter(Boolean),
      spokenVi: `Câu ${idx + 1}: từ gốc ${rootWord} đổi sang ${pos.posLabelVi} là ${targetAnswer}. ${pos.clueReasonVi} Câu ví dụ tiếng Anh:`,
      spokenEn: `${targetAnswer}. ${extraExample}`,
      durationSec: 14,
    };
  });

  const clamped = clampScenesDuration(scenes, 116);
  const totalDurationSec = clamped.reduce((s, x) => s + x.durationSec, 0);

  const annotations: VideoAnnotationItem[] = eightQs.map((q, idx) => {
    const std = getStandardAnswerDisplay(q);
    const targetAnswer = std.wordOnly || q.expectedTextAnswer || q.correctAnswer;
    const rootWord = extractRootWord(q) || targetAnswer.toUpperCase();
    const pos = detectWordFormPos(targetAnswer, q.explanationVi || '', q.question || '');
    const extraExample = K1183_EXTRA_EXAMPLES_MAP[targetAnswer.toLowerCase()] || buildCompletedSentence(q.question, targetAnswer);
    return {
      symbol: `Câu ${idx + 1}: ${rootWord} ➔ ${targetAnswer} (${pos.posCode})`,
      meaningVi: `${cleanText(q.explanationVi)} | Ví dụ: "${extraExample}"`,
      role: idx % 2 === 0 ? 'transform' : 'rule',
    };
  });

  return {
    mode: 'word_form_120s',
    maxDurationSec: 120,
    totalDurationSec,
    title: 'Bài Giảng Trọn Bộ 8 Câu Word Form K1183 (≤ 120 Giây + Câu Ví Dụ)',
    badgeLabel: 'K1183 • 8 Câu Word Form & Ví Dụ (≤ 120s)',
    partOfSpeechLabel: '8 Dạng Word Form Trọng Tâm K1183 (Noun / Adj / Adv)',
    rootWord: 'K1183 UNIT 4',
    targetAnswer: eightQs.map((q) => getStandardAnswerDisplay(q).wordOnly || q.correctAnswer).join(', '),
    completedExampleEn:
      K1183_EXTRA_EXAMPLES_MAP[
        (getStandardAnswerDisplay(eightQs[0]).wordOnly || eightQs[0].correctAnswer).toLowerCase()
      ] || buildCompletedSentence(eightQs[0].question, eightQs[0].correctAnswer),
    annotations,
    experienceTip:
      'Nghe trọn vẹn 8 câu trong 112 giây (tối đa 120s): luôn nhìn từ đứng ngay trước chỗ trống (each/a/an/the/their → Danh từ; is/become + ___ → Tính từ; động từ thường + ___ → Trạng từ -ly) rồi nhẩm lại câu ví dụ mẫu.',
    gentleVoice: false,
    scenes: clamped,
    source: 'local',
  };
}

/**
 * Video bài giảng < 60 giây: Tìm Nhấn Âm (Word Stress), Phát Âm & Số Nhiều -s / -es (/s/, /z/, /ɪz/)
 */
export function buildStressPronunciationPlural60sVideoScript(): VideoLessonScript {
  const rawScenes: VideoScene[] = [
    {
      id: 'st-pl-1',
      chapterTitle: '1. Nhấn âm đuôi -ic / -ity / -tion',
      visualHeadline: 'Đuôi -ic, -ity, -tion -> Nhấn NGAY TRƯỚC nó!',
      visualBody:
        '• Đuôi -ic: ETHnic (âm 1)\n• Đuôi -ity: ethNIcity (âm 2), comMUnity (âm 2)\n• Đuôi -tion: popuLAtion (âm 3)\n• Đuôi -ate (3 âm tiết): POpulate (âm 1)',
      exampleSentence: 'ethnic (1) -> ethnicity (2) | populate (1) -> population (3)',
      highlightTokens: ['ethnic', 'ethnicity', 'community', 'population'],
      spokenVi:
        'Mẹo tìm nhấn âm dưới sáu mươi giây: các từ có đuôi i-cờ, i-tì và sần luôn nhấn vào âm tiết đứng ngay trước nó, ví dụ ethnic nhấn một, ethnicity và community nhấn hai, population nhấn ba.',
      spokenEn: 'ethnic, ethnicity, community, populate, population.',
      durationSec: 15,
    },
    {
      id: 'st-pl-2',
      chapterTitle: '2. Nhấn âm từ 2 âm tiết (N/Adj vs V)',
      visualHeadline: 'Danh từ & Tính từ nhấn 1 • Động từ nhấn 2',
      visualBody:
        '• Danh từ / Tính từ: CULture (1), COMmune (1), VILlage (1), HARvest (1)\n• Động từ 2 âm tiết: reLAX (2), deTEST (2), transLATE (2), comBINE (2)\n• Đuôi -esque / -oo: pictuRESQUE (3), bamBOO (2)',
      exampleSentence: 'culture (1) / commune (1) vs relax (2) / translate (2)',
      highlightTokens: ['culture', 'commune', 'relax', 'translate'],
      spokenVi:
        'Với từ hai âm tiết: danh từ và tính từ thường nhấn âm một như culture, commune; còn động từ thường nhấn âm hai như relax, detest, translate.',
      spokenEn: 'culture, commune, relax, translate, picturesque.',
      durationSec: 13,
    },
    {
      id: 'st-pl-3',
      chapterTitle: '3. Số nhiều -s / -es đọc /s/ và /ɪz/',
      visualHeadline: 'Mẹo /s/ (Thời Phong Kiến Phương Tây) & âm xuýt /ɪz/',
      visualBody:
        '• /s/ sau âm vô thanh /p, t, k, f, θ/: books, populates, stops, roofs\n• /ɪz/ sau âm xuýt (-s, -ss, -x, -sh, -ch, -ge): watches, languages, villages, dishes\n• BẪY QUAN TRỌNG: houses đọc là /ˈhaʊzɪz/ (/ɪz/)!',
      exampleSentence: 'populates /s/ • books /s/ vs houses /ɪz/ • languages /ɪz/',
      highlightTokens: ['populates', 'books', 'houses', 'languages'],
      spokenVi:
        'Sang phát âm số nhiều ép và e-ét: đọc là sờ sau các âm pờ, tờ, cờ, phờ, thờ như books, populates. Đọc là i-zờ sau âm xuýt như watches, languages và bẫy đặc biệt chữ houses cũng đọc i-zờ.',
      spokenEn: 'books, populates, watches, languages, houses.',
      durationSec: 15,
    },
    {
      id: 'st-pl-4',
      chapterTitle: '4. Số nhiều đọc /z/ & Thực hành ngay',
      visualHeadline: 'Còn lại âm hữu thanh & nguyên âm đọc là /z/',
      visualBody:
        '• /z/ (còn lại): communes /z/, cultures /z/, ethnicities /z/, plays /z/\n• Công thức kiểm tra nhanh: Bỏ -s/-es -> Xem âm cuối của từ gốc rồi chốt /s/, /ɪz/ hay /z/!',
      exampleSentence: 'communes /z/, cultures /z/, ethnicities /z/ vs populates /s/',
      highlightTokens: ['communes', 'cultures', 'ethnicities', 'populates'],
      spokenVi:
        'Các âm hữu thanh còn lại đọc là zờ như communes, cultures, ethnicities. Bấm làm đề ngẫu nhiên ngay để luyện phản xạ nhé!',
      spokenEn: 'communes, cultures, ethnicities.',
      durationSec: 12,
    },
  ];

  const scenes = clampScenesDuration(rawScenes, 58);
  const totalDurationSec = scenes.reduce((s, x) => s + x.durationSec, 0);

  return {
    mode: 'stress_plural_60s',
    maxDurationSec: 59,
    totalDurationSec,
    title: 'Tìm Nhấn Âm, Phát Âm & Số Nhiều -s / -es (≤ 60 Giây)',
    badgeLabel: 'Nhấn Âm • Phát Âm • Số Nhiều -s/-es (≤ 60s)',
    partOfSpeechLabel: 'Word Stress & Plural -s/-es (/s/, /z/, /ɪz/)',
    rootWord: 'STRESS & -S/-ES',
    targetAnswer: 'commune(1) • communal(2) • ethnic(1) • ethnicity(2) • houses(/ɪz/)',
    completedExampleEn: 'populates (/s/) vs communes, cultures, ethnicities (/z/) vs houses (/ɪz/).',
    annotations: [
      {
        symbol: 'Nhấn âm -ic / -ity / -tion',
        meaningVi: 'Luôn nhấn ngay trước các đuôi này: ethnic (1), ethnicity (2), community (2), population (3).',
        role: 'rule',
      },
      {
        symbol: 'Số nhiều /s/ (Vô thanh)',
        meaningVi: 'Sau /p, t, k, f, θ/: books, laptops, populates, stops, roofs.',
        role: 'transform',
      },
      {
        symbol: 'Số nhiều /ɪz/ & Bẫy houses',
        meaningVi: 'Sau -s, -ss, -x, -sh, -ch, -ge, -ce: watches, languages, villages, và houses /ˈhaʊzɪz/.',
        role: 'transform',
      },
      {
        symbol: 'Số nhiều /z/ (Hữu thanh)',
        meaningVi: 'Các âm hữu thanh & nguyên âm còn lại: communes, cultures, ethnicities, plays.',
        role: 'keep',
      },
    ],
    experienceTip:
      'Ghi nhớ 3 chữ "houses (/ɪz/) - populates (/s/) - cultures (/z/)" là bạn xử lý được tới 80% câu phát âm số nhiều Lớp 8 trong đề thi!',
    gentleVoice: false,
    scenes,
    source: 'local',
  };
}

/**
 * Video bài giảng < 60 giây: Dạy Cách Học Với AI Như Thế Nào Cho Hiệu Quả (Lớp 8)
 */
export function buildHowToLearnWithAI60sVideoScript(): VideoLessonScript {
  const rawScenes: VideoScene[] = [
    {
      id: 'ai-60s-1',
      chapterTitle: 'Bước 1 (15s): Đừng chỉ hỏi đáp án',
      visualHeadline: 'Hỏi AI "TẠI SAO" & "LOẠI TỪ GÌ" thay vì chép đáp án!',
      visualBody:
        '• Sai lầm hay gặp: Nhờ AI giải hộ cả bài rồi chép vào vở -> Gặp đề mới vẫn quên.\n• Cách đúng: Hỏi AI "Trước chỗ trống là từ gì? Cần Danh, Động, Tính hay Trạng từ?"',
      exampleSentence: 'Prompt: "Chỗ trống sau rich cần từ loại gì của CULTURE?" -> Tính từ: cultural',
      highlightTokens: ['CULTURE', 'cultural', 'Prompt'],
      spokenVi:
        'Cách học cùng AI dưới sáu mươi giây: Bước một, đừng bảo AI đưa đáp án suông. Hãy hỏi: trước chỗ trống là từ gì và cần danh, động, tính hay trạng từ để hiểu quy luật.',
      spokenEn: 'Ask why: rich cultural diversity needs an adjective.',
      durationSec: 14,
    },
    {
      id: 'ai-60s-2',
      chapterTitle: 'Bước 2 (15s): Gom 4 từ gốc theo bảng',
      visualHeadline: 'Bảo AI lập bảng 4 dạng N - V - Adj - Adv & Nhấn âm',
      visualBody:
        '• Gõ prompt mẫu: "Tách 4 từ loại, phiên âm nhấn âm và số nhiều -s/-es của commune, culture, ethnicity, populate."\n• Chỉ 5 giây, bạn có đủ cả họ từ + câu ví dụ ngắn để nhẩm theo.',
      exampleSentence: 'commune -> communal (adj) / community (n) | ethnic -> ethnicity',
      highlightTokens: ['commune', 'communal', 'ethnicity', 'populate'],
      spokenVi:
        'Bước hai, nhờ AI tách nhanh bốn họ từ trọng tâm như commune, culture, ethnicity, populate kèm trọng âm và phát âm số nhiều ép, e-ét chỉ trong một bảng gọn.',
      spokenEn: 'commune, communal, community, cultural, ethnicity, population.',
      durationSec: 15,
    },
    {
      id: 'ai-60s-3',
      chapterTitle: 'Bước 3 (15s): Trộn đề Word & tự test ngẫu nhiên',
      visualHeadline: 'Dùng nút Bốc Đề Ngẫu Nhiên + Xem Bản Word A4',
      visualBody:
        '• Bật tab Bản Word (.doc) -> Lọc Unit 1, 2, 6, 10 hoặc Nhấn âm / -s/-es.\n• Bấm "Làm Đề Ngẫu Nhiên Này Ngay" hoặc in Bản Word ra giấy làm trong 15 phút.',
      exampleSentence: 'Lọc Unit 1, 2, 6, 10 -> Chọn 15 câu ngẫu nhiên -> Làm bài hoặc Tải .doc',
      highlightTokens: ['Bản Word', 'Ngẫu nhiên', 'Unit 1,2,6,10'],
      spokenVi:
        'Bước ba, vào ngay mục Bản Word trên web, lọc đúng Unit một, hai, sáu, mười hoặc nhấn âm, số nhiều rồi bấm bốc ngẫu nhiên để tự làm hoặc xuất Word in giấy.',
      spokenEn: 'Practice with randomized quizzes and printable Word sheets.',
      durationSec: 14,
    },
    {
      id: 'ai-60s-4',
      chapterTitle: 'Bước 4 (12s): Sửa ngay lỗi sai với AI',
      visualHeadline: 'Nộp bài xong -> Bấm "Làm lại chỉ chỗ sai" ≤ 60s',
      visualBody:
        '• Chỉ ôn đúng những câu mình vừa sai -> Tiết kiệm 70% thời gian.\n• Nghe giọng Việt + Anh giải thích lại để nhớ vĩnh viễn.',
      exampleSentence: '1 câu hỏi đúng + 1 đề ngẫu nhiên + sửa chỉ chỗ sai = Điểm 9–10!',
      highlightTokens: ['Chỉ chỗ sai', '≤ 60s'],
      spokenVi:
        'Cuối cùng, sau khi chấm điểm hãy bấm làm lại chỉ chỗ sai. Chỉ cần một phút mỗi ngày học cùng AI đúng cách, bạn sẽ nắm chắc toàn bộ kiến thức Lớp tám!',
      spokenEn: 'Learn smarter with AI in under sixty seconds!',
      durationSec: 13,
    },
  ];

  const scenes = clampScenesDuration(rawScenes, 58);
  const totalDurationSec = scenes.reduce((s, x) => s + x.durationSec, 0);

  return {
    mode: 'how_to_learn_ai_60s',
    maxDurationSec: 59,
    totalDurationSec,
    title: 'Dạy Cách Học AI Như Thế Nào Cho Hiệu Quả (≤ 60 Giây)',
    badgeLabel: 'Hướng Dẫn Học Với AI (≤ 60s)',
    partOfSpeechLabel: 'Phương pháp Học Thông Minh Với AI (3 Bước)',
    rootWord: 'HỌC AI ≤ 60s',
    targetAnswer: 'Hỏi từ loại -> Lập bảng N/V/Adj/Adv -> Làm đề ngẫu nhiên -> Sửa lỗi sai',
    completedExampleEn: 'Prompt: Explain word form, word stress, and plural -s/-es for "ethnicity".',
    annotations: [
      {
        symbol: '1. Hỏi Quy Luật (Không chép suông)',
        meaningVi: 'Hỏi AI dấu hiệu trước/sau chỗ trống (sau tính từ -> Noun; bổ nghĩa động từ -> Adv) để gặp câu mới vẫn làm được.',
        role: 'rule',
      },
      {
        symbol: '2. Gom Họ Từ + Trọng Âm + /s,z,ɪz/',
        meaningVi: 'Yêu cầu AI liệt kê gọn 4 dạng từ kèm IPA nhấn âm & đuôi -s/-es (commune, culture, ethnicity, populate).',
        role: 'transform',
      },
      {
        symbol: '3. Làm Đề Ngẫu Nhiên & Sửa Chỗ Sai',
        meaningVi: 'Bốc đề ngẫu nhiên trong mục Bản Word để làm bài rồi dùng chức năng "Làm lại chỉ chỗ sai" chốt kiến thức.',
        role: 'keep',
      },
    ],
    experienceTip:
      'Câu thần chú học AI dưới 60s: Đọc đề -> Tự đoán loại từ -> Dùng AI kiểm chứng quy luật -> Bốc 10 câu ngẫu nhiên kiểm tra lại ngay!',
    gentleVoice: false,
    scenes,
    source: 'local',
  };
}

/**
 * Video Bảng Trắng AI Sửa Lỗi Sai: thời lượng tỷ lệ theo số lỗi (≤ 30s / 1 lỗi, tổng ≤ 30s × số lỗi).
 * Gạch chân chỗ sai và khoanh tròn từ khóa / đáp án chuẩn giống giảng viên viết bảng.
 */
export function buildMistakesWhiteboardVideoScript(
  wrongQuestions: Question[],
  answers: Record<string, string>
): VideoLessonScript {
  const safeWrong = wrongQuestions.length > 0 ? wrongQuestions : [];
  const errorCount = Math.max(1, safeWrong.length);
  // Strict cap: <= 30s per error (18s–25s per mistake depending on count)
  const perErrorSec =
    safeWrong.length <= 4 ? 25 : safeWrong.length <= 8 ? 22 : Math.max(12, Math.min(20, Math.floor(240 / safeWrong.length)));

  const extractWhiteboardClue = (q: Question, stdAns: string): string => {
    const qText = cleanText(q.question);
    const signalMatch = qText.match(
      /\b(since|for|yesterday|last\s+\w+|ago|now|at the moment|next\s+\w+|every\s+\w+|much|many|a few|a little|some|any|a lot of|must|mustn't|have to|should|ought to|how many|how much)\b/i
    );
    if (signalMatch) return signalMatch[0];
    const root = extractRootWord(q);
    if (root) return `Từ gốc: ${root}`;
    const aroundBlank = qText.match(/(\b[A-Za-z']+\s+)?_{2,}(\s+[A-Za-z']+)?/);
    if (aroundBlank?.[0]) return aroundBlank[0].trim();
    return stdAns;
  };

  const scenes: VideoScene[] =
    safeWrong.length === 0
      ? [
          {
            id: 'wb-perfect',
            chapterTitle: 'Không có lỗi sai!',
            visualHeadline: 'Xuất sắc! Bạn đúng 100% bài thi này',
            visualBody: 'Bảng trắng ghi nhận 0 lỗi cần sửa. Tiếp tục thử đề K1190.5927 mới để giữ phong độ nhé!',
            exampleSentence: 'Score: 10/10 — Zero mistakes!',
            highlightTokens: ['10/10'],
            spokenVi: 'Chúc mừng bạn không mắc lỗi nào trong bài thi này.',
            spokenEn: 'Excellent job, zero mistakes!',
            durationSec: 12,
            whiteboardWrongText: 'Không có lỗi sai',
            whiteboardCircleText: '100% Chuẩn xác',
            whiteboardCorrectText: 'Giữ vững phong độ!',
          },
        ]
      : safeWrong.map((q, idx) => {
          const std = getStandardAnswerDisplay(q);
          const targetAns = std.wordOnly || q.correctAnswer;
          const userRaw = (answers[q.id] || '').trim();
          const wrongDisplay = userRaw ? `Lỗi bạn điền: "${userRaw}"` : 'Lỗi: Chưa điền đáp án';
          const clueToken = extractWhiteboardClue(q, targetAns);
          const shortPrompt = stripLeadingPromptTag(q.question).slice(0, 125);
          const shortExpl = cleanText(q.explanationVi || q.topic || 'Chú ý dấu hiệu từ loại, thì hoặc lượng từ trong câu.');
          const completed = buildCompletedSentence(q.question, targetAns);

          return {
            id: `wb-err-${idx + 1}`,
            chapterTitle: `Lỗi ${idx + 1}/${safeWrong.length} (≤30s)`,
            visualHeadline: `Sửa câu sai #${idx + 1}: Gạch chân lỗi & Khoanh tròn dấu hiệu`,
            visualBody: `Đề bài: ${shortPrompt}\n• Quy tắc giảng viên: ${shortExpl.slice(0, 150)}`,
            exampleSentence: completed,
            highlightTokens: [targetAns, clueToken].filter(Boolean),
            spokenVi: `Lỗi số ${idx + 1}: ${
              userRaw ? `Bạn vừa chọn ${userRaw}, chưa chính xác.` : 'Bạn đang bỏ trống câu này.'
            } Hãy khoanh tròn dấu hiệu ${clueToken} trên bảng và sửa lại thành ${targetAns}. ${shortExpl.slice(0, 140)}`,
            spokenEn: completed,
            durationSec: Math.min(30, perErrorSec),
            whiteboardWrongText: wrongDisplay,
            whiteboardCircleText: `Khoanh tròn: ${clueToken}`,
            whiteboardCorrectText: `Đáp án đúng: ${targetAns}`,
            whiteboardRuleNote: shortExpl.slice(0, 120),
          };
        });

  const totalDurationSec = scenes.reduce((sum, s) => sum + s.durationSec, 0);
  const maxAllowedSec = errorCount * 30;

  const annotations: VideoAnnotationItem[] = safeWrong.slice(0, 8).map((q, idx) => {
    const std = getStandardAnswerDisplay(q);
    const targetAns = std.wordOnly || q.correctAnswer;
    const userRaw = (answers[q.id] || '').trim() || '(Bỏ trống)';
    const clueToken = extractWhiteboardClue(q, targetAns);
    return {
      symbol: `Lỗi #${idx + 1}: Gạch chân "${userRaw}" ➔ Khoanh "${clueToken}"`,
      meaningVi: `Sửa chuẩn: ${targetAns} — ${cleanText(q.explanationVi || '').slice(0, 110)}`,
      role: 'transform' as const,
    };
  });

  return {
    mode: 'mistake_whiteboard',
    maxDurationSec: maxAllowedSec,
    totalDurationSec,
    title: `Bài Giảng Bảng Trắng AI Sửa ${safeWrong.length} Lỗi Sai (${totalDurationSec}s / tối đa ${maxAllowedSec}s)`,
    badgeLabel: `${safeWrong.length} Lỗi × ≤30s/lỗi = ${totalDurationSec}s`,
    partOfSpeechLabel: 'Gạch chân chỗ sai & Khoanh tròn dấu hiệu (Giảng viên AI)',
    rootWord: `${safeWrong.length} LỖI SAI`,
    targetAnswer: safeWrong.map((q) => getStandardAnswerDisplay(q).wordOnly || q.correctAnswer).slice(0, 4).join(' • ') || '10/10',
    completedExampleEn: scenes[0]?.exampleSentence || '',
    annotations:
      annotations.length > 0
        ? annotations
        : [{ symbol: 'Hoàn hảo', meaningVi: 'Không có lỗi sai cần sửa.', role: 'keep' }],
    experienceTip: `Mỗi lỗi sai được AI giảng tối đa 30 giây (${safeWrong.length} lỗi × ≤30s = tối đa ${maxAllowedSec}s). Gạch chân đỏ ngay lỗi sai để lần sau không lặp lại và khoanh tròn từ khóa dấu hiệu trước khi chốt đáp án!`,
    gentleVoice: true,
    scenes,
    source: 'local',
  };
}
