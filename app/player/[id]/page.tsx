import { io } from 'next/cache'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import {
  DivisionBadge,
  PointCategoryBadge,
  StatusBadge,
  TeamBadge,
} from '@/components/PlayerBadges'
import type { Player, PointLog, Team, Tournament } from '@/types/database'
import { createClient } from '@/utils/supabase/server'

export const metadata: Metadata = {
  title: 'Player Profile | WINTER PROJECT',
}

const dateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
})

function formatDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : dateFormatter.format(date)
}

type ProfileTeam = Pick<Team, 'id' | 'name' | 'division' | 'color_hex' | 'is_active'>
type ProfilePlayer = Omit<Player, 'riot_id' | 'discord_id' | 'teams'> & {
  teams?: ProfileTeam | ProfileTeam[] | null
}

function getPlayerName(player: ProfilePlayer) {
  return player.discord_name?.trim() || 'Unknown Player'
}

function getPlayerTeam(player: ProfilePlayer): ProfileTeam | null {
  const relation = player.teams as ProfileTeam | ProfileTeam[] | null | undefined

  if (Array.isArray(relation)) {
    return relation[0] ?? null
  }

  return relation ?? null
}

function getTournament(log: PointLog): Tournament | null {
  const relation = log.tournaments as Tournament | Tournament[] | null | undefined

  if (Array.isArray(relation)) {
    return relation[0] ?? null
  }

  return relation ?? null
}

type ProfileResult = {
  player: ProfilePlayer | null
  logs: PointLog[]
  failed: boolean
  logsFailed: boolean
}

async function getPlayerProfile(id: string): Promise<ProfileResult> {
  // Keep the request-time Supabase calls out of build and runtime prefetch prerenders.
  await io()

  const supabase = await createClient()
  const { data: playerData, error: playerError } = await supabase
    .from('players')
    .select(
      'id, discord_name, avatar_url, valorant_rank, team_id, division, team_name, role, status, total_points, created_at, teams (id, name, color_hex, division, is_active)',
    )
    .eq('id', id)
    .single()

  if (playerError) {
    if (playerError.code === 'PGRST116' || playerError.code === '22P02') {
      notFound()
    }

    console.error('[player] Player query failed:', playerError.message)
    return { player: null, logs: [], failed: true, logsFailed: false }
  }

  if (!playerData) {
    notFound()
  }

  const player = playerData as ProfilePlayer

  const { data: logsData, error: logsError } = await supabase
    .from('point_logs')
    .select('*, tournaments(id, name, event_type, event_date)')
    .eq('player_id', id)
    .order('created_at', { ascending: false })

  if (logsError) {
    console.error('[player] Point history query failed:', logsError.message)
  }

  return {
    player,
    logs: (logsData ?? []) as PointLog[],
    failed: false,
    logsFailed: Boolean(logsError),
  }
}

function ProfileError() {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-rose-400/20 bg-rose-400/[0.04] px-6 py-16 text-center"
    >
      <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-rose-400/20 bg-rose-400/10 text-lg font-bold text-rose-300">
        !
      </div>
      <h2 className="mt-4 text-lg font-semibold text-white">Player profile unavailable</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
        We couldn&apos;t load this player right now. Please refresh the page in a moment.
      </p>
    </div>
  )
}

function HistoryEmpty() {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-2xl border border-white/10 bg-white/[0.03] text-slate-500">
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          className="h-6 w-6"
        >
          <path d="M4 19V5m0 14h16" strokeLinecap="round" />
          <path d="m7 15 3.5-4 3 2.5L20 6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <h3 className="mt-4 text-base font-semibold text-slate-200">No point history yet</h3>
      <p className="mt-1 max-w-sm text-sm text-slate-500">
        This player has no recorded tournament results or Winter Points adjustments.
      </p>
    </div>
  )
}

function HistoryError() {
  return (
    <div role="alert" className="px-6 py-14 text-center">
      <h3 className="text-base font-semibold text-rose-300">Point history unavailable</h3>
      <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">
        The player profile loaded, but the activity history could not be retrieved.
      </p>
    </div>
  )
}

