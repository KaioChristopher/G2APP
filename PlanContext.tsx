import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { supabase } from './supabase'
import { errMsg } from './errors'
import { formatBRL, formatDayMonth } from './format'
import { balancesByBox } from './stats'
import { useAuth } from './AuthContext'
import { useCouple } from './CoupleContext'
import { useUI } from './UIContext'
import type { Bill, Card, MoveKind, PayMethod, SavingsBox, SavingsMove } from './types'

export interface CardInput {
  name: string
  credit_limit: number | null
  closing_day: number | null
  due_day: number | null
  color: string
}

export interface BillInput {
  description: string
  amount: number
  due_date: string
  category_id: string | null
  recurrence: 'none' | 'monthly'
  notes: string | null
}

export interface PayBillInput {
  paid_on: string
  amount: number
  method: PayMethod | null
  card_id: string | null
}

export interface BoxInput {
  name: string
  target: number | null
  color: string
}

export interface MoveInput {
  kind: MoveKind
  amount: number
  date: string
  note: string | null
}

interface PlanState {
  cards: Card[]
  bills: Bill[]
  boxes: SavingsBox[]
  moves: SavingsMove[]
  loading: boolean
  /** Mensagem de erro ao carregar (ex.: o SQL da atualização ainda não foi executado). */
  error: string | null
  boxBalance(boxId: string): number
  reload(): Promise<void>
  addCard(input: CardInput): Promise<void>
  updateCard(id: string, input: CardInput): Promise<void>
  deleteCard(id: string): Promise<void>
  addBill(input: BillInput): Promise<void>
  updateBill(id: string, input: BillInput): Promise<void>
  deleteBill(id: string): Promise<void>
  payBill(id: string, input: PayBillInput): Promise<void>
  addBox(input: BoxInput): Promise<void>
  updateBox(id: string, input: BoxInput): Promise<void>
  deleteBox(id: string): Promise<void>
  addMove(boxId: string, input: MoveInput): Promise<void>
  deleteMove(id: string): Promise<void>
}

const Ctx = createContext<PlanState | null>(null)

const num = (v: unknown): number => Number(v)
const numOrNull = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v))

const normCard = (c: Card): Card => ({ ...c, credit_limit: numOrNull(c.credit_limit), closing_day: numOrNull(c.closing_day), due_day: numOrNull(c.due_day) })
const normBill = (b: Bill): Bill => ({ ...b, amount: num(b.amount) })
const normBox = (b: SavingsBox): SavingsBox => ({ ...b, target: numOrNull(b.target) })
const normMove = (m: SavingsMove): SavingsMove => ({ ...m, amount: num(m.amount) })

const byName = (a: Card, b: Card) => a.name.localeCompare(b.name, 'pt-BR')
const byDue = (a: Bill, b: Bill) => (a.due_date < b.due_date ? -1 : a.due_date > b.due_date ? 1 : 0)
const byCreated = (a: SavingsBox, b: SavingsBox) => (a.created_at < b.created_at ? -1 : 1)

async function fetchAll<T>(table: string, orderCol: string): Promise<T[]> {
  const pageSize = 1000
  const all: T[] = []
  let from = 0
  for (;;) {
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .order(orderCol, { ascending: false })
      .order('id', { ascending: true })
      .range(from, from + pageSize - 1)
    if (error) throw error
    const rows = (data ?? []) as T[]
    all.push(...rows)
    if (rows.length < pageSize) break
    from += pageSize
  }
  return all
}

