import { useState, type FormEvent } from 'react'
import { useAuth } from './AuthContext'
import { Wordmark } from './Logo'
import { errMsg } from './errors'
import { getStoredInvite } from './invite'

type Mode = 'signin' | 'signup' | 'forgot'

export default function Login() {
  const { signIn, signUp, resetPassword } = useAuth()
  const hasInvite = Boolean(getStoredInvite())
  const [mode, setMode] = useState<Mode>(hasInvite ? 'signup' : 'signin')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  function switchMode(m: Mode) {
    setMode(m)
    setError(null)
    setInfo(null)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setInfo(null)
    if (mode === 'signup' && !name.trim()) return setError('Digite seu nome.')
    if (!email.trim()) return setError('Digite seu e-mail.')
    if (mode !== 'forgot' && password.length < 6) return setError('A senha precisa ter pelo menos 6 caracteres.')

    setBusy(true)
    try {
      if (mode === 'signin') {
        await signIn(email, password)
      } else if (mode === 'signup') {
        const active = await signUp(name, email, password)
        if (!active) {
          setInfo('Conta criada! Enviamos um link de confirmação para o seu e-mail. Confirme e depois entre aqui.')
          setMode('signin')
          setPassword('')
        }
      } else {
        await resetPassword(email)
        setInfo('Se esse e-mail tiver cadastro, você vai receber um link para criar uma nova senha.')
      }
    } catch (err) {
      setError(errMsg(err))
    } finally {
      setBusy(false)
    }
  }

  const title = mode === 'signin' ? 'Entrar' : mode === 'signup' ? 'Criar conta' : 'Recuperar senha'

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col justify-center px-6 py-10">
      <Wordmark className="mb-2 text-3xl" />
      <p className="mb-8 text-muted">As finanças de vocês dois, no mesmo lugar.</p>

      {hasInvite && mode !== 'forgot' && (
        <p className="mb-5 rounded-xl bg-brand-soft px-4 py-3 text-sm font-medium text-brand">
          Você recebeu um convite. Crie sua conta (ou entre) e vamos ligar você ao seu par.
        </p>
      )}

      <form onSubmit={submit} className="card space-y-4 p-6" noValidate>
        <h1 className="text-xl font-bold">{title}</h1>

        {mode === 'signup' && (
          <div>
            <label className="label" htmlFor="nome">Seu nome</label>
            <input id="nome" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" placeholder="Como seu par vai ver você" />
          </div>
        )}

        <div>
          <label className="label" htmlFor="email">E-mail</label>
          <input id="email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" />
        </div>

        {mode !== 'forgot' && (
          <div>
            <label className="label" htmlFor="senha">Senha</label>
            <input
              id="senha"
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              placeholder={mode === 'signup' ? 'Mínimo de 6 caracteres' : undefined}
            />
          </div>
        )}

        {error && <p role="alert" className="rounded-xl bg-expense/10 px-4 py-3 text-sm font-medium text-expense">{error}</p>}
        {info && <p role="status" className="rounded-xl bg-brand-soft px-4 py-3 text-sm font-medium text-brand">{info}</p>}

        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy ? 'Aguarde…' : mode === 'signin' ? 'Entrar' : mode === 'signup' ? 'Criar conta' : 'Enviar link'}
        </button>

        {mode === 'signin' && (
          <button type="button" className="w-full text-center text-sm font-medium text-muted hover:text-brand" onClick={() => switchMode('forgot')}>
            Esqueci minha senha
          </button>
        )}
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        {mode === 'signin' ? (
          <>Ainda não tem conta?{' '}<button type="button" className="font-semibold text-brand" onClick={() => switchMode('signup')}>Criar conta</button></>
        ) : (
          <>Já tem conta?{' '}<button type="button" className="font-semibold text-brand" onClick={() => switchMode('signin')}>Entrar</button></>
        )}
      </p>
    </div>
  )
}
