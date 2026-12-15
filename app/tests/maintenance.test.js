import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync, copyFileSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve, dirname, basename} from 'node:path';
import {createDatabase} from '../server/db.js';
import {createApp} from '../server/index.js';
import {BusinessError, createMaintenance, cancelMaintenance, previewMaintenance} from '../server/maintenance.js';

const input = {roomId: 1, startDate: '2026-12-14', endDate: '2026-12-16', reason: 'Bảo trì điều hòa'};
const rejected = code => error => error instanceof BusinessError && error.status === code;
const snapshot = db => db.prepare('SELECT * FROM bookings ORDER BY id').all();
const plain = value => JSON.parse(JSON.stringify(value));
function removeTestDirectory(path) {
  const target = resolve(path);
  if (dirname(target) !== resolve(tmpdir()) || !basename(target).startsWith('bai15-')) throw new Error('Unsafe test cleanup path');
  rmSync(target, {recursive: true, force: true});
}
function fixture(t) {
  const db = createDatabase(':memory:', false);
  t.after(() => db.close());
  db.exec("INSERT INTO rooms VALUES (1,'Phòng Sen',6), (2,'Phòng Trúc',10)");
  const add = (date = '2026-12-14', room = 1, cancelled = null) => Number(db.prepare(`INSERT INTO bookings
    (room_id,owner,title,date,start_time,end_time,cancelled_at) VALUES (?,'Nam','Họp nhóm',?,'09:00','10:00',?)`)
    .run(room, date, cancelled).lastInsertRowid);
  return {db, add, id: add()};
}

test('AC09: migration trên DB gốc giữ từng trường, mở lại không seed đè', t => {
  const dir = mkdtempSync(join(tmpdir(), 'bai15-migration-'));
  t.after(() => removeTestDirectory(dir));
  const path = join(dir, 'existing.db');
  copyFileSync(new URL('../../evidence/before.db', import.meta.url), path);
  const before = JSON.parse(readFileSync(new URL('../../evidence/before.json', import.meta.url), 'utf8').replace(/^\uFEFF/, ''));
  for (let pass = 0; pass < 2; pass++) {
    const db = createDatabase(path);
    assert.deepEqual(plain(db.prepare('SELECT * FROM rooms ORDER BY id').all()), before.rooms);
    assert.deepEqual(plain(snapshot(db).map(({maintenance_id, ...old}) => old)), before.bookings);
    assert.ok(snapshot(db).every(row => row.maintenance_id === null));
    db.close();
  }
});

test('AC09: tương thích schema cũ thiếu cả cancelled_at', t => {
  const dir = mkdtempSync(join(tmpdir(), 'bai15-legacy-'));
  const path = join(dir, 'legacy.db');
  const old = new DatabaseSync(path);
  old.exec(`CREATE TABLE rooms (id INTEGER PRIMARY KEY, name TEXT, capacity INTEGER);
    CREATE TABLE bookings(id INTEGER PRIMARY KEY,room_id INTEGER,owner TEXT,title TEXT,date TEXT,start_time TEXT,end_time TEXT);
    INSERT INTO rooms VALUES(42,'Phòng cũ',8);
    INSERT INTO bookings VALUES(99,42,'Hà','Dữ liệu cũ','2026-12-14','09:00','10:00');`);
  old.close();
  const db = createDatabase(path);
  t.after(() => { db.close(); removeTestDirectory(dir); });
  assert.equal(snapshot(db)[0].id, 99);
  assert.equal(snapshot(db)[0].title, 'Dữ liệu cũ');
  assert.equal(snapshot(db)[0].cancelled_at, null);
  assert.equal(snapshot(db)[0].maintenance_id, null);
  assert.equal(db.prepare('SELECT count(*) n FROM rooms').get().n, 1);
});

test('AC01/11: ngày sai, khoảng ngược, thiếu lý do, phòng lạ không ghi gì', t => {
  const {db} = fixture(t);
  for (const patch of [
    {startDate:'2026-02-30'}, {endDate:'2026-12-13'}, {startDate:'14/12/2026'},
    {reason:'   '}, {reason:'a'.repeat(301)}, {roomId:null}, {roomId:1.5}, {roomId:[]},
  ]) assert.throws(() => createMaintenance(db, {...input, ...patch}), rejected(400));
  assert.throws(() => createMaintenance(db, {...input, roomId:999}), rejected(404));
  assert.equal(db.prepare('SELECT count(*) n FROM room_maintenance').get().n, 0);
});

