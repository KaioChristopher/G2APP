import { useMemo, useState, type FormEvent } from 'react'
import Sheet from './Sheet'
import CurrencyInput from './CurrencyInput'
import { useAuth } from './AuthContext'
import { useCouple } from './CoupleContext'
import { usePlan } from './PlanContext'
import { useUI } from './UIContext'
import { CATEGORY_COLORS } from './colors'
import { errMsg } from './errors'
import { formatBRL, formatDateBR, todayISO } from './format'
import type { MoveKind, SavingsBox } from './types'

const KINDS: { value: MoveKind; label: string }[] = [
  { value: 'deposit', label: 'Guardar' },
  { value: 'withdraw', label: 'Retirar' },
  { value: 'yield', label: 'Rendimento' },
]

const KIND_LABEL: Record<MoveKind, string> = { deposit: 'Guardado', withdraw: 'Retirada', yield: 'Rendimento' }

/** Detalhe de uma caixinha (ou criação de uma nova, quando `box` é nulo). */
export default function BoxSheet({ box, onClose }: { box: SavingsBox | null; onClose: () => void }) {
  const { userId } = useAuth()
  const { members } = useCouple()
  const { moves, boxBalance, addBox, updateBox, deleteBox, addMove, deleteMove } = usePlan()
  const { showToast } = useUI()

  const isNew = box === null
  const mine = isNew || box.owner_id === userId
  const ownerName = (members.find((m) => m.id === box?.owner_id)?.display_name || 'Seu par').split(' ')[0]

  const [editing, setEditing] = useState(isNew)
  const [name, setName] = useState(box?.name ?? '')
  const [target, setTarget] = useState(box?.target ?? 0)
  const [color, setColor] = useState(box?.color ?? CATEGORY_COLORS[1])

  const [kind, setKind] = useState<MoveKind>('deposit')
  const [moveAmount, setMoveAmount] = useState(0)
  const [moveDate, setMoveDate] = useState(todayISO())
  const [note, setNote] = useState('')

  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const balance = box ? boxBalance(box.id) : 0
  const pct = box?.target ? Math.min(100, (balance / box.target) * 100) : null
  const history = useMemo(
    () =>
      box
        ? moves
            .filter((m) => m.box_id === box.id)
            .sort((a, b) => (a.date === b.date ? (a.created_at < b.created_at ? 1 : -1) : a.date < b.date ? 1 : -1))
            .slice(0, 30)
        : [],
    [moves, box],
  )

  async function saveBox(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!name.trim()) return setError('Dê um nome para a caixinha.')
    const input = { name, target: target > 0 ? target : null, color }
    setBusy(true)
    try {
      if (box) {
        await updateBox(box.id, input)
        setEditing(false)
        setBusy(false)
        showToast('Caixinha atualizada')
      } else {
        await addBox(input)
        showToast('Caixinha criada')
        onClose()
      }
    } catch (err) {
      setError(errMsg(err))
      setBusy(false)
    }
  }

  async function saveMove(e: FormEvent) {
    e.preventDefault()
    if (!box) return
    setError(null)
    if (moveAmount <= 0) return setError('Informe um valor maior que zero.')
    if (kind === 'withdraw' && moveAmount > balance + 0.001) return setError(`Saldo insuficiente. Você tem ${formatBRL(balance)} nesta caixinha.`)
    setBusy(true)
    try {
      await addMove(box.id, { kind, amount: moveAmount, date: moveDate, note: note.trim() ? note.trim() : null })
      setMoveAmount(0)
      setNote('')
      showToast(kind === 'deposit' ? 'Valor guardado' : kind === 'withdraw' ? 'Retirada registrada' : 'Rendimento registrado')
    } catch (err) {
      setError(errMsg(err))
    } finally {
      setBusy(false)
    }
  }

  async function removeMove(id: string) {
    setError(null)
    try {
      await deleteMove(id)
    } catch (err) {
      setError(errMsg(err))
    }
  }

  async function removeBox() {
    if (!box) return
    setBusy(true)
    try {
      await deleteBox(box.id)
      showToast('Caixinha excluída')
      onClose()
    } catch (err) {
      setError(errMsg(err))
      setBusy(false)
    }
  }

  const title = isNew ? 'Nova caixinha' : mine ? box.name : `${box.name} · ${ownerName}`

  return (
    <Sheet title={title} onClose={onClose}>
      {editing ? (
        <form onSubmit={saveBox} className="space-y-5" noValidate>
          <div>
            <label className="label" htmlFor="box-nome">Nome</label>
            <input id="box-nome" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Viagem, Reserva de emergência" maxLength={40} autoFocus={isNew} />
          </div>
          <div>
            <label className="label" htmlFor="box-meta">Meta <span className="font-normal text-muted">(opcional)</span></label>
            <CurrencyInput id="box-meta" value={target} onChange={setTarget} />
          </div>
          <div>
            <span className="label">Cor</span>
            <div className="flex flex-wrap gap-2.5">
              {CATEGORY_COLORS.map((c) => (
                <button key={c} type="button" onClick={() => setColor(c)} aria-label={`Cor ${c}`} aria-pressed={color === c} className={`h-9 w-9 rounded-full border-2 ${color === c ? 'border-ink' : 'border-transparent'}`} style={{ backgroundColor: c }} />
              ))}
            </div>
          </div>
          {error && <p role="alert" className="rounded-xl bg-expense/10 px-4 py-3 text-sm font-medium text-expense">{error}</p>}
          <div className="grid grid-cols-1 gap-3">
            <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? 'Salvando…' : 'Salvar'}</button>
            {!isNew && (
              <button type="button" className="btn-secondary w-full" onClick={() => setEditing(false)} disabled={busy}>Cancelar</button>
            )}
          </div>
        </form>
      ) : (
        box && (
          <div className="space-y-5">
            <div className="rounded-2xl p-5 text-white" style={{ backgroundColor: box.color }}>
              <p className="text-sm text-white/80">Saldo da caixinha</p>
              <p className="mt-1 text-3xl font-bold tabular-nums">{formatBRL(balance)}</p>
              {pct !== null && box.target && (
                <>
                  <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/25" aria-hidden="true">
                    <div className="h-full rounded-full bg-white" style={{ width: `${Math.max(pct, 2)}%` }} />
                  </div>
                  <p className="mt-2 text-sm text-white/80">
                    {Math.round(pct)}% da meta de {formatBRL(box.target)}
                    {balance < box.target ? ` · faltam ${formatBRL(box.target - balance)}` : ' · meta atingida!'}
                  </p>
                </>
              )}
            </div>

            {mine ? (
              <form onSubmit={saveMove} className="space-y-4" noValidate>
                <div className="grid grid-cols-3 gap-1 rounded-xl bg-canvas p-1" role="group" aria-label="Tipo de movimentação">
                  {KINDS.map((k) => (
                    <button key={k.value} type="button" onClick={() => setKind(k.value)} aria-pressed={kind === k.value} className={`rounded-lg py-2.5 text-sm font-semibold ${kind === k.value ? 'bg-surface text-brand shadow-sm' : 'text-muted'}`}>
                      {k.label}
                    </button>
                  ))}
                </div>
                <div>
                  <label className="label" htmlFor="mov-valor">Valor</label>
                  <CurrencyInput id="mov-valor" value={moveAmount} onChange={setMoveAmount} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label" htmlFor="mov-data">Data</label>
                    <input id="mov-data" type="date" className="input" value={moveDate} onChange={(e) => setMoveDate(e.target.value)} />
                  </div>
                  <div>
                    <label className="label" htmlFor="mov-obs">Nota</label>
                    <input id="mov-obs" className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Opcional" maxLength={200} />
                  </div>
                </div>
                {error && <p role="alert" className="rounded-xl bg-expense/10 px-4 py-3 text-sm font-medium text-expense">{error}</p>}
                <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? 'Salvando…' : kind === 'deposit' ? 'Guardar valor' : kind === 'withdraw' ? 'Retirar valor' : 'Registrar rendimento'}</button>
              </form>
            ) : (
              <p className="rounded-xl bg-canvas px-4 py-3 text-sm text-muted">Esta caixinha é de {ownerName}. Você pode ver, mas só quem criou pode alterar.</p>
            )}

            <section>
              <h3 className="mb-1 text-sm font-semibold text-muted">Histórico</h3>
              {history.length === 0 ? (
                <p className="text-sm text-muted">Nenhuma movimentação ainda.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {history.map((m) => (
                    <li key={m.id} className="flex items-center gap-3 py-2.5 text-sm">
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{KIND_LABEL[m.kind]}{m.note ? ` · ${m.note}` : ''}</span>
                        <span className="block text-xs text-muted">{formatDateBR(m.date)}</span>
                      </span>
                      <span className={`shrink-0 font-semibold tabular-nums ${m.kind === 'withdraw' ? 'text-expense' : 'text-income'}`}>
                        {m.kind === 'withdraw' ? '− ' : '+ '}
                        {formatBRL(m.amount)}
                      </span>
                      {mine && (
                        <button type="button" onClick={() => void removeMove(m.id)} className="shrink-0 rounded-lg px-2 py-1 text-xs font-medium text-muted hover:bg-canvas hover:text-expense" aria-label="Excluir movimentação">
                          Excluir
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {mine && (
              <div className="space-y-3 border-t border-line pt-4">
                <button type="button" className="btn-secondary w-full" onClick={() => setEditing(true)}>Editar caixinha</button>
                {!confirmDelete ? (
                  <button type="button" className="btn-danger w-full" onClick={() => setConfirmDelete(true)}>Excluir caixinha</button>
                ) : (
                  <div className="rounded-xl border border-expense/30 p-4">
                    <p className="mb-3 text-sm font-medium">Excluir esta caixinha e todo o histórico dela?</p>
                    <div className="grid grid-cols-2 gap-3">
                      <button type="button" className="btn-secondary" onClick={() => setConfirmDelete(false)} disabled={busy}>Cancelar</button>
                      <button type="button" className="btn bg-expense text-white hover:opacity-90" onClick={() => void removeBox()} disabled={busy}>Excluir</button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )
      )}
    </Sheet>
  )
}
