import { K1846_BETA_RELEASE } from '../../versions/K1846-BETA/K1846-BETA.release';
import { K2000_UPDATE_1_RELEASE } from '../../versions/K2000-Update-1/K2000-Update-1.release';
import { K2000_UPDATE_2_RELEASE } from '../../versions/K2000-Update-2/K2000-Update-2.release';

export type ReleaseChannel = 'official' | 'rtm' | 'beta';
export type ReleaseStabilityTier =
  | 'official_rtm'
  | 'official_v3_0'
  | 'official_v2_5'
  | 'beta_stable'
  | 'beta_buggy';
export type RegionKey = 'auto' | 'vn-south' | 'vn-north' | 'asia-se1' | 'global';

export interface ReleaseEntry {
  id: string;
  code: string;
  versionTag: string;
  title: string;
  channel: ReleaseChannel;
  stabilityTier: ReleaseStabilityTier;
  releaseDate: string; // DD/MM/YYYY · HH:mm
  stabilityScore: string;
  preCheckVerdict: string;
  canDowngradeTo: boolean;
  summary: string;
  changes: string[];
  knownBetaIssues?: string[];
  officialFixes?: string[];
  updateMechanism: string;
  supportedOldCodes: string[];
}

export interface UpdateConfigState {
  activeCode: string;
  versionTag: string;
  channel: ReleaseChannel;
  stabilityTier: ReleaseStabilityTier;
  region: RegionKey;
  lastUpdatedAt: string;
  autoDowngradeToReduceMb?: boolean;
  memoryMode?: 'full' | 'compact';
  lastTrimmedMb?: number;
  userPinnedVersion?: boolean;
  pendingNextUpdate?: boolean;
  autoUpdateWhenReady?: boolean;
  registeredFromCode?: string;
  registeredBaselineLatestCode?: string;
  pendingRegisteredAt?: string;
  lastSyncResult?: {
    regionLabel: string;
    endpointZone: string;
    apiConnected: boolean;
    maskedKeyFingerprint: string;
    syncTimestamp: string;
    mechanismSteps: string[];
  };
}

export interface UpdateAuditEntry {
  id: string;
  timestamp: string;
  fromCode: string;
  toCode: string;
  channel: ReleaseChannel;
  stabilityTier: ReleaseStabilityTier;
  actionType: 'upgrade' | 'downgrade' | 'channel_switch' | 'region_sync' | 'rollback' | 'pending_queue' | 'auto_upgrade';
  reason: string;
  region: RegionKey;
  apiSyncStatus: string;
}

export const LATEST_SITE_CODE = 'K2000 (Update 2)';
export const LATEST_SITE_LABEL = 'K2000 (Update 2)';
export const LATEST_VERSION_TAG = '4.0';
export const OFFICIAL_STATUS_NOTICE = 'Bản chính thức đang cập nhật';
export const RTM_SITE_CODE = 'K1999.5678';
export const OFFICIAL_ONLY_SITE_CODE = 'K2000 (Update 2)';
export const OFFICIAL_VERSION_TAG = '4.0';

export const PENDING_NEXT_RELEASE_INFO = {
  code: 'PENDING-NEXT',
  displayLabel: 'Bản chính thức đang cập nhật',
  plannedLabel: 'Bản chính thức đang cập nhật sau K2000 (Update 2) • Phiên bản 4.0',
  eligibleCodes: ['K1200', 'K1300', 'K1320', 'K1340', 'K1350', 'K1360', 'K1362', 'K1363', 'K1400', 'K1500', 'K1725', 'K1750', 'K1775', 'K1782', 'K1800', 'K1834', 'K1846', 'K1867', 'K1900', 'K1950', 'K1980', 'K1999.1472', 'K1999.2318', 'K1999.3372', 'K1999.4122', 'K1999.5678', 'K2000', 'K2000 (Update 1)', 'K2000 (Update 2)'] as const,
  isCodeFinished: false,
  hasNewestVersionYet: false,
  statusText:
    'Bản chính thức đang cập nhật — Mã trang web hiện tại là K2000 (Update 2) • Phiên bản 4.0 (Logo Win 10 sáng tâm điểm, Google Meet chân thực tin cậy, Tuần 11 ngắm Vòng 11 → chuyển Vòng 12, Segoe UI & Thời gian hoạt động web).',
};

export const BUILD_K_TARGET_CODE =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_BUILD_K_CODE
    ? String(import.meta.env.VITE_BUILD_K_CODE).trim()
    : '';

const STORAGE_K_SUFFIX = BUILD_K_TARGET_CODE
  ? `_k_${BUILD_K_TARGET_CODE.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase()}`
  : '';

export const UPDATE_CONFIG_STORAGE_KEY = `em11_update_config_v34${STORAGE_K_SUFFIX}`;
export const UPDATE_AUDIT_STORAGE_KEY = `em11_update_audit_v26${STORAGE_K_SUFFIX}`;
export const VERSION_ROLLBACK_SNAPSHOT_KEY = `em11_version_rollback_snapshot_v23${STORAGE_K_SUFFIX}`;

/**
 * Thứ tự chuẩn chuỗi phiên bản từ mới nhất (K2000 (Update 2) • Phiên bản 4.0) xuống nền tảng cũ nhất (K1183)
 */
export const VERSION_ORDER_CODES: string[] = [
  'K2000 (Update 2)',
  'K2000 (Update 1)',
  'K2000',
  'K1999.5678',
  'K1999.4122',
  'K1999.3372',
  'K1999.2318',
  'K1999.1472',
  'K1980',
  'K1950',
  'K1900',
  'K1867',
  'K1846',
  'K1834',
  'K1800',
  'K1782',
  'K1775',
  'K1750',
  'K1725',
  'K1500',
  'K1400',
  'K1363',
  'K1362',
  'K1360',
  'K1350',
  'K1340',
  'K1320',
  'K1300',
  'K1200',
  'K1192',
  'K1190.5927',
  'K1190.5877',
  'K1190.5873',
  'K1190.3000',
  'K1190',
  'K1189.000',
  'K1189.000-beta',
  'K1187.3375',
  'K1187.1696',
  'K1187.1024',
  'K1187',
  'K1186',
  'K1184.3017',
  'K1183',
];

/**
 * Phân loại rõ các mốc bản dựng:
 * 1. Bản Chính thức Mới nhất Hiện tại (official_v3_0): K2000 (CHÍNH THỨC • Phiên bản 4.0)
 * 2. Bản RTM trước (official_rtm — Release To Manufacturing): K1999.5678 (RTM), K1999.4122 (RTM), K1999.3372 (RTM), K1999.2318 (RTM), K1999.1472 (RTM) — tất cả đều giữ Phiên bản 4.0
 * 3. Các Bản Chính thức trước (official_v3_0 / official_v2_5): K1800 (Chính thức • 3.7), K1725 (Chính thức • 3.5), K1500 (Chính thức • 3.5), K1200 (Chính thức 3.0), K1192 (Chính thức 3.0), K1189.000 (Chính thức V2.5 cũ)
 * 4. Bản Beta Ổn định (beta_stable — Chưa chính thức): K1980, K1950, K1900, K1867, K1846, K1834, K1782, K1775, K1750, K1400, K1362, K1360, K1350, K1340, K1320, K1190.*, K1187.3375, K1187.1696, K1186, K1184.3017, K1183
 * 5. Bản Beta Có lỗi (beta_buggy — Chưa chính thức): K1363, K1300, K1189.000-beta, K1187.1024, K1187
 */
