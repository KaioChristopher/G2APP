import { formatBRL } from './format'
import { payShort, type Category, type Transaction } from './types'

/* ----------------------------- Preferências ----------------------------- */

export interface NotifyPrefs {
  sound: boolean
  vibrate: boolean
  system: boolean
}

const KEYS: Record<keyof NotifyPrefs, string> = {
  sound: 'g2app.aviso.som',
  vibrate: 'g2app.aviso.vibracao',
  system: 'g2app.aviso.sistema',
}

function read(key: string, fallback: boolean): boolean {
  try {
    const v = localStorage.getItem(key)
    return v === null ? fallback : v === '1'
  } catch {
    return fallback
  }
}

export function getPrefs(): NotifyPrefs {
  return {
    sound: read(KEYS.sound, true),
    vibrate: read(KEYS.vibrate, true),
    system: read(KEYS.system, false),
  }
}

export function setPref(key: keyof NotifyPrefs, value: boolean): void {
  try {
    localStorage.setItem(KEYS[key], value ? '1' : '0')
  } catch {
    /* sem armazenamento: a preferência vale só até fechar */
  }
}

/* --------------------------------- Som --------------------------------- */

let audioCtx: AudioContext | null = null

function getAudio(): AudioContext | null {
  if (audioCtx) return audioCtx
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AC) return null
  audioCtx = new AC()
  return audioCtx
}

/** O navegador só libera som depois de um toque do usuário; isto prepara o áudio no primeiro toque. */
export function unlockAudio(): void {
  const c = getAudio()
  if (c && c.state === 'suspended') void c.resume()
}

export function installAudioUnlock(): void {
  const once = () => {
    unlockAudio()
    window.removeEventListener('pointerdown', once)
    window.removeEventListener('keydown', once)
  }
  window.addEventListener('pointerdown', once)
  window.addEventListener('keydown', once)
}

/** Dois toques curtos ("ding-dong"). */
export function playAlert(): void {
  try {
    const c = getAudio()
    if (!c) return
    if (c.state === 'suspended') void c.resume()
    const start = c.currentTime
    const tones: [number, number][] = [
      [880, 0],
      [1175, 0.18],
    ]
    for (const [freq, delay] of tones) {
      const osc = c.createOscillator()
      const gain = c.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0.0001, start + delay)
      gain.gain.exponentialRampToValueAtTime(0.4, start + delay + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + delay + 0.32)
      osc.connect(gain)
      gain.connect(c.destination)
      osc.start(start + delay)
      osc.stop(start + delay + 0.35)
    }
  } catch {
    /* sem áudio: segue sem som */
  }
}

/* ------------------------------- Vibração ------------------------------- */

export function vibrate(): void {
  try {
    if ('vibrate' in navigator) navigator.vibrate([200, 100, 200])
  } catch {
    /* aparelho sem vibração */
  }
}

/* --------------------- Notificação do sistema (celular) --------------------- */

export function notificationSupport(): NotificationPermission | 'unsupported' {
  return 'Notification' in window ? Notification.permission : 'unsupported'
}

export async function requestSystemPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!('Notification' in window)) return 'unsupported'
  try {
    return await Notification.requestPermission()
  } catch {
    return Notification.permission
  }
}

export async function showSystemNotification(title: string, body: string): Promise<void> {
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  const options: NotificationOptions & { vibrate?: number[]; renotify?: boolean } = {
    body,
    tag: 'g2app-parceiro',
    renotify: true,
    vibrate: [200, 100, 200],
  }
  try {
    const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined
    if (reg) {
      await reg.showNotification(title, options)
      return
    }
    new Notification(title, options)
  } catch {
    /* navegador não permite: o aviso dentro do app continua funcionando */
  }
}

/**
 * Avisa sobre uma mudança feita pelo parceiro.
 * App aberto: som + vibração. App em segundo plano: notificação do celular
 * (que já toca e vibra pelo próprio sistema).
 */
export function runPartnerAlert(title: string, body: string): void {
  const prefs = getPrefs()
  const visible = document.visibilityState === 'visible'
  if (visible) {
    if (prefs.sound) playAlert()
    if (prefs.vibrate) vibrate()
    return
  }
  if (prefs.system) void showSystemNotification(title, body)
  if (prefs.sound) playAlert()
  if (prefs.vibrate) vibrate()
}

export async function testAlert(): Promise<void> {
  unlockAudio()
  const prefs = getPrefs()
  if (prefs.sound) playAlert()
  if (prefs.vibrate) vibrate()
  if (prefs.system) await showSystemNotification('G2APP', 'Teste: assim você vai saber das novidades do seu par.')
}

/* ------------------------- Texto dos avisos ------------------------- */

export function txKind(t: Transaction): string {
  return t.type === 'income' ? 'uma receita' : 'uma despesa'
}

/** Ex.: "Mercado · R$ 230,00 · Alimentação · Cartão · 25/12" */
export function describeTransaction(t: Transaction, categories: Category[]): string {
  const parts = [`${t.description} · ${formatBRL(t.amount)}`]
  const cat = t.category_id ? categories.find((c) => c.id === t.category_id)?.name : undefined
  if (cat) parts.push(cat)
  const pay = t.type === 'expense' ? payShort(t.payment_method) : null
  if (pay) parts.push(pay)
  parts.push(`${t.date.slice(8, 10)}/${t.date.slice(5, 7)}`)
  return parts.join(' · ')
}
