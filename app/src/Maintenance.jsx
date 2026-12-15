import {useEffect, useState} from 'react';
import {formatDate, today} from './dates.js';

export default function Maintenance() {
  const [rooms, setRooms] = useState([]);
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({roomId: '1', startDate: today(), endDate: today(), reason: ''});
  const [preview, setPreview] = useState(null);
  const [confirmingId, setConfirmingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function load() {
    const responses = await Promise.all([fetch('/api/rooms'), fetch('/api/maintenance')]);
    if (responses.some(response => !response.ok)) throw new Error('Không tải được dữ liệu bảo trì');
    const [roomData, maintenanceData] = await Promise.all(responses.map(response => response.json()));
    setRooms(roomData); setItems(maintenanceData);
  }
  useEffect(() => {
    load().catch(e => setError(e.message)).finally(() => setLoading(false));
  }, []);
  const field = name => ({value: form[name], disabled:busy, onChange:e => {
    setForm({...form, [name]:e.target.value}); setPreview(null); setError(''); setMessage('');
  }});

  async function showPreview(event) {
    event.preventDefault(); setError(''); setMessage(''); setBusy(true); setPreview(null);
    try {
      const query = new URLSearchParams({roomId:form.roomId, startDate:form.startDate, endDate:form.endDate});
      const response = await fetch(`/api/maintenance/preview?${query}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Không thể xem trước');
      setPreview(data.bookings);
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  async function create() {
    if (preview === null || busy) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const response = await fetch('/api/maintenance', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(form)});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Không tạo được đợt bảo trì');
      setMessage(`Đã tạo đợt bảo trì. ${data.affectedCount} lịch đã được hủy, dữ liệu lịch vẫn được lưu.`);
      setPreview(null); setForm(previous => ({...previous, reason:''}));
      await load();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  async function cancel(id) {
    if (busy) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const response = await fetch(`/api/maintenance/${id}/cancel`, {method:'PATCH'});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Không hủy được đợt bảo trì');
      setConfirmingId(null);
      setMessage('Đã hủy đợt bảo trì và mở đặt phòng lại. Các lịch từng bị hủy không tự khôi phục.');
      await load();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  return <section>
    <p className="rooms-subtitle">Bản thực hành không có đăng nhập hay phân quyền. Mọi người đều có thể tạo và hủy đợt bảo trì.</p>
    {error && <p className="error-text" role="alert">{error}</p>}
    {message && <p className="success-text" role="status">{message}</p>}
    {loading ? <p>Đang tải dữ liệu…</p> : <>
      <form onSubmit={showPreview} aria-label="Tạo đợt bảo trì">
        <h2>Tạo đợt bảo trì</h2>
        <label>Phòng bảo trì<select {...field('roomId')} required>{rooms.map(room => <option key={room.id} value={room.id}>{room.name}</option>)}</select></label>
        <div className="booking-edit-fields">
          <label>Ngày đầu<input type="date" required {...field('startDate')} /></label>
          <label>Ngày cuối<input type="date" required {...field('endDate')} /></label>
        </div>
        <p className="status-text">Tính cả ngày đầu và ngày cuối, theo trọn ngày.</p>
        <label>Lý do bảo trì<input required maxLength={300} {...field('reason')} /></label>
        <button className="btn-primary" disabled={busy || rooms.length === 0}>{busy ? 'Đang xử lý…' : 'Xem lịch bị ảnh hưởng'}</button>
        {preview !== null && <div className="maintenance-preview">
          <h3>{preview.length} lịch sẽ bị hủy</h3>
          <p>Mọi lịch còn hiệu lực trong khoảng này sẽ bị hủy khi bạn xác nhận, kể cả lịch vừa được đặt thêm. Dữ liệu lịch vẫn được lưu. Hủy đợt bảo trì sau này không tự khôi phục lịch.</p>
          {preview.length > 0 && <div className="booking-list">{preview.map(booking => <article className="booking-card" key={booking.id}>
            <h3 className="booking-title">{booking.title}</h3>
            <p>{booking.owner} · {formatDate(booking.date)} · {booking.startTime}–{booking.endTime}</p>
          </article>)}</div>}
          <div className="booking-edit-actions">
            <button type="button" className="btn-primary" disabled={busy} onClick={create}>Xác nhận tạo bảo trì</button>
            <button type="button" className="btn-secondary" disabled={busy} onClick={() => setPreview(null)}>Quay lại</button>
          </div>
        </div>}
      </form>
      <h2>Các đợt bảo trì</h2>
      {items.length === 0 ? <p>Chưa có đợt bảo trì nào.</p> : <div className="booking-list">{items.map(item => <article className="booking-card" key={item.id}>
        <div className="booking-card-main"><h3 className="booking-title">{item.roomName}</h3><span className={`badge ${item.cancelled_at ? 'cancelled' : 'scheduled'}`}>{item.cancelled_at ? 'Đã hủy đợt' : 'Chặn đặt trong khoảng ngày'}</span></div>
        <p>{formatDate(item.start_date)} – {formatDate(item.end_date)}</p>
        <p>Lý do: {item.reason}</p>
        <p className="status-text">{item.affectedCount} lịch đã bị hủy do đợt này; dữ liệu vẫn được lưu.</p>
        {!item.cancelled_at && (confirmingId === item.id ? <>
          <p>Hủy đợt sẽ mở đặt phòng lại, không tự khôi phục các lịch đã hủy.</p>
          <div className="booking-actions">
            <button className="btn-primary" disabled={busy} onClick={() => cancel(item.id)}>Xác nhận hủy đợt</button>
            <button className="btn-secondary" disabled={busy} onClick={() => setConfirmingId(null)}>Giữ đợt bảo trì</button>
          </div>
        </> : <button className="btn-secondary" disabled={busy} onClick={() => setConfirmingId(item.id)}>Hủy đợt bảo trì</button>)}
      </article>)}</div>}
    </>}
  </section>;
}
