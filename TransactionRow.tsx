import { useCouple } from './CoupleContext'
import { useUI } from './UIContext'
import { usePlan } from './PlanContext'
import { formatBRL } from './format'
import { payShort, type Transaction } from './types'

export default function TransactionRow({ tx, showDate = false }: { tx: Transaction; showDate?: boolean }) {
  const { categoryOf, byLabel } = useCouple()
  const { cards } = usePlan()
  const { openEdit } = useUI()
  const cat = categoryOf(tx.category_id)
  const isIncome = tx.type === 'income'
  const card = tx.card_id ? cards.find((c) => c.id === tx.card_id) : undefined
  const method = isIncome ? null : card ? card.name : payShort(tx.payment_method)

  return (
    <button type="button" onClick={() => openEdit(tx)} className="flex w-full items-center gap-3 rounded-xl px-1 py-3 text-left hover:bg-canvas">
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
        style={{ backgroundColor: cat?.color ?? '#98A29C' }}
        aria-hidden="true"
      >
        {(cat?.name ?? tx.description).charAt(0).toUpperCase()}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{tx.description}</span>
        <span className="block truncate text-sm text-muted">
          {cat?.name ?? 'Sem categoria'}{method ? ` · ${method}` : ''} · {showDate ? `${tx.date.slice(8, 10)}/${tx.date.slice(5, 7)} · ` : ''}por {byLabel(tx.created_by)}
        </span>
      </span>
      <span className={`shrink-0 font-semibold tabular-nums ${isIncome ? 'text-income' : 'text-ink'}`}>
        {isIncome ? '+ ' : '− '}
        {formatBRL(tx.amount)}
      </span>
    </button>
  )
}
