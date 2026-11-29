import { Question } from '../types';
import { getStandardAnswerDisplay } from './answerFormatter';

export interface PaidExamHint {
  categoryLabel: string;
  primaryHint: string;
  secondaryCue?: string;
  wordFormOutputHint?: string;
}

const TENSE_SIGNAL_LEXICON = [
  'yesterday',
  'last night',
  'last week',
  'last month',
  'last year',
  'ago',
  'since',
  'for ',
  'already',
  'just',
  'yet',
  'ever',
  'never',
  'so far',
  'recently',
  'lately',
  'up to now',
  'now',
  'at the moment',
  'right now',
  'while',
  'when',
  'always',
  'usually',
  'often',
  'every day',
  'every week',
  'tomorrow',
  'next week',
  'next year',
  'by the time',
  'before',
  'after',
];

function inferWordFormTargetPos(q: Question, correctWord: string): {
  posLabel: string;
  posShort: 'Noun' | 'Verb' | 'Adj' | 'Adv';
  suffixTip: string;
  slotReason: string;
} {
  const lowerAns = correctWord.toLowerCase().trim();
  const prompt = q.question || '';
  const blankMatch = prompt.match(/([A-Za-z]+)?\s*_{2,}\s*([A-Za-z]+)?/);
  const beforeWord = (blankMatch?.[1] || '').toLowerCase();
  const afterWord = (blankMatch?.[2] || '').toLowerCase();

  // Check adverb first
  if (
    lowerAns.endsWith('ly') &&
    !['friendly', 'lovely', 'likely', 'daily', 'early', 'lonely', 'elderly', 'costly'].includes(lowerAns)
  ) {
    return {
      posLabel: 'Trạng từ (Adverb)',
      posShort: 'Adv',
      suffixTip: 'Thường thêm hậu tố -ly (từ Tính từ → Trạng từ; chú ý đuôi -y đổi thành -ily, -ic thêm -ally).',
      slotReason: afterWord
        ? `Bổ nghĩa cho động từ/tính từ/mệnh đề đứng cạnh ("... ___ ${afterWord}") → cần Trạng từ.`
        : 'Vị trí bổ nghĩa cho động từ hành động hoặc cả câu → cần Trạng từ.',
    };
  }

  // Check adjective
  if (
    /(ful|less|ous|ive|able|ible|al|ic|ical|ant|ent|ish|ary|ory|ed|ing|y|friendly|historical|traditional|cultural|sustainable|renewable|educational|environmental)$/.test(
      lowerAns
    ) &&
    !/(ment|tion|sion|ness|ity|ance|ence|ship|hood)$/.test(lowerAns)
  ) {
    return {
      posLabel: 'Tính từ (Adjective)',
      posShort: 'Adj',
      suffixTip:
        'Hậu tố tính từ hay gặp: -ful / -less / -ous / -ive / -able / -al / -ic / -ed / -ing.',
      slotReason: beforeWord
        ? `Sau "${beforeWord}" (hoặc trước danh từ "${afterWord || 'chính'}") → cần Tính từ để miêu tả.`
        : 'Đứng sau động từ nối (be/become/feel/seem) hoặc đứng trước danh từ → cần Tính từ.',
    };
  }

  // Check verb
  if (
    /(ize|ise|ate|ify|en)$/.test(lowerAns) ||
    ['to', 'can', 'must', 'should', 'will', 'would', 'could', 'may', 'might', 'did', "didn't", "don't", "doesn't"].includes(
      beforeWord
    )
  ) {
    return {
      posLabel: 'Động từ (Verb)',
      posShort: 'Verb',
      suffixTip:
        'Hậu tố động từ thường gặp: -ize / -ise / -ate / -ify / -en; kiểm tra chia thì hoặc V-nguyên thể/V-ing/V3-ed.',
      slotReason: beforeWord
        ? `Đứng sau "${beforeWord}" đóng vai trò vị ngữ/hành động chính → cần Động từ.`
        : 'Chỗ trống giữ chức năng hành động chính trong câu → cần Động từ.',
    };
  }

  // Default to Noun
  return {
    posLabel: 'Danh từ (Noun)',
    posShort: 'Noun',
    suffixTip:
      'Hậu tố danh từ hay gặp: -tion / -sion / -ment / -ness / -ity / -ance / -ence / -er / -or / -ist (chú ý số ít hay số nhiều -s/-es).',
    slotReason: beforeWord
      ? `Sau "${beforeWord}" (mạo từ, tính từ sở hữu, giới từ hoặc lượng từ) → cần Danh từ.`
      : 'Chỗ trống làm chủ ngữ hoặc tân ngữ → cần Danh từ.',
  };
}