test('AC03: preview chỉ đọc, đúng phạm vi và không lấy lịch đã hủy', t => {
  const {db, add, id} = fixture(t);
  add('2026-12-15', 1, '2026-12-01T00:00:00Z');
  add('2026-12-17'); add('2026-12-15', 2);
  const before = snapshot(db);
  assert.deepEqual(previewMaintenance(db, input).bookings.map(x => x.id), [id]);
  assert.deepEqual(snapshot(db), before);
  assert.equal(db.prepare('SELECT count(*) n FROM room_maintenance').get().n, 0);
});

test('AC04: hủy mềm gồm hai biên; giữ mọi trường gốc, bỏ lịch hủy cũ/phòng khác/ngày ngoài', t => {
  const {db, add} = fixture(t);
  add('2026-12-15'); add('2026-12-16'); add('2026-12-17'); add('2026-12-15', 2);
  add('2026-12-15', 1, '2026-12-01T00:00:00Z');
  const before = snapshot(db);
  const result = createMaintenance(db, input);
  assert.equal(result.affectedCount, 3);
  const after = snapshot(db);
  assert.equal(after.length, before.length);
  after.forEach((row, index) => {
    const original = before[index];
    for (const key of ['id','room_id','owner','title','date','start_time','end_time']) assert.equal(row[key], original[key]);
    if (index < 3) { assert.ok(row.cancelled_at); assert.equal(row.maintenance_id, result.id); }
    else assert.deepEqual(row, original);
  });
});

test('AC02: giao ngày biên bị chặn; ngày kế tiếp/phòng khác được; đợt hủy không cản', t => {
  const {db} = fixture(t);
  const first = createMaintenance(db, input);
  assert.throws(() => createMaintenance(db, {...input,startDate:'2026-12-16',endDate:'2026-12-18'}), rejected(409));
  assert.throws(() => createMaintenance(db, {...input,startDate:'2026-12-13',endDate:'2026-12-14'}), rejected(409));
  createMaintenance(db, {...input,startDate:'2026-12-17',endDate:'2026-12-17'});
  createMaintenance(db, {...input,roomId:2});
  cancelMaintenance(db, first.id);
  createMaintenance(db, input);
  assert.equal(db.prepare('SELECT count(*) n FROM room_maintenance').get().n, 4);
});

test('AC04: lỗi UPDATE rollback cả đợt mới lẫn các lịch', t => {
  const {db} = fixture(t);
  const before = snapshot(db);
  db.exec("CREATE TRIGGER fail_cancel BEFORE UPDATE ON bookings BEGIN SELECT RAISE(ABORT,'test rollback'); END");
  assert.throws(() => createMaintenance(db, input), /test rollback/);
  assert.equal(db.prepare('SELECT count(*) n FROM room_maintenance').get().n, 0);
  assert.deepEqual(snapshot(db), before);
});

test('AC08: hủy đợt chỉ cập nhật đợt, không phục hồi/đổi/xóa lịch; không hủy lặp', t => {
  const {db} = fixture(t);
  const created = createMaintenance(db, input);
  const before = snapshot(db);
  cancelMaintenance(db, created.id);
  assert.deepEqual(snapshot(db), before);
  assert.ok(db.prepare('SELECT cancelled_at FROM room_maintenance WHERE id=?').get(created.id).cancelled_at);
  assert.throws(() => cancelMaintenance(db, created.id), rejected(409));
  assert.throws(() => cancelMaintenance(db, 999), rejected(404));
});

async function httpFixture(t) {
  const data = fixture(t);
  const server = createApp(data.db);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (path, method = 'GET', body) => {
    const response = await fetch(base + path, {method, body:body === undefined ? undefined : JSON.stringify(body)});
    return {status:response.status, body:await response.json()};
  };
  return {...data, call, base};
}
const booking = date => ({roomId:1,owner:'Nam',title:'Đặt mới',date,startTime:'11:00',endTime:'12:00'});

