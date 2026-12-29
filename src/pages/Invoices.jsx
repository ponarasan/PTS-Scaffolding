import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useToast } from '../context/ToastContext'
import { invoicesApi } from '../services/endpoints'
import {
  formatCurrency,
  formatDate,
  formatNumber,
  getErrorMessage,
  invoiceStatusStyles,
  todayInput,
} from '../utils/format'
import { Icon } from '../components/Icons'
import {
  Alert,
  Badge,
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

export default function Invoices() {
  const { success, error: showError } = useToast()
  const navigate = useNavigate()
  const [invoices, setInvoices] = useState([])
  const [eligibleOrders, setEligibleOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  const [formOpen, setFormOpen] = useState(false)
  const [form, setForm] = useState({
    rental_order_id: '',
    invoice_date: todayInput(),
    notes: '',
  })
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const load = useCallback(async () => {
    try {
      const [invoiceRes, eligibleRes] = await Promise.all([
        invoicesApi.list({ search: search.trim() || undefined }),
        invoicesApi.eligibleOrders(),
      ])
      setInvoices(invoiceRes.data)
      setEligibleOrders(eligibleRes.data)
    } catch (error) {
      showError(getErrorMessage(error))
    } finally {
      setLoading(false)
    }
  }, [search, showError])

  useEffect(() => {
    setLoading(true)
    const timer = window.setTimeout(load, 250)
    return () => window.clearTimeout(timer)
  }, [load, refreshKey])

  const refresh = () => setRefreshKey((key) => key + 1)

  const totals = useMemo(
    () =>
      invoices.reduce(
        (result, invoice) => {
          result.billed += Number(invoice.rental_amount)
          result.paid += Number(invoice.rent_paid)
          result.due += Number(invoice.balance_due)
          return result
        },
        { billed: 0, paid: 0, due: 0 },
      ),
    [invoices],
  )

  const openCreate = () => {
    setForm({
      rental_order_id: eligibleOrders[0] ? String(eligibleOrders[0].id) : '',
      invoice_date: todayInput(),
      notes: '',
    })
    setFormError('')
    setFormOpen(true)
  }

  const submit = async (event) => {
    event.preventDefault()
    if (!form.rental_order_id) {
      setFormError('Select a rental order with dispatched materials.')
      return
    }
    if (!form.invoice_date) {
      setFormError('Choose an invoice date.')
      return
    }
    setSaving(true)
    setFormError('')
    try {
      const { data } = await invoicesApi.create({
        rental_order_id: Number(form.rental_order_id),
        invoice_date: form.invoice_date,
        notes: form.notes.trim() || null,
      })
      success('Invoice generated.')
      setFormOpen(false)
      navigate(`/invoices/${data.id}`)
    } catch (error) {
      setFormError(getErrorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="page-shell">
      <PageHeader
        eyebrow="Billing"
        title="Invoices"
        subtitle="One invoice per rental order, calculated from dispatched quantities and actual rental duration."
        actions={
          <>
            <Button variant="secondary" icon="refresh" onClick={refresh}>
              Refresh
            </Button>
            <Button icon="plus" onClick={openCreate}>
              New invoice
            </Button>
          </>
        }
      />

      <div className="grid-auto-fit">
        <StatCard
          title="Invoices"
          value={String(invoices.length)}
          helper={`${eligibleOrders.length} order(s) awaiting invoice`}
          icon="invoice"
          iconBg="charcoal"
        />
        <StatCard
          title="Total invoiced"
          value={formatCurrency(totals.billed)}
          helper="Rental charges, excluding deposits"
          icon="rupee"
          iconBg="blue"
        />
        <StatCard
          title="Collected"
          value={formatCurrency(totals.paid)}
          helper="Rent and advance receipts"
          icon="wallet"
          iconBg="green"
        />
        <StatCard
          title="Balance due"
          value={formatCurrency(totals.due)}
          helper="Across listed invoices"
          icon="alert"
          iconBg={totals.due > 0 ? 'red' : 'green'}
        />
      </div>

      <div className="mt-5">
        <div className="filter-bar">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search invoice number, order or customer…"
            className="flex-1"
          />
          {eligibleOrders.length > 0 && (
            <div className="flex items-center gap-2 rounded-card bg-amber-50 px-3 py-2 text-xs font-medium text-amber-700">
              <Icon name="info" size={14} />
              {eligibleOrders.length} dispatched order{eligibleOrders.length === 1 ? '' : 's'}{' '}
              without an invoice
            </div>
          )}
        </div>
      </div>

      <SectionCard className="mt-4">
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Order / customer</th>
                <th>Invoice date</th>
                <th className="text-right">Rental amount</th>
                <th className="text-right">Paid</th>
                <th className="text-right">Balance</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableLoading colSpan={8} message="Loading invoices…" />
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <EmptyState
                      icon="invoice"
                      title={search ? 'No matching invoices' : 'No invoices yet'}
                      message={
                        search
                          ? 'Try a different invoice number, order or customer.'
                          : 'Generate an invoice after materials have been dispatched.'
                      }
                      action={
                        eligibleOrders.length > 0 ? (
                          <Button onClick={openCreate} icon="invoice">
                            Generate first invoice
                          </Button>
                        ) : (
                          <Link to="/rentals" className="btn btn-secondary">
                            Review rental orders
                          </Link>
                        )
                      }
                    />
                  </td>
                </tr>
              ) : (
                invoices.map((invoice) => (
                  <tr key={invoice.id}>
                    <td>
                      <Link
                        to={`/invoices/${invoice.id}`}
                        className="text-xs font-bold text-charcoal-900 hover:text-blue-600"
                      >
                        {invoice.invoice_number}
                      </Link>
                    </td>
                    <td>
                      <Link
                        to={`/rentals/${invoice.rental_order_id}`}
                        className="text-sm font-medium text-charcoal-900 hover:underline"
                      >
                        {invoice.order_number}
                      </Link>
                      <p className="text-[11px] text-charcoal-500">{invoice.customer_name}</p>
                    </td>
                    <td className="whitespace-nowrap text-xs">
                      {formatDate(invoice.invoice_date)}
                    </td>
                    <td className="text-right font-semibold tabular-nums">
                      {formatCurrency(invoice.rental_amount)}
                    </td>
                    <td className="text-right text-xs tabular-nums text-green-700">
                      {formatCurrency(invoice.rent_paid)}
                    </td>
                    <td className="text-right text-xs font-semibold tabular-nums">
                      <span
                        className={
                          Number(invoice.balance_due) > 0 ? 'text-red-600' : 'text-green-600'
                        }
                      >
                        {formatCurrency(invoice.balance_due)}
                      </span>
                    </td>
                    <td>
                      <Badge
                        variant={
                          invoice.payment_status === 'Paid'
                            ? 'success'
                            : invoice.payment_status === 'Partially Paid'
                            ? 'warning'
                            : 'danger'
                        }
                      >
                        {invoice.payment_status}
                      </Badge>
                    </td>
                    <td className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          className="text-xs font-semibold text-blue-600 hover:underline"
                          onClick={() => navigate(`/invoices/${invoice.id}`)}
                        >
                          View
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

      <p className="mt-4 flex items-start gap-2 rounded-card border border-charcoal-200 bg-white px-4 py-3 text-xs leading-relaxed text-charcoal-500">
        <Icon name="info" size={15} className="mt-0.5 shrink-0" />
        Security deposits are not included in invoice totals. They are tracked separately as a
        liability and refunded through the payment ledger.
      </p>

      <Modal
        open={formOpen}
        onClose={() => !saving && setFormOpen(false)}
        title="Generate invoice"
        subtitle="The invoice snapshot uses the order's square feet, monthly rate and actual rental period."
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="invoice-form" loading={saving} icon="invoice">
              Generate invoice
            </Button>
          </>
        }
      >
        <form id="invoice-form" onSubmit={submit} className="space-y-4" noValidate>
          {formError && <Alert>{formError}</Alert>}
          {eligibleOrders.length === 0 ? (
            <Alert tone="warning" title="No orders are ready to invoice">
              Dispatch materials before generating an invoice for a rental order.
            </Alert>
          ) : (
            <SelectField
              label="Rental order"
              value={form.rental_order_id}
              onChange={(event) =>
                setForm({ ...form, rental_order_id: event.target.value })
              }
              required
            >
              <option value="">Select a dispatched order</option>
              {eligibleOrders.map((order) => (
                <option key={order.id} value={order.id}>
                  {order.order_number} · {order.customer_name} ·{' '}
                  {formatNumber(order.total_square_feet)} sq ft ·{' '}
                  {formatCurrency(order.rental_amount)} billed
                </option>
              ))}
            </SelectField>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Invoice date"
              type="date"
              value={form.invoice_date}
              onChange={(event) =>
                setForm({ ...form, invoice_date: event.target.value })
              }
              required
            />
            <div className="rounded-card border border-charcoal-200 bg-charcoal-50/60 px-3.5 py-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-charcoal-400">
                Billing rule
              </p>
              <p className="mt-1 text-xs leading-relaxed text-charcoal-500">
                Rent = total sq ft × rate per sq ft × started 30-day months, from first
                dispatch until the materials are returned.
              </p>
            </div>
          </div>
          <TextAreaField
            label="Invoice notes"
            placeholder="Optional payment terms or remarks printed on the invoice…"
            value={form.notes}
            onChange={(event) => setForm({ ...form, notes: event.target.value })}
          />
        </form>
      </Modal>
    </div>
  )
}