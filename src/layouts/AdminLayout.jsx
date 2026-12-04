import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { cn, formatDate, initials } from '../utils/format'
import { Icon, Logo } from '../components/Icons'

const navigation = [
  { label: 'Dashboard', to: '/', icon: 'dashboard', end: true },
  { label: 'Inventory', to: '/inventory', icon: 'box' },
  { label: 'Customers', to: '/customers', icon: 'users' },
  { label: 'Sites', to: '/sites', icon: 'map-pin' },
  { label: 'Rentals', to: '/rentals', icon: 'clipboard' },
  { label: 'Dispatch', to: '/dispatch', icon: 'truck' },
  { label: 'Returns', to: '/returns', icon: 'return' },
  { label: 'Payments', to: '/payments', icon: 'payment' },
  { label: 'Invoices', to: '/invoices', icon: 'invoice' },
  { label: 'Reports', to: '/reports', icon: 'reports' },
]

const pageTitles = {
  '/': 'Dashboard',
  '/inventory': 'Inventory',
  '/customers': 'Customers',
  '/sites': 'Sites',
  '/rentals': 'Rentals',
  '/dispatch': 'Dispatch',
  '/returns': 'Returns',
  '/payments': 'Payments',
  '/invoices': 'Invoices',
  '/reports': 'Reports',
}

function Sidebar({ open, onClose, onLogout, user }) {
  return (
    <>
      {open && (
        <button
          type="button"
          aria-label="Close navigation"
          className="fixed inset-0 z-40 bg-black/20 lg:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-white border-r border-charcoal-200 transition-transform duration-200 ease-out lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-charcoal-200 px-4">
          <Logo />
          <button
            type="button"
            className="btn-icon lg:hidden"
            onClick={onClose}
            aria-label="Close menu"
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
          {navigation.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onClose}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-card px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-blue-50 text-blue-600'
                    : 'text-charcoal-600 hover:bg-charcoal-100 hover:text-charcoal-900',
                )
              }
            >
              <Icon name={item.icon} size={18} className="shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-charcoal-200 p-4">
          <div className="mb-3 rounded-card border border-charcoal-200 bg-charcoal-50 p-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-600 text-xs font-semibold">
                {initials(user?.full_name || 'Admin')}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-charcoal-900">
                  {user?.full_name || 'Administrator'}
                </p>
                <p className="truncate text-xs text-charcoal-500">{user?.email}</p>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center gap-3 rounded-card px-3 py-2.5 text-sm font-medium text-charcoal-600 transition-colors hover:bg-charcoal-100 hover:text-charcoal-900"
          >
            <Icon name="logout" size={18} />
            Sign out
          </button>
        </div>
      </aside>
    </>
  )
}

export default function AdminLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  useEffect(() => {
    setSidebarOpen(false)
  }, [location.pathname])

  const title = pageTitles[location.pathname] || 'Ponnusamy & Co.'

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-screen bg-white">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onLogout={handleLogout}
        user={user}
      />
      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-charcoal-200 bg-white/95 backdrop-blur-sm px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="btn-icon lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Icon name="menu" size={20} />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-sm">
              <span className="font-semibold text-charcoal-900">{title}</span>
              <span className="text-charcoal-300">/</span>
              <span className="text-xs text-charcoal-500">Operations</span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 rounded-card border border-charcoal-200 bg-charcoal-50 px-3 py-1.5 text-xs font-medium text-charcoal-500">
              <Icon name="calendar" size={14} />
              {formatDate(new Date().toISOString())}
            </div>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-charcoal-100 text-xs font-semibold text-charcoal-700">
              {initials(user?.full_name || 'Admin')}
            </div>
          </div>
        </header>
        <main>
          <Outlet />
        </main>
      </div>
    </div>
  )
}