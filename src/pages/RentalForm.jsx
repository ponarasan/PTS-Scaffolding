import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useToast } from '../context/ToastContext'
import { customersApi, productsApi, rentalsApi, sitesApi } from '../services/endpoints'
import {
  addDaysInput,
  buildRateForCycle,
  formatCurrency,
  formatNumber,
  getErrorMessage,
  toNumber,
  todayInput,
} from '../utils/format'
import { Icon } from '../components/Icons'
import {
  Alert,
  Button,
  PageHeader,
  PageLoader,
  SectionCard,
  SelectField,
  TextAreaField,
  TextField,
} from '../components/ui'

const methods = ['Cash', 'UPI', 'Bank Transfer', 'Cheque']

function newItem(products, cycle) {
  const product = products[0]
  return {
    _key: crypto.randomUUID(),
    product_id: product ? String(product.id) : '',
    quantity: 1,
    rental_rate: product ? buildRateForCycle(product.rental_rate, cycle) : '',
  }
}

function monthlyUnits(start, end) {
  if (!start || !end) return 1
  const startDate = new Date(`${start}T00:00:00`)
  const endDate = new Date(`${end}T00:00:00`)
  const days = Math.max(0, Math.round((endDate - startDate) / 86400000))
  return Math.max(1, Math.ceil(days / 30))
}

function blankForm() {
  return {
    customer_id: '',
    site_id: '',
    site_name: '',
    site_address: '',
    start_date: todayInput(),
    expected_return_date: addDaysInput(7),
    billing_cycle: 'Monthly',
    total_square_feet: '',
    rate_per_sqft: 7,
    security_deposit: 0,
    advance_payment: 0,
    advance_method: 'Cash',
    notes: '',
    items: [],
  }
}

