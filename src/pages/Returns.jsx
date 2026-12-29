import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useToast } from '../context/ToastContext'
import { rentalsApi, returnsApi } from '../services/endpoints'
import {
  formatDate,
  formatNumber,
  getErrorMessage,
  todayInput,
} from '../utils/format'
import { Icon } from '../components/Icons'
import {
  Alert,
  Button,
  EmptyState,
  Modal,
  PageHeader,
  SearchInput,
  SectionCard,
  SelectField,
  StatCard,
  TableLoading,
  TextAreaField,
  TextField,
} from '../components/ui'

function emptyForm(orderId = '') {
  return {
    rental_order_id: orderId,
    return_date: todayInput(),
    notes: '',
    idempotency_key: crypto.randomUUID(),
  }
}

function blankConditions(items) {
  return Object.fromEntries(
    items.map((item) => [
      item.product_id,
      {
        good: String(item.outstanding_quantity),
        damaged: '0',
        missing: '0',
      },
    ]),
  )
}

export default function Returns() {
  const { success, error: showError } = useToast()
  const [searchParams] = useSearchParams()
  const prefillOrderId = searchParams.get('order')
  const handledPrefill = useRef('')

  const [returns, setReturns] = useState([])
  const [orders, setOrders] = useState([])
  const [eligibleOrders, setEligibleOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  const [formOpen, setFormOpen] = useState(false)
  const [form, setForm] = useState(emptyForm())
  const [orderDetail, setOrderDetail] = useState(null)
  const [conditions, setConditions] = useState({})
  const [orderLoading, setOrderLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [viewTarget, setViewTarget] = useState(null)

  const loadLookups = useCallback(async () => {
    try {
      const [eligibleRes, ordersRes] = await Promise.all([
        returnsApi.eligibleOrders(),
        rentalsApi.list(),
      ])
      setEligibleOrders(eligibleRes.data)
      setOrders(ordersRes.data)
    } catch (error) {
      showError(getErrorMessage(error))
    }
  }, [showError])

  const loadReturns = useCallback(async () => {
    try {
      const { data } = await returnsApi.list({ search: search.trim() || undefined })
      setReturns(data)
    } catch (error) {
      showError(getErrorMessage(error))
    } finally {
      setLoading(false)
    }
  }, [search, showError])

  useEffect(() => {
    loadLookups()
  }, [loadLookups])

  useEffect(() => {
    setLoading(true)
    const timer = window.setTimeout(loadReturns, 250)
    return () => window.clearTimeout(timer)
  }, [loadReturns, refreshKey])

  const refresh = () => {
    setRefreshKey((key) => key + 1)
    loadLookups()
  }

  const orderName = useMemo(() => {
    const map = new Map(orders.map((order) => [order.id, order]))
    return (orderId) => map.get(orderId)
  }, [orders])

  const loadOrder = useCallback(async (orderId) => {
    if (!orderId) {
      setOrderDetail(null)
      setConditions({})
      return
    }
    setOrderLoading(true)
    setFormError('')
    try {
      const { data } = await rentalsApi.get(orderId)
      setOrderDetail(data)
      const outstanding = data.items.filter(
        (item) => Number(item.outstanding_quantity) > 0,
      )
      setConditions(blankConditions(outstanding))
      setForm((current) => ({
        ...current,
        rental_order_id: String(data.id),
        return_date:
          current.return_date < data.start_date ? data.start_date : current.return_date,
      }))
    } catch (error) {
      setOrderDetail(null)
      setConditions({})
      setFormError(getErrorMessage(error))
    } finally {
      setOrderLoading(false)
    }
  }, [])

  const closeModal = () => {
    if (saving) return
    setFormOpen(false)
    setOrderDetail(null)
    setConditions({})
    setFormError('')
  }

  const openCreate = useCallback(
    (orderId = '') => {
      const normalized = orderId ? String(orderId) : ''
      setForm(emptyForm(normalized))
      setOrderDetail(null)
      setConditions({})
      setFormError('')
      setFormOpen(true)
      if (normalized) loadOrder(normalized)
    },
    [loadOrder],
  )

  useEffect(() => {
    if (!prefillOrderId || handledPrefill.current === prefillOrderId) return
    if (!eligibleOrders.some((order) => String(order.id) === String(prefillOrderId))) {
      return
    }
    handledPrefill.current = prefillOrderId
    openCreate(prefillOrderId)
  }, [prefillOrderId, eligibleOrders, openCreate])

  const outstandingItems = useMemo(
    () =>
      (orderDetail?.items || []).filter(
        (item) => Number(item.outstanding_quantity) > 0,
      ),
    [orderDetail],
  )

  const totals = useMemo(
    () =>
      outstandingItems.reduce(
        (accumulator, item) => {
          const row = conditions[item.product_id] || {}
          accumulator.good += Number(row.good || 0)
          accumulator.damaged += Number(row.damaged || 0)
          accumulator.missing += Number(row.missing || 0)
          return accumulator
        },
        { good: 0, damaged: 0, missing: 0 },
      ),
    [outstandingItems, conditions],
  )
  const totalReturning = totals.good + totals.damaged + totals.missing

  const changeOrder = (event) => {
    const orderId = event.target.value
    setForm((current) => ({ ...current, rental_order_id: orderId }))
    setOrderDetail(null)
    setConditions({})
    setFormError('')
    loadOrder(orderId)
  }

  const setCondition = (productId, field, value) => {
    setConditions((current) => ({
      ...current,
      [productId]: { ...(current[productId] || {}), [field]: value },
    }))
  }

  const validate = () => {
    if (!form.rental_order_id) return 'Select a rental order with materials at site.'
    if (!form.return_date) return 'Choose a return date.'
    if (!orderDetail) return 'The rental order details are still loading.'
    if (form.return_date < orderDetail.start_date)
      return `Return date cannot be before ${formatDate(orderDetail.start_date)}.`
    if (outstandingItems.length === 0) return 'This order has no materials at site.'
    for (const item of outstandingItems) {
      const row = conditions[item.product_id] || {}
      const good = Number(row.good || 0)
      const damaged = Number(row.damaged || 0)
      const missing = Number(row.missing || 0)
      if (good < 0 || damaged < 0 || missing < 0)
        return 'Return quantities cannot be negative.'
      const rowTotal = good + damaged + missing
      if (rowTotal > Number(item.outstanding_quantity))
        return `Return for ${item.product_name} exceeds the ${item.outstanding_quantity} ${item.unit} currently at site.`
    }
    if (totalReturning <= 0) return 'Enter a return quantity for at least one material.'
    return ''
  }

  const submit = async (event) => {
    event.preventDefault()
    const validationError = validate()
    if (validationError) {
      setFormError(validationError)
      return
    }
    setSaving(true)
    setFormError('')
    try {
      const items = outstandingItems
        .map((item) => {
          const row = conditions[item.product_id] || {}
          return {
            product_id: item.product_id,
            good_quantity: Number(row.good || 0),
            damaged_quantity: Number(row.damaged || 0),
            missing_quantity: Number(row.missing || 0),
          }
        })
        .filter(
          (item) =>
            item.good_quantity + item.damaged_quantity + item.missing_quantity > 0,
        )
      await returnsApi.create({
        rental_order_id: Number(form.rental_order_id),
        return_date: form.return_date,
        notes: form.notes.trim() || null,
        idempotency_key: form.idempotency_key,
        items,
      })
      success('Return recorded. Good stock is available; damaged and missing stay blocked.')
      setFormOpen(false)
      setOrderDetail(null)
      setConditions({})
      refresh()
    } catch (error) {
      setFormError(getErrorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  const stats = useMemo(
    () =>
      returns.reduce(
        (accumulator, record) => {
          for (const item of record.items) {
            accumulator.good += Number(item.good_quantity)
            accumulator.damaged += Number(item.damaged_quantity)
            accumulator.missing += Number(item.missing_quantity)
          }
          return accumulator
        },
        { good: 0, damaged: 0, missing: 0 },
      ),
    [returns],
  )

  return (
    <div className="page-shell">
      <PageHeader
        eyebrow="Stock in"
        title="Returns"
        subtitle="Receive good material back into available stock and record damaged or missing units separately."
        actions={
          <>
            <Button variant="secondary" icon="refresh" onClick={refresh}>
              Refresh
            </Button>
            <Button
              icon="return"
              onClick={() => openCreate('')}
              disabled={eligibleOrders.length === 0 && !loading}
            >
              Record return
            </Button>
          </>
        }
      />

      <div className="grid-auto-fit">
        <StatCard
          title="Return records"
          value={formatNumber(returns.length)}
          helper="Loaded return history"
          icon="return"
          iconBg="green"
        />
        <StatCard
          title="Good returned"
          value={formatNumber(stats.good)}
          helper="Back in available stock"
          icon="check-circle"
          iconBg="green"
        />
        <StatCard
          title="Damaged"
          value={formatNumber(stats.damaged)}
          helper="Blocked from rental"
          icon="alert"
          iconBg="red"
        />
        <StatCard
          title="Missing"
          value={formatNumber(stats.missing)}
          helper="Pending settlement"
          icon="search"
          iconBg="charcoal"
        />
      </div>

      <div className="mt-5">
        <div className="filter-bar">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search return number or rental order…"
            className="flex-1"
          />
          {eligibleOrders.length > 0 && (
            <div className="flex items-center gap-2 rounded-card bg-blue-50 px-3 py-2 text-xs font-medium text-blue-700">
              <Icon name="info" size={14} />
              {eligibleOrders.length} order{eligibleOrders.length === 1 ? '' : 's'} with
              materials at site
            </div>
          )}
        </div>
      </div>

      {eligibleOrders.length === 0 && !loading && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-card border border-charcoal-200 bg-white px-4 py-3.5 text-xs text-charcoal-500">
          <span className="inline-flex items-center gap-2">
            <Icon name="info" size={15} />
            No dispatched materials are currently awaiting return.
          </span>
          <Link to="/dispatch" className="font-semibold text-blue-600 hover:underline underline-offset-2">
            Review dispatch
          </Link>
        </div>
      )}

      <SectionCard className="mt-4">
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Return</th>
                <th>Order / customer</th>
                <th>Date</th>
                <th className="text-right">Good</th>
                <th className="text-right">Damaged</th>
                <th className="text-right">Missing</th>
                <th className="text-right">Total units</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableLoading colSpan={8} message="Loading returns…" />
              ) : returns.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <EmptyState
                      icon="return"
                      title={search ? 'No matching returns' : 'No returns recorded yet'}
                      message={
                        search
                          ? 'Try a different return number or order.'
                          : 'Materials at customer sites will appear here once returned.'
                      }
                      action={
                        eligibleOrders.length > 0 ? (
                          <Button onClick={() => openCreate('')} icon="return">
                            Record first return
                          </Button>
                        ) : null
                      }
                    />
                  </td>
                </tr>
              ) : (
                returns.map((record) => {
                  const order = orderName(record.rental_order_id)
                  const recordTotals = record.items.reduce(
                    (accumulator, item) => {
                      accumulator.good += Number(item.good_quantity)
                      accumulator.damaged += Number(item.damaged_quantity)
                      accumulator.missing += Number(item.missing_quantity)
                      return accumulator
                    },
                    { good: 0, damaged: 0, missing: 0 },
                  )
                  return (
                    <tr key={record.id}>
                      <td className="font-semibold text-charcoal-900">
                        {record.return_number}
                      </td>
                      <td>
                        <Link
                          to={`/rentals/${record.rental_order_id}`}
                          className="text-xs font-semibold text-charcoal-700 hover:underline"
                        >
                          {record.order_number}
                        </Link>
                        <p className="mt-0.5 text-[11px] text-charcoal-400">
                          {order ? order.customer_name : 'Rental order'}
                        </p>
                      </td>
                      <td className="whitespace-nowrap text-xs">
                        {formatDate(record.return_date)}
                      </td>
                      <td className="text-right text-xs font-semibold text-green-700">
                        {formatNumber(recordTotals.good)}
                      </td>
                      <td className="text-right text-xs font-semibold text-red-600">
                        {formatNumber(recordTotals.damaged)}
                      </td>
                      <td className="text-right text-xs text-charcoal-500">
                        {formatNumber(recordTotals.missing)}
                      </td>
                      <td className="text-right font-semibold tabular-nums">
                        {formatNumber(record.total_quantity)}
                      </td>
                      <td className="text-right">
                        <button
                          type="button"
                          className="text-xs font-semibold text-blue-600 hover:underline"
                          onClick={() => setViewTarget(record)}
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <Modal
        open={formOpen}
        onClose={closeModal}
        title="Record material return"
        subtitle="Good units return to available stock. Damaged and missing units remain blocked."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={closeModal} disabled={saving}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="return-form"
              icon="return"
              loading={saving}
              disabled={!orderDetail || totalReturning <= 0}
            >
              Save return
            </Button>
          </>
        }
      >
        <form id="return-form" onSubmit={submit} className="space-y-5" noValidate>
          {formError && <Alert>{formError}</Alert>}

          {eligibleOrders.length === 0 && !form.rental_order_id && (
            <Alert tone="warning" title="No materials awaiting return">
              Dispatch materials to a customer site before recording a return.
            </Alert>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              label="Rental order"
              value={form.rental_order_id}
              onChange={changeOrder}
              required
              hint={
                eligibleOrders.length
                  ? `${eligibleOrders.length} order(s) with material at site`
                  : 'No returnable orders available'
              }
            >
              <option value="">Select an order with material at site</option>
              {eligibleOrders.map((order) => (
                <option key={order.id} value={order.id}>
                  {order.order_number} · {order.customer_name} · {order.site_name}
                </option>
              ))}
            </SelectField>
            <TextField
              label="Return date"
              type="date"
              min={orderDetail?.start_date}
              value={form.return_date}
              onChange={(event) => setForm({ ...form, return_date: event.target.value })}
              required
            />
          </div>

          {orderLoading && (
            <div className="flex items-center gap-2 rounded-card border border-charcoal-200 bg-charcoal-50 px-4 py-3 text-xs text-charcoal-500">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
              Loading materials at site…
            </div>
          )}

          {orderDetail && (
            <div className="rounded-card border border-charcoal-200">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-charcoal-200 bg-charcoal-50/70 px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-charcoal-900">
                    {orderDetail.order_number} · {orderDetail.customer_name}
                  </p>
                  <p className="text-[11px] text-charcoal-500">
                    {orderDetail.site_name} · due {formatDate(orderDetail.expected_return_date)}
                  </p>
                </div>
                <span className="rounded-md bg-white px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-charcoal-500 ring-1 ring-charcoal-200">
                  {orderDetail.status}
                </span>
              </div>
              {outstandingItems.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-charcoal-500">
                  This order has no materials at site to return.
                </p>
              ) : (
                <div className="divide-y divide-charcoal-100">
                  <div className="hidden grid-cols-[1fr_90px_90px_90px] gap-3 bg-charcoal-50/50 px-4 py-2 text-[10px] font-semibold uppercase tracking-wider text-charcoal-400 sm:grid">
                    <span>Material · at site</span>
                    <span className="text-center">Good</span>
                    <span className="text-center">Damaged</span>
                    <span className="text-center">Missing</span>
                  </div>
                  {outstandingItems.map((item) => {
                    const row = conditions[item.product_id] || {}
                    const rowTotal =
                      Number(row.good || 0) +
                      Number(row.damaged || 0) +
                      Number(row.missing || 0)
                    return (
                      <div
                        key={item.product_id}
                        className="grid gap-2 px-4 py-3 sm:grid-cols-[1fr_90px_90px_90px] sm:items-center sm:gap-3"
                      >
                        <div>
                          <p className="text-sm font-medium text-charcoal-900">{item.product_name}</p>
                          <p className="text-[11px] text-charcoal-500">
                            {formatNumber(item.outstanding_quantity)} {item.unit} at site ·
                            returning {formatNumber(rowTotal)}
                          </p>
                        </div>
                        {['good', 'damaged', 'missing'].map((field) => (
                          <div key={field}>
                            <label className="label sm:hidden" htmlFor={`${field}-${item.product_id}`}>
                              {field}
                            </label>
                            <input
                              id={`${field}-${item.product_id}`}
                              type="number"
                              min="0"
                              max={item.outstanding_quantity}
                              step="0.01"
                              className="input text-center"
                              value={row[field] ?? '0'}
                              onChange={(event) =>
                                setCondition(item.product_id, field, event.target.value)
                              }
                              aria-label={`${field} quantity for ${item.product_name}`}
                            />
                          </div>
                        ))}
                      </div>
                    )
                  })}
                </div>
              )}
              <div className="grid grid-cols-2 gap-2 border-t border-charcoal-200 bg-charcoal-50/70 px-4 py-3 text-xs sm:grid-cols-4">
                <span className="text-charcoal-500">
                  Good <b className="block text-base text-green-700">{formatNumber(totals.good)}</b>
                </span>
                <span className="text-charcoal-500">
                  Damaged{' '}
                  <b className="block text-base text-red-600">{formatNumber(totals.damaged)}</b>
                </span>
                <span className="text-charcoal-500">
                  Missing{' '}
                  <b className="block text-base text-charcoal-700">{formatNumber(totals.missing)}</b>
                </span>
                <span className="text-charcoal-500">
                  Total{' '}
                  <b className="block text-base text-charcoal-900">
                    {formatNumber(totalReturning)}
                  </b>
                </span>
              </div>
            </div>
          )}

          <TextAreaField
            label="Return notes"
            placeholder="Condition remarks, site supervisor details or missing material notes…"
            value={form.notes}
            onChange={(event) => setForm({ ...form, notes: event.target.value })}
          />
        </form>
      </Modal>

      <Modal
        open={Boolean(viewTarget)}
        onClose={() => setViewTarget(null)}
        title={viewTarget?.return_number || 'Return'}
        subtitle={
          viewTarget
            ? `${formatDate(viewTarget.return_date)} · {viewTarget.order_number} · {formatNumber(
                viewTarget.total_quantity,
              )} units`
            : ''
        }
        size="md"
        footer={
          <Button variant="secondary" onClick={() => setViewTarget(null)}>
            Close
          </Button>
        }
      >
        {viewTarget && (
          <div className="space-y-4">
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Material</th>
                    <th className="text-right">Good</th>
                    <th className="text-right">Damaged</th>
                    <th className="text-right">Missing</th>
                    <th className="text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {viewTarget.items.map((item) => (
                    <tr key={item.id}>
                      <td className="text-sm font-medium text-charcoal-900">
                        {item.product_name}
                      </td>
                      <td className="text-right text-xs text-green-700">
                        {formatNumber(item.good_quantity)}
                      </td>
                      <td className="text-right text-xs text-red-600">
                        {formatNumber(item.damaged_quantity)}
                      </td>
                      <td className="text-right text-xs text-charcoal-500">
                        {formatNumber(item.missing_quantity)}
                      </td>
                      <td className="text-right text-xs font-semibold">
                        {formatNumber(item.quantity)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {viewTarget.notes && (
              <p className="rounded-card bg-charcoal-50 px-4 py-3 text-xs leading-relaxed text-charcoal-500">
                {viewTarget.notes}
              </p>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}