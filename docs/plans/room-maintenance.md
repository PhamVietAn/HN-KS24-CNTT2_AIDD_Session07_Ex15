# Plan v2 — Bảo trì phòng

Trạng thái: ĐÃ ĐƯỢC NGƯỜI DÙNG DUYỆT trước triển khai. Thực hiện lần lượt, tự kiểm xong task trước mới làm task sau.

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

## Sửa v2 trước triển khai
- T1 bổ sung kiểm từng trường gốc và lỗi giả lập UPDATE để xác minh rollback cả đợt lẫn lịch; kiểm gọi reschedule trực tiếp vào id bị hủy do bảo trì.
- T2 tách ảnh trước bảo trì, preview, sau hủy lịch, lỗi đặt mới, reload, sau hủy đợt. Không nhận một test HTTP là thao tác UI.
- T3 giữ cả spec/plan v1 bên cạnh bản v2 để người chấm thấy nội dung đã sửa; ghi quyết định duyệt thực tế vào docs/review.md.

## T1 hoàn thành
- Migration trên chính app/server/data.db cũ: 3/3 dòng và mọi trường gốc không đổi; chỉ thêm maintenance_id null.
- 14/14 test pass, gồm DB schema cũ thiếu cancelled_at, biên ngày, hủy mềm đúng phạm vi, rollback và HTTP trực tiếp.
- Lần test đầu: một hook cleanup Windows lỗi vì xóa thư mục tạm trước khi đóng SQLite. Đã đảo thứ tự close → cleanup, kiểm đường dẫn cleanup và chạy lại 14/14 pass.
- Bằng chứng: evidence/task-1-tests.txt, after-migration.json; chưa tạo đợt trên dữ liệu demo.

## T2 hoàn thành
- Form xem trước/xác nhận tạo đợt, xác nhận hủy đợt; cảnh báo trên thẻ phòng và thẻ lịch bị hủy.
- Bấm trên DB gốc: Phòng Sen 14–16/12 hủy mềm đúng lịch id=1; id=2,3 không đổi.
- UI chặn đặt ngày đầu, HTTP chặn đặt ngày cuối và đổi giờ id cũ; snapshot trước/sau các lệnh bị từ chối không đổi.
- Bấm hủy đợt: mở phòng, lịch cũ không phục hồi; đặt mới cùng phòng/ngày/giờ thành công (id=4).
- Tải lại trang hai lần vẫn giữ đúng cảnh báo/lịch mới/lịch sử. 13 ảnh thật trong evidence.
- Build pass, 14/14 test pass. Nâng Vite 7.1.5 → 7.3.8 do npm audit cảnh báo high của mẫu; audit lại 0 lỗ hổng.


## T3 hoàn thành
- docs/verification.md có đủ bốn phép thử bắt buộc trước/sau và đối chiếu 11/11 AC.
- verify:data đọc DB ở chế độ readOnly: đủ 3/3 dòng gốc, 7 trường nghiệp vụ gốc không đổi; tổng 4 vì thêm lịch mới. integrity_check=ok, không lỗi foreign key.
- Lưu before.db, during-maintenance.db, after.db và snapshot JSON, HTTP request/result thật.
- Khởi động lại API, GET xác nhận đợt hủy và dấu vết lịch vẫn còn; reload UI giữ đúng trạng thái, ảnh 14.
- Tổng 14 ảnh; 14/14 test pass, build pass, audit 0 lỗ hổng.
- Không commit theo quy ước starter; không thêm đăng nhập/phân quyền hay dịch vụ trả phí.
