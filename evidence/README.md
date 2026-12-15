# Hướng dẫn đọc bằng chứng

Tất cả dữ liệu là dữ liệu giả của gói bài tập. Ảnh chụp trực tiếp ứng dụng trong trình duyệt, không vẽ lại.

| Tệp | Nội dung |
|---|---|
| 01-before.jpg | Lịch trước bảo trì, Họp nhóm tuần còn hoạt động |
| 02-preview.jpg | Xem trước đúng 1 lịch sẽ bị hủy |
| 03-created.jpg | Tạo đợt và hủy mềm 1 lịch |
| 04-room-warning.jpg | Cảnh báo ngày/lý do trên thẻ Phòng Sen |
| 05-affected-booking.jpg | Thẻ lịch đã hủy có lý do, không có nút sửa/hủy |
| 06-first-day-blocked.jpg | Đặt đúng ngày đầu bị server từ chối |
| 07-reloaded.jpg | Reload giữ trạng thái và lý do |
| 08-overlap-blocked.jpg | Không cho tạo đợt giao ngày |
| 09-cancel-confirm.jpg | Bước xác nhận hủy đợt |
| 10-maintenance-cancelled.jpg | Đợt đã hủy, giải thích không phục hồi lịch |
| 11-room-reopened.jpg | Phòng không còn cảnh báo bảo trì |
| 12-booking-after-cancel.jpg | Đặt mới lại cùng ngày/phòng/giờ thành công |
| 13-old-and-new-preserved.jpg | Cả lịch mới và lịch cũ đã hủy đều còn |
| 14-after-api-restart.jpg | Khởi động lại API rồi reload vẫn đúng |

- before.db / before.json: DB cũ thực tế trước code/schema, 3 lịch gốc.
- before-sha256.txt: hash của snapshot DB cũ.
- after-migration.json: mở tiếp DB cũ, đủ 3 dòng nguyên, maintenance_id null.
- during-maintenance.db / during-maintenance.json: sau tạo đợt, đủ 3 dòng; id=1 hủy mềm.
- http-rejections.json: request đổi giờ id cũ, đặt ngày đầu/cuối và HTTP 409 thật; snapshot trước/sau lệnh bị chặn bằng nhau.
- after.db / after.json: sau hủy đợt và đặt lại, 4 dòng; id=1 vẫn hủy, id=4 mới.
- data-preservation.txt: so từng trường và integrity/FK, PASS.
- api-restart.json: GET sau khởi động lại API, vẫn giữ lịch sử.
- task-1-tests.txt / final-tests.txt: 14/14 test pass.
- task-2-build.txt: build thành công.
- dependency-audit.json: 0 lỗ hổng sau nâng bản vá Vite.

Bảng giải thích trước/sau và phạm vi kiểm nằm tại ../docs/verification.md. Test HTTP không được ghi nhận là thao tác bấm UI.
