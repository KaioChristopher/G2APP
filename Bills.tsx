import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { useCouple } from './CoupleContext'
import { planErrorHint, usePlan } from './PlanContext'
import BillSheet from './BillSheet'
import PayBillSheet from './PayBillSheet'
import PageHeader from './PageHeader'
import { dueInfo, type DueTone } from './stats'
import { formatBRL, formatDateBR, formatDayMonth, todayISO } from './format'
import type { Bill } from './types'

const TONE: Record<DueTone, string> = {
  late: 'text-expense',
  today: 'text-expense',
  soon: 'text-amber-700',
  later: 'text-muted',
}

export default function Bills() {
  const { categoryOf } = useCouple()
  const { bills, loading, error } = usePlan()
  const [tab, setTab] = useState<'open' | 'paid'>('open')
  const [edit, setEdit] = useState<{ bill: Bill | null } | null>(null)
  const [paying, setPaying] = useState<Bill | null>(null)
  const today = todayISO()

  const open = useMemo(() => bills.filter((b) => !b.paid_at).sort((a, b) => (a.due_date < b.due_date ? -1 : 1)), [bills])
  const paid = useMemo(() => bills.filter((b) => b.paid_at).sort((a, b) => ((b.paid_at ?? '') < (a.paid_at ?? '') ? -1 : 1)).slice(0, 60), [bills])

  const late = open.filter((b) => b.due_date < today)
  const week = open.filter((b) => b.due_date >= today && dueInfo(b.due_date, today).days <= 7)
  const later = open.filter((b) => dueInfo(b.due_date, today).days > 7)
  const totalOpen = open.reduce((s, b) => s + b.amount, 0)
  const totalLate = late.reduce((s, b) => s + b.amount, 0)

  function Row({ bill }: { bill: Bill }) {
    const cat = categoryOf(bill.category_id)
    const info = dueInfo(bill.due_date, today)
    const isPaid = Boolean(bill.paid_at)
    return (
      <li className="flex items-center gap-2 py-3">
        <button type="button" onClick={() => setEdit({ bill })} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white" style={{ backgroundColor: cat?.color ?? '#98A29C' }} aria-hidden="true">
            {bill.description.charAt(0).toUpperCase()}
          </span>
          <span className="min-w-0">
            <span className="block truncate font-semibold">{bill.description}</span>
            <span className={`block truncate text-sm ${isPaid ? 'text-muted' : TONE[info.tone]}`}>
              {isPaid && bill.paid_at ? `Paga em ${formatDateBR(bill.paid_at)}` : `${info.label} · ${formatDayMonth(bill.due_date)}`}
              {bill.recurrence === 'monthly' ? ' · todo mês' : ''}
            </span>
          </span>
        </button>
        <span className="shrink-0 text-right">
          <span className="block font-semibold tabular-nums">{formatBRL(bill.amount)}</span>
          {!isPaid && (
            <button type="button" onClick={() => setPaying(bill)} className="mt-1 rounded-lg bg-brand px-3 py-1 text-xs font-semibold text-white hover:bg-brand-dark">
              Pagar
            </button>
          )}
        </span>
      </li>
    )
  }

  function Group({ title, list }: { title: string; list: Bill[] }) {
    if (list.length === 0) return null
    return (
      <section>
        <h2 className="mb-1 px-1 text-sm font-semibold text-muted">{title}</h2>
        <ul className="card divide-y divide-line px-4">
          {list.map((b) => (
            <Row key={b.id} bill={b} />
          ))}
        </ul>
      </section>
    )
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Contas a pagar"
        right={
          <button type="button" className="btn-primary px-4 py-2.5 text-sm" onClick={() => setEdit({ bill: null })}>
            <Plus size={16} aria-hidden="true" /> Nova
          </button>
        }
      />

      {error && <p role="alert" className="rounded-xl bg-expense/10 px-4 py-3 text-sm font-medium text-expense">{planErrorHint(error)}</p>}

      <section className="card grid grid-cols-2 divide-x divide-line p-4 text-center">
        <div>
          <p className="text-xs text-muted">Em aberto ({open.length})</p>
          <p className="text-lg font-bold tabular-nums">{formatBRL(totalOpen)}</p>
        </div>
        <div>
          <p className="text-xs text-muted">Atrasadas ({late.length})</p>
          <p className={`text-lg font-bold tabular-nums ${late.length > 0 ? 'text-expense' : ''}`}>{formatBRL(totalLate)}</p>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-1 rounded-xl bg-canvas p-1" role="group" aria-label="Filtro das contas">
        {(['open', 'paid'] as const).map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)} aria-pressed={tab === t} className={`rounded-lg py-2.5 text-sm font-semibold ${tab === t ? 'bg-surface text-brand shadow-sm' : 'text-muted'}`}>
            {t === 'open' ? 'Em aberto' : 'Pagas'}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="py-16 text-center text-muted" role="status">Carregando…</p>
      ) : tab === 'open' ? (
        open.length === 0 ? (
          <section className="card p-8 text-center">
            <p className="font-semibold">Nenhuma conta em aberto</p>
            <p className="mx-auto mt-1 max-w-xs text-sm text-muted">Cadastre aluguel, luz, internet e outras contas para não esquecer nenhum vencimento.</p>
            <button type="button" className="btn-primary mt-5" onClick={() => setEdit({ bill: null })}>
              <Plus size={18} aria-hidden="true" /> Cadastrar conta
            </button>
          </section>
        ) : (
          <div className="space-y-5">
            <Group title="Atrasadas" list={late} />
            <Group title="Próximos 7 dias" list={week} />
            <Group title="Mais adiante" list={later} />
          </div>
        )
      ) : paid.length === 0 ? (
        <section className="card p-8 text-center text-sm text-muted">Nenhuma conta paga ainda.</section>
      ) : (
        <ul className="card divide-y divide-line px-4">
          {paid.map((b) => (
            <Row key={b.id} bill={b} />
          ))}
        </ul>
      )}

      {edit && (
        <BillSheet
          key={edit.bill?.id ?? 'nova'}
          bill={edit.bill}
          onClose={() => setEdit(null)}
          onPay={(b) => {
            setEdit(null)
            setPaying(b)
          }}
        />
      )}
      {paying && <PayBillSheet key={paying.id} bill={paying} onClose={() => setPaying(null)} />}
    </div>
  )
}
