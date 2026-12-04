import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { paymentsApi } from '../services/endpoints'
import { formatCurrency, formatDate, getErrorMessage } from '../utils/format'
import { Icon, Logo } from '../components/Icons'
import { Alert, Button, PageLoader } from '../components/ui'

export default function PaymentReceipt() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [receipt, setReceipt] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const { data } = await paymentsApi.receipt(id)
      setReceipt(data)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [id])

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <PageLoader label="Preparing receipt…" />
      </div>
    )
  }

  if (error || !receipt) {
    return (
      <div className="min-h-screen bg-white px-4 py-14">
        <div className="mx-auto max-w-xl">
          <Alert title="Unable to load this receipt">
            {error || 'The payment receipt could not be found.'}
          </Alert>
          <Button className="mt-4" onClick={() => navigate('/payments')} icon="arrow-left">
            Back to payments
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-white px-4 py-6 print:bg-white print:p-0">
      <div className="no-print mx-auto mb-4 flex max-w-3xl flex-wrap items-center justify-between gap-3">
        <Link
          to="/payments"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-charcoal-500 hover:text-charcoal-900"
        >
          <Icon name="arrow-left" size={14} />
          Back to payments
        </Link>
        <Button variant="secondary" onClick={() => window.print()} icon="printer">
          Print receipt
        </Button>
      </div>

      <div className="print-area print-document mx-auto max-w-3xl overflow-hidden rounded-card border border-charcoal-200 bg-white shadow-card print:rounded-none print:border-0 print:shadow-none">
        <div className="flex flex-wrap items-start justify-between gap-6 border-b border-charcoal-200 px-8 py-7">
          <div>
            <Logo />
            <div className="mt-4 space-y-0.5 text-xs leading-relaxed text-charcoal-500">
              <p className="font-semibold text-charcoal-700">{receipt.company.name}</p>
              <p className="max-w-xs whitespace-pre-line">{receipt.company.address}</p>
              {receipt.company.phone && <p>{receipt.company.phone}</p>}
              {receipt.company.email && <p>{receipt.company.email}</p>}
              {receipt.company.gstin && <p>GSTIN: {receipt.company.gstin}</p>}
            </div>
          </div>
          <div className="text-right">
            <p className="page-eyebrow">Payment receipt</p>
            <p className="mt-1 font-semibold text-xl tracking-tight text-charcoal-900">
              {receipt.receipt_number}
            </p>
            <p className="mt-1 text-xs text-charcoal-500">{formatDate(receipt.payment_date)}</p>
            <span
              className={`mt-3 inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${
                receipt.payment_type === 'Refund'
                  ? 'bg-red-50 text-red-700'
                  : 'bg-green-50 text-green-700'
              }`}
            >
              {receipt.payment_type}
            </span>
          </div>
        </div>

        <div className="grid gap-6 px-8 py-6 sm:grid-cols-2">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-charcoal-400">
              Received from
            </p>
            <p className="mt-1.5 text-sm font-bold text-charcoal-900">{receipt.customer_name}</p>
            {receipt.customer_company && (
              <p className="text-xs text-charcoal-500">{receipt.customer_company}</p>
            )}
            {receipt.customer_phone && (
              <p className="mt-1 text-xs text-charcoal-400">{receipt.customer_phone}</p>
            )}
          </div>
          <div className="sm:text-right">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-charcoal-400">
              Rental order
            </p>
            <p className="mt-1.5 text-sm font-bold text-charcoal-900">{receipt.order_number}</p>
            <p className="text-xs text-charcoal-500">{receipt.site_name}</p>
            <p className="mt-1 text-xs text-charcoal-400">
              Paid by {receipt.payment_method}
              {receipt.reference_number ? ` · Ref ${receipt.reference_number}` : ''}
            </p>
          </div>
        </div>

        <div className="mx-8 rounded-card border border-charcoal-200 bg-charcoal-50/70 px-5 py-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-charcoal-400">
                Amount received
              </p>
              <p className="mt-1 font-semibold text-3xl tracking-tight text-charcoal-900">
                {formatCurrency(receipt.amount)}
              </p>
            </div>
            <p className="max-w-md text-xs italic leading-relaxed text-charcoal-400">
              {receipt.amount_in_words}
            </p>
          </div>
        </div>

        <div className="grid gap-6 px-8 py-6 sm:grid-cols-2">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-charcoal-400">
              Payment details
            </p>
            <dl className="mt-2 space-y-1.5 text-xs">
              <div className="flex justify-between gap-3 border-b border-dashed border-charcoal-200 py-1">
                <dt className="text-charcoal-500">Payment type</dt>
                <dd className="font-semibold text-charcoal-900">{receipt.payment_type}</dd>
              </div>
              <div className="flex justify-between gap-3 border-b border-dashed border-charcoal-200 py-1">
                <dt className="text-charcoal-500">Method</dt>
                <dd className="font-semibold text-charcoal-900">{receipt.payment_method}</dd>
              </div>
              {receipt.reference_number && (
                <div className="flex justify-between gap-3 border-b border-dashed border-charcoal-200 py-1">
                  <dt className="text-charcoal-500">Reference</dt>
                  <dd className="font-semibold text-charcoal-900">{receipt.reference_number}</dd>
                </div>
              )}
              <div className="flex justify-between gap-3 py-1">
                <dt className="text-charcoal-500">Payment date</dt>
                <dd className="font-semibold text-charcoal-900">
                  {formatDate(receipt.payment_date)}
                </dd>
              </div>
            </dl>
            {receipt.notes && (
              <p className="mt-3 rounded-card bg-charcoal-50 px-3 py-2 text-xs leading-relaxed text-charcoal-400">
                {receipt.notes}
              </p>
            )}
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-charcoal-400">
              Order position
            </p>
            <dl className="mt-2 space-y-1.5 text-xs">
              <div className="flex justify-between gap-3 border-b border-dashed border-charcoal-200 py-1">
                <dt className="text-charcoal-500">Rental billed</dt>
                <dd className="font-semibold text-charcoal-900">
                  {formatCurrency(receipt.order_rental_amount)}
                </dd>
              </div>
              <div className="flex justify-between gap-3 border-b border-dashed border-charcoal-200 py-1">
                <dt className="text-charcoal-500">Rent paid</dt>
                <dd className="font-semibold text-green-700">
                  {formatCurrency(receipt.order_rent_paid)}
                </dd>
              </div>
              <div className="flex justify-between gap-3 py-1">
                <dt className="text-charcoal-500">Outstanding</dt>
                <dd className="font-bold text-red-600">
                  {formatCurrency(receipt.order_outstanding)}
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-[10px] leading-relaxed text-charcoal-400">
              Security deposits are held separately and are not treated as rental income.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4 border-t border-charcoal-200 px-8 py-6">
          <p className="max-w-md text-[10px] leading-relaxed text-charcoal-400">
            This is a computer-generated receipt for the payment recorded against the rental
            order above. Please retain it for your records.
          </p>
          <div className="text-center">
            <div className="mb-1 h-10 w-36 border-b border-charcoal-300" />
            <p className="text-[10px] font-semibold uppercase tracking-wide text-charcoal-500">
              Authorised signatory
            </p>
          </div>
        </div>
      </div>

      <p className="no-print mx-auto mt-4 max-w-3xl text-center text-[11px] text-charcoal-400">
        Tip: use your browser print dialog and choose "Save as PDF" for a digital copy.
      </p>
    </div>
  )
}