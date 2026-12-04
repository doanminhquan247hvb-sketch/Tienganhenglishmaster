import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Sparkles,
  Send,
  Volume2,
  Copy,
  Check,
  Bot,
  User,
  Lightbulb,
  Paperclip,
  Upload,
  Database,
  HeartHandshake,
  FileText,
  RefreshCw,
  ArrowRight,
  AlertCircle,
  Compass,
} from 'lucide-react';
import { speakEnglish } from '../utils/speech';
import { AppGrade, Question, StudentProfile, UserExamSubmission } from '../types';
import {
  mergeExtractedQuestionsIntoBank,
  importQuestionsFromJSON,
  importQuestionsFromCSV,
  getStoredQuestionBank,
} from '../services/storage';

interface QuickLaunchAction {
  label: string;
  tabId: string;
  grade?: AppGrade;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
  suggestedActions?: QuickLaunchAction[];
  importedBankInfo?: {
    fileName: string;
    addedCount: number;
    skippedCount: number;
    totalCount: number;
    sampleQuestions: Question[];
  };
}

export interface AITutorChatProps {
  profile: StudentProfile;
  submissions: UserExamSubmission[];
  activeGrade: AppGrade;
  initialMistakes?: Question[];
  onClearInitialMistakes?: () => void;
  onQuestionBankUpdated?: () => void;
  onOpenQuestionBank?: () => void;
  onOpenExamGenerator?: () => void;
  onNavigateTab?: (tabId: string, grade?: AppGrade) => void;
}

const DIAGNOSTIC_STRUGGLE_PROMPTS = [
  '/help',
  'Giới thiệu các tính năng hay & điểm mới bản K2000 (Update 1) • Bản chính thức đang cập nhật',
  'Em hay nhầm thì động từ, Chatbot giảng chậm lại giúp em chỗ nhận biết nhé',
  'Em chưa hiểu cách đổi từ loại Danh/Động/Tính/Trạng trong Word Form',
  'Hướng dẫn em dùng Khóa Sửa Lỗi Sai ≤ 120s (+500 xu) & Tin học Python',
  'Mình có file đề tiếng Anh muốn gửi để cập nhật vào Ngân hàng câu hỏi',
];

const CHAT_SESSION_KEY = 'em_chatbot_history_k1775_v1';

interface MistakeItem {
  question: string;
  topic: string;
  unit: number;
  userAnswer: string;
  correctAnswer: string;
}

