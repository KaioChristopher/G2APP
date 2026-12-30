import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './AuthContext'
import { UIProvider } from './UIContext'
import { CoupleProvider } from './CoupleContext'
import { PlanProvider } from './PlanContext'
import { isConfigured } from './supabase'
import { Wordmark } from './Logo'
import Shell from './Shell'
import Login from './Login'
import ResetPassword from './ResetPassword'
import RecoveryLink from './RecoveryLink'
import Onboarding from './Onboarding'
import Home from './Home'
import Transactions from './Transactions'
import Reports from './Reports'
import SettingsPage from './Settings'
import Bills from './Bills'
import Savings from './Savings'
import Cards from './Cards'
import More from './More'

function Splash() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center" role="status" aria-label="Carregando">
      <Wordmark className="animate-pulse text-2xl" />
    </div>
  )
}

function SetupNeeded() {
  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-md flex-col justify-center px-6 py-10">
      <Wordmark className="mb-6 text-3xl" />
      <div className="card space-y-3 p-6">
        <h1 className="text-xl font-bold">Falta conectar o Supabase</h1>
        <p className="text-muted">
          O app não encontrou as variáveis <code className="rounded bg-canvas px-1.5 py-0.5 text-sm">VITE_SUPABASE_URL</code> e{' '}
          <code className="rounded bg-canvas px-1.5 py-0.5 text-sm">VITE_SUPABASE_ANON_KEY</code>.
        </p>
        <p className="text-muted">
          Localmente, copie o arquivo <code className="rounded bg-canvas px-1.5 py-0.5 text-sm">.env.example</code> para <code className="rounded bg-canvas px-1.5 py-0.5 text-sm">.env</code> e preencha. No Netlify, cadastre as duas
          variáveis e faça um novo deploy. O passo a passo está no README.
        </p>
      </div>
    </div>
  )
}

function ProfileError() {
  const { refreshProfile, signOut } = useAuth()
  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-md flex-col justify-center px-6 py-10">
      <div className="card space-y-4 p-6">
        <h1 className="text-xl font-bold">Não conseguimos carregar seu perfil</h1>
        <p className="text-muted">Confira se o arquivo supabase/schema.sql foi executado no seu projeto e tente de novo.</p>
        <button className="btn-primary w-full" onClick={() => void refreshProfile().catch(() => undefined)}>Tentar de novo</button>
        <button className="btn-secondary w-full" onClick={() => void signOut()}>Sair</button>
      </div>
    </div>
  )
}

function Gate() {
  const { loading, session, profile, recovery, pendingRecoveryLink } = useAuth()

  if (!isConfigured) return <SetupNeeded />
  if (pendingRecoveryLink) return <RecoveryLink />
  if (recovery && session) return <ResetPassword />
  if (loading) return <Splash />
  if (!session) return <Login />
  if (!profile) return <ProfileError />
  if (!profile.couple_id) return <Onboarding />

  return (
    <UIProvider>
      <CoupleProvider coupleId={profile.couple_id}>
        <PlanProvider coupleId={profile.couple_id}>
          <Routes>
            <Route element={<Shell />}>
              <Route index element={<Home />} />
              <Route path="lancamentos" element={<Transactions />} />
              <Route path="contas" element={<Bills />} />
              <Route path="economias" element={<Savings />} />
              <Route path="cartoes" element={<Cards />} />
              <Route path="relatorios" element={<Reports />} />
              <Route path="configuracoes" element={<SettingsPage />} />
              <Route path="mais" element={<More />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </PlanProvider>
      </CoupleProvider>
    </UIProvider>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  )
}
