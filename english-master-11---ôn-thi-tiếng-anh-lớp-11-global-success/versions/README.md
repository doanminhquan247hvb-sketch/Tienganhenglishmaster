# Kho Quản Lý Tách Riêng Phiên Bản (K1846 BETA & K2000 Update 1)

Để tránh lỗi mất dữ liệu hoặc trộn lẫn khi chỉnh sửa & đẩy code lên GitHub, hai mốc phiên bản được tách thành **2 thư mục độc lập**:

1. **`versions/K1846-BETA/`** — Phiên bản cũ **`K1846 (BETA · 3.7)`**
   - `K1846-BETA.release.ts`
   - `K1846-BETA.json`
   - `README.md`

2. **`versions/K2000-Update-1/`** — Phiên bản mới **`K2000 (Update 1 · 4.0)`** (*Bản chính thức đang cập nhật*)
   - `K2000-Update-1.release.ts`
   - `K2000-Update-1.json`
   - `README.md`

> File trung tâm `src/data/updateReleases.ts` **import trực tiếp** hai tệp `.release.ts` trên nên mọi thay đổi ở `K2000 (Update 1)` hoàn toàn không làm hỏng hay mất cấu hình của `K1846 (BETA)`.

---

## Cách đăng lên GitHub nhanh nhất từ AI Studio

### Cách 1: Đăng trực tiếp ngay trên thanh công cụ AI Studio (Khuyên dùng)
1. Ở góc trên bên phải màn hình Code (cùng hàng với nút `<> Code`), bấm nút **`Export ⌄`**.
2. Chọn **`Save to GitHub`** (hoặc **Push to GitHub**).
3. Đăng nhập tài khoản GitHub của bạn, đặt tên repository (ví dụ `english-master-pro-k2000`) rồi bấm xác nhận để đẩy toàn bộ mã nguồn (bao gồm sẵn 2 thư mục `versions/K1846-BETA/` và `versions/K2000-Update-1/`) lên GitHub.

### Cách 2: Tạo Tag/Branch riêng cho 2 phiên bản nếu bạn tải ZIP về máy (`Export ⌄ -> Download app`)
```bash
git init
git add .
git commit -m "Release K2000 (Update 1) - tach rieng versions/K1846-BETA va versions/K2000-Update-1"
git tag -a v3.7-K1846-BETA -m "Luu tru ban cu K1846 (BETA)"
git tag -a v4.0-K2000-Update-1 -m "Phat hanh ban moi K2000 (Update 1)"
git branch -M main
git remote add origin https://github.com/<ten-tai-khoan>/<ten-repo>.git
git push -u origin main --tags
```
