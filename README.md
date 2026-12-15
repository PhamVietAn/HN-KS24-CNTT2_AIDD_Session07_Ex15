# Bài 15 — Bảo trì phòng khi đã có lịch đặt

Thư mục sản phẩm `app/`, dùng starter-booking-app của gói Session 07. Không làm đăng nhập/phân quyền. Bảo trì tính cả ngày đầu và cuối; tạo đợt sẽ hủy mềm lịch bị ảnh hưởng sau bước xem trước/xác nhận. Hủy đợt mở đặt phòng lại, không tự khôi phục lịch đã hủy.

## Chạy sản phẩm

Yêu cầu Node.js >=22.13, đã kiểm bằng Node 24.22.1. Terminal thứ nhất:

```powershell
cd app
npm ci
npm run server
```

Terminal thứ hai, trong `app/`:

```powershell
npm run dev
```

Mở http://127.0.0.1:5290. API ở http://127.0.0.1:5291. Hai cổng riêng, không đụng bản Bài 13 ở 5190/5191.

Ứng dụng mở tiếp `app/server/data.db`, chỉ cộng thêm schema khi cần. Không có lệnh reset/xóa dữ liệu. Nếu chưa có DB, starter tạo 3 phòng/3 lịch gốc. File DB trong bản ZIP là dữ liệu giả của lần đã kiểm: 3 dòng gốc vẫn còn, có 1 lịch hủy mềm, 1 lịch đặt mới và 1 đợt bảo trì đã hủy.

## Tự bấm lại

1. Vào Lịch của tôi để xem lịch của Nam. Trên bản đã kiểm: Họp nhóm tuần ở mục Lịch đã hủy do bảo trì, lịch mới Đặt lại sau hủy bảo trì còn hoạt động.
2. Vào Bảo trì phòng, chọn Phòng Sen, 14/12/2026–16/12/2026, nhập lý do.
3. Bấm Xem lịch bị ảnh hưởng. Trên DB gốc sẽ thấy Họp nhóm tuần; trên DB đã kiểm sẽ thấy lịch mới Đặt lại sau hủy bảo trì. Lịch từng hủy không bị xử lý lần nữa.
4. Thử Quay lại rồi xem trước lại; bấm Xác nhận tạo bảo trì. Xem cảnh báo ở Phòng họp và Lịch của tôi.
5. Vào Đặt phòng, chọn Phòng Sen và ngày 14/12/2026: máy chủ từ chối. Thử 16/12/2026 cũng bị từ chối.
6. Reload: đợt và lý do hủy lịch vẫn còn.
7. Vào Bảo trì phòng → Hủy đợt → Xác nhận. Đặt lại cùng phòng/ngày/giờ được; lịch cũ vẫn ở trạng thái đã hủy.

Starter chỉ hỗ trợ đổi giờ trong cùng phòng/ngày. Thẻ lịch bị hủy không có nút sửa; đã kiểm endpoint reschedule trực tiếp để chứng minh máy chủ chặn, xem `evidence/http-rejections.json` và bộ test.

## Kiểm chứng

```powershell
npm test
npm run build
npm run verify:data
npm audit
```

- `npm test`: 14 test module/HTTP/migration/rollback/persistence trên DB riêng; không sửa DB demo. Các fixture DB có đường dẫn riêng trong thư mục tạm và được đóng trước cleanup.
- `npm run verify:data`: đọc DB demo ở chế độ readOnly, so từng trường của 3 lịch gốc với before.json, kiểm integrity/FK. Không chỉ dựa vào đếm dòng.
- Vite được nâng từ 7.1.5 lên 7.3.8 do cảnh báo high của gói mẫu; audit hiện 0 lỗ hổng tại lần kiểm.

## Nội dung nộp

- `docs/request.md`: 5 câu hỏi và trả lời thực tế.
- `docs/specs/room-maintenance.md`, `docs/plans/room-maintenance.md`: bản v2 đã duyệt, có mục sửa; bản v1 giữ ở file *.v1.md.
- `docs/review.md`: xác nhận duyệt thực tế của người dùng trước code.
- `docs/verification.md`: bảng trước/sau đủ 4 phép thử đề bài, thêm kiểm khác và đủ 11 AC.
- `ai-log.md`: nhật ký theo mẫu, ghi rõ người dùng chốt và agent thực hiện kiểm.
- `evidence/`: 14 ảnh thật; DB mẫu before/during/after, JSON và log kiểm.

Không commit/push thay người dùng: AGENTS.md starter chỉ cho commit khi được yêu cầu; Bài 15 không yêu cầu commit trước code. Đưa source, docs, ai-log.md và evidence lên GitHub; bỏ node_modules/dist/DB runtime theo `.gitignore`. Ba DB trong evidence là fixture giả cho bài tập, cần giữ vì test migration dùng before.db. Không chứa thông tin thật hoặc khóa.

## Dữ liệu mẫu để kiểm độc lập

- `evidence/before.db`: schema cũ, 3 lịch gốc, chưa có bảo trì.
- `evidence/during-maintenance.db`: sau tạo đợt, vẫn 3 lịch; id=1 hủy mềm do đợt 1.
- `evidence/after.db`: sau hủy đợt và đặt mới, 4 lịch; id=1 vẫn hủy, id=4 là lịch mới.

Có thể mở ba snapshot bằng công cụ SQLite và chạy các truy vấn ở `docs/queries.sql`. Không ghi đè DB hiện tại để thử lại; giữ dữ liệu đang dùng và tạo đợt/lịch mới. Bản ZIP mới giải nén đã có DB demo khớp snapshot sau.

Giới hạn: không email/realtime; lịch của tôi cố định Nam như starter. Mọi người đều truy cập trang bảo trì theo đề yêu cầu, không có quyền quản trị riêng. Cần reload hoặc mở lại màn hình để lấy cập nhật từ tab khác. Không triển khai công khai.

[Tài nguyên đề bài](https://drive.google.com/file/d/13v9xwy55PpY7bHhszv5IAXI5Ax5MlBCK/view).
