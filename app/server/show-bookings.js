import {createDatabase} from './db.js';
const db = createDatabase();

console.table(db.prepare('SELECT * FROM bookings ORDER BY id').all());
