# Kiểm chứng Bài 15 — dữ liệu đã có, trước và sau

Ngày kiểm: 15/12/2026 (UTC+7). Người dùng đã trả lời 5 câu và duyệt spec/plan v2. Agent thực hiện code, test và thao tác trình duyệt; chưa có kiểm thủ công độc lập của người dùng.

Dữ liệu trước: chính starter chưa sửa được chạy để tạo 3 phòng, 3 lịch. Đã lưu `before.db` và `before.json` trước migration. Không thay DB demo bằng DB mới trong khi triển khai.

Đợt thử: Phòng Sen (id=1), 14/12/2026–16/12/2026, lý do “Bảo trì điều hòa và kiểm tra điện”. Lịch gốc bị ảnh hưởng: id=1, Họp nhóm tuần, Nam, 14/12 09:00–10:00.

## Bốn phép thử bắt buộc

| Phép thử | Trước | Sau | Đạt? |
|---|---|---|---|
| Đặt mới đúng ngày bảo trì đầu tiên | Đợt chưa hủy bao gồm 14/12; DB có 3 lịch, trong đó id=1 đã hủy mềm. Trên form chọn Phòng Sen, 14/12, 09:00–10:00 rồi bấm Đặt phòng | UI báo Phòng bảo trì trong ngày này, không thể đặt mới. HTTP trực tiếp ngày đầu với 11:00–12:00 cũng trả 409; cả 3 dòng không đổi | Đạt — ảnh 06, http-rejections.json |
| Đổi giờ một lịch trong ngày bảo trì | id=1 giữ 09:00–10:00, cancelled_at có giá trị, maintenance_id=1. Thẻ hủy không có nút Đổi giờ, nên gọi PATCH /api/bookings/1/reschedule trực tiếp với 11:00–12:00 | HTTP 409, báo không thể đổi giờ do bảo trì. Giữ nguyên id, ngày, giờ, cancelled_at, maintenance_id và tổng số dòng | Đạt — http-rejections.json chứa request và snapshot trước/sau; không nhận đây là thao tác bấm UI |
| Lịch đã có vẫn còn trong dữ liệu | before.json có id=1,2,3, chưa có schema bảo trì | during-maintenance.json vẫn đủ id=1,2,3. Chỉ id=1 có cancelled_at và maintenance_id mới; toàn bộ id/phòng/chủ/nội dung/ngày/giờ gốc không đổi. id=2,3 không bị tác động | Đạt — before.db, during-maintenance.db, after.json, data-preservation.txt |
| Tải lại trang | Lịch của tôi hiển thị id=1 trong mục Lịch đã hủy do bảo trì, kèm lý do; id=2 còn hoạt động | Reload rồi bấm Lịch của tôi: cảnh báo và lý do vẫn còn, lịch hủy không giữ chỗ và không có nút sửa. Kiểm thêm sau khởi động lại API vẫn đúng | Đạt — ảnh 05,07,14; api-restart.json |

## Các phép thử bổ sung

| Phép thử | Trước | Sau | Đạt? |
|---|---|---|---|
| Ngày cuối 16/12 | Đợt 14–16/12 còn hiệu lực, 3 dòng lịch | POST /api/bookings ngày 16/12 trả 409, DB không đổi | Đạt — http-rejections.json |
| Hai đợt giao nhau | Phòng Sen đã có đợt 14–16/12 | UI thử ngày 15/12 bị báo giao ngày; test HTTP đồng thời chỉ một lần tạo 201, một lần 409 | Đạt — ảnh 08, final-tests.txt |
| Xem trước và Quay lại | Chưa có đợt, 3 lịch hoạt động | Preview chỉ liệt kê id=1; Quay lại không tạo đợt/hủy lịch; preview lại vẫn là 1 lịch | Đạt — ảnh 02, test preview chỉ đọc |
| Hủy đợt bảo trì | Có 1 đợt chưa hủy, id=1 đã hủy, id=2,3 còn nguyên | Bấm Hủy → Giữ đợt: không đổi. Hủy → Xác nhận: đợt có cancelled_at; các lịch không đổi, cảnh báo phòng biến mất | Đạt — ảnh 09,10,11; after.json |
| Đặt lại sau hủy đợt | id=1 vẫn hủy; cùng phòng/ngày/giờ không bị giữ chỗ | Bấm Đặt phòng: thành công, thêm id=4, tổng 4 dòng. id=1 không tự phục hồi | Đạt — ảnh 12,13; after.json |
| Migration dùng DB cũ | DB gốc 3 dòng; thêm fixture schema thiếu cancelled_at với id=99 | Bổ sung bảng/cột, không seed đè. Mở lại lần hai không đổi dòng hay khóa | Đạt — after-migration.json, 2 test migration |
| Lỗi giữa transaction | Chưa có đợt, lịch chưa hủy trong DB test | Trigger giả lập lỗi UPDATE; rollback cả đợt và lịch, snapshot bằng trước | Đạt — test rollback, final-tests.txt |
| Phòng khác/ngày ngoài, một ngày bảo trì | DB test có đợt của phòng 1 | Phòng 2/ngày ngoài đặt được; đợt một ngày chặn chính ngày đó; ngày kế tiếp đặt được | Đạt — final-tests.txt |
| Lịch từng hủy trước bảo trì | Fixture có cancelled_at từ trước, maintenance_id null | Không ghi đè thời điểm/nguồn hủy khi tạo đợt | Đạt — test bảo toàn phạm vi |

