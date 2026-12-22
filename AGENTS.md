# AGENTS.md — Quy tắc làm việc bắt buộc cho AI & Cộng tác viên

Tệp này định nghĩa các nguyên tắc kỹ thuật, bảo mật và quy trình phát triển bắt buộc cho dự án **Nền tảng quản lý lớp học trực tuyến – Trường THPT Nam Tiền Hải**. Mọi phiên làm việc AI trên Antigravity phải đọc kỹ tệp này và 3 tệp trong `docs/` trước khi viết hoặc sửa bất kỳ dòng mã nào.

## 1. Bản chất và mục tiêu dự án
- Đây là sản phẩm phục vụ **Sáng kiến kinh nghiệm (SKKN) giáo dục** cho công tác chủ nhiệm THPT (thí điểm 1 lớp ~40–45 học sinh, sẵn sàng mở rộng nhiều lớp).
- **Không** xây dựng phần mềm thương mại, **không** trùng lặp chức năng của SMAS/vnEdu (điểm số chính thức, học bạ), **không** nhồi nhét tính năng chỉ để đẹp giao diện.
- Chủ dự án là giáo viên không chuyên lập trình: mọi giải thích, hướng dẫn thao tác và mã nguồn phải rõ ràng, đơn giản, ổn định và dễ bảo trì.

## 2. Bộ công nghệ cố định (Tech Stack Lock)
- **Frontend:** React + Vite (SPA), Tailwind CSS, Lucide React, React Router, `@supabase/supabase-js`.
- **Thư viện bổ sung được duyệt:** `sonner` (hoặc `react-hot-toast`) cho thông báo trạng thái.
- **Cấm tự ý cài đặt:** Next.js, Redux, các thư viện biểu đồ nặng hoặc framework backend riêng trừ khi được chủ dự án phê duyệt bằng văn bản sau khi giải thích rõ lợi ích và độ phức tạp.
- **Backend / Database / Auth:** Supabase (PostgreSQL, Auth, RLS, RPC).
- **Triển khai:** GitHub → Vercel (gói Hobby cho thử nghiệm SKKN, có cấu hình SPA rewrite trong `vercel.json`).

## 3. Quy tắc tổ chức mã nguồn
Tuân thủ cấu trúc thư mục tách biệt trách nhiệm. **Cấm dồn toàn bộ logic vào `App.jsx` hoặc một tệp lớn.**

```text
src/
├── components/   # Thành phần giao diện tái sử dụng (Button, Modal, Card, Badge...)
├── pages/        # Màn hình chức năng theo từng phân hệ
├── layouts/      # Khung giao diện (Mobile Bottom Nav + Desktop Sidebar theo vai trò)
├── services/     # Toàn bộ lệnh gọi API/RPC tới Supabase (tách theo nghiệp vụ)
├── hooks/        # Custom React hooks
├── context/      # AuthContext & ClassContext (chỉ giữ trạng thái thiết yếu)
├── lib/          # Khởi tạo Supabase client và cấu hình dùng chung
├── utils/        # Hàm tính toán, định dạng ngày tháng, xuất CSV/JSON
└── config/       # Hằng số, nhãn tiếng Việt, ánh xạ trạng thái
supabase/
└── migrations/   # Lưu tuần tự mọi tệp SQL thay đổi CSDL (001_..., 002_...)
```

## 4. Quy tắc bảo mật tuyệt đối (Hard Security Rules)
1. **Khóa bí mật & Biến môi trường:**
   - Frontend chỉ được phép dùng `VITE_SUPABASE_URL` và `VITE_SUPABASE_PUBLISHABLE_KEY` (hoặc `anon key` tương đương).
   - **TUYỆT ĐỐI CẤM** đặt `Secret Key` (`service_role`) vào mã nguồn frontend, tệp `.env` có tiền tố `VITE_`, hoặc đẩy lên GitHub.
   - Tệp `.env` và `.env.local` bắt buộc nằm trong `.gitignore`.
   - Không bao giờ yêu cầu người dùng dán mật khẩu, Secret Key hoặc thông tin xác thực nhạy cảm vào khung chat.
2. **Bảo mật cấp cơ sở dữ liệu (RLS):**
   - Mọi bảng dữ liệu nghiệp vụ đều bắt buộc bật `ENABLE ROW LEVEL SECURITY`.
   - Không dựa vào việc ẩn nút trên giao diện làm cơ chế bảo mật.
   - Mọi thao tác cấp vai trò hoặc đổi mã mời phải đi qua hàm PostgreSQL (RPC) có kiểm tra chặt chẽ, không cho người dùng tự ghi vào `class_memberships` hay `student_guardians`.
3. **Bảo vệ dữ liệu học sinh:**
   - Môi trường phát triển và kiểm thử **chỉ sử dụng 100% dữ liệu giả lập**.
   - Không lưu thông tin sức khỏe nhạy cảm, hoàn cảnh gia đình chi tiết hay đời tư không phục vụ mục tiêu chủ nhiệm.

## 5. Quy tắc thao tác trên Supabase, Git và Vercel
- **Cơ sở dữ liệu:** Mọi thay đổi bảng, cột, view, RPC hoặc chính sách RLS đều phải lưu thành tệp SQL mới trong `supabase/migrations/`. Nếu thao tác qua Dashboard, phải đồng bộ ngay về tệp migration tương ứng.
- **Hành động có rủi ro cao:** Trước khi xóa bảng, xóa dữ liệu, thay đổi cấu trúc cột đang có dữ liệu, đổi khóa bảo mật hoặc đẩy bản cập nhật ảnh hưởng diện rộng, AI **phải dừng lại, nêu rõ rủi ro và chờ chủ dự án xác nhận**.
- **Quản lý phiên bản Git:** Làm xong và kiểm thử đạt từng chức năng mới commit; không viết đè toàn bộ dự án làm hỏng các chức năng đã ổn định.
- **Không bịa kết quả kiểm thử:** Tuyệt đối không tuyên bố "đã test thành công" hoặc "build không lỗi" nếu chưa thực sự chạy kiểm tra.
- **Cập nhật tài liệu:** Sau mỗi mốc hoàn thành, cập nhật `CHANGELOG.md` và đồng bộ `docs/` nếu có thay đổi thiết kế.

## 6. Giao diện & Ngôn ngữ
- 100% giao diện hiển thị bằng **tiếng Việt tự nhiên, chuẩn sư phạm**, không để lọt thông báo lỗi kỹ thuật tiếng Anh thô cho phụ huynh/học sinh.
- Thiết kế **Mobile-First** (tối ưu màn hình 360px–390px và trình duyệt mở trực tiếp từ Zalo), nút bấm đủ lớn để thao tác một tay.