import React, { useState, useEffect, useMemo } from 'react';
import {
  Languages,
  Sparkles,
  Volume2,
  BookOpen,
  ArrowRightLeft,
  Search,
  Copy,
  Check,
  X,
  Loader2,
  Lightbulb,
  AlertCircle,
  ExternalLink,
  Layers,
} from 'lucide-react';
import { AppGrade, Flashcard } from '../types';
import { COMPREHENSIVE_VOCABULARY_FLASHCARDS } from '../data/expandedVocabulary';
import {
  GRADE_8_FLASHCARDS,
  GRADE_9_FLASHCARDS,
  GRADE_12_FLASHCARDS,
} from '../data/multiGradeCurriculum';
import { speakEnglish } from '../utils/speech';

export interface ExampleSentenceItem {
  en: string;
  vi: string;
  note?: string;
}

export interface TranslateExampleResult {
  translatedText: string;
  directionUsed: 'vi-to-en' | 'en-to-vi';
  wordOrPhrase: string;
  phonetic: string;
  partOfSpeech: string;
  meaningVi: string;
  meaningSummary?: string;
  examples: ExampleSentenceItem[];
  collocations?: string[];
  synonymsOrNotes?: string;
}

const ALL_CURRICULUM_WORDS: Array<Flashcard & { gradeLabel: string; gradeNum: AppGrade }> = [
  ...GRADE_8_FLASHCARDS.map((c) => ({ ...c, gradeLabel: 'Lớp 8', gradeNum: 8 as AppGrade })),
  ...GRADE_9_FLASHCARDS.map((c) => ({ ...c, gradeLabel: 'Lớp 9', gradeNum: 9 as AppGrade })),
  ...COMPREHENSIVE_VOCABULARY_FLASHCARDS.map((c) => ({
    ...c,
    gradeLabel: 'Lớp 11',
    gradeNum: 11 as AppGrade,
  })),
  ...GRADE_12_FLASHCARDS.map((c) => ({ ...c, gradeLabel: 'Lớp 12', gradeNum: 12 as AppGrade })),
];

function highlightTermInSentence(sentence: string, term: string): React.ReactNode {
  const cleanTerm = (term || '').trim();
  if (!cleanTerm) return sentence;
  const escaped = cleanTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const parts = sentence.split(regex);
  return parts.map((part, idx) =>
    part.toLowerCase() === cleanTerm.toLowerCase() ? (
      <mark
        key={idx}
        className="px-1 py-0.5 rounded bg-amber-200/80 text-indigo-950 font-extrabold"
      >
        {part}
      </mark>
    ) : (
      <span key={idx}>{part}</span>
    )
  );
}

const SAMPLE_VIETNAMESE_QUERIES = [
  'truyền thống gia đình',
  'bảo vệ môi trường',
  'tự tin giao tiếp tiếng Anh',
  'di sản văn hóa thế giới',
  'phát triển bền vững',
  'công nghệ trí tuệ nhân tạo',
];

const SAMPLE_ENGLISH_WORDS = [
  'generation gap',
  'sustainable',
  'artisan',
  'heritage',
  'biodiversity',
  'preserve',
];

interface WordExampleModalProps {
  isOpen: boolean;
  flashcard?: Flashcard | null;
  initialQuery?: string;
  activeGrade: AppGrade;
  onClose: () => void;
  onOpenFullTranslator?: (queryText: string) => void;
}

