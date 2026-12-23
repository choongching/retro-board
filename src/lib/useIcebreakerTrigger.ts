import { useEffect, useState } from 'react';
import type { Card } from '../data';

const MIN_DURATION_MS = 3 * 60 * 1000;
const MIN_OTHER_PARTICIPANTS = 3;
const MIN_OTHER_CARDS = 5;
const TICK_INTERVAL_MS = 15 * 1000;

export function useIcebreakerTrigger({
  cards,
  participants,
  profileId,
  myJoinedAt,
  startedAt,
}: {
  cards: Card[];
  participants: Array<{ id: string }>;
  profileId: string;
  myJoinedAt: number | undefined;
  startedAt?: number | null;
}): { shouldOpen: boolean; dismiss: () => void } {
  // Opens at most once: waiting, then open, then done.
  const [status, setStatus] = useState<'waiting' | 'open' | 'done'>('waiting');

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), TICK_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, []);

  const myCards = cards.filter((c) => c.authorId === profileId).length;

  if (status === 'waiting' && myJoinedAt) {
    // Clock starts from whichever is later: when I joined, or when the retro started.
    // Keeps the icebreaker from firing for someone who waited in the lobby for a while.
    const dwellMs = now - Math.max(myJoinedAt, startedAt ?? 0);
    const otherParticipants = participants.filter((p) => p.id !== profileId).length;
    const otherCards = cards.length - myCards;
    if (
      dwellMs >= MIN_DURATION_MS
      && otherParticipants >= MIN_OTHER_PARTICIPANTS
      && otherCards >= MIN_OTHER_CARDS
      && myCards === 0
    ) setStatus('open');
  }

  // If the participant posts a card (via any path) while the modal is open, close it.
  if (status === 'open' && myCards > 0) setStatus('done');

  return { shouldOpen: status === 'open', dismiss: () => setStatus('done') };
}
