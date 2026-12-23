# Changelog

A light changelog of notable changes. For everything else, see the [commit history](https://github.com/choongching/retro-board/commits/main).

## December 2026
- **Broken sign-in links no longer show an error.** If a sign-in link points somewhere that isn't a page on JomRetro, you now go to My boards.
  - _Why:_ The address in the link was used without checking it first.
  - _UX value:_ A mangled link still gets you to your boards.
- **The sign-in page no longer goes blank.** Opening it while already signed in now takes you straight to My boards, or to the page you were heading for.
  - _Why:_ The redirect ran too early on first load, so it was ignored and nothing was shown.
  - _UX value:_ A bookmarked sign-in page takes hosts to their boards instead of an empty screen.
- **Sailboat notes no longer cover the headings.** Notes now start below each zone's title and hint.
  - _Why:_ The hints wrap to two lines, and the notes were placed as if they took one.
  - _UX value:_ Every heading and hint is readable once a zone has notes in it.
- **Join and sign-in fit on phones.** Both pages now fit narrow screens instead of running off the edge.
  - _Why:_ The forms had a fixed width that was wider than most phones.
  - _UX value:_ Teammates can open an invite link and join from a phone without scrolling sideways.
- **The app says whether it's down or you're offline.** One message explains why JomRetro isn't responding, and it clears by itself when the connection is back.
  - _Why:_ When the service was down, people were told to check their own connection.
  - _UX value:_ You know whether to fix your internet or wait.
- **Room codes are checked by the database, and are harder to guess.** Boards and cards can only be reached by the host or with that board's room code (migration `0007`). New boards get longer codes, like `K7MPX-4RTWH`; existing codes and links keep working.
  - _Why:_ The code is the key to a retro, so the database should check it, not just the app.
  - _UX value:_ What your team writes stays with the people you share the link with. Joining works the same as before.
- **Clear messages when something fails.** Connection problems now say so, with a **Try again** button on boards and My boards. Changes that don't save show a warning instead of failing silently.
  - _Why:_ A lost connection was reported as "We couldn't find a retro with that code", and a failed save looked exactly like a successful one.
  - _UX value:_ You know whether to check the code, retry, or hold on to your note before refreshing.
- **One click, one retro.** **New retro** shows "Creating…" and ignores extra clicks, and boards show "Opening your retro…" instead of a blank page while they load.
  - _Why:_ On a slow request nothing visibly happened, so clicking again created duplicate boards.
  - _UX value:_ Immediate feedback, and no stray empty boards in My boards.
- **Tighter privacy for host profiles.** Profile rows, which hold host emails, are now readable only by their owner (migration `0006`).
  - _Why:_ The app never needed to read them publicly.
  - _UX value:_ Hosts' emails stay private. Nothing changes in how you sign in or share.

## June 2026
- **Delightful upvotes.** Upvoting a card now has a personal, only-you-see-it celebration: the chip springs with a pop, the count rolls up, a "+1" floats off it, and a small burst fires from the chip, picked at random each click from a rotating set (hearts, warm confetti, gold sparkle-stars, column-aware emoji, an upward fountain, and an emoji pop), never repeating the one just shown. Crossing 10 / 25 / 50 votes on a card upgrades to a bigger two-stage celebration. Everything is client-side only (nothing is broadcast, the room still just sees the count), fires on vote-on only, and fully respects `prefers-reduced-motion`.
  - _Why:_ Voting was the most-repeated action in a session but felt flat, and a retro should feel a little joyful, not just functional.
  - _UX value:_ A small hit of delight on every vote that stays fresh through randomized variety, with the bigger moments reserved for cards that are clearly resonating with the room.
- **Removed anonymous mode.** Retired the host-only "anonymous mode" toggle and its companion "Reveal" flow that hid everyone else's cards until the host revealed them. Cards now always show their text and author to everyone in the room. The eye toggle is gone from the topbar, and the icebreaker nudge no longer has to wait for a reveal.
  - _Why:_ In practice it added a layer of hide-and-reveal ceremony without improving the retros, just an extra control to find, toggle, and remember to undo. Anon state was never persisted, so nothing of value is lost.
  - _UX value:_ One less control to reason about, and authorship is always visible so it is easy to follow up on a note or give credit.
- **See the full participant list from the avatar stack.** The topbar presence stack now shows up to 5 avatars, then a "+N" chip, and the whole stack is a button: click it (or the "+N") to open a popover listing everyone in the room. Each row shows the avatar and name, marks yourself with "(you)", and tags the host. The list is sorted you, then host, then everyone else alphabetically, and scrolls for large rooms. Hovering an individual avatar still shows their name.
  - _Why:_ Once 5 or 6 people joined, the stack collapsed to a bare "+6" that did nothing on hover or click, so you couldn't tell who else was in the session.
  - _UX value:_ A glanceable, keyboard-accessible roster of who's here, with the facilitator and yourself called out, no matter how many people join.
- **Host notes now sync to everyone.** Fixed a bug where notes a host posted during a live session were visible only to the host, participants never saw them. The host's realtime channel was being torn down and rebuilt a beat after load (host status only resolves once auth settles), which left it on a churned connection whose broadcasts stopped reaching the room. The host kept seeing its own notes via the optimistic local update, so nothing looked wrong on their end. The channel now subscribes once and stays put for the whole session.
  - _Why:_ The facilitator is often the most active note-taker, so their thoughts silently vanishing for everyone else broke the core promise of a shared board.
  - _UX value:_ Every note shows up for the whole room the moment it's posted, no matter who posts it.
- **Notes keep their author after someone leaves.** Fixed a bug where a card's avatar and name flipped to "Anonymous" the instant its author closed their tab. Authorship was resolved from whoever was currently present, so it broke the moment that person dropped off. The author's name is now snapshotted onto the note when it's posted (the column already existed in the database), and read back on load.
  - _Why:_ People come and go during a retro, and a note losing its author made it impossible to follow up or give credit.
  - _UX value:_ A note keeps its author for the entire session and in the exported recap, even after that person has left.
- **Neutral draft state for new cards.** The in-focus card composer no longer borrows the author's warm paper tint while you're typing. A draft stays muted (neutral surface + dashed border) and only takes its author color once it's dropped in.
  - _Why:_ A tinted draft looked identical to a posted note, so it wasn't obvious the thought hadn't been committed yet.
  - _UX value:_ The unconfirmed card reads as clearly "not posted," distinct from the confirmed notes around it.
- **Even, legible sticky author avatar.** Added a proper `.avatar.xs` (18px) design-system size for the tiny author chip on sticky notes, replacing a one-off inline-shrunk `.sm`. Two initials now sit even and centered, with a neutral inset ring instead of a bg-colored border that clashed with the paper tint.
  - _Why:_ At 16px the two-letter initials were cramped and off-center, and the cool border ring clashed on warm stickies.
  - _UX value:_ Author initials read cleanly on every tint, and the size is now a reusable primitive (documented in the styleguide) rather than a hand-tuned override.
- **One share action in the board topbar.** Merged the two adjacent controls (a room-code pill that copied the code, and a separate share icon that copied the invite link) into a single pill. The room code stays visible as the room's identity, with the share glyph inside it, and clicking anywhere on it now copies the invite link.
  - _Why:_ Two side-by-side copy actions made people stop and decide which to use, and the bare room code is rarely what you want to share, the join link is.
  - _UX value:_ One control, one outcome. Less to parse, and the action that matters (invite a teammate) is the default.
- **Design system styleguide page** — browse it live at **[jomretro.com/styleguide.html](https://jomretro.com/styleguide.html)**. A single-page, self-contained reference documenting the whole visual language: color tokens (surfaces, text, brand, danger, the 8 sticky tints), the Inter Tight / Chivo Mono type scale, spacing, radius, and elevation, plus live specimens of every component (buttons, inputs, menu items, avatars, surfaces, sticky notes, keys). It's a second Vite entry that links the real `src/styles.css`, so Vite bundles the production stylesheet into it and every swatch and specimen renders from production tokens, never drifting.
  - _Why:_ The system had grown a full primitive vocabulary with nowhere to see it whole. New work needs one canonical place to check what already exists before hand-rolling a one-off.
  - _UX value:_ Browse the system the way other teams browse Polaris or Primer, with a sticky section nav and a titled foundations-then-components layout.
- **Design-system consistency pass.** Pulled the whole UI onto shared, reusable primitives so components stop drifting: one icon set (`icons.tsx`), one tokenised radius scale (`--radius-sm/--radius/--radius-lg` = 6/8/12), one button system (`.btn` with `primary/accent/danger/ghost` variants, `sm/lg` sizes, `icon`/`block` shapes, and built-in `hover/active/focus-visible/disabled` states), one dropdown-row system (`.menu-item`), and one card surface (`.surface`). Added a `--color-danger` token shared by destructive buttons and inline errors.
  - _Why:_ Buttons and actions had quietly diverged in radius, height, and styling (stacked lobby CTAs at different heights, rounded-rect confirm buttons amongst pill buttons, stray inline SVGs and a duplicated cursor shape). Each new feature was reinventing the same primitives slightly differently.
  - _UX value:_ Every button, menu, icon, and card now reads as one family, and new work composes existing primitives instead of hand-rolling one-offs.
- **Account menu redesign.** A compact, professional popover: uppercase labels, a tidy display-name input, a log-out icon, an entrance animation, and a two-step **sign-out confirmation** so it can't happen by accident.
- **Host lobby editing.** Hosts can rename the retro inline from the lobby (hover-reveal pencil, Enter/Esc) and get a **Copy room link** action right under Start retro, no need to reach for the topbar.
- **Session timer (timebox).** A host-driven countdown lives in the board topbar as a compact seven-segment LCD module: a tinted readout beside its controls, set apart from the other topbar actions. The host picks a duration (5/10/15/20 min or custom); controls cover pause/resume, add time (+1/5/10/15 via a menu), restart, and end. Participants see a read-only countdown.
  - _Why:_ Retros run long without a shared clock. Facilitators timebox each phase (brainwriting, grouping, discussion) and the whole room needs to feel the same time pressure off one source of truth.
  - _UX value:_ One glanceable clock for everyone. The readout runs green, shifts to amber at a quarter left, then red under a minute with a soft breathing pulse, paired with a two-tone chime at 30 seconds and at zero. Expiry is soft (time's up, but input stays open) rather than a hard cutoff, so a good discussion isn't guillotined. Sound is per-person and mutable.
- **Two-step start (arm, then Start).** Choosing a duration never auto-starts the clock. It shows a neutral "armed" state and waits for the host to press Start.
  - _Why:_ Hosts set the timer up while still talking; an auto-start would burn the box before the room is ready.
  - _UX value:_ The facilitator owns the exact moment the room begins, like a referee's whistle. Green is reserved strictly for a live countdown, so the colour itself signals "we have started."
- **Timer design options gallery** — browse it live at **[jomretro.com/timer-preview](https://jomretro.com/timer-preview)**. An interactive, unlinked reference showing every treatment explored (inline band, clock-style pie dial, LCD agenda card, expiration ring pill) and the shipped slim topbar LCD, across all states (idle, armed, running, ending, paused, expired) for both host and participant.
  - _Why:_ The timer went through several visual directions; one living page documents the decision and the alternatives instead of losing them to chat history.

## May 2026
- **Lobby v1.** Pre-session waiting state gated by `boards.started_at`. Host sees who's arrived + a Start retro button, others see a waiting pill with the host's name. Cross-fades into the live board on Start.
  - _Why:_ Wen Bin (early user) asked for a multiplayer-game-style lobby. Without it, early arrivals didn't know whether to post or wait, and hosts had no "we're starting" moment.
  - _UX value:_ Restores the small ritual real-life retros have. Reduces awkward early-arrival ambiguity. Gives the host visible confirmation of the room before kickoff.
- **HOST badge** on cursors and lobby chips. The host marks themselves in their own presence broadcast so every client renders the badge correctly.
  - _Why:_ Participants couldn't tell who the facilitator was at a glance, especially in larger rooms.
  - _UX value:_ Quick visual identification for direction-asking and "@host" mentions.
- **NoteEditor + expandable composer.** Shared component for create and inline edit. Auto-grows 3 → 12 lines then scrolls; an expand icon promotes the editor into a portal-backed modal (60vh) with content preserved. Cmd/Ctrl+Enter submits, Esc cancels.
  - _Why:_ Users said they write long-form notes. The old fixed-height composer clipped content behind the footer, and Enter-to-submit accidentally posted half-thoughts.
  - _UX value:_ Long notes feel comfortable to write and review. Short notes stay fast. Big writing surface available on demand without disrupting flow.
- **Per-column scroll with sticky header + top-right Add CTA.** Each column is its own scroll context. The composer is a compact "+ Note" button next to the column count, opening an inline editor below the header only when active.
  - _Why:_ When columns grew long, the title and Add button scrolled out of view, costing context and one extra scroll for every new note.
  - _UX value:_ Always know which column you're in. Always one click from adding. Composer chrome only present when actively writing.
- **Inviting empty states.** Every empty column gets a sticky-note glyph, a muted facilitator-voice prompt, and a "Drop the first note" CTA.
  - _Why:_ Empty columns at the start of a session felt cold and unanchored.
  - _UX value:_ Encourages first participation, sets the tone, and gives the column a sense of identity even before any notes land.
- **Vote-based auto-sort removed.** Upvoting no longer reorders cards.
  - _Why:_ Cards used to jump positions on every vote, which lost reading context and made it hard to track what someone just said.
  - _UX value:_ Cards stay where they were posted. Vote counts are visible but don't cause reflow.
- **Modal portal fix.** Modals now render via `createPortal` to `document.body`, escaping the rotated sticky-card transform that was trapping `position: fixed`.
  - _Why:_ Expanding to edit a sticky's text rendered the modal clipped inside the card's rotation containing block.
  - _UX value:_ Editors and dialogs always cover the full viewport, regardless of where they were triggered from.
- **Facilitator-voice copy pass.** Rewrote column hints, format descriptions, icebreaker prompts, empty-state copy, toasts, and tooltips. Em-dash sweep across UI strings and code comments.
  - _Why:_ "What worked" / "What didn't" / "What we'll do" was functional but bland. Real facilitators ask about energy ("What energized us") and commitment ("What we'll commit to").
  - _UX value:_ Prompts feel like a thoughtful facilitator is in the room, encouraging deeper reflection instead of checkbox answers.
- **Icebreaker nudge** for silent participants. A one-shot, self-only modal that asks an open-ended question after 3 minutes of inactivity in a buzzing room (3+ others present, 5+ cards posted), then turns the answer into their first card.
- **Top-level error boundary.** Any rendering crash now shows a branded fallback page with "Try again" and "Back home" actions instead of a white screen.
- **Route-level code splitting.** Board, Join, SignIn, and AuthCallback load on demand. Landing visitors get a smaller initial bundle, and the chunk-size warning is gone.
- **Modal primitive.** Extracted shared modal scaffolding (backdrop, scale-in animation, Esc, click-outside, z-index) so Recap, Icebreaker, and any future modals share one source of truth.
- **Dead CSS cleanup.** Removed 338 lines of unused styles from the old long-form landing design. CSS bundle dropped 35 percent.

## April 2026
- **Landing redesign.** Full-viewport stage with the JomRetro wordmark centered and five named cursors drifting around it. Click the wordmark to scale it up, slide it to the top, and reveal the Join / Host sign-in card. Cursors enter from a random screen edge on load and exit to the nearest edge when the card opens.
- **Recap modal.** Owners can pull up a read-only snapshot of any past retro inside the new board to review action items before kicking off the next session. Owner-local, no broadcast.
- **Branded magic-link email.** Custom HTML template matching the brand, source-of-truth in `email-templates/`, delivered through Resend custom SMTP.
- **Share previews.** OG image and Twitter Card meta tags so a JomRetro link in Slack, WhatsApp, or LinkedIn shows the branded preview.
- **Owner-only board controls.** Rename, delete, anon toggle, reveal, export, and the back arrow are gated to the board's signed-in creator. Participants get the collaborative actions; owners get the management ones.

## Earlier
- **Anonymous mode + reveal** for blind voting.
- **JSON import / export** so retros can move into and out of the app.
- **Real-time multiplayer** for cards, cursors, and presence.
- **Three retro formats**: Classic, Start / Stop / Continue, Sailboat.
