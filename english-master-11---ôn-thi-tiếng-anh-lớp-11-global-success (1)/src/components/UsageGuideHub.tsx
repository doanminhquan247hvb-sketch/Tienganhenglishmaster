import React from 'react';
import {
  HelpCircle,
  Terminal,
  Sparkles,
  BookOpen,
  FileDown,
  Trophy,
  Tv,
  Crown,
  Video,
  HardDrive,
  Monitor,
  ArrowRight,
  Sliders,
  Moon,
  ShieldCheck,
} from 'lucide-react';
import { AppGrade } from '../types';
import {
  ProMembershipState,
  canAccessOfficialChannel,
  hasActiveEducationTier,
  hasActiveProTier,
  isOwnerProEmail,
} from './EnglishMasterProHub';
import { LATEST_SITE_LABEL, LATEST_VERSION_TAG } from '../data/updateReleases';

interface UsageGuideHubProps {
  activeGrade: AppGrade;
  proMembership?: ProMembershipState;
  verifiedGoogleEmail?: string | null;
  onNavigateTab: (tabId: string) => void;
  onReplayStartup?: (overrideMode?: 'standard' | 'pro') => void;
}

export const UsageGuideHub: React.FC<UsageGuideHubProps> = ({
  activeGrade,
  proMembership,
  verifiedGoogleEmail,
  onNavigateTab,
  onReplayStartup,
}) => {
  const isPro = hasActiveProTier(proMembership);
  const isEdu = hasActiveEducationTier(proMembership);
  const hasOfficial = canAccessOfficialChannel(proMembership, verifiedGoogleEmail);
  const isTesterAdmin = isOwnerProEmail(verifiedGoogleEmail);

  const guideSections = [
    {
      id: 'chatbot-help',
      title: '1. Chatbot & Câu lệnh /help (Tự động mở Hướng dẫn)',
      badge: 'Lệnh /help',
      icon: Terminal,
      color: 'from-indigo-50 to-purple-50 border-indigo-200',
      steps: [
        'Mở mục Chatbot ở thanh điều hướng hoặc Trang chủ.',
        'Gõ đúng câu lệnh /help vào ô nhập tin nhắn rồi bấm Gửi (hoặc Enter).',
        'Hệ thống tự động nhận diện lệnh /help và chuyển ngay sang mục Hướng dẫn sử dụng này.',
        'Ngoài /help, bạn có thể kéo thả hoặc tải trực tiếp file đề tiếng Anh (.docx, .pdf, .txt, .json, .csv, ảnh) vào Chatbot để AI tự tách câu và lưu vào Ngân hàng câu hỏi.',
      ],
      actionLabel: 'Mở Chatbot ngay',
      actionTab: 'ai_tutor',
    },
    {
      id: 'win7-startup',
      title: '2. Startup Windows 7: Bản Thường (H10 - 5) & Bản Pro (H10-5 Pro)',
      badge: isEdu ? 'Đang bật Pro/Eduction' : 'Đang bật Thường',
      icon: Monitor,
      color: 'from-sky-50 to-indigo-50 border-sky-200',
      steps: [
        'Tài khoản Thường (chưa mua Pro/Eduction): Chạy startup "Windows 7 H10 - 5" với âm thanh khởi động truyền thống như cũ.',
        'Tài khoản đã mua Pro hoặc Eduction: Chạy startup "Windows 7 H10-5 Pro" và phát đoạn nhạc khởi động YouTube mới (3:17 – 3:28).',
        'Tài khoản quản trị doanminhquan247hvb@gmail.com được cấp quyền thử nghiệm trực tiếp cả 2 màn hình Startup (Chưa ĐK & Đã ĐK Pro/Eduction) ngay trên màn hình Startup hoặc ở thanh chân trang.',
      ],
      actionLabel: isEdu ? 'Xem lại Startup Windows 7 H10-5 Pro' : 'Xem lại Startup Windows 7 H10 - 5',
      onAction: () => onReplayStartup?.(),
    },
    {
      id: 'study-exams',
      title: `3. Học Tiếng Anh Global Success (Lớp ${activeGrade}) & Tin Học Python`,
      badge: '4 Khối: 8 • 9 • 11 • 12',
      icon: BookOpen,
      color: 'from-emerald-50 to-teal-50 border-emerald-200',
      steps: [
        'Chọn khối lớp (Lớp 8, Lớp 9 Mới, Lớp 11, Lớp 12) ngay trên thanh đầu trang.',
        'Ôn theo Unit, Từ vựng & Flashcards, Ngữ pháp, Word Form (GK I, K1173, K1190), Dịch Việt → Anh & Ví dụ.',
        'Làm bài thi thử (Setup màn hình đen Windows 7 Exam Good Luck!) để tích lũy Điểm ELO (thang 0–2500) và Vàng xu (1đ = 100 xu..10đ = 1000 xu).',
        'Vào Khóa Sửa Lỗi Sai ≤ 120s (+500 xu) và Tin học Python bằng tiếng Anh đơn giản (+100 vàng/lần học).',
      ],
      actionLabel: 'Mở Tạo Đề Thi Thử',
      actionTab: 'exam_generator',
    },
    {
      id: 'word-export',
      title: '4. Tạo & In Đề Word (.docx)',
      badge: isPro ? 'Pro: Tối đa 80 câu' : 'Thường: 60 / 40 câu',
      icon: FileDown,
      color: 'from-amber-50 to-yellow-50 border-amber-200',
      steps: [
        'Chọn số lượng câu hỏi, loại đề (Tổng hợp hoặc Trắc nghiệm / Tự luận đơn) và tải xuống tệp Word (.docx) chuẩn chỉnh.',
        'Tài khoản Thường hỗ trợ tối đa 60 câu tổng hợp / 40 câu đơn; tài khoản Pro mở tối đa 80 câu.',
      ],
      actionLabel: 'Mở Tạo & In Word (.docx)',
      actionTab: 'word_export',
    },
    {
      id: 'season-3',
      title: '5. Thử Thách Số – Mùa 3 (Tuần 11 • Vòng 11 → chuyển Vòng 12 • 12 Thầy Cô)',
      badge: 'Tuần 11 • Vòng 11→12',
      icon: Trophy,
      color: 'from-purple-50 to-amber-50 border-purple-200',
      steps: [
        'Phần 1 (Tuần 825 • kết thúc 08/01/2027) đã lưu trữ bảng xếp hạng chính thức 12 thầy cô cùng Points, Tích lũy, ELO (bằng số điểm) và biến động thứ hạng.',
        'Phần 2 hiện đang ở Tuần 11 (đang ngắm Vòng 11 → đang chuyển sang Vòng 12), giữ nguyên 12 thầy cô, tối thiểu 30 tuần (mốc 06/08/2027) và không tự kết thúc nếu quản trị viên chưa xác nhận.',
        'Chuyển đổi giữa "Bảng xếp hạng tổng" và "Bảng xếp hạng từng tuần". Tài khoản doanminhquan247hvb@gmail.com sau khi xác thực Google được quyền chỉnh sửa điểm/ELO/tích lũy, chốt tuần và khôi phục lịch sử.',
      ],
      actionLabel: 'Mở Thử Thách Số – Mùa 3',
      actionTab: 'number_challenge_s3',
    },
    {
      id: 'pro-official-meet',
      title: '6. Gói Eduction / Pro, Kênh Chính Thống Marble Race & Google Meet',
      badge: 'Pro > Eduction',
      icon: Crown,
      color: 'from-rose-50 to-amber-50 border-rose-200',
      steps: [
        'Quyền Pro > Tài khoản Eduction: Đăng ký Pro được mở luôn cả quyền Eduction (Word 80 câu, Drive 15 GB, Meet 120 phút/ngày); đăng ký Eduction chỉ mở quyền Eduction (không gồm Pro).',
        'Kênh chính thống Marble Race (không công khai): Chỉ tài khoản đã mua Eduction/Pro (hoặc 3 Gmail miễn phí được cấp phép) mới nhấn vào xem được.',
        'Google Meet (Hỏi thăm) giúp tạo phòng dạy Tiếng Anh cho ông bà/bố mẹ với phiên âm tiếng Việt siêu dễ đọc (15 phút/ngày miễn phí, 120 phút/ngày với Eduction/Pro).',
      ],
      actionLabel: hasOfficial ? 'Mở Kênh Chính Thống' : 'Xem Gói Eduction & Pro',
      actionTab: hasOfficial ? 'official_channel' : 'pro_strategy',
    },
  ];

  return (
    <div className="max-w-6xl mx-auto py-8 px-4 sm:px-6 lg:px-8 space-y-6">
      {/* Hero Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-indigo-950 via-indigo-900 to-purple-900 text-white p-6 sm:p-8 shadow-xl border border-indigo-400/30 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400 text-amber-950 text-xs font-black uppercase tracking-wider">
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Trung Tâm Trợ Giúp (Help) • Hướng Dẫn Sử Dụng</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              Hướng Dẫn Sử Dụng Toàn Bộ Hệ Thống ({LATEST_SITE_LABEL} • Phiên bản {LATEST_VERSION_TAG})
            </h1>
            <p className="text-xs sm:text-sm text-indigo-100 leading-relaxed">
              Mọi nút <strong>Help / Hướng dẫn</strong> trên hệ thống và câu lệnh{' '}
              <code className="px-2 py-0.5 rounded bg-white/15 text-amber-300 font-black">/help</code>{' '}
              trong Chatbot đều tự động đưa bạn đến trang hướng dẫn chi tiết này.
            </p>
          </div>

          <div className="flex flex-col gap-2 bg-white/10 border border-white/15 rounded-2xl p-4 text-xs min-w-[240px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-indigo-200 font-semibold">Gói hiện tại:</span>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-amber-950 font-black">
                {isPro ? 'Pro + Eduction' : isEdu ? 'Eduction' : 'Thường (Miễn phí)'}
              </span>
            </div>
            <div className="text-[11px] text-indigo-100">
              Startup hiện tại:{' '}
              <strong className="text-sky-300">
                {isEdu ? 'Windows 7 H10-5 Pro' : 'Windows 7 H10 - 5'}
              </strong>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('ai_tutor')}
              className="mt-1 px-3 py-1.5 rounded-xl bg-white text-indigo-950 hover:bg-indigo-50 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
              <span>Thử gõ /help ở Chatbot</span>
            </button>
          </div>
        </div>

        {/* Tester Admin Startup Switcher in Usage Guide */}
        {isTesterAdmin && onReplayStartup && (
          <div className="pt-3 border-t border-white/15 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-200">
              <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
              <span>
                Đặc quyền kiểm thử ({verifiedGoogleEmail}): Thử trực tiếp cả 2 màn hình Startup Windows 7
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onReplayStartup('standard')}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sky-200 border border-sky-400/40 text-xs font-black cursor-pointer"
              >
                Thử Startup Chưa ĐK: Windows 7 H10 - 5 (Nhạc cũ ♪)
              </button>
              <button
                type="button"
                onClick={() => onReplayStartup('pro')}
                className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-amber-950 text-xs font-black cursor-pointer"
              >
                Thử Startup Pro/Edu: Windows 7 H10-5 Pro (YouTube 3:17–3:28 ♪)
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 6 Structured Usage Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {guideSections.map((sec) => {
          const Icon = sec.icon;
          return (
            <section
              key={sec.id}
              className={`rounded-3xl bg-gradient-to-br ${sec.color} border p-6 shadow-xs flex flex-col justify-between gap-4`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-2xl bg-white text-indigo-700 flex items-center justify-center shadow-2xs shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h2 className="text-sm sm:text-base font-black text-slate-900">{sec.title}</h2>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-white/90 text-indigo-900 border border-indigo-200 text-[10px] font-black shrink-0">
                    {sec.badge}
                  </span>
                </div>

                <ul className="space-y-2 text-xs text-slate-700 leading-relaxed">
                  {sec.steps.map((step, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="w-5 h-5 rounded-full bg-white text-indigo-700 border border-indigo-200 font-black text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    if (sec.onAction) sec.onAction();
                    else if (sec.actionTab) onNavigateTab(sec.actionTab);
                  }}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
                >
                  <span>{sec.actionLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </section>
          );
        })}
      </div>

      {/* Quick Settings & Safety Info Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div className="rounded-2xl bg-white border border-slate-200 p-4 flex items-start gap-3">
          <Sliders className="w-5 h-5 text-purple-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-black text-slate-900">Giao diện Basic / Aero &amp; Màu chữ</div>
            <p className="text-slate-600 mt-0.5">
              Chuyển nhanh Basic (nền đặc rõ nét) / Aero (kính mờ) và tùy chọn màu chữ ở thanh trên cùng.
            </p>
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4 flex items-start gap-3">
          <HardDrive className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-black text-slate-900">Google Drive &amp; Google Meet</div>
            <p className="text-slate-600 mt-0.5">
              Lưu đề/tài liệu lên Google Drive cá nhân hoặc mở phòng Google Meet dạy Tiếng Anh cho người thân.
            </p>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={() => onNavigateTab('google_drive')}
                className="text-indigo-700 font-black hover:underline cursor-pointer"
              >
                Mở Drive →
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('google_meet')}
                className="text-teal-700 font-black hover:underline cursor-pointer"
              >
                Mở Meet →
              </button>
            </div>
          </div>
        </div>
        <div className="rounded-2xl bg-slate-900 text-white border border-slate-700 p-4 flex items-start gap-3">
          <Moon className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
          <div>
            <div className="font-black text-amber-300">Khóa đi ngủ sớm 21h00 – 06h00</div>
            <p className="text-slate-300 mt-0.5">
              Hệ thống tự động khóa học tập từ 21:00 đến 06:00 và cảnh báo khi học quá 6 giờ/ngày để bảo vệ sức khỏe.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
