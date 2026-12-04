import type { ReleaseEntry } from '../../src/data/updateReleases';

/**
 * FILE PHIÊN BẢN MỚI RIÊNG BIỆT: K2000 (Update 2 · Phiên bản 4.0)
 * Lưu trữ độc lập hoàn toàn với K1846 (BETA) và K2000 (Update 1) để dễ quản lý & đẩy GitHub.
 */
export const K2000_UPDATE_2_RELEASE: ReleaseEntry = {
  id: 'rel-k2000-update-2',
  code: 'K2000 (Update 2)',
  versionTag: '4.0',
  title:
    'K2000 (Update 2) • Phiên bản 4.0 — Logo Windows 10 Sáng Tỏa Ở Giữa • Google Meet Chuẩn Thật Tin Cậy Cao • Tuần 11 (Vòng 11 → 12) • Segoe UI & Thời Gian Hoạt Động Web',
  channel: 'official',
  stabilityTier: 'official_v3_0',
  releaseDate: '04/12/2026 · 04:15',
  stabilityScore: 'K2000 (Update 2) • Bản chính thức đang cập nhật (Phiên bản 4.0)',
  preCheckVerdict:
    'Mã trang web K2000 (Update 2) • Phiên bản 4.0: Làm sáng logo Windows 10 với độ sáng tỏa tâm ở giữa, nâng cấp Google Meet giống Google Meet thật để tăng độ tin cậy & thu hút người dùng, cập nhật Tuần 11 (đang ngắm Vòng 11 → chuyển sang Vòng 12), bổ sung đồng hồ thời gian trang web đã hoạt động thực tế và chuyển toàn trang sang font Segoe UI.',
  canDowngradeTo: true,
  summary:
    'Bản cập nhật K2000 (Update 2) hoàn thiện giao diện và trải nghiệm trực quan trên font Segoe UI đồng bộ: Logo Windows 10 Startup phát sáng rõ nét với luồng sáng tỏa ngay tâm chữ thập ở giữa; giao diện Google Meet tái thiết kế chuẩn Meet thật (biểu tượng Meet 4 màu, sảnh kiểm tra Camera/Mic trước khi vào, cam kết bảo mật tin cậy, sân khấu tối #202124 kèm phụ đề trực tiếp CC & ngăn trò chuyện bên phải); đồng thời cập nhật mốc Tuần 11 (ngắm Vòng 11 → chuyển Vòng 12) và hiển thị thời gian trang web đã hoạt động liên tục.',
  changes: [
    'Đặt mã trang web mới: K2000 (Update 2) • Phiên bản 4.0 (giữ nguyên thư mục riêng tách khỏi K1846 (BETA) và K2000 (Update 1)).',
    'Logo Windows 10 Startup nâng độ sáng mạnh & hiệu ứng hào quang tỏa từ tâm chữ thập ở giữa cho cả Windows 7 H10 - 5 và Windows 7 H10-5 Pro.',
    'Thiết kế lại Google Meet chuẩn giao diện Google Meet thật: thanh tiêu đề biểu tượng Meet 4 màu, sảnh tiền phòng kiểm tra Camera & Mic trực tiếp + 3 cam kết tin cậy, sân khấu gọi tối #202124 có nút điều khiển tròn Meet, phụ đề CC, giơ tay/biểu cảm & ngăn bên phải.',
    'Cập nhật mốc thời sự Tuần hiện tại là Tuần 11 và trạng thái Vòng đang ngắm là Vòng 11 → đang chuyển sang Vòng 12.',
    'Chuyển phông chữ chính toàn hệ thống sang Segoe UI và hiển thị trực tiếp Thời gian trang web đã hoạt động tính từ mốc ra mắt K1183 (14/11/2026).',
  ],
  officialFixes: [
    'Đồng bộ font Segoe UI với chữ số tabular-nums chống giật khung khi đồng hồ thời gian hoạt động & thời lượng cuộc gọi Meet nhảy từng giây.',
    'Tách riêng K2000 (Update 2) vào versions/K2000-Update-2/ độc lập hoàn toàn với versions/K2000-Update-1/ và versions/K1846-BETA/.',
  ],
  updateMechanism:
    'Phát hành K2000 (Update 2) • Phiên bản 4.0 — Windows 10 Center Glow, Authentic Google Meet, Tuần 11 (Vòng 11→12), Segoe UI & Live Uptime.',
  supportedOldCodes: [
    'K1183',
    'K1186',
    'K1189.000',
    'K1190',
    'K1200',
    'K1500',
    'K1725',
    'K1800',
    'K1846',
    'K1867',
    'K1900',
    'K1950',
    'K1980',
    'K1999.1472',
    'K1999.2318',
    'K1999.3372',
    'K1999.4122',
    'K1999.5678',
    'K2000',
    'K2000 (Update 1)',
  ],
};
