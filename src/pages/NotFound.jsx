import { Link } from 'react-router-dom'
import { Icon } from '../components/Icons'

export default function NotFound() {
  return (
    <div className="page-shell flex min-h-[70vh] items-center justify-center">
      <div className="max-w-lg text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-card bg-charcoal-100 text-charcoal-600">
          <Icon name="search" size={28} />
        </div>
        <p className="mt-6 text-xs font-semibold uppercase tracking-wider text-blue-600">
          Error 404
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-charcoal-900">
          Page not found
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-charcoal-500">
          The page you were looking for could not be found. It may have been moved or
          the link may be incorrect.
        </p>
        <Link to="/" className="btn btn-primary mt-6">
          <Icon name="arrow-left" size={16} />
          Back to dashboard
        </Link>
      </div>
    </div>
  )
}