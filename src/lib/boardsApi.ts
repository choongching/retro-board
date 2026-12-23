import { supabase } from './supabase';
import type { Card, ColumnId, FormatId } from '../data';

export type Board = {
  id: string;
  code: string;
  title: string;
  format: FormatId;
  owner_id: string;
  created_at: string;
  last_active_at: string;
  started_at: string | null;
};

export const CONNECTION_ERROR =
  "We can't reach JomRetro right now. Check your connection and try again.";

// Reads throw on failure, so callers can tell "not found" from "can't connect".
// Writes never throw: they return null/false on failure so callers can say so.

// The database only returns or changes a board's data for its owner, or for
// requests carrying its room code in this header (migration 0007). Functions a
// participant can trigger take the code; owner-only ones don't need it.
const ROOM_CODE_HEADER = 'x-room-code';

export async function createBoard(input: {
  code: string;
  title: string;
  format: FormatId;
  ownerId: string;
}): Promise<Board | null> {
  const { data, error } = await supabase
    .from('boards')
    .insert({
      code: input.code,
      title: input.title,
      format: input.format,
      owner_id: input.ownerId,
    })
    .select()
    .single();
  if (error) {
    console.error('createBoard failed', error);
    return null;
  }
  return data as Board;
}

export async function getBoardByCode(code: string): Promise<Board | null> {
  const { data, error } = await supabase
    .from('boards')
    .select('*')
    .eq('code', code)
    .setHeader(ROOM_CODE_HEADER, code)
    .maybeSingle();
  if (error) {
    console.error('getBoardByCode failed', error);
    throw error;
  }
  return (data as Board | null) ?? null;
}

export async function getMyBoards(ownerId: string): Promise<Board[]> {
  const { data, error } = await supabase
    .from('boards')
    .select('*')
    .eq('owner_id', ownerId)
    .order('last_active_at', { ascending: false });
  if (error) {
    console.error('getMyBoards failed', error);
    throw error;
  }
  return (data as Board[]) ?? [];
}

export async function deleteBoard(boardId: string): Promise<boolean> {
  const { error } = await supabase.from('boards').delete().eq('id', boardId);
  if (error) console.error('deleteBoard failed', error);
  return !error;
}

export async function updateBoardTitle(boardId: string, title: string): Promise<boolean> {
  const { error } = await supabase.from('boards').update({ title }).eq('id', boardId);
  if (error) console.error('updateBoardTitle failed', error);
  return !error;
}

export async function updateBoardLastActive(boardId: string): Promise<void> {
  const { error } = await supabase
    .from('boards')
    .update({ last_active_at: new Date().toISOString() })
    .eq('id', boardId);
  if (error) console.error('updateBoardLastActive failed', error);
}

export async function setBoardStartedAt(boardId: string, startedAt: string): Promise<boolean> {
  const { error } = await supabase
    .from('boards')
    .update({ started_at: startedAt })
    .eq('id', boardId);
  if (error) console.error('setBoardStartedAt failed', error);
  return !error;
}

type CardRow = {
  id: string;
  col: string;
  text: string;
  author_id: string | null;
  author_name: string | null;
  votes: string[];
  created_at: string;
};

export async function getCardsForBoard(boardId: string, code: string): Promise<Card[]> {
  const { data, error } = await supabase
    .from('cards')
    .select('id, col, text, author_id, author_name, votes, created_at')
    .eq('board_id', boardId)
    .setHeader(ROOM_CODE_HEADER, code)
    .order('created_at', { ascending: true });
  if (error) {
    console.error('getCardsForBoard failed', error);
    throw error;
  }
  return (data as CardRow[]).map((r) => ({
    id: r.id,
    col: r.col as ColumnId,
    text: r.text,
    authorId: r.author_id ?? '',
    authorName: r.author_name ?? undefined,
    votes: r.votes ?? [],
    createdAt: new Date(r.created_at).getTime(),
  }));
}

export async function insertCard(
  boardId: string,
  code: string,
  card: Card,
  authorName: string,
): Promise<boolean> {
  const { error } = await supabase.from('cards').upsert(
    {
      id: card.id,
      board_id: boardId,
      col: card.col,
      text: card.text,
      author_id: card.authorId,
      author_name: card.authorName ?? authorName,
      votes: card.votes,
      created_at: new Date(card.createdAt).toISOString(),
    },
    { onConflict: 'id' },
  ).setHeader(ROOM_CODE_HEADER, code);
  if (error) console.error('insertCard failed', error);
  return !error;
}

export async function updateCardText(cardId: string, code: string, text: string): Promise<boolean> {
  const { error } = await supabase.from('cards').update({ text }).eq('id', cardId)
    .setHeader(ROOM_CODE_HEADER, code);
  if (error) console.error('updateCardText failed', error);
  return !error;
}

export async function updateCardCol(cardId: string, code: string, col: ColumnId): Promise<boolean> {
  const { error } = await supabase.from('cards').update({ col }).eq('id', cardId)
    .setHeader(ROOM_CODE_HEADER, code);
  if (error) console.error('updateCardCol failed', error);
  return !error;
}

export async function setCardVotes(cardId: string, code: string, votes: string[]): Promise<boolean> {
  const { error } = await supabase.from('cards').update({ votes }).eq('id', cardId)
    .setHeader(ROOM_CODE_HEADER, code);
  if (error) console.error('setCardVotes failed', error);
  return !error;
}

export async function deleteCardById(cardId: string, code: string): Promise<boolean> {
  const { error } = await supabase.from('cards').delete().eq('id', cardId)
    .setHeader(ROOM_CODE_HEADER, code);
  if (error) console.error('deleteCardById failed', error);
  return !error;
}

export async function bulkInsertCards(boardId: string, cards: Card[]): Promise<boolean> {
  if (cards.length === 0) return true;
  const rows = cards.map((c) => ({
    id: c.id,
    board_id: boardId,
    col: c.col,
    text: c.text,
    author_id: c.authorId || null,
    author_name: c.authorName ?? null,
    votes: c.votes,
    created_at: new Date(c.createdAt).toISOString(),
  }));
  const { error } = await supabase.from('cards').insert(rows);
  if (error) console.error('bulkInsertCards failed', error);
  return !error;
}
