# Development notes

Setup is in the [README](../README.md).

## Database

Migrations live in `supabase/migrations/` and have already been applied to the live project. Schema:

- `profiles`: signed-in hosts, filled in by a trigger
- `boards`: `code`, `title`, `format`, `owner_id`, `created_at`, `last_active_at`, `started_at`
- `cards`: `board_id`, `col`, `text`, `author_id`, `author_name`, `votes[]`, `created_at`

Row-Level Security: boards and cards are reachable only by the board's owner or by requests that carry its room code in an `x-room-code` header (sent by `src/lib/boardsApi.ts`). With the code, anyone can read the board and add, edit, or delete its cards. Board updates and deletes are owner-only, and `profiles` rows (which hold emails) are readable only by their owner. See `supabase/migrations/0002_rls_policies.sql`, `0006_restrict_profiles_access.sql`, and `0007_require_room_code.sql` for the exact policies.

## File map

```
src/
  main.tsx, App.tsx, styles.css, data.ts, icons.tsx
  lib/
    supabase.ts             # Supabase client
    AuthProvider.tsx, auth.ts # session, sign in and out
    authError.ts            # readable sign-in errors
    safeNext.ts             # where to go after signing in
    boardsApi.ts            # reads and writes for boards and cards
    useRetroChannel.ts      # the live room: broadcast, presence, saving
    serviceStatus.ts        # "JomRetro is down" or "you're offline" message
    profile.ts, roomCode.ts # local name and colour, room codes
    retroExport.ts          # JSON export and import
    timer.ts, useTimebox.ts # shared timer
    icebreakerQuestions.ts, useIcebreakerTrigger.ts
    voteDelight.ts          # vote animations
    time.ts                 # "14d ago" labels
  screens/
    Landing.tsx             # home page when signed out: join or host
    Home.tsx                # My boards, when signed in
    Join.tsx                # name and room code, from an invite link
    SignIn.tsx              # email sign-in page
    AuthCallback.tsx        # finishes sign-in from the email link
    Board.tsx               # lobby and live board
    TimerPreview.tsx        # timer design gallery
  components/               # lobby, board, notes, cursors, timer and dialogs
api/
  keep-alive.ts             # daily job that keeps Supabase active
supabase/migrations/        # database tables and access rules
email-templates/            # sign-in email, and a preview of it
docs/                       # pictures and longer docs
public/                     # favicon and share preview
styleguide.html             # design system page
```

## Tests

`npm test` runs everything in `tests/`, and GitHub Actions runs it on every pull request, along with `npm run lint` and the build. It needs Google Chrome.

- `tests/app.spec.ts`: signing in, joining, the lobby, notes and votes between two people, and layout.
- `tests/details.spec.ts`: renaming, editing, recap, the icebreaker, sign-out and sign-in errors.
- `tests/lib.spec.ts`: room codes, JSON import and export, and the timer.
- `tests/fake-supabase.ts`: stands in for Supabase, so tests never touch the live database. It doesn't check the real access rules in `supabase/migrations/`.

## Design system

The UI composes from a small set of reusable primitives. Prefer these over one-off styles; don't hand-inline an SVG or hand-roll a button.

