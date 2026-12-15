# Plan v1 — Bảo trì phòng

Trạng thái: đề xuất để duyệt. Thực hiện lần lượt, tự kiểm xong task trước mới làm task sau.

## T0 — Dữ liệu nền (đã chuẩn bị, chưa triển khai tính năng)
- Sao chép starter vào Bai 15/app, khởi tạo bằng code gốc để có 3 phòng/3 lịch.
- Lưu evidence/before.db và before.json trước thay đổi code/schema.

## T1 — Migration và nghiệp vụ server
- Tách factory DB/server để test độc lập; migration chỉ thêm bảng/cột.
- API xem trước/tạo/hủy đợt và lịch bị hủy. Chặn ở hai đường ghi booking/reschedule.
- Tự kiểm: DB cũ mở lại, dữ liệu gốc nguyên; biên ngày, trùng đợt, rollback lỗi giữa transaction, lịch đã hủy trước, hủy đợt không phục hồi, HTTP trực tiếp và persistence.

## T2 — Giao diện
- Trang Bảo trì phòng: form, preview và xác nhận; danh sách thẻ, xác nhận hủy đợt.
- Cảnh báo thẻ phòng và mục lịch hủy do bảo trì ở Lịch của tôi.
- Tự kiểm: build, test lại nếu đổi API; bấm UI tạo bảo trì trên một lịch gốc, đặt đúng ngày đầu, đổi giờ qua HTTP, reload, hủy đợt, đặt lại được; chụp evidence.

## T3 — Đối chiếu và bàn giao
- Bảng trước/sau tối thiểu 4 phép thử trong đề, mở rộng biên cuối/hủy đợt/migration/rollback.
- SQL đối chiếu từng id gốc, xác minh tất cả dòng còn và metadata hủy đúng.
- ai-log.md theo mẫu; README cách chạy, ảnh và gói ZIP không có node_modules/bí mật.
- Không commit tự động vì AGENTS.md của starter yêu cầu chỉ commit khi được yêu cầu; Bài 15 không yêu cầu commit trước code.
