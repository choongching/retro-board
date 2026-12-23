import { expect, test } from '@playwright/test';
import { isRoomCode, makeRoomCode } from '../src/lib/roomCode';
import { safeNext } from '../src/lib/safeNext';
import { buildExport, parseAndValidate, stripAuthorsAndVotes } from '../src/lib/retroExport';
import { addTime, arm, begin, isExpired, pause, remaining, resume } from '../src/lib/timer';
import type { Card } from '../src/data';

const card: Card = { id: '1', col: 'well', text: 'Shipped early', authorId: 'a', votes: ['a', 'b'], createdAt: 1 };

test('room codes are valid, unique and easy to read aloud', () => {
  const codes = Array.from({ length: 500 }, makeRoomCode);
  expect(new Set(codes).size).toBe(500);
  for (const code of codes) {
    expect(isRoomCode(code)).toBe(true);
    expect(code).not.toMatch(/[ILO01]/);
  }
});

test('older short room codes still work, and nonsense does not', () => {
  expect(isRoomCode('ABC-1234')).toBe(true);
  for (const bad of ['', 'ABC1234', 'K7MPX4RTWH', 'K7MPX-4RTW', 'k7mpx-4rtwh']) expect(isRoomCode(bad)).toBe(false);
});

test('an exported retro can be imported again', () => {
  const file = buildExport({ code: 'ABC-1234', title: 'Sprint 24', format: 'classic', cards: [card], exportedBy: 'Maya' });
  const result = parseAndValidate(JSON.stringify(file));
  expect(result).toMatchObject({ ok: true, data: { title: 'Sprint 24', cards: [{ text: 'Shipped early' }] } });
});

test('importing rejects files that are not a retro', () => {
  for (const bad of ['not json', '[]', '{}', '{"schemaVersion":1,"title":"x","code":"y","format":"nope","cards":[]}']) {
    expect(parseAndValidate(bad).ok).toBe(false);
  }
});

test('imported notes lose their author id and votes', () => {
  const [stripped] = stripAuthorsAndVotes([card]);
  expect(stripped).toMatchObject({ text: 'Shipped early', authorId: '', votes: [] });
  expect(stripped.id).not.toBe(card.id);
});

test('the timer waits for Start, then pauses, resumes and extends', () => {
  const armed = arm(300_000);
  expect(remaining(armed, 999)).toBe(300_000);
  const running = begin(armed, 1_000);
  expect(remaining(running, 61_000)).toBe(240_000);
  const paused = pause(running, 61_000);
  expect(remaining(paused, 500_000)).toBe(240_000);
  const resumed = resume(paused, 500_000);
  expect(remaining(resumed, 510_000)).toBe(230_000);
  expect(remaining(addTime(resumed, 60_000, 510_000), 510_000)).toBe(290_000);
  expect(isExpired(resumed, 739_999)).toBe(false);
  expect(isExpired(resumed, 740_000)).toBe(true);
});

test('after signing in, only pages on this site are followed', () => {
  for (const good of ['/', '/join/K7MPX-4RTWH', '/r/ABC-1234?a=1&b=/x#top']) expect(safeNext(good)).toBe(good);
  for (const bad of [null, '', 'join', '//', '//example.com', '/\\example.com', '/\t/example.com', '/.//example.com', 'https://example.com', 'javascript:alert(1)', '/join/%']) {
    expect(safeNext(bad)).toBe('/');
  }
});
