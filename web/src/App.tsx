import { useState } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation, useParams, useSearchParams } from 'react-router'
import './App.css'
import { clearToken } from './api'
import type { User } from './api'
import Layout from './components/Layout'
import Login from './pages/Login'
import Devices from './pages/Devices'
import NewTicket from './pages/NewTicket'
import TicketList from './pages/TicketList'
import Overview from './pages/Overview'
import DeviceDetail from './pages/DeviceDetail'
import TicketDetail from './pages/TicketDetail'

const KEY = 'session'
const load = (): User | null => {
  try { return JSON.parse(sessionStorage.getItem(KEY) ?? 'null') } catch { return null }
}
const home = (u: User) => (u.role === 'manager' ? '/overview' : '/tickets') // W02 / W06

export default function App() {
  const [user, setUser] = useState<User | null>(load)
  const [expired, setExpired] = useState(false)

  const signIn = (u: User) => {
    sessionStorage.setItem(KEY, JSON.stringify(u))
    setExpired(false)
    setUser(u)
  }
  const signOut = () => { sessionStorage.removeItem(KEY); clearToken(); setUser(null) }
  const expire = () => { setExpired(true); signOut() }

  // Chưa đăng nhập hoặc hết phiên → W01; đã đăng nhập mà vào /login → về trang chủ theo vai trò
  const guard = user
    ? <Layout user={user} onSignOut={signOut}><Outlet /></Layout>
    : <Navigate to="/login" replace />
  // W02–W05 chỉ dành cho quản lý; server vẫn tự kiểm quyền
  const manager = (page: React.ReactNode) => (user?.role === 'manager' ? page : <Placeholder denied />)

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to={home(user)} replace /> : <Login onSignIn={signIn} expired={expired} />} />
      <Route element={guard}>
        <Route path="/overview" element={manager(<Overview onExpire={expire} />)} />
        <Route path="/devices" element={manager(<Devices onExpire={expire} />)} />
        <Route path="/devices/:id" element={manager(<ById page={DeviceDetail} onExpire={expire} />)} />
        <Route path="/tickets/new" element={manager(<NewTicketRoute onExpire={expire} />)} />
        <Route path="/tickets/:id" element={<ById page={TicketDetail} onExpire={expire} />} />
        <Route path="/tickets" element={user && <TicketList user={user} onExpire={expire} />} />
        <Route path="*" element={<Placeholder />} />
      </Route>
    </Routes>
  )
}

function NewTicketRoute({ onExpire }: { onExpire: () => void }) {
  const [params] = useSearchParams()
  return <NewTicket device={params.get('device') ?? ''} onExpire={onExpire} />
}

// key theo id: đổi id thì tải lại từ đầu
function ById({ page: Page, onExpire }: { page: typeof TicketDetail; onExpire: () => void }) {
  const { id = '' } = useParams()
  return <Page key={id} id={id} onExpire={onExpire} />
}

// Đường dẫn không có màn (W08, W09 chưa làm) hoặc không đủ quyền
function Placeholder({ denied }: { denied?: boolean }) {
  const { pathname } = useLocation()
  return (
    <div className="card empty">
      <h2>{denied ? 'Không có quyền truy cập' : 'Màn hình chưa làm'}</h2>
      <p className="muted">{denied ? 'Chỉ quản lý được dùng màn hình này.' : `Đường dẫn: ${pathname}`}</p>
    </div>
  )
}
