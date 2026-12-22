import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const isConfigured = Boolean(url && anonKey)

// Se as variáveis faltarem, o app mostra uma tela de configuração em vez de quebrar.
export const supabase = createClient(url || 'http://localhost:54321', anonKey || 'sem-chave', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})
