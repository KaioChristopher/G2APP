import { Link } from 'react-router-dom'
import { BarChart3, ChevronRight, CreditCard, PiggyBank, Settings } from 'lucide-react'
import PageHeader from './PageHeader'

const items = [
  { to: '/economias', title: 'Economias', text: 'Caixinhas e metas de economia', icon: PiggyBank },
  { to: '/cartoes', title: 'Cartões', text: 'Limite e fatura de cada cartão', icon: CreditCard },
  { to: '/relatorios', title: 'Relatórios', text: 'Gráficos, orçamento e histórico', icon: BarChart3 },
  { to: '/configuracoes', title: 'Configurações', text: 'Perfil, espaço, categorias e avisos', icon: Settings },
]

export default function More() {
  return (
    <div>
      <PageHeader title="Mais" />
      <ul className="card divide-y divide-line">
        {items.map(({ to, title, text, icon: Icon }) => (
          <li key={to}>
            <Link to={to} className="flex items-center gap-4 px-4 py-4 hover:bg-canvas">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                <Icon size={22} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{title}</span>
                <span className="block text-sm text-muted">{text}</span>
              </span>
              <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
