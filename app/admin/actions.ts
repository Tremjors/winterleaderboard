'use server'

import { revalidatePath } from 'next/cache'
import {
  clearAdminSessionCookie,
  getAdminSupabaseClient,
  requireAdminSession,
  setAdminSessionCookie,
  verifyAdminCredentials,
} from '@/lib/admin-auth'
import type {
  Division,
  PlayerStatus,
  PointCategory,
  Tournament,
} from '@/types/database'

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const POINT_CATEGORIES: PointCategory[] = ['MATCH', 'LEADERSHIP', 'WEEKLY', 'PENALTY']
const PLAYER_STATUSES: PlayerStatus[] = [
  'ACTIVE',
  'PROMOTION_ZONE',
  'PROBATION',
  'WAITLIST',
  'DISQUALIFIED',
]
const DIVISIONS: Division[] = ['MAIN', 'DEV', 'ACADEMY']

export type AdminActionState = {
  ok: boolean
  message: string
}

export type AdminPointEntryInput = {
  playerIds: string[]
  category: PointCategory
  pointsDelta: number
  reason: string
  tournamentId: string | null
}

export type CreateTournamentInput = {
  name: string
  eventType: string
  eventDate: string
}

export type CreateTournamentResult = AdminActionState & {
  tournament?: Tournament
}

export type UpdatePlayerRosterInput = {
  playerId: string
  teamId?: string | null
  status?: PlayerStatus
  division?: Division
  valorantRank?: string | null
  discordName?: string | null
  riotId?: string | null
  discordId?: string | null
  avatarUrl?: string | null
}

export type CreatePlayerInput = {
  discordName: string
  riotId?: string | null
  discordId?: string | null
  avatarUrl?: string | null
  valorantRank?: string | null
  teamId?: string | null
  division: Division
  status: PlayerStatus
}

type WriteClient = ReturnType<typeof getAdminSupabaseClient>

type PlayerTotalRow = {
  id: string
  total_points: number | null
}

type TeamRow = {
  id: string
  name: string
}

function fail(message: string): AdminActionState {
  return { ok: false, message }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function readText(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string') {
    return null
  }

  const text = value.trim()

  return text ? text.slice(0, maxLength) : null
}

function readOptionalText(value: unknown, maxLength: number): string | null {
  return readText(value, maxLength)
}

function isUuid(value: string) {
  return UUID_PATTERN.test(value)
}

function isPointCategory(value: unknown): value is PointCategory {
  return (
    typeof value === 'string' &&
    POINT_CATEGORIES.includes(value.toUpperCase() as PointCategory)
  )
}

function isPlayerStatus(value: unknown): value is PlayerStatus {
  return typeof value === 'string' && PLAYER_STATUSES.includes(value as PlayerStatus)
}

function isDivision(value: unknown): value is Division {
  return typeof value === 'string' && DIVISIONS.includes(value as Division)
}

function isIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }

  const date = new Date(`${value}T00:00:00.000Z`)

  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function isHttpUrl(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

function revalidateAdmin() {
  revalidatePath('/admin')
}

function revalidatePublicPlayerData(playerIds: string[] = []) {
  revalidatePath('/')
  revalidatePath('/player/[id]', 'page')
  revalidateAdmin()

  for (const playerId of playerIds) {
    revalidatePath(`/player/${playerId}`)
  }
}

async function requireAdminForAction(): Promise<AdminActionState | null> {
  try {
    await requireAdminSession()
    return null
  } catch {
    return fail('Your admin session is invalid or has expired. Sign in again.')
  }
}

function getWriteClient(): { client: WriteClient } | { error: AdminActionState } {
  try {
    return { client: getAdminSupabaseClient() }
  } catch (error) {
    console.error('[admin] Supabase service client unavailable:', error)
    return {
      error: fail(
        'Admin database writes are not configured. Add SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY) for this Supabase project to the server environment, then restart the app.',
      ),
    }
  }
}

async function resolveTeam(
  client: WriteClient,
  teamId: string,
): Promise<{ team: TeamRow } | { error: AdminActionState }> {
  const { data, error } = await client
    .from('teams')
    .select('id, name')
    .eq('id', teamId)
    .maybeSingle()

  if (error) {
    console.error('[admin] Team lookup failed:', error.message)
    return { error: fail('Could not load that team. Please try again.') }
  }

  if (!data) {
    return { error: fail('The selected team no longer exists. Refresh and try again.') }
  }

  return { team: data as TeamRow }
}

async function applyPointDelta(
  client: WriteClient,
  playerId: string,
  startingTotal: number,
  pointsDelta: number,
): Promise<{ previous: number; next: number }> {
  let currentTotal = startingTotal

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const nextTotal = currentTotal + pointsDelta
    const { data, error } = await client
      .from('players')
      .update({ total_points: nextTotal })
      .eq('id', playerId)
      .eq('total_points', currentTotal)
      .select('id, total_points')
      .maybeSingle()

    if (error) {
      throw new Error(`Could not update player total: ${error.message}`)
    }

    if (data) {
      return { previous: currentTotal, next: nextTotal }
    }

    const { data: fresh, error: freshError } = await client
      .from('players')
      .select('id, total_points')
      .eq('id', playerId)
      .maybeSingle()

    if (freshError) {
      throw new Error(`Could not refresh player total: ${freshError.message}`)
    }

    if (!fresh) {
      throw new Error('Player no longer exists.')
    }

    currentTotal = Number((fresh as PlayerTotalRow).total_points ?? 0)
  }

  throw new Error('The player total changed repeatedly. Please try again.')
}

