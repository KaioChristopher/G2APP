export type TxType = 'expense' | 'income'

export type PayMethod = 'card' | 'pix' | 'cash'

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
  created_at: string
}

export interface Profile {
  id: string
  display_name: string
  couple_id: string | null
}

export interface Category {
  id: string
  couple_id: string
  name: string
  kind: TxType
  color: string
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
  notes: string | null
  created_by: string | null
  updated_by?: string | null
  created_at: string
  updated_at: string
}
