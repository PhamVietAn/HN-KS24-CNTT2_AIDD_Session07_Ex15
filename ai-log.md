# Nhật ký giao việc — Bài 15

## 1. Lời giao đã dùng

| Lần | Lời giao (chép nguyên văn) | Agent trả về gì | Bạn kiểm thế nào |
|---|---|---|---|
| 1 | S07 Bài 15 - Bảo trì phòng khi đã có lịch đặt | Đọc starter và mẫu log; chuẩn bị DB có 3 lịch, hỏi 5 câu về quy tắc | Người dùng trả lời thực tế 5 câu hỏi, ghi ở docs/request.md |
| 2 (câu giao chuẩn hóa do agent soạn) | Thêm quản lý bảo trì phòng trên starter-booking-app, chặn đặt/đổi giờ ở server và chứng minh dữ liệu cũ không bị mất. | Spec/plan v1, sửa v2, gửi người dùng duyệt trước triển khai | So bản v1 và mục sửa v2; trạng thái duyệt ghi riêng ở docs/review.md |

## 2. Quyết định đã chốt

| Tình huống | Bạn chọn | Lý do |
|---|---|---|
| Ngày đầu và cuối | Tính cả hai ngày | Câu trả lời 1 |
| Lịch đã có | Hủy mềm, giữ dòng dữ liệu | Câu trả lời 2 |
| Thông báo | Cảnh báo thẻ lịch và phòng, không email | Câu trả lời 3 |
| Hủy đợt | Hủy mềm đợt, mở đặt phòng lại, giữ nguyên mọi lịch | Câu trả lời 4; cách hiểu về khôi phục được làm rõ trong spec v2 để duyệt |
| Đợt giao nhau cùng phòng | Chặn và báo trùng | Câu trả lời 5 |

## 3. Một chỗ agent làm lệch, làm thiếu hoặc tự đoán

- Lệch gì: lựa chọn đề xuất ban đầu trong câu hỏi là giữ lịch đang hoạt động và chỉ cảnh báo; người dùng chọn hủy mềm lịch.
- Phát hiện bằng cách nào: đọc câu trả lời thực tế câu 2.
- Đã xử lý: đưa hủy mềm nguyên tử vào spec trước triển khai; thêm liên kết lịch với đợt bảo trì và mục riêng cho lịch bị hủy. Kết quả kiểm sẽ bổ sung sau khi thực hiện.
- Chỗ cần làm rõ: “giữ nguyên mọi lịch” khi hủy đợt có thể được hiểu khác nhau; v2 ghi rõ không tự khôi phục và đã gửi yêu cầu duyệt, không tự nhận đây là câu trả lời người dùng.

## Hoàn tất và kiểm lại

- Người dùng duyệt thực tế: “Duyệt bản v2, triển khai theo spec/plan này”. Vì vậy không tự khôi phục lịch khi hủy đợt, theo nội dung đã duyệt.
- T1: migration/API, 14 test pass trước khi sang T2. DB demo cũ được mở tiếp, không tạo DB khác thay thế.
- T2: form preview/xác nhận; thẻ phòng/lịch bị hủy; bấm tạo trên lịch gốc, đặt ngày đầu, reload, chặn trùng, hủy đợt và đặt lại. Máy chủ chặn cả gọi HTTP trực tiếp, không dựa vào ẩn nút.
- T3: bảng trước/sau, đối chiếu 11 AC, kiểm SQL và đọc DB; lưu 14 ảnh cùng ba DB giả trước/trong/sau.
- Lỗi thực tế trong quá trình tự kiểm: một test hook xóa thư mục tạm trước khi đóng SQLite, gây EPERM trên Windows. Đã sửa thứ tự close → cleanup, kiểm đường dẫn thư mục tạm rồi dọn; chạy lại 14/14 pass. Không có dòng dữ liệu demo nào bị xóa vì lỗi này.
- Kiểm dữ liệu: đủ 3/3 lịch gốc, các trường nghiệp vụ không đổi; id=1 chỉ thêm cancelled_at và maintenance_id=1. id=2,3 không bị tác động; id=4 là lịch đặt mới sau khi hủy đợt. Bảo trì được hủy mềm, lịch id=1 không phục hồi.
- Điều chỉnh phụ: Vite mẫu có cảnh báo high; nâng bản vá 7.3.8, build/test/audit lại đạt, audit 0 lỗ hổng tại lần kiểm.
- Agent thực hiện kiểm, không nhận là người dùng đã tự bấm. docs/verification.md phân biệt rõ test tự động, HTTP trực tiếp, UI và đọc code.
- Không commit/push vì chưa được người dùng yêu cầu và AGENTS.md starter quy định như vậy. Không có khóa, email hay dịch vụ trả phí.
