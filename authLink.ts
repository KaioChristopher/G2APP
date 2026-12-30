// Lê o link que o Supabase manda por e-mail (recuperar senha) ANTES de o app iniciar.
// Este arquivo precisa ser o primeiro import do main.tsx.

export interface AuthLinkInfo {
  /** O endereço traz uma sessão de recuperação de senha (link padrão do Supabase). */
  recovery: boolean
  /** Mensagem amigável se o link chegou com erro (expirado, já usado...). */
  error: string | null
  /** Código do link no formato token_hash (modelo de e-mail recomendado). */
  tokenHash: string | null
}

export const EXPIRED_MESSAGE = 'Este link expirou ou já foi usado. Informe seu e-mail para receber um novo.'
const GENERIC_MESSAGE = 'Não foi possível validar o link. Informe seu e-mail para receber um novo.'

export function friendlyLinkError(code: string | null, description: string | null): string {
  const text = `${code ?? ''} ${description ?? ''}`.toLowerCase()
  if (text.includes('expired') || text.includes('invalid') || text.includes('already')) return EXPIRED_MESSAGE
  return GENERIC_MESSAGE
}

export function parseAuthLink(hash: string, search: string): AuthLinkInfo {
  const h = new URLSearchParams(hash.replace(/^#/, ''))
  const q = new URLSearchParams(search)
  const pick = (k: string) => h.get(k) ?? q.get(k)

  const recovery = h.get('type') === 'recovery' && Boolean(h.get('access_token'))
  const tokenHash = q.get('type') === 'recovery' ? q.get('token_hash') : null
  const hasError = Boolean(pick('error') || pick('error_code'))
  const error = hasError ? friendlyLinkError(pick('error_code'), pick('error_description')) : null

  return { recovery, error, tokenHash }
}

function capture(): AuthLinkInfo {
  if (typeof window === 'undefined') return { recovery: false, error: null, tokenHash: null }
  const info = parseAuthLink(window.location.hash, window.location.search)
  try {
    // Limpa da barra de endereço o que não deve ficar: erros e o código do link.
    // O hash com a sessão de recuperação é deixado quando válido, pois o Supabase precisa dele.
    const params = new URLSearchParams(window.location.search)
    let changed = false
    for (const k of ['token_hash', 'type', 'error', 'error_code', 'error_description']) {
      if (params.has(k) && (info.tokenHash || info.error)) {
        params.delete(k)
        changed = true
      }
    }
    const dropHash = Boolean(info.error) && !info.recovery
    if (changed || dropHash) {
      const qs = params.toString()
      window.history.replaceState({}, '', window.location.pathname + (qs ? `?${qs}` : '') + (dropHash ? '' : window.location.hash))
    }
  } catch {
    /* sem histórico: segue sem limpar */
  }
  return info
}

export const authLink: AuthLinkInfo = capture()
