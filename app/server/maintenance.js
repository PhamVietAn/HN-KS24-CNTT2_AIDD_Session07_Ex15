export class BusinessError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const fail = (status, message) => { throw new BusinessError(status, message); };

export function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
export const validTime = value => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

function validateRange(db, input) {
  const roomId = typeof input?.roomId === 'number' || typeof input?.roomId === 'string' ? Number(input.roomId) : NaN;
  if (!Number.isSafeInteger(roomId) || roomId < 1 || !validDate(input?.startDate) || !validDate(input?.endDate) || input.endDate < input.startDate) {
    fail(400, 'Vui lòng chọn phòng và khoảng ngày hợp lệ, ngày cuối không trước ngày đầu');
  }
  if (!db.prepare('SELECT id FROM rooms WHERE id = ?').get(roomId)) fail(404, 'Không tìm thấy phòng');
  return {roomId, startDate: input.startDate, endDate: input.endDate};
}

function checkOverlap(db, {roomId, startDate, endDate}) {
  if (db.prepare(`SELECT id FROM room_maintenance WHERE room_id = ? AND cancelled_at IS NULL
      AND start_date <= ? AND end_date >= ?`).get(roomId, endDate, startDate)) {
    fail(409, 'Phòng đã có đợt bảo trì giao với khoảng ngày này');
  }
}

export function findMaintenance(db, roomId, date) {
  return db.prepare(`SELECT * FROM room_maintenance WHERE room_id = ? AND cancelled_at IS NULL
    AND start_date <= ? AND end_date >= ? ORDER BY id LIMIT 1`).get(roomId, date, date);
}

export function affectedBookings(db, range) {
  return db.prepare(`SELECT id, owner, title, date, start_time AS startTime, end_time AS endTime FROM bookings
    WHERE room_id = ? AND cancelled_at IS NULL AND date >= ? AND date <= ? ORDER BY date, start_time, id`)
    .all(range.roomId, range.startDate, range.endDate);
}

export function previewMaintenance(db, input) {
  const range = validateRange(db, input);
  checkOverlap(db, range);
  return {bookings: affectedBookings(db, range)};
}

export function createMaintenance(db, input, now = new Date()) {
  const range = validateRange(db, input);
  const reason = typeof input?.reason === 'string' ? input.reason.trim() : '';
  if (!reason || reason.length > 300) fail(400, 'Vui lòng nhập lý do bảo trì từ 1 đến 300 ký tự');
  db.exec('BEGIN IMMEDIATE');
  try {
    checkOverlap(db, range);
    const inserted = db.prepare(`INSERT INTO room_maintenance (room_id, start_date, end_date, reason, created_at)
      VALUES (?, ?, ?, ?, ?)`).run(range.roomId, range.startDate, range.endDate, reason, now.toISOString());
    const id = Number(inserted.lastInsertRowid);
    const updated = db.prepare(`UPDATE bookings SET cancelled_at = ?, maintenance_id = ?
      WHERE room_id = ? AND cancelled_at IS NULL AND date >= ? AND date <= ?`)
      .run(now.toISOString(), id, range.roomId, range.startDate, range.endDate);
    db.exec('COMMIT');
    return {id, affectedCount: updated.changes};
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function cancelMaintenance(db, id, now = new Date()) {
  const existing = db.prepare('SELECT * FROM room_maintenance WHERE id = ?').get(id);
  if (!existing) fail(404, 'Không tìm thấy đợt bảo trì');
  if (existing.cancelled_at) fail(409, 'Đợt bảo trì đã được hủy');
  db.prepare('UPDATE room_maintenance SET cancelled_at = ? WHERE id = ?').run(now.toISOString(), id);
  return {ok: true};
}
