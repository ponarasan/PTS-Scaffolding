import { useCallback, useEffect, useState } from 'react'
import { useToast } from '../context/ToastContext'
import { inventoryApi, productsApi } from '../services/endpoints'
import {
  formatCurrency,
  formatDateTime,
  formatNumber,
  getErrorMessage,
  movementTypeStyles,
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
  SelectField,
  StatCard,
  TableLoading,
  TextAreaField,
  TextField,
} from '../components/ui'

const emptyForm = {
  product_code: '',
  name: '',
  category: '',
  description: '',
  unit: 'Pieces',
  total_quantity: '',
  rental_rate: '',
}

const adjustmentLabels = {
  add_stock: 'Add new stock',
  repair_damaged: 'Repair damaged → available',
  write_off_damaged: 'Write off damaged stock',
}

export default function Inventory() {
  const { success, error: showError } = useToast()
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [summary, setSummary] = useState(null)
  const [movements, setMovements] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [formErrors, setFormErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const [adjustTarget, setAdjustTarget] = useState(null)
  const [adjustForm, setAdjustForm] = useState({
    action: 'add_stock',
    quantity: '',
    notes: '',
  })
  const [adjusting, setAdjusting] = useState(false)
  const [adjustError, setAdjustError] = useState('')

  const load = useCallback(async () => {
    try {
      const [productRes, categoryRes, summaryRes, movementRes] = await Promise.all([
        productsApi.list({ search: search || undefined, category: category || undefined }),
        productsApi.categories(),
        inventoryApi.summary(),
        inventoryApi.movements({ limit: 15 }),
      ])
      setProducts(productRes.data)
      setCategories(categoryRes.data)
      setSummary(summaryRes.data)
      setMovements(movementRes.data)
    } catch (error) {
      showError(getErrorMessage(error))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [search, category, showError])

  useEffect(() => {
    setLoading(true)
    const timer = window.setTimeout(load, 250)
    return () => window.clearTimeout(timer)
  }, [load, refreshKey])

  const refresh = () => {
    setRefreshing(true)
    setRefreshKey((key) => key + 1)
  }

  const openCreate = () => {
    setEditing(null)
    setForm(emptyForm)
    setFormErrors({})
    setFormError('')
    setFormOpen(true)
  }

  const openEdit = (product) => {
    setEditing(product)
    setForm({
      product_code: product.product_code,
      name: product.name,
      category: product.category,
      description: product.description || '',
      unit: product.unit,
      total_quantity: product.total_quantity,
      rental_rate: product.rental_rate,
    })
    setFormErrors({})
    setFormError('')
    setFormOpen(true)
  }

  const validateForm = () => {
    const errors = {}
    if (!form.name.trim()) errors.name = 'Material name is required'
    if (!form.category.trim()) errors.category = 'Category is required'
    if (!form.unit.trim()) errors.unit = 'Unit is required'
    if (!form.total_quantity || Number(form.total_quantity) <= 0)
      errors.total_quantity = 'Enter a total quantity greater than zero'
    if (form.rental_rate === '' || Number(form.rental_rate) < 0)
      errors.rental_rate = 'Enter a valid daily rental rate'
    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const submitForm = async (event) => {
    event.preventDefault()
    if (!validateForm()) return
    setSaving(true)
    setFormError('')
    try {
      const payload = {
        product_code: form.product_code.trim() || null,
        name: form.name.trim(),
        category: form.category.trim(),
        description: form.description.trim() || null,
        unit: form.unit.trim(),
        total_quantity: Number(form.total_quantity),
        rental_rate: Number(form.rental_rate),
      }
      if (editing) {
        await productsApi.update(editing.id, payload)
        success('Material updated successfully.')
      } else {
        await productsApi.create(payload)
        success('Material added to inventory.')
      }
      setFormOpen(false)
      refresh()
    } catch (error) {
      setFormError(getErrorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await productsApi.remove(deleteTarget.id)
      success('Material deleted.')
      setDeleteTarget(null)
      refresh()
    } catch (error) {
      showError(getErrorMessage(error))
    } finally {
      setDeleting(false)
    }
  }

  const openAdjust = (product) => {
    setAdjustTarget(product)
    setAdjustForm({ action: 'add_stock', quantity: '', notes: '' })
    setAdjustError('')
  }

  const submitAdjustment = async (event) => {
    event.preventDefault()
    const quantity = Number(adjustForm.quantity)
    if (!quantity || quantity <= 0) {
      setAdjustError('Enter a quantity greater than zero.')
      return
    }
    if (
      adjustForm.action === 'repair_damaged' &&
      quantity > Number(adjustTarget.damaged_quantity)
    ) {
      setAdjustError('Cannot repair more than the damaged stock.')
      return
    }
    if (
      adjustForm.action === 'write_off_damaged' &&
      quantity > Number(adjustTarget.damaged_quantity)
    ) {
      setAdjustError('Cannot write off more than the damaged stock.')
      return
    }
    setAdjusting(true)
    setAdjustError('')
    try {
      await inventoryApi.adjust({
        product_id: adjustTarget.id,
        action: adjustForm.action,
        quantity,
        notes: adjustForm.notes.trim() || null,
      })
      success('Stock adjusted successfully.')
      setAdjustTarget(null)
      refresh()
    } catch (error) {
      setAdjustError(getErrorMessage(error))
    } finally {
      setAdjusting(false)
    }
  }

  return (
    <div className="page-shell">
      <PageHeader
        eyebrow="Materials"
        title="Inventory"
        subtitle="Manage scaffolding materials, rental rates, availability and damaged stock."
        actions={
          <>
            <Button
              variant="secondary"
              icon="refresh"
              onClick={refresh}
              loading={refreshing}
            >
              Refresh
            </Button>
            <Button icon="plus" onClick={openCreate}>
              Add material
            </Button>
          </>
        }
      />

      <div className="grid-auto-fit">
        <StatCard
          title="Total units"
          value={formatNumber(summary?.total_quantity)}
          helper={`${summary?.product_count || 0} types`}
          icon="box"
          iconBg="charcoal"
        />
        <StatCard
          title="Available"
          value={formatNumber(summary?.available_quantity)}
          helper="In yard, ready to rent"
          icon="check-circle"
          iconBg="green"
        />
        <StatCard
          title="Rented"
          value={formatNumber(summary?.rented_quantity)}
          helper="At customer sites"
          icon="truck"
          iconBg="amber"
        />
        <StatCard
          title="Damaged"
          value={formatNumber(summary?.damaged_quantity)}
          helper="Not available for rent"
          icon="alert"
          iconBg="red"
        />
        <StatCard
          title="Missing"
          value={formatNumber(summary?.missing_quantity)}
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
            placeholder="Search materials by name or code…"
            className="flex-1"
          />
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className="select sm:w-56"
            aria-label="Filter by category"
          >
            <option value="">All categories</option>
            {categories.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>
      </div>

      <SectionCard>
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Material</th>
                <th>Category</th>
                <th className="text-right">Total</th>
                <th className="text-right">Available</th>
                <th className="text-right">Rented</th>
                <th className="text-right">Damaged</th>
                <th className="text-right">Missing</th>
                <th className="text-right">Daily rate</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableLoading colSpan={9} message="Loading inventory…" />
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={9}>
                    <EmptyState
                      icon="box"
                      title={search || category ? 'No matching materials' : 'No materials yet'}
                      message={
                        search || category
                          ? 'Try a different search or category filter.'
                          : 'Add your scaffolding stock to start creating rentals.'
                      }
                      action={
                        !search && !category ? (
                          <Button onClick={openCreate} icon="plus">
                            Add first material
                          </Button>
                        ) : null
                      }
                    />
                  </td>
                </tr>
              ) : (
                products.map((product) => (
                  <tr key={product.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-card bg-charcoal-100 text-charcoal-600">
                          <Icon name="box" size={16} />
                        </span>
                        <div>
                          <p className="font-medium text-charcoal-900">{product.name}</p>
                          <p className="text-[11px] text-charcoal-400">{product.product_code}</p>
                        </div>
                      </div>
                    </td>
                    <td>
                      <Badge variant="neutral">{product.category}</Badge>
                    </td>
                    <td className="text-right tabular-nums">{formatNumber(product.total_quantity)}</td>
                    <td className="text-right">
                      <span
                        className={`font-medium tabular-nums ${
                          Number(product.available_quantity) > 0
                            ? 'text-green-700'
                            : 'text-red-600'
                        }`}
                      >
                        {formatNumber(product.available_quantity)}
                      </span>
                    </td>
                    <td className="text-right tabular-nums">{formatNumber(product.rented_quantity)}</td>
                    <td className="text-right tabular-nums">
                      <span className={Number(product.damaged_quantity) > 0 ? 'text-red-600' : ''}>
                        {formatNumber(product.damaged_quantity)}
                      </span>
                    </td>
                    <td className="text-right tabular-nums">{formatNumber(product.missing_quantity)}</td>
                    <td className="text-right">
                      <span className="font-medium text-charcoal-900">
                        {formatCurrency(product.rental_rate)}
                      </span>
                      <span className="ml-1 text-[10px] text-charcoal-400">/ day</span>
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          className="rounded-lg px-2 py-1 text-[11px] font-medium text-charcoal-500 hover:bg-charcoal-100 hover:text-charcoal-900"
                          onClick={() => openAdjust(product)}
                        >
                          Adjust
                        </button>
                        <IconButton
                          icon="edit"
                          label={`Edit ${product.name}`}
                          onClick={() => openEdit(product)}
                        />
                        <IconButton
                          icon="trash"
                          label={`Delete ${product.name}`}
                          className="hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                          onClick={() => setDeleteTarget(product)}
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

      <SectionCard
        className="mt-5"
        title="Recent stock movements"
        subtitle="Every stock addition, dispatch, return, damage and adjustment"
        action={
          <Button variant="secondary" size="sm" onClick={refresh} icon="refresh">
            Refresh
          </Button>
        }
      >
        {movements.length === 0 && !loading ? (
          <EmptyState
            compact
            icon="reports"
            title="No stock movement yet"
            message="Stock movements will be logged automatically as you operate."
          />
        ) : (
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Material</th>
                  <th>Movement</th>
                  <th className="text-right">Qty</th>
                  <th className="text-right">Available after</th>
                  <th>Reference</th>
                </tr>
              </thead>
              <tbody>
                {movements.map((movement) => (
                  <tr key={movement.id}>
                    <td className="whitespace-nowrap text-xs">
                      {formatDateTime(movement.created_at)}
                    </td>
                    <td className="font-medium text-charcoal-900">{movement.product_name}</td>
                    <td>
                      <Badge
                        variant={
                          movement.movement_type === 'Dispatch'
                            ? 'warning'
                            : movement.movement_type === 'Return'
                            ? 'success'
                            : movement.movement_type === 'Damage' || movement.movement_type === 'Missing'
                            ? 'danger'
                            : 'info'
                        }
                      >
                        {movement.movement_type}
                      </Badge>
                    </td>
                    <td className="text-right font-medium tabular-nums">
                      {movement.movement_type === 'Dispatch' ? '−' : '+'}
                      {formatNumber(movement.quantity)}
                    </td>
                    <td className="text-right tabular-nums">
                      {formatNumber(movement.available_after)}
                    </td>
                    <td className="text-xs text-charcoal-500">
                      {movement.reference_number || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      <Modal
        open={formOpen}
        onClose={() => !saving && setFormOpen(false)}
        title={editing ? 'Edit material' : 'Add a new material'}
        subtitle={
          editing
            ? 'Quantity changes are recorded as stock adjustments.'
            : 'Create a stock item and set its daily rental rate.'
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="material-form" loading={saving}>
              {editing ? 'Save changes' : 'Add material'}
            </Button>
          </>
        }
      >
        <form id="material-form" onSubmit={submitForm} className="space-y-4" noValidate>
          {formError && <Alert>{formError}</Alert>}
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Material name"
              name="name"
              placeholder="e.g. H Frame"
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              error={formErrors.name}
              required
            />
            <TextField
              label="Product ID"
              name="product_code"
              placeholder="Auto-generated if left blank"
              value={form.product_code}
              onChange={(event) =>
                setForm({ ...form, product_code: event.target.value.toUpperCase() })
              }
              hint="Optional custom code, e.g. HFR-001."
            />
            <TextField
              label="Category"
              name="category"
              placeholder="e.g. Frames"
              list="inventory-categories"
              value={form.category}
              onChange={(event) => setForm({ ...form, category: event.target.value })}
              error={formErrors.category}
              required
            />
            <TextField
              label="Unit"
              name="unit"
              placeholder="Pieces"
              list="inventory-units"
              value={form.unit}
              onChange={(event) => setForm({ ...form, unit: event.target.value })}
              error={formErrors.unit}
              required
            />
            <TextField
              label="Total quantity"
              name="total_quantity"
              type="number"
              min="0.01"
              step="0.01"
              value={form.total_quantity}
              onChange={(event) =>
                setForm({ ...form, total_quantity: event.target.value })
              }
              error={formErrors.total_quantity}
              hint="Physical stock owned."
              required
            />
            <TextField
              label="Daily rental rate (₹)"
              name="rental_rate"
              type="number"
              min="0"
              step="0.01"
              value={form.rental_rate}
              onChange={(event) => setForm({ ...form, rental_rate: event.target.value })}
              error={formErrors.rental_rate}
              hint="Used as the starting rate on rental orders."
              required
            />
          </div>
          <TextAreaField
            label="Description"
            name="description"
            placeholder="Optional notes about condition, size or specification…"
            value={form.description}
            onChange={(event) => setForm({ ...form, description: event.target.value })}
          />
          <datalist id="inventory-categories">
            {categories.map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>
          <datalist id="inventory-units">
            <option value="Pieces" />
            <option value="Sets" />
            <option value="Units" />
            <option value="Nos" />
            <option value="Metres" />
          </datalist>
        </form>
      </Modal>

      <Modal
        open={Boolean(adjustTarget)}
        onClose={() => !adjusting && setAdjustTarget(null)}
        title="Adjust stock"
        subtitle={
          adjustTarget
            ? `${adjustTarget.name} · ${formatNumber(adjustTarget.available_quantity)} available · ${formatNumber(adjustTarget.damaged_quantity)} damaged`
            : ''
        }
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setAdjustTarget(null)}
              disabled={adjusting}
            >
              Cancel
            </Button>
            <Button type="submit" form="adjustment-form" loading={adjusting}>
              Apply adjustment
            </Button>
          </>
        }
      >
        <form id="adjustment-form" onSubmit={submitAdjustment} className="space-y-4">
          {adjustError && <Alert>{adjustError}</Alert>}
          <SelectField
            label="Adjustment type"
            value={adjustForm.action}
            onChange={(event) =>
              setAdjustForm({ ...adjustForm, action: event.target.value })
            }
          >
            {Object.entries(adjustmentLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </SelectField>
          <TextField
            label="Quantity"
            type="number"
            min="0.01"
            step="0.01"
            value={adjustForm.quantity}
            onChange={(event) =>
              setAdjustForm({ ...adjustForm, quantity: event.target.value })
            }
            required
            hint={
              adjustForm.action === 'add_stock'
                ? 'This increases both total and available stock.'
                : `Maximum ${formatNumber(adjustTarget?.damaged_quantity || 0)} damaged unit(s) available.`
            }
          />
          <TextAreaField
            label="Notes"
            placeholder="Reason or remarks for this adjustment…"
            value={adjustForm.notes}
            onChange={(event) =>
              setAdjustForm({ ...adjustForm, notes: event.target.value })
            }
          />
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Delete material?"
        message={
          deleteTarget
            ? `Remove "${deleteTarget.name}" from inventory? Materials with rental or dispatch history cannot be deleted.`
            : ''
        }
        confirmLabel="Delete material"
      />
    </div>
  )
}