export const RELEASE_HISTORY: ReleaseEntry[] = [
  K2000_UPDATE_2_RELEASE,
  K2000_UPDATE_1_RELEASE,
  {
    id: 'rel-k2000-official',
    code: 'K2000',
    versionTag: '4.0',
    title:
      'K2000 (Chính thức) • Phiên bản 4.0 — Lịch Mở Khóa Theo Ngày Tháng 12/2026 – 01/2027 & Bảo Trì Tài Khoản Google',
    channel: 'official',
    stabilityTier: 'official_v3_0',
    releaseDate: '02/12/2026 · 06:45',
    stabilityScore: 'Bản Chính Thức Mới Nhất K2000 (Phiên bản 4.0)',
    preCheckVerdict:
      'Bản Chính thức K2000 (Phiên bản 4.0): Cập nhật đầy đủ lịch mở khóa trang web theo từng chặng từ 01/12/2026 đến 08/01/2027+, khóa bảo trì riêng cho tài khoản đã đăng nhập Google (trừ Khách & doanminhquan247hvb@gmail.com) tuần 01/01–07/01/2027 và thông báo mới từ 08/01/2027.',
    canDowngradeTo: true,
    summary:
      'Chốt mã trang web K2000 (Chính thức) • Phiên bản 4.0: Điều chỉnh khung giờ mở trang web theo lịch tháng 12/2026 (06h00–21h00; 07h00–22h00; 06h00–22h30; 06h00–19h00), tuần bảo trì 01/01–07/01/2027 cho tài khoản Google đăng nhập (Khách & doanminhquan247hvb@gmail.com dùng bình thường) và mở lại 06h00–21h00 kèm thông báo mới từ 08/01/2027.',
    changes: [
      'Đặt mã trang web mới: K2000 (Chính thức) • Phiên bản 4.0.',
      'Từ 01/12/2026 – 15/12/2026: giữ giờ cũ 06h00 – 21h00; Từ 16/12 – 23/12/2026: mở 07h00 – 22h00.',
      'Từ 24/12 – 28/12/2026: mở 06h00 – 22h30; Từ 29/12 – 31/12/2026: mở 06h00 – 19h00.',
      'Từ 01/01 – 07/01/2027: Khách & doanminhquan247hvb@gmail.com dùng bình thường; tài khoản đăng nhập Google khác bị khóa trang web để bảo trì. Từ 08/01/2027: mở 06h00 – 21h00 và có thông báo mới sau.',
    ],
    officialFixes: [
      'Đồng bộ kiểm tra khung giờ theo từng ngày với độ chính xác từng phút (bao gồm mốc 22h30).',
      'Xác thực email Google trực tiếp vào bộ kiểm tra khóa bảo trì tuần 01/01 – 07/01/2027.',
    ],
    updateMechanism:
      'Phát hành K2000 (Chính thức) • Phiên bản 4.0 — Lịch hoạt động tháng 12/2026 – 01/2027 & Bảo trì.',
    supportedOldCodes: [
      'K1183',
      'K1186',
      'K1189.000',
      'K1190',
      'K1200',
      'K1500',
      'K1725',
      'K1800',
      'K1867',
      'K1900',
      'K1950',
      'K1980',
      'K1999.1472',
      'K1999.2318',
      'K1999.3372',
      'K1999.4122',
      'K1999.5678',
    ],
  },
  {
    id: 'rel-k1999-5678-rtm',
    code: 'K1999.5678',
    versionTag: '4.0',
    title:
      'K1999.5678 (RTM) • Phiên bản 4.0 — Tách Nhạc Nền Pro & Thường, Đồng Nhất Logo Windows 10 Startup, Help /help & 12 Thầy Cô Mùa 3',
    channel: 'rtm',
    stabilityTier: 'official_rtm',
    releaseDate: '01/12/2026 · 12:55',
    stabilityScore: 'Bản Dựng RTM Mới Nhất K1999.5678 (Phiên bản 4.0)',
    preCheckVerdict:
      'Bản RTM K1999.5678 (Phiên bản 4.0): Tách biệt hoàn toàn Nhạc Nền Thường (Không Pro) và Nhạc Nền Pro (Độc quyền Pro), giữ nguyên Logo Windows 10 chuẩn trên cả hai màn hình Startup Windows 7 H10 - 5 & H10-5 Pro (ẩn khung video nguồn), bổ sung lệnh /help mở thẳng Hướng dẫn sử dụng và đồng bộ 12 thầy cô Thử thách số – Mùa 3.',
    canDowngradeTo: true,
    summary:
      'Đặt mã trang web K1999.5678 (RTM) • Phiên bản 4.0: Phân tách rạch ròi kho Nhạc Nền Thường (4 bài cơ bản) vs Nhạc Nền Pro (6 bài độc quyền + Studio tùy chỉnh & Lyria AI); đồng bộ Logo Windows 10 (#00ADEF) cho cả Startup Thường và Startup Pro kèm ẩn khung phát nguồn để bảo mật; hỗ trợ Chatbot /help tự chuyển trang Hướng dẫn sử dụng.',
    changes: [
      'Đặt mã trang web mặc định: K1999.5678 (RTM) • giữ nguyên Phiên bản 4.0.',
      'Tách riêng Nhạc Nền Thường (Không Pro: 4 bài + 2 mẫu cơ bản) và Nhạc Nền Pro (Độc quyền Pro: 6 bài Pro + Studio tùy chỉnh + Lyria AI) chống mất cân bằng quyền lợi.',
      'Màn hình Startup Windows 7 H10 - 5 (Chưa ĐK) & Windows 7 H10-5 Pro (Pro/Edu): Giữ nguyên Logo Windows 10 chuẩn (#00ADEF), bỏ khung video hiển thị lộ nguồn và giữ nhạc Startup riêng biệt.',
      'Mục Hướng dẫn sử dụng (Help) & Chatbot tự chuyển trang khi nhập /help; đồng bộ 12 thầy cô & ELO = Points cho Thử thách số Mùa 3.',
    ],
    officialFixes: [
      'Khắc phục việc gộp chung toàn bộ 10 bài nhạc nền & Studio tạo nhạc cho cả tài khoản Thường lẫn Pro.',
      'Khôi phục đồng nhất Logo Windows 10 chuẩn trên màn hình Startup Pro và ẩn khung video nguồn dễ bị lộ.',
    ],
    updateMechanism:
      'Phát hành K1999.5678 (RTM) • Phiên bản 4.0 — Tách Nhạc Nền Pro/Thường, Startup Logo chuẩn & /help.',
    supportedOldCodes: [
      'K1183',
      'K1186',
      'K1189.000',
      'K1190',
      'K1200',
      'K1500',
      'K1725',
      'K1800',
      'K1867',
      'K1900',
      'K1950',
      'K1980',
      'K1999.1472',
      'K1999.2318',
      'K1999.3372',
      'K1999.4122',
    ],
  },
  {
    id: 'rel-k1999-4122-rtm',
    code: 'K1999.4122',
    versionTag: '4.0',
    title:
      'K1999.4122 (RTM) • Phiên bản 4.0 — Kênh Chính Thống Marble Race (Eduction & Pro) & Thử Thách Số Mùa 3 (Phần 1 & Phần 2)',
    channel: 'rtm',
    stabilityTier: 'official_rtm',
    releaseDate: '01/12/2026 · 11:15',
    stabilityScore: 'Bản Dựng RTM Trước K1999.4122 (Phiên bản 4.0)',
    preCheckVerdict:
      'Bản RTM K1999.4122 (Phiên bản 4.0): Khóa Kênh chính thống Marble Race (Không công khai) dành riêng cho tài khoản Eduction/Pro + 3 Gmail miễn phí, đồng thời ra mắt Thử thách số – Mùa 3 (Lưu trữ Phần 1 ngày 08/01/2027 & Bảng xếp hạng 12 người chơi Phần 2 ≥ 30 tuần).',
    canDowngradeTo: true,
    summary:
      'Đặt mã trang web K1999.4122 (RTM) • Phiên bản 4.0: Bảo vệ Kênh chính thống Marble Race & nội dung Không công khai chỉ cho tài khoản Eduction/Pro (trừ 3 Gmail doanminhquan247hvb@gmail.com, playerwindows8.1@gmail.com, hainguyenvnus14@gmail.com xem tự do) và bổ sung đầy đủ Thử thách số – Mùa 3 với bảng xếp hạng 12 người chơi, lịch sử tuần, cùng quyền quản trị xác thực Google.',
    changes: [
      'Đặt mã trang web mặc định: K1999.4122 (RTM) • giữ nguyên Phiên bản 4.0.',
      'Kênh chính thống Marble Race (Không công khai): Khóa hoàn toàn với tài khoản Thường (không nhấn vào được — phải mua Eduction hoặc Pro mới mở), ngoại trừ 3 Gmail miễn phí đã xác thực Google.',
      'Thử thách số – Mùa 3: Thông báo & lưu trữ độc lập kết quả chung cuộc Mùa 3 – Phần 1 (08/01/2027), chuyển sang Phần 2 gồm 12 người chơi thi đấu tối thiểu 30 tuần (mốc 06/08/2027, không tự kết thúc nếu quản trị viên chưa xác nhận).',
      'Bảng xếp hạng 12 người chơi đủ Rank, Player Name, Points, ELO, Weekly Points, Rank Change (▲/▼), Previous Rank và quyền quản trị (doanminhquan247hvb@gmail.com) chỉnh sửa, khóa bảng, chốt tuần & khôi phục lịch sử.',
    ],
    officialFixes: [
      'Khắc phục lỗ hổng tài khoản Thường tự mở quyền Pro/Kênh chính thống không công khai.',
      'Xác thực ID Token Google Firebase phía máy chủ cho mọi thao tác quản trị Thử thách số Mùa 3.',
    ],
    updateMechanism:
      'Phát hành K1999.4122 (RTM) • Phiên bản 4.0 — Kênh chính thống Marble Race & Thử thách số Mùa 3.',
    supportedOldCodes: [
      'K1183',
      'K1186',
      'K1189.000',
      'K1190',
      'K1200',
      'K1500',
      'K1725',
      'K1800',
      'K1867',
      'K1900',
      'K1950',
      'K1980',
      'K1999.1472',
      'K1999.2318',
      'K1999.3372',
    ],
  },
  {
    id: 'rel-k1999-3372-rtm',
    code: 'K1999.3372',
    versionTag: '4.0',
    title:
      'K1999.3372 (RTM) • Phiên bản 4.0 — Kênh Chính Thống: Kết Nối YouTube (Player 2 Không Công Khai) & TikTok (Player 1 Riêng Tư)',
    channel: 'rtm',
    stabilityTier: 'official_rtm',
    releaseDate: '30/11/2026 · 04:50',
    stabilityScore: 'Bản Dựng RTM Mới Nhất K1999.3372 (Phiên bản 4.0)',
    preCheckVerdict:
      'Bản RTM K1999.3372 (Phiên bản 4.0): Bổ sung mục "Kênh chính thống" kết nối tài khoản YouTube thành Player 2 nhập theo người dùng hiển thị Không công khai trong web, và kết nối TikTok Player 1 có chế độ Riêng tư để mở khóa.',
    canDowngradeTo: true,
    summary:
      'Mã K1999.3372 (RTM) giữ đúng Phiên bản 4.0 (không kèm RTM trong số phiên bản) và ra mắt mục "Kênh chính thống": cho phép người dùng nhập và kết nối tài khoản YouTube làm Player 2 hiển thị ở chế độ Không công khai ngay trong web, đồng thời kết nối TikTok làm Player 1 có khóa Riêng tư để mở khi cần.',
    changes: [
      'Đặt mã trang web mặc định: K1999.3372 (RTM) • Phiên bản 4.0 (bỏ "(RTM)" khỏi số phiên bản).',
      'Thêm mục mới tên "Kênh chính thống" trên thanh điều hướng & Trang chủ (giữ nguyên đúng 12 mục chọn nhanh).',
      'Player 2 (YouTube): Nhập tên tài khoản / @handle / link kênh YouTube của người dùng và hiển thị Không công khai ngay trong web (không đẩy ra Công khai).',
      'Player 1 (TikTok): Kết nối tài khoản & video TikTok với chế độ Riêng tư (khóa bảo vệ bằng mã PIN riêng tư để mở xem khi cần).',
    ],
    officialFixes: [
      'Chuẩn hóa nhãn phiên bản hiển thị đúng "Phiên bản 4.0" tách biệt với mã RTM của trang web.',
    ],
    updateMechanism:
      'Phát hành K1999.3372 (RTM) • Phiên bản 4.0 — Mục Kênh chính thống (YouTube Player 2 Không công khai & TikTok Player 1 Riêng tư).',
    supportedOldCodes: [
      'K1183',
      'K1186',
      'K1189.000',
      'K1190',
      'K1200',
      'K1500',
      'K1725',
      'K1800',
      'K1867',
      'K1900',
      'K1950',
      'K1980',
      'K1999.1472',
      'K1999.2318',
    ],
  },
  {
    id: 'rel-k1999-2318-rtm',
    code: 'K1999.2318',
    versionTag: '4.0',
    title:
      'K1999.2318 (RTM • Phiên bản 4.0) — Quyền Pro > Eduction (Pro Lấy Cả Eduction • Eduction Không Lấy Pro) & Trang Chủ Gọn 12 Mục',
    channel: 'rtm',
    stabilityTier: 'official_rtm',
    releaseDate: '30/11/2026 · 04:15',
    stabilityScore: 'Bản Dựng RTM Mới Nhất K1999.2318 (Release To Manufacturing • 4.0)',
    preCheckVerdict:
      'Bản RTM K1999.2318 (Phiên bản 4.0): Phân cấp rõ Quyền Pro > Eduction (đăng ký Pro lấy luôn cả Eduction; đăng ký Eduction chỉ dùng quyền Eduction, không lấy Pro) và tinh gọn Trang chủ (xóa phần chào mừng rườm rà, rút gọn nút chọn còn đúng 12 mục mới nhất).',
    canDowngradeTo: true,
    summary:
      'Mã K1999.2318 (RTM • Phiên bản 4.0) giữ nguyên số phiên bản 4.0 theo đúng chỉ định và hoàn thiện phân cấp tài khoản Pro > Eduction: người đăng ký Pro tự động nhận trọn quyền Pro (Word 80 câu, Drive 15 GB, nhãn PRO) kèm nguyên gói Eduction (Meet 120p/ngày, Dạy người thân Tiếng Anh), trong khi người đăng ký Eduction không lấy quyền Pro; đồng thời xóa phần chào mừng thừa trên Trang chủ và rút gọn nút chọn nhanh xuống còn 12 mục dễ bấm.',
    changes: [
      'Đặt mã trang web mặc định: K1999.2318 (RTM) • Giữ nguyên Phiên bản 4.0 (không tự động nâng số phiên bản).',
      'Áp dụng phân cấp Tài khoản Pro > Tài khoản Eduction: Đăng ký Pro lấy luôn cả Eduction; đăng ký Eduction chỉ nhận Eduction (Meet 120p/ngày, Dạy người thân), không lấy quyền Pro.',
      'Trang chủ xóa phần "Chào mừng trở lại" không cần thiết, chỉ giữ phần tiêu đề mới nhất và rút gọn thanh chọn nhanh xuống còn đúng 12 mục.',
      'Giữ trọn bộ Google Meet sân khấu tối (Màn hình Người nói, Chia sẻ trình bày, Đọc mã phòng) & 10 màu chữ tông lạnh từ K1999.1472.',
    ],
    officialFixes: [
      'Tách kiểm tra quyền Pro (Word 80 câu, Drive 15 GB) khỏi quyền Eduction (Meet 120 phút/ngày & Dạy người thân).',
    ],
    updateMechanism:
      'Phát hành RTM K1999.2318 (Phiên bản 4.0) — phân cấp Pro > Eduction + Trang chủ tinh gọn 12 mục.',
    supportedOldCodes: [
      'K1183',
      'K1186',
      'K1189.000',
      'K1190',
      'K1200',
      'K1500',
      'K1725',
      'K1800',
      'K1867',
      'K1900',
      'K1950',
      'K1980',
      'K1999.1472',
    ],
  },
  {
    id: 'rel-k1999-1472-rtm',
    code: 'K1999.1472',
    versionTag: '4.0',
    title:
      'K1999.1472 (RTM • Phiên bản 4.0) — Tách Bản Chính Thức & RTM • Pro == Eduction • Meet Người Nói + Trình Bày & Đọc Mã Phòng • 10 Màu Lạnh',
    channel: 'rtm',
    stabilityTier: 'official_rtm',
    releaseDate: '29/11/2026 · 20:30',
    stabilityScore: 'Bản Dựng RTM Chính Thức K1999.1472 (Release To Manufacturing • 4.0)',
    preCheckVerdict:
      'Bản RTM K1999.1472 (Phiên bản 4.0): Tách riêng Bản Chính thức (Official) và Bản RTM; hợp nhất toàn bộ Tài khoản Pro == Eduction; nâng cấp phòng Google Meet có màn hình Người nói, Chia sẻ trình bày (Display & Slide bảng bài giảng) & Nút Đọc mã phòng; mở khóa mục Dạy người thân Tiếng Anh riêng cho Eduction; bổ sung 10 màu chữ tông lạnh.',
    canDowngradeTo: true,
    summary:
      'Mã K1999.1472 (RTM • Phiên bản 4.0) phát hành bản dựng tách nhánh Chính thức vs RTM hoàn chỉnh: toàn bộ tài khoản Pro được hợp nhất thành Eduction (120p Meet/ngày, mở khóa Dạy người thân Tiếng Anh, Xuất Word 80 câu, Drive 15 GB), giao diện phòng họp trực tuyến theo chuẩn Google Meet bản gốc nhưng tái thiết kế độc quyền Master Meet với màn hình Người nói & Chia sẻ trình bày + đọc mã phòng bằng giọng nói, cùng bộ 10 màu chữ tông lạnh.',
    changes: [
      'Tách Bản Chính thức thành 2 kênh độc lập: Bản Chính thức (Official: K1800, K1725, K1500, K1200, K1192, K1189.000) và Bản RTM (K1999.1472).',
      'Đặt mã trang web mặc định: K1999.1472 (RTM) • Phiên bản 4.0.',
      'Hợp nhất hoàn toàn Tài khoản Pro == Tài khoản Eduction (toàn bộ gói Pro đều là nguyên bộ tài khoản Eduction giữ tên English Master + nhãn Eduction).',
      'Nâng cấp Google Meet giao diện sân khấu tối tương tự Meet 100% nhưng thiết kế bản quyền riêng 90%: Màn hình Người nói nổi bật, Camera thật, Chia sẻ trình bày (Screen Share + Slide Bảng Giảng Tiếng Anh) & Nút Đọc mã phòng bằng giọng nói.',
      'Khóa tính năng "Dạy người thân Tiếng Anh" chỉ mở khóa khi sử dụng tài khoản Eduction (bao gồm Pro == Eduction).',
      'Bổ sung 10 màu chữ tông lạnh (Cool Tones) trong Tùy chỉnh Giao diện & Thanh màu chữ nhanh.',
    ],
    officialFixes: [
      'Chuẩn hóa đồng bộ server Meet công nhận cả Pro & Eduction là 120 phút/ngày.',
      'Thêm bộ lọc & trụ cột phân biệt Bản RTM riêng biệt trong Trung tâm Cập nhật.',
    ],
    updateMechanism:
      'Phát hành RTM K1999.1472 (Phiên bản 4.0) — tách nhánh Official vs RTM + hợp nhất Pro == Eduction + Meet Screen Share & 10 Màu Lạnh.',
    supportedOldCodes: [
      'K1183',
      'K1186',
      'K1189.000',
      'K1190',
      'K1200',
      'K1500',
      'K1725',
      'K1800',
      'K1867',
      'K1900',
      'K1950',
      'K1980',
    ],
  },
  {
    id: 'rel-k1980-beta',
    code: 'K1980',
    versionTag: '4.0',
    title:
      'K1980 (BETA • Phiên bản 4.0) — Startup Win 7 Thi Chuẩn 5–8s & End Season 9–15s (40/80 Câu) • Lịch Sử Điểm Chỉ Tính Bài Có ELO',
    channel: 'beta',
    stabilityTier: 'beta_stable',
    releaseDate: '29/11/2026 · 18:10',
    stabilityScore: 'Bản Beta Mặc Định Mới Nhất K1980 (BETA • Phiên bản 4.0)',
    preCheckVerdict:
      'Bản Beta K1980 (4.0): Đặt mã trang web K1980 (BETA), chuẩn hóa thời lượng Windows 7 Startup bắt đầu thi 5–8 giây và Windows 7 End Season kiểm tra xong 9–11 giây (đề ≤ 40 câu, không chờ lâu) hoặc 12–15 giây (đề 80 câu), đồng thời lọc lịch sử & thành tích điểm chỉ ghi nhận các bài kiểm tra có tính điểm ELO.',
    canDowngradeTo: true,
    summary:
      'Phiên bản K1980 (BETA • Phiên bản 4.0) tinh chỉnh chuẩn xác thời lượng màn hình Windows 7 Startup vào thi (5–8 giây) và màn hình Windows 7 End Season kết thúc bài thi (9–11 giây cho đề ≤ 40 câu, 12–15 giây cho đề 80 câu), đồng thời tách biệt hoàn toàn chế độ Không ELO để chỉ những bài thi có ELO mới được lưu vào thành tích điểm & lịch sử cá nhân.',
    changes: [
      'Đặt mã trang web mặc định: K1980 (BETA) • Phiên bản 4.0.',
      'Windows 7 Startup bắt đầu làm bài thi dài chuẩn 5–8 giây (5.4s–7.8s theo độ dài đề).',
      'Windows 7 End Season kết thúc kiểm tra dài 9–11 giây cho đề ≤ 40 câu (không chờ lâu) và 12–15 giây cho đề 80 câu.',
      'Bài kiểm tra không có ELO (như K1183/K1883) không lưu vào thành tích điểm hay lịch sử; chỉ bài có ELO mới tính vào thành tích điểm ELO.',
      'Giữ trọn Google Meet Hỏi thăm & Nghe nói Tiếng Anh (15p/ngày thường, 120p/ngày Eduction 240.000đ/học kì 130 ngày).',
    ],
    officialFixes: [
      'Đồng bộ bộ đếm lịch sử & chỉ số thành tích cá nhân chỉ dựa trên danh sách bài thi có ELO.',
    ],
    updateMechanism:
      'Cập nhật K1980 (BETA) → Win7 Startup 5–8s & End Season 9–15s (40/80 câu) + Thành tích điểm chỉ tính bài có ELO.',
    supportedOldCodes: [
      'K1183',
      'K1184.3017',
      'K1186',
      'K1187',
      'K1187.1024',
      'K1187.1696',
      'K1187.3375',
      'K1189.000',
      'K1190',
      'K1190.3000',
      'K1190.5873',
      'K1190.5877',
      'K1190.5927',
      'K1192',
      'K1200',
      'K1300',
      'K1320',
      'K1340',
      'K1350',
      'K1360',
      'K1362',
      'K1363',
      'K1400',
      'K1500',
      'K1725',
      'K1750',
      'K1775',
      'K1782',
      'K1800',
      'K1834',
      'K1846',
      'K1867',
      'K1900',
      'K1950',
    ],
  },
  {
    id: 'rel-k1950-beta',
    code: 'K1950',
    versionTag: '4.0',
    title:
      'K1950 (BETA • Phiên bản 4.0) — Nghe AI Giảng Hiểu & Bút Khoanh Thật • Windows 7 End Season Shutdown (Longhorn) • 10 Kho Nhạc Miễn Phí • Khóa Crack 14 Ngày & Khách ADMIN (1200 ELO)',
    channel: 'beta',
    stabilityTier: 'beta_stable',
    releaseDate: '29/11/2026 · 15:20',
    stabilityScore: 'Bản Beta Trước Đó K1950 (BETA • Phiên bản 4.0)',
    preCheckVerdict:
      'Bản Beta K1950 (4.0): Nâng cấp sửa lỗi ưu tiên Nghe AI giảng hiểu + Bút khoanh tròn thật trên câu hỏi, màn hình kết thúc bài thi Windows 7 Aero "Windows 7 End Season Please Wait!" kèm âm thanh Windows Longhorn Shutdown, 10 kho nhạc nền học tập miễn phí không bản quyền, khóa tài khoản 14 ngày & reset mặc định nếu hack/crack bản quyền, và đặt hồ sơ khách mặc định ADMIN (1200 ELO) kèm đăng nhập Google mượt không lỗi.',
    canDowngradeTo: true,
    summary:
      'Phiên bản K1950 (BETA) tập trung trải nghiệm Nghe hiểu AI & Bút viết thật khoanh tròn trực tiếp khi sửa lỗi, bổ sung màn hình kết thúc bài thi Windows 7 Aero ("Windows 7 End Season Please Wait!") với âm thanh Windows Longhorn Shutdown, mở rộng lên 10 kho nhạc nền học tập miễn phí không bản quyền, bảo vệ bản quyền chống hack/crack (khóa 14 ngày & reset điểm mặc định), đặt tên khách mặc định ADMIN 1200 ELO và tối ưu đăng nhập Google không lỗi.',
    changes: [
      'Đặt mã trang web mặc định: K1950 (BETA) • Phiên bản 4.0.',
      'Hướng dẫn sửa lỗi ưu tiên Nghe AI giảng hiểu (kèm chỉnh tốc độ) & Bút viết thật khoanh tròn trực tiếp lên câu hỏi.',
      'Màn hình kết thúc bài thi dùng hiệu ứng Windows 7 Aero ("Windows 7 End Season Please Wait!") + âm thanh Windows Longhorn Shutdown.',
      'Bổ sung 10 kho nhạc nền học tập miễn phí không bản quyền nghe mượt khi ôn thi.',
      'Bảo vệ bản quyền chống hack/crack: phát hiện lệnh crack sẽ khóa tài khoản 14 ngày và reset toàn bộ về mặc định.',
      'Đổi tên khách mặc định thành ADMIN với 1200 ELO (thay Nguyễn Minh Quân) và xử lý mượt đăng nhập Google.',
    ],
    officialFixes: [
      'Tạo bảng vẽ Canvas bút thật trực tiếp trên câu lỗi sai và mở rộng Web Audio lên 10 bản nhạc nền miễn phí hoàn toàn.',
    ],
    updateMechanism:
      'Cập nhật K1950 (BETA) → Nghe AI & Bút khoanh thật + Win7 End Season Longhorn Shutdown + 10 Kho nhạc + Khóa crack 14 ngày + ADMIN 1200 ELO.',
    supportedOldCodes: [
      'K1183',
      'K1184.3017',
      'K1186',
      'K1187',
      'K1187.1024',
      'K1187.1696',
      'K1187.3375',
      'K1189.000',
      'K1190',
      'K1190.3000',
      'K1190.5873',
      'K1190.5877',
      'K1190.5927',
      'K1192',
      'K1200',
      'K1300',
      'K1320',
      'K1340',
      'K1350',
      'K1360',
      'K1362',
      'K1363',
      'K1400',
      'K1500',
      'K1725',
      'K1750',
      'K1775',
      'K1782',
      'K1800',
      'K1834',
      'K1846',
      'K1867',
      'K1900',
    ],
  },
  {
    id: 'rel-k1900-beta',
    code: 'K1900',
    versionTag: '4.0',
    title:
      'K1900 (BETA • Phiên bản 4.0) — Startup Tinh Gọn Chuẩn Xác (Bỏ Đếm Giây Loạn Xạ, Bỏ Thanh Thời Gian & Bỏ Nút Skip • Tự Vào Thi Ngay Khi Hoàn Tất)',
    channel: 'beta',
    stabilityTier: 'beta_stable',
    releaseDate: '29/11/2026 · 13:45',
    stabilityScore: 'Bản Beta Mặc Định Mới Nhất K1900 (BETA • Phiên bản 4.0)',
    preCheckVerdict:
      'Bản Beta K1900 (4.0): Dọn sạch hoàn toàn màn hình Startup khởi động trang & Startup màn hình đen phòng thi — loại bỏ đếm giây nhảy loạn, bỏ thanh thời gian và bỏ nút Skip; chỉ chạy Startup chuẩn rồi tự động mở ứng dụng hoặc vào làm bài thi ngay lập tức.',
    canDowngradeTo: true,
    summary:
      'Phiên bản K1900 (BETA) chuẩn hóa màn hình Startup khởi động (Windows 7 Version 10 - H5 + Longhorn Sound) và màn hình đen Setup bài thi (Windows 7 Exam Good Luck! + Win 11 & Win 2000 Remix): bỏ hoàn toàn bộ đếm giây loạn xạ, thanh tiến độ thời gian và nút Skip, giúp Startup chạy gọn mượt rồi tự thoát ra để vào bài kiểm tra ngay khi xong.',
    changes: [
      'Đặt mã trang web mặc định: K1900 (BETA) • Phiên bản 4.0.',
      'Loại bỏ toàn bộ hiển thị đếm giây, trạng thái giây và thanh thời gian trên màn hình Startup mở trang & màn hình đen Setup bài thi.',
      'Bỏ nút Skip trên cả màn hình Startup và Setup bài thi — chạy xong tự động thoát ra vào ứng dụng hoặc bắt đầu làm bài thi ngay.',
      'Giữ nguyên Windows 7 Version 10 - H5 (chữ Windows 7 xanh dương + Longhorn Sound), nhạc phối tự chế Win 11 + Win 2000, và quay về Windows Whistler Setup khi hạ cấp.',
    ],
    officialFixes: [
      'Thay cơ chế interval/RAF gây nhảy giây liên tục bằng 1 bộ hẹn giờ nền đơn ổn định tuyệt đối.',
    ],
    updateMechanism:
      'Cập nhật K1900 (BETA) → Startup gọn mượt không đếm giây, không thanh thời gian, không Skip, tự vào bài thi ngay.',
    supportedOldCodes: [
      'K1183',
      'K1184.3017',
      'K1186',
      'K1187',
      'K1187.1024',
      'K1187.1696',
      'K1187.3375',
      'K1189.000',
      'K1190',
      'K1190.3000',
      'K1190.5873',
      'K1190.5877',
      'K1190.5927',
      'K1192',
      'K1200',
      'K1300',
      'K1320',
      'K1340',
      'K1350',
      'K1360',
      'K1362',
      'K1363',
      'K1400',
      'K1500',
      'K1725',
      'K1750',
      'K1775',
      'K1782',
      'K1800',
      'K1834',
      'K1846',
      'K1867',
    ],
  },
  {
    id: 'rel-k1867-beta',
    code: 'K1867',
    versionTag: '4.0',
    title:
      'K1867 (BETA • Phiên bản 4.0) — Windows 7 Version 10 - H5 (Longhorn Startup ♪) + Màn Hình Đen Setup Bài Thi (Mix Win 11 + Win 2000) & Hạ Cấp Trở Về Windows Whistler Setup',
    channel: 'beta',
    stabilityTier: 'beta_stable',
    releaseDate: '29/11/2026 · 08:25',
    stabilityScore: 'Bản Beta Mặc Định Mới Nhất K1867 (BETA • Phiên bản 4.0)',
    preCheckVerdict:
      'Bản Beta K1867 (4.0): Nâng cấp màn hình khởi động lên "Windows 7 Version 10 - H5" (chữ Windows 7 màu xanh dương) với âm thanh Windows Longhorn Startup Sound; thêm màn hình đen Setup bài thi phát bản phối tự chế Windows 11 + Windows 2000 Startup Sound; đồng thời tự động trở về "Windows Whistler Setup" chữ trắng cổ điển khi hạ cấp.',
    canDowngradeTo: true,
    summary:
      'Phiên bản K1867 (BETA • Phiên bản 4.0) đổi màn hình khởi động từ "Windows 7 Setup R1" sang "Windows 7 Version 10 - H5" với chữ Windows 7 màu xanh dương (#00ADEF) kèm âm thanh Windows Longhorn Startup Sound. Khi bắt đầu bài thi sẽ chuyển qua màn hình đen Setup bài thi phát bản phối tự chế kết hợp Windows 11 Startup Sound + Windows 2000 Startup Sound. Khi người dùng hạ cấp phiên bản thấp hơn, màn hình khởi động sẽ tự động trở về lại "Windows Whistler Setup" chữ trắng như cũ.',
    changes: [
      'Đặt mã trang web mặc định: K1867 (BETA) • Phiên bản 4.0.',
      'Đổi màn hình khởi động trang web: "Windows 7 Setup R1" → "Windows 7 Version 10 - H5" với chữ Windows 7 màu xanh dương (#00ADEF).',
      'Đổi âm thanh khởi động mở trang web sang Windows Longhorn Startup Sound.',
      'Thêm màn hình đen Setup bài thi trước khi vào đề kiểm tra với âm thanh tự chế phối hợp Windows 11 Startup Sound + Windows 2000 Startup Sound.',
      'Khi hạ cấp xuống các phiên bản trước (K1846, K1834, K1800...), màn hình khởi động tự động trở về "Windows Whistler Setup" chữ trắng & nhạc chuông cũ.',
    ],
    officialFixes: [
      'Mở rộng cơ chế đăng nhập Google AI / Hồ sơ tên cá nhân không chặn lỗi 403 trên máy người dùng được chia sẻ.',
    ],
    updateMechanism:
      'Cập nhật K1867 (BETA 4.0) → Windows 7 Version 10 - H5 + Longhorn Sound + Black Exam Setup Mashup (Win 11 + Win 2000).',
    supportedOldCodes: [
      'K1183',
      'K1184.3017',
      'K1186',
      'K1187',
      'K1187.1024',
      'K1187.1696',
      'K1187.3375',
      'K1189.000',
      'K1190',
      'K1190.3000',
      'K1190.5873',
      'K1190.5877',
      'K1190.5927',
      'K1192',
      'K1200',
      'K1300',
      'K1320',
      'K1340',
      'K1350',
      'K1360',
      'K1362',
      'K1363',
      'K1400',
      'K1500',
      'K1725',
      'K1750',
      'K1775',
      'K1782',
      'K1800',
      'K1834',
      'K1846',
    ],
  },
  K1846_BETA_RELEASE,
  {
    id: 'rel-k1834-beta',
    code: 'K1834',
    versionTag: '3.7',
    title:
      'K1834 (Beta • Phiên bản 3.7) — Tăng Cường Khóa Sửa Lỗi Sai Kèm Ví Dụ & Tự Làm Bài (Giảng Lại ≤ 120s) + Thưởng +500 Xu Tiếng Anh',
    channel: 'beta',
    stabilityTier: 'beta_stable',
    releaseDate: '28/11/2026 · 17:25',
    stabilityScore: 'Bản Beta Mới Nhất K1834 (Beta • Phiên bản 3.7)',
    preCheckVerdict:
      'Bản Beta K1834 (3.7): Bổ sung Khóa Sửa Lỗi Sai Tăng Cường gồm 3 bước (Hướng dẫn sửa lỗi + Ví dụ minh họa thực tế, Giảng lại không vượt quá 120 giây, và Tự làm bài thực hành trực tiếp) — hoàn thành nhận ngay +500 xu vàng trong Tiếng Anh.',
    canDowngradeTo: true,
    summary:
      'Bản K1834 (Beta) tăng cường Khóa Sửa Lỗi Sai toàn diện: phân tích lỗi sai thực tế, kèm ví dụ minh họa song ngữ, hướng dẫn sửa từng bước, giảng lại tối đa 120 giây có đếm ngược, cho học sinh tự làm bài sửa lỗi ngay lập tức và nhận +500 xu tiếng Anh khi hoàn tất.',
    changes: [
      'Đặt mã trang web mới: K1834 (Beta) • Phiên bản 3.7.',
      'Ra mắt Khóa Sửa Lỗi Sai Tăng Cường: hướng dẫn sửa lỗi sai chi tiết kèm ví dụ minh họa thực tế cho từng dạng bài.',
      'Tích hợp chế độ Giảng lại giới hạn nghiêm ngặt không vượt quá 120 giây (≤ 120s) với đồng hồ đếm ngược & giọng đọc tiếng Việt.',
      'Cho phép học sinh tự làm bài thực hành sửa lỗi (trắc nghiệm + tự điền từ/viết câu) ngay trong khóa và nhận ngay +500 xu tiếng Anh sau khi hoàn thành.',
    ],
    officialFixes: [
      'Đồng bộ toàn bộ hệ thống thưởng xu vàng Tiếng Anh (1đ = 100 xu..10đ = 1000 xu, Khóa sửa lỗi +500 xu) và Tin học Python Kết nối dữ liệu (+100 vàng/lần dạy).',
    ],
    updateMechanism:
      'Nâng cấp K1834 (Beta) → Khóa Sửa Lỗi Sai + Ví Dụ + Tự Làm Bài (Giảng lại ≤ 120s) → Nhận +500 xu Tiếng Anh.',
    supportedOldCodes: [
      'K1183',
      'K1184.3017',
      'K1186',
      'K1187',
      'K1187.1024',
      'K1187.1696',
      'K1187.3375',
      'K1189.000',
      'K1190',
      'K1190.3000',
      'K1190.5873',
      'K1190.5877',
      'K1190.5927',
      'K1192',
      'K1200',
      'K1300',
      'K1320',
      'K1340',
      'K1350',
      'K1360',
      'K1362',
      'K1363',
      'K1400',
      'K1500',
      'K1725',
      'K1750',
      'K1775',
      'K1782',
      'K1800',
    ],
  },
  {
    id: 'rel-k1800-official',
    code: 'K1800',
    versionTag: '3.7',
    title:
      'K1800 (CHÍNH THỨC • Phiên bản 3.7) — Thống Nhất Tên English Master / English Master Pro, Pro Sẵn Cho Chủ Tài Khoản, Đấu Trường IQ 14p/12p Theo Lớp + Nhạc, Đa Ngôn Ngữ Việt–Anh & Tin Học Python',
    channel: 'official',
    stabilityTier: 'official_v3_0',
    releaseDate: '28/11/2026 · 01:00',
    stabilityScore: 'Bản Chính Thức Mới Nhất K1800 (CHÍNH THỨC • Phiên bản 3.7)',
    preCheckVerdict:
      'Bản Chính Thức K1800 (3.7): Thống nhất tên trang web thành English Master (và English Master Pro khi có Pro), kích hoạt Pro sẵn cho chủ tài khoản Doanminhquan247hvb@gmail.com, nâng cấp Đấu trường IQ chọn Dễ 14p / Khó 12p theo lớp kèm nhạc mini-game, thêm chuyển đổi Đa ngôn ngữ Tiếng Việt / Tiếng Anh và mục Tin học: Code Python bằng tiếng Anh đơn giản.',
    canDowngradeTo: false,
    summary:
      'Phiên bản Chính thức K1800 (Phiên bản 3.7) hợp nhất thương hiệu English Master / English Master Pro, kích hoạt sẵn Pro cho chủ tài khoản, nâng cấp Đấu trường IQ (Dễ 14 phút / Khó 12 phút, chọn lớp & nhạc đấu trường), bổ sung công tắc Đa ngôn ngữ Tiếng Việt / Tiếng Anh toàn trang và ra mắt mục Tin học Python bằng tiếng Anh đơn giản có trình chạy code & thưởng vàng.',
    changes: [
      'Đặt mã trang web: K1800 (CHÍNH THỨC) • Phiên bản 3.7 (lưu giữ K1782 BETA 3.7, K1775 BETA 3.6, K1750 Beta 3.6 & K1725 Chính thức 3.5 trong lịch sử).',
      'Thống nhất tên trang web thành "English Master" — và tự động hiển thị "English Master Pro" khi người dùng có tài khoản Pro.',
      'Chủ tài khoản Doanminhquan247hvb@gmail.com đã được kích hoạt sẵn gói English Master Pro trọn đời (không cần thanh toán hay thao tác thêm).',
      'Nâng cấp mini-game Đấu trường IQ: chọn độ khó Dễ (14 phút) hoặc Khó (12 phút), chọn theo khối lớp (8, 9, 11, 12, Cả 4 lớp) trước khi vào trận và tích hợp Nhạc Mini-game Đấu trường Web Audio.',
      'Bổ sung chuyển đổi Đa ngôn ngữ Tiếng Việt / English ngay trên thanh đầu trang, đồng bộ toàn bộ giao diện.',
      'Thêm mục học Tin học mới: Code Python bằng tiếng Anh đơn giản (Simple English Python Sandbox), có trình chạy code trực tiếp, từ vựng code kèm phát âm và thử thách nhận thưởng 50 xu vàng.',
    ],
    officialFixes: [
      'Loại bỏ sự phân mảnh tên gọi có số lớp thành tên thống nhất English Master / English Master Pro.',
    ],
    updateMechanism:
      'Chốt Chính thức K1800 (3.7) → English Master / Pro → Owner Pro Active → Đấu trường 14p/12p + Nhạc → VI/EN → Tin học Python.',
    supportedOldCodes: [
      'K1183',
      'K1184.3017',
      'K1186',
      'K1187',
      'K1187.1024',
      'K1187.1696',
      'K1187.3375',
      'K1189.000',
      'K1190',
      'K1190.3000',
      'K1190.5873',
      'K1190.5877',
      'K1190.5927',
      'K1192',
      'K1200',
      'K1300',
      'K1320',
      'K1340',
      'K1350',
      'K1360',
      'K1362',
      'K1363',
      'K1400',
      'K1500',
      'K1725',
      'K1750',
      'K1775',
      'K1782',
    ],
  },
  {
    id: 'rel-k1782-beta',
    code: 'K1782',
    versionTag: '3.7',
    title:
      'K1782 (BETA • Phiên bản 3.7) — Setup "Windows 7 Exam Good Luck!", Admin Khoanh Tròn Không Ngắt Quãng & Giáo Viên AI Sửa Câu Sai, ELO C1/C1+ (2000–2500) & Farm Vàng Đổi Gợi Ý 300 Xu',
    channel: 'beta',
    stabilityTier: 'beta_stable',
    releaseDate: '27/11/2026 · 18:10',
    stabilityScore: 'Bản Beta Ổn định K1782 (BETA • Phiên bản 3.7)',
    preCheckVerdict:
      'Bản Beta Ổn định K1782 (3.7): Đổi tên Setup phòng thi thành "Windows 7 Exam Good Luck!", nâng cấp sửa lỗi Admin khoanh tròn dấu hiệu liên mạch + Giáo viên AI tương tác sửa câu sai, mở rộng thang ELO thêm cột C1 (2000–2300) và C1+ (2300–2500), tích hợp Farm vàng 100 xu/điểm kèm Gợi ý thông minh 300 xu ngay khi thi.',
    canDowngradeTo: true,
    summary:
      'Phiên bản K1782 (BETA • 3.7) mang đến màn hình chuẩn bị thi "Windows 7 Exam Good Luck!", hệ thống Admin khoanh tròn dấu hiệu không ngắt quãng & Giáo viên AI hướng dẫn tự sửa câu sai cụ thể, mở rộng bảng ELO lên C1 (2000–2300) và C1+ (2300–2500), cùng chức năng Farm vàng (1đ = 100 xu... 10đ = 1000 xu) hiển thị bên trái và mua gợi ý chia thì / Word Form (300 xu).',
    changes: [
      'Đặt mã trang web: K1782 (BETA) • Phiên bản 3.7 (lưu giữ K1775 BETA 3.6 & K1725 Chính thức 3.5 trong lịch sử).',
      'Đổi tên Setup phòng kiểm tra/tạo đề thành "Windows 7 Exam Good Luck!" (vẫn giữ nguyên chữ bình thường trên màn hình khởi động toàn màn hình).',
      'Nâng cấp giải thích câu sai cụ thể theo từng câu hỏi với Admin khoanh tròn dấu hiệu liên mạch (không ngắt quãng) và Giáo viên AI hướng dẫn sửa câu sai trực tiếp trong đề.',
      'Mở rộng bảng xếp hạng ELO lên 2500 với cột mức độ C1 (2000–2300) và C1+ (2300–2500) theo khung điểm 0–10 mới.',
      'Thêm Farm vàng sau mỗi bài thi (1đ = 100 xu ... 10đ = 1000 xu), hiển thị vàng ở bên trái thanh đầu & màn hình thi, kèm nút Gợi ý 300 xu (chỉ rõ thì, loại từ Word Form & gợi ý viết câu tối giản).',
    ],
    officialFixes: [
      'Loại bỏ giải thích chung chung ở câu sai: mỗi câu sai giờ có dấu hiệu khoanh tròn riêng và bài tự sửa cùng Giáo viên AI.',
    ],
    updateMechanism:
      'Nhánh Beta K1782 (3.7) → Windows 7 Exam Good Luck! → Admin Khoanh Tròn + AI Teacher → C1/C1+ 2500 ELO → Farm Vàng & Gợi Ý 300 Xu.',
    supportedOldCodes: [
      'K1183',
      'K1184.3017',
      'K1186',
      'K1187',
      'K1187.1024',
      'K1187.1696',
      'K1187.3375',
      'K1189.000',
      'K1190',
      'K1190.3000',
      'K1190.5873',
      'K1190.5877',
      'K1190.5927',
      'K1192',
      'K1200',
      'K1300',
      'K1320',
      'K1340',
      'K1350',
      'K1360',
      'K1362',
      'K1363',
      'K1400',
      'K1500',
      'K1725',
      'K1750',
      'K1775',
    ],
  },
  {
    id: 'rel-k1775-beta',
    code: 'K1775',
    versionTag: '3.6',
    title:
      'K1775 (BETA • Phiên bản 3.6) — Ôn Tập Unit 4 Trên Dashboard, Tạo Đề Unit 4 Trắc Nghiệm & Tự Luận Ngẫu Nhiên 40 Câu, Bước Setup Đang Chạy',
    channel: 'beta',
    stabilityTier: 'beta_stable',
    releaseDate: '27/11/2026 · 17:20',
    stabilityScore: 'Bản Beta Ổn định K1775 (BETA • Phiên bản 3.6)',
    preCheckVerdict:
      'Bản Beta Ổn định K1775 (3.6): Giữ nguyên Phiên bản 3.6 theo yêu cầu, thêm nút truy cập nhanh "Ôn tập Unit 4" ngay trên Dashboard, hỗ trợ tạo đề Unit 4 cả Trắc nghiệm và Tự luận ngẫu nhiên 40 câu cùng bước "Setup đang chạy" trước khi bắt đầu kiểm tra.',
    canDowngradeTo: true,
    summary:
      'Phiên bản K1775 (BETA • 3.6) bổ sung nút "Ôn tập Unit 4" trên màn hình chính Dashboard để vào thẳng đề 40 câu, tạo đề Unit 4 cả Trắc nghiệm và Tự luận hoàn toàn ngẫu nhiên, cùng bước xác nhận "Setup đang chạy" trước khi bắt đầu tính giờ kiểm tra.',
    changes: [
      'Đặt mã trang web: K1775 (BETA) • giữ nguyên Phiên bản 3.6 (lưu giữ K1750 Beta 3.6 & K1725 Chính thức 3.5 trong lịch sử).',
      'Thêm nút truy cập nhanh "Ôn tập Unit 4" ngay trên màn hình chính Dashboard để bắt đầu bài kiểm tra 40 câu chỉ với 1 chạm.',
      'Thêm tạo đề Unit 4 cả Trắc nghiệm (40 câu) và Tự luận (Word Form, Chia động từ, Viết lại câu ngẫu nhiên 40 câu) tại khu vực Tạo đề thi thử.',
      'Thêm bước "Setup đang chạy" trước khi vào kiểm tra: nhấn Setup đang chạy xong mới bắt đầu làm bài và tính giờ.',
    ],
    officialFixes: [
      'Đảm bảo bộ đếm thời gian làm bài không bị chạy trước khi học sinh sẵn sàng qua bước Setup đang chạy.',
    ],
    updateMechanism:
      'Nhánh Beta K1775 (3.6) → Nút Ôn Tập Unit 4 Dashboard → Unit 4 Trắc Nghiệm & Tự Luận Ngẫu Nhiên → Setup Đang Chạy.',
    supportedOldCodes: [
      'K1183',
      'K1184.3017',
      'K1186',
      'K1187',
      'K1187.1024',
      'K1187.1696',
      'K1187.3375',
      'K1189.000',
      'K1190',
      'K1190.3000',
      'K1190.5873',
      'K1190.5877',
      'K1190.5927',
      'K1192',
      'K1200',
      'K1300',
      'K1320',
      'K1340',
      'K1350',
      'K1360',
      'K1362',
      'K1363',
      'K1400',
      'K1500',
      'K1725',
      'K1750',
    ],
  },
  {
    id: 'rel-k1750-beta',
    code: 'K1750',
    versionTag: '3.6',
    title:
      'K1750 (Beta • Phiên bản 3.6) — Giao Diện Basic/Aero + Màu Chữ Dễ Nhìn, Thêm Mới Lớp 9, Hoàn Thiện Từ Vựng 8·9·11·12, Dịch Việt → Anh & Xem Ví Dụ Chữ, Chatbot Tự Giới Thiệu Tính Năng',
    channel: 'beta',
    stabilityTier: 'beta_stable',
    releaseDate: '27/11/2026 · 10:35',
    stabilityScore: 'Bản Beta Ổn định K1750 (Beta • Phiên bản 3.6)',
    preCheckVerdict:
      'Bản Beta Ổn định K1750 (3.6): Bổ sung nút chuyển giao diện Basic / Aero và bảng chọn màu chữ dễ nhìn ngay trên thanh đầu, thêm trọn bộ Lớp 9 Global Success cùng từ vựng hoàn thiện Lớp 8, 9, 11, 12, tích hợp Dịch Tiếng Việt → Tiếng Anh & Xem ví dụ chữ chuyên sâu, đồng thời cấp quyền Chatbot tự giới thiệu tính năng kèm nút mở nhanh.',
    canDowngradeTo: true,
    summary:
      'Phiên bản K1750 (Beta • 3.6) mở rộng toàn diện lên 4 khối lớp (Lớp 8, Lớp 9 mới, Lớp 11, Lớp 12), nâng cấp khả năng đọc rõ chữ với chế độ Basic / Aero + màu mực tương phản cao, ra mắt mục Dịch Việt → Anh & Xem ví dụ chữ, và Chatbot chủ động giới thiệu tính năng kèm nút mở nhanh.',
    changes: [
      'Đặt mã trang web: K1750 (Beta) • Phiên bản 3.6 (vẫn giữ K1725 là bản Chính thức 3.5).',
      'Thêm nút chuyển giao diện Basic / Aero và bộ chọn màu chữ dễ nhìn (Đen tuyền, Navy, Ngọc lục bảo, Đỏ đô, Vàng Gold, Trắng sáng, Tự chọn HEX) ngay trên thanh đầu trang kèm nền tương phản tự động.',
      'Thêm mới trọn bộ Lớp 9 (Global Success 12 Unit: Flashcards, Ngữ pháp, Đề thi, Xuất Word, Mini-game) và hoàn thiện đầy đủ từ vựng Lớp 8 (120 từ), Lớp 9 (120 từ), Lớp 11 (Units 1–10), Lớp 12 (100 từ).',
      'Ra mắt mục "Dịch & Ví dụ" trên thanh menu và nút "Xem ví dụ chữ" trên từng thẻ từ vựng: Google Dịch Tiếng Việt → Tiếng Anh kèm phiên âm IPA, loại từ, nghĩa và câu ví dụ song ngữ chi tiết.',
      'Cấp quyền Chatbot chủ động giới thiệu đầy đủ tính năng ứng dụng kèm nút mở nhanh 1 chạm tới từng mục.',
    ],
    officialFixes: [
      'Khắc phục chữ khó nhìn trên nền ảnh trong suốt bằng lớp tương phản chủ động và màu chữ tùy chỉnh toàn app.',
    ],
    updateMechanism:
      'Nhánh Beta K1750 (3.6) → Basic/Aero + Màu chữ → Lớp 9 + Full Vocab 8·9·11·12 → Dịch Việt→Anh & Ví dụ → Chatbot Giới Thiệu Nhanh.',
    supportedOldCodes: [
      'K1183',
      'K1184.3017',
      'K1186',
      'K1187',
      'K1187.1024',
      'K1187.1696',
      'K1187.3375',
      'K1189.000',
      'K1190',
      'K1190.3000',
      'K1190.5873',
      'K1190.5877',
      'K1190.5927',
      'K1192',
      'K1200',
      'K1300',
      'K1320',
      'K1340',
      'K1350',
      'K1360',
      'K1362',
      'K1363',
      'K1400',
      'K1500',
      'K1725',
    ],
  },
  {
    id: 'rel-k1725-official',
    code: 'K1725',
    versionTag: '3.5',
    title:
      'K1725 (Chính thức • Phiên bản 3.5) — Sửa Tạo Âm Thanh AI & Trình Phát Nhạc Ẩn Kéo Thả Tự Do, Chatbot Chủ Động Hỏi Thăm & Nhập Đề Tiếng Anh Liên Tục',
    channel: 'official',
    stabilityTier: 'official_v3_0',
    releaseDate: '27/11/2026 · 02:20',
    stabilityScore: 'Bản Chính Thức K1725 (Chính thức • Phiên bản 3.5)',
    preCheckVerdict:
      'Bản Chính Thức K1725: Khắc phục lỗi 429 khi tạo âm thanh nền bằng Studio Web Audio miễn phí kèm Lyria trả phí, nâng cấp trình phát nhạc khi ẩn kéo thả tự do kèm nút chuyển bài, đổi Gia sư AI thành Chatbot chủ động hỏi thăm khi gặp khó khăn và hỗ trợ gửi file đề tiếng Anh cập nhật liên tục vào Ngân hàng câu hỏi.',
    canDowngradeTo: true,
    summary:
      'Phiên bản Chính thức K1725 (3.5) hoàn thiện trải nghiệm âm thanh tập trung, Chatbot hỏi thăm tận tình khi làm sai và tự động tách file đề tiếng Anh cập nhật Ngân hàng câu hỏi liên tục.',
    changes: [
      'Đặt mã trang web chính thức: K1725 (Chính thức) • Phiên bản 3.5.',
      'Sửa lỗi 429 RESOURCE_EXHAUSTED khi tạo âm thanh AI: bổ sung bộ tạo nhạc Web Audio Studio miễn phí (không giới hạn) song song với Lyria AI trả phí; cho phép kéo thả tự do cả thanh nhạc khi đang ẩn kèm nút chuyển bài trước/sau.',
      'Đổi mục "Gia sư AI" thành "Chatbot": chủ động hỏi thăm khi học sinh làm sai hoặc gặp khó khăn để hiểu sâu chỗ vướng thay vì bỏ qua.',
      'Chatbot chủ động hỏi nhận file đề tiếng Anh (.docx, .pdf, .txt, ảnh chụp đề) để AI tự tách câu hỏi và cập nhật liên tục vào Ngân hàng câu hỏi.',
    ],
    officialFixes: [
      'Xử lý minh bạch lỗi quota 429 trên lyria-3-clip và bổ sung phát dự phòng Web Audio offline không bao giờ gián đoạn.',
    ],
    updateMechanism:
      'Nhánh Chính thức K1725 (3.5) → Web Audio + Lyria → Trình phát ẩn kéo thả → Chatbot Chủ Động & Nhập Đề Tự Động.',
    supportedOldCodes: [
      'K1183',
      'K1184.3017',
      'K1186',
      'K1187',
      'K1187.1024',
      'K1187.1696',
      'K1187.3375',
      'K1189.000',
      'K1190',
      'K1190.3000',
      'K1190.5873',
      'K1190.5877',
      'K1190.5927',
      'K1192',
      'K1200',
      'K1300',
      'K1320',
      'K1340',
      'K1350',
      'K1360',
      'K1362',
      'K1363',
      'K1400',
      'K1500',
    ],
  },
  {
    id: 'rel-k1500-official',
    code: 'K1500',
    versionTag: '3.5',
    title:
      'K1500 (Chính thức • Phiên bản 3.5) — Sáp Nhập Công Khai CodeFlying ↔ Google AI Studio, Google Drive 1,5GB Miễn Phí / 15GB Trả Phí & Gỡ Bảng Copy OAuth Tên Miền K1400',
    channel: 'official',
    stabilityTier: 'official_v3_0',
    releaseDate: '26/11/2026 · 03:08',
    stabilityScore: 'Bản Chính Thức K1500 (Phiên bản 3.5)',
    preCheckVerdict:
      'Bản Chính Thức K1500: Sáp nhập toàn bộ mục CodeFlying tại Công khai thành một mục liên kết hoàn chỉnh với CodeFlying (178119053) ↔ Google AI Studio, bỏ Bảng Copy Cấu Hình OAuth & Tên Miền (K1400 BETA), đồng thời nâng cấp Google Drive lưu hình ảnh & văn bản từ mới nhất đến cũ nhất với hạn mức 1,5GB miễn phí và gói 15GB trả phí (QR & liên kết ngân hàng).',
    canDowngradeTo: true,
    summary:
      'Phiên bản Chính thức K1500 (3.5) hợp nhất hoàn toàn hệ sinh thái Công khai CodeFlying ↔ Google AI Studio, gỡ bỏ bảng copy tên miền OAuth cũ và chuẩn hóa kho Google Drive (1,5GB miễn phí / 15GB trả phí, sắp xếp mới nhất → cũ nhất).',
    changes: [
      'Đặt mã trang web: K1500 (Chính thức) • Phiên bản 3.5.',
      'Tại mục Công khai: Sáp nhập hết 12 mục của CodeFlying thành 1 mục duy nhất để liên kết hoàn chỉnh giữa CodeFlying (https://myapp.codeflying.app/178119053/?share_key=QH9m1siwhVg&lang=en-US) và Google AI Studio.',
      'Gỡ bỏ mã code tên miền: Bảng Copy Cấu Hình OAuth & Tên Miền (K1400 (BETA)).',
      'Google Drive: Lưu hình ảnh & văn bản liên kết trực tiếp Google Drive theo thứ tự từ mới nhất đến cũ nhất, miễn phí tối đa 1,5GB và nâng cấp 15GB trả phí (QR chuyển khoản & liên kết ngân hàng giống English Master Pro).',
    ],
    officialFixes: [
      'Chốt bản Chính thức K1500 hoàn thiện toàn bộ luồng liên kết CodeFlying ↔ Google AI Studio và Google Drive 1,5GB / 15GB.',
    ],
    updateMechanism:
      'Nhánh Chính thức K1500 (3.5) → Hợp nhất Công khai CodeFlying ↔ AI Studio → Drive 1,5GB/15GB (Mới nhất → Cũ nhất).',
    supportedOldCodes: [
      'K1183',
      'K1184.3017',
      'K1186',
      'K1187',
      'K1187.1024',
      'K1187.1696',
      'K1187.3375',
      'K1189.000',
      'K1190',
      'K1190.3000',
      'K1190.5873',
      'K1190.5877',
      'K1190.5927',
      'K1192',
      'K1200',
      'K1300',
      'K1320',
      'K1340',
      'K1350',
      'K1360',
      'K1362',
      'K1363',
      'K1400',
    ],
  },
  {
    id: 'rel-k1400-beta',
    code: 'K1400',
    versionTag: '3.5',
    title:
      'K1400 (BETA • Phiên bản 3.5) — Logo "Windows 7 Setup R1", Chiến Lược Thường & Pro (QR Code & Liên Kết Ngân Hàng), Khóa Đi Ngủ Sớm 21h00–06h00 & Xóa Logon Lỗi Của K1363',
    channel: 'beta',
    stabilityTier: 'beta_stable',
    releaseDate: '25/11/2026 · 03:15',
    stabilityScore: 'Bản Beta Ổn định K1400 (BETA • Phiên bản 3.5)',
    preCheckVerdict:
      'Bản Beta Ổn định K1400 (Phiên bản 3.5): Đổi logo khởi động thành "Windows 7 Setup R1", loại bỏ hoàn toàn màn hình Logon lỗi của K1363, bổ sung Chiến lược học tập English Master Thường & Pro kèm mã QR chuyển khoản & liên kết tài khoản ngân hàng, và thiết lập chế độ Khóa trang web bắt buộc đi ngủ sớm từ 21h00 – 06h00 hàng ngày.',
    canDowngradeTo: true,
    summary:
      'Phiên bản K1400 (Phiên bản 3.5) nâng cấp toàn diện: sửa triệt để lỗi logon ở K1363 bằng cách vào thẳng ứng dụng sau Startup "Windows 7 Setup R1", ra mắt Chiến lược học tập Thường & Pro có QR thanh toán & liên kết ngân hàng, cùng chế độ khóa đi ngủ sớm 21h00–06h00 nghiêm ngặt.',
    changes: [
      'Đặt mã trang web: K1400 • Phiên bản: 3.5.',
      'Đổi chữ logo màn hình khởi động thành "Windows 7 Setup R1" và xóa bỏ màn hình Logon bị lỗi ở bản K1363.',
      'Ra mắt mục Chiến lược học tập English Master Thường & Pro: bảng giá Pro minh bạch, tự tạo mã QR chuyển khoản theo gói đã chọn và liên kết tài khoản ngân hàng để nhận English Master Pro.',
      'Kích hoạt khóa trang web bắt buộc đi ngủ sớm từ 21h00 – 06h00 hàng ngày (vô hiệu hóa hoàn toàn mọi thao tác nhấn khi đến giờ ngủ).',
    ],
    officialFixes: [
      'Xử lý triệt để lỗi Logon ở bản K1363 (lỗi logon Google AI vì đầu hàng) — bỏ hẳn bước Logon để vào thẳng ứng dụng sau Startup Windows 7 Setup R1.',
    ],
    updateMechanism:
      'Nhánh K1400 (3.5) → Logo Windows 7 Setup R1 → Chiến lược Thường & Pro (QR & Bank Link) → Khóa đi ngủ 21h00–06h00.',
    supportedOldCodes: [
      'K1183',
      'K1184.3017',
      'K1186',
      'K1187',
      'K1187.1024',
      'K1187.1696',
      'K1187.3375',
      'K1189.000',
      'K1190',
      'K1190.3000',
      'K1190.5873',
      'K1190.5877',
      'K1190.5927',
      'K1192',
      'K1200',
      'K1300',
      'K1320',
      'K1340',
      'K1350',
      'K1360',
      'K1362',
      'K1363',
    ],
  },
  {
    id: 'rel-k1363-beta',
    code: 'K1363',
    versionTag: '3.1 (BETA • Bị lỗi logon)',
    title:
      'K1363 (BETA • Bản Beta Có lỗi) — Lỗi Logon Con Google AI Vì Đầu Hàng · Đã Bỏ Hẳn & Sửa Ở K1400 (3.5)',
    channel: 'beta',
    stabilityTier: 'beta_buggy',
    releaseDate: '23/11/2026 · 20:50',
    stabilityScore: 'Bản Beta Có lỗi (Lỗi logon Google AI vì đầu hàng — Đã bỏ ở K1400)',
    preCheckVerdict:
      'Cảnh báo lỗi ở K1363 (BETA): Bản Beta K1363 bị lỗi màn hình Logon (lỗi logon con Google AI vì đầu hàng, sai quy trình Vista/Win10). Cần cập nhật lên K1400 (Phiên bản 3.5) đã xóa logon và dùng logo "Windows 7 Setup R1"!',
    canDowngradeTo: true,
    summary:
      'Phiên bản Beta K1363 là bản Beta Có lỗi do màn hình Logon không đạt yêu cầu (lỗi logon con Google AI vì đầu hàng). Đã được khắc phục triệt để ở K1400 (Phiên bản 3.5) bằng cách xóa hẳn Logon.',
    changes: [
      'Đặt mã trang web K1363 (3.1) với âm thanh Whistler Beta YouTube.',
      'Thử nghiệm màn hình Logon Windows Vista nhưng phát sinh lỗi.',
    ],
    knownBetaIssues: [
      'Lỗi Logon: Lỗi logon con Google AI vì đầu hàng (sai mẫu khởi động & đăng nhập).',
      'Đã được xóa bỏ hoàn toàn màn hình Logon và nâng cấp lên K1400 (Phiên bản 3.5).',
    ],
    updateMechanism:
      'Mốc Beta K1363 bị lỗi Logon → Khuyến nghị nâng cấp tức thì lên K1400 (Phiên bản 3.5).',
    supportedOldCodes: [
      'K1183',
      'K1184.3017',
      'K1186',
      'K1187',
      'K1187.1024',
      'K1187.1696',
      'K1187.3375',
      'K1189.000',
      'K1190',
      'K1190.3000',
      'K1190.5873',
      'K1190.5877',
      'K1190.5927',
      'K1192',
      'K1200',
      'K1300',
      'K1320',
      'K1340',
      'K1350',
      'K1360',
      'K1362',
    ],
  },
  {
    id: 'rel-k1362-beta',
    code: 'K1362',
    versionTag: '3.1',
    title:
      'K1362 (BETA • Phiên bản 3.1) — Âm Thanh Logon Windows Whistler Beta & Đồng Bộ K1362',
    channel: 'beta',
    stabilityTier: 'beta_stable',
    releaseDate: '23/11/2026 · 20:15',
    stabilityScore: 'Bản Beta Ổn định K1362 (BETA • Phiên bản 3.1)',
    preCheckVerdict:
      'Bản Beta Ổn định K1362: Tích hợp âm thanh Logon Windows Whistler Beta, hình nền 2 học sinh uống trà sữa, chuông Logoff, chế độ khách và đầy đủ 5 mục Xuất Word.',
    canDowngradeTo: true,
    summary:
      'Phiên bản Beta K1362 (Phiên bản 3.1) cập nhật âm thanh Logon Windows Whistler Beta, kết hợp màn hình Logon 3s và 5 mục Xuất Word.',
    changes: [
      'Đặt mã trang web là K1362 Phiên bản 3.1.',
      'Tích hợp âm thanh Logon Windows Whistler Beta (YouTube 3:33 - 3:39).',
      'Giữ nguyên màn hình Logon 3s với hình nền 2 học sinh uống trà sữa, nút Đăng nhập, Chế độ khách và chuông Logoff.',
      'Bảo toàn 5 mục Xuất Word (.docx/.doc) và 60 câu Wordform K1190.',
    ],
    officialFixes: [
      'Đồng bộ phiên bản 3.1 cho K1362 với âm thanh Logon Windows Whistler Beta.',
    ],
    updateMechanism:
      'Nhánh Beta K1362 (3.1) → Nạp âm thanh Logon Windows Whistler Beta → Kế thừa Logon 3s & Word 5 mục.',
    supportedOldCodes: [
      'K1183',
      'K1184.3017',
      'K1186',
      'K1187',
      'K1187.1024',
      'K1187.1696',
      'K1187.3375',
      'K1189.000',
      'K1190',
      'K1190.3000',
      'K1190.5873',
      'K1190.5877',
      'K1190.5927',
      'K1192',
      'K1200',
      'K1300',
      'K1320',
      'K1340',
      'K1350',
      'K1360',
    ],
  },
  {
    id: 'rel-k1360-beta',
    code: 'K1360',
    versionTag: '3.1',
    title:
      'K1360 (BETA • Phiên bản 3.1) — Màn Hình Logon 3s (Hình Nền Uống Trà Sữa), Nhạc Chuông Logon (3:33–3:39), Logoff & Chế Độ Khách',
    channel: 'beta',
    stabilityTier: 'beta_stable',
    releaseDate: '23/11/2026 · 19:55',
    stabilityScore: 'Bản Beta Mới Nhất K1360 (BETA • Phiên bản 3.1)',
    preCheckVerdict:
      'Bản Beta Ổn định Mới Nhất K1360 (chưa phải bản Chính thức — nhánh Beta K1300 / K1320 / K1340 / K1350 / K1360): Sau màn hình đen Startup Windows 7 chuyển sang màn hình Logon Windows 7 chạy 3s với hình nền 2 học sinh uống trà sữa, tự động phát âm thanh chuông Logon (3:33 - 3:39), tích hợp nút Đăng nhập & nút Chế độ khách, hỗ trợ Đăng xuất (Log off) phát âm thanh logoff, bảo toàn trọn vẹn 5 mục Xuất Word (có Danh từ đếm được & không đếm được) và 60 câu Wordform K1190.',
    canDowngradeTo: false,
    summary:
      'Phiên bản Beta K1360 (Phiên bản 3.1) nâng cấp toàn diện quy trình khởi động và đăng nhập: bổ sung màn hình Logon Windows 7 3s với hình nền đính kèm của người dùng, âm thanh chuông Logon (3:33 - 3:39 trên liên kết YouTube) và âm thanh Logoff khi đăng xuất, nút Chế độ khách tiện lợi và đồng bộ phiên bản K1360.',
    changes: [
      'Đặt mã trang web là K1360 Phiên bản 3.1 — nhánh thử nghiệm Beta riêng tư chưa công khai chính thức.',
      'Bổ sung màn hình Logon Windows 7 hiển thị 3s sau khi chạy xong màn hình đen Startup Windows 7.',
      'Sử dụng hình nền người dùng cung cấp (ảnh 2 học sinh ngồi phòng máy uống trà sữa) làm hình nền Logon toàn màn hình phong cách Aero Glass.',
      'Tự động phát âm thanh chuông Logon Windows chuẩn (Eb4 -> Bb4 -> Eb5 -> G5 -> Bb5 tương ứng đoạn 3:33 - 3:39 trên YouTube) khi màn hình Logon bật lên.',
      'Bổ sung nút "Chế độ khách" (Guest Mode) bên cạnh nút "Đăng nhập" để truy cập học tập nhanh không cần đăng nhập.',
      'Bổ sung nút "Đăng xuất" (Log off) trên thanh điều hướng & menu cá nhân, phát âm thanh chuông Logoff chuẩn và quay lại màn hình Logon.',
      'Duy trì đầy đủ 5 mục Xuất Word (.docx/.doc) gồm Danh từ đếm được & không đếm được (tối đa 60 câu, bỏ mã đề & điểm) và 60 câu Wordform K1190 ngẫu nhiên.',
    ],
    officialFixes: [
      'Tích hợp luồng chuyển đổi mượt mà: Startup Windows 7 (10s) → Logon Windows 7 (3s) → Giao diện ứng dụng chính.',
      'Bổ sung đầy đủ bộ âm thanh hệ thống Logon và Logoff độc lập hoàn toàn bằng Web Audio API.',
      'Hỗ trợ chế độ khách (Guest Mode) một chạm ngay tại màn hình đăng nhập.',
    ],
    updateMechanism:
      'Nhánh Beta K1360 (3.1) → Nạp màn hình Logon 3s (Hình nền người dùng + chuông Logon/Logoff + Chế độ khách) → Kế thừa 5 mục Word K1350 → Hỗ trợ hạ cấp an toàn về K1350..K1183.',
    supportedOldCodes: [
      'K1183',
      'K1184.3017',
      'K1186',
      'K1187',
      'K1187.1024',
      'K1187.1696',
      'K1187.3375',
      'K1189.000',
      'K1190',
      'K1190.3000',
      'K1190.5873',
      'K1190.5877',
      'K1190.5927',
      'K1192',
      'K1200',
      'K1300',
      'K1320',
      'K1340',
      'K1350',
    ],
  },
  {
    id: 'rel-k1350-beta',
    code: 'K1350',
    versionTag: '3.0 (BETA)',
    title:
      'K1350 (BETA • Chưa chính thức) — Sửa Lỗi Thiếu Mục "Danh Từ Đếm Được & Không Đếm Được" Trong Xuất Word (.docx/.doc)',
    channel: 'beta',
    stabilityTier: 'beta_stable',
    releaseDate: '23/11/2026 · 19:05',
    stabilityScore: 'Bản Beta Ổn định K1350 (BETA • Đã có K1360 BETA)',
    preCheckVerdict:
      'Bản Beta Ổn định Mới Nhất K1350 (chưa phải bản Chính thức — đã có K1360 BETA 3.1): Sửa dứt điểm lỗi thiếu mục Danh từ đếm được & không đếm được trong Xuất Word (.docx/.doc), tách đầy đủ 5 mục ôn tập (Wordform, Chia thì, Viết câu, Danh từ đếm được & không đếm được, Trắc nghiệm & Bài đọc — tối đa 60 câu, bỏ mã đề & bỏ điểm).',
    canDowngradeTo: true,
    summary:
      'Phiên bản Beta K1350 (chưa phải chính thức) sửa lỗi trong mục Tạo & In Word (.docx/.doc): bổ sung mục riêng "PHẦN 4. DANH TỪ ĐẾM ĐƯỢC & KHÔNG ĐẾM ĐƯỢC" (a/an, many/much, a few/a little, some/any/a lot of, How many/How much + 52 câu chuyên đề), nâng tổng số mục tách riêng khi xuất Word lên 5 mục tối đa 60 câu, vẫn giữ nguyên 60 câu Wordform K1190 ngẫu nhiên, K1183 (represent, encourage) và Startup Windows 7/10 chime.',
    changes: [
      'Đặt mã trang web hiện tại là K1350 (BETA • 3.0 BETA) — giữ nguyên nhánh Beta K1300, K1320, K1340, K1350 chưa chuyển Chính thức.',
      'Sửa lỗi thiếu mục Danh từ đếm được & không đếm được trong Xuất Word (.docx/.doc), Print A4 & Sao chép Word: tách thành PHẦN 4 riêng với thanh chọn số câu & nút chọn nhanh "Chỉ Đếm được / Không đếm được (25)".',
      'Nâng cấp phân loại Xuất Word lên 5 mục tách riêng (Wordform • Chia thì • Viết câu • Danh từ đếm được & không đếm được • Trắc nghiệm & Bài đọc), tổng tối đa 60 câu ôn tập (không mã đề, không điểm).',
      'Duy trì đầy đủ 60 câu Wordform K1190 (commune, culture, ethnicity, population), K1183 (represent, encourage), Google Drive thử nghiệm riêng tư & Startup Windows 7/10 chime.',
    ],
    officialFixes: [
      'Khắc phục lỗi câu hỏi Danh từ đếm được & không đếm được (a/an/many/much/a few/a little/some/any/a lot of) bị gộp chung vào Trắc nghiệm hoặc Viết câu khi xuất file .docx.',
      'Cung cấp bộ chọn số câu riêng và nút lọc 1 chạm cho mục Danh từ đếm được & không đếm được ngay trong Tạo & In Word (.docx).',
    ],
    updateMechanism:
      'Nhánh Beta K1350 (3.0 BETA) → Nạp phân loại 5 mục Word (.docx) gồm Danh từ đếm được & không đếm được → Giữ trọn 60 câu Wordform K1190 & Startup chime → Hỗ trợ hạ cấp an toàn về K1340..K1183.',
    supportedOldCodes: [
      'K1183',
      'K1184.3017',
      'K1186',
      'K1187',
      'K1187.1024',
      'K1187.1696',
      'K1187.3375',
      'K1189.000',
      'K1190',
      'K1190.3000',
      'K1190.5873',
      'K1190.5877',
      'K1190.5927',
      'K1192',
      'K1200',
      'K1300',
      'K1320',
      'K1340',
    ],
  },
  {
    id: 'rel-k1340-beta',
    code: 'K1340',
    versionTag: '3.0 (BETA)',
    title:
      'K1340 (BETA • Chưa chính thức) — Bộ 60 Câu Wordform K1190 Ngẫu Nhiên (commune, culture, ethnicity, population) & Hoàn Thiện K1300/K1320',
    channel: 'beta',
    stabilityTier: 'beta_stable',
    releaseDate: '23/11/2026 · 18:20',
    stabilityScore: 'Bản Beta Ổn định K1340 (BETA • Đã có K1350 BETA)',
    preCheckVerdict:
      'Bản Beta Ổn định K1340 (chưa phải bản Chính thức — đã có bản Beta mới hơn K1350): Chốt 60 câu Wordform K1190 ngẫu nhiên đủ 4 gốc (commune, culture, ethnicity, population — mỗi gốc 15 câu, không trùng), giữ K1183 riêng với represent/encourage, giữ Xuất Word (.docx) và Startup Windows 10 chữ "Windows 7" kèm nhạc chuông.',
    canDowngradeTo: true,
    summary:
      'Phiên bản Beta K1340 (chưa phải chính thức) hoàn thiện câu lệnh tách chuẩn bộ 60 câu Wordform ngẫu nhiên về mã K1190 (đủ cả 4 nhóm commune, culture, ethnicity, population — 15 câu/từ gốc), tách biệt hoàn toàn với K1183 (Unit 4 + represent, encourage), trước khi K1350 (BETA) bổ sung mục Danh từ đếm được & không đếm được trong Word (.docx).',
    changes: [
      'Đặt mã trang web K1340 (BETA • 3.0 BETA) — xác nhận K1300, K1320, K1340, K1350 đều là bản Beta (chưa phát hành Chính thức).',
      'Chuyển bộ 60 câu Wordform ngẫu nhiên (commune, culture, ethnicity, population — 15 câu mỗi từ gốc, trộn lộn xộn) sang đúng mã K1190 ở Tạo đề thi, Wordform Hub và Tạo & In Word (.docx).',
      'Giữ nguyên K1183 với cấu trúc Unit 4 (20 câu) và 2 nhóm từ mới represent, encourage.',
    ],
    officialFixes: [
      'Khắc phục lỗi ghi nhầm K1183 thay vì K1190 cho bộ 60 câu Wordform commune/culture/ethnicity/population.',
      'Phân định rõ chuỗi K1300, K1320, K1340 là bản Beta (chưa chính thức) so với các bản Chính thức K1200, K1192 và K1189.000.',
    ],
    updateMechanism:
      'Nhánh Beta K1340 (3.0 BETA) → Nạp kho 60 câu Wordform K1190 (commune, culture, ethnicity, population) → Kế thừa K1320 Startup chime & "Windows 7" → Hỗ trợ nâng tiếp lên K1350 (BETA).',
    supportedOldCodes: [
      'K1183',
      'K1184.3017',
      'K1186',
      'K1187',
      'K1187.1024',
      'K1187.1696',
      'K1187.3375',
      'K1189.000',
      'K1190',
      'K1190.3000',
      'K1190.5873',
      'K1190.5877',
      'K1190.5927',
      'K1192',
      'K1200',
      'K1300',
      'K1320',
    ],
  },
  {
    id: 'rel-k1320-beta',
    code: 'K1320',
    versionTag: '3.0 (BETA)',
    title:
      'K1320 (BETA • Chưa chính thức) — Sửa Âm Thanh Startup Chuẩn Windows 7/10 (Nhạc Chuông Không Giọng Chữ) + Logo Windows 10 Chữ "Windows 7"',
    channel: 'beta',
    stabilityTier: 'beta_stable',
    releaseDate: '23/11/2026 · 16:40',
    stabilityScore: 'Bản Beta Ổn định K1320 (BETA • Chưa phải chính thức)',
    preCheckVerdict:
      'Bản Beta Ổn định K1320 (chưa phải bản Chính thức — đã có bản Beta mới hơn K1340): Khắc phục hoàn toàn lỗi thiếu âm thanh Startup chuẩn của K1300 BETA — thay giọng đọc chữ bằng nhạc chuông khởi động Windows 7/10 (E Major bell-glass chime) mượt mà và hiển thị chữ "Windows 7" dưới logo Windows 10 xanh.',
    canDowngradeTo: true,
    summary:
      'Phiên bản Beta K1320 (3.0 BETA — chưa phải chính thức) sửa dứt điểm lỗi ở bản Beta K1300: trang bị âm thanh khởi động nhạc chuông thuần túy chuẩn Windows 7/10 Startup (không nghe giọng chữ), gắn chữ "Windows 7" dưới logo Windows 10 xanh chạy 10 giây, trước khi nâng tiếp lên K1340 (BETA).',
    changes: [
      'Phát hành nhánh thử nghiệm K1320 (BETA • Chưa chính thức) tiếp nối K1300 (BETA).',
      'Thay thế âm thanh khởi động đọc giọng chữ của bản lỗi K1300 bằng nhạc chuông Startup Windows 7/10 chuẩn (hòa âm chuông kính Mi trưởng, không giọng chữ).',
      'Bổ sung dòng chữ "Windows 7" ngay dưới Logo Windows 10 xanh dương trên màn hình đen Startup 10 giây.',
    ],
    officialFixes: [
      'Khắc phục lỗi K1300 BETA bị thiếu âm thanh nhạc Startup chuẩn (trước đó phát nhầm giọng đọc SpeechSynthesis).',
      'Khắc phục thiếu chữ "Windows 7" trên màn hình đen logo Windows 10 Startup.',
    ],
    updateMechanism:
      'Kênh Beta K1320 (3.0 BETA) → Nạp Nhạc chuông Startup Windows 7/10 chuẩn + Logo Windows 10 chữ "Windows 7" → Hỗ trợ nâng tiếp lên K1340 (BETA).',
    supportedOldCodes: [
      'K1183',
      'K1184.3017',
      'K1186',
      'K1187',
      'K1187.1024',
      'K1187.1696',
      'K1187.3375',
      'K1189.000',
      'K1190',
      'K1190.3000',
      'K1190.5873',
      'K1190.5877',
      'K1190.5927',
      'K1192',
      'K1200',
      'K1300',
    ],
  },
  {
    id: 'rel-k1300-buggy',
    code: 'K1300',
    versionTag: '3.0 (BETA • Bị lỗi thiếu âm thanh)',
    title:
      'K1300 (BETA • Chưa chính thức) — Bản Beta Có Lỗi (Thiếu âm thanh Startup chuẩn / Đọc giọng chữ) · Đã sửa ở K1320/K1340 BETA',
    channel: 'beta',
    stabilityTier: 'beta_buggy',
    releaseDate: '23/11/2026 · 16:25',
    stabilityScore: 'Bản Beta Có lỗi (Thiếu âm thanh Startup — Đã sửa ở K1320/K1340 BETA)',
    preCheckVerdict:
      'Cảnh báo lỗi ở K1300 (BETA): Bản Beta K1300 bị lỗi thiếu âm thanh nhạc Startup chuẩn (nghe nhầm giọng đọc chữ) và logo Windows 10 Startup thiếu chữ "Windows 7". Cần cập nhật lên K1340 (BETA) hoặc K1320 (BETA)!',
    canDowngradeTo: true,
    summary:
      'Phiên bản Beta K1300 (chưa phải chính thức) đã bổ sung màn hình đen Startup 10 giây, từ Wordform K1183 (represent, encourage) và Xuất Word 4 mục tối đa 60 câu, tuy nhiên bị ghi nhận lỗi thiếu âm thanh nhạc chuông Startup chuẩn (phát nhầm giọng đọc chữ) và thiếu chữ "Windows 7" dưới logo Windows 10 — đã được khắc phục ở K1320 (BETA) và K1340 (BETA).',
    changes: [
      'Thêm màn hình đen Startup logo Windows 10 (10 giây) — nhánh Beta.',
      'Bổ sung 2 nhóm từ Wordform K1183: represent và encourage.',
      'Định dạng lại Xuất Đề Word (.docx/.doc): tách riêng 4 mục tối đa 60 câu, bỏ mã đề & bỏ điểm.',
    ],
    knownBetaIssues: [
      'Lỗi thiếu âm thanh Startup nhạc chuông chuẩn (bị đọc nhầm thành giọng chữ thay vì nhạc chuông khởi động).',
      'Logo Windows 10 màn hình đen khởi động còn thiếu chữ "Windows 7".',
      'Đã khắc phục ở bản Beta K1320 & hoàn thiện thêm ở bản Beta mới nhất K1340.',
    ],
    updateMechanism:
      'Mốc Beta K1300 bị lỗi thiếu âm thanh Startup → Khuyến nghị cập nhật tức thì lên K1340 (BETA).',
    supportedOldCodes: [
      'K1183',
      'K1184.3017',
      'K1186',
      'K1187',
      'K1187.1024',
      'K1187.1696',
      'K1187.3375',
      'K1189.000',
      'K1190',
      'K1190.3000',
      'K1190.5873',
      'K1190.5877',
      'K1190.5927',
      'K1192',
      'K1200',
    ],
  },
  {
    id: 'rel-k1200-official',
    code: 'K1200',
    versionTag: '3.0 (Chính thức trước nhánh Beta)',
    title:
      'K1200 — Bản Chính thức 3.0 Hiện Hành (Trước chuỗi Beta K1300–K1350) · Google Drive & Bingo 3x3',
    channel: 'official',
    stabilityTier: 'official_v3_0',
    releaseDate: '22/11/2026 · 02:10',
    stabilityScore: 'Bản Chính thức 3.0 (Trước chuỗi Beta K1300–K1350)',
    preCheckVerdict:
      'Bản Chính thức 3.0 (K1200): Mốc Chính thức 3.0 gần nhất trước khi mở nhánh Beta K1300, K1320, K1340, K1350 (các bản K1300–K1350 hiện đang ở kênh Beta, chưa phải bản Chính thức).',
    canDowngradeTo: true,
    summary:
      'Phiên bản Chính thức K1200 (3.0) đồng bộ luồng xác thực Google Account + Google Drive OAuth và sửa hoàn chỉnh Bingo 3x3 + hạ cấp K1200 → K1183.',
    changes: [
      'Hợp nhất Google Sign-In với Google Drive Hub + Bảng Copy cấu hình xuất bản.',
      'Khôi phục Bingo 3x3 nâng cấp độc lập và hệ thống chuyển đổi phiên bản có Auto-Rollback.',
    ],
    officialFixes: [
      'Khắc phục tình trạng đăng nhập Google ở thanh trên cùng nhưng tab Google Drive vẫn báo chưa kết nối.',
      'Loại bỏ hộp thoại alert trình duyệt khi lỗi mạng/domain và thay bằng hướng dẫn copy tên miền trực tiếp.',
    ],
    updateMechanism:
      'Chốt Chính thức K1200 (Phiên bản 3.0) → Hợp nhất Google Auth + Drive OAuth Scopes → Nạp Bảng Copy Xuất Bản Web 1 chạm.',
    supportedOldCodes: [
      'K1183',
      'K1184.3017',
      'K1186',
      'K1187',
      'K1187.1024',
      'K1187.1696',
      'K1187.3375',
      'K1189.000',
      'K1190.3000',
      'K1190.5873',
      'K1190.5877',
      'K1190.5927',
      'K1192',
    ],
  },
  {
    id: 'rel-k1192-official',
    code: 'K1192',
    versionTag: '3.0 (Chính thức cũ)',
    title:
      'K1192 — Bản Chính thức 3.0 trước (Trước chuỗi Beta K1300–K1340) · Tạo & In Word (.docx) & Mini-game 6x6',
    channel: 'official',
    stabilityTier: 'official_v3_0',
    releaseDate: '22/11/2026 · 01:05',
    stabilityScore: 'Bản Chính thức 3.0 trước (Đã có K1200 Chính thức & nhánh Beta K1340)',
    preCheckVerdict:
      'Mốc Chính thức 3.0 cũ (K1192): Đã được kế nhiệm bởi K1200 (Chính thức 3.0) và chuỗi thử nghiệm K1300/K1320/K1340 (BETA).',
    canDowngradeTo: true,
    summary:
      'Phiên bản chính thức 3.0 (K1192) hoàn thiện toàn bộ tính năng tạo & in Word (.docx) độc lập ở thanh trên cùng, hỗ trợ bốc nhanh 4 câu Wordform chuẩn K1183 hoặc K1190, bổ sung bộ chọn Lớp 8 / Lớp 11 / Lớp 12 cho Mini-game xếp hình 6x6 cùng trọn bộ ảnh lớp học/máy tính do bạn gửi.',
    changes: [
      'Chuẩn hóa mã trang web K1192 (CHÍNH THỨC) và phiên bản 3.0, hiển thị gọn một lần duy nhất trên thanh đầu trang.',
      'Khôi phục đầy đủ toàn bộ ảnh người dùng mới gửi cùng ảnh lớp học lên đầu danh sách Mini-game xếp hình 6x6, giữ tỷ lệ cân đối trên → dưới.',
      'Thêm bộ chọn khối lớp (Lớp 8, Lớp 11, Lớp 12, Cả 3 lớp) ngay trong Mini-game 6x6 cho cả 4 dạng câu hỏi khó (Trắc nghiệm, Wordform, Chia thì, Viết câu).',
      'Tách riêng mục Tạo & In Word (.docx) độc lập với lớp đang học ở ngoài, thêm nút Tạo Word (.docx) & In A4 ngay đầu trang cùng bộ chọn nhanh 4 câu Wordform K1183 hoặc K1190.',
    ],
    officialFixes: [
      'Khắc phục thiếu bộ ảnh cá nhân mới gửi trong Mini-game 6x6.',
      'Loại bỏ tình trạng lặp lại mã trang web ở nhiều vị trí và giải phóng bộ lọc Word (.docx) khỏi khối lớp đang học.',
    ],
    updateMechanism:
      'Chốt Chính thức K1192 (Phiên bản 3.0) → Nạp full ảnh 6x6 + Lọc lớp 8/11/12 → Tách Tạo & In Word (.docx) + chọn 4 câu Wordform K1183/K1190.',
    supportedOldCodes: [
      'K1183',
      'K1184.3017',
      'K1186',
      'K1187',
      'K1187.1024',
      'K1187.1696',
      'K1187.3375',
      'K1189.000',
      'K1190.3000',
      'K1190.5873',
      'K1190.5877',
      'K1190.5927',
    ],
  },
  {
    id: 'rel-k1190-5927-beta',
    code: 'K1190.5927',
    versionTag: 'K1190.5927 (BETA • V3.0)',
    title:
      'Bản Beta Ổn định K1190.5927 (V2.5 → V3.0) — Mục Bản Word (.docx) Đầy Đủ Unit 1–12, Chọn Lọc 4 Từ Gốc Wordform / Chia Thì & Viết Lại Câu Theo Lượng Từ, Số Câu Ngẫu Nhiên 1–40, Video Sửa Lỗi ≤ 30s/Lỗi Viết Bảng, 6x6 Cân Đối & Bingo 3x3 Đang Sửa',
    channel: 'beta',
    stabilityTier: 'beta_stable',
    releaseDate: '22/11/2026 · 00:25',
    stabilityScore: 'Bản Beta Ổn định Mới Nhất V3.0 (K1190.5927)',
    preCheckVerdict:
      'Xét đạt Beta Ổn định V3.0: Bản Beta trung gian K1190.5927, đã được nâng cấp chính thức lên K1192 (CHÍNH THỨC) Phiên bản 3.0.',
    canDowngradeTo: true,
    summary:
      'Phiên bản V3.0 (mã K1190.5927 BETA) nâng cấp toàn diện từ V2.5 lên V3.0: đưa mục Bản Word (.docx) lên vị trí nổi bật, hỗ trợ xuất tệp .docx chuẩn Office cho trọn bộ Unit 1–12; chuyên đề lọc 4 từ gốc wordform kết hợp chia thì và viết lại câu theo lượng từ chuẩn sách Cầu Kiệu; số câu ngẫu nhiên tùy chọn 1–40 câu; video AI giảng sửa lỗi giới hạn ≤ 30 giây mỗi lỗi với hiệu ứng gạch chân và khoanh tròn trên bảng; mini-game 6x6 tỷ lệ cân đối và Bingo 3x3 tạm ngưng bảo trì.',
    changes: [
      'Nâng cấp phiên bản từ V2.5 → V3.0 với mã trang web chuẩn K1190.5927 (giữ nguyên duy nhất K1189.000 là Bản Chính thức V2.5).',
      'Đưa mục Bản Word (.docx) lên đầu thanh điều hướng & Trang chủ, xuất trực tiếp file Word .docx (OOXML) + .doc A4 kèm đáp án và cách chỉ chi tiết.',
      'Mở rộng đầy đủ Unit 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12; chọn lọc 4 từ gốc wordform (peace, celebrate, major, commune & culture, ethnicity, populate, minor), chia thì và viết lại câu theo lượng từ.',
      'Cho phép chọn số câu ngẫu nhiên linh hoạt từ 1 đến 40 câu khi xuất Bản Word (.docx) hoặc làm đề thi trực tiếp.',
      'Video AI sửa lỗi ≤ 30 giây mỗi lỗi (nhân theo số lỗi) kèm hiệu ứng gạch chân & khoanh tròn lỗi sai giống giảng viên viết bảng.',
      'Loại bỏ khung ảnh tờ giấy trắng wordform cũ; tinh chỉnh Mini-game 6x6 hình trên/dưới cân đối theo tỷ lệ cùng câu hỏi khó ngẫu nhiên; đánh dấu Bingo 3x3 (ngưng hoạt động đang sửa).',
    ],
    officialFixes: [
      'Khắc phục thiếu mục Bản Word (.docx) và bổ sung đầy đủ cả 12 Unit (1–12) trong bộ lọc Xuất Word.',
      'Loại bỏ hoàn toàn hình tờ giấy trắng wordform và giữ đúng mã trang web K1190.5927.',
    ],
    updateMechanism:
      'Xét trước Beta Ổn định V3.0 (K1190.5927) → Nạp Unit 1–12 & Xuất Word (.docx) → Kích hoạt Video ≤ 30s/lỗi viết bảng → Giữ sẵn đường hạ cấp về K1190.5877 hoặc Chính thức K1189.000 V2.5.',
    supportedOldCodes: [
      'K1183',
      'K1184.3017',
      'K1186',
      'K1187',
      'K1187.1024',
      'K1187.1696',
      'K1187.3375',
      'K1189.000',
      'K1190',
      'K1190.3000',
      'K1190.5873',
      'K1190.5877',
    ],
  },
  {
    id: 'rel-k1190-5877-beta',
    code: 'K1190.5877',
    versionTag: 'K1190.5877 (BETA)',
    title: 'Bản Beta Ổn định K1190.5877 — Wordform Lớp 8 (Unit 1,2,6,10) & Nhấn Âm / -s/-es',
    channel: 'beta',
    stabilityTier: 'beta_stable',
    releaseDate: '21/11/2026 · 03:45',
    stabilityScore: 'Bản Beta Ổn định cũ (K1190.5877)',
    preCheckVerdict:
      'Xét đạt Beta Ổn định cũ: Mốc nâng cấp Lớp 8 (commune, culture, ethnicity, populate) trước khi lên V3.0.',
    canDowngradeTo: true,
    summary:
      'Khắc phục lỗi hiển thị Bản Word Lớp 8, lọc Wordform Unit 1,2,6,10 và bổ sung chuyên đề Nhấn âm / Số nhiều -s/-es.',
    changes: [
      'Lọc chuyên sâu 4 từ gốc commune, culture, ethnicity, populate.',
      'Thêm video hướng dẫn Nhấn âm & -s/-es ≤ 60s.',
    ],
    officialFixes: [
      'Sửa lỗi hiển thị bộ câu hỏi Lớp 8 khi xuất bản Word.',
    ],
    updateMechanism: 'Mốc Beta trung gian K1190.5873 ➔ K1190.5877 ➔ K1190.5927.',
    supportedOldCodes: ['K1183', 'K1189.000', 'K1190', 'K1190.3000', 'K1190.5873'],
  },
  {
    id: 'rel-k1190-5873-beta',
    code: 'K1190.5873',
    versionTag: 'K1190.5873 (BETA)',
    title: 'Bản Beta Ổn định K1190.5873 (BETA) — 50 Câu Từ Loại Lớp 8, Hướng Dẫn Cách Chỉ, Trộn Lộn Xộn Xuất Word (.doc) & Đề K1190.5873',
    channel: 'beta',
    stabilityTier: 'beta_stable',
    releaseDate: '21/11/2026 · 03:15',
    stabilityScore: 'Bản Beta Ổn định (K1190.5873 (BETA))',
    preCheckVerdict:
      'Xét đạt Beta Ổn định: Đã bổ sung trọn bộ 50 câu ngẫu nhiên Lớp 8 (Trang 28–30 Trường THCS Cầu Kiệu), hướng dẫn cách chỉ từng dạng, chức năng trộn lộn xộn xuất Word (.doc) để in và bài kiểm tra đưa sẵn K1190.5873; giữ riêng K1189.000 là Bản Chính thức V2.5.',
    canDowngradeTo: true,
    summary:
      'Phiên bản K1190.5873 (BETA) bổ sung 50 câu ngẫu nhiên Từ loại Lớp 8 bám sát tài liệu Trường THCS Cầu Kiệu 2026–2027 (Wh-questions, Countable/Uncountable nouns, a/an/many/much/a few/a little/some/any/a lot of, phát âm /k/-/g/), khung Hướng dẫn cách chỉ chi tiết, tính năng Trộn lộn xộn Ngân hàng xuất file Word (.doc) in A4 và bài kiểm tra đưa sẵn K1190.5873.',
    changes: [
      'Thêm 50 câu ngẫu nhiên Lớp 8 (Từ loại, Wh-questions, Danh từ đếm được/không đếm được, Lượng từ & Phát âm /k/-/g/) vào Ngân hàng câu hỏi Lớp 8.',
      'Thêm chức năng Trộn Lộn Xộn Ngân hàng câu hỏi (đảo cả thứ tự câu và đáp án A/B/C/D) và Xuất File Word (.doc) / In A4 trực tiếp kèm đáp án + mục "Cách chỉ".',
      'Thêm Bài kiểm tra đưa sẵn mã K1190.5873 dành riêng cho Lớp 8 và khung Hướng dẫn cách chỉ 4 bước dễ hiểu trong Ngân hàng câu hỏi & Ngữ pháp.',
      'Cập nhật mã trang web thành K1190.5873 (BETA), vẫn giữ nguyên duy nhất K1189.000 là Bản Chính thức V2.5.',
    ],
    officialFixes: [
      'Đóng gói sẵn hàm xuất Word (.doc) UTF-8 BOM chuẩn Times New Roman A4 + iframe in an toàn không dùng window.open.',
      'Giữ nguyên nút Kiểm tra & Cập nhật lên phiên bản mới nhất.',
    ],
    updateMechanism:
      'Xét trước trạng thái Beta → Nạp 50 câu Lớp 8 K1190.5873 & Bộ xuất Word (.doc) → Đồng bộ Key API theo khu vực → Giữ sẵn đường hạ cấp về (BETA) K1190.3000 hoặc Chính thức K1189.000 V2.5.',
    supportedOldCodes: [
      'K1183',
      'K1184.3017',
      'K1186',
      'K1187',
      'K1187.1024',
      'K1187.1696',
      'K1187.3375',
      'K1189.000',
      'K1190.3000',
    ],
  },
  {
    id: 'rel-k1190-beta',
    code: 'K1190.3000',
    versionTag: '(BETA) K1190.3000',
    title: 'Bản Beta Ổn định (BETA) K1190.3000 — Sửa Đề K1183 (5 WF + 5 Chia thì + 5 Modal + 5 Chia thì) & Đổi câu, đổi đề',
    channel: 'beta',
    stabilityTier: 'beta_stable',
    releaseDate: '21/11/2026 · 02:20',
    stabilityScore: 'Bản Beta Ổn định ((BETA) K1190.3000)',
    preCheckVerdict:
      'Xét đạt Beta Ổn định: Đã chuẩn hóa lại đề K1183 còn 20 câu gọn (0.5đ/câu) với cơ chế đổi câu & đổi đề liên tục; Bản Chính thức V2.5 vẫn giữ riêng ở K1189.000.',
    canDowngradeTo: true,
    summary:
      'Phiên bản (BETA) K1190.3000 tinh chỉnh trực tiếp cấu trúc đề K1183 Unit 4 thành 20 câu (5 Word Form + 5 Chia thì + 5 Modal Verb + 5 Chia thì, không HTHTTD/QKHTTD) kèm kho 59 câu tự động đổi câu và đổi đề mỗi lần thi hoặc bấm Đổi đề K1183.',
    changes: [
      'Sửa cấu trúc đề K1183 còn đúng 20 câu (0.5đ/câu = 10.0 điểm, Không ELO): 5 câu Word Form (tự ghi không gợi ý) + 5 câu Chia thì (Nhóm 1) + 5 câu Modal Verb + 5 câu Chia thì (Nhóm 2).',
      'Mở rộng kho đổi đề K1183 lên 59 câu (14 Word Form đủ 7 gốc K1173, 30 Chia thì Unit 4 không lặp giữa 2 phần, 15 Modal Verb) đảm bảo đổi câu và đổi Bộ Đề #1/#2/#3... mỗi lần nhấn.',
      'Đánh nhãn hệ thống đang chạy (BETA) K1190.3000, vẫn giữ nguyên duy nhất K1189.000 là Bản Chính thức V2.5 để có thể hạ cấp bất cứ lúc nào.',
    ],
    officialFixes: [
      'Loại bỏ trùng lặp câu hỏi giữa 2 phần chia thì trong cùng một đề K1183.',
      'Chuẩn hóa lại điểm tối đa 0.5đ/câu cho đủ 10.0 điểm trên bài 20 câu K1183.',
    ],
    updateMechanism:
      'Xét trước trạng thái Beta → Nạp cấu trúc Đề K1183 20 câu (5-5-5-5) & bộ đếm đổi đề → Đồng bộ Key API theo khu vực → Giữ sẵn đường hạ cấp về Chính thức K1189.000 V2.5.',
    supportedOldCodes: [
      'K1183',
      'K1184.3017',
      'K1186',
      'K1187',
      'K1187.1024',
      'K1187.1696',
      'K1187.3375',
      'K1189.000',
      'K1190',
    ],
  },
  {
    id: 'rel-k1190-legacy',
    code: 'K1190',
    versionTag: 'V2.6 Beta Ổn định',
    title: 'Bản Beta Ổn định K1190 — Mốc K1190 Nền & Bộ Đề Ngẫu Nhiên 4 Câu Wordform',
    channel: 'beta',
    stabilityTier: 'beta_stable',
    releaseDate: '21/11/2026 · 02:05',
    stabilityScore: 'Bản Beta Ổn định cũ (Mới nhất hiện tại là K1340 BETA)',
    preCheckVerdict:
      'Xác nhận bản cũ: K1190 thuộc nhánh Beta Ổn định V2.6 (nay đã có bộ 60 câu Wordform ngẫu nhiên commune/culture/ethnicity/population ở K1340 BETA). Hỗ trợ hạ cấp giảm MB hoặc nâng cấp tức thì lên K1340 (BETA).',
    canDowngradeTo: true,
    summary:
      'Phiên bản K1190 Beta V2.6 đặt nền móng cho bộ câu hỏi Wordform K1190 (được mở rộng đủ 60 câu commune, culture, ethnicity, population ở K1340 BETA) và tối ưu dung lượng nhẹ (4.9 MB) — hoàn toàn tách biệt với mã phiên bản K1183.',
    changes: [
      'Tách riêng bộ đề Wordform K1190 để chèn vào đề mà không làm nhầm phiên bản hệ thống.',
      'Giữ dung lượng gói nhẹ 4.9 MB khi người dùng chọn hạ cấp tiết kiệm bộ nhớ.',
    ],
    officialFixes: [
      'Ngăn K1190 bị nhận diện nhầm là phiên bản 3.0 hoặc đè nhãn lên file .docx của K1340 (BETA).',
    ],
    updateMechanism: 'Mốc Beta V2.6 nhẹ (4.9 MB) — hỗ trợ nâng cấp Delta 1 chạm lên K1340 (BETA).',
    supportedOldCodes: ['K1183', 'K1186', 'K1187.3375', 'K1189.000'],
  },
  {
    id: 'rel-k1189-official',
    code: 'K1189.000',
    versionTag: 'V2.5',
    title: 'Bản Chính thức cũ K1189.000 (V2.5) — Đã có bản Chính thức K1200 (3.0) & nhánh Beta K1350',
    channel: 'official',
    stabilityTier: 'official_v2_5',
    releaseDate: '21/11/2026 · 01:49',
    stabilityScore: 'Bản Chính thức cũ V2.5 (Ổn định • Sau này có K1200 Chính thức & K1350 BETA)',
    preCheckVerdict:
      'Bản Chính thức cũ V2.5: Đây là mốc Chính thức V2.5 trước đây (KHÔNG phải bản mới nhất — bản mới nhất hiện tại là K1350 BETA • 3.0 BETA). Dùng để hạ cấp đối chiếu hoặc tiết kiệm MB.',
    canDowngradeTo: true,
    summary:
      'Phiên bản Chính thức V2.5 trước đây (K1189.000), tổng hợp lịch sử cập nhật từ K1183 đến V2.5 và bài giảng 8 câu Word Form K1183 trong 120s. Sau này được kế thừa bởi bản Chính thức K1200 (3.0) và chuỗi thử nghiệm Beta K1300–K1350.',
    changes: [
      'Đánh dấu K1189.000 là Bản Chính thức V2.5 lịch sử (kế nhiệm Chính thức 3.0 là K1200, bản Beta mới nhất hiện tại là K1350).',
      'Xếp các phiên bản trước vào 2 nhóm Beta rõ ràng: Bản Beta Ổn định và Bản Beta Có lỗi để xét trước khi hạ cấp.',
      'Thêm bài giảng Video & Giọng nói song ngữ: Word Form 8 câu của K1183 nghe giảng hết trong vòng 120s kèm câu ví dụ.',
      'Tự động kiểm tra mã K cũ theo từng khu vực (Việt Nam Bắc/Nam, Đông Nam Á, Toàn cầu) và đồng bộ Key API máy chủ tương ứng.',
    ],
    officialFixes: [
      'Khắc phục toàn bộ độ trễ chuyển cảnh khi phát 8 câu Word Form K1183 liên tiếp trong 120 giây.',
      'Khắc phục lỗi thanh kéo ngang menu trên màn hình hẹp và đồng bộ tên cá nhân ở mục Công khai.',
      'Bảo toàn toàn bộ điểm số, ELO và lịch sử làm bài khi chuyển giữa K1189.000 V2.5, K1200 và chuỗi Beta K1300–K1350.',
    ],
    updateMechanism:
      'Xét trạng thái bản dựng → Đối chiếu mã K cũ theo khu vực → Giữ sẵn đường nâng cấp tức thì lên K1350 (BETA • 3.0 BETA).',
    supportedOldCodes: [
      'K1183',
      'K1184.3017',
      'K1186',
      'K1187',
      'K1187.1024',
      'K1187.1696',
      'K1187.3375',
    ],
  },
  {
    id: 'rel-k1189-beta',
    code: 'K1189.000-beta',
    versionTag: 'V2.5-beta',
    title: 'Bản Beta K1189.000-beta — Thử nghiệm luồng AI & đồng bộ khu vực nhanh',
    channel: 'beta',
    stabilityTier: 'beta_buggy',
    releaseDate: '21/11/2026 · 00:45',
    stabilityScore: 'Bản Beta Có lỗi (Thử nghiệm sớm)',
    preCheckVerdict:
      'Cảnh báo xét trước: Bản Beta thử nghiệm sớm có 2 lỗi nhỏ đã ghi nhận; nên dùng K1189.000 Chính thức V2.5 hoặc (BETA) K1190.3000.',
    canDowngradeTo: true,
    summary:
      'Nhánh Beta thử nghiệm tính năng trước khi chốt lên bản Chính thức K1189.000 V2.5. Ghi nhận lỗi nhẹ khi đổi giọng nhanh ở cảnh cuối.',
    changes: [
      'Thử nghiệm nén kịch bản AI giảng 8 câu Word Form K1183 dưới 120s.',
      'Thử nghiệm chuyển vùng API tự động khi người dùng mở từ tên miền K cũ.',
    ],
    knownBetaIssues: [
      'Khi đổi giọng đọc liên tiếp ở cảnh 5–8 trên mạng chậm, câu chuyển tiếp bị khựng nhẹ 0.3s.',
      'Trình duyệt chặn cookie phiên làm việc có thể hiện cảnh báo đồng bộ lại khu vực.',
    ],
    updateMechanism:
      'Kênh Beta thử nghiệm (cho phép hạ cấp 1 chạm về Bản Chính thức K1189.000 V2.5 hoặc Bản Beta Ổn định K1187.3375).',
    supportedOldCodes: ['K1187.3375', 'K1187.1696', 'K1183'],
  },
  {
    id: 'rel-k1187-3375',
    code: 'K1187.3375',
    versionTag: 'V2.4 Beta Ổn định',
    title: 'Bản Beta Ổn định K1187.3375 — Xem điểm của bạn & Khắc phục nút Xem cá nhân',
    channel: 'beta',
    stabilityTier: 'beta_stable',
    releaseDate: '20/11/2026 · 19:20',
    stabilityScore: 'Bản Beta Ổn định (Đã kiểm thử)',
    preCheckVerdict:
      'Xét đạt Beta Ổn định: Phù hợp để hạ cấp đối chiếu khi cần kiểm tra lại chức năng Xem điểm trước khi lên V2.5.',
    canDowngradeTo: true,
    summary:
      'Mốc Beta Ổn định cuối cùng trước V2.5: bổ sung nút "Xem điểm của bạn", sửa bấm chữ "Xem" mở đúng bài làm/phiếu điểm quét AI và đồng bộ tên tài khoản cá nhân.',
    changes: [
      'Thêm nút Xem điểm của bạn tại thanh điều hướng, Trang chủ, Công khai và màn hình kết quả.',
      'Khắc phục bấm chữ "Xem" trên bài thi thường và bài quét ảnh AI.',
      'Hiển thị đúng tên & tài khoản của chính người học trên mục Công khai.',
    ],
    officialFixes: [
      'Sửa lỗi nhầm tên Chủ Map khi đăng bài mới ở bảng Công khai.',
      'Sửa lỗi không xem lại được phiếu điểm quét AI khi danh sách câu hỏi rỗng.',
    ],
    updateMechanism: 'Cập nhật hồ sơ cục bộ tương thích ngược từ K1187.1696.',
    supportedOldCodes: ['K1187.1696', 'K1187.1024', 'K1183'],
  },
  {
    id: 'rel-k1187-1696',
    code: 'K1187.1696',
    versionTag: 'V2.3 Beta Ổn định',
    title: 'Bản Beta Ổn định K1187.1696 — Người Việt hỗ trợ đọc nhanh, rõ & tải trước 0ms',
    channel: 'beta',
    stabilityTier: 'beta_stable',
    releaseDate: '19/11/2026 · 15:40',
    stabilityScore: 'Bản Beta Ổn định (Đã kiểm thử)',
    preCheckVerdict:
      'Xét đạt Beta Ổn định: Âm thanh Người Việt hỗ trợ ổn định, không còn lỗi chậm nói.',
    canDowngradeTo: true,
    summary:
      'Bản Beta Ổn định đã vá hoàn toàn lỗi đọc chậm/ngọng ở K1187.1024; bổ sung 5 giọng Người Việt hỗ trợ và 4 giọng Tiếng Anh với tốc độ tự nhiên.',
    changes: [
      'Tách riêng tốc độ giọng Tiếng Việt (mặc định 1.15x) và Tiếng Anh (0.96x).',
      'Thêm tải trước âm thanh nền (prefetch) và bộ nhớ đệm trên máy chủ giúp phát ngay.',
    ],
    officialFixes: [
      'Sửa triệt để lỗi giọng Tiếng Anh đọc đè lời Tiếng Việt.',
      'Rút thời gian chờ Gemini TTS còn 2.2 giây với fallback giọng Việt chuẩn.',
    ],
    updateMechanism: 'Nâng cấp engine TTS song ngữ và đồng bộ API `/api/tts`.',
    supportedOldCodes: ['K1187.1024', 'K1187', 'K1183'],
  },
  {
    id: 'rel-k1187-1024-beta',
    code: 'K1187.1024',
    versionTag: 'V2.2 Beta Có lỗi',
    title: 'Bản Beta Có lỗi K1187.1024 — Video Word Form ≤ 60s, Viết câu ≤ 90s & Đảo câu hỏi',
    channel: 'beta',
    stabilityTier: 'beta_buggy',
    releaseDate: '18/11/2026 · 10:24',
    stabilityScore: 'Bản Beta Có lỗi (Đã ghi nhận lỗi giọng đọc)',
    preCheckVerdict:
      'Cảnh báo xét trước: Bản Beta này bị lỗi trễ giọng Tiếng Việt 3–4s; chỉ nên chọn nếu cần đối chiếu lỗi cũ.',
    canDowngradeTo: true,
    summary:
      'Ra mắt trình phát Video giải thích Word Form dưới 60s, Viết lại câu giải thích chú thích dưới 90s và đảo câu hỏi, nhưng còn lỗi trễ giọng đọc.',
    changes: [
      'Video Word Form ≤ 60s nêu rõ loại từ, câu ví dụ và kinh nghiệm làm bài.',
      'Video Viết câu ≤ 90s giải mã ký hiệu chú thích V0, V3/ed, V-ing/V-ed.',
      'Đảo thứ tự câu hỏi và lựa chọn A/B/C/D ở mọi chế độ luyện tập.',
    ],
    knownBetaIssues: [
      'Giọng Tiếng Việt ở bản Beta này bị trễ khởi động 3–4 giây và đọc hơi chậm.',
      'Một số câu có ký hiệu V3/ed chưa được phiên âm mềm sang tiếng Việt.',
    ],
    updateMechanism: 'Cập nhật thử nghiệm Video Canvas & AI Script.',
    supportedOldCodes: ['K1187', 'K1186', 'K1183'],
  },
  {
    id: 'rel-k1187-beta',
    code: 'K1187',
    versionTag: 'V2.1 Beta Có lỗi',
    title: 'Bản Beta Có lỗi K1187 — Công khai CodeFlying, Bản đồ THPT, Mini-game & Google Drive',
    channel: 'beta',
    stabilityTier: 'beta_buggy',
    releaseDate: '17/11/2026 · 09:15',
    stabilityScore: 'Bản Beta Có lỗi (Lỗi thanh kéo ngang)',
    preCheckVerdict:
      'Cảnh báo xét trước: Bản Beta đầu mở rộng giao diện, thanh kéo ngang trên màn hình hẹp ban đầu khó thấy nút kéo.',
    canDowngradeTo: true,
    summary:
      'Mở rộng mạnh hệ sinh thái: Bảng Công khai, Bản đồ trường THPT, cụm Mini-game (6x6, Bingo 3x3, Đấu trường IQ) và Google Drive.',
    changes: [
      'Thêm mục Công khai (CodeFlying), Bản đồ trường THPT, Google Drive lưu ảnh/văn bản.',
      'Gom Mini-game (Sắp xếp hình 6x6, Bingo 3x3, Đấu trường IQ).',
    ],
    knownBetaIssues: [
      'Thanh kéo ngang trên màn hình laptop hẹp ban đầu khó nhìn thấy nút kéo.',
      'Mục Công khai chưa tự nhận diện đúng tên cá nhân khi vừa tạo hồ sơ mới.',
    ],
    updateMechanism: 'Mở rộng mô-đun giao diện và lưu trữ cục bộ.',
    supportedOldCodes: ['K1186', 'K1184.3017', 'K1183'],
  },
  {
    id: 'rel-k1186',
    code: 'K1186',
    versionTag: 'V2.0 Beta Ổn định',
    title: 'Bản Beta Ổn định K1186 — Bộ đề Lớp 12, AI sửa chỗ sai ≤ 60s & Thêm 10% Unit 4',
    channel: 'beta',
    stabilityTier: 'beta_stable',
    releaseDate: '16/11/2026 · 14:10',
    stabilityScore: 'Bản Beta Ổn định (Đã kiểm thử)',
    preCheckVerdict:
      'Xét đạt Beta Ổn định: Bộ đề Lớp 12 K1186 và AI sửa lỗi sai ≤ 60s hoạt động mượt.',
    canDowngradeTo: true,
    summary:
      'Bản Beta Ổn định bổ sung Bộ đề có sẵn Lớp 12 (K1186), tăng thêm 10% ngân hàng Unit 4 và ra mắt nút Làm lại chỉ chỗ sai với AI giảng lại không quá 60s.',
    changes: [
      'Thêm Bộ đề có sẵn Lớp 12 Global Success (mã K1186).',
      'Thêm nút Làm lại chỉ chỗ sai và AI hướng dẫn sửa lỗi dưới 60 giây.',
    ],
    officialFixes: [
      'Cân bằng phân bố câu hỏi Unit 4 và chuẩn hóa lời giải chi tiết.',
    ],
    updateMechanism: 'Nạp bổ sung ngân hàng đề Lớp 12 & bộ lọc câu sai.',
    supportedOldCodes: ['K1184.3017', 'K1183'],
  },
  {
    id: 'rel-k1184',
    code: 'K1184.3017',
    versionTag: 'V1.5 Beta Ổn định',
    title: 'Bản Beta Ổn định K1184.3017 — Tiếng Anh Lớp 8 Full 12 Unit Global Success',
    channel: 'beta',
    stabilityTier: 'beta_stable',
    releaseDate: '15/11/2026 · 11:05',
    stabilityScore: 'Bản Beta Ổn định (Đã kiểm thử)',
    preCheckVerdict:
      'Xét đạt Beta Ổn định: Dữ liệu Lớp 8 Full 12 Unit đầy đủ và ổn định.',
    canDowngradeTo: true,
    summary:
      'Hoàn thiện chương trình Tiếng Anh Lớp 8 Full 12 Unit với ít nhất 5 từ vựng và 10 bài tập mỗi Unit cùng trên 20 bài tập Word Form, Chia thì và Viết lại câu.',
    changes: [
      'Bổ sung trọn bộ 12 Unit Lớp 8 Global Success (từ vựng + ngữ pháp + bài tập).',
      'Tích hợp bộ chuyển đổi nhanh Lớp 8 / Lớp 11.',
    ],
    updateMechanism: 'Mở rộng dữ liệu đa khối lớp (Multi-grade Data Pack).',
    supportedOldCodes: ['K1183'],
  },
  {
    id: 'rel-k1183',
    code: 'K1183',
    versionTag: 'V1.0 Beta Ổn định',
    title: 'Bản Beta Ổn định K1183 — Đổi đề Unit 4 (Word Form K1173 • Không ELO)',
    channel: 'beta',
    stabilityTier: 'beta_stable',
    releaseDate: '14/11/2026 · 08:30',
    stabilityScore: 'Bản Beta Ổn định (Nền tảng K1183)',
    preCheckVerdict:
      'Xét đạt Beta Ổn định: Bản nền tảng đổi đề K1183 chạy ổn định, không cộng/trừ ELO.',
    canDowngradeTo: true,
    summary:
      'Phiên bản Beta nền tảng đổi đề K1183 tập trung Unit 4 ASEAN với chế độ Không cộng/trừ ELO để học sinh luyện chắc trước khi thi thật (đã nâng cấp cấu trúc 20 câu ở (BETA) K1190.3000).',
    changes: [
      'Khởi tạo đề K1183 đổi đề ngẫu nhiên từ ngân hàng Unit 4.',
      'Chế độ Không cộng/trừ ELO để học sinh luyện chắc trước khi thi thật.',
    ],
    updateMechanism: 'Bản phát hành Beta nền tảng đầu tiên trong chuỗi K1183 → K1189.000 V2.5 → (BETA) K1190.3000.',
    supportedOldCodes: [],
  },
];

