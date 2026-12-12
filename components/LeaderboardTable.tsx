'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { StatusBadge, TeamBadge } from '@/components/PlayerBadges'
import type { Division, Player, Team } from '@/types/database'

type DivisionFilter = Division | 'ALL'
type RankingView = 'OVERALL' | 'TEAMS'

export type LeaderboardTeam = Pick<
  Team,
  'id' | 'name' | 'division' | 'color_hex' | 'is_active'
>

export type LeaderboardPlayer = Omit<
  Player,
  'riot_id' | 'discord_id' | 'discord_name' | 'created_at' | 'teams'
> & {
  display_name: string
  teams?: LeaderboardTeam | null
}

const DIVISION_TABS: DivisionFilter[] = ['ALL', 'MAIN', 'DEV', 'ACADEMY']

const RANKING_TABS: { label: string; value: RankingView }[] = [
  { label: 'Overall Ranking', value: 'OVERALL' },
  { label: 'Team Ranking', value: 'TEAMS' },
]

const numberFormatter = new Intl.NumberFormat('en-US')
const averageFormatter = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 1,
})

function rankClasses(rank: number) {
  if (rank === 1) {
    return 'border-amber-300/40 bg-amber-400/10 text-amber-200 shadow-[0_0_18px_rgba(251,191,36,0.12)]'
  }
  if (rank === 2) {
    return 'border-slate-300/30 bg-slate-300/10 text-slate-100'
  }
  if (rank === 3) {
    return 'border-orange-400/30 bg-orange-400/10 text-orange-200'
  }
  return 'border-transparent text-slate-500'
}

function getPlayerTeam(player: LeaderboardPlayer): LeaderboardTeam | null {
  const relation = player.teams as LeaderboardTeam | LeaderboardTeam[] | null | undefined

  if (Array.isArray(relation)) {
    return relation[0] ?? null
  }

  return relation ?? null
}

function getPlayerTeamName(player: LeaderboardPlayer) {
  return getPlayerTeam(player)?.name ?? player.team_name
}

