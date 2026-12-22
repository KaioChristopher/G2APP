import { ChevronLeft, ChevronRight } from 'lucide-react'
import { addMonths, monthLabel } from './format'

interface Props {
  value: string
  onChange: (key: string) => void
}

export default function MonthPicker({ value, onChange }: Props) {
  return (
    <div className="inline-flex items-center rounded-full border border-line bg-surface">
      <button type="button" onClick={() => onChange(addMonths(value, -1))} className="rounded-full p-2.5 text-muted hover:bg-canvas" aria-label="Mês anterior">
        <ChevronLeft size={18} />
      </button>
      <label className="relative min-w-[8.5rem] cursor-pointer px-1 text-center text-sm font-semibold">
        {monthLabel(value)}
        <input
          type="month"
          value={value}
          onChange={(e) => e.target.value && onChange(e.target.value)}
          onClick={(e) => {
            try {
              e.currentTarget.showPicker?.()
            } catch {
              /* navegador sem showPicker */
            }
          }}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          aria-label="Escolher mês e ano"
        />
      </label>
      <button type="button" onClick={() => onChange(addMonths(value, 1))} className="rounded-full p-2.5 text-muted hover:bg-canvas" aria-label="Próximo mês">
        <ChevronRight size={18} />
      </button>
    </div>
  )
}
