import { useState, type FormEvent } from 'react'
import { useAuth } from './AuthContext'
import { Wordmark } from './Logo'
import { supabase } from './supabase'
import { errMsg } from './errors'
import { clearStoredInvite, getStoredInvite } from './invite'

type Busy = 'solo' | 'couple' | 'join' | null

export default function Onboarding() {
  const { profile, refreshProfile, signOut } = useAuth()
  const storedInvite = getStoredInvite()
  const [spaceName, setSpaceName] = useState('')
  const [code, setCode] = useState(storedInvite)
  const [busy, setBusy] = useState<Busy>(null)
  const [error, setError] = useState<string | null>(null)

  async function create(mode: 'solo' | 'couple') {
    setBusy(mode)
    setError(null)
    const { error: err } = await supabase.rpc('create_couple', { p_name: spaceName.trim() || null, p_mode: mode })
    if (err) {
      setError(errMsg(err))
      setBusy(null)
      return
    }
    clearStoredInvite()
    await refreshProfile()
  }

  async function join(e: FormEvent) {
    e.preventDefault()
    if (!code.trim()) return setError('Digite o código que seu par enviou.')
    setBusy('join')
    setError(null)
    const { error: err } = await supabase.rpc('join_couple', { p_code: code })
    if (err) {
      setError(errMsg(err))
      setBusy(null)
      return
    }
    clearStoredInvite()
    await refreshProfile()
  }

  const name = profile?.display_name?.split(' ')[0]

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col justify-center px-6 py-10">
      <Wordmark className="mb-2 text-3xl" />
      <h1 className="mb-1 mt-6 text-2xl font-bold">{name ? `Olá, ${name}!` : 'Bem-vindo!'}</h1>
      <p className="mb-6 text-muted">Como você quer usar o G2APP?</p>

      {error && <p role="alert" className="mb-4 rounded-xl bg-expense/10 px-4 py-3 text-sm font-medium text-expense">{error}</p>}

      <form onSubmit={join} className={`card mb-4 space-y-3 p-5 ${storedInvite ? 'border-brand ring-2 ring-brand/15' : ''}`}>
        <h2 className="font-bold">Tenho um convite</h2>
        <p className="text-sm text-muted">Use o código ou o link que seu par enviou para entrar no mesmo espaço.</p>
        <input
          className="input text-center text-lg font-semibold uppercase tracking-widest"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="XXXXX-XXXXX"
          autoCapitalize="characters"
          autoComplete="off"
          aria-label="Código de convite"
        />
        <button type="submit" className="btn-primary w-full" disabled={busy !== null}>{busy === 'join' ? 'Entrando…' : 'Entrar com o código'}</button>
      </form>

      <section className="card space-y-3 p-5">
        <h2 className="font-bold">Criar meu espaço</h2>
        <input className="input" value={spaceName} onChange={(e) => setSpaceName(e.target.value)} placeholder="Nome do espaço (opcional)" maxLength={40} aria-label="Nome do espaço" />
        <button type="button" className="btn-primary w-full" disabled={busy !== null} onClick={() => void create('solo')}>
          {busy === 'solo' ? 'Criando…' : 'Usar sozinho(a)'}
        </button>
        <button type="button" className="btn-secondary w-full" disabled={busy !== null} onClick={() => void create('couple')}>
          {busy === 'couple' ? 'Criando…' : 'Usar em casal (convido depois)'}
        </button>
        <p className="text-xs text-muted">Dá para mudar de sozinho para casal quando quiser, em Configurações.</p>
      </section>

      <button type="button" onClick={() => void signOut()} className="mt-6 text-center text-sm font-medium text-muted hover:text-brand">Sair da conta</button>
    </div>
  )
}