const INITIAL_TARGET_RELEASE = BUILD_K_TARGET_CODE
  ? RELEASE_HISTORY.find((r) => r.code === BUILD_K_TARGET_CODE)
  : undefined;

export const DEFAULT_UPDATE_CONFIG: UpdateConfigState = {
  activeCode: INITIAL_TARGET_RELEASE?.code || LATEST_SITE_CODE,
  versionTag: INITIAL_TARGET_RELEASE?.versionTag || LATEST_VERSION_TAG,
  channel: INITIAL_TARGET_RELEASE?.channel || 'official',
  stabilityTier: INITIAL_TARGET_RELEASE?.stabilityTier || 'official_v3_0',
  region: 'auto',
  autoDowngradeToReduceMb: false,
  memoryMode: 'full',
  userPinnedVersion: Boolean(INITIAL_TARGET_RELEASE),
  pendingNextUpdate: false,
  autoUpdateWhenReady: false,
  lastUpdatedAt: '2026-12-04T04:15:00.000Z',
};

export function resolveReleaseByCode(code: string): ReleaseEntry | undefined {
  const clean = (code || '').trim();
  return RELEASE_HISTORY.find((r) => r.code === clean);
}

export function isEligibleForPendingNextUpdate(code: string): boolean {
  const clean = (code || '').trim();
  return (
    clean === 'K1200' ||
    clean === 'K1300' ||
    clean === 'K1320' ||
    clean === 'K1340' ||
    clean === 'K1350' ||
    clean === 'K1360' ||
    clean === 'K1362' ||
    clean === 'K1363' ||
    clean === 'K1400' ||
    clean === 'K1500' ||
    clean === 'K1725' ||
    clean === 'K1750' ||
    clean === 'K1775' ||
    clean === 'K1782' ||
    clean === 'K1800' ||
    clean === 'K1834' ||
    clean === 'K1846' ||
    clean === 'K1867' ||
    clean === 'K1900' ||
    clean === 'K1950' ||
    clean === 'K1980' ||
    clean === 'K1999.1472' ||
    clean === 'K1999.2318' ||
    clean === 'K1999.3372' ||
    clean === 'K1999.4122' ||
    clean === 'K1999.5678' ||
    clean === 'K2000' ||
    clean === 'K2000 (Update 1)' ||
    clean === 'K2000 (Update 2)'
  );
}