A live, browsable reference of the whole system (tokens, type scale, and every component) is published at **[jomretro.com/styleguide.html](https://jomretro.com/styleguide.html)** (source: `styleguide.html`, a second Vite entry). It links `src/styles.css` directly, so it always reflects the current production styles.

**Icons:** `src/icons.tsx` is the single source. Every glyph is a 24×24, `currentColor`, stroke-1.6, round-cap outline so the set reads as one family. Render with `<Icon name="..." size={…} />`. Multi-colour brand illustrations (`FormatGlyph`, the sailboat scene) and the `CursorArrow` shape are deliberately separate: they are not icons.

**Radius:** a tokenised scale: `--radius-sm` (6px, chips and menu rows), `--radius` (8px, inputs and small surfaces), `--radius-lg` (12px, cards, popovers, modals), `--radius-pill` (999px, buttons). Don't hardcode radii.

**Buttons:** one system, `.btn`:

```
Variants:  (default surface) · .primary · .accent · .danger · .ghost
Sizes:     .sm (26px) · default (30px) · .lg (42px)
Shapes:    pill · .icon (square → circle)
Layout:    .block (full width)
States:    :hover · :active · :focus-visible · :disabled   (built in)
```

Buttons are pill-shaped; never give a button a rectangular radius. Destructive actions use `.danger` (the `--color-danger` token, shared with inline error text).

**Menu items:** dropdown/popover rows use `.menu-item` (full-width, left-aligned, `radius-sm`), optionally `.danger`. These are list rows, not buttons.

**Cards / popovers:** use `.surface` (border + `radius-lg` + `--shadow-sm`). Layout-only classes (e.g. `.lobby-card`) sit on top of it; they never re-declare the surface treatment.

**Text links:** inline link-style actions use `.quiet-link`.

## Toast notifications

Notifications use [sonner](https://sonner.emilkowal.ski/): small, themeable, no per-screen state plumbing. The single `<Toaster />` mount in `App.tsx` is themed via inline `toastOptions.style` mapped to our existing tokens (`--color-text` background, `--color-bg` text, `--shadow-lg`).

```ts
import { toast } from 'sonner';

toast('Copied room code');                  // neutral pill (default style)
toast.success('Invite link copied');        // success variant
toast.error("That didn't work");            // error variant
toast.promise(saveBoard(), {                // async with all three states
  loading: 'Saving…',
  success: 'Saved',
  error: 'Save failed',
});
```

## Operating notes

### Supabase free-tier ceilings
- 200 concurrent Realtime connections
- 2M Realtime messages / month

The cursor broadcast is the only meaningful cost vector. If monthly messages approach ~1.5M, raise the cursor throttle in `src/components/CursorPublisher.tsx` from 100ms to 200ms. That halves the volume and still looks smooth.

### Paused projects
Supabase pauses free-tier projects that go unused. While paused, the site loads but sign-in, joining, and boards all fail, and the project's hostname may stop resolving. Restore it from the Supabase dashboard; data and keys were intact when this happened in December 2026.

- `api/keep-alive.ts` runs daily (see `vercel.json`) to make a pause less likely. Supabase doesn't guarantee it.
- `src/lib/serviceStatus.ts` watches every Supabase request. During an outage it shows one toast that says whether JomRetro is down or the visitor is offline, rechecks every 15 seconds, and clears it on recovery.

### Auth redirect URLs
Set in Supabase → Authentication → URL Configuration. A stray space in the Site URL breaks magic links.
- **Site URL:** `https://www.jomretro.com` (the bare domain redirects to `www`)
- **Redirect URLs:** `/auth/callback` on `https://www.jomretro.com`, `https://jomretro.com`, and `http://localhost:5173`. End each with `**` so links carrying a `?next=` path also match.

### Custom SMTP
Magic-link emails go via **Resend** (configured in Supabase → Authentication → Emails → SMTP Settings) to dodge the built-in 3-4/hour rate limit.

### Email templates
The branded HTML for the magic-link email lives in `email-templates/magic-link.html`. Supabase doesn't read templates from the repo, so this file is the **source of truth**: edit it here, then paste the contents into Supabase → **Authentication → Emails → Magic Link → Message body**. Subject line: `Sign in to JomRetro!`. Open `email-templates/magic-link-preview.html` in a browser to eyeball changes locally before deploying.

First-time hosts are sent a separate template, `email-templates/confirm-signup.html`, with its own preview file. It is the same email apart from one word in the inbox preview line, so change both together. Paste it into **Authentication → Emails → Confirm sign up → Body**, without the comment at the top. Subject line: `Sign in to JomRetro!`.

Both templates use the same brand tokens as the app (`#2563eb` brand blue, `#f4f6fa` cool background, Inter Tight type stack) and the same casual voice as the home page copy. Variables used: `{{ .ConfirmationURL }}`. The 1-hour expiry mentioned in the body matches the Supabase default; if you ever raise it in the dashboard (Authentication → Sessions → Email OTP Expiration), update the copy too.

### Vercel build pinning
`vercel.json` pins `installCommand: npm install` and `buildCommand: npm run build` so builds are deterministic against `package-lock.json`.
