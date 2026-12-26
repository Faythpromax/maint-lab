import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ApiError, createInspection, errorText, listAssets, listTechnicians } from '../api'
import { LoadError } from '../components/Feedback'
import { IconAlert, IconInfo, IconRefresh, IconSave } from '../components/Icons'
import { useLoad } from '../useLoad'

type Errors = { assetId?: string; assigneeId?: string; dueAt?: string }

// W05: tạo & giao phiếu — kiểm tra ô nhập → gọi API → chỉ báo thành công khi server xác nhận
export default function NewTicket({ device, onExpire }: { device: string; onExpire: () => void }) {
  const navigate = useNavigate()
  const { data, error: loadError, reload } = useLoad(() => Promise.all([listAssets(), listTechnicians()]), onExpire)
  const assets = data?.[0].filter((a) => a.active) ?? []
  const technicians = data?.[1] ?? []
  const [f, setF] = useState({ assetId: device, assigneeId: '', dueAt: '', note: '' })
  const [errors, setErrors] = useState<Errors>({})
  const [saving, setSaving] = useState(false)
  const [apiError, setApiError] = useState<{ kind: string; text: string } | null>(null)
  // Chỉ tự chọn thiết bị đầu khi không có ?device=; mã lạ hoặc đã ngưng thì để trống, tránh giao nhầm máy
  const assetId = assets.some((a) => a.id === f.assetId) ? f.assetId : device ? '' : assets[0]?.id ?? ''

  const noAsset = assets.length ? 'Vui lòng chọn thiết bị.' : 'Chưa có thiết bị để giao phiếu.'

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setF({ ...f, [k]: e.target.value })

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (saving || !data) return
    const next: Errors = {}
    if (!assetId) next.assetId = noAsset
    if (!f.assigneeId) next.assigneeId = 'Vui lòng chọn kỹ thuật viên được giao thực hiện phiếu.'
    if (!f.dueAt) next.dueAt = 'Vui lòng đặt hạn hoàn thành cho phiếu kiểm tra.'
    else if (Number.isNaN(Date.parse(f.dueAt)) || Date.parse(f.dueAt) < Date.now()) next.dueAt = 'Hạn hoàn thành không hợp lệ (phải sau thời điểm hiện tại).'
    setErrors(next)
    if (next.assetId || next.assigneeId || next.dueAt) return

    setSaving(true); setApiError(null)
    try {
      const created = await createInspection({ assetId, assignedTo: f.assigneeId, dueAt: new Date(f.dueAt).toISOString(), note: f.note })
      navigate(`/tickets/${created.id}`, { replace: true, state: { created: true } })
    } catch (err) {
      const kind = err instanceof ApiError ? err.kind : 'network'
      if (kind === 'session') return onExpire()
      setApiError({ kind, text: kind === 'forbidden' ? 'Bạn không có quyền tạo phiếu.' : errorText(err) })
      setSaving(false)
    }
  }

  // ?device= lạ hoặc đã ngưng: báo ngay tại ô, không đợi bấm lưu
  const assetError = errors.assetId ?? (data && device && !assetId ? noAsset : undefined)

  const head = (id: string, text: string, value: string, bad?: string) => (
    <div className={bad ? 'flabel invalid' : 'flabel'}>
      <label htmlFor={id}>{text} <span className="req">*</span></label>
      {bad && <span>{value ? 'Không hợp lệ' : 'Bắt buộc'}</span>}
    </div>
  )
  const control = (id: string, bad?: string) => ({ id, className: bad ? 'bad' : '', 'aria-invalid': !!bad, 'aria-describedby': bad ? `${id}-err` : undefined })
  const fieldError = (id: string, bad?: string) => bad && <div className="err" id={`${id}-err`}><IconInfo />{bad}</div>

  return (
    <>
      <div className="crumbbar row">
        <span>Phiếu kiểm tra / <b>Tạo và giao phiếu mới</b></span>
        {saving ? <span className="fetching"><span className="spin" />Đang xử lý yêu cầu...</span>
          : apiError?.kind === 'network' ? <span className="chip bad">Lỗi kết nối máy chủ</span>
          : Object.keys(errors).length ? <span className="chip bad">Xác thực không thành công</span> : null}
      </div>
      <div className="stat-head">
        <h1>Tạo và giao phiếu</h1>
        <p>Phân công kỹ thuật viên thực hiện kiểm tra và bảo trì cho thiết bị.</p>
      </div>

      <form className="ticket" onSubmit={submit}>
        {loadError ? <LoadError title="Không tải được thiết bị và kỹ thuật viên" error={loadError} onRetry={reload} /> : null}
        {apiError && (
          <div className="banner save" role="alert">
            <span className="tile"><IconAlert /></span>
            <div className="grow">
              <strong>Không thể lưu phiếu</strong>
              <p>{apiError.text}</p>
              {apiError.kind === 'conflict' && <Link to="/tickets">Xem danh sách phiếu (W06)</Link>}
            </div>
            {apiError.kind !== 'conflict' && apiError.kind !== 'invalid' && <button className="btn sm danger"><IconRefresh />Thử lại</button>}
          </div>
        )}

        <div className="card">
          {head('assetId', 'Thiết bị', assetId, assetError)}
          <select {...control('assetId', assetError)} value={assetId} disabled={saving || !data} onChange={set('assetId')}>
            {!assetId && <option value="">-- Chọn thiết bị --</option>}
            {assets.map((d) => <option key={d.id} value={d.id}>{d.code} - {d.name}{d.location && ` (${d.location})`}</option>)}
          </select>
          {fieldError('assetId', assetError)}
          {!assetError && <p className="hint">Mã QR của thiết bị sẽ dùng để đối chiếu khi kỹ thuật viên đến hiện trường.</p>}

          {head('assigneeId', 'Kỹ thuật viên thực hiện', f.assigneeId, errors.assigneeId)}
          <select {...control('assigneeId', errors.assigneeId)} value={f.assigneeId} disabled={saving || !data} onChange={set('assigneeId')}>
            <option value="">-- Chọn kỹ thuật viên phụ trách --</option>
            {technicians.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.email})</option>)}
          </select>
          {fieldError('assigneeId', errors.assigneeId)}

          {head('dueAt', 'Hạn hoàn thành (due_at)', f.dueAt, errors.dueAt)}
          <input {...control('dueAt', errors.dueAt)} type="datetime-local" value={f.dueAt} disabled={saving} onChange={set('dueAt')} />
          {fieldError('dueAt', errors.dueAt)}

          <div className="flabel">
            <label htmlFor="note">Ghi chú hướng dẫn <small>(Không bắt buộc)</small></label>
          </div>
          <textarea id="note" rows={3} placeholder="Nhập lưu ý hoặc hướng dẫn kiểm tra bổ sung cho kỹ thuật viên..." value={f.note} disabled={saving} onChange={set('note')} />

          <div className="actions">
            <button type="button" className="btn" disabled={saving} onClick={() => history.back()}>Hủy</button>
            <button className="btn primary" disabled={saving || !data}>
              {saving ? <><span className="spin" />Đang lưu...</> : <><IconSave />Lưu và giao</>}
            </button>
          </div>
        </div>
      </form>
    </>
  )
}
