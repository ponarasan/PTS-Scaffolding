import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useToast } from '../context/ToastContext'
import { customersApi } from '../services/endpoints'
import {
  formatCurrency,
  formatDate,
  formatNumber,
  getErrorMessage,
  paymentTypeStyles,
} from '../utils/format'
import { Icon } from '../components/Icons'
import {
  Alert,
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  IconButton,
  Modal,
  PageHeader,
  SearchInput,
  SectionCard,
  StatusBadge,
  TableLoading,
  TextAreaField,
  TextField,
} from '../components/ui'

const emptyForm = {
  name: '',
  company_name: '',
  phone: '',
  email: '',
  gst_number: '',
  address: '',
}

export default function Customers() {
  const { success, error: showError } = useToast()
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const [historyTarget, setHistoryTarget] = useState(null)
  const [history, setHistory] = useState(null)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState('')

  const load = useCallback(async () => {
    try {
      const response = await customersApi.list({ search: search.trim() || undefined })
      setCustomers(response.data)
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

  const openCreate = () => {
    setEditing(null)
    setForm(emptyForm)
    setErrors({})
    setFormError('')
    setFormOpen(true)
  }

  const openEdit = (customer) => {
    setEditing(customer)
    setForm({
      name: customer.name,
      company_name: customer.company_name || '',
      phone: customer.phone,
      email: customer.email || '',
      gst_number: customer.gst_number || '',
      address: customer.address || '',
    })
    setErrors({})
    setFormError('')
    setFormOpen(true)
  }

  const validate = () => {
    const next = {}
    if (!form.name.trim()) next.name = 'Customer name is required'
    if (!form.phone.trim()) next.phone = 'Phone number is required'
    if (form.email && !/^\S+@\S+\.\S+$/.test(form.email))
      next.email = 'Enter a valid email address'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const submit = async (event) => {
    event.preventDefault()
    if (!validate()) return
    setSaving(true)
    setFormError('')
    try {
      const payload = {
        name: form.name.trim(),
        company_name: form.company_name.trim() || null,
        phone: form.phone.trim(),
        email: form.email.trim() || null,
        gst_number: form.gst_number.trim() || null,
        address: form.address.trim() || null,
      }
      if (editing) {
        await customersApi.update(editing.id, payload)
        success('Customer updated successfully.')
      } else {
        await customersApi.create(payload)
        success('Customer added successfully.')
      }
      setFormOpen(false)
      refresh()
    } catch (error) {
      setFormError(getErrorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  const removeCustomer = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await customersApi.remove(deleteTarget.id)
      success('Customer deleted.')
      setDeleteTarget(null)
      refresh()
    } catch (error) {
      showError(getErrorMessage(error))
    } finally {
      setDeleting(false)
    }
  }

  const openHistory = async (customer) => {
    setHistoryTarget(customer)
    setHistory(null)
    setHistoryError('')
    setHistoryLoading(true)
    try {
      const response = await customersApi.history(customer.id)
      setHistory(response.data)
    } catch (error) {
      setHistoryError(getErrorMessage(error))
    } finally {
      setHistoryLoading(false)
    }
  }

  return (
    <div className="page-shell">
      <PageHeader
        eyebrow="Relationships"
        title="Customers"
        subtitle="Keep customer contacts, GST details, rental history and outstanding balances together."
        actions={
          <Button icon="plus" onClick={openCreate}>
            Add customer
          </Button>
        }
      />

      <div className="filter-bar">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search by name, company, phone, email or GST…"
          className="flex-1"
        />
        <div className="hidden items-center gap-2 rounded-card bg-charcoal-50 px-3 py-2 text-xs text-charcoal-500 sm:flex">
          <Icon name="users" size={14} />
          {customers.length} customer{customers.length === 1 ? '' : 's'}
        </div>
      </div>

      <SectionCard className="mt-4">
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Contact</th>
                <th>GST number</th>
                <th>Address</th>
                <th>Added</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableLoading colSpan={6} message="Loading customers…" />
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <EmptyState
                      icon="users"
                      title={search ? 'No matching customers' : 'No customers yet'}
                      message={
                        search
                          ? 'Try a different search term.'
                          : 'Add your first customer to begin creating rental orders and sites.'
                      }
                      action={
                        !search ? (
                          <Button onClick={openCreate} icon="plus">
                            Add first customer
                          </Button>
                        ) : null
                      }
                    />
                  </td>
                </tr>
              ) : (
                customers.map((customer) => (
                  <tr key={customer.id}>
                    <td>
                      <button
                        type="button"
                        className="group text-left"
                        onClick={() => openHistory(customer)}
                      >
                        <p className="font-medium text-charcoal-900 group-hover:text-blue-600">
                          {customer.name}
                        </p>
                        <p className="mt-0.5 text-xs text-charcoal-500">
                          {customer.company_name || 'Individual customer'}
                        </p>
                      </button>
                    </td>
                    <td>
                      <p className="text-xs font-medium text-charcoal-700">{customer.phone}</p>
                      <p className="mt-0.5 text-xs text-charcoal-400">{customer.email || 'No email'}</p>
                    </td>
                    <td className="text-xs">{customer.gst_number || '—'}</td>
                    <td className="max-w-[240px]">
                      <p className="truncate text-xs text-charcoal-500" title={customer.address || ''}>
                        {customer.address || '—'}
                      </p>
                    </td>
                    <td className="whitespace-nowrap text-xs text-charcoal-500">
                      {formatDate(customer.created_at)}
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-1.5">
                        <IconButton
                          icon="eye"
                          label={`View history for ${customer.name}`}
                          onClick={() => openHistory(customer)}
                        />
                        <IconButton
                          icon="edit"
                          label={`Edit ${customer.name}`}
                          onClick={() => openEdit(customer)}
                        />
                        <IconButton
                          icon="trash"
                          label={`Delete ${customer.name}`}
                          className="hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                          onClick={() => setDeleteTarget(customer)}
                        />
                      </div>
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
        onClose={() => !saving && setFormOpen(false)}
        title={editing ? 'Edit customer' : 'Add a customer'}
        subtitle="Contact and billing details for this construction client."
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="customer-form" loading={saving}>
              {editing ? 'Save changes' : 'Add customer'}
            </Button>
          </>
        }
      >
        <form id="customer-form" onSubmit={submit} className="space-y-4" noValidate>
          {formError && <Alert>{formError}</Alert>}
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Customer name"
              name="name"
              placeholder="Contact person"
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              error={errors.name}
              required
            />
            <TextField
              label="Company name"
              name="company_name"
              placeholder="Company / contractor"
              value={form.company_name}
              onChange={(event) => setForm({ ...form, company_name: event.target.value })}
            />
            <TextField
              label="Phone number"
              name="phone"
              type="tel"
              placeholder="10-digit mobile number"
              value={form.phone}
              onChange={(event) => setForm({ ...form, phone: event.target.value })}
              error={errors.phone}
              required
            />
            <TextField
              label="Email address"
              name="email"
              type="email"
              placeholder="billing@company.com"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
              error={errors.email}
            />
            <TextField
              label="GST number"
              name="gst_number"
              placeholder="33ABCDE1234F1Z5"
              value={form.gst_number}
              onChange={(event) =>
                setForm({ ...form, gst_number: event.target.value.toUpperCase() })
              }
            />
            <TextAreaField
              label="Address"
              name="address"
              placeholder="Billing address"
              value={form.address}
              onChange={(event) => setForm({ ...form, address: event.target.value })}
              className="sm:col-span-2"
            />
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(historyTarget)}
        onClose={() => setHistoryTarget(null)}
        title={historyTarget ? `${historyTarget.name} · account history` : 'Customer history'}
        subtitle={historyTarget?.company_name || 'Rental and payment record'}
        size="xl"
      >
        {historyLoading ? (
          <div className="flex items-center justify-center gap-3 py-14 text-sm text-charcoal-500">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
            Loading customer history…
          </div>
        ) : historyError ? (
          <Alert>{historyError}</Alert>
        ) : history ? (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="info-tile">
                <p className="info-label">Total orders</p>
                <p className="mt-1 text-xl font-semibold text-charcoal-900">
                  {history.totals.total_orders}
                </p>
              </div>
              <div className="info-tile">
                <p className="info-label">Total billed</p>
                <p className="mt-1 text-lg font-semibold text-charcoal-900">
                  {formatCurrency(history.totals.total_billed)}
                </p>
              </div>
              <div className="info-tile">
                <p className="info-label">Rent collected</p>
                <p className="mt-1 text-lg font-semibold text-green-700">
                  {formatCurrency(history.totals.total_paid)}
                </p>
              </div>
              <div className="info-tile">
                <p className="info-label">Outstanding</p>
                <p className="mt-1 text-lg font-semibold text-red-600">
                  {formatCurrency(history.totals.total_outstanding)}
                </p>
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-charcoal-900">Rental history</h3>
                <span className="text-xs text-charcoal-500">
                  Deposit required:{' '}
                  {formatCurrency(history.totals.security_deposit_required)}
                </span>
              </div>
              <SectionCard>
                <div className="max-h-[300px] overflow-auto">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Order</th>
                        <th>Site</th>
                        <th>Dates</th>
                        <th className="text-right">Rent</th>
                        <th className="text-right">Outstanding</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {history.rentals.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-sm text-charcoal-500">
                            No rental orders for this customer yet.
                          </td>
                        </tr>
                      ) : (
                        history.rentals.map((order) => (
                          <tr key={order.id}>
                            <td>
                              <Link
                                to={`/rentals/${order.id}`}
                                className="text-blue-600 hover:underline font-medium"
                                onClick={() => setHistoryTarget(null)}
                              >
                                {order.order_number}
                              </Link>
                            </td>
                            <td className="text-xs">{order.site_name}</td>
                            <td className="whitespace-nowrap text-xs">
                              {formatDate(order.start_date)} – {formatDate(order.expected_return_date)}
                            </td>
                            <td className="text-right text-xs font-medium">
                              {formatCurrency(order.rental_amount)}
                            </td>
                            <td className="text-right text-xs">
                              {formatCurrency(order.outstanding_balance)}
                            </td>
                            <td>
                              <StatusBadge status={order.status} />
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </SectionCard>
            </div>

            <div>
              <h3 className="mb-2 text-sm font-semibold text-charcoal-900">Payment history</h3>
              <SectionCard>
                <div className="max-h-[240px] overflow-auto">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Receipt</th>
                        <th>Date</th>
                        <th>Type</th>
                        <th>Method</th>
                        <th className="text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {history.payments.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-sm text-charcoal-500">
                            No payments recorded.
                          </td>
                        </tr>
                      ) : (
                        history.payments.map((payment) => (
                          <tr key={payment.id}>
                            <td className="text-xs font-medium text-charcoal-900">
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
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </SectionCard>
            </div>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={removeCustomer}
        loading={deleting}
        title="Delete customer?"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.name}"? Customers with any rental history cannot be deleted; their sites will also be removed if eligible.`
            : ''
        }
        confirmLabel="Delete customer"
      />
    </div>
  )
}