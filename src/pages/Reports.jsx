import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useToast } from '../context/ToastContext'
import { reportsApi } from '../services/endpoints'
import {
  formatCurrency,
  formatDate,
  formatNumber,
  getErrorMessage,
} from '../utils/format'
import { Icon } from '../components/Icons'
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  PageHeader,
  PageLoader,
  SectionCard,
  StatCard,
  StatusBadge,
  TableLoading,
} from '../components/ui'
import { BarChart } from '../components/Charts'

const currentYear = new Date().getFullYear()
const yearOptions = Array.from({ length: 5 }, (_, index) => currentYear - index)

export default function Reports() {
  const { error: showError } = useToast()
  const [year, setYear] = useState(String(currentYear))
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const response = await reportsApi.get({
        year: year ? Number(year) : undefined,
      })
      setData(response.data)
    } catch (err) {
      const message = getErrorMessage(err)
      setError(message)
      showError(message)
    } finally {
      setLoading(false)
    }
  }, [year, showError])

  useEffect(() => {
    load()
  }, [load, refreshKey])

  const periodRevenue = data?.totals?.period_revenue || 0
  const topCustomers = useMemo(
    () => (data?.customer_outstanding || []).slice(0, 12),
    [data],
  )
  const activeRentals = useMemo(
    () => (data?.active_rentals || []).slice(0, 12),
    [data],
  )

  if (loading && !data) {
    return (
      <div className="page-shell">
        <PageLoader label="Building reports…" />
      </div>
    )
  }

  if (error && !data) {
    return (
      <div className="page-shell">
        <PageHeader title="Reports" />
        <Alert title="Reports could not be generated">{error}</Alert>
        <Button className="mt-4" icon="refresh" onClick={() => setRefreshKey((k) => k + 1)}>
          Try again
        </Button>
      </div>
    )
  }

  return (
    <div className="page-shell print-page">
      <PageHeader
        eyebrow="Business intelligence"
        title="Reports"
        subtitle="Revenue, receivables, active rentals and stock position in one operational snapshot."
        actions={
          <div className="no-print flex flex-wrap items-center gap-2">
            <select
              value={year}
              onChange={(event) => setYear(event.target.value)}
              className="select w-44"
              aria-label="Report year"
            >
              <option value="">Rolling 12 months</option>
              {yearOptions.map((option) => (
                <option key={option} value={option}>
                  Calendar {option}
                </option>
              ))}
            </select>
            <Button
              variant="secondary"
              icon="refresh"
              onClick={() => setRefreshKey((key) => key + 1)}
            >
              Refresh
            </Button>
            <Button variant="secondary" icon="printer" onClick={() => window.print()}>
              Print
            </Button>
          </div>
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-card border border-charcoal-200 bg-white px-4 py-3 text-xs text-charcoal-500">
        <span className="inline-flex items-center gap-2">
          <Icon name="calendar" size={14} />
          {year ? `Calendar year ${year}` : 'Rolling 12 months'} · generated{' '}
          {formatDate(data?.generated_on)}
        </span>
        <span className="inline-flex items-center gap-2">
          <Icon name="shield-check" size={14} />
          Figures are computed live from recorded operations
        </span>
      </div>

      <div className="grid-auto-fit">
        <StatCard
          title="Period revenue"
          value={formatCurrency(periodRevenue)}
          helper="Rent and advances only"
          icon="rupee"
          iconBg="green"
        />
        <StatCard
          title="Active rentals"
          value={formatNumber(data?.totals?.active_rentals)}
          helper="Confirmed or dispatched"
          icon="clipboard"
          iconBg="blue"
        />
        <StatCard
          title="Customer outstanding"
          value={formatCurrency(data?.totals?.customer_outstanding)}
          helper="Receivable balance"
          icon="wallet"
          iconBg="red"
        />
        <StatCard
          title="Units on rent"
          value={formatNumber(data?.totals?.rented_quantity)}
          helper="Currently at sites"
          icon="truck"
          iconBg="amber"
        />
        <StatCard
          title="Damaged units"
          value={formatNumber(data?.totals?.damaged_quantity)}
          helper="Unavailable for rent"
          icon="alert"
          iconBg="red"
        />
      </div>

      <div className="mt-5">
        <SectionCard
          title="Revenue trend"
          subtitle={
            year
              ? `Rental collections through ${year}`
              : 'Rental collections over the last 12 months'
          }
          action={
            <div className="text-right">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-charcoal-400">
                Period total
              </p>
              <p className="text-base font-semibold text-charcoal-900">
                {formatCurrency(periodRevenue)}
              </p>
            </div>
          }
        >
          <div className="section-body">
            {data?.monthly_revenue?.length ? (
              <BarChart data={data.monthly_revenue} height={240} />
            ) : (
              <EmptyState
                compact
                icon="reports"
                title="No revenue data"
                message="Record rental or advance payments to populate the revenue trend."
              />
            )}
          </div>
        </SectionCard>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <SectionCard
          title="Customer outstanding"
          subtitle="Receivable balances across non-cancelled rental orders"
        >
          {topCustomers.length === 0 ? (
            <EmptyState
              compact
              icon="users"
              title="No customer balances"
              message="Customer receivables appear here after rental orders are created."
            />
          ) : (
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th className="text-right">Orders</th>
                    <th className="text-right">Billed</th>
                    <th className="text-right">Paid</th>
                    <th className="text-right">Outstanding</th>
                  </tr>
                </thead>
                <tbody>
                  {topCustomers.map((customer) => (
                    <tr key={customer.customer_id}>
                      <td>
                        <p className="text-sm font-semibold text-charcoal-900">
                          {customer.customer_name}
                        </p>
                        <p className="text-[11px] text-charcoal-400">
                          {customer.company_name || customer.phone}
                        </p>
                      </td>
                      <td className="text-right text-xs tabular-nums">
                        {customer.order_count}
                      </td>
                      <td className="text-right text-xs tabular-nums">
                        {formatCurrency(customer.total_billed)}
                      </td>
                      <td className="text-right text-xs tabular-nums text-green-700">
                        {formatCurrency(customer.total_paid)}
                      </td>
                      <td className="text-right text-xs font-bold tabular-nums">
                        <span
                          className={
                            Number(customer.outstanding) > 0
                              ? 'text-red-600'
                              : 'text-green-600'
                          }
                        >
                          {formatCurrency(customer.outstanding)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="Active rentals"
          subtitle="Materials currently committed to customer sites"
          action={
            <Link to="/rentals" className="text-xs font-semibold text-blue-600 hover:underline">
              All rentals
            </Link>
          }
        >
          {activeRentals.length === 0 ? (
            <EmptyState
              compact
              icon="clipboard"
              title="No active rentals"
              message="Confirmed and dispatched orders appear here."
            />
          ) : (
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Order / customer</th>
                    <th>Due</th>
                    <th>Status</th>
                    <th className="text-right">Outstanding</th>
                  </tr>
                </thead>
                <tbody>
                  {activeRentals.map((order) => (
                    <tr key={order.id}>
                      <td>
                        <Link
                          to={`/rentals/${order.id}`}
                          className="text-xs font-semibold text-charcoal-900 hover:underline"
                        >
                          {order.order_number}
                        </Link>
                        <p className="text-[11px] text-charcoal-400">
                          {order.customer_name} · {order.site_name}
                        </p>
                      </td>
                      <td className="whitespace-nowrap text-xs">
                        {formatDate(order.expected_return_date)}
                      </td>
                      <td>
                        <StatusBadge status={order.status} />
                      </td>
                      <td className="text-right text-xs font-semibold">
                        {formatCurrency(order.outstanding_balance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.7fr_1fr]">
        <SectionCard
          title="Stock position"
          subtitle="Available, rented and damaged quantities by material"
        >
          {loading ? (
            <div className="table-container">
              <table className="table">
                <tbody>
                  <TableLoading colSpan={6} message="Loading inventory…" />
                </tbody>
              </table>
            </div>
          ) : (data?.available_inventory || []).length === 0 ? (
            <EmptyState
              compact
              icon="box"
              title="No inventory"
              message="Add materials to see their stock position in reports."
            />
          ) : (
            <div className="max-h-[520px] overflow-auto">
              <table className="table">
                <thead className="sticky top-0 z-10">
                  <tr>
                    <th>Material</th>
                    <th className="text-right">Total</th>
                    <th className="text-right">Available</th>
                    <th className="text-right">Rented</th>
                    <th className="text-right">Damaged</th>
                    <th className="text-right">Missing</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.available_inventory || []).map((product) => (
                    <tr key={product.id}>
                      <td>
                        <p className="text-xs font-semibold text-charcoal-900">{product.name}</p>
                        <p className="text-[10px] text-charcoal-400">{product.category}</p>
                      </td>
                      <td className="text-right text-xs tabular-nums">
                        {formatNumber(product.total_quantity)}
                      </td>
                      <td className="text-right text-xs font-semibold tabular-nums text-green-700">
                        {formatNumber(product.available_quantity)}
                      </td>
                      <td className="text-right text-xs tabular-nums text-amber-700">
                        {formatNumber(product.rented_quantity)}
                      </td>
                      <td className="text-right text-xs tabular-nums text-red-600">
                        {formatNumber(product.damaged_quantity)}
                      </td>
                      <td className="text-right text-xs tabular-nums text-charcoal-500">
                        {formatNumber(product.missing_quantity)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="Damaged & missing"
          subtitle="Units unavailable for rental and needing attention"
        >
          {(data?.damaged_materials || []).length === 0 ? (
            <EmptyState
              compact
              icon="check-circle"
              title="No damaged stock"
              message="Damaged units will appear here after returns are recorded."
            />
          ) : (
            <div className="divide-y divide-charcoal-100">
              {(data?.damaged_materials || []).map((product) => (
                <div
                  key={product.id}
                  className="flex items-center justify-between gap-4 px-4 py-3.5"
                >
                  <div>
                    <p className="text-sm font-medium text-charcoal-900">{product.name}</p>
                    <p className="text-[11px] text-charcoal-400">
                      {formatNumber(product.available_quantity)} available of{' '}
                      {formatNumber(product.total_quantity)} total
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="danger">
                      {formatNumber(product.damaged_quantity)} damaged
                    </Badge>
                    {Number(product.missing_quantity) > 0 && (
                      <Badge variant="neutral">
                        {formatNumber(product.missing_quantity)} missing
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="border-t border-charcoal-100 px-4 py-3 text-[10px] leading-relaxed text-charcoal-400">
            Repair or write off damaged stock from the Inventory page to make it available
            again or remove it permanently.
          </div>
        </SectionCard>
      </div>
    </div>
  )
}