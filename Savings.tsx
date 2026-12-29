import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { useAuth } from './AuthContext'
import { useCouple } from './CoupleContext'
import { planErrorHint, usePlan } from './PlanContext'
import BoxSheet from './BoxSheet'
import PageHeader from './PageHeader'
import Switch from './Switch'
import { errMsg } from './errors'
import { formatBRL } from './format'
import type { SavingsBox } from './types'

export default function Savings() {
  const { userId } = useAuth()
  const { members, isCouple, setShareSavings } = useCouple()
  const { boxes, boxBalance, loading, error } = usePlan()
  const [sheet, setSheet] = useState<{ box: SavingsBox | null } | null>(null)
  const [shareError, setShareError] = useState<string | null>(null)

  const me = members.find((m) => m.id === userId)
  const partner = members.find((m) => m.id !== userId)
  const partnerName = (partner?.display_name || 'seu par').split(' ')[0]

  const mine = useMemo(() => boxes.filter((b) => b.owner_id === userId), [boxes, userId])
  const theirs = useMemo(() => boxes.filter((b) => b.owner_id !== userId), [boxes, userId])
  const totalMine = mine.reduce((s, b) => s + boxBalance(b.id), 0)
  const totalTheirs = theirs.reduce((s, b) => s + boxBalance(b.id), 0)

  async function toggleShare(v: boolean) {
    setShareError(null)
    try {
      await setShareSavings(v)
    } catch (e) {
      setShareError(errMsg(e))
    }
  }

  function BoxCard({ box }: { box: SavingsBox }) {
    const balance = boxBalance(box.id)
    const pct = box.target ? Math.min(100, (balance / box.target) * 100) : null
    return (
      <li>
        <button type="button" onClick={() => setSheet({ box })} className="card block w-full p-4 text-left transition-colors hover:bg-canvas">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="h-10 w-10 shrink-0 rounded-full" style={{ backgroundColor: box.color }} aria-hidden="true" />
              <div className="min-w-0">
                <p className="truncate font-semibold">{box.name}</p>
                <p className="text-sm text-muted">{box.target ? `Meta ${formatBRL(box.target)}` : 'Sem meta'}</p>
              </div>
            </div>
            <p className="shrink-0 text-lg font-bold tabular-nums">{formatBRL(balance)}</p>
          </div>
          {pct !== null && (
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-canvas" aria-hidden="true">
              <div className="h-full rounded-full" style={{ width: `${Math.max(pct, 2)}%`, backgroundColor: box.color }} />
            </div>
          )}
        </button>
      </li>
    )
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Economias"
        subtitle="Suas caixinhas, como nos bancos digitais"
        right={
          <button type="button" className="btn-primary px-4 py-2.5 text-sm" onClick={() => setSheet({ box: null })}>
            <Plus size={16} aria-hidden="true" /> Nova
          </button>
        }
      />

      {error && <p role="alert" className="rounded-xl bg-expense/10 px-4 py-3 text-sm font-medium text-expense">{planErrorHint(error)}</p>}

      <section className="rounded-3xl bg-brand p-6 text-white">
        <p className="text-sm text-white/70">Total guardado por você</p>
        <p className="mt-1 text-4xl font-bold tabular-nums tracking-tight">{formatBRL(totalMine)}</p>
        <p className="mt-2 text-sm text-white/70">{mine.length} {mine.length === 1 ? 'caixinha' : 'caixinhas'}</p>
      </section>

      {isCouple && me && (
        <section className="card px-5 py-1">
          <Switch
            on={Boolean(me.share_savings)}
            onChange={(v) => void toggleShare(v)}
            label={`Mostrar minhas economias para ${partner ? partnerName : 'meu par'}`}
            hint={me.share_savings ? 'Seu par consegue ver suas caixinhas e saldos, mas não consegue alterar.' : 'Desligado: só você vê suas caixinhas.'}
          />
          {shareError && <p role="alert" className="pb-3 text-sm font-medium text-expense">{shareError}</p>}
        </section>
      )}

      {loading ? (
        <p className="py-10 text-center text-muted" role="status">Carregando…</p>
      ) : mine.length === 0 ? (
        <section className="card p-8 text-center">
          <p className="font-semibold">Nenhuma caixinha ainda</p>
          <p className="mx-auto mt-1 max-w-xs text-sm text-muted">Crie uma caixinha para cada objetivo: viagem, reserva de emergência, presente. Depois é só guardar valores nela.</p>
          <button type="button" className="btn-primary mt-5" onClick={() => setSheet({ box: null })}>
            <Plus size={18} aria-hidden="true" /> Criar caixinha
          </button>
        </section>
      ) : (
        <ul className="space-y-3">
          {mine.map((b) => (
            <BoxCard key={b.id} box={b} />
          ))}
        </ul>
      )}

      {isCouple && partner && (
        <section className="space-y-3">
          <h2 className="px-1 text-sm font-semibold text-muted">Economias de {partnerName}</h2>
          {partner.share_savings ? (
            theirs.length === 0 ? (
              <p className="card p-5 text-sm text-muted">{partnerName} compartilha as economias, mas ainda não criou caixinhas.</p>
            ) : (
              <>
                <p className="card flex items-center justify-between p-4 text-sm">
                  <span className="text-muted">Total guardado por {partnerName}</span>
                  <span className="font-bold tabular-nums">{formatBRL(totalTheirs)}</span>
                </p>
                <ul className="space-y-3">
                  {theirs.map((b) => (
                    <BoxCard key={b.id} box={b} />
                  ))}
                </ul>
              </>
            )
          ) : (
            <p className="card p-5 text-sm text-muted">{partnerName} não está compartilhando as economias.</p>
          )}
        </section>
      )}

      <p className="text-xs text-muted">As caixinhas são controles à parte: guardar ou retirar um valor aqui não altera o “Sobrou” do mês nem os lançamentos.</p>

      {sheet && <BoxSheet key={sheet.box?.id ?? 'nova'} box={sheet.box} onClose={() => setSheet(null)} />}
    </div>
  )
}
