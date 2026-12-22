# Nền tảng quản lý lớp học trực tuyến – Trường THPT Nam Tiền Hải

Ứng dụng web (SPA) phục vụ công tác chủ nhiệm THPT (thí điểm 01 lớp ~40–45 học sinh, sẵn sàng mở rộng đa lớp).

## Công nghệ sử dụng
- **Frontend:** React, Vite, Tailwind CSS, React Router, Lucide React, Sonner
- **Backend / CSDL / Xác thực:** Supabase (`@supabase/supabase-js`, PostgreSQL, Auth, RLS, RPC)
- **Triển khai:** GitHub → Vercel (cấu hình SPA rewrite trong `vercel.json`)

## Chạy ở môi trường phát triển
1. Sao chép `.env.example` thành `.env.local` và điền `VITE_SUPABASE_URL` cùng `VITE_SUPABASE_PUBLISHABLE_KEY`.
2. Cài đặt thư viện:
   ```bash
   npm install
   ```
3. Khởi chạy máy chủ phát triển:
   ```bash
   npm run dev
   ```
4. Kiểm tra mã nguồn & đóng gói:
   ```bash
   npm run lint
   npm run build
   ```

## Tài liệu dự án
- [AGENTS.md](./AGENTS.md)
- [docs/PROJECT_SPEC.md](./docs/PROJECT_SPEC.md)
- [docs/DATABASE_RLS.md](./docs/DATABASE_RLS.md)
- [docs/TEST_DEPLOY.md](./docs/TEST_DEPLOY.md)
- [CHANGELOG.md](./CHANGELOG.md)