function PlayerProfileContent({
  player,
  logs,
  logsFailed,
}: {
  player: ProfilePlayer
  logs: PointLog[]
  logsFailed: boolean
}) {
  const playerName = getPlayerName(player)
  const team = getPlayerTeam(player)
  const teamName = team?.name ?? player.team_name
  const totalEvents = logsFailed ? null : logs.length
  const highestGain = logsFailed
    ? null
    : logs.reduce((highest, log) => Math.max(highest, log.points_delta), 0)
  const promotionProgress = Math.min(Math.max(player.total_points, 0), 100)
  const promotionEligible = player.total_points >= 100
  const wpToEligibility = Math.max(100 - promotionProgress, 0)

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

        <div className="relative grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-center">
          <div className="flex min-w-0 flex-col gap-5 sm:flex-row sm:items-start sm:gap-6">
            <PlayerAvatar
              name={playerName}
              src={player.avatar_url}
              color={team?.color_hex}
              size="lg"
            />

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-[0.24em] text-cyan-300/80">
                  Player Profile
                </span>
                <span className="h-1 w-1 rounded-full bg-slate-600" aria-hidden="true" />
                <DivisionBadge division={player.division} />
                <StatusBadge status={player.status} />
              </div>

              <h1 className="mt-4 break-words text-4xl font-black tracking-tight text-white sm:text-5xl">
                {playerName}
              </h1>

              <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                    Team
                  </span>
                  <TeamBadge name={teamName} color={team?.color_hex} />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                    Valorant Rank
                  </span>
                  <span className="font-medium text-slate-300">
                    {player.valorant_rank ?? '—'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                    Role
                  </span>
                  <span className="font-medium text-slate-300">{player.role ?? '—'}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-cyan-400/20 bg-cyan-400/[0.05] px-5 py-5 text-center shadow-[0_0_40px_rgba(34,211,238,0.06)]">
            <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-cyan-300/70">
              Total WP
            </p>
            <p className="mt-1 text-5xl font-black tabular-nums text-cyan-200">
              {player.total_points.toLocaleString('en-US')}
            </p>
            <p className="mt-2 text-[10px] font-medium uppercase tracking-[0.18em] text-cyan-300/50">
              Season total
            </p>

            <div className="mt-5 border-t border-cyan-300/10 pt-4 text-left">
              <div className="flex items-center justify-between gap-3 text-[9px] font-semibold uppercase tracking-[0.12em] text-cyan-200/70">
                <span>100 WP Promotion Eligibility</span>
                <span className="shrink-0 tabular-nums">{promotionProgress} / 100 WP</span>
              </div>
              <div
                role="progressbar"
                aria-label="100 WP promotion eligibility"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={promotionProgress}
                className="mt-2 h-2 overflow-hidden rounded-full bg-white/10"
              >
                <div
                  className={`h-full rounded-full transition-all ${
                    promotionEligible
                      ? 'bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.45)]'
                      : 'bg-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.35)]'
                  }`}
                  style={{ width: `${promotionProgress}%` }}
                />
              </div>
              <p
                className={`mt-2 text-[10px] font-medium ${
                  promotionEligible ? 'text-emerald-300' : 'text-cyan-200/60'
                }`}
              >
                {promotionEligible
                  ? 'Eligible for promotion review'
                  : `${wpToEligibility} WP to eligibility`}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section aria-label="Player summary" className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-[#0a0f19]/80 px-4 py-3.5 shadow-lg shadow-black/20 backdrop-blur">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
            Total Events Logged
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-white">
            {totalEvents ?? '—'}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#0a0f19]/80 px-4 py-3.5 shadow-lg shadow-black/20 backdrop-blur">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
            Highest Single Gain
          </p>
          <p
            className={`mt-2 text-2xl font-bold tabular-nums ${
              highestGain !== null && highestGain > 0 ? 'text-emerald-300' : 'text-slate-400'
            }`}
          >
            {highestGain !== null && highestGain > 0
              ? `+${highestGain.toLocaleString('en-US')} WP`
              : '—'}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#0a0f19]/80 px-4 py-3.5 shadow-lg shadow-black/20 backdrop-blur">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
            Current Standing
          </p>
          <div className="mt-2">
            <StatusBadge status={player.status} />
          </div>
        </div>
      </section>

      <section
        aria-labelledby="point-history-heading"
        className="overflow-hidden rounded-2xl border border-white/10 bg-[#080d16]/90 shadow-2xl shadow-black/30"
      >
        <div className="flex flex-col gap-2 border-b border-white/10 bg-white/[0.015] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2
              id="point-history-heading"
              className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-300"
            >
              Point History
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Events and adjustments that shaped this standing.
            </p>
          </div>
          <span className="inline-flex w-fit items-center rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
            {totalEvents === null
              ? 'Unavailable'
              : `${totalEvents} ${totalEvents === 1 ? 'record' : 'records'}`}
          </span>
        </div>

        {logsFailed ? (
          <HistoryError />
        ) : logs.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-left text-sm">
              <caption className="sr-only">
                Winter Points history for {playerName}, newest first
              </caption>
              <thead>
                <tr className="border-b border-white/10 bg-white/[0.02] text-[10px] uppercase tracking-[0.2em] text-slate-500">
                  <th scope="col" className="w-36 px-5 py-3.5 font-semibold">
                    Date
                  </th>
                  <th scope="col" className="px-5 py-3.5 font-semibold">
                    Event
                  </th>
                  <th scope="col" className="w-28 px-5 py-3.5 font-semibold">
                    Category
                  </th>
                  <th scope="col" className="px-5 py-3.5 font-semibold">
                    Reason
                  </th>
                  <th scope="col" className="w-24 px-5 py-3.5 text-right font-semibold">
                    WP
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {logs.map((log) => {
                  const tournament = getTournament(log)
                  const positive = log.points_delta > 0
                  const negative = log.points_delta < 0
                  const delta = positive
                    ? `+${log.points_delta.toLocaleString('en-US')}`
                    : log.points_delta.toLocaleString('en-US')

                  return (
                    <tr key={log.id} className="transition-colors hover:bg-white/[0.03]">
                      <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-400">
                        <time dateTime={log.created_at}>{formatDate(log.created_at)}</time>
                      </td>
                      <td className="px-5 py-4">
                        {log.tournament_id === null ? (
                          <>
                            <span className="font-medium text-slate-200">
                              Evaluation / Adjustment
                            </span>
                            <span className="mt-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                              Manual entry
                            </span>
                          </>
                        ) : tournament ? (
                          <>
                            <span className="font-medium text-slate-200">{tournament.name}</span>
                            <span className="mt-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-cyan-300/70">
                              {tournament.event_type}
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="font-medium text-slate-200">
                              Tournament unavailable
                            </span>
                            <span className="mt-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                              Removed event
                            </span>
                          </>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <PointCategoryBadge category={log.category} />
                      </td>
                      <td className="max-w-[22rem] px-5 py-4 text-sm text-slate-400">
                        {log.reason?.trim() ? log.reason : '—'}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <span
                          className={`inline-flex min-w-16 justify-end text-base font-bold tabular-nums ${
                            positive
                              ? 'text-emerald-300'
                              : negative
                                ? 'text-rose-300'
                                : 'text-slate-400'
                          }`}
                        >
                          {delta}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <HistoryEmpty />
        )}
      </section>
    </div>
  )
}

async function PlayerProfile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { player, logs, failed, logsFailed } = await getPlayerProfile(id)

  if (failed || !player) {
    return <ProfileError />
  }

  return <PlayerProfileContent player={player} logs={logs} logsFailed={logsFailed} />
}

function ProfileSkeleton() {
  return (
    <div role="status" aria-label="Loading player profile" className="animate-pulse space-y-5">
      <span className="sr-only">Loading player profile...</span>

      <div className="rounded-3xl border border-white/10 bg-[#080d16]/90 p-6 sm:p-8">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-center">
          <div className="flex gap-5">
            <div className="h-20 w-20 shrink-0 rounded-full bg-white/[0.06]" />
            <div className="min-w-0 flex-1">
              <div className="flex gap-2">
                <div className="h-6 w-20 rounded-full bg-white/[0.06]" />
                <div className="h-6 w-24 rounded-full bg-white/[0.06]" />
              </div>
              <div className="mt-5 h-12 w-3/4 rounded bg-white/[0.06]" />
              <div className="mt-5 h-4 w-56 rounded bg-white/[0.06]" />
            </div>
          </div>
          <div className="h-48 rounded-2xl bg-white/[0.06]" />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div
            key={index}
            className="rounded-2xl border border-white/10 bg-[#0a0f19]/80 px-4 py-3.5"
          >
            <div className="h-2.5 w-28 rounded bg-white/[0.08]" />
            <div className="mt-3 h-7 w-16 rounded bg-white/[0.08]" />
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#080d16]/90">
        <div className="border-b border-white/10 px-5 py-4">
          <div className="h-4 w-32 rounded bg-white/[0.08]" />
          <div className="mt-2 h-3 w-56 rounded bg-white/[0.06]" />
        </div>
        <div className="divide-y divide-white/[0.06]">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="flex items-center gap-4 px-5 py-4">
              <div className="h-4 w-20 rounded bg-white/[0.06]" />
              <div className="h-4 w-48 rounded bg-white/[0.06]" />
              <div className="ml-auto h-5 w-16 rounded bg-white/[0.06]" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default function PlayerPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  return (
    <main className="relative min-h-screen overflow-hidden bg-[#05070c] font-sans text-slate-200 antialiased">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[32rem] bg-gradient-to-b from-cyan-400/10 via-cyan-400/[0.03] to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 h-80 w-[44rem] -translate-x-1/2 rounded-full bg-cyan-400/10 blur-3xl"
      />

      <div className="relative mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <Link
          href="/"
          className="group inline-flex items-center gap-2 rounded-md text-xs font-semibold uppercase tracking-[0.18em] text-slate-400 outline-none transition-colors hover:text-cyan-300 focus-visible:text-cyan-300 focus-visible:ring-2 focus-visible:ring-cyan-400/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#05070c]"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="h-4 w-4 transition-transform group-hover:-translate-x-0.5"
          >
            <path d="M19 12H5m6-6-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Back to Leaderboard
        </Link>

        <div className="mt-6">
          <Suspense fallback={<ProfileSkeleton />}>
            <PlayerProfile params={params} />
          </Suspense>
        </div>

        <footer className="mt-10 flex flex-col gap-2 border-t border-white/[0.06] pt-5 text-[10px] font-medium uppercase tracking-[0.2em] text-slate-600 sm:flex-row sm:items-center sm:justify-between">
          <span>WINTER PROJECT // Competitive Valorant Development</span>
          <span>Earn your position. Prove your value.</span>
        </footer>
      </div>
    </main>
  )
}
