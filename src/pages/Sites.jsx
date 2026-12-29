import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useToast } from '../context/ToastContext'
import { customersApi, sitesApi } from '../services/endpoints'
import { formatDate, getErrorMessage } from '../utils/format'
import { Icon } from '../components/Icons'
import {
  Alert,
  Button,
  ConfirmDialog,
  EmptyState,
  IconButton,
  Modal,
  PageHeader,
  SearchInput,
  SectionCard,
  SelectField,
  TableLoading,
  TextAreaField,
  TextField,
} from '../components/ui'

const emptyForm = {
  customer_id: '',
  name: '',
  address: '',
  contact_person: '',
  phone: '',
}

export default function Sites() {
  const { success, error: showError } = useToast()
  const [sites, setSites] = useState([])
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [customerFilter, setCustomerFilter] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const load = useCallback(async () => {
    try {
      const [siteRes, customerRes] = await Promise.all([
        sitesApi.list({
          search: search.trim() || undefined,
          customer_id: customerFilter || undefined,
        }),
        customersApi.list(),
      ])
      setSites(siteRes.data)
      setCustomers(customerRes.data)
    } catch (error) {
      showError(getErrorMessage(error))
    } finally {
      setLoading(false)
    }
  }, [search, customerFilter, showError])

  useEffect(() => {
    setLoading(true)
    const timer = window.setTimeout(load, 250)
    return () => window.clearTimeout(timer)
  }, [load, refreshKey])

  const refresh = () => setRefreshKey((key) => key + 1)

  const openCreate = () => {
    if (customers.length === 0) {
      showError('Add a customer before creating a construction site.')
      return
    }
    setEditing(null)
    setForm({ ...emptyForm, customer_id: String(customers[0].id) })
    setErrors({})
    setFormError('')
    setFormOpen(true)
  }

  const openEdit = (site) => {
    setEditing(site)
    setForm({
      customer_id: String(site.customer_id),
      name: site.name,
      address: site.address,
      contact_person: site.contact_person || '',
      phone: site.phone || '',
    })
    setErrors({})
    setFormError('')
    setFormOpen(true)
  }

  const validate = () => {
    const next = {}
    if (!form.customer_id) next.customer_id = 'Select a customer'
    if (!form.name.trim()) next.name = 'Site name is required'
    if (!form.address.trim()) next.address = 'Site address is required'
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
        customer_id: Number(form.customer_id),
        name: form.name.trim(),
        address: form.address.trim(),
        contact_person: form.contact_person.trim() || null,
        phone: form.phone.trim() || null,
      }
      if (editing) {
        await sitesApi.update(editing.id, payload)
        success('Site updated successfully.')
      } else {
        await sitesApi.create(payload)
        success('Construction site added.')
      }
      setFormOpen(false)
      refresh()
    } catch (error) {
      setFormError(getErrorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  const removeSite = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await sitesApi.remove(deleteTarget.id)
      success('Site deleted.')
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
        eyebrow="Delivery locations"
        title="Sites"
        subtitle="Construction sites linked to customers. Rental orders keep a snapshot of the site details."
        actions={
          <Button icon="plus" onClick={openCreate}>
            Add site
          </Button>
        }
      />

      <div className="filter-bar">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search site name or address…"
          className="flex-1"
        />
        <select
          value={customerFilter}
          onChange={(event) => setCustomerFilter(event.target.value)}
          className="select sm:w-64"
          aria-label="Filter by customer"
        >
          <option value="">All customers</option>
          {customers.map((customer) => (
            <option key={customer.id} value={customer.id}>
              {customer.name}
              {customer.company_name ? ` · ${customer.company_name}` : ''}
            </option>
          ))}
        </select>
      </div>

      <SectionCard className="mt-4">
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Site</th>
                <th>Customer</th>
                <th>Site contact</th>
                <th>Address</th>
                <th>Added</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableLoading colSpan={6} message="Loading sites…" />
              ) : sites.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <EmptyState
                      icon="map-pin"
                      title={search || customerFilter ? 'No matching sites' : 'No construction sites yet'}
                      message={
                        customers.length === 0
                          ? 'Add a customer first, then link their construction sites.'
                          : search || customerFilter
                          ? 'Try a different search or customer filter.'
                          : 'Add a site to make rental order creation faster.'
                      }
                      action={
                        customers.length === 0 ? (
                          <Link to="/customers" className="btn btn-primary">
                            Add a customer
                          </Link>
                        ) : !search && !customerFilter ? (
                          <Button onClick={openCreate} icon="plus">
                            Add first site
                          </Button>
                        ) : null
                      }
                    />
                  </td>
                </tr>
              ) : (
                sites.map((site) => (
                  <tr key={site.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-card bg-charcoal-100 text-charcoal-600">
                          <Icon name="map-pin" size={16} />
                        </span>
                        <div>
                          <p className="font-medium text-charcoal-900">{site.name}</p>
                          <p className="text-[11px] text-charcoal-400">Site #{site.id}</p>
                        </div>
                      </div>
                    </td>
                    <td>
                      <p className="text-sm font-medium text-charcoal-700">{site.customer_name}</p>
                      <p className="text-[11px] text-charcoal-400">Customer #{site.customer_id}</p>
                    </td>
                    <td>
                      <p className="text-xs text-charcoal-700">{site.contact_person || '—'}</p>
                      <p className="text-[11px] text-charcoal-400">{site.phone || ''}</p>
                    </td>
                    <td className="max-w-[280px]">
                      <p className="truncate text-xs text-charcoal-500" title={site.address}>
                        {site.address}
                      </p>
                    </td>
                    <td className="whitespace-nowrap text-xs text-charcoal-500">
                      {formatDate(site.created_at)}
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-1.5">
                        <IconButton
                          icon="edit"
                          label={`Edit ${site.name}`}
                          onClick={() => openEdit(site)}
                        />
                        <IconButton
                          icon="trash"
                          label={`Delete ${site.name}`}
                          className="hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                          onClick={() => setDeleteTarget(site)}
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
        title={editing ? 'Edit site' : 'Add a construction site'}
        subtitle="The address is copied onto new rental orders for a historical record."
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="site-form" loading={saving}>
              {editing ? 'Save changes' : 'Add site'}
            </Button>
          </>
        }
      >
        <form id="site-form" onSubmit={submit} className="space-y-4" noValidate>
          {formError && <Alert>{formError}</Alert>}
          <SelectField
            label="Customer"
            value={form.customer_id}
            onChange={(event) => setForm({ ...form, customer_id: event.target.value })}
            error={errors.customer_id}
            required
          >
            <option value="">Select a customer</option>
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name}
                {customer.company_name ? ` · ${customer.company_name}` : ''}
              </option>
            ))}
          </SelectField>
          <TextField
            label="Site name"
            name="name"
            placeholder="e.g. Anna Nagar apartment project"
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            error={errors.name}
            required
          />
          <TextAreaField
            label="Site address"
            name="address"
            placeholder="Full delivery address with landmark…"
            value={form.address}
            onChange={(event) => setForm({ ...form, address: event.target.value })}
            error={errors.address}
            required
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Site contact person"
              name="contact_person"
              placeholder="Supervisor or engineer"
              value={form.contact_person}
              onChange={(event) => setForm({ ...form, contact_person: event.target.value })}
            />
            <TextField
              label="Site phone"
              name="phone"
              type="tel"
              placeholder="Contact number"
              value={form.phone}
              onChange={(event) => setForm({ ...form, phone: event.target.value })}
            />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={removeSite}
        loading={deleting}
        title="Delete site?"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.name}"? A site referenced by a rental order cannot be deleted.`
            : ''
        }
        confirmLabel="Delete site"
      />
    </div>
  )
}