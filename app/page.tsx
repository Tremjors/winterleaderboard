import { Suspense } from 'react'
import { createClient } from '@/utils/supabase/server'

async function PlayersList() {
  const supabase = await createClient()
  const { data: players, error } = await supabase.from('players').select('*')

  if (error) {
    return <pre>Error connecting: {error.message}</pre>
  }

  return <pre>{JSON.stringify(players, null, 2)}</pre>
}

export default function Home() {
  return (
    <main className="p-8">
      <h1 className="text-2xl font-bold mb-4">WINTER PROJECT Leaderboard</h1>
      <Suspense fallback={<p>Loading leaderboard...</p>}>
        <PlayersList />
      </Suspense>
    </main>
  )
}