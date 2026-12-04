import type { ReleaseEntry } from '../../src/data/updateReleases';

/**
 * FILE PHIÊN BẢN MỚI RIÊNG BIỆT: K2000 (Update 1 · Phiên bản 4.0)
 * Trạng thái: Bản chính thức đang cập nhật.
 * Lưu trữ độc lập hoàn toàn với K1846 (BETA) để bảo toàn cấu hình mới nhất.
 */
export const K2000_UPDATE_1_RELEASE: ReleaseEntry = {
  id: 'rel-k2000-update-1',
  code: 'K2000 (Update 1)',
  versionTag: '4.0',
  title:
    'K2000 (Update 1) • Phiên bản 4.0 — Bản chính thức đang cập nhật • Lịch sử giáo viên vi phạm đạo đức (Word) & Lịch sử điểm tiếng Anh thực tế',
  channel: 'official',
  stabilityTier: 'official_v3_0',
  releaseDate: '03/12/2026 · 05:30',
  stabilityScore: 'K2000 (Update 1) • Bản chính thức đang cập nhật (Phiên bản 4.0)',
  preCheckVerdict:
    'Mã trang web K2000 (Update 1) • Bản chính thức đang cập nhật: Bổ sung mục Lịch sử giáo viên vi phạm đạo đức đọc nguyên bản từ file Word (.docx), mục Lịch sử điểm tiếng Anh thực tế cho tài khoản người học (doanminhquan247hvb@gmail.com), tính điểm Thử thách số Mùa 3 và bộ 10 câu Word Form Lớp 9 + 12.',
  canDowngradeTo: true,
  summary:
    'Bản cập nhật K2000 (Update 1) (Bản chính thức đang cập nhật) giữ nguyên lịch hoạt động tháng 12/2026 – 01/2027 từ K2000 và bổ sung 2 phân hệ mới minh bạch: (1) Lịch sử giáo viên vi phạm đạo đức từ tệp Word gốc (tìm kiếm & lọc theo giáo viên, không chỉnh sửa điểm/nội dung gốc) và (2) Lịch sử điểm tiếng Anh thực tế của người học kèm biểu đồ tiến bộ & phân quyền giáo viên, cùng Thử thách số Mùa 3 Phần 2 và 10 câu Word Form Lớp 9 + 12.',
  changes: [
    'Đặt mã trang web: K2000 (Update 1) • Trạng thái: Bản chính thức đang cập nhật.',
    'Thêm mục Lịch sử giáo dục / giáo viên: Lịch sử giáo viên vi phạm đạo đức (tên giáo viên, ngày vi phạm, nội dung vi phạm, số điểm bị trừ) đọc trực tiếp từ file Word (.docx) gốc, giữ nguyên 100% số điểm & nội dung.',
    'Thêm mục Lịch sử điểm tiếng Anh thực tế cho tài khoản doanminhquan247hvb@gmail.com: danh sách bài kiểm tra đã làm thực tế, điểm từng bài, tự động tính điểm trung bình, ngày giờ làm bài và biểu đồ theo dõi tiến bộ.',
    'Cập nhật Thử thách số – Mùa 3 (Phần 2) kèm Máy tính điểm & Xếp hạng trực tiếp + Thêm 10 câu Word Form Lớp 9 + 12 (Global Success).',
  ],
  officialFixes: [
    'Loại bỏ dữ liệu demo khỏi thống kê điểm tiếng Anh thực tế — chỉ đọc bài kiểm tra thực sự đã lưu trong hệ thống.',
    'Khóa chỉnh sửa điểm & nội dung sau khi nhập từ file Word để bảo toàn nguyên bản tài liệu gốc.',
    'Tách riêng file phiên bản mới K2000 (Update 1) và bản cũ K1846 (BETA) vào hai thư mục độc lập trong versions/.',
  ],
  updateMechanism:
    'Phát hành K2000 (Update 1) • Phiên bản 4.0 — Bản chính thức đang cập nhật.',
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
  ],
};
