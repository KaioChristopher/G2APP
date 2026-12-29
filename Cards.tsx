import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { useCouple } from './CoupleContext'
import { planErrorHint, usePlan } from './PlanContext'
import CardSheet from './CardSheet'
import PageHeader from './PageHeader'
import { cardUsage } from './stats'
import { formatBRL, formatDayMonth, todayISO } from './format'
import type { Card } from './types'

export default function Cards() {
  const { transactions } = useCouple()
  const { cards, loading, error } = usePlan()
  const [sheet, setSheet] = useState<{ card: Card | null } | null>(null)
  const today = todayISO()

  const rows = useMemo(() => cards.map((card) => ({ card, usage: cardUsage(transactions, card, today) })), [cards, transactions, today])

  return (
    <div className="space-y-5">
      <PageHeader
        title="Cartões"
        subtitle="Limite e fatura atual de cada cartão"
        right={
          <button type="button" className="btn-primary px-4 py-2.5 text-sm" onClick={() => setSheet({ card: null })}>
            <Plus size={16} aria-hidden="true" /> Novo
          </button>
        }
      />

      {error && <p role="alert" className="rounded-xl bg-expense/10 px-4 py-3 text-sm font-medium text-expense">{planErrorHint(error)}</p>}

      {loading ? (
        <p className="py-16 text-center text-muted" role="status">Carregando…</p>
      ) : rows.length === 0 ? (
        <section className="card p-8 text-center">
          <p className="font-semibold">Nenhum cartão cadastrado</p>
          <p className="mx-auto mt-1 max-w-xs text-sm text-muted">Cadastre seus cartões para acompanhar o limite e escolher qual foi usado em cada gasto.</p>
          <button type="button" className="btn-primary mt-5" onClick={() => setSheet({ card: null })}>
            <Plus size={18} aria-hidden="true" /> Cadastrar cartão
          </button>
        </section>
      ) : (
        <ul className="space-y-4">
          {rows.map(({ card, usage }) => {
            const over = usage.pct !== null && usage.pct >= 90
            return (
              <li key={card.id}>
                <button type="button" onClick={() => setSheet({ card })} className="card block w-full overflow-hidden text-left transition-colors hover:bg-canvas">
                  <div className="h-1.5" style={{ backgroundColor: card.color }} />
                  <div className="p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-lg font-bold">{card.name}</p>
                        <p className="text-sm text-muted">
                          {card.credit_limit ? `Limite ${formatBRL(card.credit_limit)}` : 'Sem limite informado'}
                          {card.closing_day ? ` · fecha dia ${card.closing_day}` : ''}
                          {card.due_day ? ` · vence dia ${card.due_day}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex items-end justify-between gap-3">
                      <div>
                        <p className="text-xs text-muted">Fatura atual</p>
                        <p className="text-2xl font-bold tabular-nums">{formatBRL(usage.used)}</p>
                      </div>
                      {usage.available !== null && (
                        <div className="text-right">
                          <p className="text-xs text-muted">Disponível</p>
                          <p className={`font-semibold tabular-nums ${usage.available < 0 ? 'text-expense' : ''}`}>{formatBRL(usage.available)}</p>
                        </div>
                      )}
                    </div>

                    {usage.pct !== null && (
                      <div className="mt-3 h-2 overflow-hidden rounded-full bg-canvas" aria-hidden="true">
                        <div className="h-full rounded-full" style={{ width: `${Math.min(100, Math.max(usage.pct, 2))}%`, backgroundColor: over ? '#B04A3C' : card.color }} />
                      </div>
                    )}
                    <p className="mt-2 text-xs text-muted">
                      {card.closing_day ? `Compras de ${formatDayMonth(usage.period.start)} a ${formatDayMonth(usage.period.end)}` : 'Soma dos gastos do mês atual'}
                      {usage.pct !== null ? ` · ${Math.round(usage.pct)}% do limite` : ''}
                    </p>
                  </div>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <p className="text-xs text-muted">O valor da fatura soma só os gastos marcados com este cartão. Compras parceladas e faturas antigas em aberto não entram na conta.</p>

      {sheet && <CardSheet key={sheet.card?.id ?? 'novo'} card={sheet.card} onClose={() => setSheet(null)} />}
    </div>
  )
}
