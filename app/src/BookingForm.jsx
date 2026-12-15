import {useEffect, useState} from 'react';
import {formatDate} from './dates.js';

const empty = {roomId: '1', owner: 'Nam', title: '', date: '2026-12-16', startTime: '09:00', endTime: '10:00'};

export default function BookingForm({initialRoomId}) {
  const [rooms, setRooms] = useState([]);
  const [form, setForm] = useState({...empty, roomId: initialRoomId ? String(initialRoomId) : empty.roomId});
  const [message, setMessage] = useState('');

  useEffect(() => {
    fetch('/api/rooms').then((response) => { if (!response.ok) throw new Error('Không tải được danh sách phòng'); return response.json(); }).then(setRooms).catch(e => setMessage(e.message));
  }, []);

  const field = (name) => ({value: form[name], onChange: (event) => setForm({...form, [name]: event.target.value})});

  const submit = async (event) => {
    event.preventDefault();
    try {
      const response = await fetch('/api/bookings', {method: 'POST', body: JSON.stringify(form)});
      const result = await response.json();
      setMessage(response.ok ? 'Đã đặt phòng' : result.error);
    } catch { setMessage('Không kết nối được máy chủ, vui lòng thử lại'); }
  };

  return (
    <form onSubmit={submit}>
      <label>Phòng <select {...field('roomId')}>{rooms.map((room) => <option key={room.id} value={room.id}>{room.name}</option>)}</select></label>
      <label>Nội dung <input {...field('title')} /></label>
      <label>Ngày <input type="date" {...field('date')} /></label>
      {rooms.find(room => String(room.id) === form.roomId)?.maintenance?.filter(item => item.start_date <= form.date && item.end_date >= form.date).map(item =>
        <p className="maintenance-warning" key={item.id}>Phòng bảo trì {formatDate(item.start_date)} – {formatDate(item.end_date)}. Lý do: {item.reason}. Vui lòng chọn ngày hoặc phòng khác.</p>)}
      <label>Từ <input type="time" {...field('startTime')} /></label>
      <label>Đến <input type="time" {...field('endTime')} /></label>
      <button>Đặt phòng</button>
      <p role="status">{message}</p>
    </form>
  );
}