export async function loginAdmin(
  _previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const username = String(formData.get('username') ?? '')
  const password = String(formData.get('password') ?? '')
  const result = verifyAdminCredentials(username, password)

  if (!result.ok) {
    if (result.reason === 'not-configured') {
      return fail(
        'Admin sign-in is not configured. Set ADMIN_USERNAME, ADMIN_PASSWORD, and ADMIN_SESSION_SECRET on the server.',
      )
    }

    return fail('Invalid username or password.')
  }

  try {
    await setAdminSessionCookie()
  } catch (error) {
    console.error('[admin] Could not create session:', error)
    return fail('Could not start your admin session. Check the server configuration and try again.')
  }

  revalidateAdmin()

  return { ok: true, message: 'Signed in.' }
}

export async function logoutAdmin(): Promise<void> {
  await clearAdminSessionCookie()
  revalidateAdmin()
}

export async function logPointEntry(
  input: AdminPointEntryInput,
): Promise<AdminActionState> {
  const unauthorized = await requireAdminForAction()

  if (unauthorized) {
    return unauthorized
  }

  if (!isRecord(input)) {
    return fail('Invalid point entry.')
  }

  const playerIds = Array.isArray(input.playerIds)
    ? Array.from(
        new Set(
          input.playerIds
            .filter((value): value is string => typeof value === 'string')
            .map((value) => value.trim())
            .filter(Boolean),
        ),
      )
    : []

  if (playerIds.length === 0) {
    return fail('Select at least one player.')
  }

  if (playerIds.some((playerId) => !isUuid(playerId))) {
    return fail('One or more selected players are invalid.')
  }

  if (!isPointCategory(input.category)) {
    return fail('Choose a valid OPS category.')
  }

  const category = input.category.toUpperCase() as PointCategory
  const pointsDelta = Number(input.pointsDelta)

  if (
    !Number.isSafeInteger(pointsDelta) ||
    pointsDelta === 0 ||
    pointsDelta < -1000 ||
    pointsDelta > 1000
  ) {
    return fail('Points must be a non-zero whole number between -1000 and 1000.')
  }

  const reason = readText(input.reason, 500)

  if (!reason) {
    return fail('Add a reason for this point entry.')
  }

  let tournamentId: string | null = null

  if (input.tournamentId !== null && input.tournamentId !== undefined) {
    if (typeof input.tournamentId !== 'string' || !isUuid(input.tournamentId.trim())) {
      return fail('The selected tournament is invalid.')
    }

    tournamentId = input.tournamentId.trim()
  }

  const write = getWriteClient()

  if ('error' in write) {
    return write.error
  }

  const { client } = write

  const { data: playerRows, error: playersError } = await client
    .from('players')
    .select('id, total_points')
    .in('id', playerIds)

  if (playersError) {
    console.error('[admin] Player lookup failed:', playersError.message)
    return fail('Could not load the selected players. Please try again.')
  }

  const totals = new Map(
    ((playerRows ?? []) as PlayerTotalRow[]).map((player) => [
      player.id,
      Number(player.total_points ?? 0),
    ]),
  )

  if (playerIds.some((playerId) => !totals.has(playerId))) {
    return fail('One or more selected players no longer exist. Refresh and try again.')
  }

  if (tournamentId) {
    const { data: tournament, error: tournamentError } = await client
      .from('tournaments')
      .select('id')
      .eq('id', tournamentId)
      .maybeSingle()

    if (tournamentError) {
      console.error('[admin] Tournament lookup failed:', tournamentError.message)
      return fail('Could not verify the selected tournament. Please try again.')
    }

    if (!tournament) {
      return fail('The selected tournament no longer exists. Refresh and try again.')
    }
  }

  let loggedCount = 0

  for (const playerId of playerIds) {
    let update: { previous: number; next: number }

    try {
      update = await applyPointDelta(
        client,
        playerId,
        totals.get(playerId) ?? 0,
        pointsDelta,
      )
    } catch (error) {
      console.error('[admin] Point total update failed:', error)
      revalidatePublicPlayerData(playerIds)

      return fail(
        loggedCount > 0
          ? `Logged ${loggedCount} of ${playerIds.length} players, then stopped because a total could not be updated.`
          : 'Could not update the player total. Refresh and try again.',
      )
    }

    const { error: logError } = await client.from('point_logs').insert({
      player_id: playerId,
      tournament_id: tournamentId,
      category,
      points_delta: pointsDelta,
      reason,
    })

    if (logError) {
      console.error('[admin] Point log insert failed:', logError.message)

      const { error: revertError } = await client
        .from('players')
        .update({ total_points: update.previous })
        .eq('id', playerId)
        .eq('total_points', update.next)

      if (revertError) {
        console.error('[admin] Point total rollback failed:', revertError.message)
      }

      revalidatePublicPlayerData(playerIds)

      return fail(
        loggedCount > 0
          ? `Logged ${loggedCount} of ${playerIds.length} players, then stopped because a point entry could not be saved.`
          : 'Could not save the point entry. Please try again.',
      )
    }

    totals.set(playerId, update.next)
    loggedCount += 1
  }

  revalidatePublicPlayerData(playerIds)

  return {
    ok: true,
    message: `Logged ${pointsDelta > 0 ? '+' : ''}${pointsDelta} WP for ${loggedCount} ${
      loggedCount === 1 ? 'player' : 'players'
    }.`,
  }
}

