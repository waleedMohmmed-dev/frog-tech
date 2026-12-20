'use client'

// Lightweight SVG charts — no external chart dependency.
// All charts render real data passed in; empty states handled by callers.

const SERIES_COLORS = ['#08808c', '#0e7490', '#d97706', '#7c3aed', '#e11d48', '#65a30d']

export function seriesColor(i: number): string {
  return SERIES_COLORS[i % SERIES_COLORS.length]
}

// ---------- Trend (multi-line) chart ----------

interface TrendPoint {
  label: string
  values: { currency: string; value: number }[] // major units
}

export function TrendChart({
  points,
  currencies,
  height = 200,
}: {
  points: TrendPoint[]
  currencies: string[]
  height?: number
}) {
  const W = 600
  const H = height
  const PAD = { top: 12, right: 12, bottom: 28, left: 44 }
  const iw = W - PAD.left - PAD.right
  const ih = H - PAD.top - PAD.bottom

  const allValues = points.flatMap((p) => p.values.map((v) => v.value))
  const max = Math.max(...allValues, 1)

  const x = (i: number) => PAD.left + (points.length <= 1 ? iw / 2 : (i / (points.length - 1)) * iw)
  const y = (v: number) => PAD.top + ih - (v / max) * ih

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="رسم بياني">
        {[0, 0.5, 1].map((t) => (
          <g key={t}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={y(max * t)}
              y2={y(max * t)}
              stroke="currentColor"
              className="text-border"
              strokeWidth="1"
            />
            <text
              x={PAD.left - 6}
              y={y(max * t) + 4}
              textAnchor="end"
              className="fill-muted-foreground"
              fontSize="10"
            >
              {formatCompact(max * t)}
            </text>
          </g>
        ))}
        {currencies.map((cur, ci) => {
          const pts = points.map((p, i) => {
            const v = p.values.find((x) => x.currency === cur)?.value ?? 0
            return `${x(i)},${y(v)}`
          })
          const area = `${PAD.left},${PAD.top + ih} ${pts.join(' ')} ${x(points.length - 1)},${PAD.top + ih}`
          return (
            <g key={cur}>
              <polygon points={area} fill={seriesColor(ci)} opacity="0.08" />
              <polyline
                points={pts.join(' ')}
                fill="none"
                stroke={seriesColor(ci)}
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              {points.map((p, i) => {
                const v = p.values.find((x2) => x2.currency === cur)?.value ?? 0
                return (
                  <circle key={i} cx={x(i)} cy={y(v)} r="3" fill={seriesColor(ci)}>
                    <title>{`${p.label} — ${cur}: ${v}`}</title>
                  </circle>
                )
              })}
            </g>
          )
        })}
        {points.map((p, i) =>
          i % Math.ceil(points.length / 8) === 0 || i === points.length - 1 ? (
            <text
              key={i}
              x={x(i)}
              y={H - 8}
              textAnchor="middle"
              className="fill-muted-foreground"
              fontSize="10"
            >
              {p.label}
            </text>
          ) : null,
        )}
      </svg>
      <div className="mt-2 flex flex-wrap gap-4">
        {currencies.map((cur, ci) => (
          <span key={cur} className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
            <span className="size-2.5 rounded-full" style={{ background: seriesColor(ci) }} />
            {cur}
          </span>
        ))}
      </div>
    </div>
  )
}

