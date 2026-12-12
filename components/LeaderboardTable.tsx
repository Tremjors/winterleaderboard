'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import type { Division, Player, PlayerStatus } from '@/types/database'

type DivisionFilter = Division | 'ALL'

const DIVISION_TABS: DivisionFilter[] = ['ALL', 'MAIN', 'DEV', 'ACADEMY']

const DIVISION_BADGE: Record<Division, string> = {
  MAIN: 'bg-amber-400/10 text-amber-300 ring-amber-400/25',
  DEV: 'bg-cyan-400/10 text-cyan-300 ring-cyan-400/25',
  ACADEMY: 'bg-violet-400/10 text-violet-300 ring-violet-400/25',
}

const STATUS_BADGE: Record<PlayerStatus, string> = {
  ACTIVE: 'bg-slate-400/10 text-slate-300 ring-slate-400/20',
  PROMOTION_ZONE: 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/25',
  PROBATION: 'bg-rose-400/10 text-rose-300 ring-rose-400/25',
}

const STATUS_DOT: Record<PlayerStatus, string> = {
  ACTIVE: 'bg-slate-400',
  PROMOTION_ZONE: 'bg-emerald-400',
  PROBATION: 'bg-rose-400',
}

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

function RiotId({ riotId }: { riotId: string }) {
  const separator = riotId.lastIndexOf('#')

  if (separator === -1) {
    return <span className="font-semibold">{riotId}</span>
  }

  return (
    <span className="whitespace-nowrap">
      <span className="font-semibold">{riotId.slice(0, separator)}</span>
      <span className="ml-0.5 text-sm font-medium text-slate-500 transition-colors group-hover/player:text-cyan-300/60">
        {riotId.slice(separator)}
      </span>
    </span>
  )
}

export function LeaderboardTable({ players }: { players: Player[] }) {
  const [division, setDivision] = useState<DivisionFilter>('ALL')
  const [search, setSearch] = useState('')

  const query = search.trim().toLowerCase()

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

  const probationCount = useMemo(
    () => players.filter((player) => player.status === 'PROBATION').length,
    [players],
  )

  const filteredPlayers = useMemo(() => {
    return players.filter((player) => {
      if (division !== 'ALL' && player.division !== division) {
        return false
      }

      if (!query) {
        return true
      }

      return (
        player.riot_id.toLowerCase().includes(query) ||
        (player.team_name?.toLowerCase().includes(query) ?? false)
      )
    })
  }, [division, players, query])

  const stats = [
    {
      label: 'Total Players',
      value: players.length,
      dot: 'bg-cyan-400 shadow-[0_0_10px_2px_rgba(34,211,238,0.5)]',
    },
    {
      label: 'Main Division',
      value: divisionCounts.MAIN,
      dot: 'bg-amber-400 shadow-[0_0_10px_2px_rgba(251,191,36,0.45)]',
    },
    {
      label: 'On Probation',
      value: probationCount,
      dot: 'bg-rose-400 shadow-[0_0_10px_2px_rgba(251,113,133,0.45)]',
    },
  ]

  return (
    <section aria-labelledby="leaderboard-heading" className="space-y-5">
      <h2 id="leaderboard-heading" className="sr-only">
        Player leaderboard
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
            <p className="mt-2 text-2xl font-bold tabular-nums text-white">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#080d16]/90 shadow-2xl shadow-black/30">
        <div className="border-b border-white/10 bg-white/[0.015] p-4 sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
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

            <div className="relative w-full lg:max-w-xs">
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
                placeholder="Search Riot ID or team..."
                aria-label="Search players by Riot ID or team name"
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

        {filteredPlayers.length > 0 ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                <caption className="sr-only">
                  WINTER PROJECT player standings, ranked by total points
                </caption>
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.02] text-[10px] uppercase tracking-[0.2em] text-slate-500">
                    <th scope="col" className="w-20 px-5 py-3.5 text-center font-semibold">
                      Rank
                    </th>
                    <th scope="col" className="px-5 py-3.5 font-semibold">
                      Riot ID
                    </th>
                    <th scope="col" className="px-5 py-3.5 font-semibold">
                      Division
                    </th>
                    <th scope="col" className="px-5 py-3.5 font-semibold">
                      Team
                    </th>
                    <th scope="col" className="px-5 py-3.5 font-semibold">
                      Role
                    </th>
                    <th scope="col" className="px-5 py-3.5 font-semibold">
                      Status
                    </th>
                    <th scope="col" className="w-28 px-5 py-3.5 text-right font-semibold">
                      Points
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {filteredPlayers.map((player, index) => {
                    const rank = index + 1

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
                            className="group/player inline-flex max-w-full items-center gap-1.5 rounded-md text-slate-100 outline-none transition-colors hover:text-cyan-300 hover:underline hover:decoration-cyan-400/40 hover:underline-offset-4 focus-visible:text-cyan-300 focus-visible:ring-2 focus-visible:ring-cyan-400/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#080d16]"
                          >
                            <RiotId riotId={player.riot_id} />
                            <svg
                              aria-hidden="true"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              className="h-3.5 w-3.5 shrink-0 opacity-0 transition-opacity group-hover/player:opacity-100"
                            >
                              <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          </Link>
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold tracking-[0.12em] ring-1 ring-inset ${DIVISION_BADGE[player.division]}`}
                          >
                            {player.division}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          {player.team_name ? (
                            <span className="text-slate-300">{player.team_name}</span>
                          ) : (
                            <span className="text-slate-600">—</span>
                          )}
                        </td>
                        <td className="px-5 py-4">
                          {player.role ? (
                            <span className="inline-flex rounded-md bg-white/[0.04] px-2 py-1 text-xs text-slate-300 ring-1 ring-inset ring-white/10">
                              {player.role}
                            </span>
                          ) : (
                            <span className="text-slate-600">—</span>
                          )}
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold tracking-[0.08em] ring-1 ring-inset ${STATUS_BADGE[player.status]}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[player.status]}`}
                              aria-hidden="true"
                            />
                            {player.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right">
                          <span className="text-base font-bold tabular-nums text-white">
                            {player.total_points.toLocaleString('en-US')}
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
                Showing <span className="font-semibold text-slate-300">{filteredPlayers.length}</span>{' '}
                of {players.length} players
              </span>
              <span>Ranked by total points</span>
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
              No one matches this division and search combination. Try different filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setDivision('ALL')
                setSearch('')
              }}
              className="mt-5 rounded-xl border border-cyan-400/30 bg-cyan-400/10 px-4 py-2 text-xs font-semibold text-cyan-200 transition hover:border-cyan-300/50 hover:bg-cyan-400/15"
            >
              Reset filters
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
