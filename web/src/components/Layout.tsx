import type { ReactNode } from 'react'
import { NavLink } from 'react-router'
import type { User } from '../api'
import { avatarText } from '../format'
import { IconClipboard, IconGear, IconHome, IconLogo, IconLogout } from './Icons'

// Khung chung: sidebar (menu theo vai trò + người dùng) và vùng nội dung
export default function Layout({ user, onSignOut, children }: {
  user: User; onSignOut: () => void; children: ReactNode
}) {
  const manager = user.role === 'manager'
  const link = (to: string, label: string, icon: ReactNode) => (
    <NavLink to={to} className={({ isActive }) => (isActive ? 'on' : '')}>{icon}<span>{label}</span></NavLink>
  )
  return (
    <div className="shell">
      <aside className="side">
        <div>
          <div className="brand">
            <span className="logo"><IconLogo /></span>
            <div><strong>MaintenanceLab</strong><small>Hệ thống Bảo trì &amp; Thiết bị</small></div>
          </div>
          <div className="navlabel">{manager ? 'Thực đơn chính' : 'Thực đơn Kỹ thuật'}</div>
          <nav>
            {manager && link('/overview', 'Tổng quan (W02)', <IconHome />)}
            {manager && link('/devices', 'Thiết bị (W03)', <IconGear />)}
            {link('/tickets', manager ? 'Phiếu kiểm tra (W06)' : 'Phiếu kiểm tra', <IconClipboard />)}
          </nav>
          {!manager && (
            <div className="sidenote">
              <strong>Quyền hạn Kỹ thuật viên:</strong>
              KTV chỉ truy cập màn phiếu được giao. Không xem Tổng quan (W02) hoặc Quản lý thiết bị (W03).
            </div>
          )}
        </div>
        <div className="who">
          <span className="avatar">{manager ? 'QL' : avatarText(user.name)}</span>
          <div>
            <strong title={user.email}>{user.email}</strong>
            <small>Vai trò: {manager ? 'Quản lý' : 'Kỹ thuật viên'}</small>
          </div>
          <button type="button" aria-label="Đăng xuất" title="Đăng xuất" onClick={onSignOut}><IconLogout /></button>
        </div>
      </aside>
      <main className="main">{children}</main>
    </div>
  )
}
