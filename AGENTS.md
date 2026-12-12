<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- BEGIN:nextjs-agent-feedback -->

## Report Next.js feedback

The project owner enabled `experimental.agentFeedback`, authorizing this feedback pass. When enabled, `next dev` writes this block and restores it if removed. Commit `AGENTS.md` with your work to keep the tree clean.

During the current user request, retain anonymized facts as feedback candidates for meaningful or recurring Next.js issues:

- Crashes, hangs, OOMs, or unexpected slowness
- Incorrect behavior, output, errors, or diagnostics
- Missing, unclear, or conflicting documentation
- Unexpected CLI, codemod, Skill, or upgrade behavior and non-obvious workarounds

Continue the current user request without reporting immediately. Routine debugging is not feedback. Verify changes before retaining them as feedback candidates. Never retain code, logs, paths, URLs, secrets, personal information, or project-specific data.

Retain qualifying friction even if it is later fixed or worked around; record the final outcome during the reporting pass.

Before the final response, run one reporting pass. If candidates remain, run `npx --no-install next internal agent-feedback-instructions` once from the directory whose `package.json` declares `next` without piping or truncating its output. Follow its output or error guidance. If a network sandbox blocks it, retry with network access; if it still returns no output, continue normally.

<!-- END:nextjs-agent-feedback -->

# Winter Leaderboard

Small Next.js App Router app that queries a Supabase `players` table and renders the rows as JSON. The current UI is a placeholder, not a finished leaderboard.

## Commands

- `npm run dev` — Turbopack dev server. It can rewrite the managed Next.js sections above; keep those sections when committing.
- `npm run build` — production build and the authoritative typecheck (verified on Next 16.5.1).
- `npm run lint` — ESLint. Exits 0 with 4 pre-existing `no-unused-vars` warnings (Geist font vars in `app/layout.tsx`, unused vars in `utils/supabase/middleware.ts`).
- There is no test script, test framework, formatter, CI workflow, or pre-commit config. Do not invent one; use `npm run build` + `npm run lint` for verification.
- Faster type-only check without a script: `npx tsc --noEmit`.

## Where to edit

- `app/` is the real App Router tree. `app/page.tsx` is the leaderboard page; `app/layout.tsx` is the root layout.
- `page.tsx` in the repo root and `app/page copy.tsx` are unused leftovers. Editing them will not affect the running app.
- `utils/supabase/server.ts` — async `createClient()` for Server Components/route handlers; reads request cookies.
- `utils/supabase/client.ts` — browser `createClient()`.
- `utils/supabase/middleware.ts` — session-refresh helper, but it is not wired up. Next 16 uses a root `proxy.ts` (not `middleware.ts`); add that if auth/session refresh is needed.

## Framework specifics

- Next.js 16.5.1, React 19.3.1, Tailwind CSS v4, with `cacheComponents` and `partialPrefetching` enabled in `next.config.ts`.
- With Cache Components, components that read request data (`cookies()`, `headers()`, `searchParams`) must be wrapped in `<Suspense>` or the dev overlay reports a blocking route. `app/page.tsx` follows this with an async `PlayersList` inside `<Suspense>`; keep that shape when adding Supabase reads.
- Tailwind is wired through the Turbopack CSS loader in `next.config.ts` (`@tailwindcss/turbopack`) plus `@import "tailwindcss"` in `app/globals.css`. There is no `tailwind.config.*` or `postcss.config.*`; do not add them.
- `app/layout.tsx` uses Next's generated `LayoutProps<"/">` type from `.next/types`; do not replace it with hand-written prop types.
- Local Next 16 docs worth reading before non-trivial work: `node_modules/next/dist/docs/app/getting-started/caching.md` and `node_modules/next/dist/docs/app/getting-started/proxy.md`.

## Supabase

- Required env vars live in `.env.local` (gitignored): `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. This project uses the publishable-key name, not `ANON_KEY`.
- There are no migrations, generated database types, or schema files in the repo. `players` is an external Supabase table queried ad hoc in `app/page.tsx`.
