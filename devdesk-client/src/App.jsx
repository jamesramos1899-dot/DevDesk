import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import Layout from './components/Layout'
import { PageLoader } from './components/ui'
import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import TicketsPage from './pages/TicketsPage'
import TicketForm from './pages/TicketForm'
import TicketDetail from './pages/TicketDetail'
import Profile from './pages/Profile'
import Users from './pages/admin/Users'
import Categories from './pages/admin/Categories'
import Reports from './pages/admin/Reports'
import NotFound from './pages/NotFound'

function RequireAuth({ roles, children }) {
  const { user, loading } = useAuth()
  if (loading) return <PageLoader />
  if (!user) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />
  return children
}

function GuestOnly({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <PageLoader />
  return user ? <Navigate to="/" replace /> : children
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />
      <Route path="/register" element={<GuestOnly><Register /></GuestOnly>} />

      <Route element={<RequireAuth><Layout /></RequireAuth>}>
        <Route index element={<Dashboard />} />
        <Route path="profile" element={<Profile />} />
        <Route path="tickets/:id" element={<TicketDetail />} />

        {/* Employee */}
        <Route path="tickets/new" element={<RequireAuth roles={['Employee']}><TicketForm /></RequireAuth>} />
        <Route path="tickets/:id/edit" element={<RequireAuth roles={['Employee']}><TicketForm /></RequireAuth>} />

        {/* Employee: own tickets · Admin: all tickets */}
        <Route path="tickets" element={<RequireAuth roles={['Employee', 'Admin']}><TicketsPage /></RequireAuth>} />

        {/* Technician */}
        <Route path="assigned" element={<RequireAuth roles={['Technician']}><TicketsPage mode="assigned" /></RequireAuth>} />
        <Route path="completed" element={<RequireAuth roles={['Technician']}><TicketsPage mode="completed" /></RequireAuth>} />

        {/* Admin */}
        <Route path="users" element={<RequireAuth roles={['Admin']}><Users /></RequireAuth>} />
        <Route path="categories" element={<RequireAuth roles={['Admin']}><Categories /></RequireAuth>} />
        <Route path="reports" element={<RequireAuth roles={['Admin']}><Reports /></RequireAuth>} />

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
