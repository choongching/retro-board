// No I, L, O, 0 or 1: they're easy to misread when a code is said or typed.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

// The code is what grants access to a board, so it has to be hard to guess.
// 10 characters from 31 is about 800 trillion combinations.
export function makeRoomCode(): string {
  let out = '';
  while (out.length < 10) {
    for (const byte of crypto.getRandomValues(new Uint8Array(16))) {
      // Skip bytes past the last full multiple, so every character is equally likely.
      if (byte < 248 && out.length < 10) out += ALPHABET[byte % 31];
    }
  }
  return `${out.slice(0, 5)}-${out.slice(5)}`;
}

// Boards made before December 2026 have shorter codes, like ABC-1234.
export function isRoomCode(code: string): boolean {
  return /^([A-Z]{3}-\d{4}|[A-Z2-9]{5}-[A-Z2-9]{5})$/.test(code);
}
