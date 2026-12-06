import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router'
import type { User } from '../mock/data'

// Khung chung: sidebar (menu + người dùng) và vùng nội dung
export default function Layout({ user, onSignOut, children }: {
  user: User; onSignOut: () => void; children: ReactNode
}) {
  const link = (to: string, label: string) => (
    <NavLink to={to} className={({ isActive }) => (isActive ? 'on' : '')}>{label}</NavLink>
  )
  return (
    <div className="shell">
      <aside className="side">
        <nav>
          <div className="brand">MaintenanceLab<small>Hệ thống Bảo trì &amp; Thiết bị</small></div>
          {link('/overview', 'Tổng quan (W02)')}
          {link('/devices', 'Thiết bị (W03)')}
          {link('/tickets', 'Phiếu kiểm tra (W06)')}
        </nav>
        <div>
          <strong style={{ color: '#fff' }}>{user.email}</strong>
          <small>Vai trò: {user.role === 'manager' ? 'Quản lý' : 'Kỹ thuật viên'}</small>
          <Link to="/login" onClick={onSignOut} style={{ padding: 0, marginTop: 8 }}>Đăng xuất</Link>
        </div>
      </aside>
      <main className="main">{children}</main>
    </div>
  )
}
