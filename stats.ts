import type { Category, PayMethod, Transaction, TxType } from './types'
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

/* ------------------------- Forma de pagamento ------------------------- */

export type PayKey = PayMethod | 'none'

export interface PaymentSlice {
  key: PayKey
  label: string
  color: string
  total: number
  count: number
  pct: number
}

const PAY_INFO: Record<PayKey, { label: string; color: string }> = {
  card: { label: 'Cartão', color: '#4F6D8F' },
  pix: { label: 'Pix / transferência', color: '#3F7D64' },
  cash: { label: 'Dinheiro', color: '#C9A64B' },
  none: { label: 'Não informado', color: '#98A29C' },
}

/** Despesas agrupadas pela forma de pagamento, da maior para a menor. */
export function byPayment(list: Transaction[]): PaymentSlice[] {
  const keys: PayKey[] = ['card', 'pix', 'cash', 'none']
  const total: Record<PayKey, number> = { card: 0, pix: 0, cash: 0, none: 0 }
  const count: Record<PayKey, number> = { card: 0, pix: 0, cash: 0, none: 0 }
  let all = 0
  for (const t of list) {
    if (t.type !== 'expense') continue
    const k: PayKey = t.payment_method ?? 'none'
    total[k] += t.amount
    count[k] += 1
    all += t.amount
  }
  return keys
    .filter((k) => total[k] > 0)
    .map((k) => ({
      key: k,
      label: PAY_INFO[k].label,
      color: PAY_INFO[k].color,
      total: total[k],
      count: count[k],
      pct: all > 0 ? (total[k] / all) * 100 : 0,
    }))
    .sort((a, b) => b.total - a.total)
}

/* ---------------------------- Gastos por pessoa ---------------------------- */

export interface PersonInfo {
  id: string
  label: string
  color: string
}

export interface PersonSpend {
  person: PersonInfo
  total: number
  pct: number
}

/** Despesas somadas por quem fez o lançamento. */
export function expenseByPerson(list: Transaction[], people: PersonInfo[]): PersonSpend[] {
  const sums = new Map<string, number>(people.map((p) => [p.id, 0]))
  for (const t of list) {
    if (t.type !== 'expense' || !t.created_by) continue
    if (sums.has(t.created_by)) sums.set(t.created_by, (sums.get(t.created_by) ?? 0) + t.amount)
  }
  const all = [...sums.values()].reduce((a, b) => a + b, 0)
  return people.map((person) => {
    const total = sums.get(person.id) ?? 0
    return { person, total, pct: all > 0 ? (total / all) * 100 : 0 }
  })
}

export interface PersonMonth {
  key: string
  totals: number[] // na mesma ordem de `people`
}

export function personMonthSeries(list: Transaction[], endKey: string, n: number, people: PersonInfo[]): PersonMonth[] {
  const points: PersonMonth[] = []
  for (let i = n - 1; i >= 0; i--) points.push({ key: addMonths(endKey, -i), totals: people.map(() => 0) })
  const index = new Map(points.map((p, i) => [p.key, i]))
  const who = new Map(people.map((p, i) => [p.id, i]))
  for (const t of list) {
    if (t.type !== 'expense' || !t.created_by) continue
    const i = index.get(monthOf(t))
    const j = who.get(t.created_by)
    if (i === undefined || j === undefined) continue
    points[i].totals[j] += t.amount
  }
  return points
}
