// W07: chi tiết phiếu & lịch sử — chỉ xem, không có thao tác ghi
import { Link, useLocation } from 'react-router'
import { ApiError, getInspection, photoBlob } from '../api'
import type { Photo } from '../api'
import { LoadError, Skeleton } from '../components/Feedback'
import { fmt, STATUS } from '../format'
import { useLoad } from '../useLoad'

export default function TicketDetail({ id, onExpire }: { id: string; onExpire: () => void }) {
  // Nơi đã mở màn này (W06 kèm bộ lọc hoặc W04); mở thẳng URL thì về W06
  const state = useLocation().state as { from?: string; created?: boolean } | null
  const { data: t, error, reload } = useLoad(() => getInspection(id), onExpire)
  const back = <Link className="crumb" to={state?.from ?? '/tickets'}>← Quay lại</Link>

  if (error) {
    const denied = error instanceof ApiError && (error.kind === 'forbidden' || error.kind === 'notFound')
    return (
      <>
        {back}
        {denied
          ? <div className="card empty"><h3>Không xem được phiếu này</h3></div>
          : <LoadError title="Không tải được phiếu" error={error} onRetry={reload} />}
      </>
    )
  }
  if (!t) return <>{back}<Skeleton /></>

  // events cũ trước nên lần nộp gần nhất là phần tử cuối
  const submitNote = t.events.filter((e) => e.to === 'submitted').at(-1)?.reason

  return (
    <>
      {back}
      {state?.created && <div className="banner ok">Đã giao phiếu {t.code}. Trạng thái: {STATUS[t.status]}</div>}
      <h1>Phiếu {t.code}</h1>
      <div className="card">
        <p><strong>Trạng thái:</strong> {STATUS[t.status]}</p>
        <p><strong>Thiết bị:</strong> {t.asset.code} - {t.asset.name}{t.asset.location && ` • ${t.asset.location}`}</p>
        <p><strong>Người nhận:</strong> {t.assignee.name} ({t.assignee.email})</p>
        <p><strong>Hạn hoàn thành:</strong> {fmt(t.dueAt, true)}</p>
        <p><strong>Ghi chú giao việc:</strong> {t.note || '—'}</p>
        <p><strong>Ghi chú nộp:</strong> {submitNote || '—'}</p>
      </div>

      <h2>Ảnh hiện trường</h2>
      {t.photos.length === 0 ? <div className="card empty">Chưa có ảnh</div> : (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
          {t.photos.map((p) => <PhotoCard key={p.id} photo={p} onExpire={onExpire} />)}
        </div>
      )}

      <h2>Lịch sử sự kiện</h2>
      <div className="card table">
        <table>
          <thead><tr><th>Thời điểm</th><th>Người thực hiện</th><th>Trạng thái</th><th>Lý do / ghi chú</th></tr></thead>
          <tbody>
            {t.events.map((e) => (
              <tr key={e.id} style={{ cursor: 'auto' }}>
                <td>{fmt(e.createdAt, true)}</td>
                <td>{e.actor.name}</td>
                <td>{e.from ? `${STATUS[e.from]} → ` : ''}{STATUS[e.to]}</td>
                <td>{e.reason || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

function PhotoCard({ photo, onExpire }: { photo: Photo; onExpire: () => void }) {
  const { data: blob, error, reload } = useLoad(() => photoBlob(photo.id), onExpire)
  return (
    <figure className="card" style={{ margin: 0, width: 320 }}>
      {error ? <LoadError title="Không tải được ảnh" error={error} onRetry={reload} />
        : !blob ? <div className="skel" style={{ height: 180 }} />
          : (
            <img alt={`Ảnh nộp lúc ${fmt(photo.createdAt, true)}`} style={{ width: '100%' }}
              ref={(img) => {
                if (!img) return
                const url = URL.createObjectURL(blob)
                img.src = url
                return () => URL.revokeObjectURL(url)
              }} />
          )}
      <figcaption>
        <div>{photo.uploader.name} • {fmt(photo.createdAt, true)}</div>
        <div className="muted">brightness: {photo.brightness ?? '—'} • analysis_version: {photo.analysisVersion ?? '—'}</div>
      </figcaption>
    </figure>
  )
}