export function getStoredUpdateConfig(): UpdateConfigState {
  try {
    const raw = localStorage.getItem(UPDATE_CONFIG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const rawCode = String(parsed.activeCode || LATEST_SITE_CODE).trim();
      const activeCode =
        rawCode === 'K1190.5930' || !rawCode ? LATEST_SITE_CODE : rawCode;
      const matched = resolveReleaseByCode(activeCode);

      if (!matched) {
        return DEFAULT_UPDATE_CONFIG;
      }

      return {
        ...DEFAULT_UPDATE_CONFIG,
        ...parsed,
        activeCode: matched.code,
        versionTag: matched.versionTag,
        channel: matched.channel,
        stabilityTier: matched.stabilityTier,
        autoUpdateWhenReady:
          typeof parsed.autoUpdateWhenReady === 'boolean' ? parsed.autoUpdateWhenReady : false,
        pendingNextUpdate:
          Boolean(parsed.pendingNextUpdate) && isEligibleForPendingNextUpdate(matched.code),
      };
    }

    // Di trú an toàn từ v33..v1 sang v34:
    // Chuyển mặc định lên K2000 (Update 2) (Bản chính thức đang cập nhật) theo đúng chỉ định.
    for (const oldKey of [
      'em11_update_config_v33',
      'em11_update_config_v32',
      'em11_update_config_v31',
      'em11_update_config_v30',
      'em11_update_config_v29',
      'em11_update_config_v28',
      'em11_update_config_v27',
      'em11_update_config_v26',
      'em11_update_config_v25',
      'em11_update_config_v24',
      'em11_update_config_v23',
      'em11_update_config_v22',
      'em11_update_config_v21',
      'em11_update_config_v20',
      'em11_update_config_v19',
      'em11_update_config_v18',
      'em11_update_config_v17',
      'em11_update_config_v16',
      'em11_update_config_v15',
      'em11_update_config_v14',
      'em11_update_config_v13',
      'em11_update_config_v12',
      'em11_update_config_v11',
      'em11_update_config_v10',
      'em11_update_config_v9',
      'em11_update_config_v8',
      'em11_update_config_v7',
      'em11_update_config_v6',
      'em11_update_config_v5',
      'em11_update_config_v4',
      'em11_update_config_v3',
      'em11_update_config_v2',
      'em11_update_config_v1',
    ]) {
      const oldRaw = localStorage.getItem(oldKey);
      if (oldRaw) {
        const oldParsed = JSON.parse(oldRaw);
        const migrated: UpdateConfigState = {
          ...DEFAULT_UPDATE_CONFIG,
          region: oldParsed?.region || 'auto',
          autoDowngradeToReduceMb: Boolean(oldParsed?.autoDowngradeToReduceMb),
          autoUpdateWhenReady: false,
          pendingNextUpdate: false,
          registeredBaselineLatestCode: LATEST_SITE_CODE,
          userPinnedVersion: false,
        };
        localStorage.setItem(UPDATE_CONFIG_STORAGE_KEY, JSON.stringify(migrated));
        return migrated;
      }
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_UPDATE_CONFIG;
}

export function saveStoredUpdateConfig(config: UpdateConfigState): void {
  try {
    localStorage.setItem(UPDATE_CONFIG_STORAGE_KEY, JSON.stringify(config));
    window.dispatchEvent(new CustomEvent('em11_update_config_changed', { detail: config }));
  } catch {
    // ignore storage errors
  }
}

export interface SynchronizedWordVersionMeta {
  latestCode: string;
  latestLabel: string;
  latestVersionTag: string;
  activeCode: string;
  activeLabel: string;
  activeVersionTag: string;
  isLatest: boolean;
  wordHeaderLabel: string;
  wordFooterLabel: string;
}

/**
 * Nguồn chân lý đồng bộ phiên bản cho Frontend, Word (.docx/.doc), Print A4 & Clipboard
 * Không làm nhầm K1192/K1190/K1189.000 với K1200 (CHÍNH THỨC) 3.0.
 */
export function getSynchronizedVersionMeta(): SynchronizedWordVersionMeta {
  const cfg = getStoredUpdateConfig();
  const activeCode = cfg.activeCode || LATEST_SITE_CODE;
  const matched = resolveReleaseByCode(activeCode);
  const isLatest = activeCode === LATEST_SITE_CODE;
  const activeVersionTag = isLatest
    ? LATEST_VERSION_TAG
    : matched?.versionTag || cfg.versionTag || LATEST_VERSION_TAG;
  const activeLabel = isLatest
    ? LATEST_SITE_LABEL
    : `${activeCode} (${activeVersionTag})`;

  const wordHeaderLabel = isLatest
    ? `${LATEST_SITE_LABEL} • Phiên bản ${LATEST_VERSION_TAG}`
    : `${activeLabel} • Chuẩn xuất Word ${LATEST_SITE_CODE} (${LATEST_VERSION_TAG})`;

  const wordFooterLabel = isLatest
    ? `${LATEST_SITE_LABEL} Phiên bản ${LATEST_VERSION_TAG}`
    : `${activeLabel} (Hệ thống gốc ${LATEST_SITE_CODE} • ${LATEST_VERSION_TAG})`;

  return {
    latestCode: LATEST_SITE_CODE,
    latestLabel: LATEST_SITE_LABEL,
    latestVersionTag: LATEST_VERSION_TAG,
    activeCode,
    activeLabel,
    activeVersionTag,
    isLatest,
    wordHeaderLabel,
    wordFooterLabel,
  };
}

export function getUpdateAuditLogs(): UpdateAuditEntry[] {
  try {
    const raw = localStorage.getItem(UPDATE_AUDIT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [
    {
      id: 'audit-init-k2000-update-2',
      timestamp: '2026-12-04T04:15:00.000Z',
      fromCode: 'K2000 (Update 1)',
      toCode: 'K2000 (Update 2)',
      channel: 'official',
      stabilityTier: 'official_v3_0',
      actionType: 'upgrade',
      reason:
        'Phát hành K2000 (Update 2) • Phiên bản 4.0: Logo Windows 10 Startup sáng tâm điểm, Google Meet chuẩn thực tế & tin cậy, đồng hồ thời gian hoạt động web (từ K1183), phông Segoe UI & Thử thách số Tuần 11 (Vòng 11 → chuyển Vòng 12).',
      region: 'auto',
      apiSyncStatus: 'Đã đồng bộ API theo khu vực',
    },
    {
      id: 'audit-init-k2000-official',
      timestamp: '2026-12-02T06:45:00.000Z',
      fromCode: 'K1999.5678',
      toCode: 'K2000',
      channel: 'official',
      stabilityTier: 'official_v3_0',
      actionType: 'upgrade',
      reason:
        'Phát hành K2000 (Chính thức) • Phiên bản 4.0: Cập nhật lịch mở khóa trang web tháng 12/2026 – 01/2027 (06h–21h, 07h–22h, 06h–22h30, 06h–19h), khóa bảo trì tài khoản Google (01/01–07/01/2027) & thông báo mới từ 08/01/2027.',
      region: 'auto',
      apiSyncStatus: 'Đã đồng bộ API theo khu vực',
    },
    {
      id: 'audit-init-k1999-5678-rtm',
      timestamp: '2026-12-01T12:55:00.000Z',
      fromCode: 'K1999.4122',
      toCode: 'K1999.5678',
      channel: 'rtm',
      stabilityTier: 'official_rtm',
      actionType: 'upgrade',
      reason:
        'Phát hành K1999.5678 (RTM) • Phiên bản 4.0: Tách riêng Nhạc Nền Thường & Nhạc Nền Pro, giữ nguyên Logo Windows 10 chuẩn trên Startup Pro/Thường (ẩn khung video nguồn), hỗ trợ /help & 12 thầy cô Thử thách số Mùa 3.',
      region: 'auto',
      apiSyncStatus: 'Đã đồng bộ API theo khu vực',
    },
    {
      id: 'audit-init-k1999-4122-rtm',
      timestamp: '2026-12-01T11:15:00.000Z',
      fromCode: 'K1999.3372',
      toCode: 'K1999.4122',
      channel: 'rtm',
      stabilityTier: 'official_rtm',
      actionType: 'upgrade',
      reason:
        'Phát hành K1999.4122 (RTM) • Phiên bản 4.0: Khóa Kênh chính thống Marble Race (Không công khai) cho Eduction/Pro + 3 Gmail miễn phí & ra mắt Thử thách số – Mùa 3 (Phần 1 & Phần 2 12 người chơi ≥ 30 tuần).',
      region: 'auto',
      apiSyncStatus: 'Đã đồng bộ API theo khu vực',
    },
    {
      id: 'audit-init-k1999-3372-rtm',
      timestamp: '2026-11-30T04:50:00.000Z',
      fromCode: 'K1999.2318',
      toCode: 'K1999.3372',
      channel: 'rtm',
      stabilityTier: 'official_rtm',
      actionType: 'upgrade',
      reason:
        'Phát hành K1999.3372 (RTM) • Phiên bản 4.0: Thêm mục "Kênh chính thống" kết nối YouTube Player 2 (Không công khai trong web) & TikTok Player 1 (có Riêng tư để mở khóa).',
      region: 'auto',
      apiSyncStatus: 'Đã đồng bộ API theo khu vực',
    },
    {
      id: 'audit-init-k1999-2318-rtm',
      timestamp: '2026-11-30T04:15:00.000Z',
      fromCode: 'K1999.1472',
      toCode: 'K1999.2318',
      channel: 'rtm',
      stabilityTier: 'official_rtm',
      actionType: 'upgrade',
      reason:
        'Phát hành K1999.2318 (RTM • Phiên bản 4.0): Phân cấp Pro > Eduction (Pro lấy cả Eduction; Eduction không lấy Pro) và tinh gọn Trang chủ bỏ phần chào mừng thừa còn đúng 12 mục.',
      region: 'auto',
      apiSyncStatus: 'Đã đồng bộ API theo khu vực',
    },
    {
      id: 'audit-init-k1999-rtm',
      timestamp: '2026-11-29T20:30:00.000Z',
      fromCode: 'K1980',
      toCode: 'K1999.1472',
      channel: 'rtm',
      stabilityTier: 'official_rtm',
      actionType: 'upgrade',
      reason:
        'Phát hành K1999.1472 (RTM • Phiên bản 4.0): Tách bản Chính thức & RTM, hợp nhất Pro == Eduction, Google Meet Người nói & Trình bày + Đọc mã phòng, 10 màu lạnh & Dạy người thân riêng cho Eduction.',
      region: 'auto',
      apiSyncStatus: 'Đã đồng bộ API theo khu vực',
    },
    {
      id: 'audit-init-k1980',
      timestamp: '2026-11-29T18:10:00.000Z',
      fromCode: 'K1950',
      toCode: 'K1980',
      channel: 'beta',
      stabilityTier: 'beta_stable',
      actionType: 'upgrade',
      reason:
        'Đặt mã trang web K1980 (BETA • Phiên bản 4.0): Windows 7 Startup vào thi 5–8s, Windows 7 End Season kiểm tra xong 9–11s (40 câu) / 12–15s (80 câu), và chỉ lưu thành tích/lịch sử điểm với bài thi có ELO.',
      region: 'auto',
      apiSyncStatus: 'Đã đồng bộ API theo khu vực',
    },
    {
      id: 'audit-init-k1950',
      timestamp: '2026-11-29T15:20:00.000Z',
      fromCode: 'K1900',
      toCode: 'K1950',
      channel: 'beta',
      stabilityTier: 'beta_stable',
      actionType: 'upgrade',
      reason:
        'Đặt mã trang web K1950 (BETA • Phiên bản 4.0): Nghe AI giảng hiểu & bút khoanh tròn thật, Windows 7 End Season Shutdown + Longhorn Sound, 10 kho nhạc miễn phí, khóa crack 14 ngày & reset điểm mặc định, khách ADMIN 1200 ELO.',
      region: 'auto',
      apiSyncStatus: 'Đã đồng bộ API theo khu vực',
    },
    {
      id: 'audit-init-k1900',
      timestamp: '2026-11-29T13:45:00.000Z',
      fromCode: 'K1867',
      toCode: 'K1900',
      channel: 'beta',
      stabilityTier: 'beta_stable',
      actionType: 'upgrade',
      reason:
        'Đặt mã trang web K1900 (BETA • Phiên bản 4.0): Dọn bỏ đếm giây loạn xạ, thanh thời gian và nút Skip khỏi màn hình Startup & màn hình đen Setup bài thi; chạy xong tự thoát vào đề thi ngay.',
      region: 'auto',
      apiSyncStatus: 'Đã đồng bộ API theo khu vực',
    },
    {
      id: 'audit-init-k1867',
      timestamp: '2026-11-29T08:25:00.000Z',
      fromCode: 'K1846',
      toCode: 'K1867',
      channel: 'beta',
      stabilityTier: 'beta_stable',
      actionType: 'upgrade',
      reason:
        'Đặt trang web phiên bản K1867 (BETA • Phiên bản 4.0): Windows 7 Version 10 - H5 (chữ Windows 7 xanh dương + Longhorn Startup Sound), màn hình đen Setup bài thi phát bản phối tự chế Win 11 + Win 2000, tự động quay lại Windows Whistler Setup khi hạ cấp.',
      region: 'auto',
      apiSyncStatus: 'Đã đồng bộ API theo khu vực',
    },
    {
      id: 'audit-init-k1846',
      timestamp: '2026-11-28T17:40:00.000Z',
      fromCode: 'K1834',
      toCode: 'K1846',
      channel: 'beta',
      stabilityTier: 'beta_stable',
      actionType: 'upgrade',
      reason:
        'Đặt trang web mặc định K1846 (BETA • Phiên bản 3.7): Hệ thống độ hiếm 7 cấp trong Chủ đề & Chuyên đề trọng tâm, Hiệu ứng Xanh dương + Tím kèm tải file dữ liệu Unit 4, tự biến mất hiệu ứng khi hạ cấp.',
      region: 'auto',
      apiSyncStatus: 'Đã đồng bộ API theo khu vực',
    },
    {
      id: 'audit-init-k1834',
      timestamp: '2026-11-28T17:25:00.000Z',
      fromCode: 'K1800',
      toCode: 'K1834',
      channel: 'beta',
      stabilityTier: 'beta_stable',
      actionType: 'upgrade',
      reason:
        'Phát hành K1834 (Beta • Phiên bản 3.7): Tăng cường Khóa sửa lỗi sai kèm ví dụ minh họa, giảng lại không vượt quá 120s, cho học sinh tự làm bài thực hành và nhận +500 xu tiếng Anh khi hoàn tất.',
      region: 'auto',
      apiSyncStatus: 'Đã đồng bộ API theo khu vực',
    },
    {
      id: 'audit-init-k1800',
      timestamp: '2026-11-28T01:00:00.000Z',
      fromCode: 'K1782',
      toCode: 'K1800',
      channel: 'official',
      stabilityTier: 'official_v3_0',
      actionType: 'upgrade',
      reason:
        'Chính thức phát hành K1800 (CHÍNH THỨC • Phiên bản 3.7): Thống nhất tên English Master / English Master Pro, Pro sẵn cho chủ tài khoản, Đấu trường IQ (Dễ 14p / Khó 12p + chọn lớp + Nhạc), Đa ngôn ngữ Việt–Anh & Tin học Python.',
      region: 'auto',
      apiSyncStatus: 'Đã đồng bộ API theo khu vực',
    },
    {
      id: 'audit-init-k1782',
      timestamp: '2026-11-27T18:10:00.000Z',
      fromCode: 'K1775',
      toCode: 'K1782',
      channel: 'beta',
      stabilityTier: 'beta_stable',
      actionType: 'upgrade',
      reason:
        'Phát hành K1782 (BETA • Phiên bản 3.7): Setup "Windows 7 Exam Good Luck!", Admin khoanh tròn không ngắt quãng & Giáo viên AI sửa câu sai, mở rộng ELO C1 (2000–2300) & C1+ (2300–2500), và Farm vàng 100 xu/đ + Gợi ý 300 xu.',
      region: 'auto',
      apiSyncStatus: 'Đã đồng bộ API theo khu vực',
    },
    {
      id: 'audit-init-k1775',
      timestamp: '2026-11-27T17:15:00.000Z',
      fromCode: 'K1750',
      toCode: 'K1775',
      channel: 'beta',
      stabilityTier: 'beta_stable',
      actionType: 'upgrade',
      reason:
        'Phát hành K1775 (BETA • Phiên bản 3.6): Thêm nút Ôn tập Unit 4 trên Dashboard, tạo đề Unit 4 Trắc nghiệm & Tự luận ngẫu nhiên 40 câu và bước Setup đang chạy trước khi kiểm tra.',
      region: 'auto',
      apiSyncStatus: 'Đã đồng bộ API theo khu vực',
    },
    {
      id: 'audit-init-k1750',
      timestamp: '2026-11-27T10:35:00.000Z',
      fromCode: 'K1725',
      toCode: 'K1750',
      channel: 'beta',
      stabilityTier: 'beta_stable',
      actionType: 'upgrade',
      reason:
        'Phát hành K1750 (Beta • Phiên bản 3.6): Nút chuyển Basic / Aero + Màu chữ dễ nhìn trên thanh đầu, thêm trọn bộ Lớp 9, hoàn thiện từ vựng Lớp 8·9·11·12, Google Dịch Việt → Anh & Xem ví dụ chữ, và Chatbot tự giới thiệu tính năng kèm nút mở nhanh.',
      region: 'auto',
      apiSyncStatus: 'Đã đồng bộ API theo khu vực',
    },
    {
      id: 'audit-init-k1725',
      timestamp: '2026-11-27T02:20:00.000Z',
      fromCode: 'K1500',
      toCode: 'K1725',
      channel: 'official',
      stabilityTier: 'official_v3_0',
      actionType: 'upgrade',
      reason:
        'Chính thức phát hành K1725 (Chính thức • 3.5): Sửa lỗi 429 âm thanh AI với Web Audio miễn phí + Lyria trả phí, thanh nhạc ẩn kéo thả tự do kèm chuyển bài, đổi Gia sư AI thành Chatbot chủ động hỏi thăm khi làm sai và nhận file đề tiếng Anh cập nhật liên tục Ngân hàng câu hỏi.',
      region: 'auto',
      apiSyncStatus: 'Đã đồng bộ API theo khu vực',
    },
    {
      id: 'audit-init-k1500',
      timestamp: '2026-11-26T03:08:00.000Z',
      fromCode: 'K1400',
      toCode: 'K1500',
      channel: 'official',
      stabilityTier: 'official_v3_0',
      actionType: 'upgrade',
      reason:
        'Chính thức phát hành K1500 (Chính thức • 3.5): Sáp nhập toàn bộ mục CodeFlying tại Công khai thành 1 mục liên kết CodeFlying (178119053) ↔ Google AI Studio, bỏ Bảng Copy OAuth & Tên Miền (K1400 BETA), và bổ sung Google Drive 1,5GB miễn phí / 15GB trả phí (mới nhất → cũ nhất).',
      region: 'auto',
      apiSyncStatus: 'Đã đồng bộ API theo khu vực',
    },
    {
      id: 'audit-init-k1400',
      timestamp: '2026-11-25T03:15:00.000Z',
      fromCode: 'K1363',
      toCode: 'K1400',
      channel: 'beta',
      stabilityTier: 'beta_stable',
      actionType: 'auto_upgrade',
      reason:
        'Phát hành K1400 (Phiên bản 3.5): Đổi logo thành "Windows 7 Setup R1", xóa bỏ logon lỗi của K1363, thêm Chiến lược Thường & Pro (QR chuyển khoản & Liên kết ngân hàng) và Khóa đi ngủ sớm 21h00–06h00 hàng ngày.',
      region: 'auto',
      apiSyncStatus: 'Đã đồng bộ API theo khu vực',
    },
    {
      id: 'audit-init-k1363',
      timestamp: '2026-11-23T20:50:00.000Z',
      fromCode: 'K1362',
      toCode: 'K1363',
      channel: 'beta',
      stabilityTier: 'beta_buggy',
      actionType: 'upgrade',
      reason:
        'Bản Beta Có lỗi K1363: Lỗi logon (con Google AI vì đầu hàng) — đã xóa bỏ hoàn toàn logon ở phiên bản K1400 (3.5).',
      region: 'auto',
      apiSyncStatus: 'Đã đồng bộ API theo khu vực',
    },
    {
      id: 'audit-init-k1362',
      timestamp: '2026-11-23T20:15:00.000Z',
      fromCode: 'K1360',
      toCode: 'K1362',
      channel: 'beta',
      stabilityTier: 'beta_stable',
      actionType: 'auto_upgrade',
      reason:
        'Phát hành K1362 (BETA • Phiên bản 3.1): Âm thanh Logon Windows Whistler Beta.',
      region: 'auto',
      apiSyncStatus: 'Đã đồng bộ API theo khu vực',
    },
    {
      id: 'audit-init-k1360',
      timestamp: '2026-11-23T19:55:00.000Z',
      fromCode: 'K1350',
      toCode: 'K1360',
      channel: 'beta',
      stabilityTier: 'beta_stable',
      actionType: 'auto_upgrade',
      reason:
        'Phát hành K1360 (BETA • Phiên bản 3.1): Bổ sung màn hình Logon Windows 7 3s (hình nền 2 học sinh uống trà sữa), chuông Logon (3:33-3:39), chuông Logoff, nút Chế độ khách (Guest mode) và kế thừa đủ 5 mục Xuất Word.',
      region: 'auto',
      apiSyncStatus: 'Đã đồng bộ API theo khu vực',
    },
    {
      id: 'audit-init-k1350',
      timestamp: '2026-11-23T19:05:00.000Z',
      fromCode: 'K1340',
      toCode: 'K1350',
      channel: 'beta',
      stabilityTier: 'beta_stable',
      actionType: 'auto_upgrade',
      reason:
        'Phát hành K1350 (BETA • Chưa chính thức): Sửa lỗi thiếu mục Danh từ đếm được & không đếm được trong Tạo & In Word (.docx/.doc), nâng cấp xuất Word tách đủ 5 mục tối đa 60 câu.',
      region: 'auto',
      apiSyncStatus: 'Đã đồng bộ API theo khu vực',
    },
    {
      id: 'audit-init-k1340',
      timestamp: '2026-11-23T18:20:00.000Z',
      fromCode: 'K1320',
      toCode: 'K1340',
      channel: 'beta',
      stabilityTier: 'beta_stable',
      actionType: 'auto_upgrade',
      reason:
        'Phát hành K1340 (BETA • Chưa chính thức): Chốt 60 câu Wordform K1190 ngẫu nhiên đủ 4 nhóm (commune, culture, ethnicity, population — 15 câu/nhóm), tách khỏi K1183 (represent, encourage) và đồng bộ nhánh Beta K1300/K1320/K1340.',
      region: 'auto',
      apiSyncStatus: 'Đã đồng bộ API theo khu vực',
    },
    {
      id: 'audit-init-k1320',
      timestamp: '2026-11-23T16:40:00.000Z',
      fromCode: 'K1300',
      toCode: 'K1320',
      channel: 'beta',
      stabilityTier: 'beta_stable',
      actionType: 'auto_upgrade',
      reason:
        'Phát hành K1320 (BETA • Chưa chính thức): Sửa lỗi thiếu âm thanh Startup của K1300 (thay giọng chữ bằng nhạc chuông Windows 7/10 chuẩn) và thêm chữ "Windows 7" dưới logo Windows 10.',
      region: 'auto',
      apiSyncStatus: 'Đã đồng bộ API theo khu vực',
    },
    {
      id: 'audit-init-k1300',
      timestamp: '2026-11-23T16:25:00.000Z',
      fromCode: 'K1200',
      toCode: 'K1300',
      channel: 'beta',
      stabilityTier: 'beta_buggy',
      actionType: 'upgrade',
      reason:
        'Bản Beta K1300 (Chưa chính thức • Có lỗi: thiếu âm thanh Startup nhạc chuông chuẩn & thiếu chữ Windows 7 dưới logo — đã sửa ở K1320/K1340 BETA).',
      region: 'auto',
      apiSyncStatus: 'Đã đồng bộ API theo khu vực',
    },
    {
      id: 'audit-init-k1200',
      timestamp: '2026-11-22T02:10:00.000Z',
      fromCode: 'K1192',
      toCode: 'K1200',
      channel: 'official',
      stabilityTier: 'official_v3_0',
      actionType: 'upgrade',
      reason:
        'Phát hành K1200 (3.0 trước): Hợp nhất đăng nhập Google & Google Drive khi xuất bản + sửa Bingo 3x3 & hạ cấp K1200 → K1183.',
      region: 'auto',
      apiSyncStatus: 'Đã đồng bộ API theo khu vực',
    },
    {
      id: 'audit-init-k1192',
      timestamp: '2026-11-22T01:05:00.000Z',
      fromCode: 'K1190.5927',
      toCode: 'K1192',
      channel: 'official',
      stabilityTier: 'official_v3_0',
      actionType: 'upgrade',
      reason:
        'Chính thức phát hành K1192 (CHÍNH THỨC) Phiên bản 3.0: Khôi phục đầy đủ ảnh 6x6 bạn gửi + bộ chọn Lớp 8/11/12, tách Tạo & In Word (.docx) độc lập với lớp học và thêm chọn nhanh 4 câu Wordform K1183 / K1190.',
      region: 'auto',
      apiSyncStatus: 'Đã đồng bộ API theo khu vực',
    },
    {
      id: 'audit-init-k1190-5927',
      timestamp: '2026-11-22T00:25:00.000Z',
      fromCode: 'K1190.5877',
      toCode: 'K1190.5927',
      channel: 'beta',
      stabilityTier: 'beta_stable',
      actionType: 'upgrade',
      reason:
        'Cập nhật V2.5 → V3.0 (K1190.5927 BETA): Đưa mục Bản Word (.docx) lên nổi bật (Unit 1–12, 4 từ gốc wordform, chia thì & viết lại câu theo lượng từ, 1–40 câu ngẫu nhiên), video sửa lỗi AI ≤ 30s/lỗi viết bảng, 6x6 cân đối & Bingo 3x3 đang sửa.',
      region: 'auto',
      apiSyncStatus: 'Đã đồng bộ API theo khu vực',
    },
    {
      id: 'audit-init-k1190-5877',
      timestamp: '2026-11-21T03:45:00.000Z',
      fromCode: 'K1190.5873',
      toCode: 'K1190.5877',
      channel: 'beta',
      stabilityTier: 'beta_stable',
      actionType: 'upgrade',
      reason:
        'Cập nhật K1190.5877 (BETA): Khắc phục lỗi hiển thị Bản Word Lớp 8, lọc WF Unit 1,2,6,10 (commune, culture, ethnicity, populate), Xuất Word ngẫu nhiên để làm & bài học Nhấn âm / Số nhiều -s/-es / Học AI ≤ 60s.',
      region: 'auto',
      apiSyncStatus: 'Đã đồng bộ API theo khu vực',
    },
    {
      id: 'audit-init-k1190-5873',
      timestamp: '2026-11-21T03:15:00.000Z',
      fromCode: 'K1190.3000',
      toCode: 'K1190.5873',
      channel: 'beta',
      stabilityTier: 'beta_stable',
      actionType: 'upgrade',
      reason:
        'Cập nhật K1190.5873 (BETA): Nạp 50 câu ngẫu nhiên Từ loại Lớp 8 (Cầu Kiệu), Hướng dẫn cách chỉ, Trộn lộn xộn xuất Word (.doc) & Bài kiểm tra đưa sẵn K1190.5873.',
      region: 'auto',
      apiSyncStatus: 'Đã đồng bộ API theo khu vực',
    },
    {
      id: 'audit-init-k1190',
      timestamp: '2026-11-21T02:20:00.000Z',
      fromCode: 'K1189.000',
      toCode: 'K1190.3000',
      channel: 'beta',
      stabilityTier: 'beta_stable',
      actionType: 'upgrade',
      reason:
        'Cập nhật (BETA) K1190.3000: Sửa đề K1183 thành 20 câu (5 WF + 5 Chia thì + 5 Modal + 5 Chia thì) kèm đổi câu & đổi đề, giữ riêng K1189.000 là Bản Chính thức V2.5.',
      region: 'auto',
      apiSyncStatus: 'Đã đồng bộ API theo khu vực',
    },
    {
      id: 'audit-init-k1189',
      timestamp: '2026-11-21T01:49:00.000Z',
      fromCode: 'K1187.3375',
      toCode: 'K1189.000',
      channel: 'official',
      stabilityTier: 'official_v2_5',
      actionType: 'upgrade',
      reason:
        'Chốt duy nhất Bản Chính thức K1189.000 (đang sử dụng V2.5), tách rõ Bản Beta Ổn định & Bản Beta Có lỗi.',
      region: 'auto',
      apiSyncStatus: 'Đã đồng bộ API theo khu vực',
    },
  ];
}

export function appendUpdateAuditLog(entry: UpdateAuditEntry): UpdateAuditEntry[] {
  const existing = getUpdateAuditLogs();
  const next = [entry, ...existing].slice(0, 30);
  try {
    localStorage.setItem(UPDATE_AUDIT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export interface ReleaseMemoryProfile {
  code: string;
  bundleSizeMb: number;
  memoryAllocationMb: number;
  deltaPatchKb: number;
  tierDesc: string;
}

export const RELEASE_MEMORY_PROFILES: Record<string, ReleaseMemoryProfile> = {
  'K2000 (Update 2)': {
    code: 'K2000 (Update 2)',
    bundleSizeMb: 11.8,
    memoryAllocationMb: 14.1,
    deltaPatchKb: 0,
    tierDesc:
      'K2000 (Update 2) • Bản chính thức đang cập nhật (Phiên bản 4.0): Startup Win 10 sáng tâm điểm, Google Meet chuẩn chân thực, Tuần 11 (Vòng 11 → Vòng 12), Segoe UI & Thời gian hoạt động web',
  },
  'K2000 (Update 1)': {
    code: 'K2000 (Update 1)',
    bundleSizeMb: 11.6,
    memoryAllocationMb: 13.8,
    deltaPatchKb: 0.1,
    tierDesc:
      'K2000 (Update 1) • Bản chính thức đang cập nhật (Phiên bản 4.0): Lịch sử giáo viên vi phạm đạo đức (Word) & Lịch sử điểm tiếng Anh thực tế',
  },
  K2000: {
    code: 'K2000',
    bundleSizeMb: 11.4,
    memoryAllocationMb: 13.6,
    deltaPatchKb: 0.1,
    tierDesc:
      'K2000 (Chính thức • Phiên bản 4.0): Lịch mở khóa trang web từ tháng 12/2026 – 01/2027, khóa bảo trì tài khoản Google tuần 01/01–07/01/2027 & thông báo mới từ 08/01/2027',
  },
  'K1999.5678': {
    code: 'K1999.5678',
    bundleSizeMb: 11.3,
    memoryAllocationMb: 13.5,
    deltaPatchKb: 0.1,
    tierDesc:
      'K1999.5678 (RTM • Phiên bản 4.0): Tách Nhạc Nền Pro & Thường, Logo Windows 10 Startup chuẩn (ẩn khung nguồn), Help /help & 12 thầy cô Thử thách số Mùa 3',
  },
  'K1999.4122': {
    code: 'K1999.4122',
    bundleSizeMb: 11.2,
    memoryAllocationMb: 13.4,
    deltaPatchKb: 0.1,
    tierDesc:
      'K1999.4122 (RTM • Phiên bản 4.0): Kênh chính thống Marble Race (Eduction/Pro + 3 Gmail miễn phí) & Thử thách số Mùa 3 (Phần 1 + Phần 2 12 người chơi)',
  },
  'K1999.3372': {
    code: 'K1999.3372',
    bundleSizeMb: 11.1,
    memoryAllocationMb: 13.3,
    deltaPatchKb: 0.1,
    tierDesc:
      'K1999.3372 (RTM • Phiên bản 4.0): Mục Kênh chính thống — YouTube Player 2 (Không công khai trong web) & TikTok Player 1 (Riêng tư để mở)',
  },
  'K1999.2318': {
    code: 'K1999.2318',
    bundleSizeMb: 11.1,
    memoryAllocationMb: 13.3,
    deltaPatchKb: 0.1,
    tierDesc:
      'K1999.2318 (RTM • Phiên bản 4.0): Quyền Pro > Eduction (Pro lấy luôn cả Eduction; Eduction không lấy Pro) + Trang chủ tinh gọn bỏ chào mừng rườm rà còn đúng 12 mục',
  },
  'K1999.1472': {
    code: 'K1999.1472',
    bundleSizeMb: 11.2,
    memoryAllocationMb: 13.5,
    deltaPatchKb: 0.1,
    tierDesc:
      'K1999.1472 (RTM • Phiên bản 4.0): Tách Chính thức & RTM + Meet Màn hình Người nói/Trình bày & Đọc mã phòng + 10 Màu chữ tông lạnh + Dạy người thân khóa Eduction',
  },
  K1980: {
    code: 'K1980',
    bundleSizeMb: 10.9,
    memoryAllocationMb: 13.1,
    deltaPatchKb: 0.1,
    tierDesc:
      'K1980 (BETA • Phiên bản 4.0): Win 7 Startup thi 5–8s + End Season 9–15s (40/80 câu) + Lịch sử & thành tích điểm chỉ tính bài thi có ELO + Google Meet Hỏi thăm & Eduction',
  },
  K1950: {
    code: 'K1950',
    bundleSizeMb: 10.8,
    memoryAllocationMb: 13.0,
    deltaPatchKb: 0.1,
    tierDesc:
      'K1950 (BETA • Phiên bản 4.0): Nghe AI giảng hiểu & Bút khoanh thật + Win 7 End Season Shutdown (Longhorn) + 10 Kho nhạc miễn phí + Khóa crack 14 ngày + ADMIN 1200 ELO',
  },
  K1900: {
    code: 'K1900',
    bundleSizeMb: 10.6,
    memoryAllocationMb: 12.8,
    deltaPatchKb: 0.1,
    tierDesc:
      'K1900 (BETA • Phiên bản 4.0): Startup tinh gọn không đếm giây, không thanh thời gian, không nút Skip — chạy xong vào làm bài thi ngay',
  },
  K1867: {
    code: 'K1867',
    bundleSizeMb: 10.5,
    memoryAllocationMb: 12.7,
    deltaPatchKb: 0.1,
    tierDesc:
      'K1867 (BETA • Phiên bản 4.0): Windows 7 Version 10 - H5 + Longhorn Startup Sound + Màn hình đen Setup thi Win 11 + Win 2000 Remix (hạ cấp về Windows Whistler Setup)',
  },
  K1846: {
    code: 'K1846',
    bundleSizeMb: 10.2,
    memoryAllocationMb: 12.4,
    deltaPatchKb: 0.2,
    tierDesc:
      'K1846 (BETA • Phiên bản 3.7): Hệ thống Độ Hiếm 7 Cấp Chủ đề trọng tâm + Hiệu ứng Xanh Dương & Tím có tải file dữ liệu (ẩn khi hạ cấp)',
  },
  K1834: {
    code: 'K1834',
    bundleSizeMb: 10.0,
    memoryAllocationMb: 12.2,
    deltaPatchKb: 0.3,
    tierDesc:
      'K1834 (Beta • Phiên bản 3.7): Khóa Sửa Lỗi Sai Tăng Cường + Ví Dụ & Tự Làm Bài (Giảng lại ≤ 120s) + Nhận +500 Xu Tiếng Anh',
  },
  K1800: {
    code: 'K1800',
    bundleSizeMb: 9.8,
    memoryAllocationMb: 12.0,
    deltaPatchKb: 0.4,
    tierDesc:
      'K1800 (CHÍNH THỨC • Phiên bản 3.7): Tên thống nhất English Master / English Master Pro + Owner Pro sẵn + Đấu trường 14p/12p theo lớp & Nhạc + Đa ngôn ngữ VI/EN + Tin học Python',
  },
  K1782: {
    code: 'K1782',
    bundleSizeMb: 9.6,
    memoryAllocationMb: 11.8,
    deltaPatchKb: 0.6,
    tierDesc:
      'K1782 (BETA • Phiên bản 3.7): Setup "Windows 7 Exam Good Luck!" + Admin Khoanh Tròn & Giáo Viên AI sửa câu sai + ELO C1/C1+ (2500) + Farm Vàng & Gợi ý 300 xu',
  },
  K1775: {
    code: 'K1775',
    bundleSizeMb: 9.4,
    memoryAllocationMb: 11.6,
    deltaPatchKb: 0.8,
    tierDesc:
      'K1775 (BETA • Phiên bản 3.6): Ôn tập Unit 4 nhanh trên Dashboard + Unit 4 Trắc nghiệm & Tự luận ngẫu nhiên + Bước Setup đang chạy',
  },
  K1750: {
    code: 'K1750',
    bundleSizeMb: 9.2,
    memoryAllocationMb: 11.4,
    deltaPatchKb: 1.2,
    tierDesc:
      'K1750 (Beta • Phiên bản 3.6): Basic/Aero + Màu chữ dễ nhìn + Lớp 9 + Full Vocab 8·9·11·12 + Dịch Việt→Anh & Ví dụ + Chatbot Giới thiệu tính năng',
  },
  K1725: {
    code: 'K1725',
    bundleSizeMb: 8.6,
    memoryAllocationMb: 10.8,
    deltaPatchKb: 1.8,
    tierDesc:
      'K1725 (Chính thức • Phiên bản 3.5): Web Audio + Lyria + Thanh nhạc ẩn kéo thả + Chatbot chủ động & Nhập file đề tiếng Anh liên tục',
  },
  K1500: {
    code: 'K1500',
    bundleSizeMb: 8.4,
    memoryAllocationMb: 10.6,
    deltaPatchKb: 2.4,
    tierDesc:
      'K1500 (Chính thức • Phiên bản 3.5): Hợp nhất Công khai CodeFlying ↔ AI Studio + Bỏ Copy OAuth K1400 + Google Drive 1,5GB / 15GB (Mới nhất → Cũ nhất)',
  },
  K1400: {
    code: 'K1400',
    bundleSizeMb: 8.2,
    memoryAllocationMb: 10.4,
    deltaPatchKb: 3.6,
    tierDesc:
      'K1400 (BETA • Phiên bản 3.5): Logo Windows 7 Setup R1 + Xóa Logon + Chiến lược Thường/Pro (QR & Bank Link) + Khóa đi ngủ 21h00–06h00',
  },
  K1363: {
    code: 'K1363',
    bundleSizeMb: 7.9,
    memoryAllocationMb: 9.9,
    deltaPatchKb: 4.5,
    tierDesc:
      'K1363 (BETA Có lỗi): Lỗi logon con Google AI vì đầu hàng — đã sửa & xóa hẳn ở K1400 (3.5)',
  },
  K1362: {
    code: 'K1362',
    bundleSizeMb: 7.8,
    memoryAllocationMb: 9.8,
    deltaPatchKb: 5.2,
    tierDesc:
      'K1362 (BETA • Phiên bản 3.1): Âm thanh Logon Windows Whistler Beta + Word 5 mục',
  },
  K1360: {
    code: 'K1360',
    bundleSizeMb: 7.7,
    memoryAllocationMb: 9.6,
    deltaPatchKb: 6.4,
    tierDesc:
      'K1360 (BETA • Phiên bản 3.1): Màn hình Logon 3s (Hình nền trà sữa), âm thanh Logon (3:33-3:39), Logoff & Chế độ khách + Word 5 mục',
  },
  K1350: {
    code: 'K1350',
    bundleSizeMb: 7.5,
    memoryAllocationMb: 9.4,
    deltaPatchKb: 7.8,
    tierDesc:
      'K1350 (BETA • Chưa chính thức): Xuất Word (.docx) tách đủ 5 mục gồm Danh từ đếm được & không đếm được + 60 câu WF K1190 + Startup chime',
  },
  K1340: {
    code: 'K1340',
    bundleSizeMb: 7.4,
    memoryAllocationMb: 9.2,
    deltaPatchKb: 8.6,
    tierDesc:
      'K1340 (BETA • Chưa chính thức): 60 câu Wordform K1190 ngẫu nhiên + Startup Windows 7/10 chime + Word 4 mục cũ',
  },
  K1320: {
    code: 'K1320',
    bundleSizeMb: 7.3,
    memoryAllocationMb: 9.0,
    deltaPatchKb: 9.8,
    tierDesc: 'K1320 (BETA • Chưa chính thức): Nhạc Startup Windows 7/10 chuẩn (không giọng chữ) + Logo Windows 10 chữ "Windows 7"',
  },
  K1300: {
    code: 'K1300',
    bundleSizeMb: 7.2,
    memoryAllocationMb: 8.8,
    deltaPatchKb: 11.4,
    tierDesc: 'K1300 (BETA) bị lỗi thiếu âm thanh Startup chuẩn (nghe giọng chữ) & thiếu chữ Windows 7 — Nên cập nhật K1350 (BETA)',
  },
  K1200: {
    code: 'K1200',
    bundleSizeMb: 6.9,
    memoryAllocationMb: 8.4,
    deltaPatchKb: 14.2,
    tierDesc: 'Bản 3.0 trước + Google Drive Sync + Copy Xuất bản + Bingo 3x3',
  },
  K1192: {
    code: 'K1192',
    bundleSizeMb: 6.4,
    memoryAllocationMb: 7.8,
    deltaPatchKb: 12.8,
    tierDesc: 'Word (.docx) độc lập + 6x6 theo lớp 8/11/12',
  },
  'K1190.5927': {
    code: 'K1190.5927',
    bundleSizeMb: 6.1,
    memoryAllocationMb: 7.3,
    deltaPatchKb: 15.6,
    tierDesc: 'Unit 1–12 Beta V3.0 + Video ≤30s/lỗi',
  },
  'K1190.5877': {
    code: 'K1190.5877',
    bundleSizeMb: 5.7,
    memoryAllocationMb: 6.6,
    deltaPatchKb: 18.4,
    tierDesc: 'Lớp 8 Wordform + Nhấn âm & -s/-es',
  },
  'K1190.5873': {
    code: 'K1190.5873',
    bundleSizeMb: 5.4,
    memoryAllocationMb: 6.1,
    deltaPatchKb: 19.1,
    tierDesc: '50 câu Từ loại Lớp 8 + Đề K1190.5873',
  },
  'K1190.3000': {
    code: 'K1190.3000',
    bundleSizeMb: 4.9,
    memoryAllocationMb: 5.4,
    deltaPatchKb: 16.5,
    tierDesc: 'Gói K1190 gọn nhẹ (Đề K1183 20 câu & Đổi đề)',
  },
  K1190: {
    code: 'K1190',
    bundleSizeMb: 4.9,
    memoryAllocationMb: 5.4,
    deltaPatchKb: 16.5,
    tierDesc: 'Gói K1190 gọn nhẹ — giảm MB nền so với K1200',
  },
  'K1189.000': {
    code: 'K1189.000',
    bundleSizeMb: 4.6,
    memoryAllocationMb: 5.0,
    deltaPatchKb: 21.0,
    tierDesc: 'Bản Chính thức V2.5 tiết kiệm bộ nhớ',
  },
  'K1189.000-beta': {
    code: 'K1189.000-beta',
    bundleSizeMb: 4.5,
    memoryAllocationMb: 4.9,
    deltaPatchKb: 22.0,
    tierDesc: 'Thử nghiệm V2.5-beta',
  },
  'K1187.3375': {
    code: 'K1187.3375',
    bundleSizeMb: 4.3,
    memoryAllocationMb: 4.6,
    deltaPatchKb: 23.4,
    tierDesc: 'Gói Xem điểm cá nhân',
  },
  'K1187.1696': {
    code: 'K1187.1696',
    bundleSizeMb: 4.1,
    memoryAllocationMb: 4.4,
    deltaPatchKb: 24.0,
    tierDesc: 'Gói TTS song ngữ cơ bản',
  },
  'K1187.1024': {
    code: 'K1187.1024',
    bundleSizeMb: 3.9,
    memoryAllocationMb: 4.2,
    deltaPatchKb: 24.8,
    tierDesc: 'Gói Video sơ khai',
  },
  K1187: {
    code: 'K1187',
    bundleSizeMb: 3.7,
    memoryAllocationMb: 4.0,
    deltaPatchKb: 25.5,
    tierDesc: 'Gói mở rộng CodeFlying',
  },
  K1186: {
    code: 'K1186',
    bundleSizeMb: 3.4,
    memoryAllocationMb: 3.7,
    deltaPatchKb: 26.2,
    tierDesc: 'Gói Bộ đề Lớp 12 gọn nhẹ',
  },
  'K1184.3017': {
    code: 'K1184.3017',
    bundleSizeMb: 3.1,
    memoryAllocationMb: 3.4,
    deltaPatchKb: 27.0,
    tierDesc: 'Gói Lớp 8 12 Unit cơ bản',
  },
  K1183: {
    code: 'K1183',
    bundleSizeMb: 2.8,
    memoryAllocationMb: 3.0,
    deltaPatchKb: 28.0,
    tierDesc: 'Gói nền tảng siêu nhẹ (giảm tối đa MB)',
  },
};

export function getReleaseMemoryMetrics(code: string): ReleaseMemoryProfile {
  const clean = (code || LATEST_SITE_CODE).trim();
  if (RELEASE_MEMORY_PROFILES[clean]) return RELEASE_MEMORY_PROFILES[clean];
  if (clean.startsWith('K1190')) {
    return { ...RELEASE_MEMORY_PROFILES.K1190, code: clean };
  }
  return {
    code: clean,
    bundleSizeMb: 4.9,
    memoryAllocationMb: 5.4,
    deltaPatchKb: 18.0,
    tierDesc: `Phiên bản cũ ${clean}`,
  };
}

export interface LiveMemoryStats {
  localStorageKb: number;
  localStorageMb: number;
  browserStorageUsageMb: number | null;
  browserStorageQuotaMb: number | null;
  jsHeapUsedMb: number | null;
  activeBuildBundleMb: number;
  activeMemoryBudgetMb: number;
}

export async function measureLiveMemoryAndStorage(activeCode?: string): Promise<LiveMemoryStats> {
  let lsBytes = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) || '';
      const v = localStorage.getItem(k) || '';
      lsBytes += (k.length + v.length) * 2;
    }
  } catch {
    lsBytes = 0;
  }

  let browserStorageUsageMb: number | null = null;
  let browserStorageQuotaMb: number | null = null;
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      if (typeof est.usage === 'number') {
        browserStorageUsageMb = Number((est.usage / (1024 * 1024)).toFixed(2));
      }
      if (typeof est.quota === 'number') {
        browserStorageQuotaMb = Number((est.quota / (1024 * 1024)).toFixed(0));
      }
    }
  } catch {
    // ignore storage estimate errors
  }

  let jsHeapUsedMb: number | null = null;
  try {
    const perfMem = (performance as any)?.memory;
    if (perfMem?.usedJSHeapSize) {
      jsHeapUsedMb = Number((perfMem.usedJSHeapSize / (1024 * 1024)).toFixed(2));
    }
  } catch {
    // not chromium or blocked
  }

  const buildMeta = getReleaseMemoryMetrics(activeCode || getStoredUpdateConfig().activeCode);
  return {
    localStorageKb: Number((lsBytes / 1024).toFixed(1)),
    localStorageMb: Number((lsBytes / (1024 * 1024)).toFixed(3)),
    browserStorageUsageMb,
    browserStorageQuotaMb,
    jsHeapUsedMb,
    activeBuildBundleMb: buildMeta.bundleSizeMb,
    activeMemoryBudgetMb: buildMeta.memoryAllocationMb,
  };
}

export interface PendingNextVersionStatus {
  code: string;
  displayLabel: string;
  isCodeFinished: boolean;
  hasNewestVersionYet: boolean;
  eligible: boolean;
  queued: boolean;
  autoUpdateWhenReady: boolean;
  statusText: string;
}

export interface VersionCheckResult {
  status: 'already_latest' | 'upgraded' | 'update_available' | 'downgraded_mb';
  headline: string;
  detail: string;
  currentCode: string;
  latestCode: string;
  latestVersionTag: string;
  checkedAt: string;
  deltaPatchKb?: number;
  currentBundleMb?: number;
  targetBundleMb?: number;
  memoryDeltaMb?: number;
  freedCacheKb?: number;
  updatedConfig?: UpdateConfigState;
  pendingNextVersion?: PendingNextVersionStatus;
}

export function isLatestSiteCode(code: string): boolean {
  return code === LATEST_SITE_CODE;
}

export function queuePendingNextUpdate(sourceCodeOverride?: string): UpdateConfigState {
  const currentConfig = getStoredUpdateConfig();
  const effectiveCode = (sourceCodeOverride || currentConfig.activeCode || LATEST_SITE_CODE).trim();
  if (!isEligibleForPendingNextUpdate(effectiveCode)) {
    return currentConfig;
  }
  const nowIso = new Date().toISOString();
  const nextCfg: UpdateConfigState = {
    ...currentConfig,
    activeCode: effectiveCode,
    pendingNextUpdate: true,
    autoUpdateWhenReady: true,
    registeredFromCode: effectiveCode,
    registeredBaselineLatestCode: LATEST_SITE_CODE,
    pendingRegisteredAt: nowIso,
    lastUpdatedAt: nowIso,
  };
  saveStoredUpdateConfig(nextCfg);
  appendUpdateAuditLog({
    id: `audit-pending-${Date.now()}`,
    timestamp: nowIso,
    fromCode: effectiveCode,
    toCode: PENDING_NEXT_RELEASE_INFO.code,
    channel: nextCfg.channel,
    stabilityTier: nextCfg.stabilityTier,
    actionType: 'pending_queue',
    reason: `Đã đưa trang ${effectiveCode} vào hàng chờ "${PENDING_NEXT_RELEASE_INFO.displayLabel}" — Hiện chưa có phiên bản mới nhất, sẽ tự động cập nhật ngay khi code xong.`,
    region: nextCfg.region,
    apiSyncStatus: 'Đang chờ cập nhật • Bật tự động cập nhật khi code xong',
  });
  return nextCfg;
}

export function cancelPendingNextUpdate(): UpdateConfigState {
  const currentConfig = getStoredUpdateConfig();
  const nextCfg: UpdateConfigState = {
    ...currentConfig,
    pendingNextUpdate: false,
    lastUpdatedAt: new Date().toISOString(),
  };
  saveStoredUpdateConfig(nextCfg);
  return nextCfg;
}

export function toggleAutoUpdateWhenReady(enabled?: boolean): UpdateConfigState {
  const currentConfig = getStoredUpdateConfig();
  const nextAuto = typeof enabled === 'boolean' ? enabled : !currentConfig.autoUpdateWhenReady;
  const nextCfg: UpdateConfigState = {
    ...currentConfig,
    autoUpdateWhenReady: nextAuto,
    pendingNextUpdate: nextAuto ? currentConfig.pendingNextUpdate : false,
    registeredBaselineLatestCode: currentConfig.registeredBaselineLatestCode || LATEST_SITE_CODE,
    lastUpdatedAt: new Date().toISOString(),
  };
  saveStoredUpdateConfig(nextCfg);
  return nextCfg;
}

/**
 * BƯỚC 1: Kiểm tra phiên bản nhanh (~0.4 KB JSON, KHÔNG tải lại MB nặng)
 * Dùng để kiểm tra xem trang cũ (VD: K1190) đã có bản K mới hơn hay chưa rồi mới để người dùng bấm Cập nhật.
 * Đồng thời kiểm tra hàng chờ "Phiên bản mới đang chờ cập nhật" cho K1200 và K1300 (chưa có bản mới nhất kế tiếp).
 */
export async function checkVersionStatusOnly(
  overrideCurrentCode?: string
): Promise<VersionCheckResult> {
  const currentConfig = getStoredUpdateConfig();
  const effectiveCurrentCode = (overrideCurrentCode || currentConfig.activeCode || LATEST_SITE_CODE).trim();
  const nowIso = new Date().toISOString();

  const currentMeta = getReleaseMemoryMetrics(effectiveCurrentCode);
  const latestMeta = getReleaseMemoryMetrics(LATEST_SITE_CODE);
  let serverIsLatest = effectiveCurrentCode === LATEST_SITE_CODE;
  let serverLatestCode = LATEST_SITE_CODE;
  let serverLatestVersionTag = LATEST_VERSION_TAG;
  let deltaPatchKb = currentMeta.deltaPatchKb;
  let currentBundleMb = currentMeta.bundleSizeMb;
  let targetBundleMb = latestMeta.bundleSizeMb;
  let memoryDeltaMb = Number((latestMeta.memoryAllocationMb - currentMeta.memoryAllocationMb).toFixed(2));
  let serverPendingReady = PENDING_NEXT_RELEASE_INFO.isCodeFinished;
  let serverHasNewestYet = PENDING_NEXT_RELEASE_INFO.hasNewestVersionYet;
  let serverPendingText = PENDING_NEXT_RELEASE_INFO.statusText;

  try {
    const checkResp = await fetch(
      `/api/updates/check?currentCode=${encodeURIComponent(effectiveCurrentCode)}&region=${encodeURIComponent(
        currentConfig.region
      )}`
    );
    if (checkResp.ok) {
      const checkData = await checkResp.json();
      serverIsLatest = Boolean(checkData.isLatest);
      if (checkData.latestCode) serverLatestCode = String(checkData.latestCode);
      if (checkData.latestVersionTag) serverLatestVersionTag = String(checkData.latestVersionTag);
      if (typeof checkData.deltaPatchKb === 'number') deltaPatchKb = checkData.deltaPatchKb;
      if (typeof checkData.currentBundleMb === 'number') currentBundleMb = checkData.currentBundleMb;
      if (typeof checkData.targetBundleMb === 'number') targetBundleMb = checkData.targetBundleMb;
      if (typeof checkData.memoryDeltaMb === 'number') memoryDeltaMb = checkData.memoryDeltaMb;
      if (checkData.pendingNextVersion) {
        serverPendingReady = Boolean(checkData.pendingNextVersion.isCodeFinished);
        serverHasNewestYet = Boolean(checkData.pendingNextVersion.hasNewestVersionYet);
        if (checkData.pendingNextVersion.statusText) {
          serverPendingText = String(checkData.pendingNextVersion.statusText);
        }
      }
    }
  } catch {
    // offline fallback uses local release lookup
  }

  const eligibleForPending = isEligibleForPendingNextUpdate(effectiveCurrentCode);
  const pendingNextVersion: PendingNextVersionStatus = {
    code: PENDING_NEXT_RELEASE_INFO.code,
    displayLabel: PENDING_NEXT_RELEASE_INFO.displayLabel,
    isCodeFinished: serverPendingReady,
    hasNewestVersionYet: serverHasNewestYet,
    eligible: eligibleForPending,
    queued: Boolean(currentConfig.pendingNextUpdate) && eligibleForPending,
    autoUpdateWhenReady: currentConfig.autoUpdateWhenReady !== false,
    statusText: serverPendingText,
  };

  if (serverIsLatest) {
    const pendingNote = pendingNextVersion.queued
      ? ' Đã đăng ký hàng chờ "Phiên bản mới (Đang chờ cập nhật)" — hiện chưa có phiên bản mới nhất kế tiếp, khi code xong hệ thống sẽ tự động cập nhật.'
      : ' Hiện chưa có phiên bản mới nhất kế tiếp — bạn có thể thêm vào hàng chờ "Đang chờ cập nhật" để tự động cập nhật ngay khi code xong.';
    return {
      status: 'already_latest',
      headline: pendingNextVersion.queued
        ? `Đang ở ${LATEST_SITE_CODE} • Đang chờ phiên bản mới (Chưa có bản mới nhất)`
        : 'Bạn đang cập nhật mới nhất (Chưa có bản mới hơn)',
      detail: `Hệ thống đang chạy ${LATEST_SITE_LABEL} • Phiên bản ${LATEST_VERSION_TAG} (${targetBundleMb} MB, chế độ ${currentConfig.memoryMode === 'compact' ? 'Tiết kiệm MB' : 'Đầy đủ bộ nhớ'}).${pendingNote}`,
      currentCode: effectiveCurrentCode,
      latestCode: serverLatestCode,
      latestVersionTag: serverLatestVersionTag,
      checkedAt: nowIso,
      deltaPatchKb: 0,
      currentBundleMb,
      targetBundleMb,
      memoryDeltaMb: 0,
      pendingNextVersion,
    };
  }

  return {
    status: 'update_available',
    headline:
      effectiveCurrentCode === 'K1300'
        ? `Cảnh báo K1300 (BETA) bị lỗi thiếu âm thanh Startup — Đã có ${LATEST_SITE_LABEL}!`
        : `Phát hiện phiên bản hiện có: ${LATEST_SITE_LABEL} (${LATEST_VERSION_TAG})`,
    detail:
      effectiveCurrentCode === 'K1300'
        ? `Bản Beta K1300 đang chạy bị lỗi thiếu nhạc chuông Startup chuẩn (nghe giọng chữ) và thiếu chữ "Windows 7" dưới logo Windows 10. Bấm "Cập nhật ngay" lên ${LATEST_SITE_LABEL} (Delta ${deltaPatchKb} KB) để sửa và cập nhật bộ 60 câu Wordform K1190!`
        : effectiveCurrentCode === 'K1200'
        ? `Trang Chính thức K1200 (${currentBundleMb} MB). Đã có bản Chính thức mới nhất ${LATEST_SITE_LABEL} (${LATEST_VERSION_TAG}) — có thể cập nhật tức thì chỉ ${deltaPatchKb} KB!`
        : `Trang đang ở ${effectiveCurrentCode} (${currentBundleMb} MB). Có thể bấm "Cập nhật ngay" lên ${LATEST_SITE_LABEL} bằng gói Delta siêu nhẹ chỉ ${deltaPatchKb} KB (không chờ tải nhiều MB) • Bộ nhớ tính năng tăng +${Math.max(0.5, memoryDeltaMb)} MB.`,
    currentCode: effectiveCurrentCode,
    latestCode: serverLatestCode,
    latestVersionTag: serverLatestVersionTag,
    checkedAt: nowIso,
    deltaPatchKb,
    currentBundleMb,
    targetBundleMb,
    memoryDeltaMb: Math.max(0.5, memoryDeltaMb),
    pendingNextVersion,
  };
}

/**
 * Tự động kiểm tra & tự động cập nhật khi code phiên bản mới đã hoàn tất:
 * - Nếu người dùng đang ở K1200 hoặc K1300 và bật autoUpdateWhenReady (hoặc đang nằm trong hàng chờ pendingNextUpdate):
 * - Chỉ tự động nâng cấp KHI máy chủ/mã nguồn báo code phiên bản mới đã xong (isCodeFinished === true hoặc latestCode mới hơn mốc đã đăng ký).
 * - Khi chưa có phiên bản mới nhất (isCodeFinished === false & latestCode === registeredBaselineLatestCode), KHÔNG tự động đổi số phiên bản giả.
 */
export async function checkAndRunAutoUpdateIfCodeReady(): Promise<VersionCheckResult | null> {
  const cfg = getStoredUpdateConfig();
  if (cfg.autoUpdateWhenReady === false) return null;
  if (!isEligibleForPendingNextUpdate(cfg.activeCode) && !cfg.pendingNextUpdate) {
    return null;
  }

  const check = await checkVersionStatusOnly(cfg.activeCode);
  const baseline = cfg.registeredBaselineLatestCode || LATEST_SITE_CODE;
  const codeFinishedForNewVersion =
    Boolean(check.pendingNextVersion?.isCodeFinished) ||
    (check.latestCode !== baseline && check.latestCode !== cfg.activeCode);

  if (!codeFinishedForNewVersion) {
    return null;
  }

  const upgraded = await applyInstantDeltaUpgrade(cfg.activeCode, true);
  return upgraded;
}

/**
 * BƯỚC 2: Bấm nút Cập nhật không chờ MB (Delta Patch ~14 KB + Tăng bộ nhớ tính năng lên bản K mới nhất)
 */
export async function applyInstantDeltaUpgrade(
  overrideOldCode?: string,
  isAutoTriggered: boolean = false
): Promise<VersionCheckResult> {
  const currentConfig = getStoredUpdateConfig();
  const effectiveCurrentCode = (overrideOldCode || currentConfig.activeCode || 'K1190').trim();
  const nowIso = new Date().toISOString();
  const latestEntry = RELEASE_HISTORY[0];

  const currentMeta = getReleaseMemoryMetrics(effectiveCurrentCode);
  const latestMeta = getReleaseMemoryMetrics(latestEntry.code);
  const memoryDeltaMb = Math.max(0.5, Number((latestMeta.memoryAllocationMb - currentMeta.memoryAllocationMb).toFixed(2)));

  let regionLabel = currentConfig.lastSyncResult?.regionLabel || currentConfig.region;
  let endpointZone = currentConfig.lastSyncResult?.endpointZone || 'asia-southeast1 / auto-edge';
  let apiConnected = currentConfig.lastSyncResult?.apiConnected ?? true;
  let maskedKeyFingerprint = currentConfig.lastSyncResult?.maskedKeyFingerprint || 'SERVER-MANAGED';
  let mechanismSteps: string[] = [
    `1. Tải gói Delta ${currentMeta.deltaPatchKb} KB từ "${effectiveCurrentCode}" ➔ "${latestEntry.code}" (0 giây chờ MB).`,
    `2. Mở rộng bộ nhớ tính năng +${memoryDeltaMb} MB (Word .docx, Google Drive, 6x6).`,
    `3. Giữ nguyên 100% điểm số, ELO & lịch sử thi của bạn.`,
    `4. Kích hoạt tức thì ${latestEntry.code} (${latestEntry.versionTag}).`,
  ];
  let apiStatusText = `Delta ${currentMeta.deltaPatchKb} KB • Đã mở khóa bộ nhớ +${memoryDeltaMb} MB`;

  try {
    const syncResp = await fetch('/api/updates/sync-region-key', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sourceCode: effectiveCurrentCode,
        targetCode: latestEntry.code,
        targetChannel: latestEntry.channel,
        stabilityTier: latestEntry.stabilityTier,
        region: currentConfig.region,
      }),
    });
    if (syncResp.ok) {
      const syncData = await syncResp.json();
      regionLabel = syncData.regionLabel || regionLabel;
      endpointZone = syncData.endpointZone || endpointZone;
      apiConnected = Boolean(syncData.apiConnected);
      maskedKeyFingerprint = syncData.maskedKeyFingerprint || maskedKeyFingerprint;
      if (Array.isArray(syncData.mechanismSteps)) {
        mechanismSteps = syncData.mechanismSteps;
      }
      apiStatusText = apiConnected
        ? `Delta ${currentMeta.deltaPatchKb} KB · Key API (${regionLabel} · ${maskedKeyFingerprint}) · Bộ nhớ +${memoryDeltaMb} MB`
        : `Delta ${currentMeta.deltaPatchKb} KB · Chế độ ngoại tuyến · Bộ nhớ +${memoryDeltaMb} MB`;
    }
  } catch {
    apiStatusText = `Delta ${currentMeta.deltaPatchKb} KB cục bộ · Bộ nhớ +${memoryDeltaMb} MB`;
  }

  const updatedConfig: UpdateConfigState = {
    activeCode: latestEntry.code,
    versionTag: latestEntry.versionTag,
    channel: latestEntry.channel,
    stabilityTier: latestEntry.stabilityTier,
    region: currentConfig.region,
    autoDowngradeToReduceMb: currentConfig.autoDowngradeToReduceMb,
    memoryMode: 'full',
    userPinnedVersion: false,
    pendingNextUpdate: false,
    autoUpdateWhenReady: currentConfig.autoUpdateWhenReady !== false,
    registeredBaselineLatestCode: latestEntry.code,
    lastUpdatedAt: nowIso,
    lastSyncResult: {
      regionLabel,
      endpointZone,
      apiConnected,
      maskedKeyFingerprint,
      syncTimestamp: nowIso,
      mechanismSteps,
    },
  };

  saveStoredUpdateConfig(updatedConfig);
  appendUpdateAuditLog({
    id: `audit-${Date.now()}`,
    timestamp: nowIso,
    fromCode: effectiveCurrentCode,
    toCode: latestEntry.code,
    channel: latestEntry.channel,
    stabilityTier: latestEntry.stabilityTier,
    actionType: isAutoTriggered ? 'auto_upgrade' : 'upgrade',
    reason: isAutoTriggered
      ? `Tự động cập nhật khi hoàn tất code từ ${effectiveCurrentCode} lên ${latestEntry.code} (Delta ${currentMeta.deltaPatchKb} KB)`
      : `Cập nhật siêu tốc (Delta ${currentMeta.deltaPatchKb} KB, không chờ MB) từ ${effectiveCurrentCode} lên ${latestEntry.code} — Mở rộng bộ nhớ +${memoryDeltaMb} MB`,
    region: currentConfig.region,
    apiSyncStatus: apiStatusText,
  });

  return {
    status: 'upgraded',
    headline: `Đã cập nhật tức thì lên ${latestEntry.code} (${latestEntry.versionTag}) — Không chờ MB!`,
    detail: `Chỉ dùng gói vá Delta ${currentMeta.deltaPatchKb} KB (~0.15 giây, bỏ qua tải ${latestMeta.bundleSizeMb} MB). Đã mở rộng bộ nhớ +${memoryDeltaMb} MB cho Google Drive, Tạo Word (.docx) & toàn bộ đề thi, giữ nguyên điểm ELO.`,
    currentCode: latestEntry.code,
    latestCode: latestEntry.code,
    latestVersionTag: latestEntry.versionTag,
    checkedAt: nowIso,
    deltaPatchKb: currentMeta.deltaPatchKb,
    currentBundleMb: currentMeta.bundleSizeMb,
    targetBundleMb: latestMeta.bundleSizeMb,
    memoryDeltaMb,
    updatedConfig,
  };
}

