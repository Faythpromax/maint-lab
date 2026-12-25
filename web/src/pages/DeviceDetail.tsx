// W04: chi tiết thiết bị, tải QR (chỉ chứa mã thiết bị) và lịch sử phiếu
import QRCode from 'qrcode'
import { Link, useNavigate } from 'react-router'
import { listAssets, listInspections } from '../api'
import { LoadError, Skeleton } from '../components/Feedback'
import { fmt, STATUS } from '../format'
import { useLoad } from '../useLoad'

// Server không có route riêng cho một thiết bị: lọc từ hai danh sách
async function loadDevice(id: string) {
  const [assets, inspections] = await Promise.all([listAssets(), listInspections()])
  const asset = assets.find((a) => a.id === id)
  return {
    asset,
    history: inspections.filter((t) => t.asset.id === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    qr: asset ? await QRCode.toDataURL(asset.code, { width: 240 }) : '',
  }
}

export default function DeviceDetail({ id, onExpire }: { id: string; onExpire: () => void }) {
  const navigate = useNavigate()
  const { data, error, reload } = useLoad(() => loadDevice(id), onExpire)
  const back = <Link className="crumb" to="/devices">← Quay lại danh sách thiết bị (W03)</Link>

  if (error) return <>{back}<LoadError title="Không tải được thiết bị" error={error} onRetry={reload} /></>
  if (!data) return <>{back}<Skeleton /></>
  const { asset, history, qr } = data
  if (!asset) return <>{back}<div className="card empty"><h3>Thiết bị không tồn tại</h3></div></>

  const create = <Link className="btn primary" to={`/tickets/new?device=${asset.id}`}>Tạo phiếu cho thiết bị này</Link>
  const open = { state: { from: `/devices/${id}` } }

  return (
    <>
      {back}
      <div className="card row" style={{ marginTop: 16, flexWrap: 'wrap' }}>
        <div>
          <div className="crumb">{asset.code}</div>
          <h1>{asset.name}</h1>
          <p className="muted">Vị trí lắp đặt: {asset.location || '—'}</p>
          {create}
        </div>
        <div style={{ textAlign: 'center' }}>
          <img src={qr} width={240} height={240} alt={`Mã QR của thiết bị ${asset.code}`} />
          <p className="muted">QR chỉ chứa mã thiết bị.</p>
          <a className="btn" href={qr} download={`QR-${asset.code}.png`}>Tải QR</a>
        </div>
      </div>

      <h2>Lịch sử phiếu kiểm tra</h2>
      {history.length === 0 ? (
        <div className="card empty">
          <h3>Chưa có phiếu</h3>
          {create}
        </div>
      ) : (
        <div className="card table">
          <table>
            <thead><tr><th>Mã phiếu</th><th>Người nhận</th><th>Trạng thái</th><th>Hạn hoàn thành</th><th /></tr></thead>
            <tbody>
              {history.map((t) => (
                <tr key={t.id} onClick={() => navigate(`/tickets/${t.id}`, open)}>
                  <td><strong>{t.code}</strong></td>
                  <td>{t.assignee.name}</td>
                  <td>{STATUS[t.status]}</td>
                  <td>{fmt(t.dueAt, true)}</td>
                  <td><Link to={`/tickets/${t.id}`} {...open} onClick={(e) => e.stopPropagation()}>Xem chi tiết</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
