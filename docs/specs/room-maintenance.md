# Spec v2 — Bảo trì phòng khi đã có lịch đặt

Trạng thái: ĐÃ ĐƯỢC NGƯỜI DÙNG DUYỆT trước triển khai; xem docs/review.md.

## Quy tắc và tiêu chí

- AC01: Tạo đợt cho một phòng, ngày đầu/cuối dạng YYYY-MM-DD hợp lệ, đầu <= cuối, lý do bắt buộc sau trim (1–300 ký tự). Tính cả hai đầu; bảo trì theo trọn ngày, không theo giờ.
- AC02: Cùng phòng không có hai đợt chưa hủy giao ngày. Giao tại ngày biên cũng bị chặn. Phòng khác hoặc đợt đã hủy không cản nhau.
- AC03: Trước tạo phải xem danh sách lịch còn hiệu lực bị ảnh hưởng và xác nhận việc hủy. Có thể quay lại mà không thay đổi dữ liệu.
- AC04: Khi tạo, thêm đợt bảo trì và hủy mềm tất cả lịch còn hiệu lực của phòng trong khoảng ngày trong cùng transaction. Ghi cancelled_at và maintenance_id. Không xóa dòng, không đổi phòng/chủ/nội dung/ngày/giờ của lịch. Lịch đã hủy từ trước không bị viết đè nguyên nhân.
- AC05: POST /api/bookings phải từ chối 409 nếu ngày đặt thuộc đợt chưa hủy. Kiểm ở máy chủ, kể cả gửi HTTP trực tiếp, ngày đầu, ngày cuối và đợt một ngày. Phòng khác/ngày ngoài khoảng vẫn đặt được nếu không trùng lịch.
- AC06: PATCH reschedule phải kiểm bảo trì của phòng/ngày trước khi hủy dòng cũ hay thêm dòng mới. Lịch bị bảo trì hủy trả 409 có thông báo bảo trì trong lúc đợt còn hiệu lực; lịch còn hiệu lực rơi vào đợt bảo trì cũng bị chặn. Thất bại không thay đổi dữ liệu. API starter chỉ đổi giờ trong cùng phòng/ngày, không mở rộng sang chuyển ngày/phòng.
- AC07: Thẻ phòng hiển thị khoảng ngày và lý do các đợt chưa hủy; không vô hiệu hóa phòng cho mọi ngày. Lịch của tôi có mục riêng Lịch đã hủy do bảo trì với phòng/ngày/giờ/lý do; không hiện chúng như lịch còn hiệu lực, không giữ chỗ, không có nút sửa/hủy.
- AC08: Trang Bảo trì phòng cho mọi người xem/tạo/hủy đợt. Hủy phải xác nhận, chỉ cập nhật cancelled_at của đợt, không xóa. Cho đặt mới lại theo quy tắc trùng phòng thông thường. Không tự phục hồi lịch từng bị hủy; lịch sử cảnh báo vẫn còn.
- AC09: Sau tải lại trang/khởi động lại API, đợt và dấu vết lịch hủy vẫn tồn tại. Migration cộng thêm schema trên DB cũ, không reset hay seed đè dữ liệu. Có before/after snapshot so từng dòng gốc.
- AC10: Toàn bộ chữ ứng dụng/lỗi bằng tiếng Việt, lịch và phòng bằng thẻ, nút chính #b3121b bo 8px, ngày hiển thị Thứ Hai, 14/12. API/DB dùng ISO date. Không đăng nhập/phân quyền/email/dịch vụ trả phí/khóa.
- AC11: Form chặn gửi lặp khi đang lưu, giữ dữ liệu nhập khi lỗi; lỗi JSON/ngày/phòng không tồn tại được trả 400/404, không làm sập API. API vẫn là nguồn kiểm tra cuối cùng.

## Định nghĩa dữ liệu

room_maintenance: id, room_id, start_date, end_date, reason, created_at, cancelled_at.
bookings: thêm maintenance_id nullable, tham chiếu đợt gây hủy. Dòng cũ có giá trị null.

API đề xuất: GET /api/maintenance, GET /api/maintenance/preview, POST /api/maintenance, PATCH /api/maintenance/:id/cancel. GET /api/bookings trả lịch còn hiệu lực như trước; endpoint GET /api/maintenance/affected-bookings?owner=Nam cung cấp lịch sử bị hủy. Màn hình Lịch của tôi tiếp tục dùng Nam như starter.

Không có sửa/xóa đợt; muốn đổi phải hủy đợt cũ rồi tạo đợt khác. Không có tự phục hồi hay thông báo ngoài ứng dụng.

## Sửa v2 trước triển khai
- Làm rõ AC08: “giữ nguyên mọi lịch” là giữ trạng thái tại thời điểm hủy đợt, không khôi phục lịch bị hủy. Như vậy mở phòng không tạo lịch trở lại ngoài ý muốn.
- Làm rõ AC04/09: chứng minh bảo toàn bằng so từng trường gốc id/room_id/owner/title/date/start_time/end_time, không chỉ đếm số dòng. Chỉ cancelled_at và maintenance_id của lịch bị ảnh hưởng được cập nhật.
- Làm rõ AC03: preview không giữ chỗ; khi xác nhận, tất cả lịch còn hiệu lực ở thời điểm tạo sẽ bị hủy. Kết quả trả số lịch đã xử lý thực tế.
- Làm rõ AC06: nút Đổi giờ không xuất hiện ở thẻ lịch đã hủy, nhưng phải có phép thử gọi HTTP trực tiếp vào id cũ để chứng minh server chặn, thay vì chỉ dựa vào ẩn nút.

