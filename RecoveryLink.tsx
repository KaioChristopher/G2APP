import { useState } from 'react'
import { Lock } from 'lucide-react'
import { useAuth } from './AuthContext'
import { AuthLayout, SubmitButton } from './AuthUI'

/**
 * Tela exibida quando a pessoa abre o link de recuperação de senha (formato token_hash).
 * O link só é "gasto" quando ela toca em Continuar, então programas de e-mail que
 * abrem os links sozinhos para checar segurança não invalidam o link.
 */
export default function RecoveryLink() {
  const { verifyRecoveryLink } = useAuth()
  const [busy, setBusy] = useState(false)

  async function go() {
    if (busy) return
    setBusy(true)
    await verifyRecoveryLink()
    setBusy(false)
  }

  return (
    <AuthLayout>
      <div className="card space-y-5 p-6 text-center sm:p-8">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-soft text-brand" aria-hidden="true">
          <Lock size={26} />
        </span>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Redefinir senha</h1>
          <p className="mt-2 text-muted">Toque em continuar para criar a sua nova senha.</p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void go()
          }}
        >
          <SubmitButton busy={busy} busyText="Validando…">Continuar</SubmitButton>
        </form>
      </div>
    </AuthLayout>
  )
}
