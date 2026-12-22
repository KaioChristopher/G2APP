export type TxType = 'expense' | 'income'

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
  notes: string | null
  created_by: string | null
  created_at: string
  updated_at: string
}
