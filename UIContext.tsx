import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { currentMonthKey } from './format'
import { runPartnerAlert } from './notify'
import type { Transaction, TxType } from './types'

interface ComposerState {
  open: boolean
  tx: Transaction | null
  type: TxType
}

interface UIState {
  month: string
  setMonth(m: string): void
  composer: ComposerState
  openNew(type?: TxType): void
  openEdit(tx: Transaction): void
  closeComposer(): void
  toast: string | null
  showToast(message: string, ms?: number): void
  /** Aviso de mudança feita pelo parceiro: mensagem na tela + som + vibração + notificação. */
  alertPartner(title: string, body: string): void
}

const Ctx = createContext<UIState | null>(null)

export function UIProvider({ children }: { children: ReactNode }) {
  const [month, setMonth] = useState(currentMonthKey())
  const [composer, setComposer] = useState<ComposerState>({ open: false, tx: null, type: 'expense' })
  const [toast, setToast] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)

  const openNew = useCallback((type: TxType = 'expense') => setComposer({ open: true, tx: null, type }), [])
  const openEdit = useCallback((tx: Transaction) => setComposer({ open: true, tx, type: tx.type }), [])
  const closeComposer = useCallback(() => setComposer((c) => ({ ...c, open: false })), [])

  const showToast = useCallback((message: string, ms = 3500) => {
    setToast(message)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setToast(null), ms)
  }, [])

  const alertPartner = useCallback(
    (title: string, body: string) => {
      showToast(`${title}: ${body}`, 7000)
      runPartnerAlert(title, body)
    },
    [showToast],
  )

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const value = useMemo<UIState>(
    () => ({ month, setMonth, composer, openNew, openEdit, closeComposer, toast, showToast, alertPartner }),
    [month, composer, openNew, openEdit, closeComposer, toast, showToast, alertPartner],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useUI(): UIState {
  const v = useContext(Ctx)
  if (!v) throw new Error('useUI fora do UIProvider')
  return v
}
