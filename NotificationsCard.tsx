import { useState } from 'react'
import {
  getPrefs,
  notificationSupport,
  requestSystemPermission,
  playAlert,
  setPref,
  testAlert,
  unlockAudio,
  vibrate,
  type NotifyPrefs,
} from './notify'

function Switch({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div className="min-w-0">
        <p className="font-medium">{label}</p>
        {hint && <p className="text-sm text-muted">{hint}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        onClick={() => onChange(!on)}
        className={`relative mt-0.5 h-7 w-12 shrink-0 rounded-full transition-colors ${on ? 'bg-brand' : 'bg-line'}`}
      >
        <span className={`absolute left-0 top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-[22px]' : 'translate-x-0.5'}`} />
      </button>
    </div>
  )
}

export default function NotificationsCard() {
  const [prefs, setPrefs] = useState<NotifyPrefs>(getPrefs())
  const [perm, setPerm] = useState(notificationSupport())
  const [msg, setMsg] = useState<string | null>(null)

  function toggle(key: keyof NotifyPrefs, value: boolean) {
    setPref(key, value)
    setPrefs(getPrefs())
    if (key === 'sound' && value) {
      unlockAudio()
      playAlert()
    }
    if (key === 'vibrate' && value) vibrate()
  }

  async function toggleSystem(value: boolean) {
    setMsg(null)
    if (!value) {
      toggle('system', false)
      return
    }
    const result = await requestSystemPermission()
    setPerm(result)
    if (result === 'granted') {
      toggle('system', true)
    } else if (result === 'unsupported') {
      setMsg('Este navegador não permite notificações do celular.')
    } else {
      setMsg('O navegador não liberou os avisos. Toque no cadeado ao lado do endereço do site, depois em Permissões, Notificações e escolha Permitir.')
    }
  }

  async function test() {
    setMsg(null)
    await testAlert()
    setMsg('Alerta enviado. Se não ouviu ou sentiu, confira o volume e o modo silencioso do celular.')
  }

  return (
    <section className="card p-5">
      <h2 className="font-bold">Avisos do seu par</h2>
      <p className="mt-1 text-sm text-muted">Quando o seu par adicionar, editar ou excluir um lançamento, você recebe um aviso dizendo o que foi.</p>

      <div className="mt-2 divide-y divide-line">
        <Switch on={prefs.sound} onChange={(v) => toggle('sound', v)} label="Som" hint="Dois toques curtos com o app aberto." />
        <Switch on={prefs.vibrate} onChange={(v) => toggle('vibrate', v)} label="Vibração" hint="Funciona em celulares Android." />
        <Switch
          on={prefs.system && perm === 'granted'}
          onChange={(v) => void toggleSystem(v)}
          label="Notificação do celular"
          hint={perm === 'unsupported' ? 'Não disponível neste navegador.' : 'Aparece na barra do celular quando o app está em segundo plano.'}
        />
      </div>

      <button type="button" className="btn-secondary mt-3 w-full" onClick={() => void test()}>Testar alerta</button>
      {msg && <p role="status" className="mt-3 text-sm text-muted">{msg}</p>}
      <p className="mt-3 text-xs text-muted">
        O aviso chega enquanto o app está aberto ou em segundo plano. Se o celular fechar o app por completo, você vê o que mudou assim que abrir de novo.
        As escolhas valem só para este aparelho.
      </p>
    </section>
  )
}