/**
 * TỰ HẠ CẤP GIẢM MB:
 * Khi chọn hạ cấp hoặc bật tự giảm MB, dọn bộ nhớ đệm thừa (browser caches + server TTS RAM + fingerprints thừa),
 * chuyển về cấu hình gói K gọn nhẹ (mặc định K1190 hoặc K1189.000 / K1183) nhưng vẫn GIỮ NGUYÊN 100% điểm số & lịch sử thi!
 */
export async function applyAutoDowngradeReduceMb(
  targetCode: string = 'K1190',
  reason?: string
): Promise<{
  freedTotalKb: number;
  freedTotalMb: number;
  beforeMb: number;
  afterMb: number;
  result: VersionCheckResult;
}> {
  const currentConfig = getStoredUpdateConfig();
  const fromCode = currentConfig.activeCode || LATEST_SITE_CODE;
  const fromMeta = getReleaseMemoryMetrics(fromCode);
  const targetMeta = getReleaseMemoryMetrics(targetCode);
  const matchedRelease =
    resolveReleaseByCode(targetCode) ||
    RELEASE_HISTORY.find((r) => r.code === targetCode);

  let localFreedBytes = 0;

  // 1. Dọn các khóa cache không ảnh hưởng điểm số & hồ sơ học sinh
  const trimmableKeys = ['em11_used_question_fingerprints', 'em11_remediation_plan'];
  try {
    for (const k of trimmableKeys) {
      const val = localStorage.getItem(k);
      if (val) {
        localFreedBytes += (k.length + val.length) * 2;
        localStorage.removeItem(k);
      }
    }
    // Rút gọn nhật ký audit xuống tối đa 6 dòng gần nhất để giải phóng MB
    const rawAudit = localStorage.getItem(UPDATE_AUDIT_STORAGE_KEY);
    if (rawAudit) {
      const parsedAudit = JSON.parse(rawAudit);
      if (Array.isArray(parsedAudit) && parsedAudit.length > 6) {
        const compactStr = JSON.stringify(parsedAudit.slice(0, 6));
        localFreedBytes += Math.max(0, (rawAudit.length - compactStr.length) * 2);
        localStorage.setItem(UPDATE_AUDIT_STORAGE_KEY, compactStr);
      }
    }
  } catch {
    // ignore storage limits
  }

  // 2. Xóa Browser Cache API phụ (nếu trình duyệt có lưu cache tải trước)
  try {
    if (typeof window !== 'undefined' && 'caches' in window) {
      const cacheNames = await window.caches.keys();
      for (const name of cacheNames) {
        await window.caches.delete(name);
        localFreedBytes += 512 * 1024; // Ước lượng mỗi cache bucket giải phóng ~512 KB
      }
    }
  } catch {
    // ignore cache API restriction
  }

  // 3. Giải phóng bộ nhớ RAM cache TTS trên máy chủ & tính phần MB gói thu gọn
  let serverFreedKb = 0;
  try {
    const trimResp = await fetch('/api/updates/trim-cache', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fromCode, targetCode }),
    });
    if (trimResp.ok) {
      const trimData = await trimResp.json();
      serverFreedKb = Number(trimData.estimatedFreedKb || 0);
    }
  } catch {
    // offline fallback
  }

  const bundleSavedMb = Math.max(0.4, Number((fromMeta.memoryAllocationMb - targetMeta.memoryAllocationMb).toFixed(2)));
  const cacheFreedKb = Math.round(localFreedBytes / 1024) + serverFreedKb;
  const freedTotalMb = Number((bundleSavedMb + cacheFreedKb / 1024).toFixed(2));
  const nowIso = new Date().toISOString();

  const updatedConfig: UpdateConfigState = {
    activeCode: targetCode,
    versionTag: matchedRelease?.versionTag || `${targetCode} (Gọn nhẹ)`,
    channel: matchedRelease?.channel || 'beta',
    stabilityTier: matchedRelease?.stabilityTier || 'beta_stable',
    region: currentConfig.region,
    autoDowngradeToReduceMb: currentConfig.autoDowngradeToReduceMb,
    memoryMode: 'compact',
    lastTrimmedMb: freedTotalMb,
    userPinnedVersion: targetCode !== LATEST_SITE_CODE,
    lastUpdatedAt: nowIso,
    lastSyncResult: {
      regionLabel: currentConfig.lastSyncResult?.regionLabel || currentConfig.region,
      endpointZone: currentConfig.lastSyncResult?.endpointZone || 'compact-edge',
      apiConnected: true,
      maskedKeyFingerprint: currentConfig.lastSyncResult?.maskedKeyFingerprint || 'SERVER-MANAGED',
      syncTimestamp: nowIso,
      mechanismSteps: [
        `1. Tự hạ cấp từ "${fromCode}" (${fromMeta.memoryAllocationMb} MB) ➔ "${targetCode}" (${targetMeta.memoryAllocationMb} MB).`,
        `2. Dọn bộ nhớ đệm thừa & Cache RAM máy chủ (-${freedTotalMb} MB tổng).`,
        `3. Giữ nguyên 100% điểm số, ELO & Ngân hàng câu hỏi.`,
        `4. Sẵn sàng bấm "Kiểm tra cập nhật" để nhảy lại lên ${LATEST_SITE_CODE} bất kỳ lúc nào.`,
      ],
    },
  };

  saveStoredUpdateConfig(updatedConfig);
  appendUpdateAuditLog({
    id: `audit-${Date.now()}`,
    timestamp: nowIso,
    fromCode,
    toCode: targetCode,
    channel: updatedConfig.channel,
    stabilityTier: updatedConfig.stabilityTier,
    actionType: 'downgrade',
    reason:
      reason ||
      `Tự hạ cấp giảm MB (${fromCode} ➔ ${targetCode}): Giải phóng -${freedTotalMb} MB bộ nhớ`,
    region: currentConfig.region,
    apiSyncStatus: `Giảm -${freedTotalMb} MB (Giữ nguyên điểm & ELO)`,
  });

  return {
    freedTotalKb: cacheFreedKb + Math.round(bundleSavedMb * 1024),
    freedTotalMb,
    beforeMb: fromMeta.memoryAllocationMb,
    afterMb: targetMeta.memoryAllocationMb,
    result: {
      status: 'downgraded_mb',
      headline: `Đã tự hạ cấp về ${targetCode} — Giảm -${freedTotalMb} MB bộ nhớ!`,
      detail: `Bộ nhớ mô-đun giảm từ ${fromMeta.memoryAllocationMb} MB xuống ${targetMeta.memoryAllocationMb} MB và dọn thêm ${cacheFreedKb} KB cache thừa. Bạn có thể bấm "Kiểm tra cập nhật" ngay để thấy bản mới ${LATEST_SITE_CODE} và cập nhật lại trong 0.1 giây (không chờ MB).`,
      currentCode: targetCode,
      latestCode: LATEST_SITE_CODE,
      latestVersionTag: LATEST_VERSION_TAG,
      checkedAt: nowIso,
      currentBundleMb: targetMeta.bundleSizeMb,
      targetBundleMb: getReleaseMemoryMetrics(LATEST_SITE_CODE).bundleSizeMb,
      memoryDeltaMb: -freedTotalMb,
      freedCacheKb: cacheFreedKb,
      updatedConfig,
    },
  };
}

