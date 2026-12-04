import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useToast } from '../context/ToastContext'
import { dispatchesApi, rentalsApi } from '../services/endpoints'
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
    dispatch_date: todayInput(),
    vehicle_number: '',
    driver_name: '',
    delivery_notes: '',
    idempotency_key: crypto.randomUUID(),
  }
}

export default function Dispatch() {
  const { success, error: showError } = useToast()
  const [searchParams] = useSearchParams()
  const prefillOrderId = searchParams.get('order')
  const handledPrefill = useRef('')

  const [dispatches, setDispatches] = useState([])
  const [eligibleOrders, setEligibleOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  const [formOpen, setFormOpen] = useState(false)
  const [form, setForm] = useState(emptyForm())
  const [orderDetail, setOrderDetail] = useState(null)
  const [itemQtys, setItemQtys] = useState({})
  const [orderLoading, setOrderLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [viewTarget, setViewTarget] = useState(null)

  const loadEligible = useCallback(async () => {
    try {
      const { data } = await dispatchesApi.eligibleOrders()
      setEligibleOrders(data)
    } catch (error) {
      showError(getErrorMessage(error))
    }
  }, [showError])

  const loadDispatches = useCallback(async () => {
    try {
      const { data } = await dispatchesApi.list({ search: search.trim() || undefined })
      setDispatches(data)
    } catch (error) {
      showError(getErrorMessage(error))
    } finally {
      setLoading(false)
    }
  }, [search, showError])

  useEffect(() => {
    loadEligible()
  }, [loadEligible])

  useEffect(() => {
    setLoading(true)
    const timer = window.setTimeout(loadDispatches, 250)
    return () => window.clearTimeout(timer)
  }, [loadDispatches, refreshKey])

  const refresh = () => {
    setRefreshKey((key) => key + 1)
    loadEligible()
  }

  const loadOrder = useCallback(
    async (orderId) => {
      if (!orderId) {
        setOrderDetail(null)
        setItemQtys({})
        return
      }
      setOrderLoading(true)
      setFormError('')
      try {
        const { data } = await rentalsApi.get(orderId)
        setOrderDetail(data)
        const pending = data.items.filter(
          (item) => Number(item.undelivered_quantity) > 0,
        )
        setItemQtys(
          Object.fromEntries(
            pending.map((item) => [
              item.product_id,
              String(item.undelivered_quantity),
            ]),
          ),
        )
        setForm((current) => ({
          ...current,
          rental_order_id: String(data.id),
          dispatch_date:
            current.dispatch_date < data.start_date
              ? data.start_date
              : current.dispatch_date,
        }))
      } catch (error) {
        setOrderDetail(null)
        setItemQtys({})
        setFormError(getErrorMessage(error))
      } finally {
        setOrderLoading(false)
      }
    },
    [],
  )

  const closeModal = () => {
    if (saving) return
    setFormOpen(false)
    setOrderDetail(null)
    setItemQtys({})
    setFormError('')
  }

  const openCreate = useCallback(
    (orderId = '') => {
      const normalized = orderId ? String(orderId) : ''
      setForm(emptyForm(normalized))
      setOrderDetail(null)
      setItemQtys({})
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

  const pendingItems = useMemo(
    () =>
      (orderDetail?.items || []).filter(
        (item) => Number(item.undelivered_quantity) > 0,
      ),
    [orderDetail],
  )

  const totalUnits = useMemo(
    () =>
      pendingItems.reduce((sum, item) => sum + Number(itemQtys[item.product_id] || 0), 0),
    [pendingItems, itemQtys],
  )

  const changeOrder = (event) => {
    const orderId = event.target.value
    setForm((current) => ({ ...current, rental_order_id: orderId }))
    setOrderDetail(null)
    setItemQtys({})
    setFormError('')
    loadOrder(orderId)
  }

  const validate = () => {
    if (!form.rental_order_id) return 'Select a rental order to dispatch.'
    if (!form.dispatch_date) return 'Choose a dispatch date.'
    if (!form.vehicle_number.trim()) return 'Vehicle number is required.'
    if (!form.driver_name.trim()) return 'Driver name is required.'
    if (!orderDetail) return 'The rental order details are still loading.'
    if (form.dispatch_date < orderDetail.start_date)
      return `Dispatch date cannot be before ${formatDate(orderDetail.start_date)}.`
    const positive = pendingItems.filter(
      (item) => Number(itemQtys[item.product_id] || 0) > 0,
    )
    if (positive.length === 0) return 'Enter a dispatch quantity for at least one material.'
    for (const item of pendingItems) {
      const qty = Number(itemQtys[item.product_id] || 0)
      if (qty < 0) return 'Dispatch quantities cannot be negative.'
      if (qty > Number(item.undelivered_quantity))
        return `Cannot dispatch more than ${item.undelivered_quantity} ${item.unit} of ${item.product_name}.`
    }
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
      const items = pendingItems
        .map((item) => ({
          product_id: item.product_id,
          quantity: Number(itemQtys[item.product_id]),
        }))
        .filter((item) => item.quantity > 0)
      await dispatchesApi.create({
        rental_order_id: Number(form.rental_order_id),
        dispatch_date: form.dispatch_date,
        vehicle_number: form.vehicle_number.trim(),
        driver_name: form.driver_name.trim(),
        delivery_notes: form.delivery_notes.trim() || null,
        idempotency_key: form.idempotency_key,
        items,
      })
      success('Dispatch recorded. Stock has been updated.')
      setFormOpen(false)
      setOrderDetail(null)
      setItemQtys({})
      refresh()
    } catch (error) {
      setFormError(getErrorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  const totalDispatched = dispatches.reduce(
    (sum, item) => sum + Number(item.total_quantity),
    0,
  )
  const uniqueOrders = new Set(dispatches.map((item) => item.rental_order_id)).size

  return (
    <div className="page-shell">
      <PageHeader
        eyebrow="Stock out"
        title="Dispatch"
        subtitle="Record material leaving the yard. Available stock is deducted only when a dispatch is saved."
        actions={
          <>
            <Button variant="secondary" icon="refresh" onClick={refresh}>
              Refresh
            </Button>
            <Button
              icon="truck"
              onClick={() => openCreate('')}
              disabled={eligibleOrders.length === 0 && !loading}
            >
              New dispatch
            </Button>
          </>
        }
      />

      <div className="grid-auto-fit">
        <StatCard
          title="Dispatch records"
          value={formatNumber(dispatches.length)}
          helper="Loaded delivery notes"
          icon="truck"
          iconBg="amber"
        />
        <StatCard
          title="Units dispatched"
          value={formatNumber(totalDispatched)}
          helper="Across loaded records"
          icon="box"
          iconBg="charcoal"
        />
        <StatCard
          title="Orders delivered"
          value={formatNumber(uniqueOrders)}
          helper="Unique rental orders"
          icon="clipboard"
          iconBg="blue"
        />
        <StatCard
          title="Ready to dispatch"
          value={formatNumber(eligibleOrders.length)}
          helper="Orders with pending materials"
          icon="check-circle"
          iconBg="green"
        />
      </div>

      <div className="mt-5">
        <div className="filter-bar">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search dispatch number, order, vehicle or driver…"
            className="flex-1"
          />
          {eligibleOrders.length > 0 && (
            <div className="flex items-center gap-2 rounded-card bg-green-50 px-3 py-2 text-xs font-medium text-green-700">
              <Icon name="info" size={14} />
              {eligibleOrders.length} order{eligibleOrders.length === 1 ? '' : 's'} waiting
              for dispatch
            </div>
          )}
        </div>
      </div>

      {eligibleOrders.length === 0 && !loading && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-card border border-amber-200 bg-amber-50 px-4 py-3.5 text-xs text-amber-800">
          <span className="inline-flex items-center gap-2">
            <Icon name="alert" size={15} />
            No rental orders are ready to dispatch. Confirm a rental order first.
          </span>
          <Link to="/rentals" className="font-semibold underline underline-offset-2">
            Review rental orders
          </Link>
        </div>
      )}

      <SectionCard className="mt-4">
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Dispatch</th>
                <th>Order / customer</th>
                <th>Date</th>
                <th>Vehicle & driver</th>
                <th>Materials</th>
                <th className="text-right">Total units</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableLoading colSpan={7} message="Loading dispatches…" />
              ) : dispatches.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <EmptyState
                      icon="truck"
                      title={search ? 'No matching dispatches' : 'No dispatches yet'}
                      message={
                        search
                          ? 'Try a different dispatch number, vehicle or driver.'
                          : 'Record a dispatch once a rental order is confirmed.'
                      }
                      action={
                        eligibleOrders.length > 0 ? (
                          <Button onClick={() => openCreate('')} icon="truck">
                            Record first dispatch
                          </Button>
                        ) : null
                      }
                    />
                  </td>
                </tr>
              ) : (
                dispatches.map((dispatch) => (
                  <tr key={dispatch.id}>
                    <td className="font-semibold text-charcoal-900">
                      {dispatch.dispatch_number}
                    </td>
                    <td>
                      <Link
                        to={`/rentals/${dispatch.rental_order_id}`}
                        className="text-xs font-semibold text-charcoal-700 hover:underline"
                      >
                        {dispatch.order_number}
                      </Link>
                      <p className="mt-0.5 text-[11px] text-charcoal-400">
                        {dispatch.items.length} material line(s)
                      </p>
                    </td>
                    <td className="whitespace-nowrap text-xs">
                      {formatDate(dispatch.dispatch_date)}
                    </td>
                    <td>
                      <p className="text-xs font-medium text-charcoal-700">
                        {dispatch.vehicle_number}
                      </p>
                      <p className="text-[11px] text-charcoal-400">{dispatch.driver_name}</p>
                    </td>
                    <td className="max-w-[260px]">
                      <div className="flex flex-wrap gap-1">
                        {dispatch.items.slice(0, 2).map((item) => (
                          <span
                            key={item.id}
                            className="rounded-md bg-charcoal-100 px-1.5 py-0.5 text-[10px] font-medium text-charcoal-600"
                          >
                            {item.product_name} × {formatNumber(item.quantity)}
                          </span>
                        ))}
                        {dispatch.items.length > 2 && (
                          <span className="rounded-md bg-charcoal-100 px-1.5 py-0.5 text-[10px] font-medium text-charcoal-500">
                            +{dispatch.items.length - 2} more
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="text-right font-semibold tabular-nums">
                      {formatNumber(dispatch.total_quantity)}
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        className="text-xs font-semibold text-blue-600 hover:underline"
                        onClick={() => setViewTarget(dispatch)}
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <Modal
        open={formOpen}
        onClose={closeModal}
        title="Record dispatch"
        subtitle="Stock is deducted from available inventory when you save this dispatch."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={closeModal} disabled={saving}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="dispatch-form"
              icon="truck"
              loading={saving}
              disabled={!orderDetail || totalUnits <= 0}
            >
              Save dispatch
            </Button>
          </>
        }
      >
        <form id="dispatch-form" onSubmit={submit} className="space-y-5" noValidate>
          {formError && <Alert>{formError}</Alert>}

          {eligibleOrders.length === 0 && !form.rental_order_id && (
            <Alert tone="warning" title="No orders are ready for dispatch">
              Confirm a rental order and make sure it still has materials pending dispatch.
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
                  ? `${eligibleOrders.length} order(s) with pending materials`
                  : 'No dispatchable orders available'
              }
            >
              <option value="">Select a confirmed order</option>
              {eligibleOrders.map((order) => (
                <option key={order.id} value={order.id}>
                  {order.order_number} · {order.customer_name} · {order.site_name}
                </option>
              ))}
            </SelectField>
            <TextField
              label="Dispatch date"
              type="date"
              min={orderDetail?.start_date}
              value={form.dispatch_date}
              onChange={(event) =>
                setForm({ ...form, dispatch_date: event.target.value })
              }
              required
            />
            <TextField
              label="Vehicle number"
              placeholder="e.g. TN 01 AB 1234"
              value={form.vehicle_number}
              onChange={(event) =>
                setForm({ ...form, vehicle_number: event.target.value.toUpperCase() })
              }
              required
            />
            <TextField
              label="Driver name"
              placeholder="Driver carrying the material"
              value={form.driver_name}
              onChange={(event) => setForm({ ...form, driver_name: event.target.value })}
              required
            />
          </div>

          {orderLoading && (
            <div className="flex items-center gap-2 rounded-card border border-charcoal-200 bg-charcoal-50 px-4 py-3 text-xs text-charcoal-500">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
              Loading pending materials…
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
                    {orderDetail.site_name} · Rental from {formatDate(orderDetail.start_date)}
                  </p>
                </div>
                <span className="rounded-md bg-white px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-charcoal-500 ring-1 ring-charcoal-200">
                  {Number(orderDetail.total_square_feet) > 0
                    ? `${formatNumber(orderDetail.total_square_feet)} sq ft`
                    : orderDetail.billing_cycle}
                </span>
              </div>
              {pendingItems.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-charcoal-500">
                  This order has no materials pending dispatch.
                </p>
              ) : (
                <div className="divide-y divide-charcoal-100">
                  {pendingItems.map((item) => (
                    <div
                      key={item.product_id}
                      className="grid gap-3 px-4 py-3 sm:grid-cols-[1fr_130px_110px] sm:items-center"
                    >
                      <div>
                        <p className="text-sm font-medium text-charcoal-900">{item.product_name}</p>
                        <p className="text-[11px] text-charcoal-500">
                          Ordered {formatNumber(item.quantity)} {item.unit} · already dispatched{' '}
                          {formatNumber(item.dispatched_quantity)} · pending{' '}
                          {formatNumber(item.undelivered_quantity)}
                        </p>
                      </div>
                      <div>
                        <label className="label" htmlFor={`dispatch-qty-${item.product_id}`}>
                          Quantity
                        </label>
                        <input
                          id={`dispatch-qty-${item.product_id}`}
                          type="number"
                          min="0"
                          max={item.undelivered_quantity}
                          step="0.01"
                          className="input"
                          value={itemQtys[item.product_id] ?? ''}
                          onChange={(event) =>
                            setItemQtys((current) => ({
                              ...current,
                              [item.product_id]: event.target.value,
                            }))
                          }
                        />
                      </div>
                      <p className="text-right text-[11px] text-charcoal-400 sm:pt-5">
                        {item.unit}
                      </p>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex items-center justify-between border-t border-charcoal-200 bg-charcoal-50/70 px-4 py-2.5 text-xs">
                <span className="text-charcoal-500">Total being dispatched</span>
                <span className="font-bold text-charcoal-900">{formatNumber(totalUnits)} units</span>
              </div>
            </div>
          )}

          <TextAreaField
            label="Delivery notes"
            placeholder="Optional loading instructions, gate details or remarks…"
            value={form.delivery_notes}
            onChange={(event) =>
              setForm({ ...form, delivery_notes: event.target.value })
            }
          />
        </form>
      </Modal>

      <Modal
        open={Boolean(viewTarget)}
        onClose={() => setViewTarget(null)}
        title={viewTarget?.dispatch_number || 'Dispatch'}
        subtitle={
          viewTarget
            ? `${formatDate(viewTarget.dispatch_date)} · ${viewTarget.vehicle_number} · ${viewTarget.driver_name}`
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
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="info-tile">
                <p className="info-label">Rental order</p>
                <p className="info-value">{viewTarget.order_number}</p>
              </div>
              <div className="info-tile">
                <p className="info-label">Dispatch date</p>
                <p className="info-value">{formatDate(viewTarget.dispatch_date)}</p>
              </div>
              <div className="info-tile">
                <p className="info-label">Vehicle</p>
                <p className="info-value">{viewTarget.vehicle_number}</p>
              </div>
              <div className="info-tile">
                <p className="info-label">Driver</p>
                <p className="info-value">{viewTarget.driver_name}</p>
              </div>
            </div>
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Material</th>
                    <th className="text-right">Quantity</th>
                  </tr>
                </thead>
                <tbody>
                  {viewTarget.items.map((item) => (
                    <tr key={item.id}>
                      <td className="text-sm font-medium text-charcoal-900">
                        {item.product_name}
                      </td>
                      <td className="text-right text-sm">
                        {formatNumber(item.quantity)} {item.unit}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {viewTarget.delivery_notes && (
              <p className="rounded-card bg-charcoal-50 px-4 py-3 text-xs leading-relaxed text-charcoal-500">
                {viewTarget.delivery_notes}
              </p>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}