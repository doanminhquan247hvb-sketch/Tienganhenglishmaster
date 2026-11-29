import { Question } from '../types';
import { shuffleExamQuestions } from './examEngine';
import { getSynchronizedVersionMeta } from '../data/updateReleases';

export type WordExportSectionKey =
  | 'word_form'
  | 'tenses'
  | 'rewrite'
  | 'countable_uncountable'
  | 'mcq_reading';

export interface WordExportOptions {
  title: string;
  subtitle?: string;
  fileName?: string;
  shuffleQuestionsAndOptions?: boolean;
  includeAnswerKey?: boolean;
  includeTeachingNotes?: boolean;
  groupBySection?: boolean;
}

export const WORD_EXPORT_SECTION_META: Record<
  WordExportSectionKey,
  { heading: string; shortLabel: string; description: string }
> = {
  word_form: {
    heading: 'PHẦN 1. WORD FORM (BIẾN ĐỔI DẠNG TỪ)',
    shortLabel: 'Wordform',
    description: 'Điền đúng dạng từ loại (Danh từ, Động từ, Tính từ, Trạng từ)',
  },
  tenses: {
    heading: 'PHẦN 2. CHIA THÌ ĐỘNG TỪ (TENSES)',
    shortLabel: 'Chia thì',
    description: 'Chia dạng đúng của động từ trong ngoặc theo dấu hiệu thì',
  },
  rewrite: {
    heading: 'PHẦN 3. VIẾT LẠI CÂU (SENTENCE TRANSFORMATION)',
    shortLabel: 'Viết câu',
    description: 'Viết lại câu giữ nguyên nghĩa / Modal Verbs / Sắp xếp câu',
  },
  countable_uncountable: {
    heading: 'PHẦN 4. DANH TỪ ĐẾM ĐƯỢC & KHÔNG ĐẾM ĐƯỢC (COUNTABLE & UNCOUNTABLE NOUNS)',
    shortLabel: 'Đếm được / Không đếm được',
    description:
      'Phân biệt danh từ đếm được (a/an, many, a few, How many) & không đếm được (much, a little, How much, some/any/a lot of)',
  },
  mcq_reading: {
    heading: 'PHẦN 5. TRẮC NGHIỆM & BÀI ĐỌC (TÍNH TỪ BÀI ĐỌC)',
    shortLabel: 'Trắc nghiệm (gồm bài đọc)',
    description: 'Chọn đáp án A, B, C, D đúng nhất (bao gồm câu hỏi đọc hiểu theo đoạn văn)',
  },
};

export function isCountableUncountableQuestion(q: Question): boolean {
  const topic = q.topic || '';
  const questionText = q.question || '';
  if (/countable|uncountable|đếm được|lượng từ/i.test(topic)) {
    return true;
  }
  if (/Wh-questions/i.test(topic) && /\bhow\s+(many|much)\b/i.test(questionText)) {
    return true;
  }
  if (q.id === 'g8-u4-rw-1' || q.id.startsWith('k5927-qr-')) {
    return true;
  }
  return false;
}

export function classifyWordExportCategory(q: Question): WordExportSectionKey {
  if (q.questionType === 'word_form') return 'word_form';
  if (q.questionType === 'tenses' || q.questionType === 'tense_form') return 'tenses';
  if (isCountableUncountableQuestion(q)) return 'countable_uncountable';
  if (
    q.questionType === 'sentence_transformation' ||
    q.questionType === 'modal_verb_order' ||
    q.questionType === 'sentence_ordering'
  ) {
    return 'rewrite';
  }
  return 'mcq_reading';
}

export function shouldAppendTargetHint(q: Question): boolean {
  if (q.hideWordHint || !q.targetWord) return false;
  const escaped = q.targetWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return !new RegExp(`\\(\\s*${escaped}\\s*\\)`, 'i').test(q.question || '');
}

