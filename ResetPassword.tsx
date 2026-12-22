import { useState, type FormEvent } from 'react'
import { useAuth } from './AuthContext'
import { Wordmark } from './Logo'
import { errMsg } from './errors'

export default function ResetPassword() {
  const { setNewPassword } = useAuth()
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (password.length < 6) return setError('A senha precisa ter pelo menos 6 caracteres.')
    setBusy(true)
    setError(null)
    try {
      await setNewPassword(password)
    } catch (err) {
      setError(errMsg(err))
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col justify-center px-6 py-10">
      <Wordmark className="mb-8 text-3xl" />
      <form onSubmit={submit} className="card space-y-4 p-6">
        <h1 className="text-xl font-bold">Criar nova senha</h1>
        <div>
          <label className="label" htmlFor="nova">Nova senha</label>
          <input id="nova" type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" placeholder="Mínimo de 6 caracteres" />
        </div>
        {error && <p role="alert" className="rounded-xl bg-expense/10 px-4 py-3 text-sm font-medium text-expense">{error}</p>}
        <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? 'Salvando…' : 'Salvar nova senha'}</button>
      </form>
    </div>
  )
}
