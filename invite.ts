const KEY = 'g2app.convite'

/** Lê ?convite=CODIGO da URL, guarda no navegador e limpa o endereço. */
export function captureInviteFromUrl(): void {
  try {
    const params = new URLSearchParams(window.location.search)
    const code = params.get('convite')
    if (!code) return
    localStorage.setItem(KEY, code)
    params.delete('convite')
    const qs = params.toString()
    window.history.replaceState({}, '', window.location.pathname + (qs ? `?${qs}` : '') + window.location.hash)
  } catch {
    /* armazenamento indisponível: o código pode ser digitado manualmente */
  }
}

export function getStoredInvite(): string {
  try {
    return localStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}

export function clearStoredInvite(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* ignora */
  }
}

export function formatInvite(code: string): string {
  const c = code.toUpperCase()
  return c.length === 10 ? `${c.slice(0, 5)}-${c.slice(5)}` : c
}

export function inviteLink(code: string): string {
  return `${window.location.origin}/?convite=${encodeURIComponent(code)}`
}
