'use client'

import Link from 'next/link'
import {
  useActionState,
  useMemo,
  useState,
  useTransition,
  type FormEvent,
} from 'react'
import {
  createPlayer,
  createTournament,
  logPointEntry,
  loginAdmin,
  logoutAdmin,
  updatePlayerRoster,
  type AdminActionState,
  type AdminPointEntryInput,
  type CreatePlayerInput,
  type UpdatePlayerRosterInput,
} from '@/app/admin/actions'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import {
  DivisionBadge,
  PointCategoryBadge,
  StatusBadge,
  TeamBadge,
} from '@/components/PlayerBadges'
import type {
  Division,
  PlayerStatus,
  PointCategory,
  Team,
  Tournament,
} from '@/types/database'

export type AdminPlayer = {
  id: string
  discord_name: string | null
  discord_id: string | null
  avatar_url: string | null
  riot_id: string | null
  valorant_rank: string | null
  team_id: string | null
  division: Division
  team_name: string | null
  role: string | null
  status: PlayerStatus
  total_points: number
  created_at: string
  team: Team | null
}

export type AdminRecentLog = {
  id: string
  player_id: string
  player_name: string
  points_delta: number
  reason: string
  category: PointCategory
  created_at: string
  tournament: Tournament | null
}

export type AdminPortalProps = {
  players: AdminPlayer[]
  teams: Team[]
  tournaments: Tournament[]
  recentLogs: AdminRecentLog[]
}

type AdminTab = 'points' | 'roster' | 'activity'

type Feedback = {
  tone: 'success' | 'error'
  text: string
}

type Preset = {
  label: string
  points: number
}

const INITIAL_ACTION_STATE: AdminActionState = {
  ok: false,
  message: '',
}

const OPS_PRESETS: Record<PointCategory, Preset[]> = {
  MATCH: [
    { label: 'Match Victory', points: 10 },
    { label: 'Match MVP', points: 5 },
    { label: 'Team MVP', points: 3 },
    { label: 'Match Participation', points: 1 },
  ],
  LEADERSHIP: [{ label: 'Outstanding Leadership', points: 2 }],
  WEEKLY: [
    { label: 'Complete Weekly Assignment', points: 5 },
    { label: 'Attend Scheduled Practice', points: 1 },
    { label: 'Submit Proper VOD Review', points: 1 },
    { label: 'Outstanding Improvement', points: 2 },
  ],
  PENALTY: [
    { label: 'Unexcused Absence', points: -3 },
    { label: 'Unsportsmanlike Behavior', points: -5 },
  ],
}

const CATEGORY_TABS: { label: string; value: PointCategory }[] = [
  { label: 'Match', value: 'MATCH' },
  { label: 'Leadership', value: 'LEADERSHIP' },
  { label: 'Weekly', value: 'WEEKLY' },
  { label: 'Penalty', value: 'PENALTY' },
]

const CATEGORY_ACTIVE: Record<PointCategory, string> = {
  MATCH: 'border-cyan-400/50 bg-cyan-400/10 text-cyan-200',
  LEADERSHIP: 'border-amber-400/50 bg-amber-400/10 text-amber-200',
  WEEKLY: 'border-violet-400/50 bg-violet-400/10 text-violet-200',
  PENALTY: 'border-rose-400/50 bg-rose-400/10 text-rose-200',
}

const STATUS_OPTIONS: PlayerStatus[] = [
  'ACTIVE',
  'PROMOTION_ZONE',
  'PROBATION',
  'WAITLIST',
  'DISQUALIFIED',
]

const DIVISION_OPTIONS: Division[] = ['MAIN', 'DEV', 'ACADEMY']

const TAB_OPTIONS: { label: string; description: string; value: AdminTab }[] = [
  { label: 'Log Points', description: 'OPS v1.1 entries', value: 'points' },
  { label: 'Roster', description: 'Profiles and teams', value: 'roster' },
  { label: 'Activity', description: 'Recent point log', value: 'activity' },
]

const inputClass =
  'w-full rounded-xl border border-white/10 bg-[#070c14] px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-colors placeholder:text-slate-600 focus:border-cyan-400/50 focus:ring-2 focus:ring-cyan-400/15 disabled:cursor-not-allowed disabled:opacity-60'

const labelClass =
  'mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500'

const dateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
})

const tournamentDateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})

function playerName(player: Pick<AdminPlayer, 'discord_name' | 'riot_id'>) {
  return player.discord_name?.trim() || player.riot_id?.trim() || 'Unknown Player'
}

function formatDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : dateFormatter.format(date)
}

function formatTournamentDate(value: string) {
  const date = new Date(`${value}T00:00:00.000Z`)
  return Number.isNaN(date.getTime()) ? value : tournamentDateFormatter.format(date)
}

function formatDelta(delta: number) {
  return `${delta > 0 ? '+' : ''}${delta.toLocaleString('en-US')}`
}

function makeFeedback(result: AdminActionState, successText?: string): Feedback {
  return {
    tone: result.ok ? 'success' : 'error',
    text: result.ok ? successText ?? result.message : result.message,
  }
}

function sortPlayers(players: AdminPlayer[]) {
  return [...players].sort((left, right) => {
    if (right.total_points !== left.total_points) {
      return right.total_points - left.total_points
    }

    return playerName(left).localeCompare(playerName(right))
  })
}

