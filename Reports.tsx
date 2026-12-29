import { useMemo } from 'react'
import { useCouple } from './CoupleContext'
import { useUI } from './UIContext'
import { usePlan } from './PlanContext'
import MonthPicker from './MonthPicker'
import PageHeader from './PageHeader'
import { Donut, IncomeExpenseBars, SpendingLine } from './Charts'
import { budgetRows, byCategory, byPayment, monthSeries, totals } from './stats'
import { PersonMonthlyBars, SplitBar, usePeople } from './PersonCharts'
import { daysInMonth, formatBRL, monthLabel, monthName } from './format'

export default function Reports() {
  const { transactions, categories, loading, isCouple } = useCouple()
  const { cards } = usePlan()
  const people = usePeople()
  const { month, setMonth } = useUI()

  const monthTx = useMemo(() => transactions.filter((t) => t.date.startsWith(month)), [transactions, month])
  const { income, expense, balance } = useMemo(() => totals(monthTx), [monthTx])
  const slices = useMemo(() => byCategory(monthTx, categories, 'expense'), [monthTx, categories])
  const incomeSlices = useMemo(() => byCategory(monthTx, categories, 'income'), [monthTx, categories])
  const last6 = useMemo(() => monthSeries(transactions, month, 6), [transactions, month])
  const last12 = useMemo(() => monthSeries(transactions, month, 12), [transactions, month])

  const expenses = monthTx.filter((t) => t.type === 'expense')
  const biggest = expenses.reduce<(typeof expenses)[number] | null>((a, b) => (a && a.amount >= b.amount ? a : b), null)
  const savingRate = income > 0 ? (balance / income) * 100 : null
  const perDay = expense / daysInMonth(month)
  const payments = useMemo(() => byPayment(monthTx), [monthTx])
  const budgets = useMemo(() => budgetRows(monthTx, categories), [monthTx, categories])
  const cardTotals = useMemo(
    () =>
      cards
        .map((c) => ({ card: c, total: monthTx.filter((t) => t.type === 'expense' && t.card_id === c.id).reduce((s, t) => s + t.amount, 0) }))
        .filter((r) => r.total > 0)
        .sort((a, b) => b.total - a.total),
    [cards, monthTx],
  )

  if (loading) return <p className="py-20 text-center text-muted" role="status">Carregando…</p>

  return (
    <div className="space-y-5">
      <PageHeader title="Relatórios" />
      <MonthPicker value={month} onChange={setMonth} />

      <section className="card p-5">
        <h2 className="mb-4 font-bold">Resumo de {monthName(month)}</h2>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-4 text-sm">
          <div><dt className="text-muted">Receitas</dt><dd className="mt-0.5 text-base font-bold tabular-nums text-income">{formatBRL(income)}</dd></div>
          <div><dt className="text-muted">Despesas</dt><dd className="mt-0.5 text-base font-bold tabular-nums">{formatBRL(expense)}</dd></div>
          <div><dt className="text-muted">Sobrou</dt><dd className={`mt-0.5 text-base font-bold tabular-nums ${balance < 0 ? 'text-expense' : ''}`}>{formatBRL(balance)}</dd></div>
          <div><dt className="text-muted">Guardado das receitas</dt><dd className="mt-0.5 text-base font-bold tabular-nums">{savingRate === null ? '—' : `${Math.round(savingRate)}%`}</dd></div>
          <div><dt className="text-muted">Média de gasto por dia</dt><dd className="mt-0.5 text-base font-bold tabular-nums">{formatBRL(perDay)}</dd></div>
          <div>
            <dt className="text-muted">Maior despesa</dt>
            <dd className="mt-0.5 text-base font-bold tabular-nums">{biggest ? formatBRL(biggest.amount) : '—'}</dd>
            {biggest && <dd className="truncate text-xs text-muted">{biggest.description}</dd>}
          </div>
        </dl>
      </section>

      {isCouple && (
      <section className="card p-5">
        <h2 className="mb-1 font-bold">Quem gastou quanto</h2>
        <p className="mb-4 text-sm text-muted">Despesas de {monthName(month)} por quem fez o lançamento.</p>
        <SplitBar monthTx={monthTx} />
        {people.length > 1 && (
          <div className="mt-6 border-t border-line pt-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold">Mês a mês</h3>
              <div className="flex items-center gap-3 text-xs text-muted">
                {people.map((p) => (
                  <span key={p.id} className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: p.color }} aria-hidden="true" />
                    {p.label}
                  </span>
                ))}
              </div>
            </div>
            <PersonMonthlyBars transactions={transactions} endKey={month} />
            <p className="mt-1 text-xs text-muted">Últimos 6 meses até {monthLabel(month)}.</p>
          </div>
        )}
      </section>
      )}

      {budgets.length > 0 && (
        <section className="card p-5">
          <h2 className="mb-1 font-bold">Orçamento do mês</h2>
          <p className="mb-4 text-sm text-muted">Quanto já foi gasto do limite de cada categoria em {monthName(month)}.</p>
          <ul className="space-y-4">
            {budgets.map((r) => (
              <li key={r.category.id}>
                <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                  <span className="flex min-w-0 items-center gap-2 font-medium">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: r.category.color }} aria-hidden="true" />
                    <span className="truncate">{r.category.name}</span>
                  </span>
                  <span className={`shrink-0 tabular-nums ${r.level === 'over' ? 'font-semibold text-expense' : 'text-muted'}`}>
                    {formatBRL(r.spent)} de {formatBRL(r.budget)}
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-canvas" aria-hidden="true">
                  <div className="h-full rounded-full" style={{ width: `${Math.min(100, Math.max(r.pct, 2))}%`, backgroundColor: r.level === 'over' ? '#B04A3C' : r.level === 'warn' ? '#C9A64B' : '#3F7D64' }} />
                </div>
                <p className="mt-1 text-xs text-muted">
                  {r.level === 'over' ? `Passou ${formatBRL(r.spent - r.budget)} do limite` : `Restam ${formatBRL(r.budget - r.spent)} (${Math.round(r.pct)}% usado)`}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card p-5">
        <h2 className="mb-4 font-bold">Gastos por categoria</h2>
        {slices.length === 0 ? (
          <p className="text-sm text-muted">Sem despesas em {monthLabel(month)}.</p>
        ) : (
          <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
            <Donut slices={slices.map((s) => ({ value: s.total, color: s.color, label: s.name }))}>
              <span className="text-xs text-muted">Total</span>
              <span className="text-sm font-bold tabular-nums">{formatBRL(expense)}</span>
            </Donut>
            <ul className="w-full space-y-2.5">
              {slices.map((s) => (
                <li key={s.id ?? 'sem'} className="flex items-center gap-3 text-sm">
                  <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: s.color }} aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate font-medium">{s.name}</span>
                  <span className="shrink-0 tabular-nums text-muted">{Math.round(s.pct)}%</span>
                  <span className="w-24 shrink-0 text-right font-semibold tabular-nums">{formatBRL(s.total)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {incomeSlices.length > 0 && (
          <div className="mt-5 border-t border-line pt-4">
            <p className="mb-2 text-sm text-muted">De onde veio a renda</p>
            <ul className="space-y-1.5 text-sm">
              {incomeSlices.map((s) => (
                <li key={s.id ?? 'sem'} className="flex justify-between"><span className="font-medium">{s.name}</span><span className="tabular-nums">{formatBRL(s.total)}</span></li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="card p-5">
        <h2 className="mb-1 font-bold">Forma de pagamento</h2>
        <p className="mb-4 text-sm text-muted">Como as despesas de {monthName(month)} foram pagas.</p>
        {payments.length === 0 ? (
          <p className="text-sm text-muted">Sem despesas em {monthLabel(month)}.</p>
        ) : (
          <>
            <div className="flex h-4 overflow-hidden rounded-full bg-canvas" role="img" aria-label="Divisão das despesas por forma de pagamento">
              {payments.map((p) => (
                <div key={p.key} style={{ width: `${p.pct}%`, backgroundColor: p.color }} title={`${p.label}: ${formatBRL(p.total)}`} />
              ))}
            </div>
            <ul className="mt-4 space-y-2.5">
              {payments.map((p) => (
                <li key={p.key} className="flex items-center gap-3 text-sm">
                  <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: p.color }} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{p.label}</span>
                    <span className="block text-xs text-muted">{p.count} {p.count === 1 ? 'lançamento' : 'lançamentos'}</span>
                  </span>
                  <span className="shrink-0 tabular-nums text-muted">{Math.round(p.pct)}%</span>
                  <span className="w-24 shrink-0 text-right font-semibold tabular-nums">{formatBRL(p.total)}</span>
                </li>
              ))}
            </ul>
            {payments.some((p) => p.key === 'none') && (
              <p className="mt-3 text-xs text-muted">Lançamentos sem forma de pagamento ficam em “Não informado”. Toque neles em Lançamentos para escolher.</p>
            )}
          </>
        )}
      </section>

      {cardTotals.length > 0 && (
        <section className="card p-5">
          <h2 className="mb-1 font-bold">Gastos por cartão</h2>
          <p className="mb-4 text-sm text-muted">Despesas de {monthName(month)} em cada cartão.</p>
          <ul className="space-y-2.5">
            {cardTotals.map((r) => (
              <li key={r.card.id} className="flex items-center gap-3 text-sm">
                <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: r.card.color }} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate font-medium">{r.card.name}</span>
                <span className="shrink-0 font-semibold tabular-nums">{formatBRL(r.total)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-bold">Receitas e despesas</h2>
          <div className="flex items-center gap-3 text-xs text-muted">
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-income" aria-hidden="true" />Receitas</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-expense" aria-hidden="true" />Despesas</span>
          </div>
        </div>
        <IncomeExpenseBars data={last6} highlight={month} />
        <p className="mt-1 text-xs text-muted">Últimos 6 meses até {monthLabel(month)}.</p>
      </section>

      <section className="card p-5">
        <h2 className="mb-3 font-bold">Evolução dos gastos</h2>
        <SpendingLine data={last12} />
        <p className="mt-1 text-xs text-muted">Despesas por mês, últimos 12 meses.</p>
      </section>

      <section className="card p-5">
        <h2 className="mb-3 font-bold">Histórico mensal</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[420px] text-sm">
            <thead>
              <tr className="text-left text-muted">
                <th className="pb-2 font-medium">Mês</th>
                <th className="pb-2 text-right font-medium">Receitas</th>
                <th className="pb-2 text-right font-medium">Despesas</th>
                <th className="pb-2 text-right font-medium">Saldo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {[...last12].reverse().map((p) => {
                const bal = p.income - p.expense
                return (
                  <tr key={p.key} className={p.key === month ? 'bg-brand-soft/60' : ''}>
                    <td className="py-2.5 pl-1 font-medium">
                      <button type="button" className="hover:underline" onClick={() => setMonth(p.key)}>{monthLabel(p.key)}</button>
                    </td>
                    <td className="py-2.5 text-right tabular-nums">{formatBRL(p.income)}</td>
                    <td className="py-2.5 text-right tabular-nums">{formatBRL(p.expense)}</td>
                    <td className={`py-2.5 pr-1 text-right font-semibold tabular-nums ${bal < 0 ? 'text-expense' : ''}`}>{formatBRL(bal)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