export async function createTournament(
  input: CreateTournamentInput,
): Promise<CreateTournamentResult> {
  const unauthorized = await requireAdminForAction()

  if (unauthorized) {
    return unauthorized
  }

  if (!isRecord(input)) {
    return fail('Invalid tournament details.')
  }

  const name = readText(input.name, 120)
  const eventType = readText(input.eventType, 60)
  const eventDate = typeof input.eventDate === 'string' ? input.eventDate.trim() : ''

  if (!name) {
    return fail('Enter a tournament name.')
  }

  if (!eventType) {
    return fail('Enter an event type.')
  }

  if (!isIsoDate(eventDate)) {
    return fail('Choose a valid event date.')
  }

  const write = getWriteClient()

  if ('error' in write) {
    return write.error
  }

  const { data, error } = await write.client
    .from('tournaments')
    .insert({
      name,
      event_type: eventType,
      event_date: eventDate,
    })
    .select('id, name, event_type, event_date')
    .single()

  if (error) {
    console.error('[admin] Tournament insert failed:', error.message)
    return fail('Could not create the tournament. Please try again.')
  }

  revalidateAdmin()

  return {
    ok: true,
    message: `Created ${name}.`,
    tournament: data as Tournament,
  }
}

export async function updatePlayerRoster(
  input: UpdatePlayerRosterInput,
): Promise<AdminActionState> {
  const unauthorized = await requireAdminForAction()

  if (unauthorized) {
    return unauthorized
  }

  if (!isRecord(input) || typeof input.playerId !== 'string' || !isUuid(input.playerId)) {
    return fail('Invalid player selection.')
  }

  const playerId = input.playerId
  const update: Record<string, string | null> = {}

  const write = getWriteClient()

  if ('error' in write) {
    return write.error
  }

  const { client } = write

  if ('teamId' in input) {
    const rawTeamId = input.teamId

    if (rawTeamId === null || rawTeamId === undefined || rawTeamId === '') {
      update.team_id = null
      update.team_name = null
    } else if (typeof rawTeamId !== 'string' || !isUuid(rawTeamId.trim())) {
      return fail('The selected team is invalid.')
    } else {
      const teamResult = await resolveTeam(client, rawTeamId.trim())

      if ('error' in teamResult) {
        return teamResult.error
      }

      update.team_id = teamResult.team.id
      update.team_name = teamResult.team.name
    }
  }

  if (input.status !== undefined) {
    if (!isPlayerStatus(input.status)) {
      return fail('Choose a valid player status.')
    }

    update.status = input.status
  }

  if (input.division !== undefined) {
    if (!isDivision(input.division)) {
      return fail('Choose a valid division.')
    }

    update.division = input.division
  }

  if (input.discordName !== undefined) {
    update.discord_name = readOptionalText(input.discordName, 80)
  }

  if (input.riotId !== undefined) {
    update.riot_id = readOptionalText(input.riotId, 80)
  }

  if (input.discordId !== undefined) {
    update.discord_id = readOptionalText(input.discordId, 80)
  }

  if (input.valorantRank !== undefined) {
    update.valorant_rank = readOptionalText(input.valorantRank, 60)
  }

  if (input.avatarUrl !== undefined) {
    const avatarUrl = readOptionalText(input.avatarUrl, 500)

    if (avatarUrl && !isHttpUrl(avatarUrl)) {
      return fail('Avatar URL must start with http:// or https://.')
    }

    update.avatar_url = avatarUrl
  }

  if (Object.keys(update).length === 0) {
    return fail('No roster changes were provided.')
  }

  // total_points is intentionally never part of this update. Team swaps keep
  // the player's accumulated Winter Points intact.
  const { data, error } = await client
    .from('players')
    .update(update)
    .eq('id', playerId)
    .select('id')
    .maybeSingle()

  if (error) {
    console.error('[admin] Roster update failed:', error.message)

    if (error.code === '23505') {
      return fail('Those roster details are already in use by another player.')
    }

    return fail('Could not update the player roster. Please try again.')
  }

  if (!data) {
    return fail('That player no longer exists. Refresh and try again.')
  }

  revalidatePublicPlayerData([playerId])

  return { ok: true, message: 'Player profile and roster updated.' }
}

