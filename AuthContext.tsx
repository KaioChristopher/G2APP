import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { isConfigured, supabase } from './supabase'
import { authError, errMsg } from './errors'
import { authLink } from './authLink'
import type { Profile } from './types'

interface AuthState {
  session: Session | null
  userId: string | null
  email: string | null
  profile: Profile | null
  loading: boolean
  recovery: boolean
  /** Há um link de recuperação (formato token_hash) esperando o toque em "Continuar". */
  pendingRecoveryLink: boolean
  /** Aviso sobre um link inválido ou expirado, para mostrar no login. */
  linkNotice: string | null
  verifyRecoveryLink(): Promise<void>
  clearLinkNotice(): void
  signIn(email: string, password: string): Promise<void>
  /** Retorna true se a conta já está ativa; false se falta confirmar o e-mail. */
  signUp(name: string, email: string, password: string): Promise<boolean>
  signOut(): Promise<void>
  resetPassword(email: string): Promise<void>
  setNewPassword(password: string): Promise<void>
  refreshProfile(): Promise<void>
  updateDisplayName(name: string): Promise<void>
}

const Ctx = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [sessionChecked, setSessionChecked] = useState(false)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [profileFor, setProfileFor] = useState<string | null>(null)
  const [recovery, setRecovery] = useState(authLink.recovery)
  const [linkToken, setLinkToken] = useState<string | null>(authLink.tokenHash)
  const [linkNotice, setLinkNotice] = useState<string | null>(authLink.error)

  const userId = session?.user.id ?? null
  // "Carregando" enquanto a sessão não foi lida ou o perfil da pessoa logada ainda não chegou
  const loading = isConfigured && (!sessionChecked || (userId !== null && profileFor !== userId))

  useEffect(() => {
    if (!isConfigured) return
    supabase.auth
      .getSession()
      .then(({ data }) => setSession(data.session))
      .catch(() => setSession(null))
      .finally(() => setSessionChecked(true))
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true)
      setSession(s)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  // Se o link de recuperação não gerou sessão (expirou, já foi usado...), não fica preso na tela de nova senha
  useEffect(() => {
    if (sessionChecked && !session && recovery) setRecovery(false)
  }, [sessionChecked, session, recovery])

  const fetchProfile = useCallback(async (id: string) => {
    const { data, error } = await supabase.from('profiles').select('id, display_name, couple_id').eq('id', id).maybeSingle()
    if (error) throw error
    setProfile((data as Profile | null) ?? null)
  }, [])

  useEffect(() => {
    if (!sessionChecked) return
    if (!userId) {
      setProfile(null)
      setProfileFor(null)
      return
    }
    let cancelled = false
    fetchProfile(userId)
      .catch(() => {
        if (!cancelled) setProfile(null)
      })
      .finally(() => {
        if (!cancelled) setProfileFor(userId)
      })
    return () => {
      cancelled = true
    }
  }, [sessionChecked, userId, fetchProfile])

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) throw new Error(authError(error.message))
  }, [])

  const signUp = useCallback(async (name: string, email: string, password: string) => {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { display_name: name.trim() }, emailRedirectTo: `${window.location.origin}/` },
    })
    if (error) throw new Error(authError(error.message))
    // Supabase devolve usuário sem identidades quando o e-mail já existe (proteção contra enumeração)
    if (data.user && data.user.identities && data.user.identities.length === 0) {
      throw new Error('Este e-mail já tem cadastro. Tente entrar.')
    }
    return Boolean(data.session)
  }, [])

  const signOut = useCallback(async () => {
    await supabase.auth.signOut()
    setProfile(null)
  }, [])

  const resetPassword = useCallback(async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/` })
    if (error) throw new Error(authError(error.message))
  }, [])

  const setNewPassword = useCallback(async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password })
    if (error) throw new Error(authError(error.message))
    setRecovery(false)
  }, [])

  const verifyRecoveryLink = useCallback(async () => {
    if (!linkToken) return
    const { error } = await supabase.auth.verifyOtp({ token_hash: linkToken, type: 'recovery' })
    setLinkToken(null)
    if (error) {
      setLinkNotice(authError(error.message))
      return
    }
    setRecovery(true)
  }, [linkToken])

  const clearLinkNotice = useCallback(() => setLinkNotice(null), [])

  const refreshProfile = useCallback(async () => {
    if (!userId) return
    try {
      await fetchProfile(userId)
    } catch (e) {
      throw new Error(errMsg(e))
    }
  }, [userId, fetchProfile])

  const updateDisplayName = useCallback(
    async (name: string) => {
      if (!userId) return
      const { error } = await supabase.from('profiles').update({ display_name: name.trim() }).eq('id', userId)
      if (error) throw new Error(errMsg(error))
      await fetchProfile(userId)
    },
    [userId, fetchProfile],
  )

  const value = useMemo<AuthState>(
    () => ({
      session,
      userId,
      email: session?.user.email ?? null,
      profile,
      loading,
      recovery,
      pendingRecoveryLink: linkToken !== null,
      linkNotice,
      verifyRecoveryLink,
      clearLinkNotice,
      signIn,
      signUp,
      signOut,
      resetPassword,
      setNewPassword,
      refreshProfile,
      updateDisplayName,
    }),
    [session, userId, profile, loading, recovery, linkToken, linkNotice, verifyRecoveryLink, clearLinkNotice, signIn, signUp, signOut, resetPassword, setNewPassword, refreshProfile, updateDisplayName],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth(): AuthState {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAuth fora do AuthProvider')
  return v
}