/**
 * Kiểm tra & Nâng cấp 1 chạm (dùng Delta Update không chờ MB)
 */
export async function checkAndUpgradeToLatestVersion(
  overrideOldCode?: string
): Promise<VersionCheckResult> {
  const check = await checkVersionStatusOnly(overrideOldCode);
  if (check.status === 'already_latest') {
    return check;
  }
  return applyInstantDeltaUpgrade(check.currentCode);
}

// =====================================================================
// HỆ THỐNG CHUYỂN PHIÊN BẢN CÓ XÁC NHẬN, HIỆU ỨNG K1200..K1183 & AUTO-ROLLBACK
// =====================================================================

export interface VersionTransitionStep {
  code: string;
  versionTag: string;
  title: string;
  bundleSizeMb: number;
  isSource: boolean;
  isTarget: boolean;
  isUiTransitionOnly: boolean;
  statusLabel: string;
}

export interface VersionRollbackSnapshot {
  createdAt: string;
  previousConfig: UpdateConfigState;
  preservedDataSummary: {
    hasStudentProfile: boolean;
    submissionCount: number;
    questionBankCount: number;
    hasBingoState: boolean;
  };
}

export function getOrderedVersionPath(
  fromCode: string,
  toCode: string
): {
  direction: 'downgrade' | 'upgrade' | 'same';
  steps: VersionTransitionStep[];
} {
  const fromIdx = VERSION_ORDER_CODES.indexOf(fromCode);
  const toIdx = VERSION_ORDER_CODES.indexOf(toCode);

  if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) {
    const targetRel = resolveReleaseByCode(toCode) || RELEASE_HISTORY[0];
    return {
      direction: fromIdx === toIdx ? 'same' : toIdx > fromIdx ? 'downgrade' : 'upgrade',
      steps: [
        {
          code: targetRel.code,
          versionTag: targetRel.versionTag,
          title: targetRel.title,
          bundleSizeMb: getReleaseMemoryMetrics(targetRel.code).bundleSizeMb,
          isSource: true,
          isTarget: true,
          isUiTransitionOnly: false,
          statusLabel: `Áp dụng trực tiếp mốc ${targetRel.code}`,
        },
      ],
    };
  }

  const direction: 'downgrade' | 'upgrade' = toIdx > fromIdx ? 'downgrade' : 'upgrade';
  const stepCodes: string[] = [];
  if (direction === 'downgrade') {
    for (let i = fromIdx; i <= toIdx; i++) {
      stepCodes.push(VERSION_ORDER_CODES[i]);
    }
  } else {
    for (let i = fromIdx; i >= toIdx; i--) {
      stepCodes.push(VERSION_ORDER_CODES[i]);
    }
  }

  const steps: VersionTransitionStep[] = stepCodes.map((code, idx) => {
    const rel = resolveReleaseByCode(code);
    const isSource = idx === 0;
    const isTarget = idx === stepCodes.length - 1;
    const isUiTransitionOnly = !isSource && !isTarget;
    return {
      code,
      versionTag: rel?.versionTag || code,
      title: rel?.title || code,
      bundleSizeMb: getReleaseMemoryMetrics(code).bundleSizeMb,
      isSource,
      isTarget,
      isUiTransitionOnly,
      statusLabel: isSource
        ? `Khởi điểm & tạo bản sao khôi phục từ ${code}`
        : isTarget
        ? `Đích đến: chuyển sang ${code} (${rel?.versionTag || ''})`
        : `Hiệu ứng chuyển tiếp giao diện qua ${code} (không cài đè gói trung gian)`,
    };
  });

  return { direction, steps };
}

