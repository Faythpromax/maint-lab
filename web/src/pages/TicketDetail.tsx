// W07: chi tiết phiếu & lịch sử — chỉ xem, không có thao tác ghi
import { Link, useLocation } from 'react-router'
import { ApiError, errorText, getInspection, photoBlob } from '../api'
import type { InspectionDetail, Photo } from '../api'
import { LoadError } from '../components/Feedback'
import { IconArrowLeft, IconBan, IconCamera, IconClock, IconImage, IconInfo, IconLock, IconRefresh, IconSad } from '../components/Icons'
import StatusBadge from '../components/StatusBadge'
import { avatarText, brightnessLevel, eventTitle, fmt, isOverdue, shortName, splitName, STATUS } from '../format'
import { useLoad } from '../useLoad'

const at = (iso: string) => fmt(iso, true).replace(' ', ' • ')

export default function TicketDetail({ id, onExpire }: { id: string; onExpire: () => void }) {
  // Nơi đã mở màn này (W06 kèm bộ lọc hoặc W04); mở thẳng URL thì về W06
  const state = useLocation().state as { from?: string; created?: boolean } | null
  const { data: t, error, reload } = useLoad(() => getInspection(id), onExpire)
  const from = state?.from ?? '/tickets'
  const back = <Link className="btn sm" to={from}><IconArrowLeft />Quay lại</Link>

  if (error) {
    const denied = error instanceof ApiError && (error.kind === 'forbidden' || error.kind === 'notFound')
    return (
      <>
        <div className="topbar">{back}</div>
        <div className="card empty plain gone narrow" role="alert">
          <div className="ring bad-ring">{denied ? <IconBan /> : <IconSad />}</div>
          <h3>{denied ? 'Không xem được phiếu này' : 'Không tải được phiếu'}</h3>
          <p>{denied ? 'Phiếu không tồn tại hoặc tài khoản của bạn không được phép xem.' : errorText(error)}</p>
          {denied
            ? <Link className="btn primary" to="/tickets">Quay lại danh sách phiếu (W06)</Link>
            : <button type="button" className="btn primary" onClick={reload}><IconRefresh />Thử lại</button>}
        </div>
      </>
    )
  }
  if (!t) return <Loading back={back} />

  const submitted = (t.status === 'submitted' || t.status === 'approved') && t.submittedAt
  const onTime = submitted && Date.parse(submitted) <= Date.parse(t.dueAt)
  const { person, team } = splitName(t.assignee.name)

  return (
    <>
      <div className="topbar">
        <div className="trail">
          {back}<i>/</i><span>Phiếu kiểm tra</span><i>/</i><span className="mono">{t.code}</span>
        </div>
        <div className="webnote">
          <IconInfo />
          <span>Màn hình web chỉ để theo dõi. <strong>Việc duyệt thực hiện trên ứng dụng desktop (D03)</strong></span>
        </div>
      </div>
      {state?.created && <div className="banner ok">Đã giao phiếu {t.code}. Trạng thái: {STATUS[t.status]}</div>}

      <section className="card summary">
        <div className="row">
          <div className="title">
            <h1 className="mono">Mã phiếu: {t.code}</h1>
            <StatusBadge status={t.status} />
            <span className="muted mono">Tạo lúc: {fmt(t.createdAt, true)}</span>
          </div>
          <span className="tag">Revision: <b className="mono">{t.revision}</b></span>
        </div>
        <div className="facts">
          <div>
            <small className="label">Thiết bị kiểm tra</small>
            <strong className="mono">{t.asset.code}</strong>
            <span className="sub">{t.asset.name}</span>
            {t.asset.location && <small>{t.asset.location}</small>}
          </div>
          <div>
            <small className="label">Kỹ thuật viên được giao</small>
            <div className="person"><span className="avatar" aria-hidden="true">{avatarText(t.assignee.name)}</span><strong>{person}</strong></div>
            <span className="sub mono">{t.assignee.email}</span>
            {team && <small>{team}</small>}
          </div>
          <div>
            <small className="label">Hạn hoàn thành</small>
            <strong className="mono">{at(t.dueAt)}</strong>
            {submitted
              ? <div className={onTime ? 'done' : 'late'}>Đã nộp lúc {fmt(submitted, true)} ({onTime ? 'Đúng hạn' : 'Trễ hạn'})</div>
              : isOverdue(t) && <div className="late">Quá hạn</div>}
          </div>
          <div>
            <small className="label">Ghi chú giao việc</small>
            <p>{t.note || '—'}</p>
            {t.events[0] && <small>Tạo bởi: {t.events[0].actor.name}</small>}
          </div>
        </div>
      </section>

      <div className="split">
        <section className="card panel">
          <div className="panel-head">
            <IconImage />
            <h2>Hình ảnh hiện trường (Bằng chứng kiểm tra)</h2>
            {t.photos.length > 0 && <span className="mono">{t.photos.length} ảnh</span>}
          </div>
          {t.photos.length === 0
            ? (
              <div className="no-photo">
                <div className="ring"><IconCamera /></div>
                <strong>Chưa có ảnh</strong>
              </div>
            )
            : t.photos.map((p) => <PhotoCard key={p.id} photo={p} onExpire={onExpire} />)}
        </section>
        <History ticket={t} />
      </div>
    </>
  )
}

