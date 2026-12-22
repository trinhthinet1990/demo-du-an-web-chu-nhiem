# PROJECT_SPEC.md — Đặc tả nghiệp vụ, giao diện và minh chứng SKKN

## 1. Thông tin chung
- **Tên đề tài SKKN:** Xây dựng nền tảng quản lý lớp học trực tuyến nhằm nâng cao hiệu quả công tác chủ nhiệm tại Trường THPT Nam Tiền Hải.
- **Quy mô thí điểm:** 01 lớp THPT (40–45 học sinh), kiến trúc sẵn sàng mở rộng cho nhiều lớp và nhiều GVCN.
- **Ba mục tiêu cốt lõi:**
  1. **Nâng cao hiệu quả quản lý lớp học:** Tập trung hồ sơ, nề nếp, thi đua, thông báo; giảm gánh nặng cộng trừ thủ công cuối tuần cho GVCN.
  2. **Phát huy năng lực tự quản của học sinh:** Ban cán sự trực tiếp cập nhật sự kiện nề nếp/thành tích theo phạm vi được phân quyền; GVCN giữ vai trò giám sát, kiểm duyệt và giáo dục.
  3. **Tăng cường phối hợp gia đình – nhà trường:** Phụ huynh tiếp nhận thông báo tập trung, xác nhận đã đọc rõ ràng và theo dõi tiến bộ của riêng con mình.
- **Nguyên tắc phối hợp công cụ hiện có:** Không thay thế SMAS (quản lý điểm/học bạ chính thức), không thay thế Zalo (vẫn dùng Zalo để gửi nhanh đường link thông báo quan trọng), sử dụng Google Forms cho khảo sát SKKN.

---

## 2. Phạm vi sản phẩm và phân loại ưu tiên

| Hạng mục | Phân loại | Giai đoạn |
|---|---|---|
| Hồ sơ số học sinh (tìm kiếm, lọc tổ, SĐT liên hệ PH cơ bản) | **Bắt buộc** | Giai đoạn 1 |
| Sơ đồ lớp dạng lưới tĩnh (hàng–cột, chưa kéo–thả phức tạp) | **Nên có** | Giai đoạn 1 |
| Cấu hình tiêu chí thi đua & Ghi nhận sự kiện nề nếp/thành tích | **Bắt buộc** | Giai đoạn 1 |
| Luồng kiểm duyệt của GVCN, khóa kỳ tuần & điều chỉnh sau chốt | **Bắt buộc** | Giai đoạn 1 |
| Tổng hợp điểm tự động & Chế độ trình chiếu Sinh hoạt lớp nhân văn | **Bắt buộc** | Giai đoạn 1 |
| Bảng tin lớp học theo đối tượng & Ghi nhận xác nhận đã đọc | **Bắt buộc** | Giai đoạn 1 |
| Phân quyền đa vai trò, Mã mời 1 lần & Bảo mật Supabase RLS | **Bắt buộc** | Giai đoạn 1 |
| Nhật ký thao tác trọng yếu (Audit Log) & Xuất sao lưu CSV/JSON | **Nên có** | Giai đoạn 1 |
| Sổ liên lạc cá nhân hóa (nhận xét định kỳ riêng từng học sinh) | **Có thể phát triển sau** | Giai đoạn 2 |
| Góc lắng nghe và tư vấn riêng tư (chỉ mở khi đủ quy trình bảo mật) | **Có thể phát triển sau** | Giai đoạn 2 |
| Lưu tệp đính kèm trên Supabase Storage (Private Bucket) | **Có thể phát triển sau** | Giai đoạn 2 |
| Quản lý điểm số/học bạ, nhắn tin chat thay Zalo, gửi SMS OTP, App di động riêng, PWA, AI chatbot tích hợp | **Không nên triển khai** | Loại trừ |

---

## 3. Vai trò người dùng và cơ chế đăng nhập

### 3.1. Bốn nhóm người dùng (5 mã vai trò kỹ thuật)
1. **GVCN (`homeroom_teacher`):** Toàn quyền quản trị trong lớp phụ trách; cấu hình tiêu chí; duyệt/từ chối/chốt tuần; đăng thông báo; cấp & thu hồi mã mời; xem nhật ký kiểm toán; xuất sao lưu.
2. **Ban cán sự lớp (`class_officer`):** Ghi nhận sự kiện nề nếp/thành tích cho toàn lớp; sửa/xóa bản ghi do mình tạo khi còn trạng thái `pending` và tuần chưa khóa; xem danh sách tên học sinh (ẩn SĐT phụ huynh).
3. **Tổ trưởng (`group_leader`):** Quyền tương tự `class_officer` nhưng bị khóa phạm vi dữ liệu **chỉ trong tổ được giao (`group_id`)**.
4. **Học sinh (`student`):** Xem & xác nhận thông báo dành cho học sinh; xem điểm tiến bộ và sự kiện đã duyệt của bản thân; xem bảng điểm chung của các tổ (không thấy lỗi cá nhân bạn khác).
5. **Phụ huynh / Người giám hộ (`parent`):** Xem & xác nhận thông báo dành cho phụ huynh; xem chuyên cần và sự kiện đã duyệt của riêng con mình (hỗ trợ 1 phụ huynh liên kết nhiều con và 1 học sinh có nhiều người giám hộ).