function formatCompact(n: number): string {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`
  if (n >= 1000) return `${(n / 1000).toFixed(0)}k`
  return n.toFixed(0)
}

// ---------- Grouped bar chart (counts over months) ----------

export function GroupedBars({
  points,
  series,
  height = 200,
}: {
  points: { label: string }[]
  series: { name: string; values: number[]; color?: string }[]
  height?: number
}) {
  const W = 600
  const H = height
  const PAD = { top: 12, right: 12, bottom: 28, left: 36 }
  const iw = W - PAD.left - PAD.right
  const ih = H - PAD.top - PAD.bottom
  const max = Math.max(...series.flatMap((s) => s.values), 1)
  const groupW = iw / Math.max(points.length, 1)
  const barW = Math.min(14, (groupW * 0.7) / Math.max(series.length, 1))

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="رسم بياني">
        {[0, 0.5, 1].map((t) => (
          <g key={t}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={PAD.top + ih - t * ih}
              y2={PAD.top + ih - t * ih}
              stroke="currentColor"
              className="text-border"
            />
            <text
              x={PAD.left - 6}
              y={PAD.top + ih - t * ih + 4}
              textAnchor="end"
              className="fill-muted-foreground"
              fontSize="10"
            >
              {Math.round(max * t)}
            </text>
          </g>
        ))}
        {points.map((p, i) => {
          const gx = PAD.left + i * groupW + groupW / 2
          return (
            <g key={i}>
              {series.map((s, si) => {
                const v = s.values[i] ?? 0
                const bh = (v / max) * ih
                const bx = gx - (barW * series.length) / 2 + si * barW
                return (
                  <rect
                    key={si}
                    x={bx}
                    y={PAD.top + ih - bh}
                    width={Math.max(barW - 2, 2)}
                    height={bh}
                    rx="2"
                    fill={s.color ?? seriesColor(si)}
                  >
                    <title>{`${p.label} — ${s.name}: ${v}`}</title>
                  </rect>
                )
              })}
              {i % Math.ceil(points.length / 8) === 0 || i === points.length - 1 ? (
                <text
                  x={gx}
                  y={H - 8}
                  textAnchor="middle"
                  className="fill-muted-foreground"
                  fontSize="10"
                >
                  {p.label}
                </text>
              ) : null}
            </g>
          )
        })}
      </svg>
      <div className="mt-2 flex flex-wrap gap-4">
        {series.map((s, si) => (
          <span key={s.name} className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
            <span className="size-2.5 rounded-sm" style={{ background: s.color ?? seriesColor(si) }} />
            {s.name}
          </span>
        ))}
      </div>
    </div>
  )
}

// ---------- Donut chart ----------

export function Donut({
  segments,
  size = 160,
}: {
  segments: { label: string; value: number; color: string }[]
  size?: number
}) {
  const total = segments.reduce((a, s) => a + s.value, 0)
  const R = 60
  const C = 2 * Math.PI * R
  let offset = 0
  return (
    <div className="flex flex-wrap items-center gap-5">
      <svg width={size} height={size} viewBox="0 0 160 160" role="img" aria-label="توزيع">
        <circle cx="80" cy="80" r={R} fill="none" stroke="currentColor" className="text-muted" strokeWidth="22" />
        {total > 0 &&
          segments.map((s, i) => {
            const frac = s.value / total
            const dash = frac * C
            const el = (
              <circle
                key={i}
                cx="80"
                cy="80"
                r={R}
                fill="none"
                stroke={s.color}
                strokeWidth="22"
                strokeDasharray={`${dash} ${C - dash}`}
                strokeDashoffset={-offset}
                transform="rotate(-90 80 80)"
              >
                <title>{`${s.label}: ${s.value} (${Math.round(frac * 100)}%)`}</title>
              </circle>
            )
            offset += dash
            return el
          })}
        <text x="80" y="76" textAnchor="middle" className="fill-foreground" fontSize="20" fontWeight="800">
          {total}
        </text>
        <text x="80" y="94" textAnchor="middle" className="fill-muted-foreground" fontSize="10">
          الإجمالي
        </text>
      </svg>
      <ul className="space-y-1.5">
        {segments.map((s, i) => (
          <li key={i} className="flex items-center gap-2 text-xs">
            <span className="size-2.5 rounded-sm" style={{ background: s.color }} />
            <span className="font-bold text-foreground">{s.label}</span>
            <span className="text-muted-foreground">
              {s.value} ({total ? Math.round((s.value / total) * 100) : 0}%)
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

// ---------- Horizontal money bar list ----------

export function MoneyBars({
  items,
  currency,
}: {
  items: { id: string; name: string; amount: number }[]
  currency: string
}) {
  const max = Math.max(...items.map((i) => i.amount), 1)
  if (items.length === 0) {
    return <p className="py-6 text-center text-sm text-muted-foreground">لا توجد بيانات في هذه الفترة.</p>
  }
  return (
    <ul className="space-y-2.5">
      {items.slice(0, 10).map((item) => (
        <li key={item.id}>
          <div className="mb-1 flex items-center justify-between gap-2 text-xs">
            <span className="truncate font-bold text-foreground">{item.name}</span>
            <span className="shrink-0 font-extrabold text-foreground" dir="ltr">
              {new Intl.NumberFormat('ar', { maximumFractionDigits: 2 }).format(item.amount)} {currency}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${(item.amount / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  )
}

// ---------- Simple count bars (status/category) ----------

export function CountBars({
  items,
  colorFor,
}: {
  items: { label: string; count: number }[]
  colorFor?: (label: string, i: number) => string
}) {
  const max = Math.max(...items.map((i) => i.count), 1)
  if (items.every((i) => i.count === 0)) {
    return <p className="py-6 text-center text-sm text-muted-foreground">لا توجد بيانات.</p>
  }
  return (
    <ul className="space-y-2.5">
      {items.map((item, i) => (
        <li key={item.label}>
          <div className="mb-1 flex items-center justify-between gap-2 text-xs">
            <span className="truncate font-bold text-foreground">{item.label}</span>
            <span className="shrink-0 font-extrabold text-foreground">{item.count}</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full"
              style={{
                width: `${(item.count / max) * 100}%`,
                background: colorFor?.(item.label, i) ?? seriesColor(i),
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  )
}
