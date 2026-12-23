# How it works

The details behind the [README](../README.md).

## Joining a retro
The invite link (`/join/<code>`) asks for a name and nothing else, then opens the retro. The host has already chosen the format. Anyone who joins after the start goes straight to the live board.

## Hosting a retro
The email link signs you in and opens **My boards**, where you pick a format to create a retro. First-time hosts are asked for a display name. The board is saved as soon as you create it, so you can close the tab and come back tomorrow.

## Sharing
Copy the invite link from the lobby, or click the room code at the top of the board. The link always asks for a name first, even if someone has used JomRetro before.

## Lobby
Everyone waits in the lobby until the host clicks **Start retro**, then the board opens for the whole room. Early arrivals can see who's here and who they're waiting for. Once started, the board stays live.

## Recapping a previous session (hosts only)
Click the history icon at the top of the board and pick a past retro. It opens read-only over the current board, with notes sorted by votes and no names. Only you see it, and nothing carries over to the new board.

## Icebreaker for quiet participants
If you haven't added a note after 3 minutes, and at least 3 other people and 5 of their notes are on the board, a prompt invites you to write your first one. Only you see it, it appears once per visit, and you can dismiss it.

## When something goes wrong
- **Wrong room code:** a message under the field asks you to check the code with your teammate. The name you typed stays put.
- **Old or broken board link:** a "We couldn't find that retro" page, with a button back to the home page.
- **Connection trouble:** a message says JomRetro can't be reached, instead of blaming your code. Boards and My boards also get a **Try again** button.
- **JomRetro is down, or you're offline:** one message says which it is, and clears by itself when the connection is back.
- **A change didn't save:** the person who made it sees _"Your last change wasn't saved. It may be gone after a refresh."_
- **Creating, importing or deleting a retro fails:** you stay on the home page with a message, and can try again.

## How realtime works
```mermaid
sequenceDiagram
    participant You
    participant Live as Supabase Realtime
    participant Team as Teammates
    participant DB as Database

    You->>You: Add a note, shown at once
    par To the room
        You->>Live: Send the change
        Live->>Team: Note appears for everyone
    and To storage
        You->>DB: Save the note
        DB-->>You: Warning if it didn't save
    end
```

Every room is a Supabase Realtime channel named `retro:<code>`. Each change is broadcast to the room and saved to the database separately, so the board never waits on a save. Someone who joins late loads the saved board, then gets the current state from whoever has been connected longest. Cursors use their own broadcast, limited to 10 updates a second.

## Why email links?
Most hosts run a retro every week or month, which is just long enough to forget a password. So there isn't one.

- **Nothing to remember or reset.** JomRetro never stores passwords, so there are none to leak.
- **No Google or GitHub account needed.** Those sign-ins are faster, but they require an account with that company and tell it which apps you use.
- **Only hosts sign in.** Teammates get a name and a colour stored in their own browser.

**The tradeoff:** hosts have to open their inbox, and sign-in depends on the email arriving. Emails go through Resend, because Supabase's built-in sender only allows a few an hour.

## How auth works
Supabase emails a single-use link that opens `/auth/callback`, where the app exchanges its code for a session. On first sign-in, a Postgres trigger creates a `profiles` row for that user. Display names live in `localStorage` for everyone, along with a random ID and a colour picked from the name. That local profile isn't linked to the signed-in account.

## How permissions work
The room code is the key: anyone who has it can open the board and take part. The host, meaning the signed-in person who created the board, gets extra controls.

| Action | Host | Teammate |
|---|---|---|
| Read all notes, see cursors and who's here | ✅ | ✅ |
| Add notes, vote, and drag notes between columns | ✅ | ✅ |
| Edit or delete your own notes | ✅ | ✅ |
| Copy the invite link | ✅ | ✅ |
| Start the retro | ✅ | |
| Rename or delete the board | ✅ | |
| Control the timer | ✅ | |
| Export, or recap a past retro | ✅ | |

The database enforces the room code, and only lets the host rename, start or delete a board. The other limits are in the app only. In particular, the database lets anyone with the room code change or delete any note, so share it only with people you trust.
