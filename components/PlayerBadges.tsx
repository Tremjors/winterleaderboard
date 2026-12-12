import type { Division, PlayerStatus, PointCategory } from '@/types/database'

const DIVISION_BADGE: Record<Division, string> = {
  MAIN: 'bg-amber-400/10 text-amber-300 ring-amber-400/25',
  DEV: 'bg-cyan-400/10 text-cyan-300 ring-cyan-400/25',
  ACADEMY: 'bg-violet-400/10 text-violet-300 ring-violet-400/25',
}

const STATUS_BADGE: Record<PlayerStatus, string> = {
  ACTIVE: 'bg-slate-400/10 text-slate-300 ring-slate-400/20',
  PROMOTION_ZONE: 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/25',
  PROBATION: 'bg-rose-400/10 text-rose-300 ring-rose-400/25',
  WAITLIST: 'bg-amber-400/10 text-amber-300 ring-amber-400/25',
  DISQUALIFIED: 'bg-red-500/10 text-red-300 ring-red-400/25',
}

const STATUS_DOT: Record<PlayerStatus, string> = {
  ACTIVE: 'bg-slate-400',
  PROMOTION_ZONE: 'bg-emerald-400',
  PROBATION: 'bg-rose-400',
  WAITLIST: 'bg-amber-400',
  DISQUALIFIED: 'bg-red-400',
}

const CATEGORY_BADGE: Record<PointCategory, string> = {
  MATCH: 'bg-cyan-400/10 text-cyan-300 ring-cyan-400/25',
  LEADERSHIP: 'bg-amber-400/10 text-amber-300 ring-amber-400/25',
  WEEKLY: 'bg-violet-400/10 text-violet-300 ring-violet-400/25',
  PENALTY: 'bg-rose-400/10 text-rose-300 ring-rose-400/25',
}

export function DivisionBadge({ division }: { division: Division }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold tracking-[0.12em] ring-1 ring-inset ${DIVISION_BADGE[division]}`}
    >
      {division}
    </span>
  )
}

export function StatusBadge({ status }: { status: PlayerStatus }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold tracking-[0.08em] ring-1 ring-inset ${STATUS_BADGE[status]}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[status]}`} aria-hidden="true" />
      {status.replace('_', ' ')}
    </span>
  )
}

export function PointCategoryBadge({ category }: { category: PointCategory }) {
  return (
    <span
      className={`inline-flex rounded-full px-2 py-0.5 text-[9px] font-bold tracking-[0.12em] ring-1 ring-inset ${CATEGORY_BADGE[category]}`}
    >
      {category}
    </span>
  )
}

export function TeamBadge({
  name,
  color,
  className = '',
}: {
  name: string | null
  color?: string | null
  className?: string
}) {
  if (!name) {
    return <span className="text-slate-600">—</span>
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] ${
        color ? '' : 'border-white/10 bg-white/[0.04] text-slate-300'
      } ${className}`}
      style={
        color
          ? {
              color,
              backgroundColor: `color-mix(in srgb, ${color} 14%, transparent)`,
              borderColor: `color-mix(in srgb, ${color} 38%, transparent)`,
            }
          : undefined
      }
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${color ? '' : 'bg-slate-400'}`}
        style={color ? { backgroundColor: color } : undefined}
        aria-hidden="true"
      />
      {name}
    </span>
  )
}
