import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { BarChart3, CreditCard, Home, List, Menu, PiggyBank, Plus, Receipt, Settings } from 'lucide-react'
import { Wordmark } from './Logo'
import TransactionSheet from './TransactionSheet'
import { useUI } from './UIContext'
import { useCouple } from './CoupleContext'

interface Tab {
  to: string
  label: string
  icon: typeof Home
  end: boolean
  forceActive?: boolean
}

const sidebar: Tab[] = [
  { to: '/', label: 'Início', icon: Home, end: true },
  { to: '/lancamentos', label: 'Lançamentos', icon: List, end: false },
  { to: '/contas', label: 'Contas a pagar', icon: Receipt, end: false },
  { to: '/economias', label: 'Economias', icon: PiggyBank, end: false },
  { to: '/cartoes', label: 'Cartões', icon: CreditCard, end: false },
  { to: '/relatorios', label: 'Relatórios', icon: BarChart3, end: false },
  { to: '/configuracoes', label: 'Configurações', icon: Settings, end: false },
]

const MORE_PAGES = ['/mais', '/economias', '/cartoes', '/relatorios', '/configuracoes']

export default function Shell() {
  const { openNew, toast } = useUI()
  const { live, error, reload } = useCouple()
  const { pathname } = useLocation()

  const left: Tab[] = [
    { to: '/', label: 'Início', icon: Home, end: true },
    { to: '/lancamentos', label: 'Lançamentos', icon: List, end: false },
  ]
  const right: Tab[] = [
    { to: '/contas', label: 'Contas', icon: Receipt, end: false },
    { to: '/mais', label: 'Mais', icon: Menu, end: false, forceActive: MORE_PAGES.includes(pathname) },
  ]

  return (
    <div className="min-h-[100dvh] md:flex">
      {/* Menu lateral (computador) */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-line bg-surface p-5 md:flex">
        <Wordmark className="mb-8 text-xl" />
        <nav className="flex flex-1 flex-col gap-1" aria-label="Principal">
          {sidebar.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[15px] font-semibold ${isActive ? 'bg-brand-soft text-brand' : 'text-muted hover:bg-canvas'}`
              }
            >
              <Icon size={19} aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>
        <button type="button" onClick={() => openNew()} className="btn-primary w-full">
          <Plus size={18} aria-hidden="true" /> Novo lançamento
        </button>
        <p className="mt-4 flex items-center gap-2 text-xs text-muted">
          <span className={`h-2 w-2 rounded-full ${live ? 'bg-brand' : 'bg-amber-500'}`} aria-hidden="true" />
          {live ? 'Sincronizado em tempo real' : 'Reconectando…'}
        </p>
      </aside>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-32 pt-5 md:px-8 md:pb-12 md:pt-8">
        {error && (
          <div role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-xl bg-expense/10 px-4 py-3 text-sm font-medium text-expense">
            <span>Não foi possível carregar os dados: {error}</span>
            <button type="button" className="shrink-0 underline" onClick={() => void reload()}>Tentar de novo</button>
          </div>
        )}
        <Outlet />
      </main>

      {/* Barra inferior (celular) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
        aria-label="Principal"
      >
        <div className="relative mx-auto grid max-w-md grid-cols-5 items-end px-1">
          {left.map((it) => (
            <TabLink key={it.to} {...it} />
          ))}
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => openNew()}
              className="-mt-6 flex h-14 w-14 items-center justify-center rounded-full bg-brand text-white shadow-lg shadow-brand/30 transition-colors hover:bg-brand-dark"
              aria-label="Novo lançamento"
            >
              <Plus size={26} aria-hidden="true" />
            </button>
          </div>
          {right.map((it) => (
            <TabLink key={it.to} {...it} />
          ))}
        </div>
      </nav>

      {toast && (
        <div
          role="status"
          className="fixed inset-x-4 bottom-28 z-[60] mx-auto max-w-sm animate-fade rounded-xl bg-ink px-4 py-3 text-center text-sm font-medium text-white shadow-lg md:bottom-8"
        >
          {toast}
        </div>
      )}

      <TransactionSheet />
    </div>
  )
}

function TabLink({ to, label, icon: Icon, end, forceActive }: Tab) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) => `flex flex-col items-center gap-1 py-2.5 text-[10.5px] font-semibold ${isActive || forceActive ? 'text-brand' : 'text-muted'}`}
    >
      <Icon size={22} aria-hidden="true" />
      {label}
    </NavLink>
  )
}