export default function RentalForm() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const { success, error: showError } = useToast()

  const [customers, setCustomers] = useState([])
  const [sites, setSites] = useState([])
  const [products, setProducts] = useState([])
  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [form, setForm] = useState(blankForm())
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    const load = async () => {
      setLoading(true)
      setLoadError('')
      try {
        const [customerRes, siteRes, productRes] = await Promise.all([
          customersApi.list(),
          sitesApi.list(),
          productsApi.list(),
        ])
        if (!active) return
        setCustomers(customerRes.data)
        setSites(siteRes.data)
        setProducts(productRes.data)

        if (isEdit) {
          const { data } = await rentalsApi.get(id)
          if (!active) return
          setOrder(data)
          if (!data.can_edit) {
            setLoadError(
              'This rental order can no longer be edited because it has dispatches or is no longer a draft.',
            )
          }
          setForm({
            customer_id: String(data.customer_id),
            site_id: data.site_id ? String(data.site_id) : '',
            site_name: data.site_name,
            site_address: data.site_address,
            start_date: data.start_date,
            expected_return_date: data.expected_return_date,
            billing_cycle: data.billing_cycle,
            total_square_feet: data.total_square_feet,
            rate_per_sqft: data.rate_per_sqft,
            security_deposit: data.security_deposit,
            advance_payment: 0,
            advance_method: 'Cash',
            notes: data.notes || '',
            items: data.items.map((item) => ({
              _key: crypto.randomUUID(),
              product_id: String(item.product_id),
              quantity: item.quantity,
              rental_rate: item.rental_rate,
            })),
          })
        } else {
          setForm((current) => ({
            ...current,
            customer_id: customerRes.data[0] ? String(customerRes.data[0].id) : '',
            items: productRes.data.length
              ? [newItem(productRes.data, current.billing_cycle)]
              : [],
          }))
        }
      } catch (error) {
        if (active) setLoadError(getErrorMessage(error))
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [id, isEdit])

  const customerSites = useMemo(
    () => sites.filter((site) => String(site.customer_id) === String(form.customer_id)),
    [sites, form.customer_id],
  )

  const selectedSite = customerSites.find((site) => String(site.id) === form.site_id)
  const selectedCustomer = customers.find(
    (customer) => String(customer.id) === String(form.customer_id),
  )

  const estimatedAmount = useMemo(() => {
    const units = monthlyUnits(form.start_date, form.expected_return_date)
    return toNumber(form.total_square_feet) * toNumber(form.rate_per_sqft) * units
  }, [form.total_square_feet, form.rate_per_sqft, form.start_date, form.expected_return_date])

  const updateField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
    setFormError('')
  }

  const changeCustomer = (event) => {
    updateField('customer_id', event.target.value)
    updateField('site_id', '')
    updateField('site_name', '')
    updateField('site_address', '')
  }

  const changeSite = (event) => {
    const siteId = event.target.value
    if (!siteId) {
      updateField('site_id', '')
      updateField('site_name', '')
      updateField('site_address', '')
      return
    }
    const site = customerSites.find((item) => String(item.id) === siteId)
    setForm((current) => ({
      ...current,
      site_id: siteId,
      site_name: site?.name || '',
      site_address: site?.address || '',
    }))
    setErrors((current) => ({ ...current, site_id: undefined, site_name: undefined, site_address: undefined }))
  }

  const updateItem = (key, field, value) => {
    setForm((current) => ({
      ...current,
      items: current.items.map((item) => {
        if (item._key !== key) return item
        if (field === 'product_id') {
          const product = products.find((entry) => String(entry.id) === value)
          return {
            ...item,
            product_id: value,
            rental_rate: product
              ? buildRateForCycle(product.rental_rate, current.billing_cycle)
              : item.rental_rate,
          }
        }
        return { ...item, [field]: value }
      }),
    }))
    setErrors((current) => ({ ...current, items: undefined }))
  }

  const addItem = () => {
    setForm((current) => ({
      ...current,
      items: [...current.items, newItem(products, 'Monthly')],
    }))
  }

  const removeItem = (key) => {
    setForm((current) => ({
      ...current,
      items: current.items.filter((item) => item._key !== key),
    }))
  }

  const validate = () => {
    const next = {}
    if (!form.customer_id) next.customer_id = 'Select a customer'
    if (!form.site_name.trim()) next.site_name = 'Site name is required'
    if (!form.site_address.trim()) next.site_address = 'Site address is required'
    if (!form.start_date) next.start_date = 'Start date is required'
    if (!form.expected_return_date) next.expected_return_date = 'Expected return date is required'
    if (
      form.start_date &&
      form.expected_return_date &&
      form.expected_return_date < form.start_date
    ) {
      next.expected_return_date = 'Expected return cannot be before the start date'
    }
    if (form.items.length === 0) next.items = 'Add at least one material'
    form.items.forEach((item, index) => {
      if (!item.product_id) next.items = `Select a material on line ${index + 1}`
      if (!item.quantity || Number(item.quantity) <= 0)
        next.items = `Enter a quantity greater than zero on line ${index + 1}`
    })
    const productIds = form.items.map((item) => item.product_id).filter(Boolean)
    if (new Set(productIds).size !== productIds.length) {
      next.items = 'Each material can only appear once. Remove the duplicate line.'
    }
    if (!form.total_square_feet || Number(form.total_square_feet) <= 0) {
      next.total_square_feet = 'Enter the total square feet for this order'
    }
    if (form.rate_per_sqft === '' || Number(form.rate_per_sqft) <= 0) {
      next.rate_per_sqft = 'Enter a rate per square foot greater than zero'
    }
    if (Number(form.security_deposit) < 0) next.security_deposit = 'Deposit cannot be negative'
    if (Number(form.advance_payment) < 0) next.advance_payment = 'Advance cannot be negative'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const submit = async (event) => {
    event.preventDefault()
    setFormError('')
    if (!validate()) return
    setSaving(true)
    try {
      const payload = {
        customer_id: Number(form.customer_id),
        site_id: form.site_id ? Number(form.site_id) : null,
        site_name: form.site_name.trim(),
        site_address: form.site_address.trim(),
        start_date: form.start_date,
        expected_return_date: form.expected_return_date,
        billing_cycle: 'Monthly',
        total_square_feet: Number(form.total_square_feet),
        rate_per_sqft: Number(form.rate_per_sqft),
        security_deposit: Number(form.security_deposit || 0),
        notes: form.notes.trim() || null,
        items: form.items.map((item) => ({
          product_id: Number(item.product_id),
          quantity: Number(item.quantity),
          rental_rate: Number(item.rental_rate),
        })),
      }
      if (!isEdit) {
        payload.advance_payment = Number(form.advance_payment || 0)
        payload.advance_method = form.advance_method
      }
      const { data } = isEdit
        ? await rentalsApi.update(id, payload)
        : await rentalsApi.create(payload)
      success(isEdit ? 'Rental order updated.' : 'Rental order created.')
      navigate(`/rentals/${data.id}`)
    } catch (error) {
      setFormError(getErrorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="page-shell">
        <PageLoader label="Preparing rental order form…" />
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="page-shell">
        <PageHeader
          title={isEdit ? 'Edit rental order' : 'New rental order'}
          actions={
            <Link to={isEdit ? `/rentals/${id}` : '/rentals'} className="btn btn-secondary">
              <Icon name="arrow-left" size={15} />
              Back
            </Link>
          }
        />
        <Alert title="Unable to edit this rental order">{loadError}</Alert>
        <Button className="mt-4" onClick={() => navigate('/rentals')}>
          Return to rental list
        </Button>
      </div>
    )
  }

  if (customers.length === 0) {
    return (
      <div className="page-shell">
        <PageHeader title="New rental order" />
        <Alert title="A customer is required" tone="warning">
          Add a customer before creating a rental order.
        </Alert>
        <Link to="/customers" className="btn btn-primary mt-4">
          Add a customer
        </Link>
      </div>
    )
  }

  if (products.length === 0) {
    return (
      <div className="page-shell">
        <PageHeader title="New rental order" />
        <Alert title="Inventory is empty" tone="warning">
          Add scaffolding materials before creating a rental order.
        </Alert>
        <Link to="/inventory" className="btn btn-primary mt-4">
          Add inventory
        </Link>
      </div>
    )
  }

  return (
    <div className="page-shell">
      <div className="mb-4">
        <Link
          to={isEdit ? `/rentals/${id}` : '/rentals'}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-charcoal-500 hover:text-charcoal-900"
        >
          <Icon name="arrow-left" size={14} />
          {isEdit ? 'Back to rental order' : 'Back to rentals'}
        </Link>
      </div>

      <PageHeader
        eyebrow={isEdit ? order?.order_number : 'Draft rental'}
        title={isEdit ? 'Edit rental order' : 'Create a rental order'}
        subtitle={
          isEdit
            ? 'Update the planned order before materials are dispatched. Advance payments are managed in the payment ledger.'
            : 'Plan materials for a customer site. Stock is not reduced until you record a dispatch.'
        }
      />

      <form onSubmit={submit} noValidate>
        {formError && (
          <div className="mb-5">
            <Alert>{formError}</Alert>
          </div>
        )}

        <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
          <div className="space-y-5">
            <SectionCard title="Customer & site" subtitle="Where the materials will be delivered">
              <div className="section-body grid gap-4 sm:grid-cols-2">
                <SelectField
                  label="Customer"
                  value={form.customer_id}
                  onChange={changeCustomer}
                  error={errors.customer_id}
                  required
                >
                  {customers.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.name}
                      {customer.company_name ? ` · ${customer.company_name}` : ''}
                    </option>
                  ))}
                </SelectField>
                <SelectField
                  label="Saved site"
                  value={form.site_id}
                  onChange={changeSite}
                  disabled={!form.customer_id}
                  hint="Choose a saved site or enter a custom one below."
                >
                  <option value="">Custom / new site</option>
                  {customerSites.map((site) => (
                    <option key={site.id} value={site.id}>
                      {site.name}
                    </option>
                  ))}
                </SelectField>
                <TextField
                  label="Construction site name"
                  value={form.site_name}
                  onChange={(event) => updateField('site_name', event.target.value)}
                  error={errors.site_name}
                  disabled={Boolean(selectedSite)}
                  required
                />
                <TextField
                  label="Customer phone"
                  value={selectedCustomer?.phone || ''}
                  disabled
                  hint="Contact number on record"
                />
                <TextAreaField
                  label="Site address"
                  value={form.site_address}
                  onChange={(event) => updateField('site_address', event.target.value)}
                  error={errors.site_address}
                  disabled={Boolean(selectedSite)}
                  className="sm:col-span-2"
                  required
                />
              </div>
            </SectionCard>

            <SectionCard
              title="Rental period & area"
              subtitle="Rent is calculated monthly from the total square feet"
            >
              <div className="section-body grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <TextField
                  label="Rental start date"
                  type="date"
                  value={form.start_date}
                  onChange={(event) => updateField('start_date', event.target.value)}
                  error={errors.start_date}
                  required
                />
                <TextField
                  label="Expected return date"
                  type="date"
                  min={form.start_date}
                  value={form.expected_return_date}
                  onChange={(event) => updateField('expected_return_date', event.target.value)}
                  error={errors.expected_return_date}
                  required
                />
                <div className="rounded-card border border-charcoal-200 bg-charcoal-50/60 px-3.5 py-2.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-charcoal-400">
                    Billing basis
                  </p>
                  <p className="mt-1 text-sm font-semibold text-charcoal-900">Monthly</p>
                  <p className="text-[11px] text-charcoal-500">
                    Every started 30-day month is charged.
                  </p>
                </div>
                <TextField
                  label="Total square feet"
                  name="total_square_feet"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={form.total_square_feet}
                  onChange={(event) => updateField('total_square_feet', event.target.value)}
                  error={errors.total_square_feet}
                  hint="Area covered at the customer site"
                  required
                />
                <TextField
                  label="Rate per sq ft (₹ / month)"
                  name="rate_per_sqft"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={form.rate_per_sqft}
                  onChange={(event) => updateField('rate_per_sqft', event.target.value)}
                  error={errors.rate_per_sqft}
                  hint="Default ₹7 per square foot per month"
                  required
                />
                <TextField
                  label="Security deposit (₹)"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.security_deposit}
                  onChange={(event) => updateField('security_deposit', event.target.value)}
                  error={errors.security_deposit}
                />
              </div>
              <div className="border-t border-charcoal-100 px-5 py-3 text-xs text-charcoal-500 sm:px-6">
                <Icon name="info" size={13} className="mr-1 inline text-charcoal-400" />
                Rent = total square feet × rate per sq ft × started months. Billing starts on
                the first dispatch and continues until all dispatched materials are returned.
              </div>
            </SectionCard>

            <SectionCard
              title="Materials"
              subtitle="Quantities track stock. Rent is calculated from the total square feet above."
              action={
                <Button variant="secondary" size="sm" icon="plus" onClick={addItem}>
                  Add material
                </Button>
              }
            >
              <div className="section-body space-y-4">
                {errors.items && <Alert tone="warning">{errors.items}</Alert>}
                {form.items.length === 0 && (
                  <p className="rounded-card border border-dashed border-charcoal-300 py-8 text-center text-sm text-charcoal-500">
                    No materials added. Add at least one material to continue.
                  </p>
                )}
                {form.items.map((item, index) => {
                  const product = products.find((entry) => String(entry.id) === item.product_id)
                  const available = toNumber(product?.available_quantity)
                  const chosenElsewhere = form.items
                    .filter((entry) => entry._key !== item._key)
                    .map((entry) => entry.product_id)
                  return (
                    <div
                      key={item._key}
                      className="rounded-card border border-charcoal-200 bg-charcoal-50/50 p-4"
                    >
                      <div className="mb-3 flex items-center justify-between">
                        <p className="text-xs font-semibold uppercase tracking-wider text-charcoal-500">
                          Material {index + 1}
                        </p>
                        <button
                          type="button"
                          onClick={() => removeItem(item._key)}
                          className="inline-flex items-center gap-1 rounded-md p-1 text-xs font-semibold text-red-500 hover:bg-red-50 hover:text-red-700"
                        >
                          <Icon name="trash" size={13} />
                          Remove
                        </button>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-[1.6fr_0.8fr]">
                        <div>
                          <label className="label">Material</label>
                          <select
                            className="select"
                            value={item.product_id}
                            onChange={(event) =>
                              updateItem(item._key, 'product_id', event.target.value)
                            }
                          >
                            <option value="">Select material</option>
                            {products.map((entry) => (
                              <option
                                key={entry.id}
                                value={entry.id}
                                disabled={chosenElsewhere.includes(String(entry.id))}
                              >
                                {entry.name} ({entry.unit})
                              </option>
                            ))}
                          </select>
                          {product && (
                            <p className="mt-1 text-[11px] text-charcoal-500">
                              {formatNumber(available)} {product.unit} available in stock
                            </p>
                          )}
                        </div>
                        <TextField
                          label={`Quantity (${product?.unit || 'units'})`}
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={item.quantity}
                          onChange={(event) =>
                            updateItem(item._key, 'quantity', event.target.value)
                          }
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </SectionCard>

            <SectionCard title="Rental notes" subtitle="Optional internal notes for the order">
              <div className="section-body">
                <TextAreaField
                  label="Notes"
                  placeholder="Special instructions, site requirements or remarks…"
                  value={form.notes}
                  onChange={(event) => updateField('notes', event.target.value)}
                />
              </div>
            </SectionCard>
          </div>

          <div className="space-y-5">
            <div className="card sticky top-[84px] overflow-hidden">
              <div className="px-5 py-5 text-white bg-charcoal-900">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-charcoal-400">
                  {isEdit ? 'Order estimate' : 'New rental order'}
                </p>
                <p className="mt-2 text-2xl font-semibold">
                  {formatCurrency(estimatedAmount)}
                </p>
                <p className="mt-1 text-xs text-charcoal-400">
                  Planned rental, excluding security deposit
                </p>
              </div>
              <div className="space-y-3 px-5 py-4 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="text-charcoal-500">Customer</span>
                  <span className="text-right font-medium text-charcoal-900">
                    {selectedCustomer?.name || 'Not selected'}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-charcoal-500">Site</span>
                  <span className="max-w-[185px] truncate text-right font-medium text-charcoal-900">
                    {form.site_name || 'Not set'}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-charcoal-500">Rental area</span>
                  <span className="font-medium text-charcoal-900">
                    {formatNumber(form.total_square_feet)} sq ft
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-charcoal-500">Area rate</span>
                  <span className="text-right font-medium text-charcoal-900">
                    {formatCurrency(form.rate_per_sqft)}
                    <span className="block text-[11px] font-normal text-charcoal-400">
                      per sq ft / month
                    </span>
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-charcoal-500">Billing</span>
                  <span className="text-right font-medium text-charcoal-900">
                    Monthly
                    <span className="block text-[11px] font-normal text-charcoal-400">
                      {monthlyUnits(form.start_date, form.expected_return_date)} month(s) planned
                    </span>
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-charcoal-500">Materials</span>
                  <span className="font-medium text-charcoal-900">{form.items.length} line(s)</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-charcoal-500">Security deposit</span>
                  <span className="font-medium text-charcoal-900">
                    {formatCurrency(form.security_deposit)}
                  </span>
                </div>
                {!isEdit && Number(form.advance_payment) > 0 && (
                  <div className="flex justify-between gap-3 text-green-600">
                    <span>Advance received</span>
                    <span className="font-semibold">
                      − {formatCurrency(form.advance_payment)}
                    </span>
                  </div>
                )}
              </div>

              {!isEdit && (
                <div className="border-t border-charcoal-100 px-5 py-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <TextField
                      label="Advance payment (₹)"
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.advance_payment}
                      onChange={(event) => updateField('advance_payment', event.target.value)}
                      error={errors.advance_payment}
                    />
                    <SelectField
                      label="Payment method"
                      value={form.advance_method}
                      onChange={(event) => updateField('advance_method', event.target.value)}
                    >
                      {methods.map((method) => (
                        <option key={method} value={method}>
                          {method}
                        </option>
                      ))}
                    </SelectField>
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-charcoal-400">
                    Advance is recorded as a receipt immediately. Deposits remain separate
                    from rental income.
                  </p>
                </div>
              )}

              <div className="border-t border-charcoal-100 p-4">
                <Button
                  type="submit"
                  className="w-full"
                  loading={saving}
                  disabled={form.items.length === 0}
                >
                  {isEdit ? 'Save rental order' : 'Create rental order'}
                </Button>
                <Link
                  to={isEdit ? `/rentals/${id}` : '/rentals'}
                  className="btn btn-ghost mt-2 w-full"
                >
                  Cancel
                </Link>
              </div>
            </div>
          </div>
        </div>
      </form>
    </div>
  )
}