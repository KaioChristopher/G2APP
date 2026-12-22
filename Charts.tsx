import type { ReactNode } from 'react'
import { formatBRL, formatShort, monthShort } from './format'
import type { MonthPoint } from './stats'

/* ------------------------------ Rosca ------------------------------ */

export function Donut({ slices, size = 150, children }: { slices: { value: number; color: string; label: string }[]; size?: number; children?: ReactNode }) {
  const total = slices.reduce((s, x) => s + x.value, 0)
  let offset = 0
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 42 42" width={size} height={size} role="img" aria-label="Gráfico de gastos por categoria">
        <circle cx="21" cy="21" r="15.9155" fill="none" stroke="#EEF1ED" strokeWidth="5" />
        {total > 0 &&
          slices.map((s, i) => {
            const pct = (s.value / total) * 100
            const el = (
              <circle
                key={i}
                cx="21"
                cy="21"
                r="15.9155"
                fill="none"
                stroke={s.color}
                strokeWidth="5"
                strokeDasharray={`${Math.max(pct - 0.6, 0.1)} ${100 - Math.max(pct - 0.6, 0.1)}`}
                strokeDashoffset={25 - offset}
              >
                <title>{`${s.label}: ${formatBRL(s.value)}`}</title>
              </circle>
            )
            offset += pct
            return el
          })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  )
}

/* ------------------- Receitas x despesas por mês ------------------- */

export function IncomeExpenseBars({ data, highlight }: { data: MonthPoint[]; highlight: string }) {
  const W = 320
  const H = 170
  const padTop = 12
  const padBottom = 26
  const chartH = H - padTop - padBottom
  const max = Math.max(1, ...data.flatMap((d) => [d.income, d.expense]))
  const groupW = W / data.length
  const barW = Math.min(14, groupW / 3)

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Receitas e despesas por mês">
      <line x1="0" x2={W} y1={padTop + chartH} y2={padTop + chartH} stroke="#E2E7E1" />
      {data.map((d, i) => {
        const cx = groupW * i + groupW / 2
        const hi = (d.income / max) * chartH
        const he = (d.expense / max) * chartH
        const active = d.key === highlight
        return (
          <g key={d.key} opacity={active ? 1 : 0.55}>
            <rect x={cx - barW - 1.5} y={padTop + chartH - hi} width={barW} height={Math.max(hi, d.income > 0 ? 1.5 : 0)} rx="3" fill="#17483A">
              <title>{`${monthShort(d.key)} — receitas: ${formatBRL(d.income)}`}</title>
            </rect>
            <rect x={cx + 1.5} y={padTop + chartH - he} width={barW} height={Math.max(he, d.expense > 0 ? 1.5 : 0)} rx="3" fill="#B04A3C">
              <title>{`${monthShort(d.key)} — despesas: ${formatBRL(d.expense)}`}</title>
            </rect>
            <text x={cx} y={H - 8} textAnchor="middle" fontSize="10.5" fill={active ? '#16201B' : '#66716B'} fontWeight={active ? 700 : 500}>
              {monthShort(d.key)}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

/* ---------------------- Evolução dos gastos ----------------------- */

export function SpendingLine({ data }: { data: MonthPoint[] }) {
  const W = 320
  const H = 160
  const padL = 6
  const padR = 6
  const padTop = 20
  const padBottom = 26
  const chartW = W - padL - padR
  const chartH = H - padTop - padBottom
  const max = Math.max(1, ...data.map((d) => d.expense))
  const step = data.length > 1 ? chartW / (data.length - 1) : 0
  const pts = data.map((d, i) => ({ x: padL + step * i, y: padTop + chartH - (d.expense / max) * chartH, d }))
  const line = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  const area = pts.length > 1 ? `${padL},${padTop + chartH} ${line} ${padL + step * (pts.length - 1)},${padTop + chartH}` : ''
  const peak = pts.reduce((a, b) => (b.d.expense > a.d.expense ? b : a), pts[0])

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Evolução das despesas mensais">
      <line x1={padL} x2={W - padR} y1={padTop + chartH} y2={padTop + chartH} stroke="#E2E7E1" />
      {area && <polygon points={area} fill="#17483A" opacity="0.07" />}
      <polyline points={line} fill="none" stroke="#17483A" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
      {pts.map((p, i) => (
        <g key={p.d.key}>
          <circle cx={p.x} cy={p.y} r={i === pts.length - 1 ? 4 : 2.6} fill="#fff" stroke="#17483A" strokeWidth="2">
            <title>{`${monthShort(p.d.key)}: ${formatBRL(p.d.expense)}`}</title>
          </circle>
          {(data.length <= 6 || i % 2 === (data.length - 1) % 2) && (
            <text x={p.x} y={H - 8} textAnchor="middle" fontSize="10.5" fill="#66716B">
              {monthShort(p.d.key)}
            </text>
          )}
        </g>
      ))}
      {peak && peak.d.expense > 0 && (
        <text x={Math.min(Math.max(peak.x, 24), W - 24)} y={Math.max(peak.y - 9, 11)} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#16201B">
          {formatShort(peak.d.expense)}
        </text>
      )}
    </svg>
  )
}
