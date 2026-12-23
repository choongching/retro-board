import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { toast } from 'sonner';
import { supabase } from './supabase';
import type { Card, ColumnId, FormatId } from '../data';
import type { Profile } from './profile';
import { IDLE_TIMER } from './timer';
import type { Timer } from './timer';
import {
  deleteCardById,
  insertCard,
  setBoardStartedAt,
  setCardVotes,
  updateBoardTitle,
  updateCardCol,
  updateCardText,
} from './boardsApi';

export type RoomState = {
  format: FormatId;
  title: string;
  cards: Card[];
  startedAt: number | null;
  timer: Timer;
};

export type User = {
  id: string;
  name: string;
  color: string;
  joinedAt: number;
  isHost?: boolean;
  cursor?: { x: number; y: number };
};

type CardMovePatch = { kind: 'card:move'; id: string; col: ColumnId; beforeId?: string };
type Patch =
  | { kind: 'card:add'; card: Card }
  | { kind: 'card:edit'; id: string; text: string }
  | { kind: 'card:delete'; id: string }
  | { kind: 'card:vote'; id: string; userId: string }
  | CardMovePatch
  | { kind: 'settings'; patch: Partial<RoomState> };

const EMPTY: RoomState = {
  format: 'classic',
  title: 'Untitled retro',
  cards: [],
  startedAt: null,
  timer: IDLE_TIMER,
};

export function useRetroChannel(
  roomCode: string,
  profile: Profile,
  initialState?: Partial<RoomState>,
  boardId?: string,
  isHost: boolean = false,
) {
  const [state, setState] = useState<RoomState>({ ...EMPTY, ...initialState });
  const [users, setUsers] = useState<User[]>([]);
  const [cursors, setCursors] = useState<Map<string, { x: number; y: number }>>(new Map());
  const channelRef = useRef<RealtimeChannel | null>(null);
  const stateRef = useRef<RoomState>(state);
  useLayoutEffect(() => { stateRef.current = state; }, [state]);
  // Live presence values read at track() time, so the channel never has to be
  // rebuilt when they change. Rebuilding on isHost flip (it starts false, then
  // flips true once auth resolves) left the host on a churned channel whose
  // broadcasts no longer reached peers, so their notes never synced out.
  const metaRef = useRef({ name: profile.name, color: profile.color, isHost });
  const joinedAtRef = useRef(0);
  const subscribedRef = useRef(false);

  useEffect(() => {
    const channel = supabase.channel(`retro:${roomCode}`, {
      config: { presence: { key: profile.id } },
    });
    channelRef.current = channel;

    // ---- Presence (who's here) ----
    channel.on('presence', { event: 'sync' }, () => {
      const presence = channel.presenceState<User>();
      // Dedupe by id (StrictMode + reconnects can leave stale entries under the same key)
      const seen = new Map<string, User>();
      for (const entry of Object.values(presence).flat() as User[]) {
        const prev = seen.get(entry.id);
        if (!prev || entry.joinedAt < prev.joinedAt) seen.set(entry.id, entry);
      }
      const list = [...seen.values()].sort((a, b) => a.joinedAt - b.joinedAt);
      setUsers(list);
    });

    // ---- Cursor broadcast (separate from presence to keep payload tiny) ----
    channel.on('broadcast', { event: 'cursor:move' }, ({ payload }) => {
      const { id, x, y } = payload as { id: string; x: number; y: number };
      if (id === profile.id) return;
      setCursors((prev) => {
        const next = new Map(prev);
        next.set(id, { x, y });
        return next;
      });
    });

    // When someone new joins, the oldest connected user replies with state.
    // This is how late joiners get current cards (Broadcast itself is ephemeral).
    channel.on('presence', { event: 'join' }, ({ key }) => {
      if (key === profile.id) return;
      const all = (Object.values(channel.presenceState<User>()).flat() as User[]).slice();
      all.sort((a, b) => a.joinedAt - b.joinedAt);
      if (all[0]?.id === profile.id) {
        channel.send({
          type: 'broadcast',
          event: 'state:sync',
          payload: { to: key, state: stateRef.current },
        });
      }
    });

    // ---- Broadcast (state changes) ----
    channel.on('broadcast', { event: 'state:sync' }, ({ payload }) => {
      if (payload.to === profile.id) setState(payload.state as RoomState);
    });

    channel.on('broadcast', { event: 'state:patch' }, ({ payload }) => {
      setState((prev) => applyPatch(prev, payload as Patch));
    });

    // Stamp join time once per subscription so the host doesn't appear to
    // "re-join" (which would knock it out of the oldest-user state:sync role).
    joinedAtRef.current = Date.now();
    channel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        subscribedRef.current = true;
        await channel.track({
          id: profile.id,
          name: metaRef.current.name,
          color: metaRef.current.color,
          joinedAt: joinedAtRef.current,
          isHost: metaRef.current.isHost,
        });
      }
    });

    return () => {
      subscribedRef.current = false;
      channel.unsubscribe();
      // Fully remove the channel (not just unsubscribe) so a later resubscribe
      // never leaves two channels registered on the same retro:<code> topic.
      void supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [roomCode, profile.id]);

  // Keep the presence snapshot fresh and push host status / display name /
  // color through the existing channel instead of rebuilding it. joinedAt stays
  // fixed so the user keeps their place in the join order. The initial track()
  // (in the subscribe callback) reads the useRef mount value; this effect keeps
  // it correct afterwards (notably when isHost flips true once auth resolves).
  useEffect(() => {
    metaRef.current = { name: profile.name, color: profile.color, isHost };
    if (subscribedRef.current && channelRef.current) {
      void channelRef.current.track({
        id: profile.id,
        name: profile.name,
        color: profile.color,
        joinedAt: joinedAtRef.current,
        isHost,
      });
    }
  }, [profile.id, profile.name, profile.color, isHost]);

  // Helper: send a patch AND apply it locally (optimistic).
  const sendPatch = useCallback((patch: Patch) => {
    setState((prev) => applyPatch(prev, patch));
    channelRef.current?.send({
      type: 'broadcast',
      event: 'state:patch',
      payload: patch,
    });
    if (boardId) writePatchThrough(boardId, roomCode, patch, stateRef.current, profile.name);
  }, [boardId, roomCode, profile.name]);

  const addCard = useCallback(
    (card: Omit<Card, 'id' | 'votes' | 'createdAt'>) =>
      sendPatch({
        kind: 'card:add',
        card: { ...card, id: crypto.randomUUID(), votes: [], createdAt: Date.now() },
      }),
    [sendPatch],
  );
  const editCard = useCallback(
    (id: string, text: string) => sendPatch({ kind: 'card:edit', id, text }),
    [sendPatch],
  );
  const deleteCard = useCallback(
    (id: string) => sendPatch({ kind: 'card:delete', id }),
    [sendPatch],
  );
  const voteCard = useCallback(
    (id: string, userId: string) => sendPatch({ kind: 'card:vote', id, userId }),
    [sendPatch],
  );
  const moveCard = useCallback(
    (id: string, col: ColumnId, beforeId?: string) =>
      sendPatch({ kind: 'card:move', id, col, beforeId }),
    [sendPatch],
  );
  const updateSettings = useCallback(
    (patch: Partial<RoomState>) => sendPatch({ kind: 'settings', patch }),
    [sendPatch],
  );
  // Timebox timer: ephemeral (writePatchThrough ignores it), so it broadcasts
  // to everyone but is never written to the DB.
  const setTimer = useCallback(
    (timer: Timer) => sendPatch({ kind: 'settings', patch: { timer } }),
    [sendPatch],
  );

  // Cursor broadcast: ephemeral; never re-track() (which accumulates presence entries).
  const sendCursor = useCallback(
    (x: number, y: number) => {
      channelRef.current?.send({
        type: 'broadcast',
        event: 'cursor:move',
        payload: { id: profile.id, x, y },
      });
    },
    [profile.id],
  );

  return {
    state,
    users,
    cursors,
    addCard,
    editCard,
    deleteCard,
    voteCard,
    moveCard,
    updateSettings,
    setTimer,
    sendCursor,
  };
}

