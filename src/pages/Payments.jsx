import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useToast } from '../context/ToastContext'
import { paymentsApi, rentalsApi } from '../services/endpoints'
import {
  formatCurrency,
  formatDate,
  formatNumber,
  getErrorMessage,
  paymentTypeStyles,
  todayInput,
} from '../utils/format'
import { Icon } from '../components/Icons'
import {
  Alert,
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  PageHeader,
  SearchInput,
  SectionCard,
  SelectField,
  StatCard,
  TableLoading,
  TextAreaField,
  TextField,
  Modal,
} from '../components/ui'

const paymentTypes = ['Advance', 'Rental', 'Security Deposit', 'Refund']
const paymentMethods = ['Cash', 'UPI', 'Bank Transfer', 'Cheque']

function emptyForm(orderId = '') {
  return {
    rental_order_id: orderId,
    amount: '',
    payment_type: 'Rental',
    payment_method: 'Cash',
    payment_date: todayInput(),
    reference_number: '',
    notes: '',
  }
}

export default function Payments() {
  const { success, error: showError } = useToast()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const prefillOrderId = searchParams.get('order')
  const handledPrefill = useRef('')

  const [payments, setPayments] = useState([])
  const [summary, setSummary] = useState(null)
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  const [formOpen, setFormOpen] = useState(false)
  const [form, setForm] = useState(emptyForm())
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const load = useCallback(async () => {
    try {
      const [paymentRes, summaryRes, orderRes] = await Promise.all([
        paymentsApi.list({
          search: search.trim() || undefined,
          payment_type: typeFilter || undefined,
        }),
        paymentsApi.summary(),
        rentalsApi.list(),
      ])
      setPayments(paymentRes.data)
      setSummary(summaryRes.data)
      setOrders(orderRes.data)
    } catch (error) {
      showError(getErrorMessage(error))
    } finally {
      setLoading(false)
    }
  }, [search, typeFilter, showError])

  useEffect(() => {
    setLoading(true)
    const timer = window.setTimeout(load, 250)
    return () => window.clearTimeout(timer)
  }, [load, refreshKey])

  const refresh = () => setRefreshKey((key) => key + 1)

  const openCreate = useCallback((orderId = '') => {
    setForm(emptyForm(orderId ? String(orderId) : ''))
    setFormError('')
    setFormOpen(true)
  }, [])

  useEffect(() => {
    if (!prefillOrderId || handledPrefill.current === prefillOrderId) return
    if (!orders.some((order) => String(order.id) === String(prefillOrderId))) return
    handledPrefill.current = prefillOrderId
    openCreate(prefillOrderId)
  }, [prefillOrderId, orders, openCreate])

  const selectedOrder = useMemo(
    () => orders.find((order) => String(order.id) === String(form.rental_order_id)),
    [orders, form.rental_order_id],
  )

  const orderOptions = useMemo(
    () =>
      [...orders].sort((a, b) => {
        if (a.status === 'Cancelled' && b.status !== 'Cancelled') return 1
        if (b.status === 'Cancelled' && a.status !== 'Cancelled') return -1
        return String(b.order_number).localeCompare(String(a.order_number))
      }),
    [orders],
  )

  const totalsByType = useMemo(() => {
    return payments.reduce(
      (result, payment) => {
        result[payment.payment_type] =
          (result[payment.payment_type] || 0) + Number(payment.amount)
        return result
      },
      {},
    )
  }, [payments])

  const submit = async (event) => {
    event.preventDefault()
    if (!form.rental_order_id) {
      setFormError('Select the rental order this payment belongs to.')
      return
    }
    if (!form.amount || Number(form.amount) <= 0) {
      setFormError('Enter a payment amount greater than zero.')
      return
    }
    if (!form.payment_date) {
      setFormError('Choose the payment date.')
      return
    }
    setSaving(true)
    setFormError('')
    try {
      await paymentsApi.create({
        rental_order_id: Number(form.rental_order_id),
        amount: Number(form.amount),
        payment_type: form.payment_type,
        payment_method: form.payment_method,
        payment_date: form.payment_date,
        reference_number: form.reference_number.trim() || null,
        notes: form.notes.trim() || null,
      })
      success('Payment recorded and receipt generated.')
      setFormOpen(false)
      refresh()
    } catch (error) {
      setFormError(getErrorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await paymentsApi.remove(deleteTarget.id)
      success('Payment entry removed.')
      setDeleteTarget(null)
      refresh()
    } catch (error) {
      showError(getErrorMessage(error))
    } finally {
      setDeleting(false)
    }
  }

  const useOutstanding = () => {
    if (selectedOrder) {
      setForm((current) => ({
        ...current,
        amount: String(selectedOrder.outstanding_balance),
        payment_type: 'Rental',
      }))
    }
  }

  return (
    <div className="page-shell">
      <PageHeader
        eyebrow="Cash desk"
        title="Payments"
        subtitle="Record advances, rental collections, security deposits and refunds. Deposits are kept separate from rental income."
        actions={
          <>
            <Button variant="secondary" icon="refresh" onClick={refresh}>
              Refresh
            </Button>
            <Button icon="plus" onClick={() => openCreate('')}>
              Record payment
            </Button>
          </>
        }
      />

      <div className="grid-auto-fit">
        <StatCard
          title="Rental income"
          value={formatCurrency(summary?.rental_income)}
          helper="Advances + rent collected"
          icon="rupee"
          iconBg="green"
        />
        <StatCard
          title="Security deposits"
          value={formatCurrency(summary?.security_deposits)}
          helper="Held separately from income"
          icon="lock"
          iconBg="blue"
        />
        <StatCard
          title="Refunds paid"
          value={formatCurrency(summary?.refunds)}
          helper="Money returned to customers"
          icon="return"
          iconBg="red"
        />
        <StatCard
          title="Net collected"
          value={formatCurrency(summary?.total_collected)}
          helper={`${summary?.payment_count || 0} payment entries`}
          icon="wallet"
          iconBg="charcoal"
        />
      </div>

      <div className="mt-5">
        <div className="filter-bar">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search receipt number, order, customer or reference…"
            className="flex-1"
          />
          <select
            className="select sm:w-52"
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value)}
            aria-label="Filter by payment type"
          >
            <option value="">All payment types</option>
            {paymentTypes.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>
      </div>

      <SectionCard className="mt-4">
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Receipt</th>
                <th>Customer / order</th>
                <th>Date</th>
                <th>Type</th>
                <th>Method</th>
                <th className="text-right">Amount</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableLoading colSpan={7} message="Loading payments…" />
              ) : payments.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <EmptyState
                      icon="wallet"
                      title={search || typeFilter ? 'No matching payments' : 'No payments yet'}
                      message={
                        search || typeFilter
                          ? 'Try a different search or payment type.'
                          : 'Record your first advance or rental collection to build the ledger.'
                      }
                      action={
                        !search && !typeFilter ? (
                          <Button onClick={() => openCreate('')} icon="plus">
                            Record first payment
                          </Button>
                        ) : null
                      }
                    />
                  </td>
                </tr>
              ) : (
                payments.map((payment) => (
                  <tr key={payment.id}>
                    <td>
                      <p className="text-xs font-bold text-charcoal-900">
                        {payment.receipt_number}
                      </p>
                      {payment.reference_number && (
                        <p className="mt-0.5 text-[10px] text-charcoal-400">
                          Ref {payment.reference_number}
                        </p>
                      )}
                    </td>
                    <td>
                      <p className="text-sm font-medium text-charcoal-900">
                        {payment.customer_name}
                      </p>
                      <Link
                        to={`/rentals/${payment.rental_order_id}`}
                        className="text-[11px] text-charcoal-500 hover:underline"
                      >
                        {payment.order_number}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap text-xs">
                      {formatDate(payment.payment_date)}
                    </td>
                    <td>
                      <Badge
                        variant={
                          payment.payment_type === 'Advance'
                            ? 'info'
                            : payment.payment_type === 'Rental'
                            ? 'success'
                            : payment.payment_type === 'Security Deposit'
                            ? 'warning'
                            : 'danger'
                        }
                      >
                        {payment.payment_type}
                      </Badge>
                    </td>
                    <td className="text-xs text-charcoal-600">{payment.payment_method}</td>
                    <td className="text-right">
                      <span
                        className={`font-bold tabular-nums ${
                          payment.payment_type === 'Refund'
                            ? 'text-red-600'
                            : 'text-charcoal-900'
                        }`}
                      >
                        {payment.payment_type === 'Refund' ? '− ' : ''}
                        {formatCurrency(payment.amount)}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                          onClick={() => navigate(`/payments/${payment.id}/receipt`)}
                        >
                          <Icon name="printer" size={13} />
                          Receipt
                        </button>
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:underline"
                          onClick={() => setDeleteTarget(payment)}
                        >
                          <Icon name="trash" size={13} />
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-card border border-charcoal-200 bg-white px-4 py-3 text-xs text-charcoal-500">
        <span className="inline-flex items-center gap-2">
          <Icon name="info" size={14} />
          Payment collection totals are shown for the current filters.
        </span>
        <span className="flex flex-wrap gap-x-4 gap-y-1">
          <span>
            Rent: <b className="text-charcoal-900">{formatCurrency(totalsByType.Rental || 0)}</b>
          </span>
          <span>
            Advances:{' '}
            <b className="text-charcoal-900">{formatCurrency(totalsByType.Advance || 0)}</b>
          </span>
          <span>
            Deposits:{' '}
            <b className="text-charcoal-900">
              {formatCurrency(totalsByType['Security Deposit'] || 0)}
            </b>
          </span>
        </span>
      </div>

      <Modal
        open={formOpen}
        onClose={() => !saving && setFormOpen(false)}
        title="Record payment"
        subtitle="A receipt number is generated automatically when the payment is saved."
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setFormOpen(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" form="payment-form" loading={saving} icon="wallet">
              Save payment
            </Button>
          </>
        }
      >
        <form id="payment-form" onSubmit={submit} className="space-y-4" noValidate>
          {formError && <Alert>{formError}</Alert>}

          <SelectField
            label="Rental order"
            value={form.rental_order_id}
            onChange={(event) => {
              setForm({ ...form, rental_order_id: event.target.value })
              setFormError('')
            }}
            required
            hint="Payments are always linked to a rental order for a clean ledger."
          >
            <option value="">Select a rental order</option>
            {orderOptions.map((order) => (
              <option key={order.id} value={order.id}>
                {order.order_number} · {order.customer_name} · {order.status}
              </option>
            ))}
          </SelectField>

          {selectedOrder && (
            <div className="rounded-card border border-charcoal-200 bg-charcoal-50/60 px-4 py-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-charcoal-900">
                    {selectedOrder.customer_name}
                  </p>
                  <p className="text-[11px] text-charcoal-500">
                    {selectedOrder.site_name} ·{' '}
                    {Number(selectedOrder.total_square_feet) > 0
                      ? `${formatNumber(selectedOrder.total_square_feet)} sq ft`
                      : selectedOrder.billing_cycle}{' '}
                    · {selectedOrder.status}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-charcoal-400">
                    Outstanding
                  </p>
                  <p
                    className={`text-sm font-bold ${
                      Number(selectedOrder.outstanding_balance) > 0
                        ? 'text-red-600'
                        : 'text-green-600'
                    }`}
                  >
                    {formatCurrency(selectedOrder.outstanding_balance)}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-charcoal-500">
                <span>
                  Rental billed {formatCurrency(selectedOrder.rental_amount)} · Rent paid{' '}
                  {formatCurrency(selectedOrder.rent_paid)} · Deposit{' '}
                  {formatCurrency(selectedOrder.security_deposit)}
                </span>
                {Number(selectedOrder.outstanding_balance) > 0 && (
                  <button
                    type="button"
                    onClick={useOutstanding}
                    className="rounded-md bg-white px-2 py-1 font-semibold text-charcoal-700 ring-1 ring-charcoal-200 hover:bg-charcoal-100"
                  >
                    Use outstanding amount
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Amount (₹)"
              type="number"
              min="0.01"
              step="0.01"
              value={form.amount}
              onChange={(event) => setForm({ ...form, amount: event.target.value })}
              required
            />
            <TextField
              label="Payment date"
              type="date"
              value={form.payment_date}
              onChange={(event) =>
                setForm({ ...form, payment_date: event.target.value })
              }
              required
            />
            <SelectField
              label="Payment type"
              value={form.payment_type}
              onChange={(event) =>
                setForm({ ...form, payment_type: event.target.value })
              }
              hint={
                form.payment_type === 'Refund'
                  ? 'Refunds cannot exceed the amount collected on this order.'
                  : form.payment_type === 'Security Deposit'
                  ? 'Security deposits do not count as rental income.'
                  : undefined
              }
            >
              {paymentTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </SelectField>
            <SelectField
              label="Payment method"
              value={form.payment_method}
              onChange={(event) =>
                setForm({ ...form, payment_method: event.target.value })
              }
            >
              {paymentMethods.map((method) => (
                <option key={method} value={method}>
                  {method}
                </option>
              ))}
            </SelectField>
            <TextField
              label="Reference number"
              placeholder="UPI reference, cheque number…"
              value={form.reference_number}
              onChange={(event) =>
                setForm({ ...form, reference_number: event.target.value })
              }
              className="sm:col-span-2"
            />
          </div>

          <TextAreaField
            label="Notes"
            placeholder="Collected by, remarks or receipt instructions…"
            value={form.notes}
            onChange={(event) => setForm({ ...form, notes: event.target.value })}
          />
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Delete payment entry?"
        message={
          deleteTarget
            ? `Remove ${deleteTarget.receipt_number} (${formatCurrency(deleteTarget.amount)})? The receipt will no longer appear in reports. This cannot be undone.`
            : ''
        }
        confirmLabel="Delete payment"
      />
    </div>
  )
}