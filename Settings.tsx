import { useState } from 'react'
import { Check, Copy, Plus, RefreshCw, Share2 } from 'lucide-react'
import { useAuth } from './AuthContext'
import { useCouple } from './CoupleContext'
import PageHeader from './PageHeader'
import CategorySheet from './CategorySheet'
import NotificationsCard from './NotificationsCard'
import Switch from './Switch'
import { errMsg } from './errors'
import { formatBRL } from './format'
import { formatInvite, inviteLink } from './invite'
import type { Category, TxType } from './types'

export default function SettingsPage() {
  const { profile, email, updateDisplayName, signOut } = useAuth()
  const { couple, members, categories, live, isCouple, regenerateInvite, setMode, setShareSavings } = useCouple()

  const [name, setName] = useState(profile?.display_name ?? '')
  const [nameMsg, setNameMsg] = useState<string | null>(null)
  const [copied, setCopied] = useState<'code' | 'link' | null>(null)
  const [inviteError, setInviteError] = useState<string | null>(null)
  const [confirmRegen, setConfirmRegen] = useState(false)
  const [confirmSolo, setConfirmSolo] = useState(false)
  const [modeError, setModeError] = useState<string | null>(null)
  const [catSheet, setCatSheet] = useState<{ category: Category | null; kind: TxType } | null>(null)

  const me = members.find((m) => m.id === profile?.id)
  const complete = members.length >= 2
  const code = couple?.invite_code ?? ''

  async function saveName() {
    setNameMsg(null)
    if (!name.trim()) return setNameMsg('O nome não pode ficar vazio.')
    try {
      await updateDisplayName(name)
      setNameMsg('Nome atualizado.')
    } catch (e) {
      setNameMsg(errMsg(e))
    }
  }

  async function copy(text: string, what: 'code' | 'link') {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(what)
      window.setTimeout(() => setCopied(null), 2000)
    } catch {
      setInviteError('Não foi possível copiar. Selecione e copie manualmente.')
    }
  }

  async function share() {
    const link = inviteLink(code)
    if (navigator.share) {
      try {
        await navigator.share({ title: 'G2APP', text: 'Vem organizar as finanças comigo no G2APP:', url: link })
        return
      } catch {
        /* cancelado: cai para copiar */
      }
    }
    await copy(link, 'link')
  }

  async function regen() {
    setInviteError(null)
    try {
      await regenerateInvite()
      setConfirmRegen(false)
    } catch (e) {
      setInviteError(errMsg(e))
    }
  }

  async function changeMode(mode: 'solo' | 'couple') {
    setModeError(null)
    try {
      await setMode(mode)
      setConfirmSolo(false)
    } catch (e) {
      setModeError(errMsg(e))
    }
  }

  const expenseCats = categories.filter((c) => c.kind === 'expense')
  const incomeCats = categories.filter((c) => c.kind === 'income')

  return (
    <div className="space-y-5">
      <PageHeader title="Configurações" />

      <section className="card space-y-3 p-5">
        <h2 className="font-bold">Seu perfil</h2>
        <div>
          <label className="label" htmlFor="perfil-nome">Seu nome</label>
          <div className="flex gap-2">
            <input id="perfil-nome" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
            <button type="button" className="btn-secondary shrink-0" onClick={() => void saveName()}>Salvar</button>
          </div>
          {nameMsg && <p role="status" className="mt-2 text-sm text-muted">{nameMsg}</p>}
        </div>
        <p className="text-sm text-muted">Conectado como {email}</p>
      </section>

      <section className="card space-y-4 p-5">
        <div>
          <h2 className="font-bold">{couple?.name ?? 'Seu espaço'}</h2>
          <p className="mt-0.5 text-sm text-muted">{isCouple ? 'Modo casal: vocês dois veem os mesmos lançamentos.' : 'Modo individual: só você usa este espaço.'}</p>
          <ul className="mt-3 space-y-2">
            {members.map((m) => (
              <li key={m.id} className="flex items-center justify-between text-sm">
                <span className="font-medium">{m.display_name || 'Sem nome'}</span>
                {m.id === profile?.id && <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand">você</span>}
              </li>
            ))}
            {isCouple && !complete && <li className="text-sm text-muted">Aguardando seu par entrar…</li>}
          </ul>
        </div>

        {!isCouple && (
          <div className="rounded-xl bg-canvas p-4">
            <p className="text-sm font-medium">Quer dividir com alguém?</p>
            <p className="mt-0.5 text-sm text-muted">Passe para o modo casal e convide seu par. Tudo o que você já lançou continua aqui.</p>
            <button type="button" className="btn-primary mt-3 w-full" onClick={() => void changeMode('couple')}>Passar a usar em casal</button>
          </div>
        )}

        {isCouple && !complete && (
          <div className="rounded-xl bg-canvas p-4">
            <p className="text-sm font-medium">Convide seu par</p>
            <p className="mt-0.5 text-sm text-muted">Envie o link ou o código. Ao entrar, os dois passam a ver os mesmos dados.</p>
            <p className="my-4 select-all text-center text-2xl font-bold tracking-[0.2em] text-brand">{formatInvite(code)}</p>
            <div className="grid grid-cols-2 gap-3">
              <button type="button" className="btn-secondary" onClick={() => void copy(code, 'code')}>
                {copied === 'code' ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />} {copied === 'code' ? 'Copiado' : 'Copiar código'}
              </button>
              <button type="button" className="btn-primary" onClick={() => void share()}>
                {copied === 'link' ? <Check size={16} aria-hidden="true" /> : <Share2 size={16} aria-hidden="true" />} {copied === 'link' ? 'Link copiado' : 'Enviar convite'}
              </button>
            </div>
            {inviteError && <p role="alert" className="mt-3 text-sm font-medium text-expense">{inviteError}</p>}
            {!confirmRegen ? (
              <button type="button" className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-brand" onClick={() => setConfirmRegen(true)}>
                <RefreshCw size={14} aria-hidden="true" /> Gerar novo código
              </button>
            ) : (
              <div className="mt-3 rounded-lg border border-line bg-surface p-3 text-sm">
                <p className="mb-2">O código atual deixa de funcionar. Gerar outro?</p>
                <div className="flex gap-2">
                  <button type="button" className="btn-secondary px-4 py-2 text-sm" onClick={() => setConfirmRegen(false)}>Cancelar</button>
                  <button type="button" className="btn-primary px-4 py-2 text-sm" onClick={() => void regen()}>Gerar novo</button>
                </div>
              </div>
            )}

            <div className="mt-4 border-t border-line pt-3">
              {!confirmSolo ? (
                <button type="button" className="text-sm font-medium text-muted hover:text-brand" onClick={() => setConfirmSolo(true)}>Voltar a usar sozinho(a)</button>
              ) : (
                <div className="text-sm">
                  <p className="mb-2">Os convites deixam de funcionar. Voltar para o modo individual?</p>
                  <div className="flex gap-2">
                    <button type="button" className="btn-secondary px-4 py-2 text-sm" onClick={() => setConfirmSolo(false)}>Cancelar</button>
                    <button type="button" className="btn-primary px-4 py-2 text-sm" onClick={() => void changeMode('solo')}>Voltar ao individual</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {isCouple && complete && <p className="rounded-xl bg-brand-soft px-4 py-3 text-sm font-medium text-brand">Vocês dois estão conectados. Tudo que um lança aparece na hora para o outro.</p>}

        {modeError && <p role="alert" className="text-sm font-medium text-expense">{modeError}</p>}
      </section>

      {isCouple && me && (
        <section className="card px-5 py-1">
          <Switch
            on={Boolean(me.share_savings)}
            onChange={(v) => void setShareSavings(v).catch((e) => setModeError(errMsg(e)))}
            label="Mostrar minhas economias para meu par"
            hint={me.share_savings ? 'Seu par vê suas caixinhas e saldos, sem poder alterar.' : 'Desligado: só você vê suas caixinhas.'}
          />
        </section>
      )}

      {isCouple && <NotificationsCard />}

      <CategoryList title="Categorias de despesas" kind="expense" items={expenseCats} onOpen={(category) => setCatSheet({ category, kind: 'expense' })} />
      <CategoryList title="Categorias de receitas" kind="income" items={incomeCats} onOpen={(category) => setCatSheet({ category, kind: 'income' })} />

      <section className="card space-y-4 p-5">
        <h2 className="font-bold">Conta</h2>
        <p className="flex items-center gap-2 text-sm text-muted">
          <span className={`h-2 w-2 rounded-full ${live ? 'bg-brand' : 'bg-amber-500'}`} aria-hidden="true" />
          {live ? 'Sincronização em tempo real ativa' : 'Reconectando à sincronização…'}
        </p>
        <button type="button" className="btn-secondary w-full" onClick={() => void signOut()}>Sair da conta</button>
      </section>

      {catSheet && <CategorySheet key={catSheet.category?.id ?? `nova-${catSheet.kind}`} category={catSheet.category} kind={catSheet.kind} onClose={() => setCatSheet(null)} />}
    </div>
  )
}

function CategoryList({ title, kind, items, onOpen }: { title: string; kind: TxType; items: Category[]; onOpen: (c: Category | null) => void }) {
  return (
    <section className="card p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-bold">{title}</h2>
        <button type="button" className="btn-ghost" onClick={() => onOpen(null)} aria-label={`Nova categoria de ${kind === 'expense' ? 'despesa' : 'receita'}`}>
          <Plus size={16} aria-hidden="true" /> Nova
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {items.map((c) => (
          <button key={c.id} type="button" className="chip" onClick={() => onOpen(c)} aria-label={`Editar categoria ${c.name}`}>
            <span className="mr-2 h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.color }} aria-hidden="true" />
            {c.name}
            {c.monthly_budget ? <span className="ml-1.5 text-xs text-muted">· até {formatBRL(c.monthly_budget)}</span> : null}
          </button>
        ))}
        {items.length === 0 && <p className="text-sm text-muted">Nenhuma categoria ainda.</p>}
      </div>
    </section>
  )
}
