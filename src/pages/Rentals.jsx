import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useToast } from '../context/ToastContext'
import { rentalsApi } from '../services/endpoints'
import {
  formatCurrency,
  formatDate,
  formatNumber,
  getErrorMessage,
} from '../utils/format'
import { Icon } from '../components/Icons'
import {
  Button,
  ConfirmDialog,
  EmptyState,
  IconButton,
  PageHeader,
  SearchInput,
  SectionCard,
  StatusBadge,
  TableLoading,
} from '../components/ui'

const statuses = [
  'Pending',
  'Confirmed',
  'Dispatched',
  'Active',
  'Partially Returned',
  'Completed',
  'Cancelled',
]

export default function Rentals() {
  const { success, error: showError } = useToast()
  const navigate = useNavigate()
  const [rentals, setRentals] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const load = useCallback(async () => {
    try {
      const response = await rentalsApi.list({
        search: search.trim() || undefined,
        status: status || undefined,
      })
      setRentals(response.data)
    } catch (error) {
      showError(getErrorMessage(error))
    } finally {
      setLoading(false)
    }
  }, [search, status, showError])

  useEffect(() => {
    setLoading(true)
    const timer = window.setTimeout(load, 250)
    return () => window.clearTimeout(timer)
  }, [load, refreshKey])

  const refresh = () => setRefreshKey((key) => key + 1)

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await rentalsApi.remove(deleteTarget.id)
      success('Rental order deleted.')
      setDeleteTarget(null)
      refresh()
    } catch (error) {
      showError(getErrorMessage(error))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="page-shell">
      <PageHeader
        eyebrow="Rental desk"
        title="Rental orders"
        subtitle="Create orders, track dispatch and returns, and keep rental billing in one workflow."
        actions={
          <Button icon="plus" onClick={() => navigate('/rentals/new')}>
            New rental order
          </Button>
        }
      />

      <div className="filter-bar">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search by order number, customer, phone or site…"
          className="flex-1"
        />
        <select
          className="select sm:w-52"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          aria-label="Filter by status"
        >
          <option value="">All statuses</option>
          {statuses.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        <div className="hidden rounded-card bg-charcoal-50 px-3 py-2 text-xs text-charcoal-500 sm:block">
          {rentals.length} order{rentals.length === 1 ? '' : 's'}
        </div>
      </div>

      <SectionCard className="mt-4">
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Order / customer</th>
                <th>Site</th>
                <th>Rental dates</th>
                <th>Billing</th>
                <th className="text-right">Rent</th>
                <th className="text-right">Outstanding</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableLoading colSpan={8} message="Loading rental orders…" />
              ) : rentals.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <EmptyState
                      icon="clipboard"
                      title={search || status ? 'No matching rental orders' : 'No rental orders yet'}
                      message={
                        search || status
                          ? 'Try clearing the filters or searching for a different order.'
                          : 'Start a rental order and assign materials to a customer site.'
                      }
                      action={
                        !search && !status ? (
                          <Button onClick={() => navigate('/rentals/new')} icon="plus">
                            Create first rental order
                          </Button>
                        ) : null
                      }
                    />
                  </td>
                </tr>
              ) : (
                rentals.map((order) => {
                  const canEdit =
                    !order.dispatch_count && ['Pending', 'Confirmed'].includes(order.status)
                  return (
                    <tr key={order.id}>
                      <td>
                        <Link
                          to={`/rentals/${order.id}`}
                          className="font-medium text-charcoal-900 hover:text-blue-600"
                        >
                          {order.order_number}
                        </Link>
                        <p className="mt-0.5 text-xs text-charcoal-500">{order.customer_name}</p>
                        {order.customer_company && (
                          <p className="text-[11px] text-charcoal-400">{order.customer_company}</p>
                        )}
                      </td>
                      <td>
                        <p className="max-w-[200px] truncate text-xs font-medium text-charcoal-700">
                          {order.site_name}
                        </p>
                        <p className="text-[11px] text-charcoal-400">
                          {order.dispatch_count} dispatch{order.dispatch_count === 1 ? '' : 'es'}
                        </p>
                      </td>
                      <td className="whitespace-nowrap text-xs">
                        <p>{formatDate(order.start_date)}</p>
                        <p className="mt-0.5 text-charcoal-400">
                          Due {formatDate(order.expected_return_date)}
                        </p>
                      </td>
                      <td>
                        <span className="text-xs font-medium text-charcoal-700">
                          {formatNumber(order.total_square_feet)} sq ft
                        </span>
                        <p className="text-[11px] text-charcoal-400">
                          {formatCurrency(order.rate_per_sqft)} / sq ft · Monthly
                        </p>
                        <p className="text-[11px] text-charcoal-400">
                          Est. {formatCurrency(order.estimated_amount)}
                        </p>
                      </td>
                      <td className="money-sm whitespace-nowrap text-right">
                        {formatCurrency(order.rental_amount)}
                      </td>
                      <td className="text-right text-xs font-semibold">
                        <span
                          className={
                            Number(order.outstanding_balance) > 0
                              ? 'text-red-600'
                              : 'text-green-600'
                          }
                        >
                          {formatCurrency(order.outstanding_balance)}
                        </span>
                      </td>
                      <td>
                        <StatusBadge status={order.status} />
                        <p className="mt-1.5 text-[10px] text-charcoal-400">
                          Paid {formatCurrency(order.rent_paid)}
                        </p>
                      </td>
                      <td>
                        <div className="flex items-center justify-end gap-1.5">
                          <IconButton
                            icon="eye"
                            label="View rental order"
                            onClick={() => navigate(`/rentals/${order.id}`)}
                          />
                          {canEdit && (
                            <IconButton
                              icon="edit"
                              label="Edit rental order"
                              onClick={() => navigate(`/rentals/${order.id}/edit`)}
                            />
                          )}
                          <IconButton
                            icon="trash"
                            label="Delete rental order"
                            className="hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                            onClick={() => setDeleteTarget(order)}
                          />
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <div className="mt-4 flex items-start gap-2 rounded-card border border-charcoal-200 bg-white px-4 py-3 text-xs text-charcoal-500">
        <Icon name="info" size={15} className="mt-0.5 shrink-0" />
        <p>
          Dispatch is the stock-out point. Materials only leave available inventory when a
          dispatch is recorded. Confirmed orders are ready for dispatch.
        </p>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Delete rental order?"
        message={
          deleteTarget
            ? `Delete ${deleteTarget.order_number}? Orders with dispatches, payments or invoices are retained as history and cannot be deleted. Consider cancelling a draft order instead.`
            : ''
        }
        confirmLabel="Delete order"
      />
    </div>
  )
}