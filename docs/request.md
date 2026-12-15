# Bản nháp và hỏi đáp — Bài 15

Câu giao chuẩn hóa do agent soạn: “Thêm quản lý bảo trì phòng trên starter-booking-app, chặn đặt/đổi giờ ở server và chứng minh dữ liệu cũ không bị mất.”

## Hỏi đáp thực tế

| Câu hỏi | Người dùng chọn |
|---|---|
| Tính ngày đầu/cuối? | Tính cả ngày đầu và ngày cuối |
| Xử lý lịch có sẵn? | Hủy mềm các lịch bị ảnh hưởng và giữ nguyên dòng dữ liệu |
| Báo cho người đặt? | Cảnh báo trên thẻ lịch và thẻ phòng, không gửi email |
| Hủy đợt bảo trì? | Hủy mềm đợt bảo trì, mở đặt phòng lại và giữ nguyên mọi lịch |
| Hai đợt giao nhau? | Chặn và báo trùng đợt bảo trì |

## Quyết định thiết kế cần duyệt trong spec
- Hủy bảo trì không phục hồi lịch đã hủy. Các lịch đó giữ nguyên trạng thái, người đặt chủ động đặt lịch mới.
- Không làm vai quản trị, đăng nhập hay phân quyền; bất kỳ ai dùng bản thực hành đều mở được Bảo trì phòng.
- Trước xác nhận tạo đợt, cho xem danh sách lịch sẽ bị hủy. Server kiểm lại và áp dụng nguyên tử khi xác nhận.
- Ngoài danh sách lịch còn hiệu lực, có mục thẻ “Lịch đã hủy do bảo trì”, luôn ghi rõ đã hủy và không giữ chỗ. Đây là cách thực hiện yêu cầu người dùng về cảnh báo trên thẻ lịch; không coi chúng là lịch đang hoạt động.
