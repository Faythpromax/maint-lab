// W04: chi tiết thiết bị, tải QR (chỉ chứa mã thiết bị) và lịch sử phiếu
import QRCode from 'qrcode'
import { Link, useNavigate } from 'react-router'
import { errorText, listAssets, listInspections } from '../api'
import { IconArrowLeft, IconDoc, IconDownload, IconInfo, IconPin, IconPlus, IconRefresh, IconSad } from '../components/Icons'
import StatusBadge from '../components/StatusBadge'
import { fmt } from '../format'
import { useLoad } from '../useLoad'

// Server không có route riêng cho một thiết bị: lọc từ hai danh sách
async function loadDevice(id: string) {
  const asset = (await listAssets()).find((a) => a.id === id)
  // id lạ thì không gọi: server sẽ trả 422 thay vì "Thiết bị không tồn tại."
  const inspections = asset ? await listInspections(asset.id) : []
  return {
    asset,
    // Vẫn lọc ở đây: server cũ bỏ qua assetId
    history: inspections.filter((t) => t.asset.id === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    qr: asset ? await QRCode.toDataURL(asset.code, { width: 240 }) : '',
  }
}

export default function DeviceDetail({ id, onExpire }: { id: string; onExpire: () => void }) {
  const navigate = useNavigate()
  const { data, error, reload } = useLoad(() => loadDevice(id), onExpire)
  const asset = data?.asset

  const trail = (
    <nav className="trail" aria-label="Đường dẫn">
      <Link to="/devices"><IconArrowLeft />Quay lại danh sách thiết bị (W03)</Link>
      {asset && <><i>/</i><span>Chi tiết thiết bị &amp; QR</span><i>/</i><span className="mono">{asset.code}</span></>}
    </nav>
  )

  if (!error && !data) return <Loading />
  if (error || !asset) return (
    <>
      {trail}
      <div className="card empty plain gone" role="alert">
        <div className="ring bad-ring"><IconSad /></div>
        <h3>Không tải được thiết bị</h3>
        <p>{error ? errorText(error) : 'Thiết bị không tồn tại.'}</p>
        <div className="device-actions">
          <Link className="btn primary" to="/devices"><IconArrowLeft />Quay về danh sách thiết bị (W03)</Link>
          <button type="button" className="btn" onClick={reload}><IconRefresh />Thử lại</button>
        </div>
      </div>
    </>
  )

  const { history, qr } = data!
  const create = `/tickets/new?device=${asset.id}`
  const open = { state: { from: `/devices/${id}` } }

  return (
    <>
      {trail}
      <section className="card device">
        <div className="device-info">
          <span className="chip code">{asset.code}</span>
          <h1>{asset.name}</h1>
          <div className="place">
            <IconPin />Vị trí lắp đặt:
            {asset.location ? <span className="chip">{asset.location}</span> : <span>—</span>}
          </div>
          <div className="device-actions">
            <Link className="btn primary" to={create}><IconPlus />Tạo phiếu cho thiết bị này</Link>
            <a className="btn" href={qr} download={`QR-${asset.code}.png`}><IconDownload />Tải QR</a>
          </div>
        </div>
        <div className="qrbox">
          <b>Mã QR nhận diện máy</b>
          <img src={qr} alt={`Mã QR của thiết bị ${asset.code}`} />
          <div className="banner warn"><IconInfo />QR chỉ chứa mã thiết bị.</div>
        </div>
      </section>

      {history.length === 0 ? (
        <div className="card empty plain first">
          <div className="ring doc-ring"><IconDoc /></div>
          <h3>Chưa có phiếu kiểm tra nào</h3>
          <p>Thiết bị này chưa phát sinh phiếu kiểm tra nào. Hãy tạo và giao phiếu đầu tiên cho kỹ thuật viên.</p>
          <Link className="btn primary" to={create}><IconPlus />Tạo phiếu kiểm tra ngay</Link>
        </div>
      ) : (
        <section className="card history">
          <div className="row history-head">
            <div>
              <h2>Lịch sử phiếu kiểm tra của thiết bị</h2>
              <p>Danh sách các phiếu bảo trì đã lập cho máy <b className="mono">{asset.code}</b>. Bấm một dòng để mở chi tiết (W07).</p>
            </div>
            <span className="chip">Tổng: {history.length} phiếu</span>
          </div>
          <div className="scroll">
            <table>
              <thead><tr><th>Mã phiếu</th><th>Kỹ thuật viên phụ trách</th><th>Trạng thái phiếu</th><th>Hạn hoàn thành</th><th>Thao tác</th></tr></thead>
              <tbody>
                {history.map((t) => (
                  <tr key={t.id} onClick={() => navigate(`/tickets/${t.id}`, open)}>
                    <td><span className="code mono">{t.code}</span></td>
                    <td>{t.assignee.name}</td>
                    <td><StatusBadge status={t.status} short /></td>
                    <td>{fmt(t.dueAt, true).replace(' ', ' • ')}</td>
                    <td><Link to={`/tickets/${t.id}`} {...open} onClick={(e) => e.stopPropagation()}>Chi tiết <span aria-hidden="true">→</span></Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="row tfoot">
            <span>Hiển thị {history.length} / {history.length} phiếu bảo trì thuộc thiết bị {asset.code}</span>
            <i>Bấm vào bất kỳ dòng nào để chuyển sang màn hình Chi tiết phiếu (W07)</i>
          </div>
        </section>
      )}
    </>
  )
}

// Khung chờ theo bản thiết kế W04: breadcrumb, thẻ thiết bị + ô QR, bảng lịch sử
function Loading() {
  const bar = (width: number | string, height = 16, pale = false) => (
    <div className={`skel${pale ? ' pale' : ''}`} style={{ width, height, maxWidth: '100%' }} />
  )
  return (
    <div className="device-skel" aria-busy="true" aria-label="Đang tải">
      <div className="trail">{bar(176)}<i>/</i>{bar(128)}</div>
      <div className="card device">
        <div className="device-info">
          {bar(80, 24)}{bar(288, 32)}{bar(224, 20, true)}
          <div className="device-actions">{bar(176, 40)}{bar(144, 40)}</div>
        </div>
        <div className="qrbox">{bar(112)}<div className="skel square" />{bar('100%', 40)}</div>
      </div>
      <div className="card history">
        <div className="row history-head"><div>{bar(240, 20)}{bar(320, 12, true)}</div>{bar(80, 20)}</div>
        <div className="rows">{[0, 1, 2, 3].map((i) => <div key={i}>{bar('100%', 48, true)}</div>)}</div>
      </div>
    </div>
  )
}