export function LeaderboardTable({
  players,
  teams,
}: {
  players: LeaderboardPlayer[]
  teams: Team[]
}) {
  const [view, setView] = useState<RankingView>('OVERALL')
  const [division, setDivision] = useState<DivisionFilter>('ALL')
  const [teamFilter, setTeamFilter] = useState('ALL')
  const [search, setSearch] = useState('')

  const query = search.trim().toLowerCase()
  const activeTeams = useMemo(() => teams.filter((team) => team.is_active), [teams])

  const divisionCounts = useMemo<Record<DivisionFilter, number>>(() => {
    const counts: Record<DivisionFilter, number> = {
      ALL: players.length,
      MAIN: 0,
      DEV: 0,
      ACADEMY: 0,
    }

    for (const player of players) {
      counts[player.division] += 1
    }

    return counts
  }, [players])

  const eligibleCount = useMemo(
    () => players.filter((player) => player.total_points >= 100).length,
    [players],
  )

  const filteredPlayers = useMemo(() => {
    return players.filter((player) => {
      if (division !== 'ALL' && player.division !== division) {
        return false
      }

      if (teamFilter !== 'ALL') {
        const team = getPlayerTeam(player)

        if (player.team_id !== teamFilter && team?.id !== teamFilter) {
          return false
        }
      }

      if (!query) {
        return true
      }

      return (
        player.display_name.toLowerCase().includes(query) ||
        (getPlayerTeamName(player)?.toLowerCase().includes(query) ?? false)
      )
    })
  }, [division, players, query, teamFilter])

  const teamRows = useMemo(() => {
    return activeTeams
      .map((team) => {
        const roster = players.filter((player) => {
          return player.team_id === team.id || getPlayerTeam(player)?.id === team.id
        })
        const totalWp = roster.reduce((total, player) => total + player.total_points, 0)

        return {
          team,
          rosterCount: roster.length,
          averageWp: roster.length > 0 ? totalWp / roster.length : 0,
          totalWp,
        }
      })
      .sort((a, b) => {
        return (
          b.totalWp - a.totalWp ||
          b.rosterCount - a.rosterCount ||
          a.team.name.localeCompare(b.team.name)
        )
      })
  }, [activeTeams, players])

  const stats = [
    {
      label: 'Total Players',
      value: players.length,
      dot: 'bg-cyan-400 shadow-[0_0_10px_2px_rgba(34,211,238,0.5)]',
    },
    {
      label: '100+ WP Eligible',
      value: eligibleCount,
      dot: 'bg-emerald-400 shadow-[0_0_10px_2px_rgba(52,211,153,0.45)]',
    },
    {
      label: 'Active Teams',
      value: activeTeams.length,
      dot: 'bg-violet-400 shadow-[0_0_10px_2px_rgba(167,139,250,0.45)]',
    },
  ]

  return (
    <section aria-labelledby="leaderboard-heading" className="space-y-5">
      <h2 id="leaderboard-heading" className="sr-only">
        Winter Points leaderboard
      </h2>

      <div className="grid gap-3 sm:grid-cols-3">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border border-white/10 bg-[#0a0f19]/80 px-4 py-3.5 shadow-lg shadow-black/20 backdrop-blur"
          >
            <div className="flex items-center gap-2">
              <span className={`h-1.5 w-1.5 rounded-full ${stat.dot}`} aria-hidden="true" />
              <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
                {stat.label}
              </span>
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-white">
              {numberFormatter.format(stat.value)}
            </p>
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#080d16]/90 shadow-2xl shadow-black/30">
        <div className="border-b border-white/10 bg-white/[0.015] p-4 sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div
              className="inline-flex w-fit rounded-2xl border border-white/10 bg-black/30 p-1"
              role="group"
              aria-label="Choose ranking view"
            >
              {RANKING_TABS.map((tab) => {
                const active = view === tab.value

                return (
                  <button
                    key={tab.value}
                    type="button"
                    onClick={() => setView(tab.value)}
                    aria-pressed={active}
                    className={`rounded-xl px-3.5 py-2 text-[11px] font-semibold tracking-[0.08em] transition-colors sm:px-4 ${
                      active
                        ? 'bg-cyan-400/10 text-cyan-200 shadow-[0_0_20px_rgba(34,211,238,0.08)] ring-1 ring-inset ring-cyan-400/30'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                )
              })}
            </div>

            <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-slate-500">
              {view === 'OVERALL'
                ? 'Individual Winter Points standings'
                : 'Live totals from current rosters'}
            </p>
          </div>

          {view === 'OVERALL' ? (
            <div className="mt-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
              <div
                className="flex flex-wrap items-center gap-2"
                role="group"
                aria-label="Filter by division"
              >
                {DIVISION_TABS.map((tab) => {
                  const active = division === tab

                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setDivision(tab)}
                      aria-pressed={active}
                      className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-[11px] font-semibold tracking-[0.08em] transition-colors ${
                        active
                          ? 'border-cyan-400/40 bg-cyan-400/10 text-cyan-200 shadow-[0_0_20px_rgba(34,211,238,0.08)]'
                          : 'border-white/10 bg-white/[0.02] text-slate-400 hover:border-white/20 hover:text-slate-200'
                      }`}
                    >
                      {tab}
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] tabular-nums ${
                          active
                            ? 'bg-cyan-400/15 text-cyan-200'
                            : 'bg-white/[0.06] text-slate-500'
                        }`}
                      >
                        {divisionCounts[tab]}
                      </span>
                    </button>
                  )
                })}
              </div>

              <div className="flex w-full flex-col gap-2 sm:flex-row xl:w-auto">
                <div className="relative sm:w-44">
                  <label htmlFor="team-filter" className="sr-only">
                    Filter by team
                  </label>
                  <select
                    id="team-filter"
                    value={teamFilter}
                    onChange={(event) => setTeamFilter(event.target.value)}
                    className="w-full appearance-none rounded-xl border border-white/10 bg-black/30 py-2.5 pl-3.5 pr-9 text-sm text-slate-200 outline-none transition focus:border-cyan-400/40 focus:ring-2 focus:ring-cyan-400/10"
                  >
                    <option value="ALL">All Teams</option>
                    {activeTeams.map((team) => (
                      <option key={team.id} value={team.id}>
                        {team.name}
                      </option>
                    ))}
                  </select>
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500"
                  >
                    <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>

                <div className="relative w-full sm:max-w-xs">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                  >
                    <circle cx="11" cy="11" r="7" />
                    <path d="m20 20-3.5-3.5" strokeLinecap="round" />
                  </svg>
                  <input
                    type="text"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search Discord or team..."
                    aria-label="Search players by Discord name or team name"
                    className="w-full rounded-xl border border-white/10 bg-black/30 py-2.5 pl-10 pr-10 text-sm text-slate-200 outline-none transition placeholder:text-slate-600 focus:border-cyan-400/40 focus:ring-2 focus:ring-cyan-400/10"
                  />
                  {search ? (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      aria-label="Clear search"
                      className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-lg text-slate-500 transition hover:bg-white/5 hover:text-slate-200"
                    >
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        className="h-3.5 w-3.5"
                      >
                        <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
                      </svg>
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          ) : (
            <p className="mt-4 text-xs text-slate-500">
              Team standings are calculated live from each player&apos;s current team assignment.
            </p>
          )}
        </div>

        {view === 'OVERALL' ? (
          filteredPlayers.length > 0 ? (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] border-collapse text-left text-sm">
                  <caption className="sr-only">
                    WINTER PROJECT player standings, ranked by Winter Points
                  </caption>
                  <thead>
                    <tr className="border-b border-white/10 bg-white/[0.02] text-[10px] uppercase tracking-[0.2em] text-slate-500">
                      <th scope="col" className="w-20 px-5 py-3.5 text-center font-semibold">
                        Rank
                      </th>
                      <th scope="col" className="px-5 py-3.5 font-semibold">
                        Player
                      </th>
                      <th scope="col" className="px-5 py-3.5 font-semibold">
                        Team
                      </th>
                      <th scope="col" className="px-5 py-3.5 font-semibold">
                        Valorant Rank
                      </th>
                      <th scope="col" className="px-5 py-3.5 font-semibold">
                        Status
                      </th>
                      <th scope="col" className="w-40 px-5 py-3.5 text-right font-semibold">
                        WP
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {filteredPlayers.map((player, index) => {
                      const rank = index + 1
                      const team = getPlayerTeam(player)
                      const playerName = player.display_name

                      return (
                        <tr
                          key={player.id}
                          className="transition-colors hover:bg-white/[0.03]"
                        >
                          <td className="px-5 py-4">
                            <div className="flex justify-center">
                              <span
                                className={`inline-flex h-8 min-w-8 items-center justify-center rounded-lg border px-2 text-xs font-bold tabular-nums ${rankClasses(rank)}`}
                              >
                                #{rank}
                              </span>
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <Link
                              href={`/player/${player.id}`}
                              className="group/player inline-flex max-w-full items-center gap-3 rounded-lg text-slate-100 outline-none transition-colors hover:text-cyan-300 focus-visible:text-cyan-300 focus-visible:ring-2 focus-visible:ring-cyan-400/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#080d16]"
                            >
                              <PlayerAvatar
                                name={playerName}
                                src={player.avatar_url}
                                color={team?.color_hex}
                              />
                              <span className="min-w-0 truncate font-semibold transition-colors group-hover/player:text-cyan-300 group-hover/player:underline group-hover/player:decoration-cyan-400/40 group-hover/player:underline-offset-4">
                                {playerName}
                              </span>
                              <svg
                                aria-hidden="true"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                className="h-3.5 w-3.5 shrink-0 opacity-0 transition-opacity group-hover/player:opacity-100"
                              >
                                <path
                                  d="M5 12h14M13 6l6 6-6 6"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              </svg>
                            </Link>
                          </td>
                          <td className="px-5 py-4">
                            <TeamBadge
                              name={team?.name ?? player.team_name}
                              color={team?.color_hex}
                            />
                          </td>
                          <td className="px-5 py-4">
                            {player.valorant_rank ? (
                              <span className="text-xs font-medium text-slate-300">
                                {player.valorant_rank}
                              </span>
                            ) : (
                              <span className="text-slate-600">—</span>
                            )}
                          </td>
                          <td className="px-5 py-4">
                            <StatusBadge status={player.status} />
                          </td>
                          <td className="px-5 py-4 text-right">
                            <div className="flex flex-col items-end gap-1">
                              <span className="text-base font-bold tabular-nums text-white">
                                {numberFormatter.format(player.total_points)}
                              </span>
                              {player.total_points >= 100 ? (
                                <span className="inline-flex items-center gap-1 text-[9px] font-semibold uppercase tracking-[0.12em] text-emerald-300/80">
                                  <span
                                    className="h-1 w-1 rounded-full bg-emerald-400"
                                    aria-hidden="true"
                                  />
                                  100+ Eligible
                                </span>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col gap-1 border-t border-white/10 bg-white/[0.015] px-5 py-3 text-[11px] text-slate-500 sm:flex-row sm:items-center sm:justify-between">
                <span>
                  Showing{' '}
                  <span className="font-semibold text-slate-300">{filteredPlayers.length}</span> of{' '}
                  {players.length} players
                </span>
                <span>Ranked by Winter Points (WP)</span>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
              <div className="grid h-14 w-14 place-items-center rounded-2xl border border-white/10 bg-white/[0.03] text-slate-500">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  className="h-6 w-6"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" strokeLinecap="round" />
                </svg>
              </div>
              <h3 className="mt-4 text-base font-semibold text-slate-200">No players found</h3>
              <p className="mt-1 max-w-sm text-sm text-slate-500">
                No one matches this division, team, and search combination. Try different filters.
              </p>
              <button
                type="button"
                onClick={() => {
                  setDivision('ALL')
                  setTeamFilter('ALL')
                  setSearch('')
                }}
                className="mt-5 rounded-xl border border-cyan-400/30 bg-cyan-400/10 px-4 py-2 text-xs font-semibold text-cyan-200 transition hover:border-cyan-300/50 hover:bg-cyan-400/15"
              >
                Reset filters
              </button>
            </div>
          )
        ) : teamRows.length > 0 ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                <caption className="sr-only">
                  WINTER PROJECT team standings, ranked by total Winter Points
                </caption>
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.02] text-[10px] uppercase tracking-[0.2em] text-slate-500">
                    <th scope="col" className="w-20 px-5 py-3.5 text-center font-semibold">
                      Rank
                    </th>
                    <th scope="col" className="px-5 py-3.5 font-semibold">
                      Team
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-center font-semibold">
                      Roster Count
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-right font-semibold">
                      Average WP
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-right font-semibold">
                      Total Team WP
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {teamRows.map((row, index) => {
                    const rank = index + 1

                    return (
                      <tr key={row.team.id} className="transition-colors hover:bg-white/[0.03]">
                        <td className="px-5 py-4">
                          <div className="flex justify-center">
                            <span
                              className={`inline-flex h-8 min-w-8 items-center justify-center rounded-lg border px-2 text-xs font-bold tabular-nums ${rankClasses(rank)}`}
                            >
                              #{rank}
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex flex-col items-start gap-1.5">
                            <TeamBadge name={row.team.name} color={row.team.color_hex} />
                            <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-slate-500">
                              {row.team.division} Division
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-4 text-center">
                          <span className="text-sm font-semibold tabular-nums text-slate-300">
                            {row.rosterCount}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right">
                          <span className="text-sm font-semibold tabular-nums text-slate-300">
                            {averageFormatter.format(row.averageWp)}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right">
                          <span className="text-base font-bold tabular-nums text-white">
                            {numberFormatter.format(row.totalWp)}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col gap-1 border-t border-white/10 bg-white/[0.015] px-5 py-3 text-[11px] text-slate-500 sm:flex-row sm:items-center sm:justify-between">
              <span>
                Showing{' '}
                <span className="font-semibold text-slate-300">{teamRows.length}</span> active teams
              </span>
              <span>Live totals from current rosters</span>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
            <div className="grid h-14 w-14 place-items-center rounded-2xl border border-white/10 bg-white/[0.03] text-slate-500">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                className="h-6 w-6"
              >
                <path d="M4 7h16M4 12h16M4 17h10" strokeLinecap="round" />
              </svg>
            </div>
            <h3 className="mt-4 text-base font-semibold text-slate-200">No active teams</h3>
            <p className="mt-1 max-w-sm text-sm text-slate-500">
              Team standings will appear here once active teams have been configured.
            </p>
          </div>
        )}
      </div>
    </section>
  )
}
