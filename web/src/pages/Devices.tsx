import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ApiError, createAsset, errorText, listAssets, updateAsset } from '../api'
import type { Asset } from '../api'
import { LoadError } from '../components/Feedback'
import { IconCheck, IconCheckCircle, IconChip, IconInfo, IconOffline, IconPin, IconPlus, IconRefresh, IconSearch, IconX } from '../components/Icons'
import { useLoad } from '../useLoad'

type Errors = { code?: string; name?: string; form?: string; retry?: boolean; duplicate?: boolean }

// W03: danh sách thiết bị — tải, tìm kiếm, thêm mới, sửa tên và vị trí
export default function Devices({ onExpire }: { onExpire: () => void }) {
  const navigate = useNavigate()
  const { data: list, error, reload, update } = useLoad(listAssets, onExpire)
  const [q, setQ] = useState('')
  // 'new': thêm mới; một thiết bị: sửa; null: đóng form
  const [editing, setEditing] = useState<Asset | 'new' | null>(null)
  const addButton = useRef<HTMLButtonElement>(null)
  // Nút đã mở form có thể biến mất sau khi lưu (trạng thái rỗng, dòng rời kết quả tìm): đưa focus về nút thêm
  useEffect(() => {
    if (!editing && document.activeElement === document.body) addButton.current?.focus()
  }, [editing])

  // WebKit không focus nút khi bấm chuột: tự focus để đóng form thì trình duyệt trả focus về đúng nút
  const openForm = (e: React.MouseEvent<HTMLButtonElement>, target: Asset | 'new') => {
    e.currentTarget.focus()
    setEditing(target)
  }

  const needle = q.trim().toLowerCase()
  const shown = list?.filter((d) => `${d.code} ${d.name} ${d.location}`.toLowerCase().includes(needle))

  const empty = list?.length === 0
  const noMatch = !empty && shown?.length === 0

  return (
    <>
      {!!error && <LoadError title="Không thể tải danh sách thiết bị" error={error} />}

      <div className={`row stat-head top${error ? ' dim' : ''}`}>
        <div>
          <div className="crumb">Hệ thống / <b>Thiết bị</b></div>
          <h1>Danh sách thiết bị</h1>
          <p>Quản lý thông tin thiết bị, in mã QR và điều phối phiếu kiểm tra.</p>
        </div>
        <button ref={addButton} className="btn primary" disabled={!list} onClick={(e) => openForm(e, 'new')}><IconPlus />Thêm thiết bị</button>
      </div>

      {/* Ô tìm kiếm (mã / tên / vị trí) */}
      {!error && (
        <div className={`card row searchbar${empty ? ' dim' : ''}`}>
          {!list ? <div className="skel field" /> : (
            <div className="search">
              <IconSearch />
              <input aria-label="Tìm kiếm thiết bị" placeholder="Tìm kiếm theo mã, tên hoặc vị trí thiết bị..."
                value={q} disabled={empty} onChange={(e) => setQ(e.target.value)} />
              {q && <button type="button" aria-label="Xóa từ khóa" onClick={() => setQ('')}><IconX /></button>}
            </div>
          )}
          {!list ? (
            <span className="fetching"><span className="spin" />Đang tải dữ liệu thiết bị từ máy chủ...</span>
          ) : noMatch ? (
            <span className="muted">Kết quả: <strong>0</strong> thiết bị khớp</span>
          ) : (
            <span className="muted total">
              <span>Tổng số: <strong>{list.length}</strong> thiết bị</span>
              <span className="source"><IconCheckCircle />Dữ liệu từ máy chủ API</span>
            </span>
          )}
        </div>
      )}

      {/* Nội dung chính theo trạng thái: lỗi API / đang tải / rỗng / không kết quả / bảng */}
      {error ? (
        <div className="card empty plain">
          <div className="ring bad-ring"><IconOffline /></div>
          <h3>Dữ liệu thiết bị tạm thời gián đoạn</h3>
          <p>Nhấn nút “Thử lại” bên dưới để nạp lại danh sách mà không cần tải lại toàn bộ trang.</p>
          <button className="btn primary" onClick={reload}><IconRefresh />Thử lại</button>
        </div>
      ) : empty ? (
        <div className="card empty start wide">
          <div className="ring"><IconChip /></div>
          <h3>Chưa có thiết bị nào trong hệ thống</h3>
          <p>Hệ thống chưa ghi nhận máy móc hay thiết bị nào. Hãy thêm thiết bị đầu tiên để tạo mã QR và bắt đầu phân công phiếu kiểm tra.</p>
          <button className="btn primary" onClick={(e) => openForm(e, 'new')}><IconPlus />Thêm thiết bị ngay</button>
        </div>
      ) : noMatch ? (
        <div className="card empty plain">
          <div className="ring grey-ring"><IconSearch /></div>
          <h3>Không có kết quả</h3>
          <p>Không tìm thấy thiết bị nào khớp với từ khóa <b>“{q}”</b>. Vui lòng kiểm tra lại mã hoặc vị trí tìm kiếm.</p>
          <button className="btn" onClick={() => setQ('')}><IconX />Xóa bộ lọc &amp; Xem tất cả</button>
        </div>
      ) : (
        <div className="card table devices" aria-busy={!shown} aria-label={shown ? undefined : 'Đang tải'}>
          <table>
            <thead><tr><th>Mã thiết bị</th><th>Tên thiết bị</th><th>Vị trí</th><th /></tr></thead>
            <tbody>
              {!shown ? Array.from({ length: 6 }, (_, i) => (
                <tr key={i}>{Array.from({ length: 4 }, (_, j) => <td key={j}><div className="skel" /></td>)}</tr>
              )) : shown.map((d) => (
                <tr key={d.id} onClick={() => navigate(`/devices/${d.id}`)}>
                  <td><span className="code mono">{d.code}</span></td>
                  <td className="name">{d.name}</td>
                  <td>{d.location ? <span className="chip"><IconPin />{d.location}</span> : '—'}</td>
                  <td>
                    <button className="btn sm" onClick={(e) => { e.stopPropagation(); openForm(e, d) }}>Sửa</button>
                    <Link to={`/devices/${d.id}`} onClick={(e) => e.stopPropagation()}>Chi tiết <span aria-hidden="true">→</span></Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="row tfoot">
            {!shown ? <div className="skel" /> : (
              <>
                <span>Hiển thị {shown.length} / {list!.length} thiết bị</span>
                <i>Bấm vào bất kỳ dòng nào để xem chi tiết thiết bị &amp; QR</i>
              </>
            )}
          </div>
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
  const dialog = useRef<HTMLDialogElement>(null)
  // Layout effect để close() chạy khi node còn trong DOM, nhờ đó trình duyệt trả focus về nút đã mở
  useLayoutEffect(() => {
    const el = dialog.current!
    el.showModal()
    el.querySelector<HTMLInputElement>('input:not(:disabled)')!.focus()
    return () => el.close()
  }, [])
  // Nghe ở window vì focus có thể nằm ở body (ô bị disabled khi đang lưu); chặn keydown vì Chrome chỉ cho hủy "cancel" một lần
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.isComposing || e.keyCode === 229) return
      e.preventDefault()
      if (!saving) onClose()
    }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [saving, onClose])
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
        ? { duplicate: true, code: `Mã thiết bị “${f.code.trim()}” đã được sử dụng. Vui lòng chọn mã khác.` }
        : { form: `Không thể lưu thiết bị. ${errorText(err)}`, retry: kind === 'network' })
      setSaving(false)
    }
  }

  // Số lỗi tại ô, để hiện banner đầu form
  const invalid = [errors.code, errors.name].filter(Boolean).length
  const fieldError = (id: string, text: string) => <div className="err" id={id}><IconInfo />{text}</div>

  return (
    <dialog className="card modal" ref={dialog} aria-labelledby="d-title"
      // Trình duyệt có thể đóng dialog không qua keydown (vd. cử chỉ back trên Android)
      onClose={(e) => {
        if (e.currentTarget.open) return // close() + showModal() của StrictMode: event đến sau khi đã mở lại
        if (saving) e.currentTarget.showModal()
        else onClose()
      }}>
      <form onSubmit={save}>
        <div className="modal-head">
          <span className="mark">{device ? <IconChip /> : <IconPlus />}</span>
          <h2 id="d-title">{device ? `Sửa thiết bị ${device.code}` : 'Thêm thiết bị mới'}</h2>
          {saving
            ? <span className="fetching"><span className="spin" />Đang gửi dữ liệu...</span>
            : <button type="button" className="close" aria-label="Đóng" onClick={onClose}><IconX /></button>}
        </div>
        {(errors.form || invalid > 0) && (
          <div className="banner" role="alert">
            <IconInfo />
            <span className="grow">
              {errors.form ?? <><b>Không thể lưu thông tin:</b> Vui lòng kiểm tra lại {invalid} lỗi bên dưới. Dữ liệu đã nhập được giữ nguyên.</>}
            </span>
            {errors.retry && <button className="btn sm">Thử lại</button>}
          </div>
        )}

        <div className="modal-body">
          <div className="field-head">
            <label htmlFor="d-code">Mã thiết bị <span className="req">*</span></label>
            {errors.code && <span>{errors.duplicate ? 'Mã đã tồn tại' : 'Bắt buộc'}</span>}
          </div>
          <input id="d-code" className={`mono${errors.code ? ' bad' : ''}`} placeholder="TB-007" value={f.code} disabled={saving || !!device} onChange={set('code')}
            aria-invalid={!!errors.code} aria-describedby={errors.code ? 'd-code-err' : undefined} />
          {errors.code && fieldError('d-code-err', errors.code)}

          <div className="field-head">
            <label htmlFor="d-name">Tên thiết bị <span className="req">*</span></label>
            {errors.name && <span>Bắt buộc</span>}
          </div>
          <input id="d-name" className={errors.name ? 'bad' : ''} placeholder="Ví dụ: Máy tiện CNC 3 trục" value={f.name} disabled={saving} onChange={set('name')}
            aria-invalid={!!errors.name} aria-describedby={errors.name ? 'd-name-err' : undefined} />
          {errors.name && fieldError('d-name-err', errors.name)}

          <div className="field-head">
            <label htmlFor="d-location">Vị trí lắp đặt <small>(tùy chọn)</small></label>
          </div>
          <input id="d-location" value={f.location} disabled={saving} onChange={set('location')} />

          {saving && <div className="banner warn note"><IconInfo />Đang lưu thiết bị. Vui lòng không đóng cửa sổ.</div>}
        </div>

        <div className="actions">
          <button type="button" className="btn" disabled={saving} onClick={onClose}>Hủy bỏ</button>
          <button className="btn primary" disabled={saving}>
            {saving ? <><span className="spin" />Đang lưu thiết bị...</> : <><IconCheck />Lưu thiết bị</>}
          </button>
        </div>
      </form>
    </dialog>
  )
}
