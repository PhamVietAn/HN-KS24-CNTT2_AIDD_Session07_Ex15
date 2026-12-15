import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

// Đọc riêng DB demo, không chạy migration hoặc sửa dữ liệu khi kiểm chứng.
const db = new DatabaseSync(fileURLToPath(new URL('../server/data.db', import.meta.url)), {readOnly:true});
const before = JSON.parse(readFileSync(new URL('../../evidence/before.json', import.meta.url),'utf8').replace(/^\uFEFF/,''));
const after = {
  rooms: db.prepare('SELECT * FROM rooms ORDER BY id').all(),
  bookings: db.prepare('SELECT * FROM bookings ORDER BY id').all(),
  maintenance: db.prepare('SELECT * FROM room_maintenance ORDER BY id').all(),
};
const comparisons = before.bookings.map(original => {
  const current = after.bookings.find(row => row.id === original.id);
  assert.ok(current, `Mất dòng lịch ${original.id}`);
  const preservedFields = ['id','room_id','owner','title','date','start_time','end_time'];
  for (const field of preservedFields) assert.equal(current[field],original[field],`Sai trường ${field} của lịch ${original.id}`);
  if (current.maintenance_id) {
    const cause = after.maintenance.find(row => row.id === current.maintenance_id);
    assert.ok(cause && current.cancelled_at, 'Thiếu dấu vết đợt bảo trì');
    assert.equal(cause.room_id, original.room_id);
    assert.ok(cause.start_date <= original.date && original.date <= cause.end_date);
    assert.equal(original.cancelled_at,null,'Ghi đè lịch đã hủy trước bảo trì');
  } else {
    assert.equal(current.cancelled_at,original.cancelled_at);
  }
  return {id:original.id, exists:true, preservedFields, originalFieldsUnchanged:true,
    cancelledBefore:original.cancelled_at, cancelledAfter:current.cancelled_at, maintenanceId:current.maintenance_id};
});
assert.deepEqual(JSON.parse(JSON.stringify(after.rooms)),before.rooms);
const integrity = db.prepare('PRAGMA integrity_check').get();
const foreignKeys = db.prepare('PRAGMA foreign_key_check').all();
assert.equal(integrity.integrity_check,'ok');
assert.equal(foreignKeys.length,0);
console.log(JSON.stringify({result:'PASS',originalCount:before.bookings.length,
  originalRowsStillPresent:comparisons.length,totalRowsNow:after.bookings.length,
  comparisons,integrity,foreignKeys,after},null,2));
db.close();
