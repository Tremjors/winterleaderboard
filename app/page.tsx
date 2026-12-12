import { io } from 'next/cache'
import { Suspense } from 'react'
import { LeaderboardTable } from '@/components/LeaderboardTable'
import type { Player } from '@/types/database'
import { createClient } from '@/utils/supabase/server'

async function getLeaderboard(): Promise<{ players: Player[]; failed: boolean }> {
  // Partial Prefetching can resolve cookies() during a runtime prerender. Keep the
  // Supabase request out of every prerender so it only runs for a real request.
  await io()

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('players')
    .select('*')
    .order('total_points', { ascending: false })

  if (error) {
    console.error('[leaderboard] Supabase query failed:', error.message)
    return { players: [], failed: true }
  }

  return { players: (data ?? []) as Player[], failed: false }
}

function LeaderboardError() {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-rose-400/20 bg-rose-400/[0.04] px-6 py-16 text-center"
    >
      <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-rose-400/20 bg-rose-400/10 text-lg font-bold text-rose-300">
        !
      </div>
      <h2 className="mt-4 text-lg font-semibold text-white">Leaderboard unavailable</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
        We couldn&apos;t load the standings right now. Please refresh the page in a moment.
      </p>
    </div>
  )
}

async function LeaderboardData() {
  const { players, failed } = await getLeaderboard()

  if (failed) {
    return <LeaderboardError />
  }

  return <LeaderboardTable players={players} />
}

function LeaderboardSkeleton() {
  return (
    <div role="status" aria-label="Loading leaderboard" className="animate-pulse space-y-5">
      <span className="sr-only">Loading leaderboard...</span>

      <div className="grid gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div
            key={index}
            className="rounded-2xl border border-white/10 bg-[#0a0f19]/80 px-4 py-3.5"
          >
            <div className="h-2.5 w-24 rounded bg-white/[0.08]" />
            <div className="mt-3 h-7 w-12 rounded bg-white/[0.08]" />
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#080d16]/90">
        <div className="border-b border-white/10 p-4 sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="h-9 w-full max-w-sm rounded-xl bg-white/[0.06]" />
            <div className="h-10 w-full rounded-xl bg-white/[0.06] lg:max-w-xs" />
          </div>
        </div>
        <div className="divide-y divide-white/[0.06]">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="flex items-center gap-4 px-5 py-4">
              <div className="h-8 w-10 rounded-lg bg-white/[0.06]" />
              <div className="h-4 w-32 rounded bg-white/[0.06] sm:w-44" />
              <div className="ml-auto hidden h-6 w-20 rounded-full bg-white/[0.06] md:block" />
              <div className="h-6 w-16 rounded-full bg-white/[0.06]" />
              <div className="h-4 w-14 rounded bg-white/[0.06]" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default function Home() {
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
        <header className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#0c1524] via-[#080d16] to-[#070b12] px-6 py-8 shadow-2xl shadow-black/40 sm:px-10 sm:py-10">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/60 to-transparent"
          />
          <div
            aria-hidden="true"
            className="absolute -right-20 -top-24 h-64 w-64 rounded-full bg-cyan-400/10 blur-3xl"
          />

          <div className="relative">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/[0.06] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.28em] text-cyan-300">
                <span
                  className="h-1.5 w-1.5 rounded-full bg-cyan-400 shadow-[0_0_10px_2px_rgba(34,211,238,0.65)]"
                  aria-hidden="true"
                />
                Public Leaderboard
              </span>
              <span className="text-[10px] font-medium uppercase tracking-[0.24em] text-slate-500">
                Season Standings
              </span>
            </div>

            <h1 className="mt-5 text-4xl font-black uppercase tracking-tight text-white sm:text-6xl">
              WINTER{' '}
              <span className="bg-gradient-to-r from-cyan-200 via-cyan-300 to-sky-500 bg-clip-text text-transparent">
                PROJECT
              </span>
            </h1>

            <p className="mt-3 text-xs font-semibold uppercase tracking-[0.3em] text-slate-400 sm:text-sm">
              EARN YOUR POSITION. PROVE YOUR VALUE.
            </p>
          </div>
        </header>

        <div className="mt-6">
          <Suspense fallback={<LeaderboardSkeleton />}>
            <LeaderboardData />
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
