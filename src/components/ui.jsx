import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { cn, statusStyles, paymentTypeStyles, invoiceStatusStyles } from '../utils/format'
import { Icon } from './Icons'

export function Spinner({ size = 18, className = '' }) {
  return (
    <span
      className={cn(
        'inline-block animate-spin rounded-full border-2 border-current border-t-transparent',
        className,
      )}
      style={{ width: size, height: size }}
      aria-label="Loading"
    />
  )
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  loading = false,
  icon,
  type = 'button',
  ...props
}) {
  const variants = {
    primary: 'btn-primary',
    secondary: 'btn-secondary',
    danger: 'btn-danger',
    ghost: 'btn-ghost',
  }
  return (
    <button
      type={type}
      className={cn('btn', variants[variant], size === 'sm' && 'btn-sm', size === 'lg' && 'btn-lg', className)}
      disabled={loading || props.disabled}
      {...props}
    >
      {loading ? <Spinner size={15} /> : icon ? <Icon name={icon} size={16} /> : null}
      {children}
    </button>
  )
}

export function IconButton({ icon, label, className = '', ...props }) {
  return (
    <button
      type="button"
      className={cn('btn-icon', className)}
      aria-label={label}
      title={label}
      {...props}
    >
      <Icon name={icon} size={18} />
    </button>
  )
}

