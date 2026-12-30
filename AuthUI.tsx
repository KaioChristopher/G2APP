import { forwardRef, useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { Check, Eye, EyeOff } from 'lucide-react'
import { LogoMark, Wordmark } from './Logo'

/* ------------------------------ Estrutura da página ------------------------------ */

const BENEFITS = [
  'Lançamentos, contas a pagar e cartões num só lugar',
  'Sozinho ou em casal, com tudo em tempo real',
  'Caixinhas de economia e orçamento por categoria',
]

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-[100dvh] lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      {/* Painel da marca (só em telas grandes) */}
      <aside className="relative hidden overflow-hidden bg-brand p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -right-28 -top-28 h-[26rem] w-[26rem] rounded-full border-[28px] border-white/[0.06]" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-32 -left-16 h-[22rem] w-[22rem] rounded-full border-[28px] border-white/[0.06]" aria-hidden="true" />

        <span className="relative inline-flex items-center gap-2.5 text-2xl font-bold tracking-tight">
          <LogoMark size={34} />
          G2APP
        </span>

        <div className="relative max-w-md">
          <h2 className="text-4xl font-bold leading-tight tracking-tight">Suas finanças, sozinho ou em casal.</h2>
          <ul className="mt-8 space-y-4">
            {BENEFITS.map((b) => (
              <li key={b} className="flex items-start gap-3 text-white/85">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/15" aria-hidden="true">
                  <Check size={14} />
                </span>
                {b}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-sm text-white/60">Gestão a dois, do jeito mais simples.</p>
      </aside>

      {/* Área do formulário */}
      <main className="flex min-h-[100dvh] flex-col justify-center px-5 py-10 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-[max(2.5rem,env(safe-area-inset-top))] sm:px-8">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Wordmark className="text-3xl" />
            <p className="mt-1.5 text-muted">Suas finanças, sozinho ou em casal.</p>
          </div>
          {children}
        </div>
      </main>
    </div>
  )
}

/* ------------------------------ Peças reutilizáveis ------------------------------ */

export function Spinner() {
  return <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden="true" />
}

export function SubmitButton({ busy, busyText, children }: { busy: boolean; busyText: string; children: ReactNode }) {
  return (
    <button type="submit" className="btn-primary w-full" disabled={busy} aria-busy={busy}>
      {busy ? (
        <>
          <Spinner />
          {busyText}
        </>
      ) : (
        children
      )}
    </button>
  )
}

export function Alert({ tone, children }: { tone: 'error' | 'success' | 'info'; children: ReactNode }) {
  const style = tone === 'error' ? 'bg-expense/10 text-expense' : 'bg-brand-soft text-brand'
  return (
    <p role={tone === 'error' ? 'alert' : 'status'} className={`rounded-xl px-4 py-3 text-sm font-medium ${style}`}>
      {children}
    </p>
  )
}

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  error?: string
  hint?: string
  icon?: ReactNode
  /** Conteúdo à direita do rótulo (ex.: "Esqueci minha senha"). */
  labelRight?: ReactNode
}

function FieldFrame({ id, label, error, hint, labelRight, children }: { id: string; label: string; error?: string; hint?: string; labelRight?: ReactNode; children: ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <label className="text-sm font-medium text-ink" htmlFor={id}>{label}</label>
        {labelRight}
      </div>
      {children}
      {error ? (
        <p id={`${id}-msg`} role="alert" className="mt-1.5 text-sm font-medium text-expense">{error}</p>
      ) : hint ? (
        <p id={`${id}-msg`} className="mt-1.5 text-sm text-muted">{hint}</p>
      ) : null}
    </div>
  )
}

export const TextField = forwardRef<HTMLInputElement, FieldProps>(function TextField({ id, label, error, hint, icon, labelRight, className, ...rest }, ref) {
  const fid = id ?? label
  return (
    <FieldFrame id={fid} label={label} error={error} hint={hint} labelRight={labelRight}>
      <div className="relative">
        {icon && <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted">{icon}</span>}
        <input
          ref={ref}
          id={fid}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? `${fid}-msg` : undefined}
          className={`input ${icon ? 'pl-11' : ''} ${error ? '!border-expense focus:!ring-expense/20' : ''} ${className ?? ''}`}
          {...rest}
        />
      </div>
    </FieldFrame>
  )
})

export const PasswordField = forwardRef<HTMLInputElement, FieldProps>(function PasswordField({ id, label, error, hint, icon, labelRight, className, ...rest }, ref) {
  const [visible, setVisible] = useState(false)
  const fid = id ?? label
  return (
    <FieldFrame id={fid} label={label} error={error} hint={hint} labelRight={labelRight}>
      <div className="relative">
        {icon && <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted">{icon}</span>}
        <input
          ref={ref}
          id={fid}
          type={visible ? 'text' : 'password'}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? `${fid}-msg` : undefined}
          autoCapitalize="none"
          spellCheck={false}
          className={`input pr-12 ${icon ? 'pl-11' : ''} ${error ? '!border-expense focus:!ring-expense/20' : ''} ${className ?? ''}`}
          {...rest}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'}
          aria-pressed={visible}
          className="absolute right-1.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-muted hover:bg-canvas hover:text-ink"
        >
          {visible ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
        </button>
      </div>
    </FieldFrame>
  )
})

/* ------------------------------ Força da senha ------------------------------ */

export function passwordStrength(pw: string): { score: 0 | 1 | 2 | 3 | 4; label: string } {
  if (pw.length < 6) return { score: 0, label: pw ? 'Muito curta' : '' }
  let score = 1
  if (pw.length >= 9) score++
  if (/[A-Za-z]/.test(pw) && /\d/.test(pw)) score++
  if (/[^A-Za-z0-9]/.test(pw) || (/[a-z]/.test(pw) && /[A-Z]/.test(pw))) score++
  const labels = ['', 'Fraca', 'Razoável', 'Boa', 'Forte']
  return { score: score as 1 | 2 | 3 | 4, label: labels[score] }
}

export function StrengthMeter({ password }: { password: string }) {
  const { score, label } = passwordStrength(password)
  if (!password) return null
  const color = score <= 1 ? 'bg-expense' : score === 2 ? 'bg-amber-500' : 'bg-brand'
  return (
    <div className="mt-2" aria-live="polite">
      <div className="flex gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors ${i <= score ? color : 'bg-line'}`} />
        ))}
      </div>
      <p className="mt-1.5 text-xs text-muted">Força da senha: <span className="font-semibold text-ink">{label}</span></p>
    </div>
  )
}
