import type { ReleaseEntry } from '../../src/data/updateReleases';

/**
 * FILE PHIÊN BẢN CŨ RIÊNG BIỆT: K1846 (BETA • Phiên bản 3.7)
 * Lưu trữ độc lập hoàn toàn với K2000 (Update 1) để tránh ghi đè, nhầm lẫn hoặc lỗi xung đột.
 */
export const K1846_BETA_RELEASE: ReleaseEntry = {
  id: 'rel-k1846-beta',
  code: 'K1846',
  versionTag: '3.7',
  title:
    'K1846 (BETA • Phiên bản 3.7) — Hệ Thống Độ Hiếm Chủ Đề & Chuyên Đề Trọng Tâm (7 Cấp Màu + Hiệu Ứng Xanh Dương & Tím + Tải File Dữ Liệu)',
  channel: 'beta',
  stabilityTier: 'beta_stable',
  releaseDate: '28/11/2026 · 17:40',
  stabilityScore: 'Bản Beta Mặc Định K1846 (BETA • Phiên bản 3.7)',
  preCheckVerdict:
    'Bản Beta K1846 (3.7): Trang web mặc định mới với hệ thống độ hiếm 7 cấp cho Chủ đề & Chuyên đề trọng tâm (Trắng, Xanh lá, Xanh dương, Tím, Vàng, Đỏ, và Hiệu ứng Xanh dương + Tím kèm tải file dữ liệu). Tự động tắt toàn bộ hiệu ứng độ hiếm khi người dùng hạ cấp xuống phiên bản thấp hơn.',
  canDowngradeTo: true,
  summary:
    'Bản mặc định K1846 (BETA) trang bị hệ thống phân loại Độ Hiếm màu sắc & hiệu ứng cho toàn bộ mục Chủ đề & Chuyên đề trọng tâm: Trắng (Mặc định), Xanh lá (Bình thường), Xanh dương (Hiếm), Tím (Vip), Vàng (Quá vip ôn thi tuyển sinh), Đỏ (Cháy rất rất là hiếm) và Hiệu ứng Xanh dương + Tím cho đề Giữa kì / Cuối kì / Tuyển sinh / Đề kiểm tra rất hiếm kèm nút tải file dữ liệu — đồng thời tự động biến mất hiệu ứng độ hiếm nếu hạ cấp xuống phiên bản cũ.',
  changes: [
    'Đặt mã trang web mặc định: K1846 (BETA) • Phiên bản 3.7.',
    'Thêm Bảng Độ Hiếm 7 cấp trong mục Chủ đề & Chuyên đề trọng tâm (Trắng, Xanh lá, Xanh dương, Tím, Vàng, Đỏ, Hiệu ứng Xanh dương + Tím).',
    'Ôn Tập Unit 4 (40 Câu Ngẫu Nhiên) nhận Hiệu ứng Xanh Dương + Tím kèm nút tải trực tiếp file dữ liệu (.docx / .json / .csv).',
    'Khi hạ cấp trang web xuống các phiên bản trước (K1834, K1800,...), toàn bộ hiệu ứng độ hiếm tự động biến mất, đưa thẻ đề về giao diện tiêu chuẩn.',
  ],
  officialFixes: [
    'Tối ưu hiệu năng hiển thị viền phát sáng Xanh dương + Tím và Đỏ rực theo chuẩn prefers-reduced-motion.',
  ],
  updateMechanism:
    'Cập nhật mặc định K1846 (BETA) → Kích hoạt Hiệu ứng Độ Hiếm 7 cấp + Tải file dữ liệu Unit 4 (tự ẩn khi hạ cấp).',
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
  ],
};
