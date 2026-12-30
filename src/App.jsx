import { useEffect } from 'react'
import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ToastProvider } from './context/ToastContext'
import AdminLayout from './layouts/AdminLayout'
import { PageLoader } from './components/ui'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Inventory from './pages/Inventory'
import Customers from './pages/Customers'
import Sites from './pages/Sites'
import Rentals from './pages/Rentals'
import RentalForm from './pages/RentalForm'
import RentalDetail from './pages/RentalDetail'
import Dispatch from './pages/Dispatch'
import Returns from './pages/Returns'
import Payments from './pages/Payments'
import PaymentReceipt from './pages/PaymentReceipt'
import Invoices from './pages/Invoices'
import InvoiceDetail from './pages/InvoiceDetail'
import Reports from './pages/Reports'
import NotFound from './pages/NotFound'

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname])
  return null
}

function ProtectedRoute() {
  const { isAuthenticated, loading } = useAuth()
  if (loading) return <PageLoader label="Checking your session…" />
  if (!isAuthenticated) return <Navigate to="/login" replace />
  return <AdminLayout />
}

function RequireAuth() {
  const { isAuthenticated, loading } = useAuth()
  if (loading) return <PageLoader label="Checking your session…" />
  if (!isAuthenticated) return <Navigate to="/login" replace />
  return <Outlet />
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter
          future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
        >
          <ScrollToTop />
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route element={<RequireAuth />}>
              <Route path="/payments/:id/receipt" element={<PaymentReceipt />} />
            </Route>
            <Route element={<ProtectedRoute />}>
              <Route path="/" element={<Dashboard />} />
              <Route path="/inventory" element={<Inventory />} />
              <Route path="/customers" element={<Customers />} />
              <Route path="/sites" element={<Sites />} />
              <Route path="/rentals" element={<Rentals />} />
              <Route path="/rentals/new" element={<RentalForm />} />
              <Route path="/rentals/:id" element={<RentalDetail />} />
              <Route path="/rentals/:id/edit" element={<RentalForm />} />
              <Route path="/dispatch" element={<Dispatch />} />
              <Route path="/returns" element={<Returns />} />
              <Route path="/payments" element={<Payments />} />
              <Route path="/invoices" element={<Invoices />} />
              <Route path="/invoices/:id" element={<InvoiceDetail />} />
              <Route path="/reports" element={<Reports />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  )
}