export function AdminLoginForm({ configured }: { configured: boolean }) {
  const [state, formAction, pending] = useActionState(loginAdmin, INITIAL_ACTION_STATE)

  return (
    <div className="mx-auto w-full max-w-md">
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#0c1524] via-[#080d16] to-[#070b12] p-6 shadow-2xl shadow-black/40 sm:p-8">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/60 to-transparent"
        />
        <div
          aria-hidden="true"
          className="absolute -right-20 -top-24 h-64 w-64 rounded-full bg-cyan-400/10 blur-3xl"
        />

        <div className="relative">
          <span className="inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/[0.06] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.26em] text-cyan-300">
            <span
              className="h-1.5 w-1.5 rounded-full bg-cyan-400 shadow-[0_0_10px_2px_rgba(34,211,238,0.65)]"
              aria-hidden="true"
            />
            Coach Access
          </span>

          <h1 className="mt-5 text-3xl font-black uppercase tracking-tight text-white">
            Coach Portal
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Sign in with your coach credentials to manage OPS v1.1 points, tournaments,
            and the player roster.
          </p>

          {!configured ? (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-amber-400/25 bg-amber-400/[0.06] px-4 py-3 text-xs text-amber-200"
            >
              Admin sign-in is not configured on this server. Add{' '}
              <code className="font-mono text-amber-100">ADMIN_USERNAME</code>,{' '}
              <code className="font-mono text-amber-100">ADMIN_PASSWORD</code>, and{' '}
              <code className="font-mono text-amber-100">ADMIN_SESSION_SECRET</code>.
            </div>
          ) : null}

          <form action={formAction} className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-username" className={labelClass}>
                Username
              </label>
              <input
                id="admin-username"
                name="username"
                type="text"
                required
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                className={inputClass}
                placeholder="Coach username"
                disabled={pending}
              />
            </div>

            <div>
              <label htmlFor="admin-password" className={labelClass}>
                Password
              </label>
              <input
                id="admin-password"
                name="password"
                type="password"
                required
                autoComplete="current-password"
                className={inputClass}
                placeholder="Password"
                disabled={pending}
              />
            </div>

            {state.message ? (
              <div
                role={state.ok ? 'status' : 'alert'}
                className={`rounded-xl border px-4 py-3 text-xs ${
                  state.ok
                    ? 'border-emerald-400/25 bg-emerald-400/[0.06] text-emerald-200'
                    : 'border-rose-400/25 bg-rose-400/[0.06] text-rose-200'
                }`}
              >
                {state.message}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={pending}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-400/30 bg-cyan-400/15 px-4 py-3 text-xs font-bold uppercase tracking-[0.18em] text-cyan-100 outline-none transition-colors hover:bg-cyan-400/20 focus-visible:ring-2 focus-visible:ring-cyan-400/50 focus-visible:ring-offset-2 focus-visible:ring-offset-[#05070c] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {pending ? 'Checking credentials…' : 'Enter the portal'}
            </button>
          </form>

          <p className="mt-4 text-center text-[10px] font-medium uppercase tracking-[0.18em] text-slate-600">
            Username and password only · No email required
          </p>
        </div>
      </section>

      <div className="mt-5 text-center">
        <Link
          href="/"
          className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500 transition-colors hover:text-cyan-300"
        >
          ← Back to public leaderboard
        </Link>
      </div>
    </div>
  )
}

export function AdminPortal({
  players,
  teams,
  tournaments,
  recentLogs,
}: AdminPortalProps) {
  const [tab, setTab] = useState<AdminTab>('points')
  const activeTeams = teams.filter((team) => team.is_active)
  const rosterPlayers = useMemo(() => sortPlayers(players), [players])

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#0c1524] via-[#080d16] to-[#070b12] p-6 shadow-2xl shadow-black/40 sm:p-8">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/60 to-transparent"
        />
        <div
          aria-hidden="true"
          className="absolute -right-20 -top-24 h-64 w-64 rounded-full bg-cyan-400/10 blur-3xl"
        />

        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/[0.06] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.26em] text-cyan-300">
                <span
                  className="h-1.5 w-1.5 rounded-full bg-cyan-400 shadow-[0_0_10px_2px_rgba(34,211,238,0.65)]"
                  aria-hidden="true"
                />
                Private Coach Portal
              </span>
              <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-slate-500">
                OPS v1.1 · Winter Points
              </span>
            </div>

            <h1 className="mt-5 text-4xl font-black uppercase tracking-tight text-white sm:text-5xl">
              Roster{' '}
              <span className="bg-gradient-to-r from-cyan-200 via-cyan-300 to-sky-500 bg-clip-text text-transparent">
                Control
              </span>
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-400">
              Log Winter Points, link tournament results, create events, and keep every
              player profile current without touching the database directly.
            </p>
          </div>

          <div className="flex shrink-0 flex-col gap-2 sm:items-end">
            <Link
              href="/"
              className="inline-flex items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-300 transition-colors hover:border-cyan-400/30 hover:text-cyan-200"
            >
              View public leaderboard
            </Link>
            <form action={logoutAdmin}>
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center rounded-xl border border-rose-400/20 bg-rose-400/[0.05] px-3.5 py-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-rose-300 transition-colors hover:bg-rose-400/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/40"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>
      </section>

      <section aria-label="Roster summary" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Players" value={players.length.toLocaleString('en-US')} />
        <StatCard label="Active Teams" value={activeTeams.length.toLocaleString('en-US')} />
        <StatCard label="Tournaments" value={tournaments.length.toLocaleString('en-US')} />
        <StatCard label="Recent Entries" value={recentLogs.length.toLocaleString('en-US')} />
      </section>

      <nav
        aria-label="Coach portal sections"
        className="grid gap-2 rounded-2xl border border-white/10 bg-[#080d16]/90 p-2 sm:grid-cols-3"
      >
        {TAB_OPTIONS.map((option) => {
          const active = tab === option.value

          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              onClick={() => setTab(option.value)}
              className={`rounded-xl px-4 py-3 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-cyan-400/40 ${
                active
                  ? 'border border-cyan-400/30 bg-cyan-400/[0.08] text-cyan-100'
                  : 'border border-transparent text-slate-400 hover:bg-white/[0.03] hover:text-slate-200'
              }`}
            >
              <span className="block text-[11px] font-bold uppercase tracking-[0.18em]">
                {option.label}
              </span>
              <span className="mt-0.5 block text-[10px] font-medium text-slate-500">
                {option.description}
              </span>
            </button>
          )
        })}
      </nav>

      {tab === 'points' ? (
        <PointsPanel
          players={rosterPlayers}
          teams={teams}
          tournaments={tournaments}
          recentLogs={recentLogs}
        />
      ) : null}

      {tab === 'roster' ? <RosterPanel players={rosterPlayers} teams={teams} /> : null}

      {tab === 'activity' ? <ActivityPanel logs={recentLogs} /> : null}
    </div>
  )
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#0a0f19]/80 px-4 py-3.5 shadow-lg shadow-black/20 backdrop-blur">
      <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
        {label}
      </p>
      <p className="mt-2 text-2xl font-bold tabular-nums text-white">{value}</p>
    </div>
  )
}

