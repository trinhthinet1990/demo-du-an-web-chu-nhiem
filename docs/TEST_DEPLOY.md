# TEST_DEPLOY.md — Kế hoạch kiểm thử, Triển khai và Sao lưu phục hồi

## 1. Tiêu chí nghiệm thu từng chức năng (Definition of Done — Giai đoạn 1)

| Phân hệ | Tiêu chí nghiệm thu bắt buộc |
|---|---|
| **1. Đăng nhập & Mã mời** | • Tài khoản Google đăng nhập mượt trên Chrome Android, Safari iOS và máy tính.<br>• Tài khoản chưa có mã mời không nhìn thấy bất kỳ dữ liệu lớp nào.<br>• Nhập đúng mã mời 1 lần → vào đúng lớp/vai trò; nhập lại mã cũ bị từ chối.<br>• GVCN thu hồi quyền thành viên → người đó mất quyền truy cập ngay lập tức. |
| **2. Hồ sơ số & Sơ đồ lớp** | • Thêm, sửa, tìm kiếm, lọc theo tổ trên danh sách 45 HS giả lập phản hồi dưới 1 giây.<br>• Chặn tạo trùng `student_code` trong cùng một lớp.<br>• Sơ đồ lớp dạng lưới hiển thị rõ hàng–cột trên điện thoại, không vỡ bố cục.<br>• Tài khoản Ban cán sự không nhìn thấy SĐT phụ huynh ở cả giao diện lẫn phản hồi mạng (Network tab). |
| **3. Nề nếp & Thi đua** | • Ban cán sự nhập sự kiện → nằm ở trạng thái `pending`, HS/PH chưa thấy.<br>• GVCN bấm Duyệt → điểm cá nhân và điểm trung bình tổ cập nhật đúng ngay lập tức.<br>• Đổi điểm mặc định của tiêu chí **không làm thay đổi** điểm các sự kiện cũ.<br>• Sau khi GVCN khóa tuần, Ban cán sự không thể thêm/sửa sự kiện tuần đó.<br>• GVCN điều chỉnh sau chốt bắt buộc nhập lý do và sinh bản ghi chuẩn trong `audit_logs`.<br>• Chế độ trình chiếu Sinh hoạt lớp ẩn hoàn toàn tên cá nhân vi phạm. |
| **4. Bảng tin & Xác nhận** | • Thông báo chỉ gắn `'parent'` không xuất hiện ở tài khoản học sinh.<br>• Bấm đúp nút "Xác nhận" khi mạng chậm không tạo bản ghi trùng.<br>• Tab "Đã xác nhận / Chưa xác nhận" khớp 100% với danh sách lớp. |

---

## 2. Kịch bản kiểm thử xâm nhập bảo mật RLS (6 tình huống bắt buộc)

Chuẩn bị **6 tài khoản thử nghiệm** (GVCN lớp A, Cán sự lớp A, Tổ trưởng Tổ 1 lớp A, Học sinh 1 lớp A, Phụ huynh của HS 1 lớp A, và Người ngoài lớp A) trên **100% dữ liệu giả lập**:

| Mã Test | Kịch bản kiểm thử | Cách thực hiện | Kết quả mong đợi |
|---|---|---|---|
| `SEC-01` | Phụ huynh A cố đọc dữ liệu con Phụ huynh B | Dùng token của PH A gọi truy vấn trực tiếp `students` và `conduct_events` với `student_id` của HS B. | Trả về `[]` (0 dòng), không lộ thông tin. |
| `SEC-02` | Học sinh A cố đọc hồ sơ / lỗi vi phạm của Học sinh B | Dùng token của HS A truy vấn `students` và `conduct_events` của HS B. | Trả về `[]` (0 dòng). |
| `SEC-03` | Tổ trưởng Tổ 1 cố xem hoặc nhập điểm cho HS Tổ 2 | Dùng token Tổ trưởng Tổ 1 gửi `INSERT` và `SELECT` trên `conduct_events` với HS thuộc Tổ 2. | `SELECT` trả về rỗng; `INSERT` báo lỗi từ chối quyền RLS (`42501`). |
| `SEC-04` | Ban cán sự cố sửa/xóa sự kiện đã duyệt hoặc thuộc tuần đã khóa | Gửi `UPDATE`/`DELETE` từ tài khoản Cán sự lên sự kiện `approved` hoặc tuần `locked`. | Bị PostgreSQL từ chối, dữ liệu giữ nguyên. |
| `SEC-05` | Người chưa đăng nhập gọi thẳng API Supabase | Gọi REST API chỉ kèm Publishable Key (không có JWT user) vào tất cả 13 bảng. | Tất cả bảng trả về rỗng hoặc lỗi quyền. |
| `SEC-06` | Người đã đăng nhập lớp khác gọi API vào lớp 11A1 | Dùng tài khoản Người ngoài lớp A truy vấn mọi bảng với `class_id` của lớp A. | Không đọc/ghi được bất kỳ dòng nào. |

---

