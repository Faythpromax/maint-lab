// Báo lỗi tải dữ liệu dùng chung
import { errorText } from '../api'
import { IconAlert, IconRefresh } from './Icons'

export function LoadError({ title, error, onRetry }: { title: string; error: unknown; onRetry?: () => void }) {
  return (
    <div className="banner load" role="alert">
      <span className="tile"><IconAlert /></span>
      <div className="grow"><strong>{title}</strong><p>{errorText(error)}</p></div>
      {onRetry && <button type="button" className="btn danger" onClick={onRetry}><IconRefresh />Thử lại</button>}
    </div>
  )
}
