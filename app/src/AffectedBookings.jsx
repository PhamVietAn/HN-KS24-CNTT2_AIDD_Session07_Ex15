import {useEffect, useState} from 'react';
import {formatDate} from './dates.js';

export default function AffectedBookings() {
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/maintenance/affected-bookings?owner=Nam', {signal:controller.signal})
      .then(response => { if (!response.ok) throw new Error('Không tải được lịch bị hủy do bảo trì'); return response.json(); })
      .then(setItems).catch(e => { if (e.name !== 'AbortError') setError(e.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);
  return <section className="affected-section" aria-label="Lịch đã hủy do bảo trì">
    <h2>Lịch đã hủy do bảo trì</h2>
    {error && <p role="alert" className="error-text">{error}</p>}
    {loading ? <p>Đang tải lịch bị ảnh hưởng…</p> : items.length === 0 ? <p>Không có lịch bị hủy do bảo trì.</p> : <div className="booking-list">{items.map(item => <article className="booking-card affected-card" key={item.id}>
      <div className="booking-card-main"><h3 className="booking-title">{item.title}</h3><span className="badge cancelled">Đã hủy do bảo trì</span></div>
      <p className="booking-room">{item.roomName}</p>
      <p className="booking-time">{formatDate(item.date)} · {item.startTime}–{item.endTime}</p>
      <p>Lý do: {item.reason}</p>
      <p className="status-text">Lịch không còn giữ chỗ. {item.maintenanceCancelledAt ? 'Đợt bảo trì đã hủy; lịch này không tự khôi phục.' : 'Bạn có thể đặt phòng khác hoặc chọn ngày ngoài đợt bảo trì.'}</p>
    </article>)}</div>}
  </section>;
}