## 3. Kiểm thử trải nghiệm thực tế và độ bền hệ thống
- **Kiểm thử trình duyệt nhúng trong Zalo (Rất quan trọng):** Gửi link Vercel vào nhóm Zalo thử nghiệm, bấm mở trực tiếp trên điện thoại Android và iPhone. Lưu ý kiểm tra nút **Đăng nhập Google** vì Google thường chặn OAuth bên trong trình duyệt nhúng (WebView) của Zalo → Nếu bị chặn, hiển thị hướng dẫn 1 dòng rõ ràng: *"Vui lòng bấm dấu ba chấm góc trên và chọn Mở bằng trình duyệt (Chrome/Safari) để đăng nhập"*.
- **Kiểm thử màn hình nhỏ:** Kiểm tra mọi màn hình ở độ rộng `360px` và `390px` (không bị tràn ngang, chữ không bị cắt).
- **Kiểm thử mạng chậm 3G & tải lại trang:** Bật giả lập *Slow 3G* trên Chrome DevTools, kiểm tra nút lưu bị vô hiệu hóa (`disabled`) khi đang gửi để chống gửi trùng; bấm tải lại trang (F5) tại các đường dẫn con như `/conduct/review`, `/announcements` đảm bảo không gặp lỗi `404 Not Found`.

---

## 4. Quy trình triển khai (GitHub → Vercel → Supabase)

### 4.1. Cấu hình bắt buộc cho SPA trên Vercel
Tạo tệp `vercel.json` tại thư mục gốc dự án để mọi đường dẫn con đều điều hướng về `index.html`:
```json
{
  "rewrites": [
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
```

### 4.2. Biến môi trường cấu hình trên Vercel Dashboard
Chỉ nhập đúng 2 biến sau (nhập trên giao diện *Vercel Project Settings → Environment Variables*, không đưa vào GitHub):
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

### 4.3. Quản lý môi trường thử nghiệm & chính thức
- Nhánh `main` trên GitHub gắn với môi trường chính thức (Production) trên Vercel.
- Khi phát triển tính năng mới hoặc thử nghiệm lớn, tạo nhánh phụ (ví dụ `feature/conduct-module`) để Vercel tự sinh đường link **Preview** kiểm thử trước khi gộp vào `main`.
- Nếu bản cập nhật mới phát sinh lỗi nghiêm trọng, sử dụng tính năng **Instant Rollback** trên Vercel Dashboard để quay về bản triển khai ổn định liền trước trong vòng 1 phút.

### 4.4. Giám sát giới hạn gói miễn phí
*(Xác minh lại điều khoản & giá chính thức trên trang Supabase Pricing và Vercel Terms tại thời điểm triển khai)*
- **Supabase Free tự tạm dừng sau 7 ngày không hoạt động:** Đặt lịch nhắc truy cập ứng dụng (hoặc mở Dashboard) sau các kỳ nghỉ lễ dài (Tết, nghỉ hè); nếu bị pause, bấm *Restore project* trên Supabase Dashboard.
- **Giới hạn dự án Supabase Free:** Kiểm tra số dự án đang chạy (thông thường tối đa 2 dự án hoạt động mỗi tài khoản) trước khi khởi tạo.
- **Điều khoản Vercel Hobby:** Chỉ sử dụng cho thí điểm cá nhân/SKKN phi thương mại; nếu mở rộng thành hệ thống chính thức cấp trường cần cân nhắc Cloudflare Pages hoặc nâng cấp gói phù hợp.

---

## 5. Quy trình Sao lưu và Phục hồi dữ liệu (Backup & Restore SOP)
Vì gói Supabase Free **không có sao lưu tự động hằng ngày**, dự án áp dụng quy trình sao lưu chủ động 2 lớp:

1. **Sao lưu hằng tuần (GVCN tự thao tác — 1 phút):**
   - Sau khi bấm *Chốt tuần* vào cuối tuần, bấm nút **"Xuất bản sao lưu tuần (CSV/JSON)"** trong màn hình Quản lý lớp.
   - Tệp CSV phải kèm mã đánh dấu UTF-8 BOM (`\uFEFF`) để mở bằng Excel tiếng Việt không bị lỗi phông chữ.
   - Lưu tệp vào thư mục Google Drive cá nhân có bảo mật xác thực 2 bước (đặt tên theo mẫu `backup_11A1_tuan12_2026-12-19.json`).
2. **Sao lưu hằng tháng (Cấu trúc + Toàn bộ dữ liệu SQL):**
   - Dùng công cụ xuất SQL của Supabase (hoặc `pg_dump` / Supabase CLI) tải bản sao lưu cơ sở dữ liệu đầy đủ về máy tính và Drive riêng tư.
3. **Diễn tập phục hồi (Bắt buộc thực hiện ở Mốc 5):**
   - Kiểm tra mở tệp CSV xuất ra trên Excel/Google Sheets xem có đủ cột và đúng tiếng Việt không.
   - Thử nạp lại dữ liệu giả lập từ tệp SQL backup lên một schema/project thử nghiệm để xác nhận bản sao lưu thực sự dùng được khi cần khôi phục.