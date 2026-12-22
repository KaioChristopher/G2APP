export function errMsg(e: unknown): string {
  if (typeof e === 'string') return e
  if (e && typeof e === 'object') {
    const o = e as { message?: unknown; code?: unknown }
    if (o.code === '23505') return 'Já existe um item com esse nome.'
    if (typeof o.message === 'string' && o.message) return o.message
  }
  return 'Algo deu errado. Tente novamente.'
}

export function authError(message: string): string {
  const m = message.toLowerCase()
  if (m.includes('invalid login')) return 'E-mail ou senha incorretos.'
  if (m.includes('already registered') || m.includes('already been registered'))
    return 'Este e-mail já tem cadastro. Tente entrar.'
  if (m.includes('at least 6') || m.includes('password should'))
    return 'A senha precisa ter pelo menos 6 caracteres.'
  if (m.includes('not confirmed')) return 'Confirme seu e-mail antes de entrar. Procure o link na sua caixa de entrada.'
  if (m.includes('rate limit') || m.includes('too many')) return 'Muitas tentativas. Aguarde um pouco e tente de novo.'
  if (m.includes('valid email') || m.includes('invalid email')) return 'Digite um e-mail válido.'
  if (m.includes('failed to fetch') || m.includes('network')) return 'Sem conexão com o servidor. Verifique sua internet.'
  return message
}