function inferTenseHint(q: Question, correctWord: string): {
  tenseLabel: string;
  signals: string[];
  formula: string;
} {
  const lowerPrompt = (q.question || '').toLowerCase();
  const foundSignals = TENSE_SIGNAL_LEXICON.filter((sig) => lowerPrompt.includes(sig.trim())).map(
    (s) => s.trim()
  );
  const ansLower = correctWord.toLowerCase();

  if (q.tenseName && q.tenseName.trim()) {
    return {
      tenseLabel: q.tenseName.trim(),
      signals: q.signalWords ? [q.signalWords] : foundSignals,
      formula: 'Xác định chủ ngữ số ít/chủ ngữ số nhiều + chia đúng trợ động từ / dạng V tương ứng.',
    };
  }

  if (/\b(has|have)\s+(not\s+|n't\s+)?[a-z]+/.test(ansLower)) {
    return {
      tenseLabel: 'Hiện tại hoàn thành (Present Perfect)',
      signals: foundSignals.length ? foundSignals : ['since / for / already / just / yet / ever / so far'],
      formula: 'S + has/have (+ not) + V3/ed',
    };
  }
  if (/\b(had)\s+(not\s+|n't\s+)?[a-z]+/.test(ansLower)) {
    return {
      tenseLabel: 'Quá khứ hoàn thành (Past Perfect)',
      signals: foundSignals.length ? foundSignals : ['by the time / before / after'],
      formula: 'S + had (+ not) + V3/ed',
    };
  }
  if (/\b(was|were)\s+(not\s+)?[a-z]+ing\b/.test(ansLower)) {
    return {
      tenseLabel: 'Quá khứ tiếp diễn (Past Continuous)',
      signals: foundSignals.length ? foundSignals : ['while / when + hành động đang diễn ra'],
      formula: 'S + was/were + V-ing',
    };
  }
  if (/\b(am|is|are)\s+(not\s+)?[a-z]+ing\b/.test(ansLower)) {
    return {
      tenseLabel: 'Hiện tại tiếp diễn (Present Continuous)',
      signals: foundSignals.length ? foundSignals : ['now / at the moment / right now'],
      formula: 'S + am/is/are + V-ing',
    };
  }
  if (/\b(will|shall)\b/.test(ansLower)) {
    return {
      tenseLabel: 'Tương lai đơn (Simple Future)',
      signals: foundSignals.length ? foundSignals : ['tomorrow / next ... / in the future'],
      formula: 'S + will (+ not) + V-nguyên thể',
    };
  }
  if (/(did|didn't|\bed\b)/.test(ansLower) || lowerPrompt.includes('yesterday') || lowerPrompt.includes('ago') || lowerPrompt.includes('last ')) {
    return {
      tenseLabel: 'Quá khứ đơn (Past Simple)',
      signals: foundSignals.length ? foundSignals : ['yesterday / last ... / ... ago / in + năm quá khứ'],
      formula: 'S + V2/V-ed (phủ định: did not + V0)',
    };
  }
  if (/\b(to\s+[a-z]+|[a-z]+ing)\b/.test(ansLower)) {
    return {
      tenseLabel: 'Dạng động từ (V-ing / To-V)',
      signals: foundSignals,
      formula: 'Kiểm tra động từ hoặc giới từ đứng ngay trước chỗ trống xem đi với V-ing hay to-V.',
    };
  }
  return {
    tenseLabel: 'Hiện tại đơn (Present Simple)',
    signals: foundSignals.length ? foundSignals : ['always / usually / often / every day / sự thật hiển nhiên'],
    formula: 'S + V(s/es) (phủ định: do/does not + V0)',
  };
}

/**
 * Tạo gợi ý có giá trị (tốn 300 xu trong ExamRunner), tuyệt đối KHÔNG tiết lộ trực tiếp đáp án.
 * - Chia thì: Báo tên thì + dấu hiệu + công thức.
 * - Word Form: Báo rõ cần loại từ gì (Danh/Động/Tính/Trạng) + từ gợi ý & hậu tố khi ra dạng đó.
 * - Viết câu: Chỉ gợi ý ngắn 1 dòng, KHÔNG gợi ý quá nhiều.
 */
export function buildPaidExamHint(q: Question): PaidExamHint {
  const std = getStandardAnswerDisplay(q);
  const correctWord = (std.wordOnly || q.correctAnswer || '').trim();
  const rootMatch = (q.question || '').match(/\(([A-Za-z]+)\)\s*$/);
  const rootWord = (q.targetWord || rootMatch?.[1] || '').toUpperCase();

  if (q.questionType === 'word_form') {
    const wf = inferWordFormTargetPos(q, correctWord);
    return {
      categoryLabel: `Gợi ý Word Form • Cần ra: ${wf.posLabel}`,
      primaryHint: `Chỗ trống cần điền: ${wf.posLabel}. ${wf.slotReason}`,
      wordFormOutputHint: rootWord
        ? `Từ gốc gợi ý: ${rootWord} → Khi ra ${wf.posLabel}: ${wf.suffixTip}`
        : `Khi ra ${wf.posLabel}: ${wf.suffixTip}`,
      secondaryCue: `Độ dài đáp án tham khảo: ${correctWord.length} chữ cái (bắt đầu bằng "${correctWord.slice(0, 1).toUpperCase()}...").`,
    };
  }

  if (q.questionType === 'tenses' || q.questionType === 'tense_form') {
    const tenseInfo = inferTenseHint(q, correctWord);
    return {
      categoryLabel: `Gợi ý Chia thì • ${tenseInfo.tenseLabel}`,
      primaryHint: `Nên chia theo thì: ${tenseInfo.tenseLabel}.`,
      secondaryCue:
        tenseInfo.signals.length > 0
          ? `Dấu hiệu trong câu: [${tenseInfo.signals.join(', ')}] • Công thức: ${tenseInfo.formula}`
          : `Công thức áp dụng: ${tenseInfo.formula}`,
    };
  }

  if (q.questionType === 'modal_verb_order' || q.questionType === 'sentence_transformation') {
    const lowerQ = (q.question || '').toLowerCase();
    const lowerAns = correctWord.toLowerCase();
    let shortStructureCue = 'Giữ nguyên nghĩa câu gốc và kiểm tra lại cấu trúc tương đương.';

    if (q.questionType === 'modal_verb_order') {
      if (lowerAns.includes("mustn't") || lowerAns.includes('must not')) {
        shortStructureCue = 'Dùng Modal Verb mang nghĩa CẤM ĐOÁN + V-nguyên thể.';
      } else if (lowerAns.includes("don't have to") || lowerAns.includes("doesn't have to") || lowerAns.includes('needn')) {
        shortStructureCue = 'Dùng Modal Verb mang nghĩa KHÔNG CẦN THIẾT + V-nguyên thể.';
      } else if (lowerAns.includes('must') || lowerAns.includes('have to') || lowerAns.includes('has to')) {
        shortStructureCue = 'Dùng Modal Verb mang nghĩa BẮT BUỘC + V-nguyên thể.';
      } else {
        shortStructureCue = 'Dùng Modal Verb mang nghĩa KHUYÊN BẢO (should / ought to) + V-nguyên thể.';
      }
    } else if (lowerQ.includes('started') || lowerQ.includes('began') || lowerAns.includes('since') || lowerAns.includes('for ')) {
      shortStructureCue = 'Chuyển từ Quá khứ đơn sang Hiện tại hoàn thành (since / for).';
    } else if (/(interested|excited|bored|tired|surprised|amazed|interesting|exciting|boring)/.test(lowerAns)) {
      shortStructureCue = 'Chú ý phân biệt tính từ V-ed (người cảm nhận) và V-ing (vật/sự việc).';
    } else if (correctWord.split(/\s+/).length >= 3) {
      shortStructureCue = `Gợi ý ngắn khung bắt đầu: "${correctWord.split(/\s+/).slice(0, 2).join(' ')} ..."`;
    }

    // Viết câu không gợi ý quá nhiều: chỉ 1 dòng ngắn duy nhất!
    return {
      categoryLabel: 'Gợi ý Viết lại câu (Tối giản)',
      primaryHint: shortStructureCue,
    };
  }

  if (q.questionType === 'pronunciation' || q.questionType === 'stress') {
    return {
      categoryLabel: q.questionType === 'pronunciation' ? 'Gợi ý Phát âm' : 'Gợi ý Trọng âm',
      primaryHint:
        q.questionType === 'pronunciation'
          ? 'Đọc nhẩm từng phương án và tách riêng âm gạch chân (-ed / -s / nguyên âm).'
          : 'Đếm số âm tiết và áp dụng quy tắc trọng âm (-tion/-ic trước nó, động từ 2 âm tiết nhấn âm 2).',
    };
  }

  // Generic MCQ (grammar / vocabulary / reading / error_identification)
  const inferred = inferTenseHint(q, correctWord);
  const firstSentenceVi = (q.explanationVi || '')
    .split(/[.!?\n]/)[0]
    ?.replace(new RegExp(correctWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '___')
    .trim();

  return {
    categoryLabel: `Gợi ý ${q.topic || 'Trắc nghiệm'} (Unit ${q.unit})`,
    primaryHint:
      firstSentenceVi && firstSentenceVi.length > 12
        ? firstSentenceVi
        : `Chú ý ngữ cảnh "${q.topic}" và dấu hiệu: ${inferred.signals.slice(0, 2).join(', ') || 'loại trừ 2 đáp án sai trước'}.`,
  };
}