export function sanitizeReviewHeading(raw: string): string {
  return String(raw || '')
    .replace(/\bMÃ\s*ĐỀ\s*[:#-]?\s*[A-Z0-9._-]+/gi, '')
    .replace(/\bKIỂM\s*TRA\b/gi, 'ÔN TẬP')
    .replace(/\(\s*\d+(?:[.,]\d+)?\s*(?:đ|điểm)\s*(?:\/\s*câu)?\s*\)/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function groupQuestionsIntoWordSections(
  sourceQuestions: Question[],
  shuffleInsideSections: boolean
): Array<{ key: WordExportSectionKey; heading: string; questions: Question[] }> {
  const buckets: Record<WordExportSectionKey, Question[]> = {
    word_form: [],
    tenses: [],
    rewrite: [],
    countable_uncountable: [],
    mcq_reading: [],
  };

  sourceQuestions.forEach((q) => {
    buckets[classifyWordExportCategory(q)].push(q);
  });

  const order: WordExportSectionKey[] = [
    'word_form',
    'tenses',
    'rewrite',
    'countable_uncountable',
    'mcq_reading',
  ];
  const sections: Array<{ key: WordExportSectionKey; heading: string; questions: Question[] }> = [];

  order.forEach((key) => {
    const items = buckets[key];
    if (items.length === 0) return;

    let orderedItems = shuffleInsideSections ? shuffleExamQuestions(items, true) : [...items];
    if (!shuffleInsideSections) {
      // Keep reading/cloze items sharing the exact same passage adjacent even without shuffling
      const byPassage = new Map<string, Question[]>();
      const singles: Question[] = [];
      orderedItems.forEach((q) => {
        const p = (q.passage || '').trim();
        if (p) {
          if (!byPassage.has(p)) byPassage.set(p, []);
          byPassage.get(p)!.push(q);
        } else {
          singles.push(q);
        }
      });
      if (byPassage.size > 0) {
        orderedItems = [...singles, ...Array.from(byPassage.values()).flat()];
      }
    }

    sections.push({
      key,
      heading: `${WORD_EXPORT_SECTION_META[key].heading} (${orderedItems.length} câu)`,
      questions: orderedItems,
    });
  });

  return sections;
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeXml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Preserves safe <u>...</u> underline tags for pronunciation/error questions while escaping everything else.
 */
function formatPromptHtml(text: string): string {
  const escaped = escapeHtml(text || '');
  return escaped
    .replace(/&lt;u&gt;(.*?)&lt;\/u&gt;/gi, '<u>$1</u>')
    .replace(/\n/g, '<br/>');
}

function prepareOrderedSections(
  sourceQuestions: Question[],
  shuffleQuestionsAndOptions: boolean,
  groupBySection: boolean
): {
  sections: Array<{ key: WordExportSectionKey | 'all'; heading: string | null; questions: Question[] }>;
  exportedQuestions: Question[];
} {
  if (groupBySection) {
    const grouped = groupQuestionsIntoWordSections(sourceQuestions, shuffleQuestionsAndOptions);
    return {
      sections: grouped,
      exportedQuestions: grouped.flatMap((s) => s.questions),
    };
  }
  const flat = shuffleQuestionsAndOptions
    ? shuffleExamQuestions(sourceQuestions, true)
    : [...sourceQuestions];
  return {
    sections: [{ key: 'all', heading: null, questions: flat }],
    exportedQuestions: flat,
  };
}

/**
 * Builds an HTML-backed Microsoft Word (.doc) document formatted for clean A4 review printing.
 * No exam codes, no score fields (review-only), keeps site name & synchronized version,
 * and groups into Wordform, Tenses, Sentence Rewrite, and MCQ (including Reading Passages).
 */
export function buildShuffledWordDocHtml(
  sourceQuestions: Question[],
  options: WordExportOptions
): { html: string; exportedQuestions: Question[] } {
  const {
    title,
    subtitle,
    shuffleQuestionsAndOptions = true,
    includeAnswerKey = true,
    includeTeachingNotes = true,
    groupBySection = true,
  } = options;

  const { sections, exportedQuestions } = prepareOrderedSections(
    sourceQuestions,
    shuffleQuestionsAndOptions,
    groupBySection
  );

  const todayStr = new Date().toLocaleDateString('vi-VN');
  const versionMeta = getSynchronizedVersionMeta();
  const cleanTitle = sanitizeReviewHeading(title) || 'PHIẾU ÔN TẬP TIẾNG ANH';
  const cleanSubtitle =
    sanitizeReviewHeading(subtitle || '') ||
    `English Master • ${versionMeta.wordHeaderLabel} • Phiếu Ôn Tập (Không Tính Điểm)`;

  let globalNum = 0;
  const sectionBlocksHtml = sections
    .map((sec) => {
      let lastPassage = '';
      const headingHtml = sec.heading
        ? `<div style="margin:14px 0 8px 0; padding:6px 10px; background-color:#eef2ff; border-left:4px solid #3730a3; font-weight:bold; font-size:12pt; color:#1e1b4b; page-break-after:avoid;">
            ${escapeHtml(sec.heading)}
          </div>`
        : '';

      const itemsHtml = sec.questions
        .map((q) => {
          globalNum += 1;
          const num = globalNum;
          const isMcq = Array.isArray(q.options) && q.options.length > 0;
          const promptHtml = formatPromptHtml(q.question);
          const passageText = (q.passage || '').trim();

          let passageHtml = '';
          if (passageText && passageText !== lastPassage) {
            lastPassage = passageText;
            passageHtml = `
              <div style="margin:8px 0 10px 0; padding:8px 12px; border:1px solid #94a3b8; background-color:#f8fafc; font-size:11pt; line-height:1.45; page-break-inside:avoid;">
                <div style="font-weight:bold; font-size:10.5pt; color:#1e293b; margin-bottom:4px; text-transform:uppercase;">Bài đọc tham khảo (Reading Passage):</div>
                <div>${formatPromptHtml(passageText)}</div>
              </div>
            `;
          } else if (!passageText) {
            lastPassage = '';
          }

          if (isMcq) {
            const optsHtml = q.options
              .map(
                (opt) =>
                  `<td style="width:50%; padding:2px 8px 2px 0; vertical-align:top;">${formatPromptHtml(opt)}</td>`
              )
              .reduce<string[]>((rows, cell, oIdx) => {
                if (oIdx % 2 === 0) rows.push(`<tr>${cell}`);
                else rows[rows.length - 1] += `${cell}</tr>`;
                return rows;
              }, [])
              .map((row) => (row.endsWith('</tr>') ? row : `${row}<td></td></tr>`))
              .join('');

            return `
              ${passageHtml}
              <div style="margin-bottom:10px; page-break-inside:avoid;">
                <p style="margin:0 0 3px 0;"><strong>Câu ${num}.</strong> ${promptHtml}</p>
                <table style="width:100%; border-collapse:collapse; margin-left:14px; font-size:11.5pt;">
                  ${optsHtml}
                </table>
              </div>
            `;
          }

          const hintTag =
            q.questionType === 'word_form' && shouldAppendTargetHint(q)
              ? ` <span style="color:#334155;"><em>(${escapeHtml(q.targetWord || '')})</em></span>`
              : '';

          return `
            ${passageHtml}
            <div style="margin-bottom:11px; page-break-inside:avoid;">
              <p style="margin:0 0 3px 0;"><strong>Câu ${num}.</strong> ${promptHtml}${hintTag}</p>
              <p style="margin:0 0 0 18px; color:#475569;">➔ Trả lời: ________________________________________________</p>
            </div>
          `;
        })
        .join('\n');

      return `${headingHtml}\n${itemsHtml}`;
    })
    .join('\n');

  const answerKeyRows = exportedQuestions
    .map((q, idx) => {
      const num = idx + 1;
      let displayAnswer = q.correctAnswer;
      if (q.options && q.options.length > 0) {
        const matchedOpt = q.options.find(
          (o) => o.trim().toUpperCase().startsWith(`${q.correctAnswer.trim().toUpperCase()}.`)
        );
        if (matchedOpt) {
          displayAnswer = matchedOpt;
        }
      }
      const noteHtml =
        includeTeachingNotes && q.explanationVi
          ? `<br/><span style="color:#334155; font-size:10.5pt;">${escapeHtml(q.explanationVi)}</span>`
          : '';
      return `
        <tr>
          <td style="border:1px solid #cbd5e1; padding:5px 8px; text-align:center; font-weight:bold; width:55px;">Câu ${num}</td>
          <td style="border:1px solid #cbd5e1; padding:5px 8px;"><strong>${formatPromptHtml(displayAnswer)}</strong>${noteHtml}</td>
        </tr>
      `;
    })
    .join('\n');

  const answerSection = includeAnswerKey
    ? `
      <br clear="all" style="page-break-before:always;" />
      <div style="margin-top:16px;">
        <h2 style="text-align:center; font-size:13pt; text-transform:uppercase; margin-bottom:4px;">
          ĐÁP ÁN &amp; HƯỚNG DẪN ÔN TẬP CHI TIẾT (${exportedQuestions.length} CÂU)
        </h2>
        <p style="text-align:center; font-size:10.5pt; color:#475569; margin-top:0; margin-bottom:12px;">
          ${escapeHtml(versionMeta.wordFooterLabel)} • Khớp thứ tự các phần ôn tập • Ngày xuất: ${escapeHtml(todayStr)}
        </p>
        <table style="width:100%; border-collapse:collapse; font-size:11pt;">
          <thead>
            <tr style="background-color:#f1f5f9;">
              <th style="border:1px solid #cbd5e1; padding:6px 8px;">Câu</th>
              <th style="border:1px solid #cbd5e1; padding:6px 8px; text-align:left;">Đáp án &amp; Hướng dẫn giải</th>
            </tr>
          </thead>
          <tbody>
            ${answerKeyRows}
          </tbody>
        </table>
      </div>
    `
    : '';

  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(cleanTitle)}</title>
  <style>
    @page {
      size: A4;
      margin: 1.6cm 1.6cm 1.6cm 1.6cm;
    }
    body {
      font-family: "Times New Roman", Times, serif;
      font-size: 12pt;
      line-height: 1.4;
      color: #0f172a;
    }
  </style>
</head>
<body>
  <table style="width:100%; border-bottom:2px solid #0f172a; margin-bottom:12px; padding-bottom:6px;">
    <tr>
      <td style="width:60%; vertical-align:top;">
        <div style="font-weight:bold; font-size:11.5pt;">ENGLISH MASTER • TRƯỜNG THCS CẦU KIỆU</div>
        <div style="font-size:10.5pt; color:#334155;">${escapeHtml(versionMeta.wordHeaderLabel)}</div>
      </td>
      <td style="width:40%; text-align:right; vertical-align:top; font-size:10.5pt;">
        <div><strong>Ngày in:</strong> ${escapeHtml(todayStr)}</div>
        <div><strong>Tổng số câu:</strong> ${exportedQuestions.length} câu (Ôn tập)</div>
      </td>
    </tr>
  </table>

  <h1 style="text-align:center; font-size:14pt; text-transform:uppercase; margin:8px 0 4px 0;">
    ${escapeHtml(cleanTitle)}
  </h1>
  <p style="text-align:center; font-size:10.5pt; font-style:italic; color:#334155; margin:0 0 10px 0;">
    ${escapeHtml(cleanSubtitle)}
  </p>

  <table style="width:100%; margin-bottom:14px; font-size:11pt; border:1px solid #94a3b8;">
    <tr>
      <td style="padding:6px 10px; width:55%;"><strong>Họ và tên:</strong> ...............................................</td>
      <td style="padding:6px 10px; width:20%;"><strong>Lớp:</strong> .........</td>
      <td style="padding:6px 10px; width:25%;"><strong>Chế độ:</strong> Ôn tập</td>
    </tr>
  </table>

  <div>
    ${sectionBlocksHtml}
  </div>

  ${answerSection}
</body>
</html>`;

  return { html, exportedQuestions };
}

/**
 * IEEE 802.3 CRC-32 lookup table for zero-dependency OOXML .docx ZIP generation.
 */
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC32_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function createZipBlob(files: Array<{ name: string; content: string }>, mimeType: string): Blob {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = encoder.encode(file.content);
    const crc = crc32(dataBytes);
    const size = dataBytes.length;

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true); // version needed
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // store (no compression)
    lv.setUint16(10, 0, true); // mod time
    lv.setUint16(12, 0x5421, true); // mod date
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  const centralDirSize = centralParts.reduce((acc, part) => acc + part.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralDirSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const merged = new Uint8Array(offset + centralDirSize + 22);
  let writePtr = 0;
  for (const part of localParts) {
    merged.set(part, writePtr);
    writePtr += part.length;
  }
  for (const part of centralParts) {
    merged.set(part, writePtr);
    writePtr += part.length;
  }
  merged.set(eocd, writePtr);

  return new Blob([merged.buffer], { type: mimeType });
}

function buildDocxRuns(
  rawText: string,
  opts: { bold?: boolean; italic?: boolean; sizeHalfPt?: number; colorHex?: string } = {}
): string {
  const { bold = false, italic = false, sizeHalfPt = 24, colorHex } = opts;
  const rPrBase = [
    `<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>`,
    `<w:sz w:val="${sizeHalfPt}"/>`,
    `<w:szCs w:val="${sizeHalfPt}"/>`,
    bold ? '<w:b/>' : '',
    italic ? '<w:i/>' : '',
    colorHex ? `<w:color w:val="${colorHex}"/>` : '',
  ]
    .filter(Boolean)
    .join('');

  const lines = String(rawText || '').split('\n');
  const out: string[] = [];

  lines.forEach((line, lineIdx) => {
    if (lineIdx > 0) {
      out.push('<w:r><w:br/></w:r>');
    }
    const tokens = line.split(/(<u>.*?<\/u>)/gi);
    for (const token of tokens) {
      if (!token) continue;
      const uMatch = token.match(/^<u>(.*?)<\/u>$/i);
      if (uMatch) {
        out.push(
          `<w:r><w:rPr>${rPrBase}<w:u w:val="single"/></w:rPr><w:t xml:space="preserve">${escapeXml(
            uMatch[1]
          )}</w:t></w:r>`
        );
      } else {
        out.push(
          `<w:r><w:rPr>${rPrBase}</w:rPr><w:t xml:space="preserve">${escapeXml(token)}</w:t></w:r>`
        );
      }
    }
  });

  return out.join('');
}

function buildDocxParagraph(
  runsXml: string,
  opts: { align?: 'left' | 'center' | 'right'; spaceAfter?: number; spaceBefore?: number } = {}
): string {
  const { align = 'left', spaceAfter = 100, spaceBefore = 0 } = opts;
  return `<w:p><w:pPr><w:jc w:val="${align}"/><w:spacing w:before="${spaceBefore}" w:after="${spaceAfter}" w:line="276" w:lineRule="auto"/></w:pPr>${runsXml}</w:p>`;
}

/**
 * Builds an authentic OOXML Microsoft Word (.docx) ZIP archive directly in browser.
 * Review-only: keeps site name + synchronized version, omits exam codes & scores,
 * separates Wordform, Tenses, Sentence Rewrite, and MCQ (including reading passages).
 */
export function buildRealWordDocxBlob(
  sourceQuestions: Question[],
  options: WordExportOptions
): { blob: Blob; exportedQuestions: Question[] } {
  const {
    title,
    subtitle,
    shuffleQuestionsAndOptions = true,
    includeAnswerKey = true,
    includeTeachingNotes = true,
    groupBySection = true,
  } = options;

  const { sections, exportedQuestions } = prepareOrderedSections(
    sourceQuestions,
    shuffleQuestionsAndOptions,
    groupBySection
  );

  const todayStr = new Date().toLocaleDateString('vi-VN');
  const versionMeta = getSynchronizedVersionMeta();
  const cleanTitle = sanitizeReviewHeading(title) || 'PHIẾU ÔN TẬP TIẾNG ANH';
  const cleanSubtitle =
    sanitizeReviewHeading(subtitle || '') ||
    `English Master • ${versionMeta.wordHeaderLabel} • Phiếu Ôn Tập (Không Tính Điểm)`;

  const bodyParagraphs: string[] = [];

  bodyParagraphs.push(
    buildDocxParagraph(
      buildDocxRuns(
        `ENGLISH MASTER • TRƯỜNG THCS CẦU KIỆU (${versionMeta.wordHeaderLabel})  |  Ngày xuất: ${todayStr}`,
        { bold: true, sizeHalfPt: 20, colorHex: '334155' }
      ),
      { spaceAfter: 80 }
    )
  );
  bodyParagraphs.push(
    buildDocxParagraph(buildDocxRuns(cleanTitle.toUpperCase(), { bold: true, sizeHalfPt: 28, colorHex: '0F172A' }), {
      align: 'center',
      spaceBefore: 60,
      spaceAfter: 60,
    })
  );
  bodyParagraphs.push(
    buildDocxParagraph(buildDocxRuns(cleanSubtitle, { italic: true, sizeHalfPt: 21, colorHex: '475569' }), {
      align: 'center',
      spaceAfter: 120,
    })
  );
  bodyParagraphs.push(
    buildDocxParagraph(
      buildDocxRuns(
        `Họ và tên: .................................................   Lớp: ...........   Ôn tập: ${exportedQuestions.length} câu (Không tính điểm)`,
        { bold: true, sizeHalfPt: 22 }
      ),
      { spaceAfter: 180 }
    )
  );

  let globalNum = 0;
  sections.forEach((sec) => {
    if (sec.heading) {
      bodyParagraphs.push(
        buildDocxParagraph(
          buildDocxRuns(sec.heading, { bold: true, sizeHalfPt: 25, colorHex: '1E1B4B' }),
          { spaceBefore: 140, spaceAfter: 100 }
        )
      );
    }

    let lastPassage = '';
    sec.questions.forEach((q) => {
      globalNum += 1;
      const num = globalNum;
      const isMcq = Array.isArray(q.options) && q.options.length > 0;
      const hint =
        !isMcq && q.questionType === 'word_form' && shouldAppendTargetHint(q)
          ? ` (${q.targetWord})`
          : '';
      const unitMeta = q.unit ? ` [Unit ${q.unit}]` : '';
      const passageText = (q.passage || '').trim();

      if (passageText && passageText !== lastPassage) {
        lastPassage = passageText;
        bodyParagraphs.push(
          buildDocxParagraph(
            buildDocxRuns('BÀI ĐỌC THAM KHẢO (READING PASSAGE):', {
              bold: true,
              sizeHalfPt: 22,
              colorHex: '1E293B',
            }),
            { spaceBefore: 80, spaceAfter: 40 }
          )
        );
        bodyParagraphs.push(
          buildDocxParagraph(
            buildDocxRuns(passageText, { italic: true, sizeHalfPt: 22, colorHex: '334155' }),
            { spaceAfter: 100 }
          )
        );
      } else if (!passageText) {
        lastPassage = '';
      }

      bodyParagraphs.push(
        buildDocxParagraph(
          buildDocxRuns(`Câu ${num}${unitMeta}. `, { bold: true, sizeHalfPt: 24 }) +
            buildDocxRuns(`${q.question}${hint}`, { sizeHalfPt: 24 }),
          { spaceAfter: isMcq ? 60 : 50 }
        )
      );

      if (isMcq) {
        const optLine1 = q.options.slice(0, 2).join('          ');
        const optLine2 = q.options.slice(2, 4).join('          ');
        if (optLine1) {
          bodyParagraphs.push(
            buildDocxParagraph(buildDocxRuns(`    ${optLine1}`, { sizeHalfPt: 23 }), {
              spaceAfter: optLine2 ? 40 : 120,
            })
          );
        }
        if (optLine2) {
          bodyParagraphs.push(
            buildDocxParagraph(buildDocxRuns(`    ${optLine2}`, { sizeHalfPt: 23 }), {
              spaceAfter: 120,
            })
          );
        }
      } else {
        bodyParagraphs.push(
          buildDocxParagraph(
            buildDocxRuns('    ➔ Trả lời: ______________________________________________________________', {
              sizeHalfPt: 23,
              colorHex: '475569',
            }),
            { spaceAfter: 140 }
          )
        );
      }
    });
  });

  if (includeAnswerKey) {
    bodyParagraphs.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
    bodyParagraphs.push(
      buildDocxParagraph(
        buildDocxRuns(`ĐÁP ÁN & HƯỚNG DẪN ÔN TẬP CHI TIẾT (${exportedQuestions.length} CÂU)`, {
          bold: true,
          sizeHalfPt: 26,
          colorHex: '0F172A',
        }),
        { align: 'center', spaceAfter: 80 }
      )
    );
    bodyParagraphs.push(
      buildDocxParagraph(
        buildDocxRuns(
          `Đồng bộ theo thứ tự đề ôn tập • ${versionMeta.wordFooterLabel} • Ngày ${todayStr}`,
          { italic: true, sizeHalfPt: 20, colorHex: '475569' }
        ),
        { align: 'center', spaceAfter: 160 }
      )
    );

    exportedQuestions.forEach((q, idx) => {
      const num = idx + 1;
      let displayAnswer = q.correctAnswer;
      if (q.options && q.options.length > 0) {
        const matchedOpt = q.options.find(
          (o) => o.trim().toUpperCase().startsWith(`${q.correctAnswer.trim().toUpperCase()}.`)
        );
        if (matchedOpt) displayAnswer = matchedOpt;
      }
      bodyParagraphs.push(
        buildDocxParagraph(
          buildDocxRuns(`Câu ${num}: `, { bold: true, sizeHalfPt: 23 }) +
            buildDocxRuns(displayAnswer, { bold: true, sizeHalfPt: 23, colorHex: '047857' }),
          { spaceAfter: includeTeachingNotes && q.explanationVi ? 40 : 90 }
        )
      );
      if (includeTeachingNotes && q.explanationVi) {
        bodyParagraphs.push(
          buildDocxParagraph(
            buildDocxRuns(`   Cách chỉ: ${q.explanationVi}`, { sizeHalfPt: 21, colorHex: '334155' }),
            { spaceAfter: 100 }
          )
        );
      }
    });
  }

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const documentRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>
        <w:sz w:val="24"/>
        <w:szCs w:val="24"/>
      </w:rPr>
    </w:rPrDefault>
  </w:docDefaults>
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
  </w:style>
</w:styles>`;

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${bodyParagraphs.join('\n    ')}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="907" w:right="907" w:bottom="907" w:left="907" w:header="454" w:footer="454" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  const blob = createZipBlob(
    [
      { name: '[Content_Types].xml', content: contentTypesXml },
      { name: '_rels/.rels', content: rootRelsXml },
      { name: 'word/_rels/document.xml.rels', content: documentRelsXml },
      { name: 'word/styles.xml', content: stylesXml },
      { name: 'word/document.xml', content: documentXml },
    ],
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  );

  return { blob, exportedQuestions };
}

/**
 * Triggers browser download of an authentic OOXML Microsoft Word (.docx) file.
 */
export function downloadQuestionsAsWordDocx(
  sourceQuestions: Question[],
  options: WordExportOptions
): Question[] {
  const { blob, exportedQuestions } = buildRealWordDocxBlob(sourceQuestions, options);
  const versionMeta = getSynchronizedVersionMeta();
  const safeVerTag = versionMeta.activeVersionTag.replace(/[^\w.-]+/g, '_');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const rawBase =
    options.fileName ||
    `OnTap_${versionMeta.activeCode}_${safeVerTag}_${exportedQuestions.length}Cau_${new Date().toISOString().slice(0, 10)}.docx`;
  const cleanName = rawBase.replace(/\.doc$/i, '.docx');
  link.href = url;
  link.download = cleanName.endsWith('.docx') ? cleanName : `${cleanName}.docx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return exportedQuestions;
}

/**
 * Triggers browser download of a print-ready Microsoft Word (.doc) file.
 */
export function downloadQuestionsAsWordDoc(
  sourceQuestions: Question[],
  options: WordExportOptions
): Question[] {
  const { html, exportedQuestions } = buildShuffledWordDocHtml(sourceQuestions, options);
  const versionMeta = getSynchronizedVersionMeta();
  const safeVerTag = versionMeta.activeVersionTag.replace(/[^\w.-]+/g, '_');
  const bom = '\ufeff';
  const blob = new Blob([bom + html], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeBaseName =
    options.fileName ||
    `OnTap_${versionMeta.activeCode}_${safeVerTag}_${exportedQuestions.length}Cau_${new Date().toISOString().slice(0, 10)}.doc`;
  link.href = url;
  link.download = safeBaseName.endsWith('.doc') ? safeBaseName : `${safeBaseName}.doc`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return exportedQuestions;
}

/**
 * Formats questions + optional answer key into clean plain text ready to paste into Microsoft Word.
 */
export function buildPlainWordClipboardText(
  questions: Question[],
  options: WordExportOptions
): string {
  const cleanTag = (str: string) => (str || '').replace(/<\/?u>/gi, '');
  const versionMeta = getSynchronizedVersionMeta();
  const groupBySection = options.groupBySection !== false;
  const { sections, exportedQuestions } = prepareOrderedSections(
    questions,
    Boolean(options.shuffleQuestionsAndOptions),
    groupBySection
  );

  const cleanTitle = sanitizeReviewHeading(options.title) || 'PHIẾU ÔN TẬP TIẾNG ANH';
  const cleanSub =
    sanitizeReviewHeading(options.subtitle || '') || `English Master • ${versionMeta.wordHeaderLabel}`;

  const lines: string[] = [
    cleanTitle.toUpperCase(),
    cleanSub,
    `Họ và tên: ........................................   Lớp: .........   Ôn tập: ${exportedQuestions.length} câu (Không tính điểm)`,
    '='.repeat(68),
    '',
  ];

  let globalNum = 0;
  sections.forEach((sec) => {
    if (sec.heading) {
      lines.push(sec.heading);
      lines.push('-'.repeat(48));
    }
    let lastPassage = '';
    sec.questions.forEach((q) => {
      globalNum += 1;
      const num = globalNum;
      const passageText = (q.passage || '').trim();
      if (passageText && passageText !== lastPassage) {
        lastPassage = passageText;
        lines.push('[Bài đọc tham khảo]');
        lines.push(cleanTag(passageText));
        lines.push('');
      } else if (!passageText) {
        lastPassage = '';
      }

      const isMcq = Array.isArray(q.options) && q.options.length > 0;
      const hint =
        !isMcq && q.questionType === 'word_form' && shouldAppendTargetHint(q)
          ? ` (${q.targetWord})`
          : '';
      lines.push(`Câu ${num}. ${cleanTag(q.question)}${hint}`);
      if (isMcq) {
        lines.push(`   ${q.options.map((o) => cleanTag(o)).join('     ')}`);
      } else {
        lines.push('   -> Trả lời: ________________________________________________');
      }
      lines.push('');
    });
  });

  if (options.includeAnswerKey !== false) {
    lines.push('='.repeat(68));
    lines.push(`ĐÁP ÁN & HƯỚNG DẪN ÔN TẬP (${exportedQuestions.length} CÂU)`);
    lines.push('');
    exportedQuestions.forEach((q, idx) => {
      let ans = q.correctAnswer;
      if (q.options && q.options.length > 0) {
        const matched = q.options.find((o) =>
          o.trim().toUpperCase().startsWith(`${q.correctAnswer.trim().toUpperCase()}.`)
        );
        if (matched) ans = cleanTag(matched);
      }
      const note =
        options.includeTeachingNotes !== false && q.explanationVi ? ` — ${q.explanationVi}` : '';
      lines.push(`Câu ${idx + 1}: ${ans}${note}`);
    });
  }

  return lines.join('\n');
}

/**
 * Prints the review worksheet directly using a clean browser print iframe (safe for iframe environment).
 */
export function printQuestionsDirectly(
  sourceQuestions: Question[],
  options: WordExportOptions
): Question[] {
  const { html, exportedQuestions } = buildShuffledWordDocHtml(sourceQuestions, options);
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow?.document;
  if (doc) {
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => {
        if (document.body.contains(iframe)) {
          document.body.removeChild(iframe);
        }
      }, 1500);
    }, 250);
  }
  return exportedQuestions;
}