export const WordExampleModal: React.FC<WordExampleModalProps> = ({
  isOpen,
  flashcard,
  initialQuery,
  activeGrade,
  onClose,
  onOpenFullTranslator,
}) => {
  const [aiDetail, setAiDetail] = useState<TranslateExampleResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const queryTerm = flashcard?.word || initialQuery || '';

  useEffect(() => {
    setAiDetail(null);
    setErrorMsg(null);
  }, [queryTerm, isOpen]);

  if (!isOpen || !queryTerm) return null;

  const handleLoadDeepExamples = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const resp = await fetch('/api/translate-example', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: queryTerm,
          direction: 'en-to-vi',
          grade: activeGrade,
        }),
      });
      const json = await resp.json();
      if (!resp.ok || !json.data) {
        throw new Error(json.error || 'Không thể tải ví dụ mở rộng.');
      }
      setAiDetail(json.data);
    } catch (err: any) {
      setErrorMsg(err.message || 'Lỗi kết nối máy chủ AI.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-xl w-full border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 bg-gradient-to-r from-indigo-50 to-sky-50 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900">
                Xem Ví Dụ Cái Chữ: &ldquo;{queryTerm}&rdquo;
              </h3>
              <p className="text-[11px] text-slate-600">
                Giải nghĩa rõ ràng + câu ví dụ áp dụng trực tiếp
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-slate-200 text-slate-600 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4">
          {flashcard && (
            <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xl font-black text-indigo-950">{flashcard.word}</span>
                    <button
                      type="button"
                      onClick={() => speakEnglish(flashcard.word)}
                      className="p-1.5 rounded-lg bg-white border border-indigo-200 text-indigo-700 hover:bg-indigo-100"
                      title="Nghe phát âm"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="text-xs font-mono text-slate-600 mt-0.5">
                    {flashcard.phonetic} • <span className="font-sans font-bold text-indigo-700">{flashcard.partOfSpeech}</span>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-white border border-indigo-200 text-[11px] font-bold text-indigo-800">
                  Unit {flashcard.unit} • Lớp {activeGrade}
                </span>
              </div>

              <div className="pt-2 border-t border-indigo-200/70">
                <div className="text-[11px] font-bold uppercase text-slate-500">
                  Cái chữ này nghĩa là gì?
                </div>
                <div className="text-sm sm:text-base font-extrabold text-emerald-800 mt-0.5">
                  {flashcard.vietnameseMeaning}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-white border border-indigo-100 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-indigo-700 uppercase">
                    Ví dụ chuẩn trong sách
                  </span>
                  <button
                    type="button"
                    onClick={() => speakEnglish(flashcard.exampleEn)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:underline"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    Nghe câu
                  </button>
                </div>
                <p className="text-sm font-semibold text-slate-900">
                  {highlightTermInSentence(flashcard.exampleEn, flashcard.word)}
                </p>
                <p className="text-xs text-slate-600">→ {flashcard.exampleVi}</p>
              </div>

              {flashcard.collocations && flashcard.collocations.length > 0 && (
                <div className="text-xs text-slate-700">
                  <strong className="text-slate-900">Cụm từ hay đi kèm:</strong>{' '}
                  {flashcard.collocations.join(' • ')}
                </div>
              )}
            </div>
          )}

          {/* Load deeper AI examples */}
          {!aiDetail && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleLoadDeepExamples}
                disabled={isLoading}
                className="flex-1 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors"
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4 text-amber-300" />
                )}
                <span>
                  {isLoading
                    ? 'Đang tạo thêm 3 ví dụ & cách dùng...'
                    : 'Xem thêm 3 ví dụ thực tế & mẹo nhớ'}
                </span>
              </button>

              {onOpenFullTranslator && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenFullTranslator(queryTerm);
                  }}
                  className="py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Mở trang Dịch &amp; Ví dụ</span>
                </button>
              )}
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {aiDetail && (
            <div className="space-y-3 pt-2 border-t border-slate-200">
              <div className="text-xs font-extrabold text-indigo-900 uppercase flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>Ví dụ mở rộng &amp; Phân tích cách dùng</span>
              </div>
              {aiDetail.meaningSummary && (
                <p className="text-xs text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  {aiDetail.meaningSummary}
                </p>
              )}
              <div className="space-y-2">
                {aiDetail.examples.map((ex, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-xl bg-white border border-slate-200 space-y-1"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs sm:text-sm font-bold text-slate-900">
                        {i + 1}. {highlightTermInSentence(ex.en, aiDetail.wordOrPhrase)}
                      </p>
                      <button
                        type="button"
                        onClick={() => speakEnglish(ex.en)}
                        className="p-1 rounded-lg text-indigo-600 hover:bg-indigo-50 shrink-0"
                        title="Nghe câu ví dụ"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-xs text-slate-600">→ {ex.vi}</p>
                    {ex.note && (
                      <p className="text-[11px] text-indigo-700 font-medium">
                        Ghi chú: {ex.note}
                      </p>
                    )}
                  </div>
                ))}
              </div>
              {aiDetail.synonymsOrNotes && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
                  <strong>Mẹo nhớ / Từ liên quan:</strong> {aiDetail.synonymsOrNotes}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface TranslateExampleHubProps {
  activeGrade: AppGrade;
  initialQuery?: string;
  onClearInitialQuery?: () => void;
  onSwitchGrade?: (grade: AppGrade) => void;
  onBackToVocab?: () => void;
}

export const TranslateExampleHub: React.FC<TranslateExampleHubProps> = ({
  activeGrade,
  initialQuery,
  onClearInitialQuery,
  onSwitchGrade,
  onBackToVocab,
}) => {
  const [direction, setDirection] = useState<'vi-to-en' | 'en-to-vi'>('vi-to-en');
  const [inputText, setInputText] = useState<string>(initialQuery || '');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<TranslateExampleResult | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (initialQuery && initialQuery.trim()) {
      const q = initialQuery.trim();
      const looksVietnamese =
        /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(
          q
        );
      const nextDir: 'vi-to-en' | 'en-to-vi' = looksVietnamese ? 'vi-to-en' : 'en-to-vi';
      setDirection(nextDir);
      setInputText(q);
      void runTranslate(q, nextDir);
      onClearInitialQuery?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  // Fast local curriculum matches across Grades 8, 9, 11, 12
  const localMatches = useMemo(() => {
    const q = inputText.trim().toLowerCase();
    if (!q || q.length < 2) return [];
    const seen = new Set<string>();
    const hits: Array<Flashcard & { gradeLabel: string; gradeNum: AppGrade }> = [];
    for (const card of ALL_CURRICULUM_WORDS) {
      const key = `${card.word.toLowerCase()}__${card.gradeNum}`;
      if (seen.has(key)) continue;
      if (
        card.word.toLowerCase().includes(q) ||
        card.vietnameseMeaning.toLowerCase().includes(q)
      ) {
        seen.add(key);
        hits.push(card);
      }
      if (hits.length >= 6) break;
    }
    return hits;
  }, [inputText]);

  const runTranslate = async (
    overrideText?: string,
    overrideDirection?: 'vi-to-en' | 'en-to-vi'
  ) => {
    const query = (overrideText ?? inputText).trim();
    const dir = overrideDirection ?? direction;
    if (!query) return;

    setIsLoading(true);
    setErrorMsg(null);
    try {
      const resp = await fetch('/api/translate-example', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: query,
          direction: dir,
          grade: activeGrade,
        }),
      });
      const json = await resp.json();
      if (!resp.ok || !json.data) {
        throw new Error(json.error || 'Không thể dịch văn bản lúc này.');
      }
      setResult(json.data);
    } catch (err: any) {
      setErrorMsg(
        err.message ||
          'Máy chủ AI đang bận. Bạn vẫn có thể xem các thẻ từ khớp sẵn trong chương trình bên dưới.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSwapDirection = () => {
    const nextDir = direction === 'vi-to-en' ? 'en-to-vi' : 'vi-to-en';
    setDirection(nextDir);
    if (result?.translatedText) {
      setInputText(result.translatedText);
    }
  };

  const handleCopy = (val: string, key: string) => {
    navigator.clipboard.writeText(val);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  return (
    <div className="max-w-6xl mx-auto py-8 px-4 sm:px-6 lg:px-8 space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-100 text-sky-900 text-xs font-bold">
            <Languages className="w-3.5 h-3.5 text-sky-700" />
            <span>K2000 (Update 1) • Phiên bản 4.0 • Dịch Việt → Anh &amp; Xem Ví Dụ Từ Vựng</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Google Dịch Tiếng Việt → Tiếng Anh &amp; Giải Nghĩa Ví Dụ Chữ
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            Nhập chữ Tiếng Việt để dịch chuẩn sang Tiếng Anh, hoặc nhập từ Tiếng Anh bất kỳ để biết &ldquo;cái chữ này là gì?&rdquo; kèm phiên âm IPA và 3 câu ví dụ song ngữ.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onBackToVocab && (
            <button
              type="button"
              onClick={onBackToVocab}
              className="px-4 py-2.5 rounded-2xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-bold text-xs flex items-center gap-1.5 transition-colors"
            >
              <BookOpen className="w-4 h-4" />
              <span>Về Kho Từ Vựng Lớp {activeGrade}</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Translator Card */}
      <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5">
        {/* Direction Switch Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDirection('vi-to-en')}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all ${
                direction === 'vi-to-en'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Tiếng Việt → Tiếng Anh
            </button>

            <button
              type="button"
              onClick={handleSwapDirection}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"
              title="Đảo chiều dịch"
            >
              <ArrowRightLeft className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setDirection('en-to-vi')}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all ${
                direction === 'en-to-vi'
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Xem Ví Dụ Chữ Tiếng Anh → Việt
            </button>
          </div>

          <div className="text-[11px] font-bold text-slate-500">
            Ưu tiên ngữ cảnh SGK Global Success Lớp {activeGrade}
          </div>
        </div>

        {/* Input & Output Split */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Source Input */}
          <div className="space-y-3">
            <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wide block">
              {direction === 'vi-to-en'
                ? 'Nhập từ hoặc câu Tiếng Việt muốn dịch sang Tiếng Anh'
                : 'Nhập chữ / cụm từ Tiếng Anh muốn xem ví dụ & giải nghĩa'}
            </label>
            <textarea
              rows={4}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                  void runTranslate();
                }
              }}
              placeholder={
                direction === 'vi-to-en'
                  ? 'Ví dụ: giữ gìn truyền thống gia đình, năng lượng tái tạo, tôi muốn học giỏi tiếng Anh...'
                  : 'Ví dụ: artisan, generation gap, sustainable, heritage...'
              }
              className="w-full p-4 rounded-2xl border-2 border-slate-200 focus:border-indigo-500 focus:outline-hidden text-sm font-medium bg-slate-50/70"
            />
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => void runTranslate()}
                disabled={!inputText.trim() || isLoading}
                className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-700 hover:to-sky-700 disabled:opacity-40 text-white font-black text-xs shadow-sm flex items-center gap-2 transition-all"
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Search className="w-4 h-4" />
                )}
                <span>
                  {isLoading
                    ? 'Đang dịch & tạo ví dụ...'
                    : direction === 'vi-to-en'
                    ? 'Dịch sang Tiếng Anh & Xem Ví Dụ'
                    : 'Xem Ví Dụ Cái Chữ Là Gì?'}
                </span>
              </button>

              {inputText && (
                <button
                  type="button"
                  onClick={() => {
                    setInputText('');
                    setResult(null);
                    setErrorMsg(null);
                  }}
                  className="px-3 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
                >
                  Xóa chữ
                </button>
              )}
            </div>

            {/* Quick Suggestion Chips */}
            <div className="pt-1 space-y-1.5">
              <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
                <span>
                  {direction === 'vi-to-en'
                    ? 'Thử nhanh cụm Tiếng Việt:'
                    : 'Thử xem ví dụ các từ hay thi:'}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(direction === 'vi-to-en'
                  ? SAMPLE_VIETNAMESE_QUERIES
                  : SAMPLE_ENGLISH_WORDS
                ).map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      setInputText(item);
                      void runTranslate(item, direction);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-indigo-100 text-slate-800 text-[11px] font-semibold transition-colors"
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Translation Output Panel */}
          <div className="rounded-2xl border-2 border-indigo-100 bg-indigo-50/40 p-5 flex flex-col justify-between space-y-4">
            {result ? (
              <>
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-wide text-indigo-700">
                      {result.directionUsed === 'vi-to-en'
                        ? 'Kết quả Tiếng Anh chuẩn'
                        : 'Giải nghĩa Tiếng Việt'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => speakEnglish(result.wordOrPhrase || result.translatedText)}
                        className="px-2.5 py-1 rounded-lg bg-white border border-indigo-200 text-indigo-700 hover:bg-indigo-100 text-[11px] font-bold flex items-center gap-1"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Nghe phát âm</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy(result.translatedText, 'translated')}
                        className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 text-[11px] font-bold flex items-center gap-1"
                      >
                        {copiedKey === 'translated' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>Copy</span>
                      </button>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-white border border-indigo-200 space-y-1.5">
                    <div className="text-xl sm:text-2xl font-black text-indigo-950 break-words">
                      {result.translatedText}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-slate-600">
                        {result.phonetic}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 font-bold text-[11px]">
                        {result.partOfSpeech}
                      </span>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-white border border-slate-200 space-y-1">
                    <div className="text-[11px] font-extrabold text-emerald-800 uppercase">
                      Cái chữ này là gì? (Giải thích dễ hiểu)
                    </div>
                    <p className="text-sm font-bold text-slate-900">{result.meaningVi}</p>
                    {result.meaningSummary && (
                      <p className="text-xs text-slate-600 leading-relaxed pt-1">
                        {result.meaningSummary}
                      </p>
                    )}
                  </div>
                </div>

                {result.collocations && result.collocations.length > 0 && (
                  <div className="text-xs bg-white/80 rounded-xl p-3 border border-indigo-100">
                    <strong className="text-indigo-900">Cụm từ đi kèm hay gặp: </strong>
                    <span className="text-slate-700">{result.collocations.join(' • ')}</span>
                  </div>
                )}
              </>
            ) : (
              <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center p-4 space-y-2 text-slate-500">
                <Languages className="w-10 h-10 text-indigo-300" />
                <p className="text-sm font-bold text-slate-700">
                  Kết quả dịch &amp; giải thích ví dụ chữ sẽ hiện tại đây
                </p>
                <p className="text-xs max-w-sm">
                  Nhập câu Tiếng Việt (hoặc 1 từ Tiếng Anh) bên trái rồi bấm nút để xem bản dịch chuẩn, phiên âm IPA và 3 câu ví dụ song ngữ.
                </p>
              </div>
            )}
          </div>
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* AI Example Sentences Grid */}
        {result && result.examples && result.examples.length > 0 && (
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>
                  3 Câu Ví Dụ Áp Dụng Từ &ldquo;{result.wordOrPhrase}&rdquo;
                </span>
              </h2>
              {result.synonymsOrNotes && (
                <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 px-3 py-1 rounded-lg border border-indigo-200">
                  {result.synonymsOrNotes}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {result.examples.map((ex, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col justify-between space-y-2"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded-md bg-indigo-600 text-white text-[10px] font-black">
                        Ví dụ {idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => speakEnglish(ex.en)}
                        className="p-1.5 rounded-lg bg-white border border-slate-200 text-indigo-600 hover:bg-indigo-50"
                        title="Nghe đọc câu ví dụ"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-sm font-bold text-slate-900 leading-snug">
                      {highlightTermInSentence(ex.en, result.wordOrPhrase)}
                    </p>
                    <p className="text-xs text-slate-600">→ {ex.vi}</p>
                  </div>
                  {ex.note && (
                    <div className="pt-2 border-t border-slate-200 text-[11px] font-medium text-indigo-800">
                      {ex.note}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Instant Curriculum Dictionary Lookup Matches (Grades 8, 9, 11, 12) */}
      {localMatches.length > 0 && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-2">
              <Layers className="w-4 h-4 text-emerald-600" />
              <span>Từ Vựng Khớp Sẵn Trong SGK Global Success (Lớp 8 • 9 • 11 • 12)</span>
            </h2>
            <span className="text-xs text-slate-500">
              Tra nhanh ngoại tuyến không cần chờ mạng
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {localMatches.map((card) => (
              <div
                key={`${card.id}-${card.gradeNum}`}
                className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-900 text-[10px] font-extrabold">
                    {card.gradeLabel} • Unit {card.unit}
                  </span>
                  <button
                    type="button"
                    onClick={() => speakEnglish(card.word)}
                    className="p-1 rounded-lg text-indigo-600 hover:bg-indigo-100"
                    title="Nghe phát âm"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>

                <div>
                  <div className="text-base font-black text-slate-900">{card.word}</div>
                  <div className="text-[11px] font-mono text-slate-500">
                    {card.phonetic} • {card.partOfSpeech}
                  </div>
                  <div className="text-xs font-bold text-indigo-800 mt-1">
                    Nghĩa: {card.vietnameseMeaning}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-xs space-y-1">
                  <p className="font-semibold text-slate-800">
                    {highlightTermInSentence(card.exampleEn, card.word)}
                  </p>
                  <p className="text-[11px] text-slate-500">→ {card.exampleVi}</p>
                </div>

                {onSwitchGrade && card.gradeNum !== activeGrade && (
                  <button
                    type="button"
                    onClick={() => onSwitchGrade(card.gradeNum)}
                    className="text-[11px] font-bold text-indigo-700 hover:underline"
                  >
                    Chuyển sang học {card.gradeLabel} →
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
