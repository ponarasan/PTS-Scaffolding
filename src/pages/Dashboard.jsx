import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { dashboardApi } from '../services/endpoints'
import {
  formatCurrency,
  formatDate,
  formatNumber,
  getErrorMessage,
} from '../utils/format'
import { Icon } from '../components/Icons'
import {
  Alert,
  Button,
  EmptyState,
  PageHeader,
  PageLoader,
  SectionCard,
  StatCard,
  StatusBadge,
} from '../components/ui'
import { BarChart, DonutChart, HorizontalBars } from '../components/Charts'

const statusColors = {
  Pending: '#94a3b8',
  Confirmed: '#3b82f6',
  Dispatched: '#f59e0b',
  Active: '#22c55e',
  'Partially Returned': '#f97316',
  Completed: '#0ea5e9',
  Cancelled: '#ef4444',
}

function greeting() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

export default function Dashboard() {
  const { user } = useAuth()
  const { error: showError } = useToast()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const response = await dashboardApi.get()
      setData(response.data)
    } catch (err) {
      const message = getErrorMessage(err)
      setError(message)
      showError(message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const metrics = data?.metrics
  const monthlyTotal = useMemo(
    () => (data?.monthly_revenue || []).reduce((sum, row) => sum + row.amount, 0),
    [data],
  )
  const orderTotal = useMemo(
    () =>
      (data?.orders_overview || []).reduce((sum, row) => sum + row.count, 0),
    [data],
  )

  if (loading && !data) {
    return (
      <div className="page-shell">
        <PageLoader label="Loading dashboard…" />
      </div>
    )
  }

  if (error && !data) {
    return (
      <div className="page-shell">
        <PageHeader title="Dashboard" />
        <Alert title="Dashboard could not load">{error}</Alert>
        <Button className="mt-4" onClick={load} icon="refresh">
          Try again
        </Button>
      </div>
    )
  }

  return (
    <div className="page-shell">
      <PageHeader
        eyebrow="Operations overview"
        title={`${greeting()}, ${(user?.full_name || 'Admin').split(' ')[0]}`}
        subtitle="Live view of stock, active rentals, collections and items needing attention."
        actions={
          <>
            <Button variant="secondary" icon="plus" onClick={() => navigate('/rentals/new')}>
              New rental
            </Button>
            <Button icon="truck" onClick={() => navigate('/dispatch')}>
              Record dispatch
            </Button>
          </>
        }
      />

      <div className="grid-auto-fit">
        <StatCard
          title="Total materials"
          value={formatNumber(metrics?.total_materials)}
          helper={`${metrics?.product_count || 0} material types`}
          icon="box"
          iconBg="charcoal"
        />
        <StatCard
          title="Available"
          value={formatNumber(metrics?.available_materials)}
          helper="Ready to dispatch"
          icon="check-circle"
          iconBg="green"
        />
        <StatCard
          title="On rent"
          value={formatNumber(metrics?.rented_materials)}
          helper="Currently at customer sites"
          icon="truck"
          iconBg="amber"
        />
        <StatCard
          title="Active rentals"
          value={formatNumber(metrics?.active_rentals)}
          helper={`${metrics?.overdue_rentals || 0} overdue`}
          icon="clipboard"
          iconBg="blue"
        />
        <StatCard
          title="Rental revenue"
          value={formatCurrency(metrics?.total_rental_revenue)}
          helper="Advances and rental collections"
          icon="rupee"
          iconBg="green"
        />
        <StatCard
          title="Pending payments"
          value={formatCurrency(metrics?.pending_payments)}
          helper="Outstanding across orders"
          icon="wallet"
          iconBg="red"
        />
        <StatCard
          title="Customers"
          value={formatNumber(metrics?.total_customers)}
          helper="Construction clients"
          icon="users"
          iconBg="blue"
        />
        <StatCard
          title="Overdue rentals"
          value={formatNumber(metrics?.overdue_rentals)}
          helper="Past expected return date"
          icon="alert"
          iconBg="red"
        />
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-3">
        <SectionCard
          className="lg:col-span-2"
          title="Monthly rental revenue"
          subtitle="Rental and advance collections over the last six months"
          action={
            <div className="text-right">
              <p className="text-xs font-semibold uppercase tracking-wider text-charcoal-400">
                6 month total
              </p>
              <p className="mt-0.5 text-base font-semibold text-charcoal-900">
                {formatCurrency(monthlyTotal)}
              </p>
            </div>
          }
        >
          <div className="section-body pt-3">
            {data?.monthly_revenue?.length ? (
              <BarChart data={data.monthly_revenue} height={220} />
            ) : (
              <EmptyState
                compact
                icon="reports"
                title="No rental revenue yet"
                message="Record your first rental payment to see monthly trends."
              />
            )}
          </div>
        </SectionCard>

        <SectionCard
          title="Inventory status"
          subtitle="Current stock position in units"
        >
          <div className="section-body">
            <div className="flex flex-col items-center gap-5 sm:flex-row lg:flex-col xl:flex-row">
              <DonutChart
                data={data?.inventory_status || []}
                centerLabel="Total units"
              />
              <div className="w-full space-y-3">
                {(data?.inventory_status || []).map((item) => (
                  <div key={item.label} className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2 text-xs font-medium text-charcoal-600">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.label}
                    </span>
                    <span className="text-xs font-semibold tabular-nums text-charcoal-900">
                      {formatNumber(item.value)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            {data?.metrics?.damaged_materials > 0 && (
              <div className="mt-4 rounded-card border border-red-200 bg-red-50 px-3 py-2.5 text-xs leading-relaxed text-red-700">
                <span className="font-medium">
                  {formatNumber(data.metrics.damaged_materials)} damaged unit(s)
                </span>{' '}
                are unavailable. Review inventory to repair or write them off.
              </div>
            )}
          </div>
        </SectionCard>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-3">
        <SectionCard
          title="Rental orders overview"
          subtitle={`${orderTotal} orders across all statuses`}
        >
          <div className="section-body">
            <HorizontalBars
              data={(data?.orders_overview || []).map((item) => ({
                ...item,
                color: statusColors[item.status] || '#94a3b8',
              }))}
            />
          </div>
        </SectionCard>

        <SectionCard
          className="lg:col-span-2"
          title="Recent rental orders"
          subtitle="Latest activity across your rental desk"
          action={
            <Link to="/rentals" className="btn btn-secondary btn-sm">
              View all
              <Icon name="arrow-right" size={12} />
            </Link>
          }
        >
          {data?.recent_orders?.length ? (
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer / site</th>
                    <th>Expected return</th>
                    <th>Outstanding</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recent_orders.map((order) => (
                    <tr key={order.id}>
                      <td>
                        <Link to={`/rentals/${order.id}`} className="text-blue-600 hover:underline font-medium">
                          {order.order_number}
                        </Link>
                      </td>
                      <td>
                        <p className="font-medium text-charcoal-900">{order.customer_name}</p>
                        <p className="mt-0.5 text-xs text-charcoal-500">{order.site_name}</p>
                      </td>
                      <td className="whitespace-nowrap text-xs">{formatDate(order.expected_return_date)}</td>
                      <td className="money-sm whitespace-nowrap">{formatCurrency(order.outstanding_balance)}</td>
                      <td>
                        <StatusBadge status={order.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              icon="clipboard"
              title="No rental orders yet"
              message="Create a customer and your first rental order to get started."
              action={
                <Button onClick={() => navigate('/rentals/new')} icon="plus">
                  Create rental order
                </Button>
              }
            />
          )}
        </SectionCard>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <SectionCard
          title="Needs attention"
          subtitle="Overdue rentals past their expected return date"
          action={
            <Link to="/rentals" className="text-xs font-semibold text-blue-600 hover:underline">
              Review rentals
            </Link>
          }
        >
          {data?.overdue_orders?.length ? (
            <div className="divide-y divide-charcoal-100">
              {data.overdue_orders.map((order) => (
                <Link
                  key={order.id}
                  to={`/rentals/${order.id}`}
                  className="flex items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-charcoal-50"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-card bg-red-100 text-red-600">
                      <Icon name="alert" size={16} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-charcoal-900">
                        {order.customer_name} · {order.order_number}
                      </p>
                      <p className="truncate text-xs text-charcoal-500">
                        {order.site_name} · due {formatDate(order.expected_return_date)}
                      </p>
                    </div>
                  </div>
                  <Icon name="chevron-right" size={16} className="shrink-0 text-charcoal-400" />
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState
              compact
              icon="check-circle"
              title="Nothing overdue"
              message="All active rentals are within their expected return dates."
            />
          )}
        </SectionCard>

        <SectionCard
          title="Recent payments"
          subtitle="Latest collections and security deposits"
          action={
            <Link to="/payments" className="btn btn-secondary btn-sm">
              Payment ledger
            </Link>
          }
        >
          {data?.recent_payments?.length ? (
            <div className="divide-y divide-charcoal-100">
              {data.recent_payments.map((payment) => (
                <div
                  key={payment.id}
                  className="flex items-center justify-between gap-4 px-4 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-card bg-green-100 text-green-600">
                      <Icon name="rupee" size={16} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-charcoal-900">
                        {payment.customer_name}
                      </p>
                      <p className="truncate text-[11px] text-charcoal-500">
                        {payment.payment_type} · {payment.receipt_number}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="money-sm">{formatCurrency(payment.amount)}</p>
                    <p className="text-[10px] text-charcoal-400">
                      {formatDate(payment.payment_date)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              compact
              icon="wallet"
              title="No payments recorded"
              message="Payments and deposits will appear here as they are collected."
            />
          )}
        </SectionCard>
      </div>
    </div>
  )
}