### 3.2. Thiết kế đăng nhập tối ưu: Google OAuth + Mã mời 1 lần
- **Phương thức đăng nhập ưu tiên:** Đăng nhập bằng tài khoản **Google (Google OAuth)** để đạt trải nghiệm 1 chạm trên điện thoại, tránh quên mật khẩu và tránh chạm giới hạn gửi email SMTP của Supabase Free.
- **Phương thức dự phòng:** Đăng nhập bằng Email + Mật khẩu cho số ít phụ huynh không có tài khoản Google (chỉ kích hoạt khi cần và hướng dẫn đăng nhập 1 lần tại buổi họp phụ huynh). Không dùng SMS OTP.
- **Chống truy cập trái phép & Liên kết phụ huynh:**
  - Người dùng mới đăng nhập lần đầu ở trạng thái chờ, không thấy dữ liệu lớp nào.
  - GVCN tạo **Mã mời 1 lần** (chuỗi ngẫu nhiên 8–10 ký tự khó đoán, tự hết hạn sau 7 ngày) gắn sẵn `class_id`, `role`, và `group_id` hoặc `student_id`.
  - Người dùng nhập mã → Hàm RPC `redeem_invite_code` xác thực, gán quyền và vô hiệu hóa mã ngay lập tức.
- **Lộ trình cấp tài khoản thí điểm:**
  - *Tuần 1–2:* Triển khai đăng nhập cho **GVCN** và **Ban cán sự** để ổn định luồng chấm thi đua.
  - *Từ tuần 3:* Phát phiếu in kèm mã QR đường link và Mã mời cá nhân riêng cho từng gia đình và học sinh (tuyệt đối không gửi mã cá nhân lên nhóm chat chung).

---

## 4. Danh sách 9 màn hình cốt lõi (Giai đoạn 1)

| STT | Đường dẫn dự kiến | Tên màn hình | Đối tượng | Chức năng chính |
|---|---|---|---|---|
| 1 | `/login`, `/join` | Đăng nhập & Nhập mã mời | Tất cả | Nút đăng nhập Google, ô nhập mã mời tham gia lớp. |
| 2 | `/dashboard` | Tổng quan GVCN | GVCN | 4 thẻ số liệu nhanh (Sĩ số, Chờ duyệt, Thông báo đang mở, Tỷ lệ xác nhận), danh sách việc cần xử lý ngay, lối tắt nhanh. |
| 3 | `/students` | Hồ sơ số & Sơ đồ lớp | GVCN, Ban cán sự | Tìm kiếm, lọc tổ, thêm/sửa HS (GVCN), gọi nhanh SĐT PH trên mobile (GVCN), tab xem Sơ đồ chỗ ngồi dạng lưới. |
| 4 | `/conduct/settings` | Tiêu chí & Kỳ tuần | GVCN | Tạo/sửa/bật-tắt tiêu chí cộng–trừ điểm; mở tuần học mới; chốt/khóa kỳ tuần. |
| 5 | `/conduct/record` | Ghi nhận nhanh | GVCN, Ban cán sự | Biểu mẫu tối giản 3 chạm trên điện thoại: Chọn HS → Chọn tiêu chí → Gửi. Tab xem lịch sử đã gửi & trạng thái duyệt. |
| 6 | `/conduct/review` | Kiểm duyệt & Tổng hợp | GVCN | Duyệt/Từ chối/Điều chỉnh sự kiện chờ duyệt; bảng điểm tự động theo Tổ & Cá nhân; nút bật **Chế độ trình chiếu Sinh hoạt lớp**. |
| 7 | `/announcements` | Bảng tin & Xác nhận | Tất cả | Danh sách thông báo theo vai trò; nút lớn **"Tôi đã đọc và xác nhận"**; GVCN lọc danh sách *Đã xác nhận* / *Chưa xác nhận*. |
| 8 | `/my-progress` | Góc cá nhân HS / Phụ huynh | Học sinh, Phụ huynh | Phụ huynh chọn con (nếu nhiều con); xem lịch sử nề nếp/thành tích đã duyệt theo tuần; theo dõi tiến bộ cá nhân. |
| 9 | `/settings/class` | Thành viên, Mã mời & Sao lưu | GVCN | Quản lý danh sách tài khoản, thu hồi quyền, tạo & sao chép Mã mời, xem Nhật ký thao tác (Audit Log), nút xuất sao lưu CSV/JSON. |

