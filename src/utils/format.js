export function cn(...classes) {
  return classes.filter(Boolean).join(' ')
}

export function toNumber(value, fallback = 0) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

export function formatNumber(value, maximumFractionDigits = 2) {
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits,
    minimumFractionDigits: 0,
  }).format(toNumber(value))
}

export function formatCurrency(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(toNumber(value))
}

export function formatDate(value) {
  if (!value) return '—'
  const date = value.length === 10 ? new Date(`${value}T00:00:00`) : new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

export function formatDateTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function todayInput() {
  const now = new Date()
  const offset = now.getTimezoneOffset()
  return new Date(now.getTime() - offset * 60 * 1000).toISOString().slice(0, 10)
}

export function addDaysInput(days) {
  const date = new Date()
  date.setDate(date.getDate() + days)
  const offset = date.getTimezoneOffset()
  return new Date(date.getTime() - offset * 60 * 1000).toISOString().slice(0, 10)
}

export function initials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

export function getErrorMessage(error) {
  const detail = error?.response?.data?.detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) {
    return detail
      .map((item) => {
        const field = Array.isArray(item.loc)
          ? item.loc.filter((part) => part !== 'body').join(' ')
          : ''
        return field ? `${field}: ${item.msg}` : item.msg
      })
      .join('\n')
  }
  if (error?.code === 'ERR_NETWORK') {
    return 'Cannot reach the server. Make sure the backend is running.'
  }
  return error?.message || 'Something went wrong. Please try again.'
}

export const statusStyles = {
  Pending: 'bg-charcoal-100 text-charcoal-700',
  Confirmed: 'bg-blue-50 text-blue-700',
  Dispatched: 'bg-amber-50 text-amber-700',
  Active: 'bg-green-50 text-green-700',
  'Partially Returned': 'bg-amber-50 text-amber-700',
  Completed: 'bg-blue-50 text-blue-700',
  Cancelled: 'bg-red-50 text-red-700',
}

export const paymentTypeStyles = {
  Advance: 'bg-blue-50 text-blue-700',
  Rental: 'bg-green-50 text-green-700',
  'Security Deposit': 'bg-charcoal-100 text-charcoal-700',
  Refund: 'bg-red-50 text-red-700',
}

export const invoiceStatusStyles = {
  Paid: 'bg-green-50 text-green-700',
  'Partially Paid': 'bg-amber-50 text-amber-700',
  Unpaid: 'bg-red-50 text-red-700',
}

export const movementTypeStyles = {
  'Initial Stock': 'bg-blue-50 text-blue-700',
  Dispatch: 'bg-amber-50 text-amber-700',
  Return: 'bg-green-50 text-green-700',
  Damage: 'bg-red-50 text-red-700',
  Missing: 'bg-charcoal-100 text-charcoal-600',
  'Stock Adjustment': 'bg-charcoal-100 text-charcoal-700',
}

export function buildRateForCycle(dailyRate, cycle) {
  const rate = toNumber(dailyRate)
  if (cycle === 'Weekly') return rate * 7
  if (cycle === 'Monthly') return rate * 30
  return rate
}

export function cycleDays(cycle) {
  if (cycle === 'Weekly') return 7
  if (cycle === 'Monthly') return 30
  return 1
}