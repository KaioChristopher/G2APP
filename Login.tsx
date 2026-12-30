import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, Lock, Mail, User } from 'lucide-react'
import { useAuth } from './AuthContext'
import { Alert, AuthLayout, PasswordField, StrengthMeter, SubmitButton, TextField } from './AuthUI'
import { errMsg } from './errors'
import { getStoredInvite } from './invite'

type Mode = 'signin' | 'signup' | 'forgot'
type Done = null | 'confirm' | 'reset'

interface FieldErrors {
  name?: string
  email?: string
  password?: string
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const RESEND_SECONDS = 30

const COPY: Record<Mode, { title: string; subtitle: string; button: string; busy: string }> = {
  signin: { title: 'Bem-vindo de volta', subtitle: 'Entre para ver suas finanças.', button: 'Entrar', busy: 'Entrando…' },
  signup: { title: 'Crie sua conta', subtitle: 'Leva menos de um minuto.', button: 'Criar conta', busy: 'Criando conta…' },
  forgot: { title: 'Recuperar senha', subtitle: 'Informe seu e-mail e enviaremos um link para criar uma nova senha.', button: 'Enviar link', busy: 'Enviando…' },
}

export default function Login() {
  const { signIn, signUp, resetPassword, linkNotice, clearLinkNotice } = useAuth()
  const hasInvite = Boolean(getStoredInvite())

  const [mode, setMode] = useState<Mode>(linkNotice ? 'forgot' : hasInvite ? 'signup' : 'signin')
  const [notice, setNotice] = useState<string | null>(linkNotice)
  const [done, setDone] = useState<Done>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [cooldown, setCooldown] = useState(0)

  const nameRef = useRef<HTMLInputElement>(null)
  const emailRef = useRef<HTMLInputElement>(null)
  const passRef = useRef<HTMLInputElement>(null)

  // contagem regressiva do botão "Reenviar"
  useEffect(() => {
    if (cooldown <= 0) return
    const t = window.setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => window.clearTimeout(t)
  }, [cooldown])

  function switchMode(next: Mode) {
    setMode(next)
    setNotice(null)
    clearLinkNotice()
    setDone(null)
    setError(null)
    setFieldErrors({})
    setPassword('')
  }

  function validate(): FieldErrors {
    const errs: FieldErrors = {}
    if (mode === 'signup' && !name.trim()) errs.name = 'Digite seu nome.'
    if (!email.trim()) errs.email = 'Digite seu e-mail.'
    else if (!EMAIL_RE.test(email.trim())) errs.email = 'Digite um e-mail válido.'
    if (mode !== 'forgot') {
      if (!password) errs.password = 'Digite sua senha.'
      else if (password.length < 6) errs.password = 'A senha precisa ter pelo menos 6 caracteres.'
    }
    return errs
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    setError(null)

    const errs = validate()
    setFieldErrors(errs)
    if (errs.name) return nameRef.current?.focus()
    if (errs.email) return emailRef.current?.focus()
    if (errs.password) return passRef.current?.focus()

    setBusy(true)
    try {
      if (mode === 'signin') {
        await signIn(email, password)
      } else if (mode === 'signup') {
        const active = await signUp(name, email, password)
        if (!active) {
          setPassword('')
          setDone('confirm')
        }
      } else {
        await resetPassword(email)
        setNotice(null)
        setCooldown(RESEND_SECONDS)
        setDone('reset')
      }
    } catch (err) {
      setError(errMsg(err))
    } finally {
      setBusy(false)
    }
  }

  async function resend() {
    if (busy || cooldown > 0) return
    setBusy(true)
    setError(null)
    try {
      await resetPassword(email)
      setCooldown(RESEND_SECONDS)
    } catch (err) {
      setError(errMsg(err))
    } finally {
      setBusy(false)
    }
  }

  /* ------------------------- Telas de confirmação ------------------------- */

  if (done) {
    const isReset = done === 'reset'
    return (
      <AuthLayout>
        <div className="card space-y-5 p-6 text-center sm:p-8">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-soft text-brand" aria-hidden="true">
            <Mail size={26} />
          </span>
          <div>
            <h1 className="text-xl font-bold">{isReset ? 'Confira seu e-mail' : 'Confirme seu e-mail'}</h1>
            <p className="mt-2 text-muted">
              {isReset ? 'Se ' : 'Enviamos um link de confirmação para '}
              <span className="font-semibold text-ink">{email.trim()}</span>
              {isReset ? ' tiver cadastro, você vai receber um link para criar uma nova senha.' : '. Abra o e-mail e toque no link para ativar sua conta. Depois é só entrar.'}
            </p>
            <p className="mt-2 text-sm text-muted">Não chegou? Olhe também a caixa de spam.</p>
          </div>

          {error && <Alert tone="error">{error}</Alert>}

          {isReset && (
            <button type="button" className="btn-secondary w-full" onClick={() => void resend()} disabled={busy || cooldown > 0}>
              {cooldown > 0 ? `Reenviar em ${cooldown}s` : busy ? 'Enviando…' : 'Reenviar link'}
            </button>
          )}
          <button type="button" className="btn-primary w-full" onClick={() => switchMode('signin')}>Ir para o login</button>
        </div>
      </AuthLayout>
    )
  }

  /* ------------------------------ Formulário ------------------------------ */

  const copy = COPY[mode]

  return (
    <AuthLayout>
      {hasInvite && mode !== 'forgot' && (
        <div className="mb-5">
          <Alert tone="info">Você recebeu um convite. Crie sua conta (ou entre) e vamos ligar você ao seu par.</Alert>
        </div>
      )}

      <div className="card p-6 sm:p-8">
        {mode === 'forgot' ? (
          <button type="button" onClick={() => switchMode('signin')} className="-ml-1 mb-4 inline-flex items-center gap-1.5 rounded-lg px-1 py-1 text-sm font-medium text-muted hover:text-brand">
            <ArrowLeft size={16} aria-hidden="true" /> Voltar para entrar
          </button>
        ) : (
          <div className="mb-6 grid grid-cols-2 gap-1 rounded-xl bg-canvas p-1" role="tablist" aria-label="Entrar ou criar conta">
            {(['signin', 'signup'] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => switchMode(m)}
                className={`rounded-lg py-2.5 text-sm font-semibold transition-colors ${mode === m ? 'bg-surface text-brand shadow-sm' : 'text-muted hover:text-ink'}`}
              >
                {m === 'signin' ? 'Entrar' : 'Criar conta'}
              </button>
            ))}
          </div>
        )}

