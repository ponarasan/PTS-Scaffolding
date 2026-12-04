import { formatCurrency, formatNumber, toNumber } from '../utils/format'

export function BarChart({
  data = [],
  valueKey = 'amount',
  labelKey = 'label',
  currency = true,
  height = 200,
  color = '#2563eb',
}) {
  const values = data.map((item) => toNumber(item[valueKey]))
  const max = Math.max(...values, 1)
  return (
    <div>
      <div
        className="relative flex items-end gap-2 border-b border-charcoal-200 sm:gap-3"
        style={{ height }}
      >
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
          {[0, 1, 2, 3].map((line) => (
            <span key={line} className="block border-t border-dashed border-charcoal-100" />
          ))}
        </div>
        {data.map((item, index) => {
          const value = toNumber(item[valueKey])
          const pct = Math.max((value / max) * 100, value > 0 ? 4 : 1.5)
          return (
            <div
              key={item[labelKey] || index}
              className="group relative z-10 flex h-full flex-1 flex-col items-center justify-end gap-2"
            >
              <div className="pointer-events-none absolute -top-6 rounded-md bg-charcoal-900 px-2 py-0.5 text-[10px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">
                {currency ? formatCurrency(value) : formatNumber(value)}
              </div>
              <div
                className="w-full max-w-[40px] rounded-t-sm transition-opacity duration-150 group-hover:opacity-80"
                style={{
                  height: `${pct}%`,
                  backgroundColor: color,
                  minHeight: value > 0 ? 4 : 2,
                }}
              />
            </div>
          )
        })}
      </div>
      <div className="mt-3 flex gap-2 sm:gap-3">
        {data.map((item, index) => (
          <div
            key={item[labelKey] || index}
            className="flex-1 truncate text-center text-[10px] font-medium uppercase tracking-wider text-charcoal-400"
          >
            {String(item[labelKey] || '').split(' ')[0]}
          </div>
        ))}
      </div>
    </div>
  )
}

export function DonutChart({ data = [], size = 160, thickness = 12, centerLabel = 'Total' }) {
  const total = data.reduce((sum, item) => sum + Math.max(toNumber(item.value), 0), 0)
  const radius = (size - thickness) / 2
  const circumference = 2 * Math.PI * radius
  let offset = 0

  return (
    <div className="relative shrink-0 flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90 transform">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#e5e5e5"
          strokeWidth={thickness}
        />
        {total > 0 &&
          data.map((item) => {
            const value = Math.max(toNumber(item.value), 0)
            const portion = value / total
            const dash = Math.max(portion * circumference - 2, 0)
            const currentOffset = offset
            offset += portion * circumference
            return (
              <circle
                key={item.label}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={item.color || '#2563eb'}
                strokeWidth={thickness}
                strokeDasharray={`${dash} ${circumference - dash}`}
                strokeDashoffset={-currentOffset}
                strokeLinecap="round"
              />
            )
          })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-charcoal-400">
          {centerLabel}
        </p>
        <p className="font-semibold text-2xl text-charcoal-900 tabular-nums">{formatNumber(total)}</p>
      </div>
    </div>
  )
}

export function HorizontalBars({ data = [], max: suppliedMax }) {
  const max = suppliedMax || Math.max(...data.map((item) => toNumber(item.count)), 1)
  return (
    <div className="space-y-3">
      {data.map((item) => {
        const value = toNumber(item.count)
        const pct = Math.max((value / max) * 100, value > 0 ? 5 : 0)
        return (
          <div key={item.status || item.label}>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-charcoal-600">
                {item.status || item.label}
              </span>
              <span className="text-xs font-semibold tabular-nums text-charcoal-900">{value}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-charcoal-100">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${pct}%`, backgroundColor: item.color || '#2563eb' }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function LineChart({
  data = [],
  valueKey = 'amount',
  labelKey = 'label',
  color = '#2563eb',
  height = 200,
}) {
  const values = data.map((item) => toNumber(item[valueKey]))
  const max = Math.max(...values, 1)
  const min = Math.min(...values, 0)
  const range = max - min || 1

  const points = data.map((item, index) => {
    const value = toNumber(item[valueKey])
    const x = (index / (data.length - 1 || 1)) * 100
    const y = 100 - ((value - min) / range) * 100
    return { x, y, value, label: item[labelKey] }
  })

  const pathData = points.map((p, i) => {
    if (i === 0) return `M${p.x},${p.y}`
    const prev = points[i - 1]
    const cpX = (prev.x + p.x) / 2
    return `C${cpX},${prev.y} ${cpX},${p.y} ${p.x},${p.y}`
  }).join(' ')

  return (
    <div className="relative" style={{ height }}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full">
        <defs>
          <linearGradient id="lineGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.15" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d={`M${points[0]?.x || 0},100 L${pathData} L100,100 Z`}
          fill="url(#lineGradient)"
        />
        <path
          d={`M${points[0]?.x || 0},${points[0]?.y || 100} ${pathData}`}
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {points.map((p) => (
          <circle
            key={p.label}
            cx={p.x}
            cy={p.y}
            r="3"
            fill="white"
            stroke={color}
            strokeWidth="2"
            className="opacity-0 transition-opacity group-hover:opacity-100"
          />
        ))}
      </svg>
      <div className="absolute inset-0 flex items-end justify-between px-2 pb-2 pointer-events-none">
        {points.map((p) => (
          <div
            key={p.label}
            className="flex-1 text-center"
            style={{ left: `${p.x}%`, transform: 'translateX(-50%)' }}
          >
            <span className="text-[9px] text-charcoal-400">{String(p.label).split(' ')[0]}</span>
          </div>
        ))}
      </div>
    </div>
  )
}