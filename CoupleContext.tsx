import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { supabase } from './supabase'
import { errMsg } from './errors'
import { formatBRL } from './format'
import { useAuth } from './AuthContext'
import { useUI } from './UIContext'
import type { Category, Couple, PayMethod, Profile, Transaction, TxType } from './types'

export interface TxInput {
  type: TxType
  description: string
  amount: number
  date: string
  category_id: string | null
  payment_method: PayMethod | null
  notes: string | null
}

export interface CategoryInput {
  name: string
  kind: TxType
  color: string
}

interface CoupleState {
  couple: Couple | null
  members: Profile[]
  categories: Category[]
  transactions: Transaction[]
  loading: boolean
  error: string | null
  live: boolean
  reload(): Promise<void>
  memberName(id: string | null): string
  /** "você" quando for a própria pessoa, senão o primeiro nome do parceiro */
  byLabel(id: string | null): string
  categoryOf(id: string | null): Category | undefined
  addTransaction(input: TxInput): Promise<void>
  updateTransaction(id: string, input: TxInput): Promise<void>
  deleteTransaction(id: string): Promise<void>
  addCategory(input: CategoryInput): Promise<void>
  updateCategory(id: string, patch: { name: string; color: string }): Promise<void>
  deleteCategory(id: string): Promise<void>
  regenerateInvite(): Promise<void>
}

const Ctx = createContext<CoupleState | null>(null)

const normalizeTx = (t: Transaction): Transaction => ({ ...t, amount: Number(t.amount), payment_method: t.payment_method ?? null })

const sortTx = (a: Transaction, b: Transaction) =>
  a.date === b.date ? (a.created_at < b.created_at ? 1 : -1) : a.date < b.date ? 1 : -1

const sortCat = (a: Category, b: Category) => a.name.localeCompare(b.name, 'pt-BR')

async function fetchAllTransactions(): Promise<Transaction[]> {
  const pageSize = 1000
  const all: Transaction[] = []
  let from = 0
  for (;;) {
    const { data, error } = await supabase
      .from('transactions')
      .select('*')
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })
      .range(from, from + pageSize - 1)
    if (error) throw error
    const rows = (data ?? []) as Transaction[]
    all.push(...rows.map(normalizeTx))
    if (rows.length < pageSize) break
    from += pageSize
  }
  return all
}

