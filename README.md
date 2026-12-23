# JomRetro

**Quick team retrospectives. No setup, no friction.**

Live at **[jomretro.com](https://jomretro.com)**.

![A JomRetro board during a live retro: three columns of notes with votes, a running timer, and teammates' cursors](docs/images/board.png)

JomRetro is a shared board for team retrospectives. Send your team a link, and everyone adds notes and votes on the same board, live. Teammates join with just a name. Hosts sign in with an email link, and their boards are saved.

## See it in action

**Everyone works on the board at once.** Notes, votes and cursors show up as they happen.

![Animation: cursors move around the board while teammates add notes and votes](docs/images/board-live.gif)

**Invite with a link.** Copy the invite link and send it by email or chat. Teammates click it, type a name, and they're in.

<img src="docs/images/invite-email.png" width="560" alt="Example email from a host to the team, with a JomRetro invite link">

**Start together.** The lobby shows who has arrived, and the board opens for everyone when the host clicks Start.

<img src="docs/images/lobby.png" width="640" alt="The lobby: six people in the room, with a Start retro button for the host">

**Keep to time.** The host sets a timer that everyone can see. It turns amber in the last quarter, then red in the last minute.

<img src="docs/images/timer.gif" width="600" alt="Animation, with time skipped: the host picks five minutes and presses Start, and the timer goes from green to amber to red, then reaches zero">

**Try a different format.** Choose Went Well / To Improve / Action Items, Start / Stop / Continue, or Sailboat.

![The Sailboat format: notes grouped under Destination, Wind, Shark and Anchor around a drawing of a boat](docs/images/sailboat.png)

**Pick up where you left off.** Hosts can open a past retro without leaving the current one, to check on last time's action items.

![The recap window showing the previous retro's notes over the current board](docs/images/recap.png)

## What you can do

**Anyone with the link**
- Add notes, vote, and drag notes between columns
- Edit or delete your own notes
- See who's here and where they're pointing
- Invite more teammates

**Hosts** (free, sign in by email)
- Save boards and reopen them from **My boards**
- Run a shared timer that everyone can see
- Look back at a past retro from inside the new one
- Export to Markdown or JSON, and start a new retro from a JSON export

## How it works

```mermaid
flowchart TD
    subgraph host["Host"]
        H1["Sign in with an email link"] --> H2["Pick a format in My boards"]
        H2 --> H3["Share the invite link"]
    end

    subgraph team["Teammates"]
        T1["Open the host's invite link"] --> T2["Type a name, no account needed"]
    end

    H3 --> L["Lobby: see who's here"]
    T2 --> L
    L -- "Host clicks Start" --> B["Live board: add notes, vote, agree on actions"]
    B --> S["Saved to the host's My boards"]
    S --> R["Next retro: look back at last time's notes"]
```

The room code is the key: anyone who has it can take part, so share it only with your team. More in [how it works](docs/how-it-works.md): live sync, sign-in and permissions.

## Known limitations
- The order of notes within a column isn't saved, so it resets on reload. Moves between columns are saved.
- If two people vote on the same note at the same instant, one vote can be lost.
- The timer isn't saved. People who join late still see it, but it resets if everyone leaves.

## Recently shipped

- Room codes are longer and checked by the database
- Host emails are private
- Clear messages when something fails, or when JomRetro is down
- Join and sign-in pages fit on phones

Older changes, and the reasons behind them, are in the [changelog](docs/changelog.md).

## Tech stack

React 19, TypeScript and Vite, with Supabase for the database, live sync and sign-in. Hosted on Vercel. Emails go through Resend.

## Running locally

```bash
npm install
npm run dev      # http://localhost:5173
```

Create `.env.local`:

```
VITE_SUPABASE_URL=https://<your-project>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon JWT, from the Legacy anon tab in Supabase API Keys>
```

The Realtime WebSocket needs the **legacy** `anon` JWT (`eyJ...`), not the newer `sb_publishable_*` keys.

For auth flows to work locally, add `http://localhost:5173` to **Authentication → URL Configuration → Additional Redirect URLs** in your Supabase dashboard.

`npm test` runs the tests in Chrome, against a fake database. `npm run build` makes a production build in `dist/`. Pushing to `main` deploys to Vercel.

## More

- [How it works](docs/how-it-works.md): live sync, sign-in, permissions
- [Development notes](docs/development.md): database, file map, design system, running costs and email setup
- [Changelog](docs/changelog.md)
- [Lessons learned](docs/lessons-learned.md): what was hard about building this
- [Design system](https://jomretro.com/styleguide.html): colours, type and components
