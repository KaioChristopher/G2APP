import { useState, type FormEvent } from 'react'
import Sheet from './Sheet'
import CurrencyInput from './CurrencyInput'
import { useCouple } from './CoupleContext'
import { usePlan } from './PlanContext'
import { useUI } from './UIContext'
import { errMsg } from './errors'
import { formatDateBR, todayISO } from './format'
import type { Bill } from './types'

export default function BillSheet({ bill, onClose, onPay }: { bill: Bill | null; onClose: () => void; onPay?: (b: Bill) => void }) {
  const { categories } = useCouple()
  const { addBill, updateBill, deleteBill } = usePlan()
  const { showToast } = useUI()
  const [description, setDescription] = useState(bill?.description ?? '')
  const [amount, setAmount] = useState(bill?.amount ?? 0)
  const [dueDate, setDueDate] = useState(bill?.due_date ?? todayISO())
  const [categoryId, setCategoryId] = useState<string | null>(bill?.category_id ?? null)
  const [monthly, setMonthly] = useState(bill?.recurrence === 'monthly')
  const [notes, setNotes] = useState(bill?.notes ?? '')
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const options = categories.filter((c) => c.kind === 'expense')
  const paid = Boolean(bill?.paid_at)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!description.trim()) return setError('Dê um nome para a conta.')
    if (amount <= 0) return setError('Informe um valor maior que zero.')
    if (!dueDate) return setError('Escolha a data de vencimento.')
    const input = {
      description,
      amount,
      due_date: dueDate,
      category_id: categoryId,
      recurrence: monthly ? ('monthly' as const) : ('none' as const),
      notes: notes.trim() ? notes.trim() : null,
    }
    setBusy(true)
    try {
      if (bill) await updateBill(bill.id, input)
      else await addBill(input)
      showToast(bill ? 'Conta atualizada' : 'Conta cadastrada')
      onClose()
    } catch (err) {
      setError(errMsg(err))
      setBusy(false)
    }
  }

  async function remove() {
    if (!bill) return
    setBusy(true)
    try {
      await deleteBill(bill.id)
      showToast('Conta excluída')
      onClose()
    } catch (err) {
      setError(errMsg(err))
      setBusy(false)
    }
  }

  return (
    <Sheet title={bill ? 'Editar conta' : 'Nova conta a pagar'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-5" noValidate>
        {paid && bill?.paid_at && <p className="rounded-xl bg-brand-soft px-4 py-3 text-sm font-medium text-brand">Conta paga em {formatDateBR(bill.paid_at)}.</p>}

        <div>
          <label className="label" htmlFor="conta-nome">Nome</label>
          <input id="conta-nome" className="input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Ex.: Aluguel, Conta de luz" maxLength={120} autoFocus={!bill} />
        </div>

        <div>
          <label className="label" htmlFor="conta-valor">Valor</label>
          <CurrencyInput id="conta-valor" value={amount} onChange={setAmount} />
        </div>

        <div>
          <label className="label" htmlFor="conta-venc">Vencimento</label>
          <input id="conta-venc" type="date" className="input" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        </div>

        <div>
          <span className="label">Categoria</span>
          <div className="flex flex-wrap gap-2">
            {options.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategoryId(categoryId === c.id ? null : c.id)}
                aria-pressed={categoryId === c.id}
                className={`chip ${categoryId === c.id ? 'chip-on' : ''}`}
              >
                <span className="mr-2 h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.color }} aria-hidden="true" />
                {c.name}
              </button>
            ))}
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-line px-4 py-3">
          <input type="checkbox" checked={monthly} onChange={(e) => setMonthly(e.target.checked)} className="h-5 w-5 accent-[#17483A]" />
          <span>
            <span className="block font-medium">Repetir todo mês</span>
            <span className="block text-sm text-muted">Ao pagar, a próxima conta é criada sozinha.</span>
          </span>
        </label>

        <div>
          <label className="label" htmlFor="conta-obs">Observações <span className="font-normal text-muted">(opcional)</span></label>
          <textarea id="conta-obs" className="input min-h-[72px] resize-y" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} />
        </div>

        {error && <p role="alert" className="rounded-xl bg-expense/10 px-4 py-3 text-sm font-medium text-expense">{error}</p>}

        <div className="space-y-3">
          <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? 'Salvando…' : 'Salvar'}</button>
          {bill && !paid && onPay && (
            <button type="button" className="btn-secondary w-full" onClick={() => onPay(bill)} disabled={busy}>Marcar como paga</button>
          )}
          {bill && !confirmDelete && (
            <button type="button" className="btn-danger w-full" onClick={() => setConfirmDelete(true)} disabled={busy}>Excluir conta</button>
          )}
          {bill && confirmDelete && (
            <div className="rounded-xl border border-expense/30 p-4">
              <p className="mb-3 text-sm font-medium">Excluir esta conta? Se ela já foi paga, o lançamento da despesa continua.</p>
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
