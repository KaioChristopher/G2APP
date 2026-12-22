import type { ChangeEvent } from 'react'

interface Props {
  value: number
  onChange: (v: number) => void
  id?: string
  autoFocus?: boolean
}

/** Campo de valor em reais: digite só os números, a vírgula entra sozinha (ex.: 18000 vira 180,00). */
export default function CurrencyInput({ value, onChange, id, autoFocus }: Props) {
  const display = value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

  function handle(e: ChangeEvent<HTMLInputElement>) {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 11)
    onChange(digits ? parseInt(digits, 10) / 100 : 0)
  }

  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-base font-medium text-muted">R$</span>
      <input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        autoFocus={autoFocus}
        value={display}
        onChange={handle}
        onFocus={(e) => e.currentTarget.setSelectionRange(display.length, display.length)}
        className="input pl-12 text-lg font-semibold tabular-nums"
      />
    </div>
  )
}
