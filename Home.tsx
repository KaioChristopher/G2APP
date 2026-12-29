import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDownLeft, ArrowUpRight, Plus } from 'lucide-react'
import { useAuth } from './AuthContext'
import { useCouple } from './CoupleContext'
import { usePlan } from './PlanContext'
import { useUI } from './UIContext'
import MonthPicker from './MonthPicker'
import TransactionRow from './TransactionRow'
import Avatars from './Avatars'
import { SplitBar } from './PersonCharts'
import { budgetRows, byCategory, cumulativeBalance, dueInfo, totals } from './stats'
import { formatBRL, formatDayMonth, monthName, todayISO } from './format'

export default function Home() {
  const { profile, userId } = useAuth()
  const { couple, transactions, categories, loading, members, isCouple } = useCouple()
  const { bills, boxes, boxBalance } = usePlan()
  const { month, setMonth, openNew } = useUI()

  const monthTx = useMemo(() => transactions.filter((t) => t.date.startsWith(month)), [transactions, month])
  const { income, expense, balance } = useMemo(() => totals(monthTx), [monthTx])
  const accumulated = useMemo(() => cumulativeBalance(transactions, month), [transactions, month])
  const top = useMemo(() => byCategory(monthTx, categories, 'expense').slice(0, 5), [monthTx, categories])
  const recent = monthTx.slice(0, 5)
  const spentPct = income > 0 ? Math.min(100, (expense / income) * 100) : expense > 0 ? 100 : 0
  const firstName = profile?.display_name?.split(' ')[0]
  const today = todayISO()
  const openBills = useMemo(() => bills.filter((b) => !b.paid_at).sort((a, b) => (a.due_date < b.due_date ? -1 : 1)), [bills])
  const lateBills = openBills.filter((b) => b.due_date < today)
  const openBillsTotal = openBills.reduce((s, b) => s + b.amount, 0)
  const budgetAlerts = useMemo(() => budgetRows(monthTx, categories).filter((r) => r.level !== 'ok').slice(0, 3), [monthTx, categories])
  const myBoxes = boxes.filter((b) => b.owner_id === userId)
  const savedTotal = myBoxes.reduce((s, b) => s + boxBalance(b.id), 0)

  if (loading) return <p className="py-20 text-center text-muted" role="status">Carregando…</p>

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold tracking-tight">{firstName ? `Olá, ${firstName}` : 'Olá'}</h1>
          <p className="truncate text-sm text-muted">
            {couple?.name}
            {isCouple && members.length < 2 ? ' · aguardando seu par (convite em Configurações)' : ''}
          </p>
        </div>
        <Avatars />
      </header>

      <MonthPicker value={month} onChange={setMonth} />

      <section className="rounded-3xl bg-brand p-6 text-white">
        <p className="text-sm text-white/70">Sobrou em {monthName(month)}</p>
        <p className="mt-1 text-4xl font-bold tabular-nums tracking-tight">{formatBRL(balance)}</p>
        <div className="mt-5" aria-hidden="true">
          <div className="h-1.5 overflow-hidden rounded-full bg-white/20">
            <div className="h-full rounded-full bg-white" style={{ width: `${spentPct}%` }} />
          </div>
        </div>
        <p className="mt-2 text-sm text-white/70">
          {income > 0 ? `${Math.round((expense / income) * 100)}% das receitas já foram gastas` : expense > 0 ? 'Despesas sem receitas no mês' : 'Nenhum lançamento ainda'}
        </p>
        <div className="mt-5 grid grid-cols-2 gap-4 border-t border-white/15 pt-4">
          <div>
            <p className="flex items-center gap-1.5 text-xs text-white/70"><ArrowDownLeft size={14} aria-hidden="true" /> Receitas</p>
            <p className="mt-0.5 font-semibold tabular-nums">{formatBRL(income)}</p>
          </div>
          <div>
            <p className="flex items-center gap-1.5 text-xs text-white/70"><ArrowUpRight size={14} aria-hidden="true" /> Despesas</p>
            <p className="mt-0.5 font-semibold tabular-nums">{formatBRL(expense)}</p>
          </div>
        </div>
      </section>

      <section className="card flex items-center justify-between p-5">
        <div>
          <p className="text-sm text-muted">Saldo acumulado até o fim de {monthName(month)}</p>
          <p className={`mt-0.5 text-xl font-bold tabular-nums ${accumulated < 0 ? 'text-expense' : ''}`}>{formatBRL(accumulated)}</p>
        </div>
      </section>

      {openBills.length > 0 ? (
        <section className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-bold">Contas a pagar</h2>
            <Link to="/contas" className="btn-ghost">Ver todas</Link>
          </div>
          <p className="text-sm text-muted">
            {openBills.length} em aberto · {formatBRL(openBillsTotal)}
            {lateBills.length > 0 && <span className="font-semibold text-expense"> · {lateBills.length} atrasada{lateBills.length > 1 ? 's' : ''}</span>}
          </p>
          <ul className="mt-2 divide-y divide-line">
            {openBills.slice(0, 3).map((b) => {
              const info = dueInfo(b.due_date, today)
              return (
                <li key={b.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{b.description}</span>
                    <span className={`block text-xs ${info.tone === 'late' || info.tone === 'today' ? 'text-expense' : 'text-muted'}`}>{info.label} · {formatDayMonth(b.due_date)}</span>
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums">{formatBRL(b.amount)}</span>
                </li>
              )
            })}
          </ul>
        </section>
      ) : bills.length === 0 ? (
        <Link to="/contas" className="card flex items-center justify-between p-4 text-sm hover:bg-canvas">
          <span><span className="block font-semibold">Contas a pagar</span><span className="text-muted">Cadastre os vencimentos e não esqueça nenhum.</span></span>
          <span className="btn-ghost">Abrir</span>
        </Link>
      ) : null}

      {budgetAlerts.length > 0 && (
        <section className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-bold">Atenção no orçamento</h2>
            <Link to="/relatorios" className="btn-ghost">Ver</Link>
          </div>
          <ul className="space-y-3.5">
            {budgetAlerts.map((r) => (
              <li key={r.category.id}>
                <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                  <span className="truncate font-medium">{r.category.name}</span>
                  <span className={`shrink-0 tabular-nums ${r.level === 'over' ? 'font-semibold text-expense' : 'text-muted'}`}>
                    {formatBRL(r.spent)} de {formatBRL(r.budget)}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-canvas" aria-hidden="true">
                  <div className="h-full rounded-full" style={{ width: `${Math.min(100, r.pct)}%`, backgroundColor: r.level === 'over' ? '#B04A3C' : '#C9A64B' }} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Link to="/economias" className="card flex items-center justify-between p-5 hover:bg-canvas">
        <span>
          <span className="block text-sm text-muted">Suas economias</span>
          <span className="block text-xl font-bold tabular-nums">{myBoxes.length > 0 ? formatBRL(savedTotal) : 'Criar caixinha'}</span>
        </span>
        <span className="btn-ghost">{myBoxes.length > 0 ? 'Abrir' : 'Começar'}</span>
      </Link>

      {monthTx.length === 0 ? (
        <section className="card p-8 text-center">
          <p className="font-semibold">Nada lançado em {monthName(month)}</p>
          <p className="mt-1 text-sm text-muted">Registrem a primeira despesa ou receita do mês. Os dois veem na hora.</p>
          <button type="button" onClick={() => openNew()} className="btn-primary mt-5">
            <Plus size={18} aria-hidden="true" /> Novo lançamento
          </button>
        </section>
      ) : (
        <>
          {members.length >= 2 && expense > 0 && (
            <section className="card p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-bold">Quem gastou em {monthName(month)}</h2>
                <Link to="/relatorios" className="btn-ghost">Detalhes</Link>
              </div>
              <SplitBar monthTx={monthTx} />
            </section>
          )}

          <section className="card p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-bold">Onde mais gastamos</h2>
              <Link to="/relatorios" className="btn-ghost">Relatórios</Link>
            </div>
            {top.length === 0 ? (
              <p className="text-sm text-muted">Sem despesas neste mês.</p>
            ) : (
              <ul className="space-y-3.5">
                {top.map((s) => (
                  <li key={s.id ?? 'sem'}>
                    <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                      <span className="truncate font-medium">{s.name}</span>
                      <span className="shrink-0 tabular-nums text-muted">{formatBRL(s.total)}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-canvas">
                      <div className="h-full rounded-full" style={{ width: `${Math.max(s.pct, 2)}%`, backgroundColor: s.color }} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card p-5">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-bold">Últimos lançamentos</h2>
              <Link to="/lancamentos" className="btn-ghost">Ver todos</Link>
            </div>
            <div className="divide-y divide-line">
              {recent.map((t) => (
                <TransactionRow key={t.id} tx={t} showDate />
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  )
}
