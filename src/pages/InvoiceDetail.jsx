import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useToast } from '../context/ToastContext'
import { invoicesApi, paymentsApi } from '../services/endpoints'
import {
  formatCurrency,
  formatDate,
  formatNumber,
  getErrorMessage,
  invoiceStatusStyles,
  todayInput,
} from '../utils/format'
import { Icon, Logo } from '../components/Icons'
import {
  Alert,
  Badge,
  Button,
  ConfirmDialog,
  Modal,
  PageLoader,
  SelectField,
  TextAreaField,
  TextField,
} from '../components/ui'

const paymentMethods = ['Cash', 'UPI', 'Bank Transfer', 'Cheque']

export default function InvoiceDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { success, error: showError } = useToast()
  const [invoice, setInvoice] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [confirm, setConfirm] = useState(null)
  const [paymentOpen, setPaymentOpen] = useState(false)
  const [paymentSaving, setPaymentSaving] = useState(false)
  const [paymentError, setPaymentError] = useState('')
  const [paymentForm, setPaymentForm] = useState({
    amount: '',
    payment_method: 'Cash',
    payment_date: todayInput(),
    reference_number: '',
    notes: '',
  })

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await invoicesApi.get(id)
      setInvoice(data)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  const refreshInvoice = async () => {
    setBusy('refresh')
    try {
      const { data } = await invoicesApi.refresh(id, {
        invoice_date: invoice.invoice_date,
        notes: invoice.notes,
      })
      setInvoice(data)
      setConfirm(null)
      success('Invoice recalculated from the latest dispatch and returns.')
    } catch (err) {
      showError(getErrorMessage(err))
    } finally {
      setBusy('')
    }
  }

  const deleteInvoice = async () => {
    setBusy('delete')
    try {
      await invoicesApi.remove(id)
      success('Invoice deleted.')
      navigate('/invoices')
    } catch (err) {
      showError(getErrorMessage(err))
    } finally {
      setBusy('')
    }
  }

  const openPayment = () => {
    setPaymentError('')
    setPaymentForm({
      amount: String(invoice.balance_due),
      payment_method: 'Cash',
      payment_date: todayInput(),
      reference_number: '',
      notes: '',
    })
    setPaymentOpen(true)
  }

  const collectPayment = async (event) => {
    event.preventDefault()
    const amount = Number(paymentForm.amount)
    const balance = Number(invoice.balance_due)
    if (!amount || amount <= 0) {
      setPaymentError('Enter the amount collected.')
      return
    }
    if (amount > balance + 0.01) {
      setPaymentError(
        `The amount cannot exceed the balance due of ${formatCurrency(balance)}.`,
      )
      return
    }
    if (!paymentForm.payment_date) {
      setPaymentError('Choose the payment date.')
      return
    }

    setPaymentSaving(true)
    setPaymentError('')
    try {
      const { data: payment } = await paymentsApi.create({
        rental_order_id: invoice.rental_order_id,
        amount,
        payment_type: 'Rental',
        payment_method: paymentForm.payment_method,
        payment_date: paymentForm.payment_date,
        reference_number: paymentForm.reference_number.trim() || null,
        notes: paymentForm.notes.trim() || null,
      })
      const { data } = await invoicesApi.get(id)
      setInvoice(data)
      setPaymentOpen(false)
      if (Number(data.balance_due) <= 0) {
        success(`Payment ${payment.receipt_number} recorded. Invoice is fully paid.`)
      } else {
        success(
          `Payment ${payment.receipt_number} recorded. Balance due ${formatCurrency(
            data.balance_due,
          )}.`,
        )
      }
    } catch (err) {
      setPaymentError(getErrorMessage(err))
    } finally {
      setPaymentSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="page-shell">
        <PageLoader label="Loading invoice…" />
      </div>
    )
  }

  if (error || !invoice) {
    return (
      <div className="page-shell">
        <div className="mb-4">
          <Link to="/invoices" className="btn btn-secondary">
            <Icon name="arrow-left" size={15} />
            Back to invoices
          </Link>
        </div>
        <Alert title="Unable to load this invoice">
          {error || 'The invoice could not be found.'}
        </Alert>
        <Button className="mt-4" icon="refresh" onClick={load}>
          Try again
        </Button>
      </div>
    )
  }

  return (
    <div className="page-shell print-page">
      <div className="no-print">
        <div className="mb-4">
          <Link
            to="/invoices"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-charcoal-500 hover:text-charcoal-900"
          >
            <Icon name="arrow-left" size={14} />
            Back to invoices
          </Link>
        </div>
        <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="page-eyebrow">Invoice document</p>
            <h1 className="page-title">{invoice.invoice_number}</h1>
            <p className="page-subheading">
              {invoice.customer_name} · {invoice.order_number} ·{' '}
              {formatDate(invoice.invoice_date)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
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
            {Number(invoice.balance_due) > 0 && (
              <Button icon="wallet" onClick={openPayment}>
                Collect payment
              </Button>
            )}
            <Button
              variant="secondary"
              icon="refresh"
              loading={busy === 'refresh'}
              onClick={() =>
                setConfirm({
                  title: 'Recalculate invoice?',
                  message:
                    'This refreshes the invoice snapshot using the latest dispatched quantities, returns and rental duration. Payments are unaffected.',
                  confirmLabel: 'Recalculate',
                  danger: false,
                  action: refreshInvoice,
                })
              }
            >
              Refresh
            </Button>
            <Button
              variant="secondary"
              icon="printer"
              onClick={() => window.print()}
            >
              Print
            </Button>
            <Button
              variant="danger"
              icon="trash"
              onClick={() =>
                setConfirm({
                  title: 'Delete invoice?',
                  message:
                    'The invoice will be removed from billing history. Invoices for completed rental orders must be retained and cannot be deleted.',
                  confirmLabel: 'Delete invoice',
                  danger: true,
                  action: deleteInvoice,
                })
              }
            >
              Delete
            </Button>
          </div>
        </div>
      </div>

      <div className="print-document mx-auto max-w-[960px] overflow-hidden rounded-card border border-charcoal-200 bg-white shadow-card print:rounded-none print:border-0 print:shadow-none">
        <div className="border-b-4 border-charcoal-900 px-7 py-6 sm:px-10">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div>
              <Logo />
              <div className="mt-4 space-y-0.5 text-xs leading-relaxed text-charcoal-500">
                <p className="font-semibold text-charcoal-700">{invoice.company.name}</p>
                <p className="max-w-sm whitespace-pre-line">{invoice.company.address}</p>
                {invoice.company.phone && <p>{invoice.company.phone}</p>}
                {invoice.company.email && <p>{invoice.company.email}</p>}
                {invoice.company.gstin && <p>GSTIN: {invoice.company.gstin}</p>}
              </div>
            </div>
            <div className="sm:text-right">
              <p className="page-eyebrow">Rental invoice</p>
              <p className="mt-1 font-semibold text-2xl tracking-tight text-charcoal-900">
                {invoice.invoice_number}
              </p>
              <p className="mt-1 text-xs text-charcoal-500">
                Invoice date: {formatDate(invoice.invoice_date)}
              </p>
              {invoice.period_start && (
                <p className="text-xs text-charcoal-500">
                  Billing period: {formatDate(invoice.period_start)} –{' '}
                  {formatDate(invoice.period_end)}
                </p>
              )}
              <span
                className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${
                  invoice.payment_status === 'Paid'
                    ? 'bg-green-50 text-green-700'
                    : invoice.payment_status === 'Partially Paid'
                    ? 'bg-amber-50 text-amber-700'
                    : 'bg-red-50 text-red-700'
                }`}
              >
                {invoice.payment_status}
              </span>
            </div>
          </div>
        </div>

        <div className="grid gap-6 border-b border-charcoal-200 px-7 py-6 sm:grid-cols-2 sm:px-10">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-charcoal-400">
              Bill to
            </p>
            <p className="mt-1.5 text-sm font-bold text-charcoal-900">{invoice.customer_name}</p>
            {invoice.customer_company && (
              <p className="text-xs text-charcoal-500">{invoice.customer_company}</p>
            )}
            {invoice.customer_phone && (
              <p className="mt-1 text-xs text-charcoal-400">{invoice.customer_phone}</p>
            )}
            {invoice.customer_address && (
              <p className="mt-1 max-w-xs whitespace-pre-line text-xs leading-relaxed text-charcoal-400">
                {invoice.customer_address}
              </p>
            )}
            {invoice.customer_gst && (
              <p className="mt-1 text-xs text-charcoal-400">GSTIN: {invoice.customer_gst}</p>
            )}
          </div>
          <div className="sm:text-right">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-charcoal-400">
              Delivery site
            </p>
            <p className="mt-1.5 text-sm font-semibold text-charcoal-900">{invoice.site_name}</p>
            <p className="mt-1 max-w-xs whitespace-pre-line text-xs leading-relaxed text-charcoal-400 sm:ml-auto">
              {invoice.site_address}
            </p>
            <Link
              to={`/rentals/${invoice.rental_order_id}`}
              className="mt-2 inline-block text-xs font-semibold text-blue-600 hover:underline"
            >
              Order {invoice.order_number} · {invoice.order_status}
            </Link>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-charcoal-200 bg-charcoal-50">
                <th className="px-6 py-3 text-[10px] font-bold uppercase tracking-wider text-charcoal-500 sm:px-10">
                  Material
                </th>
                <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-charcoal-500">
                  Quantity
                </th>
                <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-charcoal-500">
                  Rental period
                </th>
                <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-charcoal-500">
                  Billing units
                </th>
                <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-charcoal-500">
                  Rate / period
                </th>
                <th className="px-6 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-charcoal-500 sm:px-10">
                  Amount
                </th>
              </tr>
            </thead>
            <tbody>
              {invoice.line_items.map((line, index) => (
                <tr key={`${line.product_id}-${index}`} className="border-b border-charcoal-100">
                  <td className="px-6 py-3.5 sm:px-10">
                    <p className="text-sm font-semibold text-charcoal-900">{line.product_name}</p>
                  </td>
                  <td className="px-4 py-3.5 text-right text-sm tabular-nums">
                    {formatNumber(line.quantity)}
                    {line.quantity_unit ? (
                      <>
                        {' '}
                        <span className="text-xs text-charcoal-400">{line.quantity_unit}</span>
                      </>
                    ) : null}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-xs text-charcoal-400">
                    {formatDate(line.start_date)} – {formatDate(line.end_date)}
                  </td>
                  <td className="px-4 py-3.5 text-right text-xs tabular-nums">
                    {line.billing_units} {line.unit_label}
                  </td>
                  <td className="px-4 py-3.5 text-right text-sm tabular-nums">
                    {formatCurrency(line.rate)}
                    {line.quantity_unit === 'sq ft' && (
                      <span className="block text-[10px] font-normal text-charcoal-400">
                        per sq ft / month
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-3.5 text-right text-sm font-semibold tabular-nums sm:px-10">
                    {formatCurrency(line.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-6 px-7 py-6 sm:flex-row sm:justify-between sm:px-10">
          <div className="max-w-sm">
            {invoice.notes && (
              <>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-charcoal-400">
                  Notes
                </p>
                <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-charcoal-400">
                  {invoice.notes}
                </p>
              </>
            )}
            {Number(invoice.security_deposit) > 0 && (
              <p className="mt-3 rounded-card bg-charcoal-50 px-3 py-2 text-[10px] leading-relaxed text-charcoal-400">
                Security deposit of {formatCurrency(invoice.security_deposit)} is held
                separately and is not included in this invoice.
              </p>
            )}
            <p className="mt-4 text-[10px] leading-relaxed text-charcoal-400">
              {invoice.line_items.some((line) => line.quantity_unit === 'sq ft')
                ? 'Rent is charged on the rental area at the agreed rate per square foot for every started 30-day month of the actual rental period.'
                : 'Billing is based on dispatched quantities and actual rental duration for this legacy order.'}
            </p>
          </div>
          <div className="w-full sm:max-w-[300px]">
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-charcoal-500">Rental charges</dt>
                <dd className="font-semibold tabular-nums text-charcoal-900">
                  {formatCurrency(invoice.rental_amount)}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-charcoal-500">Payments received</dt>
                <dd className="font-semibold tabular-nums text-green-700">
                  − {formatCurrency(invoice.rent_paid)}
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-t border-charcoal-200 pt-2.5">
                <dt className="font-bold text-charcoal-900">Balance due</dt>
                <dd className="font-semibold text-lg font-bold tabular-nums text-charcoal-900">
                  {formatCurrency(invoice.balance_due)}
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-right text-[10px] text-charcoal-400">
              Payments are applied to rental charges only.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4 border-t border-charcoal-200 bg-charcoal-50/60 px-7 py-5 sm:px-10">
          <p className="max-w-md text-[10px] leading-relaxed text-charcoal-400">
            This is a computer-generated invoice for scaffolding rental services. Please
            contact {invoice.company.name} for any billing clarification.
          </p>
          <div className="text-center">
            <div className="mb-1 h-9 w-36 border-b border-charcoal-300" />
            <p className="text-[10px] font-semibold uppercase tracking-wide text-charcoal-500">
              Authorised signatory
            </p>
          </div>
        </div>
      </div>

      <p className="no-print mt-4 text-center text-[11px] text-charcoal-400">
        Use the Print button and choose "Save as PDF" for a digital copy.
      </p>

      <Modal
        open={paymentOpen}
        onClose={() => !paymentSaving && setPaymentOpen(false)}
        title="Collect payment"
        subtitle="Record the amount received. The invoice status updates automatically."
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setPaymentOpen(false)}
              disabled={paymentSaving}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="invoice-payment-form"
              loading={paymentSaving}
              icon="wallet"
            >
              Save payment
            </Button>
          </>
        }
      >
        <form
          id="invoice-payment-form"
          onSubmit={collectPayment}
          className="space-y-4"
          noValidate
        >
          {paymentError && <Alert>{paymentError}</Alert>}

          <div className="rounded-card border border-charcoal-200 bg-charcoal-50/70 px-4 py-3">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="text-charcoal-500">Invoice</span>
              <span className="font-semibold text-charcoal-900">{invoice.invoice_number}</span>
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-3 text-sm">
              <span className="text-charcoal-500">Balance due</span>
              <span className="font-bold tabular-nums text-charcoal-900">
                {formatCurrency(invoice.balance_due)}
              </span>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-charcoal-400">
              Rental charges only. Security deposits and refunds are recorded separately in
              Payments.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Amount received (₹)"
              name="invoice_payment_amount"
              type="number"
              min="0.01"
              max={invoice.balance_due}
              step="0.01"
              value={paymentForm.amount}
              onChange={(event) =>
                setPaymentForm({ ...paymentForm, amount: event.target.value })
              }
              hint="Pre-filled with the full balance. Reduce it for a partial payment."
              required
            />
            <TextField
              label="Payment date"
              name="invoice_payment_date"
              type="date"
              value={paymentForm.payment_date}
              onChange={(event) =>
                setPaymentForm({ ...paymentForm, payment_date: event.target.value })
              }
              required
            />
            <SelectField
              label="Payment method"
              value={paymentForm.payment_method}
              onChange={(event) =>
                setPaymentForm({ ...paymentForm, payment_method: event.target.value })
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
              name="invoice_payment_reference"
              placeholder="UPI reference, cheque number…"
              value={paymentForm.reference_number}
              onChange={(event) =>
                setPaymentForm({ ...paymentForm, reference_number: event.target.value })
              }
            />
          </div>

          <TextAreaField
            label="Notes"
            placeholder="Collected by or remarks for the receipt…"
            value={paymentForm.notes}
            onChange={(event) => setPaymentForm({ ...paymentForm, notes: event.target.value })}
          />
        </form>
      </Modal>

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