export function CoupleProvider({ coupleId, children }: { coupleId: string; children: ReactNode }) {
  const { userId } = useAuth()
  const { showToast } = useUI()

  const [couple, setCouple] = useState<Couple | null>(null)
  const [members, setMembers] = useState<Profile[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [live, setLive] = useState(false)

  const membersRef = useRef<Profile[]>([])
  membersRef.current = members
  const userIdRef = useRef<string | null>(userId)
  userIdRef.current = userId

  const loadMembers = useCallback(async () => {
    const { data, error: e } = await supabase.from('profiles').select('id, display_name, couple_id').eq('couple_id', coupleId)
    if (!e && data) setMembers(data as Profile[])
  }, [coupleId])

  const reload = useCallback(async () => {
    try {
      const [c, m, cat, tx] = await Promise.all([
        supabase.from('couples').select('*').eq('id', coupleId).single(),
        supabase.from('profiles').select('id, display_name, couple_id').eq('couple_id', coupleId),
        supabase.from('categories').select('*'),
        fetchAllTransactions(),
      ])
      if (c.error) throw c.error
      if (m.error) throw m.error
      if (cat.error) throw cat.error
      setCouple(c.data as Couple)
      setMembers((m.data ?? []) as Profile[])
      setCategories(((cat.data ?? []) as Category[]).sort(sortCat))
      setTransactions(tx)
      setError(null)
    } catch (e) {
      setError(errMsg(e))
    } finally {
      setLoading(false)
    }
  }, [coupleId])

  const upsertTx = useCallback((row: Transaction) => {
    setTransactions((prev) => {
      const next = prev.filter((t) => t.id !== row.id)
      next.push(row)
      return next.sort(sortTx)
    })
  }, [])

  const upsertCat = useCallback((row: Category) => {
    setCategories((prev) => [...prev.filter((c) => c.id !== row.id), row].sort(sortCat))
  }, [])

  // Carga inicial
  useEffect(() => {
    setLoading(true)
    void reload()
  }, [reload])

  // Ao voltar para o app (aba/tela reativada), sincroniza de novo por segurança
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') void reload()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [reload])

  // Tempo real: mudanças feitas pelo parceiro chegam sem atualizar a página
  useEffect(() => {
    let subscribedBefore = false

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const onTx = (payload: any) => {
      if (payload.eventType === 'DELETE') {
        const id = payload.old?.id as string | undefined
        if (id) setTransactions((prev) => prev.filter((t) => t.id !== id))
        return
      }
      const row = normalizeTx(payload.new as Transaction)
      if (row.couple_id !== coupleId) return
      upsertTx(row)
      if (payload.eventType === 'INSERT' && row.created_by && row.created_by !== userIdRef.current) {
        const who = membersRef.current.find((m) => m.id === row.created_by)?.display_name || 'Seu par'
        const verb = row.type === 'income' ? 'registrou a receita' : 'registrou a despesa'
        showToast(`${who} ${verb} ${row.description} (${formatBRL(row.amount)})`)
      }
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const onCat = (payload: any) => {
      if (payload.eventType === 'DELETE') {
        const id = payload.old?.id as string | undefined
        if (id) {
          setCategories((prev) => prev.filter((c) => c.id !== id))
          setTransactions((prev) => prev.map((t) => (t.category_id === id ? { ...t, category_id: null } : t)))
        }
        return
      }
      const row = payload.new as Category
      if (row.couple_id === coupleId) upsertCat(row)
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const onCouple = (payload: any) => {
      if (payload.eventType === 'DELETE') return
      const row = payload.new as Couple
      if (row.id === coupleId) setCouple(row)
    }

    const channel = supabase
      .channel(`casal-${coupleId}-${Math.random().toString(36).slice(2, 8)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'transactions' }, onTx)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'categories' }, onCat)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'couples' }, onCouple)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => void loadMembers())
      .subscribe((status) => {
        setLive(status === 'SUBSCRIBED')
        if (status === 'SUBSCRIBED') {
          // Se a conexão caiu e voltou, busca o que foi perdido nesse intervalo
          if (subscribedBefore) void reload()
          subscribedBefore = true
        }
      })

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [coupleId, reload, loadMembers, upsertTx, upsertCat, showToast])

  const memberName = useCallback(
    (id: string | null) => {
      if (!id) return 'Alguém'
      return members.find((m) => m.id === id)?.display_name || 'Alguém'
    },
    [members],
  )

  const byLabel = useCallback(
    (id: string | null) => {
      if (id && id === userId) return 'você'
      return memberName(id).split(' ')[0]
    },
    [memberName, userId],
  )

  const categoryOf = useCallback((id: string | null) => (id ? categories.find((c) => c.id === id) : undefined), [categories])

  const addTransaction = useCallback(
    async (input: TxInput) => {
      if (!userId) throw new Error('Sessão expirada. Entre novamente.')
      const { data, error: e } = await supabase
        .from('transactions')
        .insert({ ...input, couple_id: coupleId, created_by: userId })
        .select()
        .single()
      if (e) throw new Error(errMsg(e))
      upsertTx(normalizeTx(data as Transaction))
    },
    [coupleId, userId, upsertTx],
  )

  const updateTransaction = useCallback(
    async (id: string, input: TxInput) => {
      const { data, error: e } = await supabase.from('transactions').update(input).eq('id', id).select().single()
      if (e) throw new Error(errMsg(e))
      upsertTx(normalizeTx(data as Transaction))
    },
    [upsertTx],
  )

  const deleteTransaction = useCallback(async (id: string) => {
    const { error: e } = await supabase.from('transactions').delete().eq('id', id)
    if (e) throw new Error(errMsg(e))
    setTransactions((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const addCategory = useCallback(
    async (input: CategoryInput) => {
      const { data, error: e } = await supabase
        .from('categories')
        .insert({ ...input, name: input.name.trim(), couple_id: coupleId })
        .select()
        .single()
      if (e) throw new Error(errMsg(e))
      upsertCat(data as Category)
    },
    [coupleId, upsertCat],
  )

  const updateCategory = useCallback(
    async (id: string, patch: { name: string; color: string }) => {
      const { data, error: e } = await supabase
        .from('categories')
        .update({ name: patch.name.trim(), color: patch.color })
        .eq('id', id)
        .select()
        .single()
      if (e) throw new Error(errMsg(e))
      upsertCat(data as Category)
    },
    [upsertCat],
  )

  const deleteCategory = useCallback(async (id: string) => {
    const { error: e } = await supabase.from('categories').delete().eq('id', id)
    if (e) throw new Error(errMsg(e))
    setCategories((prev) => prev.filter((c) => c.id !== id))
    setTransactions((prev) => prev.map((t) => (t.category_id === id ? { ...t, category_id: null } : t)))
  }, [])

  const regenerateInvite = useCallback(async () => {
    const { data, error: e } = await supabase.rpc('regenerate_invite_code')
    if (e) throw new Error(errMsg(e))
    setCouple((c) => (c ? { ...c, invite_code: data as string } : c))
  }, [])

  const value = useMemo<CoupleState>(
    () => ({
      couple,
      members,
      categories,
      transactions,
      loading,
      error,
      live,
      reload,
      memberName,
      byLabel,
      categoryOf,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      addCategory,
      updateCategory,
      deleteCategory,
      regenerateInvite,
    }),
    [couple, members, categories, transactions, loading, error, live, reload, memberName, byLabel, categoryOf, addTransaction, updateTransaction, deleteTransaction, addCategory, updateCategory, deleteCategory, regenerateInvite],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useCouple(): CoupleState {
  const v = useContext(Ctx)
  if (!v) throw new Error('useCouple fora do CoupleProvider')
  return v
}
