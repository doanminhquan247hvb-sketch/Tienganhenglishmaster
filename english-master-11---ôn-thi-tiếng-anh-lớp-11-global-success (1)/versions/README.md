# Kho Quản Lý Tách Riêng Phiên Bản (K1846 BETA, K2000 Update 1 & K2000 Update 2)

Để tránh lỗi mất dữ liệu hoặc trộn lẫn khi chỉnh sửa & đẩy code lên GitHub, các mốc phiên bản chính được tách thành **các thư mục độc lập**:

1. **`versions/K1846-BETA/`** — Phiên bản cũ **`K1846 (BETA · 3.7)`**
   - `K1846-BETA.release.ts`
   - `K1846-BETA.json`
   - `README.md`

2. **`versions/K2000-Update-1/`** — Phiên bản trước **`K2000 (Update 1 · 4.0)`**
   - `K2000-Update-1.release.ts`
   - `K2000-Update-1.json`
   - `README.md`

3. **`versions/K2000-Update-2/`** — Phiên bản mới nhất **`K2000 (Update 2 · 4.0)`** (*Bản chính thức đang cập nhật*)
   - `K2000-Update-2.release.ts`
   - `K2000-Update-2.json`
   - `README.md`

> File trung tâm `src/data/updateReleases.ts` **import trực tiếp** các tệp `.release.ts` trên nên mọi thay đổi ở `K2000 (Update 2)` hoàn toàn không làm hỏng hay mất cấu hình của `K2000 (Update 1)` hay `K1846 (BETA)`.

---

## Cách đăng lên GitHub nhanh nhất từ AI Studio

```bash
git init
git add .
git commit -m "Release K2000 (Update 2) - tach rieng versions/K1846-BETA, versions/K2000-Update-1 va versions/K2000-Update-2"
git tag -a v3.7-K1846-BETA -m "Luu tru ban cu K1846 (BETA)"
git tag -a v4.0-K2000-Update-1 -m "Luu tru K2000 (Update 1)"
git tag -a v4.0-K2000-Update-2 -m "Phat hanh ban moi K2000 (Update 2)"
git branch -M main
git remote add origin https://github.com/<ten-tai-khoan>/<ten-repo>.git
git push -u origin main --tags
```

---

## Chia phần build K riêng biệt (`dist-k/`)

Mỗi phiên bản K lớn có thể build ra thư mục riêng mà không đè lên bản khác:

- Build tất cả các phần K một lúc: `npm run build:k` (xuất ra `dist-k/K1846-BETA/`, `dist-k/K1999.5678-RTM/`, `dist-k/K2000-Official/`, `dist-k/K2000-Update-1/`, `dist-k/K2000-Update-2/`)
- Build lẻ từng phần K:
  - `npm run build:k1846`
  - `npm run build:k1999`
  - `npm run build:k2000`
  - `npm run build:k2000-u1`
  - `npm run build:k2000-u2`

---

## Sửa lỗi `The specified Root Directory "english-master-11---..." does not exist` khi deploy Vercel

Lỗi này xảy ra do trong **Vercel → Project Settings → Build and Deployment → Root Directory** đang điền nhầm tên file ZIP tải từ AI Studio (`english-master-11---ôn-thi-tiếng-anh-lớp-11-global-success (4)`) thay vì thư mục gốc repository.

**Cách khắc phục:**
1. Mở **Vercel Dashboard → Project → Settings → Build and Deployment → Root Directory**.
2. Bấm **Edit**, xóa trống ô Root Directory (hoặc chọn `.` ở gốc repo nơi có `package.json` và `vercel.json`), bấm **Save**.
3. Quay lại tab **Deployments** và bấm **Redeploy** (Build Command: `npm run build`, Output Directory: `dist`).