        {notice && (
          <div className="mb-4">
            <Alert tone="error">{notice}</Alert>
          </div>
        )}
        <h1 className="text-2xl font-bold tracking-tight">{copy.title}</h1>
        <p className="mb-6 mt-1 text-muted">{copy.subtitle}</p>

        <form onSubmit={submit} className="space-y-4" noValidate>
          {mode === 'signup' && (
            <TextField
              ref={nameRef}
              id="nome"
              label="Seu nome"
              icon={<User size={18} aria-hidden="true" />}
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              placeholder="Como seu par vai ver você"
              error={fieldErrors.name}
              maxLength={60}
            />
          )}

          <TextField
            ref={emailRef}
            id="email"
            label="E-mail"
            type="email"
            icon={<Mail size={18} aria-hidden="true" />}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            inputMode="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="voce@exemplo.com"
            error={fieldErrors.email}
          />

          {mode !== 'forgot' && (
            <div>
              <PasswordField
                ref={passRef}
                id="senha"
                label="Senha"
                icon={<Lock size={18} aria-hidden="true" />}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                placeholder={mode === 'signup' ? 'Mínimo de 6 caracteres' : 'Sua senha'}
                error={fieldErrors.password}
                labelRight={
                  mode === 'signin' ? (
                    <button type="button" onClick={() => switchMode('forgot')} className="text-sm font-medium text-brand hover:underline">
                      Esqueci minha senha
                    </button>
                  ) : undefined
                }
              />
              {mode === 'signup' && <StrengthMeter password={password} />}
            </div>
          )}

          {error && <Alert tone="error">{error}</Alert>}

          <SubmitButton busy={busy} busyText={copy.busy}>{copy.button}</SubmitButton>
        </form>

        {mode !== 'forgot' && (
          <p className="mt-6 text-center text-sm text-muted">
            {mode === 'signin' ? (
              <>Ainda não tem conta?{' '}<button type="button" className="font-semibold text-brand hover:underline" onClick={() => switchMode('signup')}>Criar conta</button></>
            ) : (
              <>Já tem conta?{' '}<button type="button" className="font-semibold text-brand hover:underline" onClick={() => switchMode('signin')}>Entrar</button></>
            )}
          </p>
        )}
      </div>

      <p className="mt-6 text-center text-xs text-muted">Seus dados são protegidos: só você (e seu par, no modo casal) vê o que é lançado.</p>
    </AuthLayout>
  )
}
