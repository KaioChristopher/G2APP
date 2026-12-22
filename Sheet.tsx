import { useEffect, type ReactNode } from 'react'
import { X } from 'lucide-react'

interface Props {
  title: string
  onClose: () => void
  children: ReactNode
}

/** Painel que sobe da base no celular e vira janela central no computador. */
export default function Sheet({ title, onClose, children }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 animate-fade bg-ink/40" onClick={onClose} />
      <div className="relative max-h-[92dvh] w-full animate-sheet overflow-y-auto rounded-t-3xl bg-surface pb-[env(safe-area-inset-bottom)] md:max-w-md md:rounded-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between bg-surface px-5 pb-2 pt-5">
          <h2 className="text-lg font-bold">{title}</h2>
          <button type="button" onClick={onClose} className="-mr-2 rounded-full p-2 text-muted hover:bg-canvas" aria-label="Fechar">
            <X size={20} />
          </button>
        </div>
        <div className="px-5 pb-6 pt-2">{children}</div>
      </div>
    </div>
  )
}