export const AITutorChat: React.FC<AITutorChatProps> = ({
  profile,
  submissions,
  activeGrade,
  initialMistakes,
  onClearInitialMistakes,
  onQuestionBankUpdated,
  onOpenQuestionBank,
  onOpenExamGenerator,
  onNavigateTab,
}) => {
  const recentMistakes = useMemo<MistakeItem[]>(() => {
    if (initialMistakes && initialMistakes.length > 0) {
      return initialMistakes.slice(0, 6).map((q) => ({
        question: q.question,
        topic: q.topic || 'Ngữ pháp',
        unit: q.unit || 1,
        userAnswer: '',
        correctAnswer: q.correctAnswer,
      }));
    }

    const latestSub = submissions[0];
    if (!latestSub) return [];

    const wrongItems: MistakeItem[] = [];
    if (Array.isArray(latestSub.gradingDetails) && latestSub.gradingDetails.length > 0) {
      for (const d of latestSub.gradingDetails) {
        if (!d.isCorrect) {
          wrongItems.push({
            question: d.question.question,
            topic: d.question.topic || 'Ngữ pháp',
            unit: d.question.unit || 1,
            userAnswer: d.userAnswer || '(bỏ trống)',
            correctAnswer: d.correctAnswer,
          });
        }
      }
    } else if (Array.isArray(latestSub.questions)) {
      for (const q of latestSub.questions) {
        const userAns = latestSub.answers?.[q.id];
        if (userAns !== undefined && userAns !== q.correctAnswer) {
          wrongItems.push({
            question: q.question,
            topic: q.topic || 'Ngữ pháp',
            unit: q.unit || 1,
            userAnswer: userAns || '(bỏ trống)',
            correctAnswer: q.correctAnswer,
          });
        }
      }
    }
    return wrongItems.slice(0, 6);
  }, [initialMistakes, submissions]);

  const buildWelcomeMessage = (): ChatMessage => {
    const firstName = (profile.name || 'bạn').trim().split(' ').pop() || 'bạn';
    const weakList = (profile.weakTopics || []).slice(0, 2);
    const hasMistakes = recentMistakes.length > 0 || (submissions[0]?.scoreOutOf10 ?? 10) < 8;

    let checkInLine = '';
    if (recentMistakes.length > 0) {
      const sampleTopics = Array.from(new Set(recentMistakes.map((m) => m.topic)))
        .slice(0, 2)
        .join(', ');
      checkInLine = `\n\nChatbot nhận thấy ở bài làm vừa rồi, ${firstName} bị vướng ${recentMistakes.length} câu (như phần: ${sampleTopics}). Đừng lo nhé! Cho Chatbot hỏi thật là lúc làm các câu này em đang thấy khó ở điểm nào để mình gỡ chậm từng bước một nha!`;
    } else if (hasMistakes && weakList.length > 0) {
      checkInLine = `\n\nChatbot thấy phần "${weakList[0]}" đôi khi vẫn làm bạn hơi lúng túng. Hôm nay bạn đang thấy khó hiểu đoạn nào nhất?`;
    }

    const introLine =
      `\n\n🌟 Giới thiệu nhanh tính năng nổi bật bản K2000 (Update 1) • Bản chính thức đang cập nhật (Phiên bản 4.0):\n` +
      `• Lịch sử giáo viên vi phạm đạo đức (đọc nguyên bản từ file Word .docx) & Lịch sử điểm tiếng Anh thực tế.\n` +
      `• Lịch mở khóa theo ngày từ tháng 12/2026 – 01/2027 & bảo trì tài khoản Google (01/01–07/01/2027).\n` +
      `• Nhạc nền tách riêng Nhạc Thường (Không Pro) & Nhạc Pro (Độc quyền Pro) cùng Startup Windows 10 đồng nhất.\n` +
      `• Thử thách số – Mùa 3: 12 thầy cô, Lưu trữ Phần 1 (08/01/2027) & Phần 2 (≥ 30 tuần).`;

    return {
      id: `msg-welcome-${Date.now()}`,
      role: 'assistant',
      text: `Chào ${firstName}! Mình là Chatbot Hỗ Trợ Học Tập Tiếng Anh (Lớp ${activeGrade} Global Success).${checkInLine}${introLine}\n\nBạn muốn mở nhanh mục nào hoặc hỏi bài gì ngay bây giờ?`,
      timestamp: Date.now(),
      suggestedActions: [
        { label: 'Khóa Sửa Lỗi +500 xu', tabId: 'mistakes' },
        { label: 'Tin học: Python Kết nối dữ liệu', tabId: 'informatics_python' },
        { label: 'Mở Dịch Việt → Anh & Ví dụ', tabId: 'translate_examples' },
        { label: 'Tạo Đề Thi Thử', tabId: 'exam', grade: activeGrade },
      ],
    };
  };

  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    if (initialMistakes && initialMistakes.length > 0) {
      return [buildWelcomeMessage()];
    }
    try {
      const raw = sessionStorage.getItem(CHAT_SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return [buildWelcomeMessage()];
  });

  const [inputValue, setInputValue] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isExtractingFile, setIsExtractingFile] = useState<boolean>(false);
  const [isDraggingOver, setIsDraggingOver] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [bankCount, setBankCount] = useState<number>(() => getStoredQuestionBank().length);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(CHAT_SESSION_KEY, JSON.stringify(messages.slice(-40)));
    } catch {
      // ignore quota issues
    }
  }, [messages]);

  useEffect(() => {
    if (initialMistakes && initialMistakes.length > 0) {
      const promptMsg: ChatMessage = {
        id: `bot-mistake-checkin-${Date.now()}`,
        role: 'assistant',
        text: `Chatbot thấy em vừa chuyển ${initialMistakes.length} câu làm sai sang đây để hỏi kỹ hơn. Cho Chatbot hỏi: ở câu "${initialMistakes[0].question.slice(0, 90)}...", em đang bị vướng nhất ở bước nào (chưa nhớ nghĩa từ, nhầm thì hay sai cấu trúc câu)? Hãy kể cho Chatbot nghe để giảng thật chậm nhé!`,
        timestamp: Date.now(),
        suggestedActions: [
          { label: 'Tra Ví Dụ Từ Khó', tabId: 'translate_examples' },
          { label: `Ôn Ngữ Pháp Lớp ${activeGrade}`, tabId: 'grammar', grade: activeGrade },
        ],
      };
      setMessages((prev) => [...prev, promptMsg]);
      onClearInitialMistakes?.();
    }
  }, [initialMistakes, onClearInitialMistakes, activeGrade]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading, isExtractingFile]);

  const triggerQuickLaunch = (action: QuickLaunchAction) => {
    if (onNavigateTab) {
      onNavigateTab(action.tabId, action.grade);
      return;
    }
    if (action.tabId === 'bank') onOpenQuestionBank?.();
    else if (action.tabId === 'exam') onOpenExamGenerator?.();
  };

  const handleSend = async (textToSend?: string) => {
    const text = (textToSend || inputValue).trim();
    if (!text || isLoading || isExtractingFile) return;

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text,
      timestamp: Date.now(),
    };

    const nextHistory = [...messages, userMessage];
    setMessages(nextHistory);
    setInputValue('');

    // Command /help -> tự động chuyển sang mục Hướng dẫn sử dụng (help_guide)
    const lowerCmd = text.toLowerCase();
    if (lowerCmd === '/help' || lowerCmd.startsWith('/help ')) {
      const helpReplyMsg: ChatMessage = {
        id: `bot-help-redirect-${Date.now()}`,
        role: 'assistant',
        text:
          '📖 Đã nhận câu lệnh `/help`! Chatbot đang tự động chuyển bạn qua mục **Hướng dẫn sử dụng (Help)** — nơi tổng hợp hướng dẫn chi tiết toàn bộ tính năng, Startup Windows 7 H10 - 5 / Pro, Thử thách số Mùa 3 và Kênh chính thống.',
        timestamp: Date.now(),
        suggestedActions: [
          { label: 'Mở Hướng dẫn sử dụng (Help)', tabId: 'help_guide' },
        ],
      };
      setMessages((prev) => [...prev, helpReplyMsg]);
      window.setTimeout(() => {
        onNavigateTab?.('help_guide');
      }, 150);
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch('/api/tutor-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          chatHistory: messages.slice(-12).map((m) => ({ role: m.role, text: m.text })),
          studentContext: {
            studentName: profile.name,
            activeGrade,
            averageScore: profile.averageScore,
            weakTopics: profile.weakTopics,
            recentMistakes,
          },
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.reply) {
        throw new Error(data.error || 'Không nhận được phản hồi từ Chatbot');
      }

      const actions: QuickLaunchAction[] = Array.isArray(data.suggestedActions)
        ? data.suggestedActions
            .filter((a: any) => a && typeof a.label === 'string' && typeof a.tabId === 'string')
            .map((a: any) => ({
              label: a.label,
              tabId: a.tabId,
              grade:
                a.grade === 8 || a.grade === 9 || a.grade === 11 || a.grade === 12
                  ? (a.grade as AppGrade)
                  : undefined,
            }))
        : [];

      const botMessage: ChatMessage = {
        id: `bot-${Date.now()}`,
        role: 'assistant',
        text: data.reply,
        timestamp: Date.now(),
        suggestedActions: actions.length > 0 ? actions : undefined,
      };
      setMessages((prev) => [...prev, botMessage]);
    } catch (err: any) {
      console.error('Chatbot error', err);
      const errorMessage: ChatMessage = {
        id: `bot-err-${Date.now()}`,
        role: 'assistant',
        text: `Rất tiếc, Chatbot gặp trục trặc kết nối (${err.message || 'Lỗi server'}). Em hãy thử gửi lại câu hỏi hoặc bấm mở nhanh các mục học bên dưới nhé!`,
        timestamp: Date.now(),
        suggestedActions: [
          { label: 'Mở Dịch Việt → Anh & Ví dụ', tabId: 'translate_examples' },
          { label: `Từ Vựng Lớp ${activeGrade}`, tabId: 'vocabulary', grade: activeGrade },
        ],
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const readFileAsBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error(`Không thể đọc tệp ${file.name}`));
      reader.readAsDataURL(file);
    });

  const handleExamFilesUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || isExtractingFile) return;
    const files = Array.from(fileList);

    setIsExtractingFile(true);
    for (const file of files) {
      const userUploadNotice: ChatMessage = {
        id: `user-file-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        role: 'user',
        text: `📎 Đã gửi file đề tiếng Anh: ${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB) — nhờ Chatbot tách câu hỏi và cập nhật vào Ngân hàng câu hỏi.`,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, userUploadNotice]);

      try {
        const lower = file.name.toLowerCase();
        if (lower.endsWith('.json')) {
          const text = await file.text();
          const res = importQuestionsFromJSON(text);
          const totalNow = getStoredQuestionBank().length;
          setBankCount(totalNow);
          onQuestionBankUpdated?.();

          setMessages((prev) => [
            ...prev,
            {
              id: `bot-file-ok-${Date.now()}`,
              role: 'assistant',
              text: res.success
                ? `Tuyệt vời! Chatbot đã nhập trực tiếp ${res.count} câu hỏi từ "${file.name}" vào Ngân hàng câu hỏi (tổng hiện có ${totalNow} câu).\n\nBạn còn file đề tiếng Anh nào nữa không? Cứ gửi tiếp để Ngân hàng câu hỏi được cập nhật liên tục nhé!`
                : `File JSON "${file.name}" chưa đúng định dạng mảng câu hỏi (${res.error || 'Lỗi định dạng'}).`,
              timestamp: Date.now(),
            },
          ]);
          continue;
        }

        if (lower.endsWith('.csv')) {
          const text = await file.text();
          const res = importQuestionsFromCSV(text);
          const totalNow = getStoredQuestionBank().length;
          setBankCount(totalNow);
          onQuestionBankUpdated?.();

          setMessages((prev) => [
            ...prev,
            {
              id: `bot-file-csv-${Date.now()}`,
              role: 'assistant',
              text: res.success
                ? `Đã cập nhật ${res.count} câu hỏi từ file CSV "${file.name}" vào Ngân hàng câu hỏi (tổng ${totalNow} câu)! Bạn có muốn gửi thêm đề mới hoặc mở ra luyện tập luôn không?`
                : `Không đọc được file CSV "${file.name}": ${res.error}`,
              timestamp: Date.now(),
            },
          ]);
          continue;
        }

        const isPlainText =
          lower.endsWith('.txt') || lower.endsWith('.md') || file.type.startsWith('text/');
        const textContent = isPlainText ? await file.text() : '';
        const fileBase64 = isPlainText ? '' : await readFileAsBase64(file);

        const res = await fetch('/api/extract-exam-questions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileName: file.name,
            mimeType: file.type || 'application/octet-stream',
            fileBase64,
            textContent,
            defaultGrade: activeGrade,
          }),
        });

        const data = await res.json();
        if (!res.ok || !data.success || !Array.isArray(data.questions)) {
          throw new Error(data.error || 'Không tách được câu hỏi từ tệp đề này.');
        }

        const mergeResult = mergeExtractedQuestionsIntoBank(
          data.questions.map((q: any) => ({
            ...q,
            grade: q.grade || activeGrade,
            bookSeries: 'Global Success',
          }))
        );
        setBankCount(mergeResult.totalCount);
        onQuestionBankUpdated?.();

        const botSuccessMsg: ChatMessage = {
          id: `bot-extracted-${Date.now()}`,
          role: 'assistant',
          text:
            `✅ Đã xử lý xong file "${file.name}"!\n` +
            `• Tóm tắt đề: ${data.summaryVi}\n` +
            `• Đã thêm mới ${mergeResult.addedCount} câu hỏi vào Ngân hàng câu hỏi${
              mergeResult.skippedCount > 0 ? ` (bỏ qua ${mergeResult.skippedCount} câu trùng lặp)` : ''
            }.\n` +
            `• Tổng kho Ngân hàng câu hỏi hiện tại: ${mergeResult.totalCount} câu.\n\n` +
            `Bạn có muốn Chatbot giải thích câu nào khó trong đề vừa gửi, hoặc gửi thêm file đề tiếng Anh khác để cập nhật liên tục nữa không?`,
          timestamp: Date.now(),
          importedBankInfo: {
            fileName: file.name,
            addedCount: mergeResult.addedCount,
            skippedCount: mergeResult.skippedCount,
            totalCount: mergeResult.totalCount,
            sampleQuestions: data.questions.slice(0, 3),
          },
        };
        setMessages((prev) => [...prev, botSuccessMsg]);
      } catch (err: any) {
        setMessages((prev) => [
          ...prev,
          {
            id: `bot-file-err-${Date.now()}`,
            role: 'assistant',
            text: `Chatbot chưa đọc được file "${file.name}": ${
              err.message || 'Định dạng không hỗ trợ hoặc lỗi kết nối'
            }. Bạn có thể thử lưu thành .docx, .pdf, .txt hoặc chụp ảnh rõ nét đề thi rồi gửi lại nhé!`,
            timestamp: Date.now(),
          },
        ]);
      }
    }
    setIsExtractingFile(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleResetConversation = () => {
    const fresh = buildWelcomeMessage();
    setMessages([fresh]);
    try {
      sessionStorage.setItem(CHAT_SESSION_KEY, JSON.stringify([fresh]));
    } catch {
      // ignore
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="max-w-4xl mx-auto py-6 px-4 space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-3xl border border-gray-200 shadow-2xs">
        <div className="flex items-center gap-4">
          <div className="w-13 h-13 rounded-2xl bg-gradient-to-tr from-indigo-600 to-purple-600 text-white flex items-center justify-center font-black text-xl shadow-md shadow-indigo-200 shrink-0">
            <Bot className="w-7 h-7" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-black text-gray-900">
                Chatbot Hỗ Trợ &amp; Giới Thiệu Tính Năng
              </h1>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Luôn lắng nghe &amp; mở nhanh tính năng
              </span>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Lớp {activeGrade} Global Success (8·9·11·12) • Giới thiệu tính năng, giảng chậm khi sai &amp; nhận file đề ({bankCount} câu).
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleResetConversation}
          className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 self-start sm:self-center shrink-0"
          title="Bắt đầu cuộc trò chuyện mới"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Hỏi mới</span>
        </button>
      </div>

      {/* Continuous English Exam File Prompt Banner */}
      <div className="bg-gradient-to-r from-indigo-50 via-purple-50 to-emerald-50 rounded-3xl border-2 border-indigo-200/80 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-black text-indigo-800 uppercase tracking-wide">
            <Database className="w-3.5 h-3.5 text-emerald-600" />
            <span>Cập Nhật Ngân Hàng Câu Hỏi Liên Tục • Hiện có {bankCount} câu</span>
          </div>
          <p className="text-xs text-slate-700 font-semibold leading-relaxed">
            Bạn có file đề tiếng Anh sau khi làm bài (.docx, .pdf, .txt, .json, .csv, ảnh đề thi) muốn gửi để Chatbot tự tách câu hỏi và cập nhật liên tục vào Ngân hàng không?
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isExtractingFile}
            className="px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-black text-xs shadow-sm flex items-center gap-1.5 transition-all"
          >
            <Upload className="w-4 h-4" />
            <span>{isExtractingFile ? 'Đang tách đề...' : 'Gửi File Đề Tiếng Anh'}</span>
          </button>

          {onOpenQuestionBank && (
            <button
              type="button"
              onClick={onOpenQuestionBank}
              className="px-3.5 py-2.5 rounded-2xl bg-white hover:bg-slate-50 text-indigo-800 border border-indigo-200 font-bold text-xs flex items-center gap-1 transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Xem Ngân hàng</span>
            </button>
          )}
        </div>
      </div>

      {/* Empathetic & Feature-Intro Quick Prompts */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
          <HeartHandshake className="w-3.5 h-3.5 text-rose-500" />
          <span>Chọn nhanh câu hỏi hoặc yêu cầu Chatbot giới thiệu tính năng:</span>
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {DIAGNOSTIC_STRUGGLE_PROMPTS.map((prompt, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                if (idx === DIAGNOSTIC_STRUGGLE_PROMPTS.length - 1) {
                  fileInputRef.current?.click();
                } else {
                  handleSend(prompt);
                }
              }}
              className="py-1.5 px-3 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-900 border border-purple-200/70 text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 shrink-0"
            >
              <Lightbulb className="w-3 h-3 text-amber-500" />
              <span>{prompt}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Chat Messages Box */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingOver(true);
        }}
        onDragLeave={() => setIsDraggingOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingOver(false);
          handleExamFilesUpload(e.dataTransfer.files);
        }}
        className={`bg-white rounded-3xl border-2 shadow-2xs h-[520px] flex flex-col overflow-hidden transition-colors relative ${
          isDraggingOver ? 'border-indigo-500 bg-indigo-50/40' : 'border-gray-200'
        }`}
      >
        {isDraggingOver && (
          <div className="absolute inset-0 z-20 bg-indigo-900/75 backdrop-blur-xs flex flex-col items-center justify-center text-white p-6 text-center pointer-events-none">
            <Upload className="w-12 h-12 text-amber-300 mb-2 animate-bounce" />
            <p className="text-base font-black">Thả file đề tiếng Anh vào đây</p>
            <p className="text-xs text-indigo-100 mt-1">
              Chatbot sẽ tự động tách câu hỏi và cập nhật liên tục vào Ngân hàng câu hỏi
            </p>
          </div>
        )}

        <div className="flex-1 p-5 sm:p-6 overflow-y-auto space-y-5">
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex gap-3 max-w-[90%] ${isUser ? 'ml-auto flex-row-reverse' : ''}`}
              >
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-xs font-bold ${
                    isUser
                      ? 'bg-indigo-600 text-white'
                      : 'bg-gradient-to-tr from-indigo-600 to-purple-600 text-white'
                  }`}
                >
                  {isUser ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                </div>

                <div className="space-y-2">
                  <div
                    className={`p-4 rounded-3xl text-xs sm:text-sm leading-relaxed whitespace-pre-line shadow-2xs ${
                      isUser
                        ? 'bg-indigo-600 text-white rounded-tr-xs'
                        : 'bg-gray-50 border border-gray-200/80 text-gray-800 rounded-tl-xs'
                    }`}
                  >
                    {msg.text}

                    {!isUser && msg.suggestedActions && msg.suggestedActions.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-slate-200/80 flex flex-wrap gap-2">
                        {msg.suggestedActions.map((action, aIdx) => (
                          <button
                            key={aIdx}
                            type="button"
                            onClick={() => triggerQuickLaunch(action)}
                            className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs inline-flex items-center gap-1.5 shadow-2xs transition-colors"
                          >
                            <Compass className="w-3.5 h-3.5" />
                            <span>{action.label}</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        ))}
                      </div>
                    )}

                    {msg.importedBankInfo && (
                      <div className="mt-3 pt-3 border-t border-gray-200 space-y-2">
                        {msg.importedBankInfo.sampleQuestions.length > 0 && (
                          <div className="bg-white rounded-2xl p-3 border border-indigo-100 space-y-1.5 text-xs">
                            <div className="font-black text-indigo-900">
                              Xem nhanh câu hỏi vừa nạp vào Ngân hàng:
                            </div>
                            {msg.importedBankInfo.sampleQuestions.map((sq, sIdx) => (
                              <div key={sIdx} className="text-gray-700 border-l-2 border-indigo-300 pl-2">
                                <span className="font-bold">Câu {sIdx + 1}:</span> {sq.question}{' '}
                                <span className="text-emerald-700 font-bold">
                                  → Đáp án: {sq.correctAnswer}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {onOpenQuestionBank && (
                            <button
                              type="button"
                              onClick={onOpenQuestionBank}
                              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1"
                            >
                              <Database className="w-3.5 h-3.5" />
                              <span>Mở Ngân hàng câu hỏi ({msg.importedBankInfo.totalCount})</span>
                            </button>
                          )}
                          {onOpenExamGenerator && (
                            <button
                              type="button"
                              onClick={onOpenExamGenerator}
                              className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-1"
                            >
                              <span>Tạo đề ôn tập mới</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {!isUser && (
                    <div className="flex items-center gap-2 pl-2 text-gray-400">
                      <button
                        type="button"
                        onClick={() => speakEnglish(msg.text)}
                        className="hover:text-indigo-600 transition-colors p-1"
                        title="Nghe đọc nội dung"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(msg.text, msg.id)}
                        className="hover:text-indigo-600 transition-colors p-1"
                        title="Sao chép nội dung"
                      >
                        {copiedId === msg.id ? (
                          <Check className="w-3.5 h-3.5 text-green-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {(isLoading || isExtractingFile) && (
            <div className="flex gap-3 max-w-[80%]">
              <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4" />
              </div>
              <div className="p-4 rounded-3xl bg-gray-50 border border-gray-200 rounded-tl-xs flex items-center gap-2 text-xs text-gray-600 font-medium">
                <div className="w-2 h-2 rounded-full bg-indigo-600 animate-bounce" />
                <div className="w-2 h-2 rounded-full bg-indigo-600 animate-bounce [animation-delay:0.2s]" />
                <div className="w-2 h-2 rounded-full bg-indigo-600 animate-bounce [animation-delay:0.4s]" />
                <span>
                  {isExtractingFile
                    ? 'Chatbot đang đọc file đề tiếng Anh & cập nhật Ngân hàng câu hỏi...'
                    : 'Chatbot đang xem kỹ chỗ bạn hỏi để giải thích & gợi ý mục học phù hợp...'}
                </span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Hidden multi-format file input */}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".docx,.pdf,.txt,.csv,.json,.md,image/*"
          onChange={(e) => handleExamFilesUpload(e.target.files)}
          className="hidden"
        />

        {/* Input Bar */}
        <div className="p-3.5 sm:p-4 bg-gray-50 border-t border-gray-100 flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isExtractingFile || isLoading}
            className="p-3 rounded-2xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 transition-colors shrink-0 disabled:opacity-50"
            title="Gửi file đề tiếng Anh (.docx, .pdf, .txt, ảnh) cập nhật Ngân hàng câu hỏi"
          >
            <Paperclip className="w-4 h-4" />
          </button>

          <input
            type="text"
            placeholder="Nhập /help để mở Hướng dẫn sử dụng, hỏi bài hoặc gửi file đề..."
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSend();
            }}
            disabled={isLoading || isExtractingFile}
            className="flex-1 py-3 px-4 rounded-2xl border border-gray-300 bg-white text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-indigo-500 font-medium disabled:opacity-50"
          />

          <button
            type="button"
            onClick={() => handleSend()}
            disabled={!inputValue.trim() || isLoading || isExtractingFile}
            className="py-3 px-4 sm:px-5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md shadow-indigo-200 transition-all flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Gửi</span>
          </button>
        </div>
      </div>

      {recentMistakes.length > 0 && (
        <div className="flex items-center gap-2 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-2xl px-4 py-2.5">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            Chatbot đã tự động nắm được <strong>{recentMistakes.length} câu sai gần nhất</strong> của bạn để hỏi thăm và hướng dẫn đúng trọng tâm.
          </span>
        </div>
      )}
    </div>
  );
};
