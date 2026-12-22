import { useCouple } from './CoupleContext'
import { initials } from './format'

export default function Avatars() {
  const { members } = useCouple()
  return (
    <div className="flex -space-x-2" aria-label="Integrantes do casal">
      {members.map((m) => (
        <span
          key={m.id}
          title={m.display_name}
          className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-canvas bg-brand-soft text-xs font-bold text-brand"
        >
          {initials(m.display_name || '?')}
        </span>
      ))}
    </div>
  )
}