export function PlanProvider({ coupleId, children }: { coupleId: string; children: ReactNode }) {
  const { userId } = useAuth()
  const { members, reload: reloadCouple } = useCouple()
  const { alertPartner } = useUI()

  const [cards, setCards] = useState<Card[]>([])
  const [bills, setBills] = useState<Bill[]>([])
  const [boxes, setBoxes] = useState<SavingsBox[]>([])
  const [moves, setMoves] = useState<SavingsMove[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const membersRef = useRef(members)
  membersRef.current = members
  const userIdRef = useRef(userId)
  userIdRef.current = userId

  const loadCardsBills = useCallback(async () => {
    const [c, b] = await Promise.all([fetchAll<Card>('cards', 'created_at'), fetchAll<Bill>('bills', 'due_date')])
    setCards(c.map(normCard).sort(byName))
    setBills(b.map(normBill).sort(byDue))
  }, [])

  const loadSavings = useCallback(async () => {
    const [bx, mv] = await Promise.all([fetchAll<SavingsBox>('savings_boxes', 'created_at'), fetchAll<SavingsMove>('savings_moves', 'date')])
    setBoxes(bx.map(normBox).sort(byCreated))
    setMoves(mv.map(normMove))
  }, [])

  const reload = useCallback(async () => {
    try {
      await Promise.all([loadCardsBills(), loadSavings()])
      setError(null)
    } catch (e) {
      setError(errMsg(e))
    } finally {
      setLoading(false)
    }
  }, [loadCardsBills, loadSavings])

  useEffect(() => {
    setLoading(true)
    void reload()
  }, [reload])

  // Quando o par liga ou desliga o compartilhamento das economias, a lista muda: recarrega
  const shareKey = members.map((m) => `${m.id}:${m.share_savings ? 1 : 0}`).join('|')
  const firstShare = useRef(true)
  useEffect(() => {
    if (firstShare.current) {
      firstShare.current = false
      return
    }
    void loadSavings().catch(() => undefined)
  }, [shareKey, loadSavings])

  // Ao voltar para o app, sincroniza de novo
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') void reload()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [reload])

  // Tempo real
  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const onCard = (p: any) => {
      if (p.eventType === 'DELETE') {
        const id = p.old?.id as string | undefined
        if (id) setCards((prev) => prev.filter((c) => c.id !== id))
        return
      }
      const row = normCard(p.new as Card)
      if (row.couple_id === coupleId) setCards((prev) => [...prev.filter((c) => c.id !== row.id), row].sort(byName))
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const onBill = (p: any) => {
      if (p.eventType === 'DELETE') {
        const id = p.old?.id as string | undefined
        if (id) setBills((prev) => prev.filter((b) => b.id !== id))
        return
      }
      const row = normBill(p.new as Bill)
      if (row.couple_id !== coupleId) return
      setBills((prev) => [...prev.filter((b) => b.id !== row.id), row].sort(byDue))
      if (p.eventType === 'INSERT' && row.created_by && row.created_by !== userIdRef.current) {
        const who = (membersRef.current.find((m) => m.id === row.created_by)?.display_name || 'Seu par').split(' ')[0]
        alertPartner(`${who} cadastrou uma conta a pagar`, `${row.description} · ${formatBRL(row.amount)} · vence ${formatDayMonth(row.due_date)}`)
      }
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const onBox = (p: any) => {
      if (p.eventType === 'DELETE') {
        const id = p.old?.id as string | undefined
        if (id) {
          setBoxes((prev) => prev.filter((b) => b.id !== id))
          setMoves((prev) => prev.filter((m) => m.box_id !== id))
        }
        return
      }
      const row = normBox(p.new as SavingsBox)
      if (row.couple_id === coupleId) setBoxes((prev) => [...prev.filter((b) => b.id !== row.id), row].sort(byCreated))
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const onMove = (p: any) => {
      if (p.eventType === 'DELETE') {
        const id = p.old?.id as string | undefined
        if (id) setMoves((prev) => prev.filter((m) => m.id !== id))
        return
      }
      const row = normMove(p.new as SavingsMove)
      if (row.couple_id === coupleId) setMoves((prev) => [...prev.filter((m) => m.id !== row.id), row])
    }

    const channel = supabase
      .channel(`plano-${coupleId}-${Math.random().toString(36).slice(2, 8)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'cards' }, onCard)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bills' }, onBill)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'savings_boxes' }, onBox)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'savings_moves' }, onMove)
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [coupleId, alertPartner])

  const balances = useMemo(() => balancesByBox(moves), [moves])
  const boxBalance = useCallback((id: string) => balances.get(id) ?? 0, [balances])

  /* ------------------------------- Cartões ------------------------------- */

  const addCard = useCallback(
    async (input: CardInput) => {
      const { data, error: e } = await supabase.from('cards').insert({ ...input, name: input.name.trim(), couple_id: coupleId }).select().single()
      if (e) throw new Error(errMsg(e))
      const row = normCard(data as Card)
      setCards((prev) => [...prev.filter((c) => c.id !== row.id), row].sort(byName))
    },
    [coupleId],
  )

  const updateCard = useCallback(async (id: string, input: CardInput) => {
    const { data, error: e } = await supabase.from('cards').update({ ...input, name: input.name.trim() }).eq('id', id).select().single()
    if (e) throw new Error(errMsg(e))
    const row = normCard(data as Card)
    setCards((prev) => [...prev.filter((c) => c.id !== row.id), row].sort(byName))
  }, [])

  const deleteCard = useCallback(
    async (id: string) => {
      const { error: e } = await supabase.from('cards').delete().eq('id', id)
      if (e) throw new Error(errMsg(e))
      setCards((prev) => prev.filter((c) => c.id !== id))
      void reloadCouple()
    },
    [reloadCouple],
  )

  /* ---------------------------- Contas a pagar ---------------------------- */

  const addBill = useCallback(
    async (input: BillInput) => {
      const { data, error: e } = await supabase
        .from('bills')
        .insert({ ...input, description: input.description.trim(), couple_id: coupleId })
        .select()
        .single()
      if (e) throw new Error(errMsg(e))
      const row = normBill(data as Bill)
      setBills((prev) => [...prev.filter((b) => b.id !== row.id), row].sort(byDue))
    },
    [coupleId],
  )

  const updateBill = useCallback(async (id: string, input: BillInput) => {
    const { data, error: e } = await supabase
      .from('bills')
      .update({ ...input, description: input.description.trim() })
      .eq('id', id)
      .select()
      .single()
    if (e) throw new Error(errMsg(e))
    const row = normBill(data as Bill)
    setBills((prev) => [...prev.filter((b) => b.id !== row.id), row].sort(byDue))
  }, [])

  const deleteBill = useCallback(async (id: string) => {
    const { error: e } = await supabase.from('bills').delete().eq('id', id)
    if (e) throw new Error(errMsg(e))
    setBills((prev) => prev.filter((b) => b.id !== id))
  }, [])

  const payBill = useCallback(
    async (id: string, input: PayBillInput) => {
      const { error: e } = await supabase.rpc('pay_bill', {
        p_bill: id,
        p_paid_on: input.paid_on,
        p_amount: input.amount,
        p_method: input.method,
        p_card: input.method === 'card' ? input.card_id : null,
      })
      if (e) throw new Error(errMsg(e))
      await Promise.all([loadCardsBills(), reloadCouple()])
    },
    [loadCardsBills, reloadCouple],
  )

  /* ------------------------------ Economias ------------------------------ */

  const addBox = useCallback(
    async (input: BoxInput) => {
      if (!userId) throw new Error('Sessão expirada. Entre novamente.')
      const { data, error: e } = await supabase
        .from('savings_boxes')
        .insert({ ...input, name: input.name.trim(), couple_id: coupleId, owner_id: userId })
        .select()
        .single()
      if (e) throw new Error(errMsg(e))
      const row = normBox(data as SavingsBox)
      setBoxes((prev) => [...prev.filter((b) => b.id !== row.id), row].sort(byCreated))
    },
    [coupleId, userId],
  )

  const updateBox = useCallback(async (id: string, input: BoxInput) => {
    const { data, error: e } = await supabase
      .from('savings_boxes')
      .update({ ...input, name: input.name.trim() })
      .eq('id', id)
      .select()
      .single()
    if (e) throw new Error(errMsg(e))
    const row = normBox(data as SavingsBox)
    setBoxes((prev) => [...prev.filter((b) => b.id !== row.id), row].sort(byCreated))
  }, [])

  const deleteBox = useCallback(async (id: string) => {
    const { error: e } = await supabase.from('savings_boxes').delete().eq('id', id)
    if (e) throw new Error(errMsg(e))
    setBoxes((prev) => prev.filter((b) => b.id !== id))
    setMoves((prev) => prev.filter((m) => m.box_id !== id))
  }, [])

  const addMove = useCallback(async (boxId: string, input: MoveInput) => {
    const { data, error: e } = await supabase.from('savings_moves').insert({ ...input, box_id: boxId }).select().single()
    if (e) throw new Error(errMsg(e))
    const row = normMove(data as SavingsMove)
    setMoves((prev) => [...prev.filter((m) => m.id !== row.id), row])
  }, [])

  const deleteMove = useCallback(async (id: string) => {
    const { error: e } = await supabase.from('savings_moves').delete().eq('id', id)
    if (e) throw new Error(errMsg(e))
    setMoves((prev) => prev.filter((m) => m.id !== id))
  }, [])

  const value = useMemo<PlanState>(
    () => ({
      cards,
      bills,
      boxes,
      moves,
      loading,
      error,
      boxBalance,
      reload,
      addCard,
      updateCard,
      deleteCard,
      addBill,
      updateBill,
      deleteBill,
      payBill,
      addBox,
      updateBox,
      deleteBox,
      addMove,
      deleteMove,
    }),
    [cards, bills, boxes, moves, loading, error, boxBalance, reload, addCard, updateCard, deleteCard, addBill, updateBill, deleteBill, payBill, addBox, updateBox, deleteBox, addMove, deleteMove],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function usePlan(): PlanState {
  const v = useContext(Ctx)
  if (!v) throw new Error('usePlan fora do PlanProvider')
  return v
}

/** Texto amigável quando as tabelas novas ainda não existem no Supabase. */
export function planErrorHint(error: string | null): string | null {
  if (!error) return null
  const m = error.toLowerCase()
  if (m.includes('schema cache') || m.includes('does not exist') || m.includes('could not find')) {
    return 'O banco de dados ainda não recebeu a atualização. Rode o arquivo atualizacao-3.sql no SQL Editor do Supabase e abra o app de novo.'
  }
  return error
}
