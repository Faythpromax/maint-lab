import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ApiError, createAsset, errorText, listAssets, updateAsset } from '../api'
import type { Asset } from '../api'
import { LoadError, Skeleton } from '../components/Feedback'
import { useLoad } from '../useLoad'

type Errors = { code?: string; name?: string; form?: string; retry?: boolean }

// W03: danh sách thiết bị — tải, tìm kiếm, thêm mới, sửa tên và vị trí
export default function Devices({ onExpire }: { onExpire: () => void }) {
  const navigate = useNavigate()
  const { data: list, error, reload, update } = useLoad(listAssets, onExpire)
  const [q, setQ] = useState('')
  // 'new': thêm mới; một thiết bị: sửa; null: đóng form
  const [editing, setEditing] = useState<Asset | 'new' | null>(null)

  const needle = q.trim().toLowerCase()
  const shown = list?.filter((d) => `${d.code} ${d.name} ${d.location}`.toLowerCase().includes(needle))

  return (
    <>
      <div className="row">
        <div>
          <div className="crumb">Hệ thống / Thiết bị</div>
          <h1>Danh sách thiết bị</h1>
          <p className="muted">Quản lý thông tin thiết bị, in mã QR và điều phối phiếu kiểm tra định kỳ.</p>
        </div>
        <button className="btn primary" disabled={!list} onClick={() => setEditing('new')}>+ Thêm thiết bị</button>
      </div>

      {/* Ô tìm kiếm (mã / tên / vị trí) */}
      <div className="card row" style={{ marginTop: 16, padding: 16 }}>
        <input style={{ maxWidth: 480 }} placeholder="Tìm kiếm theo mã, tên hoặc vị trí thiết bị..."
          value={q} disabled={!list} onChange={(e) => setQ(e.target.value)} />
        <span className="muted">Tổng số: <strong>{list?.length ?? 0}</strong> thiết bị</span>
      </div>

      {/* Nội dung chính theo trạng thái: lỗi API / đang tải / rỗng / không kết quả / bảng */}
      {error ? (
        <LoadError title="Không thể tải danh sách thiết bị" error={error} onRetry={reload} />
      ) : !shown ? (
        <Skeleton />
      ) : list!.length === 0 ? (
        <div className="card empty">
          <h3>Chưa có thiết bị nào trong hệ thống</h3>
          <p className="muted">Hãy thêm thiết bị đầu tiên để tạo mã QR và giao phiếu.</p>
          <button className="btn primary" onClick={() => setEditing('new')}>Thêm thiết bị ngay</button>
        </div>
      ) : shown.length === 0 ? (
        <div className="card empty">
          <h3>Không có kết quả</h3>
          <p className="muted">Không có thiết bị khớp “{q}”. Thử từ khóa khác.</p>
        </div>
      ) : (
        <div className="card table">
          <table>
            <thead><tr><th>Mã thiết bị</th><th>Tên thiết bị</th><th>Vị trí</th><th /></tr></thead>
            <tbody>
              {shown.map((d) => (
                <tr key={d.id} onClick={() => navigate(`/devices/${d.id}`)}>
                  <td><strong>{d.code}</strong></td><td>{d.name}</td><td>{d.location}</td>
                  <td>
                    <button className="btn" onClick={(e) => { e.stopPropagation(); setEditing(d) }}>Sửa</button>{' '}
                    <Link to={`/devices/${d.id}`} onClick={(e) => e.stopPropagation()}>Chi tiết →</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <DeviceForm
          device={editing === 'new' ? undefined : editing}
          onExpire={onExpire}
          onClose={() => setEditing(null)}
          onSaved={(d) => {
            update((l) => [...l.filter((x) => x.id !== d.id), d].sort((a, b) => a.code.localeCompare(b.code)))
            setEditing(null)
          }}
        />
      )}
    </>
  )
}

// Modal thêm/sửa: kiểm tra mã/tên → gọi API → lỗi hiện ngay tại ô, giữ nguyên dữ liệu
function DeviceForm({ device, onClose, onSaved, onExpire }: {
  device?: Asset; onClose: () => void; onSaved: (d: Asset) => void; onExpire: () => void
}) {
  const [f, setF] = useState({ code: device?.code ?? '', name: device?.name ?? '', location: device?.location ?? '' })
  const [errors, setErrors] = useState<Errors>({})
  const [saving, setSaving] = useState(false)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (saving) return
    const next: Errors = {}
    if (!f.code.trim()) next.code = 'Vui lòng nhập mã thiết bị.'
    if (!f.name.trim()) next.name = 'Vui lòng nhập tên thiết bị. Tên không được để trống.'
    setErrors(next)
    if (next.code || next.name) return

    setSaving(true)
    const body = { name: f.name.trim(), location: f.location.trim() }
    try {
      onSaved(await (device ? updateAsset(device.id, body) : createAsset({ code: f.code.trim(), ...body })))
    } catch (err) {
      const kind = err instanceof ApiError ? err.kind : 'network'
      if (kind === 'session') return onExpire()
      setErrors(kind === 'duplicate'
        ? { code: `Mã thiết bị “${f.code.trim()}” đã được sử dụng. Vui lòng chọn mã khác.` }
        : { form: `Không thể lưu thiết bị. ${errorText(err)}`, retry: kind === 'network' })
      setSaving(false)
    }
  }

  return (
    <div className="overlay">
      <form className="card modal" onSubmit={save}>
        <h2 style={{ margin: 0 }}>{device ? `Sửa thiết bị ${device.code}` : 'Thêm thiết bị mới'}</h2>
        {errors.form && (
          <div className="banner" role="alert">
            {errors.form}
            {errors.retry && <button className="btn">Thử lại</button>}
          </div>
        )}

        <label>Mã thiết bị *</label>
        <input className={errors.code ? 'bad' : ''} placeholder="TB-007" value={f.code} disabled={saving || !!device} onChange={set('code')} />
        {errors.code && <div className="err">{errors.code}</div>}

        <label>Tên thiết bị *</label>
        <input className={errors.name ? 'bad' : ''} placeholder="Ví dụ: Máy tiện CNC 3 trục" value={f.name} disabled={saving} onChange={set('name')} />
        {errors.name && <div className="err">{errors.name}</div>}

        <label>Vị trí lắp đặt (tùy chọn)</label>
        <input value={f.location} disabled={saving} onChange={set('location')} />

        <div className="actions">
          <button type="button" className="btn" disabled={saving} onClick={onClose}>Hủy bỏ</button>
          <button className="btn primary" disabled={saving}>
            {saving ? <><span className="spin" />Đang lưu thiết bị...</> : 'Lưu thiết bị'}
          </button>
        </div>
      </form>
    </div>
  )
}
