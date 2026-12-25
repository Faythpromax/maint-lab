// Nhãn trạng thái và cách hiện ngày giờ, dùng chung W02, W04, W06, W07
import type { Inspection, Status } from './api'

export const STATUS: Record<Status, string> = {
  assigned: 'Đã giao (assigned)',
  in_progress: 'Đang thực hiện (in_progress)',
  submitted: 'Chờ duyệt (submitted)',
  approved: 'Hoàn tất (approved)',
}
export const STATUSES = Object.keys(STATUS) as Status[]

export const isOverdue = (t: Pick<Inspection, 'status' | 'dueAt'>) =>
  t.status !== 'submitted' && t.status !== 'approved' && Date.parse(t.dueAt) < Date.now()

const pad = (n: number) => String(n).padStart(2, '0')
export const fmt = (iso: string, year = false) => {
  const d = new Date(iso)
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}${year ? `/${d.getFullYear()}` : ''} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}
