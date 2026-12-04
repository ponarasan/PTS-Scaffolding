import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { authApi } from '../services/endpoints'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { getErrorMessage } from '../utils/format'
import { Icon, Logo } from '../components/Icons'
import { Alert, Button, Spinner, TextField } from '../components/ui'

const highlights = [
  'Live inventory and stock movement history',
  'Dispatches, partial returns and damage tracking',
  'Rental invoices, receipts and outstanding balances',
  'Operations reports for every customer and site',
]

export default function Login() {
  const { isAuthenticated, loading: authLoading, login, setup } = useAuth()
  const { success } = useToast()
  const navigate = useNavigate()
  const [setupRequired, setSetupRequired] = useState(false)
  const [statusLoading, setStatusLoading] = useState(true)
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    confirmPassword: '',
  })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  useEffect(() => {
    const checkSetup = async () => {
      try {
        const response = await authApi.setupStatus()
        setSetupRequired(response.data.setup_required)
      } catch {
        setSetupRequired(false)
      } finally {
        setStatusLoading(false)
      }
    }
    checkSetup()
  }, [])

  const setField = (field) => (event) => {
    setForm((prev) => ({ ...prev, [field]: event.target.value }))
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: '' }))
  }

  const validate = () => {
    const newErrors = {}
    if (setupRequired && !form.full_name.trim()) newErrors.full_name = 'Full name is required'
    if (!form.email.trim()) newErrors.email = 'Email is required'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) newErrors.email = 'Invalid email address'
    if (!form.password) newErrors.password = 'Password is required'
    else if (setupRequired && form.password.length < 8) newErrors.password = 'Password must be at least 8 characters'
    if (setupRequired && form.password !== form.confirmPassword) newErrors.confirmPassword = 'Passwords do not match'
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!validate()) return

    setSubmitting(true)
    setServerError('')
    try {
      if (setupRequired) {
        await setup({
          full_name: form.full_name.trim(),
          email: form.email.trim(),
          password: form.password,
        })
        success('Administrator account created. Welcome to Ponnusamy & Co.')
      } else {
        await login(form.email.trim(), form.password)
        success('Signed in successfully.')
      }
      navigate('/', { replace: true })
    } catch (error) {
      setServerError(getErrorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="flex flex-col items-center gap-3 text-charcoal-500">
          <Spinner size={28} className="text-blue-600" />
          <p className="text-sm font-medium">Checking your session…</p>
        </div>
      </div>
    )
  }

  if (isAuthenticated) {
    return <Navigate to="/" replace />
  }

  return (
    <div className="min-h-screen bg-white lg:grid lg:grid-cols-[1.1fr_1fr]">
      <section className="hidden lg:flex lg:flex-col lg:justify-between px-10 py-12 border-r border-charcoal-200">
        <div className="relative">
          <Logo />
        </div>

        <div className="relative max-w-xl py-12">
          <span className="inline-flex items-center gap-2 rounded-full border border-charcoal-200 bg-charcoal-50 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-blue-600">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-600" />
            Scaffolding rental operations
          </span>
          <h1 className="mt-6 text-balance text-4xl sm:text-5xl font-semibold leading-[1.1] tracking-tight text-charcoal-900">
            Every frame.
            <br />
            Every return.
            <br />
            <span className="text-blue-600">Under control.</span>
          </h1>
          <p className="mt-5 max-w-md text-base leading-relaxed text-charcoal-500">
            The daily operations desk for Ponnusamy &amp; Co. — inventory,
            customers, dispatch, returns, rent and payments in one place.
          </p>

          <div className="mt-10 space-y-3">
            {highlights.map((item) => (
              <div key={item} className="flex items-center gap-3 text-sm text-charcoal-500">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-600">
                  <Icon name="check" size={13} strokeWidth={2.4} />
                </span>
                {item}
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-charcoal-200 pt-6 text-xs text-charcoal-500">
          <span>© {new Date().getFullYear()} Ponnusamy &amp; Co.</span>
          <span className="flex items-center gap-1.5">
            <Icon name="shield-check" size={14} />
            Secure admin workspace
          </span>
        </div>
      </section>

      <section className="flex min-h-screen items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-[420px]">
          <div className="mb-8 lg:hidden flex items-center justify-between">
            <Logo />
            <Link to="/" className="text-xs font-medium text-charcoal-500 hover:text-charcoal-900">
              Help
            </Link>
          </div>

          <div className="mb-8">
            <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-card bg-blue-100 text-blue-600">
              <Icon name={setupRequired ? 'shield-check' : 'lock'} size={22} />
            </div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
              {setupRequired ? 'First-time setup' : 'Admin access'}
            </p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight text-charcoal-900">
              {setupRequired ? 'Set up your account' : 'Welcome back'}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-charcoal-500">
              {setupRequired
                ? 'Create the first administrator account for this installation. This can only be done once.'
                : 'Sign in to manage Ponnusamy &amp; Co. rentals, inventory and payments.'}
            </p>
          </div>

          {statusLoading ? (
            <div className="flex items-center gap-3 rounded-card border border-charcoal-200 bg-white p-4 text-sm text-charcoal-500">
              <Spinner size={17} className="text-blue-600" />
              Checking account status…
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {serverError && <Alert>{serverError}</Alert>}
              {setupRequired && (
                <TextField
                  label="Full name"
                  name="full_name"
                  placeholder="Administrator name"
                  autoComplete="name"
                  value={form.full_name}
                  onChange={setField('full_name')}
                  error={errors.full_name}
                  required
                />
              )}
              <TextField
                label="Email address"
                name="email"
                type="email"
                placeholder="admin@company.com"
                autoComplete="email"
                value={form.email}
                onChange={setField('email')}
                error={errors.email}
                required
              />
              <div>
                <label className="label" htmlFor="password">
                  Password <span className="ml-0.5 text-red-500" aria-hidden="true">*</span>
                </label>
                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    className={`input pr-11 ${errors.password ? 'input-error' : ''}`}
                    placeholder={setupRequired ? 'At least 8 characters' : 'Your password'}
                    autoComplete={setupRequired ? 'new-password' : 'current-password'}
                    value={form.password}
                    onChange={setField('password')}
                    required
                  />
                  <button
                    type="button"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-charcoal-400 hover:text-charcoal-600"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    <Icon name={showPassword ? 'eye' : 'eye'} size={18} />
                  </button>
                </div>
                {errors.password && <p className="field-error">{errors.password}</p>}
              </div>
              {setupRequired && (
                <div>
                  <label className="label" htmlFor="confirmPassword">
                    Confirm password <span className="ml-0.5 text-red-500" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="confirmPassword"
                    name="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    className={`input ${errors.confirmPassword ? 'input-error' : ''}`}
                    placeholder="Confirm password"
                    autoComplete="new-password"
                    value={form.confirmPassword}
                    onChange={setField('confirmPassword')}
                    required
                  />
                  {errors.confirmPassword && <p className="field-error">{errors.confirmPassword}</p>}
                </div>
              )}
              <Button
                type="submit"
                className="w-full"
                loading={submitting}
              >
                {setupRequired ? 'Create account' : 'Sign in'}
              </Button>
            </form>
          )}
        </div>
      </section>
    </div>
  )
}