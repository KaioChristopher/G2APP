import { useState, type FormEvent } from 'react'
import Sheet from './Sheet'
import CurrencyInput from './CurrencyInput'
import { usePlan } from './PlanContext'
import { useUI } from './UIContext'
import { CATEGORY_COLORS } from './colors'
import { errMsg } from './errors'
import type { Card } from './types'

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1)

export default function CardSheet({ card, onClose }: { card: Card | null; onClose: () => void }) {
  const { addCard, updateCard, deleteCard } = usePlan()
  const { showToast } = useUI()
  const [name, setName] = useState(card?.name ?? '')
  const [limit, setLimit] = useState(card?.credit_limit ?? 0)
  const [closing, setClosing] = useState<string>(card?.closing_day ? String(card.closing_day) : '')
  const [due, setDue] = useState<string>(card?.due_day ? String(card.due_day) : '')
  const [color, setColor] = useState(card?.color ?? CATEGORY_COLORS[6])
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return setError('Dê um nome para o cartão.')
    const input = {
      name,
      credit_limit: limit > 0 ? limit : null,
      closing_day: closing ? Number(closing) : null,
      due_day: due ? Number(due) : null,
      color,
    }
    setBusy(true)
    setError(null)
    try {
      if (card) await updateCard(card.id, input)
      else await addCard(input)
      showToast(card ? 'Cartão atualizado' : 'Cartão cadastrado')
      onClose()
    } catch (err) {
      setError(errMsg(err))
      setBusy(false)
    }
  }

  async function remove() {
    if (!card) return
    setBusy(true)
    try {
      await deleteCard(card.id)
      showToast('Cartão excluído')
      onClose()
    } catch (err) {
      setError(errMsg(err))
      setBusy(false)
    }
  }

  return (
    <Sheet title={card ? 'Editar cartão' : 'Novo cartão'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-5" noValidate>
        <div>
          <label className="label" htmlFor="cartao-nome">Nome do cartão</label>
          <input id="cartao-nome" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Nubank, Inter, Mercado Pago" maxLength={40} autoFocus={!card} />
        </div>

        <div>
          <label className="label" htmlFor="cartao-limite">Limite <span className="font-normal text-muted">(opcional)</span></label>
          <CurrencyInput id="cartao-limite" value={limit} onChange={setLimit} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="cartao-fecha">Fecha no dia</label>
            <select id="cartao-fecha" className="input" value={closing} onChange={(e) => setClosing(e.target.value)}>
              <option value="">Não sei</option>
              {DAYS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="cartao-vence">Vence no dia</label>
            <select id="cartao-vence" className="input" value={due} onChange={(e) => setDue(e.target.value)}>
              <option value="">Não sei</option>
              {DAYS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
        </div>
        <p className="-mt-2 text-xs text-muted">O dia de fechamento serve para calcular a fatura atual. Sem ele, o app soma os gastos do mês.</p>

        <div>
          <span className="label">Cor</span>
          <div className="flex flex-wrap gap-2.5">
            {CATEGORY_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-label={`Cor ${c}`}
                aria-pressed={color === c}
                className={`h-9 w-9 rounded-full border-2 ${color === c ? 'border-ink' : 'border-transparent'}`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>

        {error && <p role="alert" className="rounded-xl bg-expense/10 px-4 py-3 text-sm font-medium text-expense">{error}</p>}

        <div className="space-y-3">
          <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? 'Salvando…' : 'Salvar'}</button>
          {card && !confirmDelete && (
            <button type="button" className="btn-danger w-full" onClick={() => setConfirmDelete(true)} disabled={busy}>Excluir cartão</button>
          )}
          {card && confirmDelete && (
            <div className="rounded-xl border border-expense/30 p-4">
              <p className="mb-3 text-sm font-medium">Excluir este cartão? Os lançamentos continuam, só deixam de mostrar o nome do cartão.</p>
              <div className="grid grid-cols-2 gap-3">
                <button type="button" className="btn-secondary" onClick={() => setConfirmDelete(false)} disabled={busy}>Cancelar</button>
                <button type="button" className="btn bg-expense text-white hover:opacity-90" onClick={remove} disabled={busy}>Excluir</button>
              </div>
            </div>
          )}
        </div>
      </form>
    </Sheet>
  )
}
