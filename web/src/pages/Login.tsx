import { useState } from 'react'
import { ApiError, errorText, login } from '../api'
import type { User } from '../api'
import { IconAlert, IconArrowRight, IconClock, IconLogo, IconOffline, IconRefresh } from '../components/Icons'

type Status = 'idle' | 'loading' | 'credentials' | 'failed'

// W01: form đăng nhập + các trạng thái (loading, sai thông tin, mất kết nối, hết phiên)
export default function Login({ onSignIn, expired }: { onSignIn: (u: User) => void; expired: boolean }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [status, setStatus] = useState<Status>('idle')
  const [failure, setFailure] = useState('')
  const [offline, setOffline] = useState(false)
  const loading = status === 'loading'

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (loading) return
    setStatus('loading')
    try {
      onSignIn(await login(email, password))
    } catch (err) {
      // Sai thông tin: giữ email, xóa mật khẩu. Lỗi khác: giữ cả hai để Thử lại
      const wrong = err instanceof ApiError && err.kind === 'credentials'
      if (wrong) setPassword('')
      setFailure(errorText(err))
      setOffline(!(err instanceof ApiError) || err.kind === 'network')
      setStatus(wrong ? 'credentials' : 'failed')
    }
  }

  return (
    <div className="center">
      <form className="card login" onSubmit={submit}>
        <div className="login-head">
          <span className="logo"><IconLogo /></span>
          <h1>MaintenanceLab</h1>
          <p>{loading ? 'Đang xác thực thông tin tài khoản...' : 'Hệ thống Quản lý Thiết bị & Bảo trì'}</p>
        </div>

        {/* Banner theo trạng thái */}
        {expired && status === 'idle' && <div className="banner warn" role="alert"><IconClock /><span className="grow">Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.</span></div>}
        {status === 'credentials' && <div className="banner" role="alert"><IconAlert /><span className="grow">Email hoặc mật khẩu không chính xác</span></div>}
        {status === 'failed' && (
          <div className="banner" role="alert">
            {offline ? <IconOffline /> : <IconAlert />}
            <span className="grow">{failure}</span>
            <button className="btn sm retry"><IconRefresh />Thử lại</button>
          </div>
        )}

        <label htmlFor="email">Email đăng nhập <span className="req">*</span></label>
        <input id="email" type="email" required placeholder="Nhập email" value={email} disabled={loading} onChange={(e) => setEmail(e.target.value)} />
        <label htmlFor="password">Mật khẩu <span className="req">*</span></label>
        <input id="password" type="password" required placeholder="Nhập mật khẩu" value={password} disabled={loading} onChange={(e) => setPassword(e.target.value)} />

        <button className="btn primary full" disabled={loading}>
          {loading ? <><span className="spin" />Đang đăng nhập...</> : <>Đăng nhập<IconArrowRight /></>}
        </button>
        {loading && <p className="muted login-wait">Vui lòng đợi trong giây lát</p>}
      </form>
    </div>
  )
}
