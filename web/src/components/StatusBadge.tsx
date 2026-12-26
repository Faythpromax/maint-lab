// Badge trạng thái: 'list' theo bảng màu W06 (bo tròn), 'overview' theo W02
import type { Status } from '../api'
import { STATUS, STATUS_SHORT } from '../format'

export default function StatusBadge({ status, variant = 'list', short }: {
  status: Status; variant?: 'list' | 'overview'; short?: boolean
}) {
  return <span className={`badge ${variant} ${status}`}>{(short ? STATUS_SHORT : STATUS)[status]}</span>
}
