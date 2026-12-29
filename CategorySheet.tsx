import { useState, type FormEvent } from 'react'
import Sheet from './Sheet'
import CurrencyInput from './CurrencyInput'
import { useCouple } from './CoupleContext'
import { CATEGORY_COLORS } from './colors'
import { errMsg } from './errors'
import type { Category, TxType } from './types'

interface Props {
  /** Categoria sendo editada; se vazio, cria uma nova do tipo `kind`. */
  category: Category | null
  kind: TxType
  onClose: () => void
}

export default function CategorySheet({ category, kind, onClose }: Props) {
  const { addCategory, updateCategory, deleteCategory, transactions } = useCouple()
  const [name, setName] = useState(category?.name ?? '')
  const [color, setColor] = useState(category?.color ?? CATEGORY_COLORS[0])
  const [budget, setBudget] = useState(category?.monthly_budget ?? 0)
  const isExpense = (category?.kind ?? kind) === 'expense'
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const inUse = category ? transactions.filter((t) => t.category_id === category.id).length : 0

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return setError('Dê um nome para a categoria.')
    setBusy(true)
    setError(null)
    try {
      const monthly_budget = isExpense && budget > 0 ? budget : null
      if (category) await updateCategory(category.id, { name, color, monthly_budget })
      else await addCategory({ name, kind, color, monthly_budget })
      onClose()
    } catch (err) {
      setError(errMsg(err))
      setBusy(false)
    }
  }

  async function remove() {
    if (!category) return
    setBusy(true)
    try {
      await deleteCategory(category.id)
      onClose()
    } catch (err) {
      setError(errMsg(err))
      setBusy(false)
    }
  }

  return (
    <Sheet title={category ? 'Editar categoria' : kind === 'expense' ? 'Nova categoria de despesa' : 'Nova categoria de receita'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-5" noValidate>
        <div>
          <label className="label" htmlFor="cat-nome">Nome</label>
          <input id="cat-nome" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoFocus={!category} />
        </div>
        {isExpense && (
          <div>
            <label className="label" htmlFor="cat-orc">Limite mensal <span className="font-normal text-muted">(opcional)</span></label>
            <CurrencyInput id="cat-orc" value={budget} onChange={setBudget} />
            <p className="mt-1.5 text-xs text-muted">Quanto vocês querem gastar no máximo por mês nesta categoria. O app avisa quando chegar perto.</p>
          </div>
        )}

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
          {category && !confirmDelete && (
            <button type="button" className="btn-danger w-full" onClick={() => setConfirmDelete(true)} disabled={busy}>Excluir categoria</button>
          )}
          {category && confirmDelete && (
            <div className="rounded-xl border border-expense/30 p-4">
              <p className="mb-3 text-sm font-medium">
                {inUse > 0
                  ? `${inUse} lançamento${inUse > 1 ? 's' : ''} usa${inUse > 1 ? 'm' : ''} esta categoria e ficará${inUse > 1 ? 'ão' : ''} sem categoria. Excluir mesmo assim?`
                  : 'Excluir esta categoria?'}
              </p>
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