function History({ ticket }: { ticket: InspectionDetail }) {
  return (
    <section className="card panel">
      <div className="panel-head">
        <IconClock />
        <h2>Lịch sử sự kiện</h2>
        <span className="mono">{ticket.events.length} sự kiện</span>
      </div>
      {/* API trả cũ trước; hiện mới nhất ở trên */}
      <ol className="timeline">
        {ticket.events.toReversed().map((e) => (
          <li key={e.id} className={e.to}>
            <div className="event">
              <div className="row"><strong>{eventTitle(e.from, e.to)}</strong><span className="mono">{e.to}</span></div>
              <div>
                {e.actor.id === ticket.assignee.id ? 'Kỹ thuật viên' : 'Quản lý'}: <span className="who-chip mono">{shortName(e.actor.email)}</span> ({splitName(e.actor.name).person})
              </div>
              <time dateTime={e.createdAt}>{at(e.createdAt)}</time>
              {e.reason && <div className="reason">{e.reason}</div>}
            </div>
          </li>
        ))}
      </ol>
      <div className="rule">
        <b><IconLock />Quy chuẩn phê duyệt</b>
        Các thao tác <strong>Duyệt phiếu</strong> hoặc <strong>Trả lại (kèm lý do)</strong> bắt buộc thực hiện trên ứng dụng desktop (D03). Giao diện web chỉ để xem.
      </div>
    </section>
  )
}

function PhotoCard({ photo, onExpire }: { photo: Photo; onExpire: () => void }) {
  const { data: blob, error, reload } = useLoad(() => photoBlob(photo.id), onExpire)
  const level = brightnessLevel(photo.brightness)
  const caption = <figcaption>{photo.uploader.name} • {fmt(photo.createdAt, true)}</figcaption>
  return (
    <div className="photo">
      {error ? (
        <figure className="shot broken">
          <LoadError title="Không thể tải hình ảnh hiện trường" error={error} onRetry={reload} />
          {caption}
        </figure>
      ) : (
        <figure className={`shot${blob ? '' : ' pending'}`}>
          {!blob ? <div className="skel" aria-label="Đang tải ảnh" /> : (
            <img alt={`Ảnh nộp lúc ${fmt(photo.createdAt, true)}`}
              ref={(img) => {
                if (!img) return
                const url = URL.createObjectURL(blob)
                img.src = url
                return () => URL.revokeObjectURL(url)
              }} />
          )}
          {caption}
        </figure>
      )}

      <div className={`light ${level}`}>
        <h3><span className="dot" />Kết quả phân tích độ sáng</h3>
        <div className="gauges">
          <div>
            {level === 'none' ? 'Chưa có số đo độ sáng' : (
              <>
                <div className="row"><span>Độ sáng (Brightness):</span><b className="mono">{photo.brightness} / 255</b></div>
                <div className="meter"><i style={{ width: `${(photo.brightness! / 255) * 100}%` }} /></div>
                <div className="scale"><span>0 (Tối đen)</span><b>{level === 'dark' ? 'Ảnh tối' : 'Đủ sáng'}</b><span>255 (Chói)</span></div>
              </>
            )}
          </div>
          <div>
            Thuật toán phân tích:
            <div className="version mono">{photo.analysisVersion ?? '—'}</div>
          </div>
        </div>
        {level === 'dark' && <div className="banner warn"><IconInfo />Ảnh tối, nên chụp lại</div>}
      </div>
    </div>
  )
}

// Khung chờ theo khung 2: thanh đầu, thẻ tóm tắt 4 ô, hai cột
function Loading({ back }: { back: React.ReactNode }) {
  const bar = (width: number, height = 16) => <div className="skel" style={{ width, height, maxWidth: '100%' }} />
  const box = <div className="skel box" />
  return (
    <div className="ticket-detail-skel" aria-busy="true" aria-label="Đang tải">
      <div className="topbar">{back}{bar(384, 32)}</div>
      <div className="card summary">
        <div className="row"><div>{bar(256, 28)}<div style={{ height: 8 }} />{bar(384)}</div>{bar(128, 28)}</div>
        <div className="facts">{[0, 1, 2, 3].map((i) => <div key={i}>{box}</div>)}</div>
      </div>
      <div className="split">
        <div className="card panel">
          <div className="row">{bar(192, 24)}<span className="wait"><span className="spin" />Đang tải hình ảnh từ máy chủ...</span></div>
          <div className="skel big" />{box}
        </div>
        <div className="card panel">{bar(144, 24)}{box}{box}{box}</div>
      </div>
    </div>
  )
}
