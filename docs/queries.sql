-- Chạy trên before.db để xem dữ liệu gốc (không có bảng bảo trì).
SELECT id, room_id, owner, title, date, start_time, end_time, cancelled_at
FROM bookings ORDER BY id;

-- Chạy trên during-maintenance.db hoặc after.db.
SELECT id, room_id, owner, title, date, start_time, end_time, cancelled_at, maintenance_id
FROM bookings ORDER BY id;

SELECT id, room_id, start_date, end_date, reason, created_at, cancelled_at
FROM room_maintenance ORDER BY id;

SELECT b.id, b.title, b.cancelled_at, m.id AS cause_id, m.reason, m.cancelled_at AS maintenance_cancelled
FROM bookings b LEFT JOIN room_maintenance m ON m.id = b.maintenance_id
ORDER BY b.id;

PRAGMA integrity_check;
PRAGMA foreign_key_check;
