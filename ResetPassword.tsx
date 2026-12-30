import { useRef, useState, type FormEvent } from 'react'
import { Lock } from 'lucide-react'
import { useAuth } from './AuthContext'
import { Alert, AuthLayout, PasswordField, StrengthMeter, SubmitButton } from './AuthUI'
import { errMsg } from './errors'

export default function ResetPassword() {
  const { setNewPassword, signOut } = useAuth()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<{ password?: string; confirm?: string }>({})

  const passRef = useRef<HTMLInputElement>(null)
  const confirmRef = useRef<HTMLInputElement>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    setError(null)

    const errs: { password?: string; confirm?: string } = {}
    if (password.length < 6) errs.password = 'A senha precisa ter pelo menos 6 caracteres.'
    if (confirm !== password) errs.confirm = 'As senhas não são iguais.'
    setFieldErrors(errs)
    if (errs.password) return passRef.current?.focus()
    if (errs.confirm) return confirmRef.current?.focus()

    setBusy(true)
    try {
      await setNewPassword(password)
    } catch (err) {
      setError(errMsg(err))
      setBusy(false)
    }
  }

  return (
    <AuthLayout>
      <div className="card p-6 sm:p-8">
        <h1 className="text-2xl font-bold tracking-tight">Criar nova senha</h1>
        <p className="mb-6 mt-1 text-muted">Escolha uma senha nova para a sua conta.</p>

        <form onSubmit={submit} className="space-y-4" noValidate>
          <div>
            <PasswordField
              ref={passRef}
              id="nova"
              label="Nova senha"
              icon={<Lock size={18} aria-hidden="true" />}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              placeholder="Mínimo de 6 caracteres"
              error={fieldErrors.password}
            />
            <StrengthMeter password={password} />
          </div>

          <PasswordField
            ref={confirmRef}
            id="confirmar"
            label="Repita a nova senha"
            icon={<Lock size={18} aria-hidden="true" />}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
            placeholder="Digite de novo"
            error={fieldErrors.confirm}
          />

          {error && <Alert tone="error">{error}</Alert>}

          <SubmitButton busy={busy} busyText="Salvando…">Salvar nova senha</SubmitButton>
          <button type="button" onClick={() => void signOut()} className="w-full text-center text-sm font-medium text-muted hover:text-brand">Cancelar e voltar ao login</button>
        </form>
      </div>
    </AuthLayout>
  )
}
