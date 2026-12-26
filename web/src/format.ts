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

export const STATUS_SHORT: Record<Status, string> = {
  assigned: 'Đã giao',
  in_progress: 'Đang thực hiện',
  submitted: 'Chờ duyệt',
  approved: 'Hoàn tất',
}

// Tên dạng "Họ tên - Đội"; không có " - " thì đội rỗng
export const splitName = (name: string) => {
  const [person, ...rest] = name.split(' - ')
  return { person, team: rest.join(' - ') }
}
export const avatarText = (name: string) =>
  (splitName(name).person.trim().split(/\s+/).pop() ?? '').charAt(0).toUpperCase()
export const shortName = (email: string) => email.split('@')[0]

// W07: ngưỡng ảnh tối theo ADR 0005; chỉ để nhắc chụp lại
export const brightnessLevel = (b: number | null) => (b === null ? 'none' : b < 60 ? 'dark' : 'ok')

export const eventTitle = (from: Status | null, to: Status) => ({
  assigned: 'Tạo và giao phiếu',
  in_progress: from === 'submitted' ? 'Trả lại phiếu' : 'Bắt đầu thực hiện',
  submitted: 'Nộp phiếu kiểm tra',
  approved: 'Duyệt phiếu',
})[to]