function FeedbackBanner({ feedback }: { feedback: Feedback | null }) {
  if (!feedback) {
    return null
  }

  return (
    <div
      role={feedback.tone === 'error' ? 'alert' : 'status'}
      className={`rounded-xl border px-4 py-3 text-xs ${
        feedback.tone === 'success'
          ? 'border-emerald-400/25 bg-emerald-400/[0.06] text-emerald-200'
          : 'border-rose-400/25 bg-rose-400/[0.06] text-rose-200'
      }`}
    >
      {feedback.text}
    </div>
  )
}

function PointsPanel({
  players,
  teams,
  tournaments,
  recentLogs,
}: {
  players: AdminPlayer[]
  teams: Team[]
  tournaments: Tournament[]
  recentLogs: AdminRecentLog[]
}) {
  const [search, setSearch] = useState('')
  const [teamFilter, setTeamFilter] = useState('ALL')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [category, setCategory] = useState<PointCategory>('MATCH')
  const [pointsDelta, setPointsDelta] = useState('')
  const [reason, setReason] = useState('')
  const [tournamentId, setTournamentId] = useState('')
  const [createdTournaments, setCreatedTournaments] = useState<Tournament[]>([])
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [pending, startTransition] = useTransition()

  const tournamentOptions = useMemo(() => {
    const merged = new Map<string, Tournament>()

    for (const tournament of tournaments) {
      merged.set(tournament.id, tournament)
    }

    for (const tournament of createdTournaments) {
      merged.set(tournament.id, tournament)
    }

    return Array.from(merged.values()).sort((left, right) =>
      right.event_date.localeCompare(left.event_date),
    )
  }, [createdTournaments, tournaments])

  const query = search.trim().toLowerCase()
  const filteredPlayers = useMemo(() => {
    return players.filter((player) => {
      if (teamFilter !== 'ALL') {
        const matchesTeam =
          player.team_id === teamFilter || player.team?.id === teamFilter

        if (!matchesTeam) {
          return false
        }
      }

      if (!query) {
        return true
      }

      const searchable = [
        player.discord_name,
        player.riot_id,
        player.discord_id,
        player.team_name,
        player.team?.name,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()

      return searchable.includes(query)
    })
  }, [players, query, teamFilter])

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds])
  const selectedPlayers = players.filter((player) => selectedSet.has(player.id))

  function togglePlayer(playerId: string) {
    setSelectedIds((current) =>
      current.includes(playerId)
        ? current.filter((value) => value !== playerId)
        : [...current, playerId],
    )
  }

  function selectVisiblePlayers() {
    setSelectedIds((current) => {
      const next = new Set(current)

      for (const player of filteredPlayers) {
        next.add(player.id)
      }

      return Array.from(next)
    })
  }

  function chooseCategory(nextCategory: PointCategory) {
    setCategory(nextCategory)
    setPointsDelta('')
    setReason('')
  }

  function choosePreset(preset: Preset) {
    setPointsDelta(String(preset.points))
    setReason(preset.label)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFeedback(null)

    const delta = Number(pointsDelta)
    const trimmedReason = reason.trim()

    if (selectedIds.length === 0) {
      setFeedback({ tone: 'error', text: 'Select at least one player.' })
      return
    }

    if (!Number.isSafeInteger(delta) || delta === 0) {
      setFeedback({
        tone: 'error',
        text: 'Points must be a non-zero whole number.',
      })
      return
    }

    if (!trimmedReason) {
      setFeedback({ tone: 'error', text: 'Add a reason for this point entry.' })
      return
    }

    const input: AdminPointEntryInput = {
      playerIds: selectedIds,
      category,
      pointsDelta: delta,
      reason: trimmedReason,
      tournamentId: tournamentId || null,
    }

    startTransition(async () => {
      const result = await logPointEntry(input)
      setFeedback(makeFeedback(result))

      if (result.ok) {
        setSelectedIds([])
        setPointsDelta('')
        setReason('')
      }
    })
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(20rem,0.85fr)]">
      <form
        onSubmit={handleSubmit}
        className="overflow-hidden rounded-2xl border border-white/10 bg-[#080d16]/90 shadow-2xl shadow-black/30"
      >
        <div className="border-b border-white/10 bg-white/[0.015] px-5 py-4">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-300">
            Log OPS v1.1 Points
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Select one or more players, choose a preset, and attach a tournament when
            the entry is match-related.
          </p>
        </div>

        <div className="space-y-5 p-5">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_12rem]">
            <div>
              <label htmlFor="point-player-search" className={labelClass}>
                Find players
              </label>
              <input
                id="point-player-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search Discord, Riot ID, or team"
                className={inputClass}
                disabled={pending}
              />
            </div>
            <div>
              <label htmlFor="point-team-filter" className={labelClass}>
                Team filter
              </label>
              <select
                id="point-team-filter"
                value={teamFilter}
                onChange={(event) => setTeamFilter(event.target.value)}
                className={inputClass}
                disabled={pending}
              >
                <option value="ALL">All teams</option>
                {teams.map((team) => (
                  <option key={team.id} value={team.id}>
                    {team.name}
                    {team.is_active ? '' : ' (inactive)'}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                {selectedIds.length} selected · {filteredPlayers.length} shown
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={selectVisiblePlayers}
                  disabled={pending || filteredPlayers.length === 0}
                  className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-300 transition-colors hover:border-cyan-400/30 hover:text-cyan-200 disabled:opacity-50"
                >
                  Select visible
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  disabled={pending || selectedIds.length === 0}
                  className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 transition-colors hover:text-slate-200 disabled:opacity-50"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="max-h-64 overflow-y-auto rounded-xl border border-white/10 bg-[#060a11]">
              {filteredPlayers.length > 0 ? (
                <ul className="divide-y divide-white/[0.06]">
                  {filteredPlayers.map((player) => {
                    const checked = selectedSet.has(player.id)

                    return (
                      <li key={player.id}>
                        <label
                          className={`flex cursor-pointer items-center gap-3 px-3.5 py-2.5 transition-colors ${
                            checked ? 'bg-cyan-400/[0.06]' : 'hover:bg-white/[0.03]'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => togglePlayer(player.id)}
                            disabled={pending}
                            className="h-4 w-4 rounded border-white/20 bg-[#070c14] accent-cyan-400"
                          />
                          <PlayerAvatar
                            name={playerName(player)}
                            src={player.avatar_url}
                            color={player.team?.color_hex}
                            size="sm"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold text-slate-200">
                              {playerName(player)}
                            </span>
                            <span className="mt-0.5 flex flex-wrap items-center gap-1.5">
                              <TeamBadge
                                name={player.team?.name ?? player.team_name}
                                color={player.team?.color_hex}
                              />
                              <StatusBadge status={player.status} />
                            </span>
                          </span>
                          <span className="shrink-0 text-xs font-bold tabular-nums text-cyan-300">
                            {player.total_points.toLocaleString('en-US')} WP
                          </span>
                        </label>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <p className="px-4 py-8 text-center text-sm text-slate-500">
                  No players match that filter.
                </p>
              )}
            </div>
          </div>

          {selectedPlayers.length > 0 ? (
            <div className="flex flex-wrap gap-1.5" aria-label="Selected players">
              {selectedPlayers.map((player) => (
                <span
                  key={player.id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/20 bg-cyan-400/[0.06] px-2.5 py-1 text-[10px] font-semibold text-cyan-100"
                >
                  {playerName(player)}
                  <button
                    type="button"
                    onClick={() => togglePlayer(player.id)}
                    disabled={pending}
                    aria-label={`Remove ${playerName(player)}`}
                    className="text-cyan-300/70 transition-colors hover:text-white"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          ) : null}

          <div>
            <span className={labelClass}>Category</span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {CATEGORY_TABS.map((option) => {
                const active = category === option.value

                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => chooseCategory(option.value)}
                    disabled={pending}
                    className={`rounded-xl border px-3 py-2 text-[10px] font-bold uppercase tracking-[0.14em] transition-colors ${
                      active
                        ? CATEGORY_ACTIVE[option.value]
                        : 'border-white/10 bg-white/[0.02] text-slate-400 hover:border-white/20 hover:text-slate-200'
                    }`}
                  >
                    {option.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <span className={labelClass}>OPS v1.1 presets</span>
            <div className="grid gap-2 sm:grid-cols-2">
              {OPS_PRESETS[category].map((preset) => {
                const selected =
                  pointsDelta === String(preset.points) && reason === preset.label

                return (
                  <button
                    key={preset.label}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => choosePreset(preset)}
                    disabled={pending}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                      selected
                        ? 'border-cyan-400/40 bg-cyan-400/[0.08] text-cyan-100'
                        : 'border-white/10 bg-white/[0.02] text-slate-300 hover:border-white/20'
                    }`}
                  >
                    <span className="text-xs font-medium">{preset.label}</span>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                        preset.points > 0
                          ? 'bg-emerald-400/10 text-emerald-300'
                          : 'bg-rose-400/10 text-rose-300'
                      }`}
                    >
                      {formatDelta(preset.points)} WP
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-[10rem_minmax(0,1fr)]">
            <div>
              <label htmlFor="points-delta" className={labelClass}>
                Points delta
              </label>
              <input
                id="points-delta"
                type="number"
                step={1}
                min={-1000}
                max={1000}
                value={pointsDelta}
                onChange={(event) => setPointsDelta(event.target.value)}
                className={`${inputClass} tabular-nums`}
                placeholder="+10 or -3"
                disabled={pending}
                required
              />
            </div>
            <div>
              <label htmlFor="points-reason" className={labelClass}>
                Reason
              </label>
              <input
                id="points-reason"
                type="text"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                maxLength={500}
                className={inputClass}
                placeholder="Clear reason for the adjustment"
                disabled={pending}
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="points-tournament" className={labelClass}>
              Tournament / match
            </label>
            <select
              id="points-tournament"
              value={tournamentId}
              onChange={(event) => setTournamentId(event.target.value)}
              className={inputClass}
              disabled={pending}
            >
              <option value="">No tournament · manual entry</option>
              {tournamentOptions.map((tournament) => (
                <option key={tournament.id} value={tournament.id}>
                  {tournament.name} · {tournament.event_type} ·{' '}
                  {formatTournamentDate(tournament.event_date)}
                </option>
              ))}
            </select>
          </div>

          <FeedbackBanner feedback={feedback} />

          <button
            type="submit"
            disabled={pending || selectedIds.length === 0}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-400/30 bg-cyan-400/15 px-4 py-3 text-xs font-bold uppercase tracking-[0.18em] text-cyan-100 outline-none transition-colors hover:bg-cyan-400/20 focus-visible:ring-2 focus-visible:ring-cyan-400/50 focus-visible:ring-offset-2 focus-visible:ring-offset-[#05070c] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {pending
              ? 'Saving point entry…'
              : `Log ${selectedIds.length || ''} ${
                  selectedIds.length === 1 ? 'player' : 'players'
                }`}
          </button>
        </div>
      </form>

      <div className="space-y-4">
        <TournamentCreator
          onCreated={(tournament) => {
            setCreatedTournaments((current) => [...current, tournament])
            setTournamentId(tournament.id)
          }}
        />

        <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#080d16]/90 shadow-2xl shadow-black/30">
          <div className="border-b border-white/10 bg-white/[0.015] px-5 py-4">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-300">
              Recent Activity
            </h2>
            <p className="mt-1 text-xs text-slate-500">Latest point entries across the roster.</p>
          </div>

          {recentLogs.length > 0 ? (
            <ul className="divide-y divide-white/[0.06]">
              {recentLogs.slice(0, 5).map((log) => (
                <li key={log.id} className="px-5 py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-200">
                        {log.player_name}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        {log.reason}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 text-sm font-bold tabular-nums ${
                        log.points_delta > 0
                          ? 'text-emerald-300'
                          : log.points_delta < 0
                            ? 'text-rose-300'
                            : 'text-slate-400'
                      }`}
                    >
                      {formatDelta(log.points_delta)}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <PointCategoryBadge category={log.category} />
                    {log.tournament ? (
                      <span className="text-[10px] font-medium text-slate-500">
                        {log.tournament.name}
                      </span>
                    ) : null}
                    <span className="ml-auto text-[10px] text-slate-600">
                      {formatDate(log.created_at)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-10 text-center text-sm text-slate-500">
              No point entries have been logged yet.
            </p>
          )}
        </section>
      </div>
    </div>
  )
}

function TournamentCreator({
  onCreated,
}: {
  onCreated: (tournament: Tournament) => void
}) {
  const [name, setName] = useState('')
  const [eventType, setEventType] = useState('')
  const [eventDate, setEventDate] = useState('')
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [pending, startTransition] = useTransition()

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFeedback(null)

    if (!name.trim() || !eventType.trim() || !eventDate) {
      setFeedback({
        tone: 'error',
        text: 'Name, event type, and event date are required.',
      })
      return
    }

    startTransition(async () => {
      const result = await createTournament({
        name: name.trim(),
        eventType: eventType.trim(),
        eventDate,
      })

      setFeedback(makeFeedback(result, result.tournament ? `Created ${result.tournament.name}.` : undefined))

      if (result.ok && result.tournament) {
        onCreated(result.tournament)
        setName('')
        setEventType('')
        setEventDate('')
      }
    })
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#080d16]/90 shadow-2xl shadow-black/30">
      <div className="border-b border-white/10 bg-white/[0.015] px-5 py-4">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-300">
          Create Tournament
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Add an event, then link match entries to it.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3 p-5">
        <div>
          <label htmlFor="tournament-name" className={labelClass}>
            Name
          </label>
          <input
            id="tournament-name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={120}
            className={inputClass}
            placeholder="Winter Invitational"
            disabled={pending}
            required
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
          <div>
            <label htmlFor="tournament-type" className={labelClass}>
              Event type
            </label>
            <input
              id="tournament-type"
              type="text"
              value={eventType}
              onChange={(event) => setEventType(event.target.value)}
              maxLength={60}
              className={inputClass}
              placeholder="Scrim / Tournament"
              disabled={pending}
              required
            />
          </div>
          <div>
            <label htmlFor="tournament-date" className={labelClass}>
              Event date
            </label>
            <input
              id="tournament-date"
              type="date"
              value={eventDate}
              onChange={(event) => setEventDate(event.target.value)}
              className={inputClass}
              disabled={pending}
              required
            />
          </div>
        </div>

        <FeedbackBanner feedback={feedback} />

        <button
          type="submit"
          disabled={pending}
          className="inline-flex w-full items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-200 outline-none transition-colors hover:border-cyan-400/30 hover:text-cyan-200 focus-visible:ring-2 focus-visible:ring-cyan-400/40 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? 'Creating tournament…' : 'Create tournament'}
        </button>
      </form>
    </section>
  )
}

function RosterPanel({ players, teams }: { players: AdminPlayer[]; teams: Team[] }) {
  const [selectedPlayerId, setSelectedPlayerId] = useState(players[0]?.id ?? '')
  const [search, setSearch] = useState('')
  const [showCreatePlayer, setShowCreatePlayer] = useState(false)

  const selectedPlayer =
    players.find((player) => player.id === selectedPlayerId) ?? players[0] ?? null

  const query = search.trim().toLowerCase()
  const filteredPlayers = useMemo(() => {
    if (!query) {
      return players
    }

    return players.filter((player) => {
      const searchable = [
        player.discord_name,
        player.riot_id,
        player.discord_id,
        player.team_name,
        player.team?.name,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()

      return searchable.includes(query)
    })
  }, [players, query])

  return (
    <div className="space-y-4">
      <div className="grid gap-4 xl:grid-cols-[minmax(18rem,0.78fr)_minmax(0,1.5fr)]">
        <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#080d16]/90 shadow-2xl shadow-black/30">
          <div className="border-b border-white/10 bg-white/[0.015] px-4 py-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-300">
                  Roster
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {players.length} {players.length === 1 ? 'player' : 'players'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreatePlayer((current) => !current)}
                className="rounded-lg border border-cyan-400/25 bg-cyan-400/[0.07] px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-cyan-200 transition-colors hover:bg-cyan-400/15"
              >
                {showCreatePlayer ? 'Close' : 'Add player'}
              </button>
            </div>

            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search roster"
              className={`${inputClass} mt-3 py-2`}
            />
          </div>

          <div className="max-h-[34rem] overflow-y-auto">
            {filteredPlayers.length > 0 ? (
              <ul className="divide-y divide-white/[0.06]">
                {filteredPlayers.map((player) => {
                  const selected = selectedPlayer?.id === player.id

                  return (
                    <li key={player.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedPlayerId(player.id)}
                        aria-pressed={selected}
                        className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-colors ${
                          selected ? 'bg-cyan-400/[0.07]' : 'hover:bg-white/[0.03]'
                        }`}
                      >
                        <PlayerAvatar
                          name={playerName(player)}
                          src={player.avatar_url}
                          color={player.team?.color_hex}
                          size="sm"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-slate-200">
                            {playerName(player)}
                          </span>
                          <span className="mt-1 flex flex-wrap items-center gap-1.5">
                            <TeamBadge
                              name={player.team?.name ?? player.team_name}
                              color={player.team?.color_hex}
                            />
                            <StatusBadge status={player.status} />
                          </span>
                        </span>
                        <span className="shrink-0 text-xs font-bold tabular-nums text-cyan-300">
                          {player.total_points.toLocaleString('en-US')}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="px-4 py-10 text-center text-sm text-slate-500">
                No players match that search.
              </p>
            )}
          </div>
        </section>

        <div className="space-y-4">
          {showCreatePlayer ? <CreatePlayerPanel teams={teams} /> : null}

          {selectedPlayer ? (
            <RosterEditor
              key={selectedPlayer.id}
              player={selectedPlayer}
              teams={teams}
            />
          ) : (
            <section className="rounded-2xl border border-white/10 bg-[#080d16]/90 p-10 text-center">
              <p className="text-sm text-slate-400">
                Add a player to begin managing the roster.
              </p>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}

function RosterEditor({ player, teams }: { player: AdminPlayer; teams: Team[] }) {
  const [teamId, setTeamId] = useState(player.team_id ?? '')
  const [status, setStatus] = useState<PlayerStatus>(player.status)
  const [division, setDivision] = useState<Division>(player.division)
  const [valorantRank, setValorantRank] = useState(player.valorant_rank ?? '')
  const [discordName, setDiscordName] = useState(player.discord_name ?? '')
  const [riotId, setRiotId] = useState(player.riot_id ?? '')
  const [discordId, setDiscordId] = useState(player.discord_id ?? '')
  const [avatarUrl, setAvatarUrl] = useState(player.avatar_url ?? '')
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [pending, startTransition] = useTransition()

  const selectedTeam = teams.find((team) => team.id === teamId) ?? null
  const previewName = discordName.trim() || playerName(player)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFeedback(null)

    const input: UpdatePlayerRosterInput = {
      playerId: player.id,
      teamId: teamId || null,
      status,
      division,
      valorantRank,
      discordName,
      riotId,
      discordId,
      avatarUrl,
    }

    startTransition(async () => {
      const result = await updatePlayerRoster(input)
      setFeedback(makeFeedback(result))
    })
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#080d16]/90 shadow-2xl shadow-black/30">
      <div className="border-b border-white/10 bg-white/[0.015] px-5 py-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <PlayerAvatar
              name={previewName}
              src={avatarUrl || null}
              color={selectedTeam?.color_hex}
              size="md"
            />
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold text-white">{previewName}</h2>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <DivisionBadge division={division} />
                <StatusBadge status={status} />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-cyan-400/20 bg-cyan-400/[0.05] px-3.5 py-2 text-center sm:text-right">
            <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-cyan-300/70">
              Total WP
            </p>
            <p className="mt-0.5 text-xl font-black tabular-nums text-cyan-200">
              {player.total_points.toLocaleString('en-US')}
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="roster-team" className={labelClass}>
              Team
            </label>
            <select
              id="roster-team"
              value={teamId}
              onChange={(event) => setTeamId(event.target.value)}
              className={inputClass}
              disabled={pending}
            >
              <option value="">No team</option>
              {teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                  {team.is_active ? '' : ' (inactive)'}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="roster-status" className={labelClass}>
              Status
            </label>
            <select
              id="roster-status"
              value={status}
              onChange={(event) => setStatus(event.target.value as PlayerStatus)}
              className={inputClass}
              disabled={pending}
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option.replace('_', ' ')}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="roster-division" className={labelClass}>
              Division
            </label>
            <select
              id="roster-division"
              value={division}
              onChange={(event) => setDivision(event.target.value as Division)}
              className={inputClass}
              disabled={pending}
            >
              {DIVISION_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="roster-rank" className={labelClass}>
              Valorant rank
            </label>
            <input
              id="roster-rank"
              type="text"
              value={valorantRank}
              onChange={(event) => setValorantRank(event.target.value)}
              maxLength={60}
              className={inputClass}
              placeholder="Immortal 2"
              disabled={pending}
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="roster-discord-name" className={labelClass}>
              Discord name
            </label>
            <input
              id="roster-discord-name"
              type="text"
              value={discordName}
              onChange={(event) => setDiscordName(event.target.value)}
              maxLength={80}
              className={inputClass}
              placeholder="discord username"
              disabled={pending}
            />
          </div>
          <div>
            <label htmlFor="roster-discord-id" className={labelClass}>
              Discord ID
            </label>
            <input
              id="roster-discord-id"
              type="text"
              value={discordId}
              onChange={(event) => setDiscordId(event.target.value)}
              maxLength={80}
              className={inputClass}
              placeholder="Snowflake ID"
              disabled={pending}
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="roster-riot-id" className={labelClass}>
              Riot ID
            </label>
            <input
              id="roster-riot-id"
              type="text"
              value={riotId}
              onChange={(event) => setRiotId(event.target.value)}
              maxLength={80}
              className={inputClass}
              placeholder="Name#TAG"
              disabled={pending}
            />
          </div>
          <div>
            <label htmlFor="roster-avatar" className={labelClass}>
              Avatar URL
            </label>
            <input
              id="roster-avatar"
              type="url"
              value={avatarUrl}
              onChange={(event) => setAvatarUrl(event.target.value)}
              maxLength={500}
              className={inputClass}
              placeholder="https://…"
              disabled={pending}
            />
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3 text-[11px] text-slate-500">
          Team swaps never reset accumulated Winter Points. Current total:{' '}
          <span className="font-bold text-cyan-300">
            {player.total_points.toLocaleString('en-US')} WP
          </span>
        </div>

        <FeedbackBanner feedback={feedback} />

        <button
          type="submit"
          disabled={pending}
          className="inline-flex w-full items-center justify-center rounded-xl border border-cyan-400/30 bg-cyan-400/15 px-4 py-3 text-xs font-bold uppercase tracking-[0.18em] text-cyan-100 outline-none transition-colors hover:bg-cyan-400/20 focus-visible:ring-2 focus-visible:ring-cyan-400/50 focus-visible:ring-offset-2 focus-visible:ring-offset-[#05070c] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? 'Saving roster changes…' : 'Save roster & profile'}
        </button>
      </form>
    </section>
  )
}

function CreatePlayerPanel({ teams }: { teams: Team[] }) {
  const [discordName, setDiscordName] = useState('')
  const [discordId, setDiscordId] = useState('')
  const [riotId, setRiotId] = useState('')
  const [avatarUrl, setAvatarUrl] = useState('')
  const [valorantRank, setValorantRank] = useState('')
  const [teamId, setTeamId] = useState('')
  const [division, setDivision] = useState<Division>('DEV')
  const [status, setStatus] = useState<PlayerStatus>('WAITLIST')
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [pending, startTransition] = useTransition()

  const selectedTeam = teams.find((team) => team.id === teamId) ?? null

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFeedback(null)

    if (!discordName.trim()) {
      setFeedback({ tone: 'error', text: 'Enter a Discord name.' })
      return
    }

    const input: CreatePlayerInput = {
      discordName,
      discordId,
      riotId,
      avatarUrl,
      valorantRank,
      teamId: teamId || null,
      division,
      status,
    }

    startTransition(async () => {
      const result = await createPlayer(input)
      setFeedback(makeFeedback(result))

      if (result.ok) {
        setDiscordName('')
        setDiscordId('')
        setRiotId('')
        setAvatarUrl('')
        setValorantRank('')
        setTeamId('')
        setDivision('DEV')
        setStatus('WAITLIST')
      }
    })
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-cyan-400/20 bg-[#080d16]/90 shadow-2xl shadow-black/30">
      <div className="border-b border-white/10 bg-cyan-400/[0.03] px-5 py-4">
        <div className="flex items-center gap-3">
          <PlayerAvatar
            name={discordName.trim() || 'New Player'}
            src={avatarUrl || null}
            color={selectedTeam?.color_hex}
            size="md"
          />
          <div>
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-cyan-200">
              Add Player
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Create a new roster profile starting at 0 WP.
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="new-discord-name" className={labelClass}>
              Discord name
            </label>
            <input
              id="new-discord-name"
              type="text"
              value={discordName}
              onChange={(event) => setDiscordName(event.target.value)}
              maxLength={80}
              className={inputClass}
              placeholder="Required"
              disabled={pending}
              required
            />
          </div>
          <div>
            <label htmlFor="new-discord-id" className={labelClass}>
              Discord ID
            </label>
            <input
              id="new-discord-id"
              type="text"
              value={discordId}
              onChange={(event) => setDiscordId(event.target.value)}
              maxLength={80}
              className={inputClass}
              placeholder="Snowflake ID"
              disabled={pending}
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="new-riot-id" className={labelClass}>
              Riot ID
            </label>
            <input
              id="new-riot-id"
              type="text"
              value={riotId}
              onChange={(event) => setRiotId(event.target.value)}
              maxLength={80}
              className={inputClass}
              placeholder="Name#TAG"
              disabled={pending}
            />
          </div>
          <div>
            <label htmlFor="new-rank" className={labelClass}>
              Valorant rank
            </label>
            <input
              id="new-rank"
              type="text"
              value={valorantRank}
              onChange={(event) => setValorantRank(event.target.value)}
              maxLength={60}
              className={inputClass}
              placeholder="Diamond 3"
              disabled={pending}
            />
          </div>
        </div>

        <div>
          <label htmlFor="new-avatar" className={labelClass}>
            Avatar URL
          </label>
          <input
            id="new-avatar"
            type="url"
            value={avatarUrl}
            onChange={(event) => setAvatarUrl(event.target.value)}
            maxLength={500}
            className={inputClass}
            placeholder="https://…"
            disabled={pending}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="new-team" className={labelClass}>
              Team
            </label>
            <select
              id="new-team"
              value={teamId}
              onChange={(event) => setTeamId(event.target.value)}
              className={inputClass}
              disabled={pending}
            >
              <option value="">No team</option>
              {teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                  {team.is_active ? '' : ' (inactive)'}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="new-division" className={labelClass}>
              Division
            </label>
            <select
              id="new-division"
              value={division}
              onChange={(event) => setDivision(event.target.value as Division)}
              className={inputClass}
              disabled={pending}
            >
              {DIVISION_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="new-status" className={labelClass}>
              Status
            </label>
            <select
              id="new-status"
              value={status}
              onChange={(event) => setStatus(event.target.value as PlayerStatus)}
              className={inputClass}
              disabled={pending}
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option.replace('_', ' ')}
                </option>
              ))}
            </select>
          </div>
        </div>

        <FeedbackBanner feedback={feedback} />

        <button
          type="submit"
          disabled={pending}
          className="inline-flex w-full items-center justify-center rounded-xl border border-cyan-400/30 bg-cyan-400/15 px-4 py-3 text-xs font-bold uppercase tracking-[0.18em] text-cyan-100 outline-none transition-colors hover:bg-cyan-400/20 focus-visible:ring-2 focus-visible:ring-cyan-400/50 focus-visible:ring-offset-2 focus-visible:ring-offset-[#05070c] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? 'Adding player…' : 'Add player to roster'}
        </button>
      </form>
    </section>
  )
}

function ActivityPanel({ logs }: { logs: AdminRecentLog[] }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#080d16]/90 shadow-2xl shadow-black/30">
      <div className="flex flex-col gap-2 border-b border-white/10 bg-white/[0.015] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-300">
            Recent Point Activity
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Latest 12 Winter Points entries across the roster.
          </p>
        </div>
        <span className="inline-flex w-fit items-center rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
          {logs.length} {logs.length === 1 ? 'record' : 'records'}
        </span>
      </div>

      {logs.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] border-collapse text-left text-sm">
            <caption className="sr-only">Recent Winter Points activity, newest first</caption>
            <thead>
              <tr className="border-b border-white/10 bg-white/[0.02] text-[10px] uppercase tracking-[0.2em] text-slate-500">
                <th scope="col" className="w-36 px-5 py-3.5 font-semibold">
                  Date
                </th>
                <th scope="col" className="px-5 py-3.5 font-semibold">
                  Player
                </th>
                <th scope="col" className="w-28 px-5 py-3.5 font-semibold">
                  Category
                </th>
                <th scope="col" className="px-5 py-3.5 font-semibold">
                  Reason
                </th>
                <th scope="col" className="px-5 py-3.5 font-semibold">
                  Tournament
                </th>
                <th scope="col" className="w-24 px-5 py-3.5 text-right font-semibold">
                  WP
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {logs.map((log) => (
                <tr key={log.id} className="transition-colors hover:bg-white/[0.03]">
                  <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-400">
                    <time dateTime={log.created_at}>{formatDate(log.created_at)}</time>
                  </td>
                  <td className="px-5 py-4 font-medium text-slate-200">{log.player_name}</td>
                  <td className="px-5 py-4">
                    <PointCategoryBadge category={log.category} />
                  </td>
                  <td className="max-w-[20rem] px-5 py-4 text-sm text-slate-400">
                    {log.reason}
                  </td>
                  <td className="px-5 py-4 text-xs text-slate-400">
                    {log.tournament?.name ?? 'Manual entry'}
                  </td>
                  <td className="px-5 py-4 text-right">
                    <span
                      className={`inline-flex min-w-16 justify-end text-base font-bold tabular-nums ${
                        log.points_delta > 0
                          ? 'text-emerald-300'
                          : log.points_delta < 0
                            ? 'text-rose-300'
                            : 'text-slate-400'
                      }`}
                    >
                      {formatDelta(log.points_delta)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="px-6 py-16 text-center">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-white/10 bg-white/[0.03] text-lg font-bold text-slate-500">
            +
          </div>
          <h3 className="mt-4 text-base font-semibold text-slate-200">No activity yet</h3>
          <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">
            Log your first OPS v1.1 point entry and it will appear here.
          </p>
        </div>
      )}
    </section>
  )
}