### Quy chuẩn Chế độ trình chiếu Sinh hoạt lớp (Nguyên tắc nhân văn)
- Khi chiếu lên màn hình chung của lớp, hệ thống **chỉ hiển thị**: Bảng điểm xếp hạng các Tổ, danh sách Tập thể/Cá nhân có điểm cộng hoặc tiến bộ nổi bật, và thống kê nhóm tiêu chí toàn lớp (ví dụ: tổng lượt đi muộn giảm so với tuần trước).
- **Tuyệt đối ẩn** tên học sinh vi phạm và mọi nhận xét riêng tư trên màn hình trình chiếu chung.

---

## 5. Quy trình nghiệp vụ gắn với nhịp sinh hoạt lớp
1. **Đầu tuần (Sáng Thứ Hai — 3 phút):** GVCN mở tuần thi đua mới, đăng Kế hoạch tuần trên Bảng tin và gửi đường link vào nhóm Zalo lớp/phụ huynh để nhắc xác nhận.
2. **Trong tuần (Thứ Hai – Thứ Sáu — 2 phút/ngày):** Ban cán sự/Tổ trưởng chỉ ghi nhận các sự kiện phát sinh (thành tích cộng điểm hoặc vi phạm nề nếp), không phải điểm danh toàn lớp mỗi ngày. Mọi sự kiện mới ở trạng thái `pending` (chưa hiển thị tới PH/HS).
3. **Cuối tuần (Tối Thứ Sáu / Sáng Thứ Bảy — 5–10 phút):** GVCN kiểm duyệt nhanh các bản ghi `pending`, hệ thống tự tổng hợp điểm Tổ và cá nhân, GVCN bấm **Chốt tuần** và xuất bản sao lưu CSV tuần.
4. **Tiết Sinh hoạt lớp (Thứ Bảy):** GVCN mở Chế độ trình chiếu Sinh hoạt lớp để biểu dương tập thể, ghi nhận tiến bộ và rút kinh nghiệm chung.
5. **Cuối tháng:** GVCN tổng hợp tiến bộ tháng để trao đổi riêng với phụ huynh cần phối hợp (và làm nền tảng cho Sổ liên lạc cá nhân hóa ở GĐ 2).

---

## 6. Kế hoạch đo lường và chứng minh hiệu quả SKKN

### 6.1. Bộ 6 chỉ số đánh giá trước – sau
| Chỉ số | Nguồn đo lường khách quan (Hệ thống) | Nguồn đánh giá chủ quan (Khảo sát/Ghi chép) |
|---|---|---|
| 1. Thời gian GVCN tổng hợp thi đua/tuần | Thời gian xử lý duyệt & chốt tuần trên hệ thống | Ghi chép thực tế 3 tuần trước áp dụng (sổ/Excel) |
| 2. Tỷ lệ phụ huynh xác nhận thông báo đúng hạn | Bảng `announcement_acknowledgements` so với `due_at` | Thống kê tương tác nhóm Zalo trước áp dụng |
| 3. Mức độ tự quản của Ban cán sự | Tần suất cập nhật tuần & tỷ lệ bản ghi đạt duyệt | Phiếu khảo sát Google Forms cho Ban cán sự |
| 4. Mức độ phối hợp GVCN – Phụ huynh | Tần suất phụ huynh xem & xác nhận qua các tuần | Khảo sát Google Forms phụ huynh (thang Likert 5 mức) |
| 5. Mức độ hài lòng của học sinh | Lượt xem bảng tin & theo dõi tiến bộ cá nhân | Khảo sát Google Forms ẩn danh cho học sinh |
| 6. Mức độ thuận tiện quản lý & tra cứu | Số tuần chốt đúng hạn, không sai lệch cộng trừ | Tự đánh giá GVCN & nhận xét tổ chuyên môn |

### 6.2. Nguyên tắc trung thực học thuật
- **Không tự tạo hoặc chỉnh sửa số liệu kết quả.**
- Phân biệt rõ trong báo cáo SKKN đâu là số liệu trích xuất từ hệ thống, đâu là số liệu khảo sát cảm nhận.
- Không kết luận đơn tuyến rằng ứng dụng là nguyên nhân duy nhất làm giảm vi phạm; phân tích kèm các yếu tố bối cảnh (lịch kiểm tra, nhắc nhở trực tiếp, thi đua nhà trường).
- Mọi ảnh chụp màn hình và mã QR trải nghiệm đính kèm hồ sơ SKKN đều phải sử dụng **dữ liệu giả lập 100%** (hoặc đã ẩn danh hoàn toàn).