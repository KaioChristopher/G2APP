import { useState, type FormEvent } from 'react'
import Sheet from './Sheet'
import CurrencyInput from './CurrencyInput'
import { usePlan } from './PlanContext'
import { useUI } from './UIContext'
import { errMsg } from './errors'
import { formatBRL, formatDateBR, todayISO } from './format'
import { PAY_METHODS, type Bill, type PayMethod } from './types'

export default function PayBillSheet({ bill, onClose }: { bill: Bill; onClose: () => void }) {
  const { cards, payBill } = usePlan()
  const { showToast } = useUI()
  const [amount, setAmount] = useState(bill.amount)
  const [paidOn, setPaidOn] = useState(todayISO())
  const [method, setMethod] = useState<PayMethod | null>(null)
  const [cardId, setCardId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (amount <= 0) return setError('Informe o valor pago.')
    if (!paidOn) return setError('Escolha a data do pagamento.')
    setBusy(true)
    try {
      await payBill(bill.id, { paid_on: paidOn, amount, method, card_id: method === 'card' ? cardId : null })
      showToast(bill.recurrence === 'monthly' ? 'Conta paga. A próxima já foi criada.' : 'Conta paga e lançada nas despesas')
      onClose()
    } catch (err) {
      setError(errMsg(err))
      setBusy(false)
    }
  }

  return (
    <Sheet title="Pagar conta" onClose={onClose}>
      <form onSubmit={submit} className="space-y-5" noValidate>
        <div className="rounded-xl bg-canvas p-4">
          <p className="font-semibold">{bill.description}</p>
          <p className="text-sm text-muted">Vencimento em {formatDateBR(bill.due_date)} · {formatBRL(bill.amount)}</p>
        </div>

        <div>
          <label className="label" htmlFor="pagar-valor">Valor pago</label>
          <CurrencyInput id="pagar-valor" value={amount} onChange={setAmount} />
        </div>

        <div>
          <label className="label" htmlFor="pagar-data">Data do pagamento</label>
          <input id="pagar-data" type="date" className="input" value={paidOn} onChange={(e) => setPaidOn(e.target.value)} />
        </div>

        <div>
          <span className="label">Forma de pagamento <span className="font-normal text-muted">(opcional)</span></span>
          <div className="flex flex-wrap gap-2">
            {PAY_METHODS.map((m) => (
              <button
                key={m.value}
                type="button"
                onClick={() => setMethod(method === m.value ? null : m.value)}
                aria-pressed={method === m.value}
                className={`chip ${method === m.value ? 'chip-on' : ''}`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {method === 'card' && cards.length > 0 && (
          <div>
            <span className="label">Qual cartão?</span>
            <div className="flex flex-wrap gap-2">
              {cards.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCardId(cardId === c.id ? null : c.id)}
                  aria-pressed={cardId === c.id}
                  className={`chip ${cardId === c.id ? 'chip-on' : ''}`}
                >
                  <span className="mr-2 h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.color }} aria-hidden="true" />
                  {c.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <p className="text-sm text-muted">O pagamento vira uma despesa nos Lançamentos e aparece para os dois.</p>

        {error && <p role="alert" className="rounded-xl bg-expense/10 px-4 py-3 text-sm font-medium text-expense">{error}</p>}

        <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? 'Registrando…' : 'Confirmar pagamento'}</button>
      </form>
    </Sheet>
  )
}