## Đối chiếu toàn bộ spec v2

| Tiêu chí | Bằng chứng | Kết quả / giới hạn |
|---|---|---|
| AC01 Khoảng ngày, phòng, lý do hợp lệ | Test ngày 30/02, khoảng ngược, phòng lạ, lý do trắng/quá dài | Đạt; lỗi 400/404, không ghi dữ liệu |
| AC02 Chặn đợt giao nhau cùng phòng | Test hai biên, phòng khác, đợt đã hủy, HTTP đồng thời; ảnh 08 | Đạt |
| AC03 Preview và xác nhận | Ảnh 02,03; bấm Quay lại; test preview | Đạt; preview không giữ chỗ, POST kiểm lại và hủy tất cả lịch còn hiệu lực lúc xác nhận |
| AC04 Hủy mềm nguyên tử, giữ nguyên trường gốc | Snapshot DB và test rollback | Đạt; thay đổi chỉ metadata hủy của lịch phù hợp |
| AC05 Chặn đặt mới tại server | HTTP đầu/giữa/cuối/một ngày; UI ảnh 06 | Đạt, không phụ thuộc cảnh báo frontend |
| AC06 Chặn đổi giờ tại server | PATCH id cũ; fixture nhập thêm lịch active trong ngày bảo trì cũng bị chặn | Đạt. Starter chỉ đổi giờ cùng ngày/phòng; không mở rộng đổi ngày/phòng |
| AC07 Thẻ phòng và lịch bị hủy | Ảnh 04,05,07,13 | Đạt. Thẻ hủy là mục lịch sử riêng; API lịch hoạt động vẫn loại lịch hủy |
| AC08 Hủy đợt, mở đặt lại, không phục hồi | Ảnh 09–13; DB sau hủy | Đạt; lịch mới là id=4, lịch gốc id=1 còn hủy |
| AC09 Reload, restart, migration bảo toàn | Ảnh 07,14; api-restart.json; after.json | Đạt, 3/3 id gốc còn; kiểm integrity ok và không lỗi FK |
| AC10 UI Việt, thẻ, màu/nút, không auth/dịch vụ ngoài | Ảnh, đọc code và package.json | Đạt. Không làm đăng nhập/phân quyền/email |
| AC11 Lỗi và gửi lặp | Test HTTP JSON hỏng/null/ngày sai; đọc busy/disabled của form | Đạt. Chưa mô phỏng mạng chậm trên UI, thuộc tính khóa nút được đọc code; chống tạo trùng kiểm bằng HTTP |

## Kết quả và giới hạn

- 14/14 kiểm thử tự động pass; build pass; npm audit 0 lỗ hổng ở lần kiểm. 14 ảnh thật, không dàn dựng.
- Lỗi đã sửa: hook test dọn thư mục tạm trước khi đóng DB gây EPERM trên Windows. Sửa close trước cleanup, chạy lại pass.
- Bản mẫu Vite 7.1.5 có cảnh báo high; đã nâng 7.3.8, kiểm build/test/audit lại.
- Không kiểm tải lớn, gián đoạn điện hoặc quyền nhiều người dùng. Ứng dụng thực hành không có phân quyền theo yêu cầu, không dùng như hệ thống production.
- Không tự cập nhật realtime giữa các tab: mở lại màn hình/reload để lấy dữ liệu mới. Các ngày mẫu là dữ liệu của gói bài tập; tính năng không giới hạn chỉ bảo trì trong tương lai.
