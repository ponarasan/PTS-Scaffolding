import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useToast } from '../context/ToastContext'
import {
  dispatchesApi,
  invoicesApi,
  paymentsApi,
  rentalsApi,
  returnsApi,
} from '../services/endpoints'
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
  PageLoader,
  SectionCard,
  StatCard,
  StatusBadge,
} from '../components/ui'

export default function RentalDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { success, error: showError } = useToast()
  const [order, setOrder] = useState(null)
  const [dispatches, setDispatches] = useState([])
  const [returns, setReturns] = useState([])
  const [payments, setPayments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [confirm, setConfirm] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const orderRes = await rentalsApi.get(id)
      setOrder(orderRes.data)
      const [dispatchRes, returnRes, paymentRes] = await Promise.all([
        dispatchesApi.list({ rental_order_id: id }),
        returnsApi.list({ rental_order_id: id }),
        paymentsApi.list({ rental_order_id: id }),
      ])
      setDispatches(dispatchRes.data)
      setReturns(returnRes.data)
      setPayments(paymentRes.data)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  const paidByType = useMemo(() => {
    return payments.reduce(
      (totals, payment) => {
        const amount = Number(payment.amount)
        if (payment.payment_type === 'Security Deposit') totals.deposits += amount
        else if (payment.payment_type === 'Refund') totals.refunds += amount
        else totals.rent += amount
        return totals
      },
      { rent: 0, deposits: 0, refunds: 0 },
    )
  }, [payments])

  const runAction = async (key, action, successMessage, options = {}) => {
    setBusy(key)
    try {
      await action()
      if (options.closeConfirm) setConfirm(null)
      if (successMessage) success(successMessage)
      if (options.redirect) {
        navigate(options.redirect)
        return
      }
      await load()
    } catch (err) {
      showError(getErrorMessage(err))
    } finally {
      setBusy('')
    }
  }

  const updateStatus = (status, label) =>
    runAction(
      `status-${status}`,
      () => rentalsApi.updateStatus(id, status),
      `Order ${label}.`,
      { closeConfirm: true },
    )

  const generateInvoice = () =>
    runAction(
      'invoice',
      async () => {
        const { data } = await invoicesApi.create({
          rental_order_id: Number(id),
          invoice_date: todayInput(),
          notes: null,
        })
        navigate(`/invoices/${data.id}`)
      },
      null,
    )

  if (loading) {
    return (
      <div className="page-shell">
        <PageLoader label="Loading rental order…" />
      </div>
    )
  }

  if (error || !order) {
    return (
      <div className="page-shell">
        <PageHeader
          title="Rental order"
          actions={
            <Link to="/rentals" className="btn btn-secondary">
              <Icon name="arrow-left" size={15} />
              Back to rentals
            </Link>
          }
        />
        <Alert title="Unable to load this rental order">
          {error || 'The order could not be found.'}
        </Alert>
        <Button className="mt-4" icon="refresh" onClick={load}>
          Try again
        </Button>
      </div>
    )
  }

  const hasOutstanding = Number(order.outstanding_balance) > 0

  return (
    <div className="page-shell">
      <div className="mb-4">
        <Link
          to="/rentals"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-charcoal-500 hover:text-charcoal-900"
        >
          <Icon name="arrow-left" size={14} />
          Back to rentals
        </Link>
      </div>

      <PageHeader
        eyebrow={`${order.order_number} · ${Number(order.total_square_feet) > 0 ? 'Area billing' : `${order.billing_cycle} billing`}`}
        title={order.customer_name}
        subtitle={`${order.site_name} · ${formatDate(order.start_date)} to ${formatDate(order.expected_return_date)} · ${formatNumber(order.total_square_feet)} sq ft`}
        actions={
          <>
            <StatusBadge status={order.status} className="self-center" />
            {order.can_edit && (
              <Button
                variant="secondary"
                icon="edit"
                onClick={() => navigate(`/rentals/${order.id}/edit`)}
              >
                Edit
              </Button>
            )}
            {order.can_dispatch && (
              <Button
                icon="truck"
                onClick={() => navigate(`/dispatch?order=${order.id}`)}
              >
                Dispatch
              </Button>
            )}
            {order.can_return && (
              <Button
                variant="secondary"
                icon="return"
                onClick={() => navigate(`/returns?order=${order.id}`)}
              >
                Record return
              </Button>
            )}
          </>
        }
      />

      <div className="grid-auto-fit">
        <StatCard
          title="Rental billed"
          value={formatCurrency(order.rental_amount)}
          helper={
            Number(order.total_square_feet) > 0
              ? `${formatNumber(order.total_square_feet)} sq ft × ${formatCurrency(order.rate_per_sqft)}/sq ft/month`
              : `Estimate ${formatCurrency(order.estimated_amount)}`
          }
          icon="rupee"
          iconBg="charcoal"
        />
        <StatCard
          title="Rent collected"
          value={formatCurrency(order.rent_paid)}
          helper={`${payments.filter((p) => p.payment_type !== 'Security Deposit' && p.payment_type !== 'Refund').length} rent receipt(s)`}
          icon="wallet"
          iconBg="green"
        />
        <StatCard
          title="Outstanding"
          value={formatCurrency(order.outstanding_balance)}
          helper={hasOutstanding ? 'Payment pending' : 'Fully settled'}
          icon="invoice"
          iconBg={hasOutstanding ? 'red' : 'green'}
        />
        <StatCard
          title="Security deposit"
          value={formatCurrency(order.security_deposit)}
          helper={`${formatCurrency(order.deposit_paid)} collected · ${formatCurrency(order.refunds_paid)} refunded`}
          icon="lock"
          iconBg="blue"
        />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <SectionCard
            title="Materials on this order"
            subtitle="Planned, dispatched and returned quantities for stock tracking"
          >
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Material</th>
                    <th className="text-right">Ordered</th>
                    <th className="text-right">Dispatched</th>
                    <th className="text-right">Returned</th>
                    <th className="text-right">At site</th>
                    <th className="text-right">Pending dispatch</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <p className="font-medium text-charcoal-900">{item.product_name}</p>
                        <p className="text-[11px] text-charcoal-400">{item.product_code}</p>
                      </td>
                      <td className="text-right tabular-nums">
                        {formatNumber(item.quantity)} {item.unit}
                      </td>
                      <td className="text-right tabular-nums">
                        {formatNumber(item.dispatched_quantity)}
                      </td>
                      <td className="text-right tabular-nums">
                        {formatNumber(item.returned_quantity)}
                      </td>
                      <td className="text-right">
                        <span
                          className={
                            Number(item.outstanding_quantity) > 0
                              ? 'font-semibold text-amber-700'
                              : 'text-charcoal-500'
                          }
                        >
                          {formatNumber(item.outstanding_quantity)}
                        </span>
                      </td>
                      <td className="text-right tabular-nums text-charcoal-500">
                        {formatNumber(item.undelivered_quantity)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>

          <SectionCard
            title="Dispatch history"
            subtitle={`${dispatches.length} delivery record(s) for this order`}
            action={
              order.can_dispatch ? (
                <Button
                  variant="secondary"
                  size="sm"
                  icon="plus"
                  onClick={() => navigate(`/dispatch?order=${order.id}`)}
                >
                  New dispatch
                </Button>
              ) : null
            }
          >
            {dispatches.length === 0 ? (
              <EmptyState
                compact
                icon="truck"
                title="Nothing dispatched yet"
                message="Materials leave available stock only when a dispatch is recorded."
              />
            ) : (
              <div className="divide-y divide-charcoal-100">
                {dispatches.map((dispatch) => (
                  <div key={dispatch.id} className="px-4 py-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-card bg-amber-50 text-amber-700">
                          <Icon name="truck" size={16} />
                        </span>
                        <div>
                          <p className="text-sm font-semibold text-charcoal-900">
                            {dispatch.dispatch_number}
                          </p>
                          <p className="text-xs text-charcoal-500">
                            {formatDate(dispatch.dispatch_date)} · {dispatch.vehicle_number} ·{' '}
                            {dispatch.driver_name}
                          </p>
                        </div>
                      </div>
                      <p className="text-xs font-semibold text-charcoal-600">
                        {formatNumber(dispatch.total_quantity)} units
                      </p>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2 pl-12">
                      {dispatch.items.map((item) => (
                        <Badge key={item.id} variant="neutral">
                          {item.product_name} · {formatNumber(item.quantity)} {item.unit}
                        </Badge>
                      ))}
                    </div>
                    {dispatch.delivery_notes && (
                      <p className="mt-2 pl-12 text-xs text-charcoal-500">{dispatch.delivery_notes}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard
            title="Return history"
            subtitle={`${returns.length} return record(s) for this order`}
            action={
              order.can_return ? (
                <Button
                  variant="secondary"
                  size="sm"
                  icon="plus"
                  onClick={() => navigate(`/returns?order=${order.id}`)}
                >
                  New return
                </Button>
              ) : null
            }
          >
            {returns.length === 0 ? (
              <EmptyState
                compact
                icon="return"
                title="No materials returned yet"
                message="Good, damaged and missing returns will be recorded here."
              />
            ) : (
              <div className="divide-y divide-charcoal-100">
                {returns.map((record) => (
                  <div key={record.id} className="px-4 py-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-card bg-green-50 text-green-700">
                          <Icon name="return" size={16} />
                        </span>
                        <div>
                          <p className="text-sm font-semibold text-charcoal-900">
                            {record.return_number}
                          </p>
                          <p className="text-xs text-charcoal-500">
                            {formatDate(record.return_date)} ·{' '}
                            {formatNumber(record.total_quantity)} units received
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="mt-3 overflow-x-auto pl-12">
                      <table className="table">
                        <thead>
                          <tr>
                            <th>Material</th>
                            <th className="text-right">Good</th>
                            <th className="text-right">Damaged</th>
                            <th className="text-right">Missing</th>
                          </tr>
                        </thead>
                        <tbody>
                          {record.items.map((item) => (
                            <tr key={item.id}>
                              <td className="text-xs">{item.product_name}</td>
                              <td className="text-right text-xs">{formatNumber(item.good_quantity)}</td>
                              <td className="text-right text-xs">{formatNumber(item.damaged_quantity)}</td>
                              <td className="text-right text-xs">{formatNumber(item.missing_quantity)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {record.notes && (
                      <p className="mt-2 pl-12 text-xs text-charcoal-500">{record.notes}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard
            title="Payments"
            subtitle="Rent, deposits and refunds recorded against this order"
            action={
              <Button
                variant="secondary"
                size="sm"
                icon="plus"
                onClick={() => navigate(`/payments?order=${order.id}`)}
              >
                Record payment
              </Button>
            }
          >
            {payments.length === 0 ? (
              <EmptyState
                compact
                icon="wallet"
                title="No payments recorded"
                message="Record advances, rent or security deposits for this order."
              />
            ) : (
              <div className="table-container">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Receipt</th>
                      <th>Date</th>
                      <th>Type</th>
                      <th>Method</th>
                      <th className="text-right">Amount</th>
                      <th className="text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((payment) => (
                      <tr key={payment.id}>
                        <td className="text-xs font-semibold text-charcoal-900">
                          {payment.receipt_number}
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
                        <td className="text-xs">{payment.payment_method}</td>
                        <td className="text-right font-medium">
                          {formatCurrency(payment.amount)}
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            className="text-xs font-semibold text-blue-600 hover:underline"
                            onClick={() => navigate(`/payments/${payment.id}/receipt`)}
                          >
                            Receipt
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </div>

        <div className="space-y-5">
          <SectionCard title="Order summary">
            <div className="space-y-3.5 px-5 py-5 text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-charcoal-500">Order number</span>
                <span className="font-medium text-charcoal-900">{order.order_number}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-charcoal-500">Customer</span>
                <span className="max-w-[190px] text-right font-medium text-charcoal-900">
                  {order.customer_name}
                  {order.customer_company ? (
                    <span className="block text-[11px] font-normal text-charcoal-400">
                      {order.customer_company}
                    </span>
                  ) : null}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-charcoal-500">Phone</span>
                <span className="font-medium text-charcoal-900">{order.customer_phone}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-charcoal-500">Site</span>
                <span className="max-w-[190px] text-right font-medium text-charcoal-900">
                  {order.site_name}
                  <span className="block text-[11px] font-normal leading-relaxed text-charcoal-400">
                    {order.site_address}
                  </span>
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-charcoal-500">Rental start</span>
                <span className="font-medium text-charcoal-900">{formatDate(order.start_date)}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-charcoal-500">Expected return</span>
                <span className="font-medium text-charcoal-900">
                  {formatDate(order.expected_return_date)}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-charcoal-500">Rental area</span>
                <span className="font-medium text-charcoal-900">
                  {formatNumber(order.total_square_feet)} sq ft
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-charcoal-500">Area rate</span>
                <span className="text-right font-medium text-charcoal-900">
                  {formatCurrency(order.rate_per_sqft)}
                  <span className="block text-[11px] font-normal text-charcoal-400">
                    per sq ft / month
                  </span>
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-charcoal-500">Billing</span>
                <span className="font-medium text-charcoal-900">Monthly</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-charcoal-500">Dispatches</span>
                <span className="font-medium text-charcoal-900">{dispatches.length}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-charcoal-500">Returns</span>
                <span className="font-medium text-charcoal-900">{returns.length}</span>
              </div>
              <div className="flex justify-between gap-3 border-t border-charcoal-100 pt-3.5">
                <span className="font-semibold text-charcoal-900">Outstanding</span>
                <span
                  className={`font-bold ${
                    hasOutstanding ? 'text-red-600' : 'text-green-600'
                  }`}
                >
                  {formatCurrency(order.outstanding_balance)}
                </span>
              </div>
              <div className="flex justify-between gap-3 text-xs">
                <span className="text-charcoal-500">Rent collected by type</span>
                <span className="text-right text-charcoal-600">
                  {formatCurrency(paidByType.rent)} rent
                  <br />
                  {formatCurrency(paidByType.deposits)} deposit
                  {paidByType.refunds > 0 && (
                    <>
                      <br />
                      {formatCurrency(paidByType.refunds)} refunded
                    </>
                  )}
                </span>
              </div>
            </div>
            {order.notes && (
              <div className="border-t border-charcoal-100 px-5 py-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-400">
                  Notes
                </p>
                <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-charcoal-500">
                  {order.notes}
                </p>
              </div>
            )}
          </SectionCard>

          <SectionCard title="Actions">
            <div className="space-y-2 px-4 py-4">
              {order.status === 'Pending' && (
                <Button
                  icon="check"
                  className="w-full"
                  loading={busy === 'status-Confirmed'}
                  onClick={() => updateStatus('Confirmed', 'confirmed')}
                >
                  Confirm order
                </Button>
              )}
              {order.can_dispatch && (
                <Button
                  icon="truck"
                  className="w-full"
                  onClick={() => navigate(`/dispatch?order=${order.id}`)}
                >
                  Record dispatch
                </Button>
              )}
              {order.can_return && (
                <Button
                  variant="secondary"
                  icon="return"
                  className="w-full"
                  onClick={() => navigate(`/returns?order=${order.id}`)}
                >
                  Record return
                </Button>
              )}
              <Button
                variant="secondary"
                icon="payment"
                className="w-full"
                onClick={() => navigate(`/payments?order=${order.id}`)}
              >
                Record payment
              </Button>
              {order.invoice_id ? (
                <Button
                  variant="secondary"
                  icon="invoice"
                  className="w-full"
                  onClick={() => navigate(`/invoices/${order.invoice_id}`)}
                >
                  View invoice
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  icon="invoice"
                  className="w-full"
                  disabled={order.dispatch_count === 0}
                  loading={busy === 'invoice'}
                  onClick={generateInvoice}
                >
                  {order.dispatch_count === 0
                    ? 'Invoice after dispatch'
                    : 'Generate invoice'}
                </Button>
              )}
              {order.status === 'Dispatched' && (
                <Button
                  variant="secondary"
                  icon="clock"
                  className="w-full"
                  loading={busy === 'status-Active'}
                  onClick={() => updateStatus('Active', 'marked active')}
                >
                  Mark as active
                </Button>
              )}
              {order.can_complete && (
                <Button
                  variant="secondary"
                  icon="check-circle"
                  className="w-full"
                  onClick={() =>
                    setConfirm({
                      title: 'Complete rental order?',
                      message:
                        'All dispatched materials have been returned. Completing the order locks its history and keeps all records for reporting.',
                      confirmLabel: 'Complete order',
                      danger: false,
                      action: () => updateStatus('Completed', 'completed'),
                    })
                  }
                >
                  Complete order
                </Button>
              )}
              {order.can_edit && (
                <Button
                  variant="ghost"
                  icon="edit"
                  className="w-full"
                  onClick={() => navigate(`/rentals/${order.id}/edit`)}
                >
                  Edit order
                </Button>
              )}
              {order.can_cancel && (
                <Button
                  variant="danger"
                  icon="close"
                  className="w-full"
                  onClick={() =>
                    setConfirm({
                      title: 'Cancel rental order?',
                      message:
                        'Cancelling keeps the order in history but stops any further dispatch or payment activity. This cannot be undone.',
                      confirmLabel: 'Cancel order',
                      danger: true,
                      action: () => updateStatus('Cancelled', 'cancelled'),
                    })
                  }
                >
                  Cancel order
                </Button>
              )}
              {order.can_delete && (
                <Button
                  variant="danger"
                  icon="trash"
                  className="w-full"
                  onClick={() =>
                    setConfirm({
                      title: 'Delete rental order?',
                      message:
                        'This permanently removes the draft order. Orders with dispatch, payment or invoice history cannot be deleted.',
                      confirmLabel: 'Delete order',
                      danger: true,
                      action: () =>
                        runAction(
                          'delete',
                          () => rentalsApi.remove(order.id),
                          'Rental order deleted.',
                          { closeConfirm: true, redirect: '/rentals' },
                        ),
                    })
                  }
                >
                  Delete order
                </Button>
              )}
            </div>
          </SectionCard>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(confirm)}
        onClose={() => !busy && setConfirm(null)}
        onConfirm={() => confirm?.action()}
        title={confirm?.title}
        message={confirm?.message}
        confirmLabel={confirm?.confirmLabel}
        danger={confirm?.danger}
        loading={Boolean(busy)}
      />
    </div>
  )
}