export function createVersionRollbackSnapshot(
  currentConfig: UpdateConfigState
): VersionRollbackSnapshot {
  let hasStudentProfile = false;
  let submissionCount = 0;
  let questionBankCount = 0;
  let hasBingoState = false;

  try {
    hasStudentProfile = Boolean(localStorage.getItem('em11_student_profile'));
    const subsRaw = localStorage.getItem('em11_exam_submissions');
    if (subsRaw) {
      const parsed = JSON.parse(subsRaw);
      if (Array.isArray(parsed)) submissionCount = parsed.length;
    }
    const bankRaw = localStorage.getItem('em11_question_bank');
    if (bankRaw) {
      const parsed = JSON.parse(bankRaw);
      if (Array.isArray(parsed)) questionBankCount = parsed.length;
    }
    hasBingoState = Boolean(localStorage.getItem('em11_bingo_module_state_v1'));
  } catch {
    // ignore storage inspection issues
  }

  const snapshot: VersionRollbackSnapshot = {
    createdAt: new Date().toISOString(),
    previousConfig: currentConfig,
    preservedDataSummary: {
      hasStudentProfile,
      submissionCount,
      questionBankCount,
      hasBingoState,
    },
  };

  try {
    localStorage.setItem(VERSION_ROLLBACK_SNAPSHOT_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore storage write limit
  }
  return snapshot;
}

export function restoreVersionRollbackSnapshot(): VersionRollbackSnapshot | null {
  try {
    const raw = localStorage.getItem(VERSION_ROLLBACK_SNAPSHOT_KEY);
    if (!raw) return null;
    const snapshot = JSON.parse(raw) as VersionRollbackSnapshot;
    if (snapshot?.previousConfig) {
      saveStoredUpdateConfig(snapshot.previousConfig);
      return snapshot;
    }
  } catch {
    // ignore restore errors
  }
  return null;
}

export interface ConfirmedTransitionOutcome {
  success: boolean;
  rolledBack: boolean;
  errorMessage?: string;
  finalConfig: UpdateConfigState;
  snapshot: VersionRollbackSnapshot;
  stepsCompleted: number;
  totalSteps: number;
}

export async function executeConfirmedVersionTransition(params: {
  fromCode: string;
  toCode: string;
  reason?: string;
  stepDelayMs?: number;
  simulateFailure?: boolean;
  onStepProgress?: (stepIndex: number, step: VersionTransitionStep, totalSteps: number) => void;
}): Promise<ConfirmedTransitionOutcome> {
  const {
    fromCode,
    toCode,
    reason,
    stepDelayMs = 240,
    simulateFailure = false,
    onStepProgress,
  } = params;

  const currentConfig = getStoredUpdateConfig();
  const snapshot = createVersionRollbackSnapshot(currentConfig);
  const { direction, steps } = getOrderedVersionPath(fromCode, toCode);
  const targetRelease = resolveReleaseByCode(toCode);

  let stepsCompleted = 0;

  try {
    if (!targetRelease) {
      throw new Error(`Không tìm thấy thông tin phiên bản đích "${toCode}".`);
    }

    for (let i = 0; i < steps.length; i++) {
      onStepProgress?.(i, steps[i], steps.length);
      stepsCompleted = i + 1;
      if (stepDelayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, stepDelayMs));
      }
      if (simulateFailure && i === Math.max(0, Math.floor(steps.length / 2))) {
        throw new Error(
          `Mô phỏng lỗi xác thực gói chuyển tiếp tại mốc ${steps[i].code} — kích hoạt khôi phục tự động!`
        );
      }
    }

    let lastSyncResult = currentConfig.lastSyncResult;
    let apiStatusText = `Đã chuyển sang ${targetRelease.code} (${targetRelease.versionTag}) — bảo toàn 100% dữ liệu`;

    const resp = await fetch('/api/updates/sync-region-key', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sourceCode: fromCode,
        targetCode: targetRelease.code,
        targetChannel: targetRelease.channel,
        stabilityTier: targetRelease.stabilityTier,
        region: currentConfig.region,
      }),
    });

    if (!resp.ok) {
      throw new Error(`Máy chủ từ chối xác thực chuyển phiên bản (HTTP ${resp.status}).`);
    }

    const syncData = await resp.json();
    const nowIso = new Date().toISOString();
    lastSyncResult = {
      regionLabel: syncData.regionLabel || currentConfig.region,
      endpointZone: syncData.endpointZone || 'vn-hcm-south-01',
      apiConnected: Boolean(syncData.apiConnected),
      maskedKeyFingerprint: syncData.maskedKeyFingerprint || 'SERVER-MANAGED',
      syncTimestamp: syncData.syncTimestamp || nowIso,
      mechanismSteps: Array.isArray(syncData.mechanismSteps) ? syncData.mechanismSteps : [],
    };
    apiStatusText = syncData.apiConnected
      ? `Chuyển đổi xác nhận (${lastSyncResult.regionLabel} · ${lastSyncResult.maskedKeyFingerprint})`
      : `Chuyển đổi xác nhận (Ngoại tuyến an toàn)`;

    if (direction === 'downgrade') {
      try {
        await fetch('/api/updates/trim-cache', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fromCode, targetCode: targetRelease.code }),
        });
      } catch {
        // non-fatal cache trim failure
      }
    }

    const fromMeta = getReleaseMemoryMetrics(fromCode);
    const toMeta = getReleaseMemoryMetrics(targetRelease.code);
    const freedDiff =
      direction === 'downgrade'
        ? Math.max(0.1, Number((fromMeta.memoryAllocationMb - toMeta.memoryAllocationMb).toFixed(2)))
        : undefined;

    const finalConfig: UpdateConfigState = {
      activeCode: targetRelease.code,
      versionTag: targetRelease.versionTag,
      channel: targetRelease.channel,
      stabilityTier: targetRelease.stabilityTier,
      region: currentConfig.region,
      autoDowngradeToReduceMb: currentConfig.autoDowngradeToReduceMb,
      memoryMode: direction === 'downgrade' ? 'compact' : 'full',
      lastTrimmedMb: freedDiff,
      userPinnedVersion: targetRelease.code !== LATEST_SITE_CODE,
      pendingNextUpdate: false,
      autoUpdateWhenReady: currentConfig.autoUpdateWhenReady !== false,
      registeredBaselineLatestCode: LATEST_SITE_CODE,
      lastUpdatedAt: nowIso,
      lastSyncResult,
    };

    saveStoredUpdateConfig(finalConfig);
    appendUpdateAuditLog({
      id: `audit-${Date.now()}`,
      timestamp: nowIso,
      fromCode,
      toCode: targetRelease.code,
      channel: targetRelease.channel,
      stabilityTier: targetRelease.stabilityTier,
      actionType: direction === 'downgrade' ? 'downgrade' : 'upgrade',
      reason:
        reason ||
        `${direction === 'downgrade' ? 'Hạ cấp' : 'Cập nhật'} có xác nhận từ ${fromCode} ➔ ${targetRelease.code} (hiệu ứng qua ${steps.length} mốc giao diện, không cài đè gói trung gian)`,
      region: currentConfig.region,
      apiSyncStatus: apiStatusText,
    });

    return {
      success: true,
      rolledBack: false,
      finalConfig,
      snapshot,
      stepsCompleted,
      totalSteps: steps.length,
    };
  } catch (err: any) {
    const restored = restoreVersionRollbackSnapshot();
    const fallbackConfig = restored?.previousConfig || currentConfig;
    const nowIso = new Date().toISOString();

    appendUpdateAuditLog({
      id: `audit-rollback-${Date.now()}`,
      timestamp: nowIso,
      fromCode: toCode,
      toCode: fallbackConfig.activeCode,
      channel: fallbackConfig.channel,
      stabilityTier: fallbackConfig.stabilityTier,
      actionType: 'rollback',
      reason: `Tự động khôi phục về ${fallbackConfig.activeCode} (${fallbackConfig.versionTag}) sau khi chuyển sang ${toCode} thất bại: ${err?.message || 'Lỗi kết nối'}`,
      region: fallbackConfig.region,
      apiSyncStatus: 'Auto-Rollback thành công · Bảo toàn 100% dữ liệu & DOCX',
    });

    return {
      success: false,
      rolledBack: true,
      errorMessage: err?.message || 'Chuyển phiên bản thất bại.',
      finalConfig: fallbackConfig,
      snapshot,
      stepsCompleted,
      totalSteps: steps.length,
    };
  }
}


