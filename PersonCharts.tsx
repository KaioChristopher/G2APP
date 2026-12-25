import { useMemo } from 'react'
import { useAuth } from './AuthContext'
import { useCouple } from './CoupleContext'
import { expenseByPerson, personMonthSeries, type PersonInfo } from './stats'
import { formatBRL, monthShort } from './format'
import type { Transaction } from './types'

const COLOR_ME = '#17483A'
const COLOR_PARTNER = '#C9A64B'

/** As duas pessoas do casal, com você sempre primeiro e cores fixas. */
export function usePeople(): PersonInfo[] {
  const { userId } = useAuth()
  const { members } = useCouple()
  return useMemo(() => {
    const list: PersonInfo[] = []
    const me = members.find((m) => m.id === userId)
    if (me) list.push({ id: me.id, label: 'Você', color: COLOR_ME })
    for (const m of members) {
      if (m.id === userId) continue
      list.push({ id: m.id, label: (m.display_name || 'Seu par').split(' ')[0], color: COLOR_PARTNER })
    }
    return list
  }, [members, userId])
}

/** Barra dividida mostrando quanto cada um gastou no mês. */
export function SplitBar({ monthTx }: { monthTx: Transaction[] }) {
  const people = usePeople()
  const rows = useMemo(() => expenseByPerson(monthTx, people), [monthTx, people])
  const total = rows.reduce((s, r) => s + r.total, 0)

  if (people.length < 2) return <p className="text-sm text-muted">Quando seu par entrar no espaço, a comparação aparece aqui.</p>
  if (total === 0) return <p className="text-sm text-muted">Sem despesas neste mês.</p>

  return (
    <div>
      <div className="flex h-4 overflow-hidden rounded-full bg-canvas" role="img" aria-label="Divisão das despesas entre os dois">
        {rows.map(
          (r) =>
            r.total > 0 && (
              <div key={r.person.id} style={{ width: `${r.pct}%`, backgroundColor: r.person.color }} title={`${r.person.label}: ${formatBRL(r.total)}`} />
            ),
        )}
      </div>
      <ul className="mt-4 space-y-2.5">
        {rows.map((r) => (
          <li key={r.person.id} className="flex items-center gap-3 text-sm">
            <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: r.person.color }} aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate font-medium">{r.person.label}</span>
            <span className="shrink-0 tabular-nums text-muted">{Math.round(r.pct)}%</span>
            <span className="w-28 shrink-0 text-right font-semibold tabular-nums">{formatBRL(r.total)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Barras lado a lado: quanto cada um gastou em cada um dos últimos 6 meses. */
export function PersonMonthlyBars({ transactions, endKey }: { transactions: Transaction[]; endKey: string }) {
  const people = usePeople()
  const data = useMemo(() => personMonthSeries(transactions, endKey, 6, people), [transactions, endKey, people])
  if (people.length < 2) return null

  const W = 320
  const H = 170
  const padTop = 12
  const padBottom = 26
  const chartH = H - padTop - padBottom
  const max = Math.max(1, ...data.flatMap((d) => d.totals))
  const groupW = W / data.length
  const n = people.length
  const gap = 3
  const barW = Math.min(14, (groupW - 10) / n - gap)

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Gastos de cada um por mês">
      <line x1="0" x2={W} y1={padTop + chartH} y2={padTop + chartH} stroke="#E2E7E1" />
      {data.map((d, i) => {
        const cx = groupW * i + groupW / 2
        const groupWidth = n * barW + (n - 1) * gap
        const active = d.key === endKey
        return (
          <g key={d.key} opacity={active ? 1 : 0.6}>
            {people.map((p, j) => {
              const h = (d.totals[j] / max) * chartH
              return (
                <rect
                  key={p.id}
                  x={cx - groupWidth / 2 + j * (barW + gap)}
                  y={padTop + chartH - h}
                  width={barW}
                  height={Math.max(h, d.totals[j] > 0 ? 1.5 : 0)}
                  rx="3"
                  fill={p.color}
                >
                  <title>{`${monthShort(d.key)} — ${p.label}: ${formatBRL(d.totals[j])}`}</title>
                </rect>
              )
            })}
            <text x={cx} y={H - 8} textAnchor="middle" fontSize="10.5" fill={active ? '#16201B' : '#66716B'} fontWeight={active ? 700 : 500}>
              {monthShort(d.key)}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