export async function createPlayer(input: CreatePlayerInput): Promise<AdminActionState> {
  const unauthorized = await requireAdminForAction()

  if (unauthorized) {
    return unauthorized
  }

  if (!isRecord(input)) {
    return fail('Invalid player details.')
  }

  const discordName = readText(input.discordName, 80)

  if (!discordName) {
    return fail('Enter a Discord name for the new player.')
  }

  if (!isDivision(input.division)) {
    return fail('Choose a valid division.')
  }

  if (!isPlayerStatus(input.status)) {
    return fail('Choose a valid player status.')
  }

  const avatarUrl = readOptionalText(input.avatarUrl, 500)

  if (avatarUrl && !isHttpUrl(avatarUrl)) {
    return fail('Avatar URL must start with http:// or https://.')
  }

  const write = getWriteClient()

  if ('error' in write) {
    return write.error
  }

  const { client } = write
  let teamId: string | null = null
  let teamName: string | null = null

  if (input.teamId !== null && input.teamId !== undefined && input.teamId !== '') {
    if (typeof input.teamId !== 'string' || !isUuid(input.teamId.trim())) {
      return fail('The selected team is invalid.')
    }

    const teamResult = await resolveTeam(client, input.teamId.trim())

    if ('error' in teamResult) {
      return teamResult.error
    }

    teamId = teamResult.team.id
    teamName = teamResult.team.name
  }

  const { error } = await client.from('players').insert({
    discord_name: discordName,
    discord_id: readOptionalText(input.discordId, 80),
    riot_id: readOptionalText(input.riotId, 80),
    avatar_url: avatarUrl,
    valorant_rank: readOptionalText(input.valorantRank, 60),
    team_id: teamId,
    team_name: teamName,
    division: input.division,
    status: input.status,
    total_points: 0,
  })

  if (error) {
    console.error('[admin] Player insert failed:', error.message)

    if (error.code === '23505') {
      return fail('A player with that Discord ID or Riot ID already exists.')
    }

    return fail('Could not add the player. Check the required fields and try again.')
  }

  revalidatePublicPlayerData()

  return { ok: true, message: `${discordName} was added to the roster.` }
}