// Tell the person whose change didn't persist. The fixed id keeps an outage
// from stacking one toast per action.
function warnIfUnsaved(write: Promise<boolean>) {
  void write.then((saved) => {
    if (!saved) {
      toast.error("Your last change wasn't saved. It may be gone after a refresh.", { id: 'save-failed' });
    }
  });
}

// Fire-and-forget DB write for the originating tab; receivers don't write.
// `prev` is the room state before the patch was applied; needed to derive
// the new vote array (the patch only carries the toggling user id).
function writePatchThrough(
  boardId: string,
  code: string,
  patch: Patch,
  prev: RoomState,
  authorName: string,
) {
  switch (patch.kind) {
    case 'card:add':
      warnIfUnsaved(insertCard(boardId, code, patch.card, authorName));
      break;
    case 'card:edit':
      warnIfUnsaved(updateCardText(patch.id, code, patch.text));
      break;
    case 'card:delete':
      warnIfUnsaved(deleteCardById(patch.id, code));
      break;
    case 'card:vote': {
      const card = prev.cards.find((c) => c.id === patch.id);
      if (!card) break;
      const has = card.votes.includes(patch.userId);
      const next = has ? card.votes.filter((v) => v !== patch.userId) : [...card.votes, patch.userId];
      warnIfUnsaved(setCardVotes(patch.id, code, next));
      break;
    }
    case 'card:move':
      // Cross-column moves persist; in-column reorder does not (no order_index column).
      warnIfUnsaved(updateCardCol(patch.id, code, patch.col));
      break;
    case 'settings':
      // Persist title and startedAt to `boards`; timer stays in-memory.
      if (typeof patch.patch.title === 'string') {
        warnIfUnsaved(updateBoardTitle(boardId, patch.patch.title));
      }
      if (typeof patch.patch.startedAt === 'number') {
        warnIfUnsaved(setBoardStartedAt(boardId, new Date(patch.patch.startedAt).toISOString()));
      }
      break;
  }
}

function applyPatch(s: RoomState, p: Patch): RoomState {
  switch (p.kind) {
    case 'card:add':
      return { ...s, cards: [...s.cards, p.card] };
    case 'card:edit':
      return { ...s, cards: s.cards.map((c) => (c.id === p.id ? { ...c, text: p.text } : c)) };
    case 'card:delete':
      return { ...s, cards: s.cards.filter((c) => c.id !== p.id) };
    case 'card:vote':
      return {
        ...s,
        cards: s.cards.map((c) => {
          if (c.id !== p.id) return c;
          const has = c.votes.includes(p.userId);
          return { ...c, votes: has ? c.votes.filter((v) => v !== p.userId) : [...c.votes, p.userId] };
        }),
      };
    case 'card:move': {
      const card = s.cards.find((c) => c.id === p.id);
      if (!card) return s;
      const without = s.cards.filter((c) => c.id !== p.id);
      const updated: Card = { ...card, col: p.col };
      if (!p.beforeId) return { ...s, cards: [...without, updated] };
      const idx = without.findIndex((c) => c.id === p.beforeId);
      if (idx < 0) return { ...s, cards: [...without, updated] };
      return { ...s, cards: [...without.slice(0, idx), updated, ...without.slice(idx)] };
    }
    case 'settings':
      return { ...s, ...p.patch };
    default:
      return s;
  }
}
