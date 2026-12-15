import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath} from 'node:url';

export function createDatabase(path = fileURLToPath(new URL('./data.db', import.meta.url)), seed = true) {
const db = new DatabaseSync(path);
db.exec('PRAGMA foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS rooms (id INTEGER PRIMARY KEY, name TEXT NOT NULL, capacity INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY, room_id INTEGER NOT NULL REFERENCES rooms(id), owner TEXT NOT NULL,
    title TEXT NOT NULL, date TEXT NOT NULL, start_time TEXT NOT NULL, end_time TEXT NOT NULL,
    cancelled_at TEXT
  );
`);

const columns = db.prepare('PRAGMA table_info(bookings)').all();
if (!columns.some((col) => col.name === 'cancelled_at')) {
  db.exec('ALTER TABLE bookings ADD COLUMN cancelled_at TEXT');
}

db.exec(`
  CREATE TABLE IF NOT EXISTS room_maintenance (
    id INTEGER PRIMARY KEY, room_id INTEGER NOT NULL REFERENCES rooms(id),
    start_date TEXT NOT NULL, end_date TEXT NOT NULL, reason TEXT NOT NULL,
    created_at TEXT NOT NULL, cancelled_at TEXT,
    CHECK(start_date <= end_date)
  );
  CREATE INDEX IF NOT EXISTS maintenance_room_dates ON room_maintenance(room_id, start_date, end_date);
`);
if (!db.prepare('PRAGMA table_info(bookings)').all().some(col => col.name === 'maintenance_id')) {
  db.exec('ALTER TABLE bookings ADD COLUMN maintenance_id INTEGER REFERENCES room_maintenance(id)');
}

if (seed && db.prepare('SELECT COUNT(*) AS total FROM rooms').get().total === 0) {
  const addRoom = db.prepare('INSERT INTO rooms (id, name, capacity) VALUES (?, ?, ?)');
  [[1, 'Phòng Sen', 6], [2, 'Phòng Trúc', 10], [3, 'Phòng Mai', 20]].forEach((room) => addRoom.run(...room));
  const addBooking = db.prepare('INSERT INTO bookings (room_id, owner, title, date, start_time, end_time) VALUES (?, ?, ?, ?, ?, ?)');
  addBooking.run(1, 'Nam', 'Họp nhóm tuần', '2026-12-14', '09:00', '10:00');
  addBooking.run(3, 'Nam', 'Demo cho khách', '2026-12-15', '14:00', '15:30');
  addBooking.run(2, 'Hà', 'Phỏng vấn', '2026-12-14', '13:30', '14:30');
}
return db;
}
