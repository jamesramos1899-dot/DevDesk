import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { RoleBadge } from './ui'

const NAV = {
  Employee: [
    { to: '/', label: 'Dashboard', icon: '▦', end: true },
    { to: '/tickets/new', label: 'New Ticket', icon: '+' },
    { to: '/tickets', label: 'My Tickets', icon: '☰', end: true },
    { to: '/profile', label: 'Profile', icon: '◉' },
  ],
  Technician: [
    { to: '/', label: 'Dashboard', icon: '▦', end: true },
    { to: '/assigned', label: 'Assigned Tickets', icon: '☰' },
    { to: '/completed', label: 'Completed Tickets', icon: '✓' },
    { to: '/profile', label: 'Profile', icon: '◉' },
  ],
  Admin: [
    { to: '/', label: 'Dashboard', icon: '▦', end: true },
    { to: '/tickets', label: 'All Tickets', icon: '☰', end: true },
    { to: '/users', label: 'Users', icon: '☺' },
    { to: '/categories', label: 'Categories', icon: '◇' },
    { to: '/reports', label: 'Reports', icon: '▤' },
    { to: '/profile', label: 'Profile', icon: '◉' },
  ],
}

export default function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)

  const doLogout = () => {
    logout()
    navigate('/login')
  }

  const initials = user.fullName.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase()

  const sidebar = (
    <nav className="flex h-full flex-col">
      <div className="flex items-center gap-2 px-5 py-5">
        <img src="/favicon.svg" alt="" className="h-8 w-8" />
        <div>
          <p className="font-semibold text-white">DevDesk</p>
          <p className="text-xs text-slate-400">IT Help Desk</p>
        </div>
      </div>
      <ul className="flex-1 space-y-1 px-3">
        {NAV[user.role].map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.end}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  isActive ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
            >
              <span className="w-4 text-center" aria-hidden>{item.icon}</span>
              {item.label}
            </NavLink>
          </li>
        ))}
      </ul>
      <div className="border-t border-slate-800 p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-500 text-sm font-semibold text-white">{initials}</div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">{user.fullName}</p>
            <p className="truncate text-xs text-slate-400">{user.email}</p>
          </div>
        </div>
        <button onClick={doLogout} className="mt-3 w-full rounded-lg border border-slate-700 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-800">
          Sign out
        </button>
      </div>
    </nav>
  )

  return (
    <div className="min-h-screen lg:pl-64">
      {/* Desktop sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 hidden w-64 bg-slate-900 lg:block">{sidebar}</aside>

      {/* Mobile sidebar */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setOpen(false)} />
          <aside className="relative h-full w-64 bg-slate-900">{sidebar}</aside>
        </div>
      )}

      <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur lg:px-8">
        <button className="btn-ghost px-2 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">☰</button>
        <div className="flex-1" />
        <RoleBadge role={user.role} />
      </header>

      <main className="mx-auto max-w-7xl p-4 lg:p-8">
        <Outlet />
      </main>
    </div>
  )
}
