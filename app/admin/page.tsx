import { io } from 'next/cache'
import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import {
  AdminLoginForm,
  AdminPortal,
  type AdminPlayer,
  type AdminPortalProps,
  type AdminRecentLog,
} from '@/components/AdminPortal'
import { logoutAdmin } from '@/app/admin/actions'
import { getAdminSession, isAdminAuthConfigured } from '@/lib/admin-auth'
import type { Player, PointLog, Team, Tournament } from '@/types/database'
import { createClient } from '@/utils/supabase/server'

export const metadata: Metadata = {
  title: 'Coach Portal | WINTER PROJECT',
  description: 'Private coach portal for OPS v1.1 points and roster management.',
  robots: {
    index: false,
    follow: false,
  },
}

type AdminPlayerRow = Omit<Player, 'teams'> & {
  teams: Team | Team[] | null
}

type AdminLogRow = PointLog & {
  tournaments: Tournament | Tournament[] | null
}

type AdminData = AdminPortalProps & {
  failed: boolean
}

function getRelation<T>(relation: T | T[] | null | undefined): T | null {
  if (Array.isArray(relation)) {
    return relation[0] ?? null
  }

  return relation ?? null
}

async function getAdminData(): Promise<AdminData> {
  // Keep request-time Supabase calls out of build and runtime prefetch prerenders.
  await io()

  const supabase = await createClient()
  const [playersResult, teamsResult, tournamentsResult, logsResult] = await Promise.all([
    supabase
      .from('players')
      .select(
        'id, discord_name, discord_id, avatar_url, riot_id, valorant_rank, team_id, division, team_name, role, status, total_points, created_at, teams (id, name, division, color_hex, is_active, created_at)',
      )
      .order('total_points', { ascending: false })
      .order('discord_name', { ascending: true }),
    supabase
      .from('teams')
      .select('id, name, division, color_hex, is_active, created_at')
      .order('is_active', { ascending: false })
      .order('name', { ascending: true }),
    supabase
      .from('tournaments')
      .select('id, name, event_type, event_date')
      .order('event_date', { ascending: false })
      .order('name', { ascending: true }),
    supabase
      .from('point_logs')
      .select(
        'id, player_id, tournament_id, points_delta, reason, category, created_at, tournaments (id, name, event_type, event_date)',
      )
      .order('created_at', { ascending: false })
      .limit(12),
  ])

  const error =
    playersResult.error ?? teamsResult.error ?? tournamentsResult.error ?? logsResult.error

  if (error) {
    console.error('[admin] Supabase query failed:', error.message)
    return {
      players: [],
      teams: [],
      tournaments: [],
      recentLogs: [],
      failed: true,
    }
  }

  const playerRows = (playersResult.data ?? []) as AdminPlayerRow[]
  const players: AdminPlayer[] = playerRows.map((player) => ({
    ...player,
    team: getRelation(player.teams),
  }))
  const playerNames = new Map(
    players.map((player) => [
      player.id,
      player.discord_name?.trim() || player.riot_id?.trim() || 'Unknown Player',
    ]),
  )

  const recentLogs: AdminRecentLog[] = ((logsResult.data ?? []) as AdminLogRow[]).map(
    (log) => ({
      id: log.id,
      player_id: log.player_id,
      player_name: playerNames.get(log.player_id) ?? 'Unknown Player',
      points_delta: log.points_delta,
      reason: log.reason,
      category: log.category,
      created_at: log.created_at,
      tournament: getRelation(log.tournaments),
    }),
  )

  return {
    players,
    teams: (teamsResult.data ?? []) as Team[],
    tournaments: (tournamentsResult.data ?? []) as Tournament[],
    recentLogs,
    failed: false,
  }
}

function AdminDataError() {
  return (
    <div
      role="alert"
      className="mx-auto max-w-xl rounded-2xl border border-rose-400/20 bg-rose-400/[0.04] px-6 py-12 text-center"
    >
      <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-rose-400/20 bg-rose-400/10 text-lg font-bold text-rose-300">
        !
      </div>
      <h2 className="mt-4 text-lg font-semibold text-white">Admin data unavailable</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
        The coach portal could not load the roster. Check the Supabase connection and
        refresh the page in a moment.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/admin"
          className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-200 transition-colors hover:border-cyan-400/30 hover:text-cyan-200"
        >
          Retry
        </Link>
        <form action={logoutAdmin}>
          <button
            type="submit"
            className="rounded-xl border border-rose-400/20 bg-rose-400/[0.05] px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-rose-300 transition-colors hover:bg-rose-400/10"
          >
            Sign out
          </button>
        </form>
      </div>
    </div>
  )
}

async function AdminContent() {
  // Opt out of prerendering before any request-time reads: getAdminSession()
  // reads cookies() and Date.now() (token expiry) in lib/admin-auth.ts.
  await io()

  const session = await getAdminSession()

  if (!session) {
    return <AdminLoginForm configured={isAdminAuthConfigured()} />
  }

  const data = await getAdminData()

  if (data.failed) {
    return <AdminDataError />
  }

  return (
    <AdminPortal
      players={data.players}
      teams={data.teams}
      tournaments={data.tournaments}
      recentLogs={data.recentLogs}
    />
  )
}

function AdminSkeleton() {
  return (
    <div role="status" aria-label="Loading coach portal" className="animate-pulse space-y-5">
      <span className="sr-only">Loading coach portal...</span>

      <div className="rounded-3xl border border-white/10 bg-[#080d16]/90 p-6 sm:p-8">
        <div className="h-6 w-40 rounded-full bg-white/[0.06]" />
        <div className="mt-6 h-12 w-2/3 rounded bg-white/[0.06]" />
        <div className="mt-4 h-4 w-full max-w-xl rounded bg-white/[0.06]" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="rounded-2xl border border-white/10 bg-[#0a0f19]/80 px-4 py-3.5"
          >
            <div className="h-2.5 w-24 rounded bg-white/[0.08]" />
            <div className="mt-3 h-7 w-12 rounded bg-white/[0.08]" />
          </div>
        ))}
      </div>

      <div className="h-16 rounded-2xl border border-white/10 bg-[#080d16]/90" />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(20rem,0.85fr)]">
        <div className="h-[38rem] rounded-2xl border border-white/10 bg-[#080d16]/90" />
        <div className="h-[24rem] rounded-2xl border border-white/10 bg-[#080d16]/90" />
      </div>
    </div>
  )
}

export default function AdminPage() {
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

      <div className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <Suspense fallback={<AdminSkeleton />}>
          <AdminContent />
        </Suspense>

        <footer className="mt-10 flex flex-col gap-2 border-t border-white/[0.06] pt-5 text-[10px] font-medium uppercase tracking-[0.2em] text-slate-600 sm:flex-row sm:items-center sm:justify-between">
          <span>WINTER PROJECT // Coach Operations</span>
          <span>Private portal · Server-verified session</span>
        </footer>
      </div>
    </main>
  )
}
