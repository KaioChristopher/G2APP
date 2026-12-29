import { useState, type FormEvent } from 'react'
import Sheet from './Sheet'
import CurrencyInput from './CurrencyInput'
import { useCouple } from './CoupleContext'
import { useUI } from './UIContext'
import { usePlan } from './PlanContext'
import { errMsg } from './errors'
import { todayISO } from './format'
import { PAY_METHODS, type PayMethod, type TxType } from './types'

const LAST_METHOD_KEY = 'g2app.forma'
const LAST_CARD_KEY = 'g2app.cartao'

function readLastCard(): string | null {
  try {
    return localStorage.getItem(LAST_CARD_KEY)
  } catch {
    return null
  }
}

function saveLastCard(id: string) {
  try {
    localStorage.setItem(LAST_CARD_KEY, id)
  } catch {
    /* sem armazenamento: tudo bem */
  }
}

function readLastMethod(): PayMethod | null {
  try {
    const v = localStorage.getItem(LAST_METHOD_KEY)
    return PAY_METHODS.some((m) => m.value === v) ? (v as PayMethod) : null
  } catch {
    return null
  }
}

function saveLastMethod(m: PayMethod) {
  try {
    localStorage.setItem(LAST_METHOD_KEY, m)
  } catch {
    /* sem armazenamento: tudo bem */
  }
}

export default function TransactionSheet() {
  const { composer } = useUI()
  if (!composer.open) return null
  return <Form key={composer.tx?.id ?? `novo-${composer.type}`} />
}

function Form() {
  const { composer, closeComposer, showToast } = useUI()
  const { categories, addTransaction, updateTransaction, deleteTransaction, byLabel } = useCouple()
  const { cards } = usePlan()
  const tx = composer.tx

  const [type, setType] = useState<TxType>(tx?.type ?? composer.type)
  const [description, setDescription] = useState(tx?.description ?? '')
  const [amount, setAmount] = useState(tx?.amount ?? 0)
  const [date, setDate] = useState(tx?.date ?? todayISO())
  const [categoryId, setCategoryId] = useState<string | null>(tx?.category_id ?? null)
  const [method, setMethod] = useState<PayMethod | null>(tx ? tx.payment_method : readLastMethod())
  const [cardChoice, setCardChoice] = useState<string | null>(tx ? tx.card_id ?? null : readLastCard())
  // só vale se o cartão ainda existir
  const cardId = cardChoice && cards.some((c) => c.id === cardChoice) ? cardChoice : null
  const [notes, setNotes] = useState(tx?.notes ?? '')
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const options = categories.filter((c) => c.kind === type)

  function changeType(next: TxType) {
    if (next === type) return
    setType(next)
    setCategoryId(null)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!description.trim()) return setError('Dê um nome para o lançamento.')
    if (amount <= 0) return setError('Informe um valor maior que zero.')
    if (!date) return setError('Escolha a data.')

    const input = {
      type,
      description: description.trim(),
      amount,
      date,
      category_id: categoryId,
      payment_method: type === 'expense' ? method : null,
      card_id: type === 'expense' && method === 'card' ? cardId : null,
      notes: notes.trim() ? notes.trim() : null,
    }
    setSaving(true)
    try {
      if (tx) await updateTransaction(tx.id, input)
      else await addTransaction(input)
      if (input.payment_method) saveLastMethod(input.payment_method)
      if (input.card_id) saveLastCard(input.card_id)
      showToast(tx ? 'Alterações salvas' : type === 'income' ? 'Receita salva' : 'Despesa salva')
      closeComposer()
    } catch (err) {
      setError(errMsg(err))
      setSaving(false)
    }
  }

  async function remove() {
    if (!tx) return
    setSaving(true)
    try {
      await deleteTransaction(tx.id)
      showToast('Lançamento excluído')
      closeComposer()
    } catch (err) {
      setError(errMsg(err))
      setSaving(false)
    }
  }

  return (
    <Sheet title={tx ? 'Editar lançamento' : 'Novo lançamento'} onClose={closeComposer}>
      <form onSubmit={submit} className="space-y-5" noValidate>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-canvas p-1" role="group" aria-label="Tipo de lançamento">
          {(['expense', 'income'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => changeType(t)}
              aria-pressed={type === t}
              className={`rounded-lg py-2.5 text-sm font-semibold transition-colors ${type === t ? 'bg-surface text-brand shadow-sm' : 'text-muted'}`}
            >
              {t === 'expense' ? 'Despesa' : 'Receita'}
            </button>
          ))}
        </div>

        <div>
          <label className="label" htmlFor="tx-valor">Valor</label>
          <CurrencyInput id="tx-valor" value={amount} onChange={setAmount} autoFocus={!tx} />
        </div>

        <div>
          <label className="label" htmlFor="tx-nome">Nome</label>
          <input
            id="tx-nome"
            className="input"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={type === 'expense' ? 'Ex.: Conta de energia' : 'Ex.: Salário de dezembro'}
            maxLength={120}
          />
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
            {options.length === 0 && <p className="text-sm text-muted">Nenhuma categoria. Crie em Configurações.</p>}
          </div>
        </div>

        {type === 'expense' && (
          <div>
            <span className="label">Forma de pagamento</span>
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
        )}

        {type === 'expense' && method === 'card' && (
          <div>
            <span className="label">Qual cartão?</span>
            {cards.length === 0 ? (
              <p className="text-sm text-muted">Nenhum cartão cadastrado. Cadastre em Mais → Cartões.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {cards.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCardChoice(cardId === c.id ? null : c.id)}
                    aria-pressed={cardId === c.id}
                    className={`chip ${cardId === c.id ? 'chip-on' : ''}`}
                  >
                    <span className="mr-2 h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.color }} aria-hidden="true" />
                    {c.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div>
          <label className="label" htmlFor="tx-data">Data</label>
          <input id="tx-data" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>

        <div>
          <label className="label" htmlFor="tx-obs">Observações <span className="font-normal text-muted">(opcional)</span></label>
          <textarea id="tx-obs" className="input min-h-[84px] resize-y" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} />
        </div>

        {tx && <p className="text-sm text-muted">Cadastrado por {byLabel(tx.created_by)}.</p>}

        {error && <p role="alert" className="rounded-xl bg-expense/10 px-4 py-3 text-sm font-medium text-expense">{error}</p>}

        <div className="space-y-3">
          <button type="submit" className="btn-primary w-full" disabled={saving}>
            {saving ? 'Salvando…' : 'Salvar'}
          </button>
          {tx && !confirmDelete && (
            <button type="button" className="btn-danger w-full" onClick={() => setConfirmDelete(true)} disabled={saving}>
              Excluir lançamento
            </button>
          )}
          {tx && confirmDelete && (
            <div className="rounded-xl border border-expense/30 p-4">
              <p className="mb-3 text-sm font-medium">Excluir este lançamento? Isso também some para o seu par.</p>
              <div className="grid grid-cols-2 gap-3">
                <button type="button" className="btn-secondary" onClick={() => setConfirmDelete(false)} disabled={saving}>Cancelar</button>
                <button type="button" className="btn bg-expense text-white hover:opacity-90" onClick={remove} disabled={saving}>Excluir</button>
              </div>
            </div>
          )}
        </div>
      </form>
    </Sheet>
  )
}
