import type { Category, Transaction, TxType } from './types'
import { addMonths } from './format'

export const monthOf = (t: Transaction) => t.date.slice(0, 7)

export function totals(list: Transaction[]) {
  let income = 0
  let expense = 0
  for (const t of list) {
    if (t.type === 'income') income += t.amount
    else expense += t.amount
  }
  return { income, expense, balance: income - expense }
}

/** Saldo acumulado: tudo que entrou menos tudo que saiu até o fim do mês informado. */
export function cumulativeBalance(list: Transaction[], monthKey: string): number {
  let sum = 0
  for (const t of list) {
    if (monthOf(t) <= monthKey) sum += t.type === 'income' ? t.amount : -t.amount
  }
  return sum
}

export interface CategorySlice {
  id: string | null
  name: string
  color: string
  total: number
  pct: number
}

export function byCategory(list: Transaction[], categories: Category[], type: TxType): CategorySlice[] {
  const map = new Map<string | null, number>()
  let all = 0
  for (const t of list) {
    if (t.type !== type) continue
    map.set(t.category_id, (map.get(t.category_id) ?? 0) + t.amount)
    all += t.amount
  }
  const slices: CategorySlice[] = []
  for (const [id, total] of map) {
    const cat = id ? categories.find((c) => c.id === id) : undefined
    slices.push({
      id,
      name: cat?.name ?? 'Sem categoria',
      color: cat?.color ?? '#98A29C',
      total,
      pct: all > 0 ? (total / all) * 100 : 0,
    })
  }
  return slices.sort((a, b) => b.total - a.total)
}

export interface MonthPoint {
  key: string
  income: number
  expense: number
}

/** Série dos últimos `n` meses terminando em `endKey` (inclusive). */
export function monthSeries(list: Transaction[], endKey: string, n: number): MonthPoint[] {
  const points: MonthPoint[] = []
  for (let i = n - 1; i >= 0; i--) points.push({ key: addMonths(endKey, -i), income: 0, expense: 0 })
  const index = new Map(points.map((p, i) => [p.key, i]))
  for (const t of list) {
    const i = index.get(monthOf(t))
    if (i === undefined) continue
    if (t.type === 'income') points[i].income += t.amount
    else points[i].expense += t.amount
  }
  return points
}
