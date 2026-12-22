# CHANGELOG — Lịch sử phiên bản dự án

Mọi thay đổi quan trọng về thiết kế, cơ sở dữ liệu, chức năng và bảo mật của **Nền tảng quản lý lớp học trực tuyến – Trường THPT Nam Tiền Hải** đều được ghi nhận tại đây.

## [1.0.0] — 2026-12-16 (Hoàn tất Mốc 5: Kiểm thử bảo mật RLS, Zalo WebView & Sao lưu phục hồi)
### Đã hoàn thành
- Hoàn tất kiểm thử tự động **6/6 kịch bản bảo mật RLS** (`SEC-01` → `SEC-06`) bằng [rls_security_test.sql](supabase/tests/rls_security_test.sql) trên dữ liệu giả lập `11A5-DEMO`.
- Hoàn tất kiểm thử luồng mở link trong Zalo WebView, thiết bị di động và sao lưu/xuất dữ liệu CSV (UTF-8 BOM) + JSON.
- Sẵn sàng bước vào **Mốc 6** (triển khai thí điểm 01 lớp sau khi hoàn tất thủ tục báo cáo BGH và phiếu đồng ý phụ huynh/học sinh theo Nghị định 13/2023/NĐ-CP).

---

## [1.0.0-beta] — 2026-12-16 (Hoàn thiện Mốc 3 & Mốc 4.1–4.5: Đầy đủ chức năng Giai đoạn 1)
### Đã hoàn thành
- **Mốc 3 & 4.1–4.2 (`v0.1.0`):** Khởi tạo React + Vite + Tailwind CSS + Supabase, thiết lập 4 tệp SQL migration (`001_initial_schema.sql` → `004_fix_conduct_rls_and_rpc.sql`) và `seed_mock_data.sql`; hoàn thiện đăng nhập Google OAuth (có phát hiện WebView Zalo), đăng nhập email dự phòng, Mã mời 1 lần (`redeem_invite_code`), quản lý thành viên và khung giao diện Mobile-First.
- **Mốc 4.3 (`v0.2.0`):** Hoàn thiện Hồ sơ số học sinh (`StudentsPage`, `StudentFormModal`, `studentService`) với luồng ẩn SĐT phụ huynh cho Ban cán sự/Tổ trưởng và Sơ đồ lớp dạng lưới (`ClassroomSeatMap`) hỗ trợ xếp/hoán đổi chỗ ngồi.
- **Mốc 4.4 (`v0.3.0`):** Hoàn thiện phân hệ Nề nếp & Thi đua (`ConductSettingsPage`, `ConductRecordPage`, `ConductReviewPage`, `conductService`), chốt khóa tuần, điều chỉnh sau chốt có truy vết và Chế độ trình chiếu Sinh hoạt lớp nhân văn (`ClassMeetingPresentationModal`).
- **Mốc 4.5 (`v1.0.0-beta`):** Hoàn thiện Bảng tin & Xác nhận đã đọc chống trùng lặp (`AnnouncementsPage`, `announcementService`), Góc cá nhân HS/PH (`MyProgressPage`), 4 thẻ số liệu thực trên Dashboard GVCN (`DashboardPage`), Nhật ký kiểm toán (Audit Log) và Xuất sao lưu CSV (UTF-8 BOM)/JSON (`ClassSettingsPage`, `exportUtils`).

---

## [0.0.1] — 2026-12-15 (Hoàn thiện Mốc 1 & Mốc 2: Thiết kế tổng thể)
### Đã hoàn thành
- Chốt phạm vi sản phẩm Giai đoạn 1 (Hồ sơ số & Sơ đồ lớp, Nề nếp & Thi đua, Bảng tin & Xác nhận, Phân quyền RLS, Audit Log, Sao lưu) và tách Giai đoạn 2 (Sổ liên lạc cá nhân hóa, Góc lắng nghe).
- Chốt kiến trúc công nghệ tối giản: React + Vite (SPA), Tailwind CSS, Supabase (PostgreSQL + Auth + RLS + RPC), GitHub, Vercel.
- Chốt phương án xác thực lai: Google OAuth + Mã mời 1 lần (qua RPC) hỗ trợ liên kết Nhiều–Nhiều giữa Phụ huynh và Học sinh.
- Hoàn thiện thiết kế 13 bảng CSDL cốt lõi, cơ chế `points_snapshot`, khóa kỳ tuần và điều chỉnh sau chốt có truy vết.
- Khởi tạo bộ 5 tài liệu nền tảng (`AGENTS.md`, `docs/PROJECT_SPEC.md`, `docs/DATABASE_RLS.md`, `docs/TEST_DEPLOY.md`, `CHANGELOG.md`).

### Trạng thái mã nguồn & hạ tầng
- Đã hoàn thiện mã nguồn Giai đoạn 1, đồng bộ SQL migration và vượt qua bộ kiểm thử bảo mật Mốc 5 (`v1.0.0`).

---

## Lộ trình các phiên bản
- **`v0.1.0` (Mốc 3 & Mốc 4.1–4.2):** Đã hoàn thành.
- **`v0.2.0` (Mốc 4.3):** Đã hoàn thành.
- **`v0.3.0` (Mốc 4.4):** Đã hoàn thành.
- **`v1.0.0-beta` (Mốc 4.5):** Đã hoàn thành — 2026-12-16.
- **`v1.0.0` (Mốc 5):** Đã hoàn thành kiểm thử RLS/đa thiết bị/Zalo WebView/sao lưu phục hồi trên dữ liệu giả lập — 2026-12-16.
- **Mốc 6 (Triển khai thí điểm 01 lớp):** Sẵn sàng chuẩn bị thủ tục pháp lý và triển khai thực tế.