test('HTTP AC05/06: chặn đặt đầu/giữa/cuối và đổi giờ trực tiếp, không đổi DB', async t => {
  const {db, id, call} = await httpFixture(t);
  assert.equal((await call('/api/maintenance','POST',input)).status, 201);
  const before = snapshot(db);
  for (const date of ['2026-12-14','2026-12-15','2026-12-16']) {
    const result = await call('/api/bookings','POST',booking(date));
    assert.equal(result.status, 409); assert.match(result.body.error, /bảo trì/);
  }
  const changed = await call(`/api/bookings/${id}/reschedule`,'PATCH',{startTime:'13:00',endTime:'14:00'});
  assert.equal(changed.status,409); assert.match(changed.body.error,/bảo trì/);
  assert.deepEqual(snapshot(db),before);
  assert.equal((await call('/api/bookings?owner=Nam')).body.length,0);
  assert.equal((await call('/api/maintenance/affected-bookings?owner=Nam')).body[0].id,id);
  assert.equal((await call('/api/maintenance/affected-bookings?owner=Hà')).body.length,0);
});

test('HTTP AC05/06: phòng khác/ngày ngoài cho phép; cả lịch active nhập ngoài cũng chặn đổi giờ', async t => {
  const {db, add, call} = await httpFixture(t);
  await call('/api/maintenance','POST',input);
  const legacyId = add('2026-12-15'); // Mô phỏng import ngoài API sau khi đã tạo đợt.
  const before = snapshot(db);
  assert.equal((await call(`/api/bookings/${legacyId}/reschedule`,'PATCH',{startTime:'13:00',endTime:'14:00'})).status,409);
  assert.deepEqual(snapshot(db),before);
  assert.equal((await call('/api/bookings','POST',booking('2026-12-13'))).status,201);
  assert.equal((await call('/api/bookings','POST',booking('2026-12-17'))).status,201);
  assert.equal((await call('/api/bookings','POST',{...booking('2026-12-14'),roomId:2})).status,201);
});

test('HTTP AC08: sau hủy đợt đặt lại được, lịch cũ vẫn hủy, lịch sử còn', async t => {
  const {db,id,call} = await httpFixture(t);
  const created = await call('/api/maintenance','POST',input);
  assert.equal((await call(`/api/maintenance/${created.body.id}/cancel`,'PATCH')).status,200);
  assert.equal((await call('/api/bookings','POST',{...booking('2026-12-14'),startTime:'09:00',endTime:'10:00'})).status,201);
  assert.ok(db.prepare('SELECT cancelled_at FROM bookings WHERE id=?').get(id).cancelled_at);
  assert.equal((await call('/api/maintenance/affected-bookings?owner=Nam')).body.length,1);
  assert.equal((await call('/api/rooms')).body[0].maintenance.length,0);
});

test('HTTP AC01/02/11: JSON sai, null, ngày sai và hai đợt đồng thời', async t => {
  const {call,base} = await httpFixture(t);
  assert.equal((await fetch(base+'/api/maintenance',{method:'POST',body:'{'})).status,400);
  assert.equal((await call('/api/maintenance','POST',null)).status,400);
  assert.equal((await call('/api/bookings','POST',booking('2026-02-30'))).status,400);
  assert.equal((await call('/api/bookings','POST',{...booking('2026-12-17'),roomId:[1]})).status,400);
  const results = await Promise.all([1,2].map(() => call('/api/maintenance','POST',input)));
  assert.deepEqual(results.map(x => x.status).sort(),[201,409]);
  assert.equal((await call('/api/maintenance')).body.length,1);
});

test('AC05: đợt một ngày chặn chính ngày đó', async t => {
  const {call} = await httpFixture(t);
  await call('/api/maintenance','POST',{...input,endDate:input.startDate});
  assert.equal((await call('/api/bookings','POST',booking(input.startDate))).status,409);
  assert.equal((await call('/api/bookings','POST',booking('2026-12-15'))).status,201);
});

test('AC09: mở lại DB file giữ đợt và lịch hủy, không mất dòng gốc', t => {
  const dir = mkdtempSync(join(tmpdir(),'bai15-persistence-'));
  t.after(() => removeTestDirectory(dir));
  const path = join(dir,'data.db');
  copyFileSync(new URL('../../evidence/before.db',import.meta.url),path);
  let db = createDatabase(path);
  const created = createMaintenance(db,input);
  const afterCreate = snapshot(db);
  db.close();
  db = createDatabase(path);
  assert.deepEqual(snapshot(db),afterCreate);
  assert.equal(db.prepare('SELECT count(*) n FROM room_maintenance').get().n,1);
  cancelMaintenance(db,created.id);
  db.close();
  db = createDatabase(path);
  assert.deepEqual(snapshot(db),afterCreate);
  assert.ok(db.prepare('SELECT cancelled_at FROM room_maintenance').get().cancelled_at);
  assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
  db.close();
});