export function PageHeader({ title, subtitle, actions, eyebrow }) {
  return (
    <div className="page-header">
      {eyebrow && <p className="page-eyebrow">{eyebrow}</p>}
      <h1 className="page-title">{title}</h1>
      {subtitle && <p className="page-subtitle">{subtitle}</p>}
      {actions && <div className="mt-4 flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'Search…',
  className = '',
}) {
  return (
    <div className={cn('relative w-full', className)}>
      <Icon
        name="search"
        size={16}
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-charcoal-400"
      />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="input pl-10"
      />
    </div>
  )
}

export function Field({ label, htmlFor, error, hint, required, children, className }) {
  return (
    <div className={className}>
      {label && (
        <label className="label" htmlFor={htmlFor}>
          {label}
          {required && <span className="ml-0.5 text-red-500" aria-hidden="true">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="field-error">{error}</p>
      ) : hint ? (
        <p className="field-hint">{hint}</p>
      ) : null}
    </div>
  )
}

export function TextField({
  label,
  error,
  hint,
  required,
  className,
  inputClassName,
  id,
  ...props
}) {
  const inputId = id || props.name
  return (
    <Field
      label={label}
      htmlFor={inputId}
      error={error}
      hint={hint}
      required={required}
      className={className}
    >
      <input
        id={inputId}
        className={cn('input', error && 'input-error', inputClassName)}
        {...props}
      />
    </Field>
  )
}

export function SelectField({
  label,
  error,
  hint,
  required,
  className,
  children,
  id,
  ...props
}) {
  const inputId = id || props.name
  return (
    <Field
      label={label}
      htmlFor={inputId}
      error={error}
      hint={hint}
      required={required}
      className={className}
    >
      <select
        id={inputId}
        className={cn('select', error && 'input-error')}
        {...props}
      >
        {children}
      </select>
    </Field>
  )
}

export function TextAreaField({
  label,
  error,
  hint,
  required,
  className,
  id,
  ...props
}) {
  const inputId = id || props.name
  return (
    <Field
      label={label}
      htmlFor={inputId}
      error={error}
      hint={hint}
      required={required}
      className={className}
    >
      <textarea
        id={inputId}
        className={cn('textarea', error && 'input-error')}
        {...props}
      />
    </Field>
  )
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  size = 'md',
}) {
  useEffect(() => {
    if (!open) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') onClose?.()
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [open, onClose])

  if (!open) return null

  const widths = {
    sm: 'max-w-md',
    md: 'max-w-2xl',
    lg: 'max-w-4xl',
    xl: 'max-w-6xl',
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close dialog"
        className="fixed inset-0 bg-black/30"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className={cn(
          'relative z-10 w-full overflow-hidden bg-white rounded-card-lg shadow-xl border border-charcoal-200 animate-fade-in',
          widths[size],
        )}
        style={{ maxHeight: '90vh' }}
      >
        <div className="modal-header">
          <div>
            <h2 id="modal-title" className="modal-title">
              {title}
            </h2>
            {subtitle && <p className="modal-subtitle">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-icon shrink-0"
            aria-label="Close"
          >
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && (
          <div className="modal-footer">{footer}</div>
        )}
      </div>
    </div>,
    document.body,
  )
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = 'Are you sure?',
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  loading = false,
  danger = true,
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            onClick={onConfirm}
            loading={loading}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex gap-3.5">
        <div
          className={cn(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-card',
            danger ? 'bg-red-100 text-red-600' : 'bg-blue-100 text-blue-600',
          )}
        >
          <Icon name={danger ? 'alert' : 'info'} size={20} />
        </div>
        <p className="pt-1 text-sm leading-relaxed text-charcoal-600">{message}</p>
      </div>
    </Modal>
  )
}

export function StatusBadge({ status, className = '' }) {
  const style = statusStyles[status] || 'badge-neutral'
  return (
    <span className={cn('status-badge', style, className)}>
      <span className="status-dot" />
      {status}
    </span>
  )
}

export function Badge({ children, className = '', variant = 'neutral' }) {
  const variants = {
    success: 'badge-success',
    warning: 'badge-warning',
    danger: 'badge-danger',
    info: 'badge-info',
    neutral: 'badge-neutral',
  }
  return <span className={cn('badge', variants[variant], className)}>{children}</span>
}

export function StatCard({ title, value, helper, icon, iconBg = 'blue', footer }) {
  const iconBgs = {
    blue: 'bg-blue-100 text-blue-600',
    green: 'bg-green-100 text-green-600',
    amber: 'bg-amber-100 text-amber-600',
    red: 'bg-red-100 text-red-600',
    charcoal: 'bg-charcoal-100 text-charcoal-600',
  }
  return (
    <div className="kpi-card relative">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="kpi-label">{title}</p>
          <p className="kpi-value truncate">{value}</p>
          {helper && <p className="mt-1 text-xs text-charcoal-500">{helper}</p>}
          {footer}
        </div>
        <span className={cn('kpi-icon', iconBgs[iconBg] || iconBgs.blue)}>
          <Icon name={icon || 'box'} size={20} />
        </span>
      </div>
    </div>
  )
}

export function EmptyState({ icon = 'box', title, message, action, compact = false }) {
  return (
    <div className={cn('empty-state', compact && 'py-8')}>
      <Icon name={icon} size={32} className="empty-state-icon" />
      <h3 className="empty-state-title">{title}</h3>
      {message && <p className="empty-state-message">{message}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function TableLoading({ colSpan = 6, message = 'Loading…' }) {
  return (
    <tr>
      <td colSpan={colSpan}>
        <div className="flex items-center justify-center gap-3 py-10 text-sm text-charcoal-500">
          <Spinner size={18} className="text-blue-600" />
          {message}
        </div>
      </td>
    </tr>
  )
}

export function PageLoader({ label = 'Loading…' }) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="flex flex-col items-center gap-3 text-charcoal-500">
        <Spinner size={28} className="text-blue-600" />
        <p className="text-sm font-medium">{label}</p>
      </div>
    </div>
  )
}

export function Alert({ children, tone = 'error', title }) {
  const tones = {
    error: 'border-red-200 bg-red-50 text-red-700',
    warning: 'border-amber-200 bg-amber-50 text-amber-700',
    info: 'border-blue-200 bg-blue-50 text-blue-700',
    success: 'border-green-200 bg-green-50 text-green-700',
  }
  return (
    <div className={cn('rounded-card border p-4 text-sm', tones[tone])}>
      {title && <p className="mb-2 font-semibold">{title}</p>}
      <div className="whitespace-pre-line leading-relaxed">{children}</div>
    </div>
  )
}

export function InfoTile({ label, value, className = '' }) {
  return (
    <div className={cn('info-tile', className)}>
      <p className="info-label">{label}</p>
      <div className="info-value">{value}</div>
    </div>
  )
}

export function SectionCard({ title, subtitle, action, children, className = '' }) {
  return (
    <section className={cn('section-card', className)}>
      {(title || action) && (
        <div className="section-header">
          <div>
            {title && <h2 className="section-title">{title}</h2>}
            {subtitle && <p className="section-subtitle">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      <div className="section-body">{children}</div>
    </section>
  )
}

export function Divider() {
  return <hr className="divider" />
}

export function Dropdown({ open, anchorRef, children, align = 'right' }) {
  if (!open) return null
  return (
    <div
      className={cn('dropdown', align === 'right' ? 'right-0' : 'left-0')}
      role="menu"
    >
      {children}
    </div>
  )
}

export function DropdownItem({ children, onClick, danger = false, icon, ...props }) {
  return (
    <button
      type="button"
      role="menuitem"
      className={cn('dropdown-item', danger && 'text-red-600 hover:bg-red-50')}
      onClick={onClick}
      {...props}
    >
      {icon && <Icon name={icon} size={16} />}
      {children}
    </button>
  )
}

export function DropdownDivider() {
  return <hr className="dropdown-divider" />
}

export function Tabs({ value, onChange, children, className = '' }) {
  return (
    <div className={cn('tabs', className)} role="tablist">
      {React.Children.map(children, (child) => {
        if (!React.isValidElement(child)) return child
        const isActive = child.props.value === value
        return React.cloneElement(child, {
          isActive,
          onClick: () => onChange(child.props.value),
        })
      })}
    </div>
  )
}

export function Tab({ value, children, isActive, onClick, className = '' }) {
  return (
    <button
      role="tab"
      aria-selected={isActive}
      type="button"
      className={cn('tab', isActive && 'tab-active', className)}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

export function Tooltip({ content, children, position = 'top' }) {
  return (
    <div className="relative inline-flex" data-tooltip={content}>
      {children}
    </div>
  )
}

import React from 'react'