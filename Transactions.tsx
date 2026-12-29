import { useMemo, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import { useCouple } from './CoupleContext'
import { useUI } from './UIContext'
import { usePlan } from './PlanContext'
import MonthPicker from './MonthPicker'
import PageHeader from './PageHeader'
import TransactionRow from './TransactionRow'
import { totals } from './stats'
import { dayHeading, formatBRL, monthLabel } from './format'
import { PAY_METHODS, type PayMethod, type Transaction } from './types'

type TypeFilter = 'all' | 'expense' | 'income'

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export default function Transactions() {
  const { transactions, categories, loading } = useCouple()
  const { cards } = usePlan()
  const { month, setMonth, openNew } = useUI()
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [categoryId, setCategoryId] = useState('')
  const [allMonths, setAllMonths] = useState(false)
  const [cardFilter, setCardFilter] = useState('')
  const [payFilter, setPayFilter] = useState<'' | PayMethod | 'none'>('')

  const filtered = useMemo(() => {
    const q = norm(query.trim())
    return transactions.filter((t) => {
      if (!allMonths && !t.date.startsWith(month)) return false
      if (typeFilter !== 'all' && t.type !== typeFilter) return false
      if (categoryId && t.category_id !== categoryId) return false
      if (cardFilter && t.card_id !== cardFilter) return false
      if (payFilter) {
        if (t.type !== 'expense') return false
        if (payFilter === 'none' ? t.payment_method !== null : t.payment_method !== payFilter) return false
      }
      if (q && !norm(t.description).includes(q) && !norm(t.notes ?? '').includes(q)) return false
      return true
    })
  }, [transactions, month, allMonths, typeFilter, categoryId, payFilter, cardFilter, query])

  const sums = useMemo(() => totals(filtered), [filtered])

  const groups = useMemo(() => {
    const map = new Map<string, Transaction[]>()
    for (const t of filtered) {
      const arr = map.get(t.date)
      if (arr) arr.push(t)
      else map.set(t.date, [t])
    }
    return [...map.entries()]
  }, [filtered])

  const catOptions = categories.filter((c) => typeFilter === 'all' || c.kind === typeFilter)

  return (
    <div>
      <PageHeader
        title="Lançamentos"
        right={
          <button type="button" onClick={() => openNew()} className="btn-primary hidden px-4 py-2.5 text-sm md:inline-flex">
            <Plus size={16} aria-hidden="true" /> Novo
          </button>
        }
      />

      <div className="mb-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          {!allMonths && <MonthPicker value={month} onChange={setMonth} />}
          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-muted">
            <input type="checkbox" checked={allMonths} onChange={(e) => setAllMonths(e.target.checked)} className="h-4 w-4 accent-[#17483A]" />
            Todos os meses
          </label>
        </div>

        <div className="relative">
          <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input
            type="search"
            className="input pl-11"
            placeholder="Buscar por nome ou observação"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Buscar lançamentos"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {([['all', 'Tudo'], ['expense', 'Despesas'], ['income', 'Receitas']] as const).map(([v, label]) => (
            <button
              key={v}
              type="button"
              className={`chip ${typeFilter === v ? 'chip-on' : ''}`}
              aria-pressed={typeFilter === v}
              onClick={() => {
                setTypeFilter(v)
                setCategoryId('')
              }}
            >
              {label}
            </button>
          ))}
          <select
            className="rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm font-medium"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            aria-label="Filtrar por categoria"
          >
            <option value="">Todas as categorias</option>
            {catOptions.map((c) => (
              <option key={c.id} value={c.id}>{c.name}{typeFilter === 'all' ? ` (${c.kind === 'expense' ? 'despesa' : 'receita'})` : ''}</option>
            ))}
          </select>
          <select
            className="rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm font-medium"
            value={payFilter}
            onChange={(e) => setPayFilter(e.target.value as '' | PayMethod | 'none')}
            aria-label="Filtrar por forma de pagamento"
          >
            <option value="">Todas as formas</option>
            {PAY_METHODS.map((m) => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
            <option value="none">Não informado</option>
          </select>
          {cards.length > 0 && (
            <select
              className="rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm font-medium"
              value={cardFilter}
              onChange={(e) => setCardFilter(e.target.value)}
              aria-label="Filtrar por cartão"
            >
              <option value="">Todos os cartões</option>
              {cards.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      <div className="card mb-4 grid grid-cols-3 divide-x divide-line p-4 text-center">
        <div><p className="text-xs text-muted">Receitas</p><p className="text-sm font-bold tabular-nums text-income">{formatBRL(sums.income)}</p></div>
        <div><p className="text-xs text-muted">Despesas</p><p className="text-sm font-bold tabular-nums">{formatBRL(sums.expense)}</p></div>
        <div><p className="text-xs text-muted">Saldo</p><p className={`text-sm font-bold tabular-nums ${sums.balance < 0 ? 'text-expense' : ''}`}>{formatBRL(sums.balance)}</p></div>
      </div>

      {loading ? (
        <p className="py-16 text-center text-muted" role="status">Carregando…</p>
      ) : groups.length === 0 ? (
        <div className="card p-8 text-center">
          <p className="font-semibold">{query || categoryId || payFilter || cardFilter || typeFilter !== 'all' ? 'Nada encontrado com esses filtros' : `Sem lançamentos em ${monthLabel(month)}`}</p>
          <p className="mt-1 text-sm text-muted">Toque em “+” para registrar um novo.</p>
        </div>
      ) : (
        <div className="space-y-5">
          {groups.map(([date, list]) => (
            <section key={date}>
              <h2 className="mb-1 px-1 text-sm font-semibold text-muted">{dayHeading(date)}</h2>
              <div className="card divide-y divide-line px-4">
                {list.map((t) => (
                  <TransactionRow key={t.id} tx={t} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
