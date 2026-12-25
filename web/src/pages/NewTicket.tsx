import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ApiError, createInspection, errorText, listAssets, listTechnicians } from '../api'
import { LoadError } from '../components/Feedback'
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

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setF({ ...f, [k]: e.target.value })

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (saving || !data) return
    const next: Errors = {}
    if (!assetId) next.assetId = assets.length ? 'Vui lòng chọn thiết bị.' : 'Chưa có thiết bị để giao phiếu.'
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

  const cls = (bad?: string) => (bad ? 'bad' : '')
  return (
    <>
      <div className="crumb">Phiếu kiểm tra / Tạo và giao phiếu mới</div>
      <h1>Tạo và giao phiếu</h1>
      <p className="muted">Phân công kỹ thuật viên thực hiện kiểm tra và bảo trì định kỳ cho thiết bị.</p>

      <form className="card" style={{ maxWidth: 640 }} onSubmit={submit}>
        {loadError ? <LoadError title="Không tải được thiết bị và kỹ thuật viên" error={loadError} onRetry={reload} /> : null}
        {apiError && (
          <div className="banner" role="alert">
            <span>{apiError.text}</span>
            {apiError.kind === 'conflict' && <Link to="/tickets">Xem danh sách phiếu (W06)</Link>}
            {apiError.kind !== 'conflict' && apiError.kind !== 'invalid' && <button className="btn">Thử lại</button>}
          </div>
        )}

        <label style={{ marginTop: 0 }}>Thiết bị *</label>
        <select className={cls(errors.assetId)} value={assetId} disabled={saving || !data} onChange={set('assetId')}>
          {!assetId && <option value="">-- Chọn thiết bị --</option>}
          {assets.map((d) => <option key={d.id} value={d.id}>{d.code} - {d.name}</option>)}
        </select>
        {errors.assetId && <div className="err">{errors.assetId}</div>}

        <label>Kỹ thuật viên thực hiện *</label>
        <select className={cls(errors.assigneeId)} value={f.assigneeId} disabled={saving || !data} onChange={set('assigneeId')}>
          <option value="">-- Chọn kỹ thuật viên phụ trách --</option>
          {technicians.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.email})</option>)}
        </select>
        {errors.assigneeId && <div className="err">{errors.assigneeId}</div>}

        <label>Hạn hoàn thành (due_at) *</label>
        <input type="datetime-local" className={cls(errors.dueAt)} value={f.dueAt} disabled={saving} onChange={set('dueAt')} />
        {errors.dueAt && <div className="err">{errors.dueAt}</div>}

        <label>Ghi chú hướng dẫn (không bắt buộc)</label>
        <textarea rows={3} value={f.note} disabled={saving} onChange={set('note')} />

        <div className="actions">
          <button type="button" className="btn" disabled={saving} onClick={() => history.back()}>Hủy</button>
          <button className="btn primary" disabled={saving || !data}>
            {saving ? <><span className="spin" />Đang lưu...</> : 'Lưu và giao'}
          </button>
        </div>
      </form>
    </>
  )
}
