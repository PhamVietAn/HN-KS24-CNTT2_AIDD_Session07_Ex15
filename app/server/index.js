import {createServer} from 'node:http';
import {createDatabase} from './db.js';
import {pathToFileURL} from 'node:url';
import {BusinessError, validDate, validTime, findMaintenance, previewMaintenance, createMaintenance, cancelMaintenance} from './maintenance.js';

const send = (response, status, body) => {
  response.writeHead(status, {'content-type': 'application/json; charset=utf-8'});
  response.end(JSON.stringify(body));
};

const readJson = async (request) => {
  let raw = '';
  for await (const chunk of request) raw += chunk;
  return JSON.parse(raw);
};

const BOOKING_SELECT = `
  SELECT b.id, b.room_id AS roomId, r.name AS roomName, b.owner, b.title,
         b.date, b.start_time AS startTime, b.end_time AS endTime
  FROM bookings b
  JOIN rooms r ON r.id = b.room_id
`;

export function createApp(db) {
return createServer(async (request, response) => {
 try {
  const url = new URL(request.url, 'http://localhost');
  if (request.method === 'GET' && url.pathname === '/api/maintenance') {
    return send(response, 200, db.prepare(`SELECT m.*, r.name AS roomName,
      (SELECT COUNT(*) FROM bookings b WHERE b.maintenance_id = m.id) AS affectedCount
      FROM room_maintenance m JOIN rooms r ON r.id = m.room_id ORDER BY m.id DESC`).all());
  }
  if (request.method === 'GET' && url.pathname === '/api/maintenance/preview') {
    return send(response, 200, previewMaintenance(db, Object.fromEntries(url.searchParams)));
  }
  if (request.method === 'POST' && url.pathname === '/api/maintenance') {
    let body;
    try { body = await readJson(request); } catch { return send(response, 400, {error: 'Thông tin chưa hợp lệ'}); }
    return send(response, 201, createMaintenance(db, body));
  }
  const maintenanceCancelMatch = url.pathname.match(/^\/api\/maintenance\/(\d+)\/cancel$/);
  if (request.method === 'PATCH' && maintenanceCancelMatch) {
    return send(response, 200, cancelMaintenance(db, Number(maintenanceCancelMatch[1])));
  }
  if (request.method === 'GET' && url.pathname === '/api/maintenance/affected-bookings') {
    const owner = url.searchParams.get('owner');
    return send(response, 200, db.prepare(`SELECT b.id, b.title, b.owner, b.date, b.start_time AS startTime,
      b.end_time AS endTime, b.cancelled_at AS cancelledAt, r.name AS roomName,
      m.id AS maintenanceId, m.reason, m.cancelled_at AS maintenanceCancelledAt
      FROM bookings b JOIN rooms r ON r.id = b.room_id
      JOIN room_maintenance m ON m.id = b.maintenance_id
      WHERE b.cancelled_at IS NOT NULL ${owner ? 'AND b.owner = ?' : ''}
      ORDER BY b.date, b.start_time, b.id`).all(...(owner ? [owner] : [])));
  }
  if (request.method === 'GET' && url.pathname === '/api/rooms') {
    const maintenance = db.prepare('SELECT * FROM room_maintenance WHERE cancelled_at IS NULL ORDER BY start_date').all();
    return send(response, 200, db.prepare('SELECT * FROM rooms').all().map(room => ({
      ...room, maintenance: maintenance.filter(item => item.room_id === room.id),
    })));
  }
  if (request.method === 'GET' && url.pathname === '/api/bookings') {
    const owner = url.searchParams.get('owner');
    const baseQuery = `${BOOKING_SELECT} WHERE b.cancelled_at IS NULL`;
    const rows = owner
      ? db.prepare(`${baseQuery} AND b.owner = ? ORDER BY b.date ASC, b.start_time ASC`).all(owner)
      : db.prepare(`${baseQuery} ORDER BY b.date ASC, b.start_time ASC`).all();
    return send(response, 200, rows);
  }
  if (request.method === 'POST' && url.pathname === '/api/bookings') {
    let body;
    try {
      body = await readJson(request);
    } catch {
      return send(response, 400, {error: 'Thông tin chưa hợp lệ'});
    }
    const {roomId, owner, title, date, startTime, endTime} = body || {};
    if (!['number', 'string'].includes(typeof roomId) || !Number.isSafeInteger(Number(roomId)) || Number(roomId) < 1 || typeof owner !== 'string' || !owner.trim() || typeof title !== 'string' || !title.trim() || !validDate(date) || !validTime(startTime) || !validTime(endTime) || endTime <= startTime) {
      return send(response, 400, {error: 'Thông tin chưa hợp lệ'});
    }
    if (!db.prepare('SELECT id FROM rooms WHERE id = ?').get(roomId)) return send(response, 404, {error: 'Không tìm thấy phòng'});
    if (findMaintenance(db, roomId, date)) return send(response, 409, {error: 'Phòng bảo trì trong ngày này, không thể đặt mới'});
    const clash = db
      .prepare('SELECT id FROM bookings WHERE room_id = ? AND date = ? AND cancelled_at IS NULL AND start_time < ? AND end_time > ?')
      .get(roomId, date, endTime, startTime);
    if (clash) return send(response, 409, {error: 'Phòng đã có người đặt trong giờ này'});
    db.prepare('INSERT INTO bookings (room_id, owner, title, date, start_time, end_time) VALUES (?, ?, ?, ?, ?, ?)').run(
      roomId, owner, title, date, startTime, endTime,
    );
    return send(response, 201, {ok: true});
  }
  const cancelMatch = url.pathname.match(/^\/api\/bookings\/(\d+)\/cancel$/);
  if (request.method === 'PATCH' && cancelMatch) {
    const id = Number(cancelMatch[1]);
    const result = db
      .prepare('UPDATE bookings SET cancelled_at = ? WHERE id = ? AND cancelled_at IS NULL')
      .run(new Date().toISOString(), id);
    if (result.changes === 0) {
      return send(response, 404, {error: 'Không tìm thấy'});
    }
    return send(response, 200, {ok: true});
  }
  const rescheduleMatch = url.pathname.match(/^\/api\/bookings\/(\d+)\/reschedule$/);
  if (request.method === 'PATCH' && rescheduleMatch) {
    const id = Number(rescheduleMatch[1]);
    let body;
    try {
      body = await readJson(request);
    } catch {
      return send(response, 400, {error: 'Thông tin chưa hợp lệ'});
    }
    const {startTime, endTime} = body || {};
    if (!validTime(startTime) || !validTime(endTime) || endTime <= startTime) {
      return send(response, 400, {error: 'Thông tin chưa hợp lệ'});
    }
    const existing = db
      .prepare('SELECT id, room_id, owner, title, date, cancelled_at FROM bookings WHERE id = ?')
      .get(id);
    if (!existing) {
      return send(response, 404, {error: 'Không tìm thấy'});
    }
    if (findMaintenance(db, existing.room_id, existing.date)) return send(response, 409, {error: 'Phòng bảo trì trong ngày này, không thể đổi giờ'});
    if (existing.cancelled_at) return send(response, 404, {error: 'Lịch đã hủy, không thể đổi giờ'});
    const clash = db
      .prepare('SELECT id FROM bookings WHERE room_id = ? AND date = ? AND cancelled_at IS NULL AND id != ? AND start_time < ? AND end_time > ?')
      .get(existing.room_id, existing.date, id, endTime, startTime);
    if (clash) {
      return send(response, 409, {error: 'Phòng đã có người đặt trong giờ này'});
    }
    let newId;
    db.exec('BEGIN');
    try {
      const updated = db
        .prepare('UPDATE bookings SET cancelled_at = ? WHERE id = ? AND cancelled_at IS NULL')
        .run(new Date().toISOString(), id);
      if (updated.changes === 0) {
        db.exec('ROLLBACK');
        return send(response, 404, {error: 'Không tìm thấy'});
      }
      const inserted = db
        .prepare('INSERT INTO bookings (room_id, owner, title, date, start_time, end_time) VALUES (?, ?, ?, ?, ?, ?)')
        .run(existing.room_id, existing.owner, existing.title, existing.date, startTime, endTime);
      newId = Number(inserted.lastInsertRowid);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
    const booking = db.prepare(`${BOOKING_SELECT} WHERE b.id = ?`).get(newId);
    return send(response, 200, {ok: true, booking});
  }
  return send(response, 404, {error: 'Không tìm thấy'});
 } catch (error) {
   if (error instanceof BusinessError) return send(response, error.status, {error: error.message});
   console.error(error);
   return send(response, 500, {error: 'Có lỗi hệ thống, vui lòng thử lại'});
 }
});
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createApp(createDatabase()).listen(5291, '127.0.0.1', () => console.log('API: http://127.0.0.1:5291'));
}
