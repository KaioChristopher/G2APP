export type TxType = 'expense' | 'income'

export type PayMethod = 'card' | 'pix' | 'cash'

export type SpaceMode = 'solo' | 'couple'

export type MoveKind = 'deposit' | 'withdraw' | 'yield'

export const PAY_METHODS: { value: PayMethod; label: string; short: string }[] = [
  { value: 'card', label: 'Cartão', short: 'Cartão' },
  { value: 'pix', label: 'Pix / transferência', short: 'Pix' },
  { value: 'cash', label: 'Dinheiro', short: 'Dinheiro' },
]

export const payShort = (m: PayMethod | null | undefined): string | null =>
  PAY_METHODS.find((p) => p.value === m)?.short ?? null

export interface Couple {
  id: string
  name: string
  invite_code: string
  mode?: SpaceMode
  created_at: string
}

export interface Profile {
  id: string
  display_name: string
  couple_id: string | null
  share_savings?: boolean
}

export interface Category {
  id: string
  couple_id: string
  name: string
  kind: TxType
  color: string
  monthly_budget?: number | null
  created_at: string
}

export interface Transaction {
  id: string
  couple_id: string
  type: TxType
  description: string
  amount: number
  date: string // YYYY-MM-DD
  category_id: string | null
  payment_method: PayMethod | null
  card_id?: string | null
  notes: string | null
  created_by: string | null
  updated_by?: string | null
  created_at: string
  updated_at: string
}

export interface Card {
  id: string
  couple_id: string
  name: string
  credit_limit: number | null
  closing_day: number | null
  due_day: number | null
  color: string
  created_by: string | null
  created_at: string
}

export interface Bill {
  id: string
  couple_id: string
  description: string
  amount: number
  due_date: string // YYYY-MM-DD
  category_id: string | null
  recurrence: 'none' | 'monthly'
  notes: string | null
  paid_at: string | null
  paid_transaction_id: string | null
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface SavingsBox {
  id: string
  couple_id: string
  owner_id: string
  name: string
  target: number | null
  color: string
  created_at: string
}

export interface SavingsMove {
  id: string
  box_id: string
  couple_id: string
  owner_id: string
  kind: MoveKind
  amount: number
  date: string
  note: string | null
  created_at: string
}
