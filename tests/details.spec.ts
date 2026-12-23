import { addNote, expect, note, test } from './helpers';
import { CODE } from './fake-supabase';

test('renaming a board: Enter saves, Escape puts the old name back', async ({ fake }) => {
  const board = fake.addBoard();
  const host = await fake.person({ name: 'Maya Torres', host: true });
  const guest = await fake.person({ name: 'Oliver Grant' });
  await host.goto(`/r/${CODE}`);
  await guest.goto(`/r/${CODE}`);
  await expect(host.locator('.topbar').getByText('OG', { exact: true })).toBeVisible();
  const field = host.locator('.topbar input');

  await host.getByTitle('Click to rename').click();
  await expect(field).toHaveValue('Sprint 24 retro');
  await field.fill('Sprint 25 retro');
  await field.press('Enter');
  await expect(guest.getByText('Sprint 25 retro')).toBeVisible();
  await expect.poll(() => board.title).toBe('Sprint 25 retro');

  await host.getByTitle('Click to rename').click();
  await field.fill('Never mind');
  await field.press('Escape');
  await expect(host.getByTitle('Click to rename')).toHaveText('Sprint 25 retro');
  await host.getByTitle('Click to rename').click();
  await expect(field).toHaveValue('Sprint 25 retro');
  expect(board.title).toBe('Sprint 25 retro');
});

test('editing a note: saving reaches others, cancelling changes nothing', async ({ fake }) => {
  fake.addBoard();
  const page = await fake.person({ name: 'Oliver Grant' });
  const other = await fake.person({ name: 'Maya Torres' });
  await page.goto(`/r/${CODE}`);
  await other.goto(`/r/${CODE}`);
  await expect(page.locator('.topbar').getByText('MT', { exact: true })).toBeVisible();
  await addNote(page, 'First draft');
  const field = page.locator('.sticky textarea');

  await page.getByTitle('Edit', { exact: true }).click();
  await expect(field).toHaveValue('First draft');
  await field.fill('Second draft');
  await field.press('ControlOrMeta+Enter');
  await expect(note(other, 'Second draft')).toBeVisible();

  await page.getByTitle('Edit', { exact: true }).click();
  await expect(field).toHaveValue('Second draft');
  await field.fill('Never mind');
  await field.press('Escape');
  await expect(note(page, 'Second draft')).toBeVisible();
  await page.getByTitle('Edit', { exact: true }).click();
  await expect(field).toHaveValue('Second draft');
});

test('voting twice adds the vote, then removes it', async ({ fake }) => {
  fake.addCard(fake.addBoard(), { text: 'Shipped early' });
  const page = await fake.person({ name: 'Oliver Grant' });
  await page.goto(`/r/${CODE}`);
  const votes = () => (fake.cards[0].votes as string[]).length;
  await note(page, 'Shipped early').locator('.sticky-vote').click();
  await expect.poll(votes).toBe(1);
  await note(page, 'Shipped early').locator('.sticky-vote').click();
  await expect.poll(votes).toBe(0);
});

test('someone who joins late sees changes that were never saved', async ({ fake }) => {
  fake.addBoard();
  const host = await fake.person({ name: 'Maya Torres', host: true });
  await host.goto(`/r/${CODE}`);
  await expect(host.getByText('Went well')).toBeVisible();
  fake.failWrites = true;
  await addNote(host, 'Only in the room');
  const late = await fake.person({ name: 'Oliver Grant' });
  await late.goto(`/r/${CODE}`);
  await expect(note(late, 'Only in the room')).toBeVisible();
});

test('a host changes their display name, then signs out', async ({ fake }) => {
  fake.addBoard();
  const page = await fake.person({ name: 'Maya Torres', host: true });
  await page.goto('/');
  await expect(page.getByText('Sprint 24 retro')).toBeVisible();
  await page.getByTitle('Account menu').click();
  await expect(page.getByLabel('Display name')).toHaveValue('Maya Torres');
  await page.getByLabel('Display name').fill('Maya T');
  await page.getByLabel('Display name').press('Enter');
  await expect(page.getByTitle('Account menu')).toContainText('Maya T');
  await page.getByTitle('Account menu').click();
  await expect(page.getByLabel('Display name')).toHaveValue('Maya T');
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'My boards' })).toHaveCount(0);
  await expect(page.getByText('Sprint 24 retro')).toHaveCount(0);
});

test('recap shows an old retro, can retry, and reopens on the list', async ({ fake }) => {
  fake.addBoard();
  fake.addCard(fake.addBoard({ code: 'AAAAA-BBBBB', title: 'Sprint 23 retro' }), { text: 'From last time' });
  const page = await fake.person({ name: 'Maya Torres', host: true });
  await page.goto(`/r/${CODE}`);
  await page.getByTitle('Recap a previous session').click();
  fake.failCardReads = true;
  await page.getByRole('button', { name: /Sprint 23 retro/ }).click();
  await expect(page.getByText("Couldn't load this session.")).toBeVisible();
  fake.failCardReads = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('From last time')).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(page.getByText('Recap a previous session')).toBeVisible();
  await page.getByRole('button', { name: /Sprint 23 retro/ }).click();
  await expect(page.getByText('From last time')).toBeVisible();
  await page.getByTitle('Close (Esc)').click();
  await expect(page.getByTitle('Close (Esc)')).toHaveCount(0);
  await page.getByTitle('Recap a previous session').click();
  await expect(page.getByText('A read-only snapshot.')).toBeVisible();
});

test.describe('icebreaker', () => {
  for (const ending of ['posting an answer', 'Maybe later']) {
    test(`a quiet person is asked once: ${ending}`, async ({ fake }) => {
      const board = fake.addBoard();
      for (let i = 0; i < 5; i++) fake.addCard(board, { text: `Note ${i}` });
      const page = await fake.person({ name: 'Oliver Grant' });
      // Move the date by hand and check it often. Playwright's fake clock also
      // stops the dialog's closing animation from finishing.
      await page.addInitScript(() => {
        const w = window as unknown as { skipped: number };
        w.skipped = 0;
        const now = Date.now;
        Date.now = () => now() + w.skipped;
        const every = window.setInterval.bind(window);
        window.setInterval = ((run: () => void, ms?: number) =>
          every(run, ms === 15_000 ? 100 : ms)) as typeof window.setInterval;
      });
      const skip = async (seconds: number) => {
        await page.evaluate((ms) => { (window as unknown as { skipped: number }).skipped += ms; }, seconds * 1000);
        await page.waitForTimeout(400);
      };
      await page.goto(`/r/${CODE}`);
      for (const name of ['Maya Torres', 'Priya Mori', 'Sam Lee']) {
        await (await fake.person({ name })).goto(`/r/${CODE}`);
      }
      await expect(page.locator('.topbar').getByText('SL', { exact: true })).toBeVisible();
      const answer = page.getByPlaceholder('Type a sentence or two...');

      await skip(150);
      await expect(answer).toHaveCount(0);
      await skip(50);
      await expect(answer).toBeVisible();
      if (ending === 'Maybe later') {
        await page.getByRole('button', { name: 'Maybe later' }).click();
      } else {
        await expect(page.getByLabel('Post to:')).toHaveValue('well');
        await answer.fill('Glad we paired up');
        await page.getByRole('button', { name: 'Drop it in' }).click();
        await expect(note(page, 'Glad we paired up')).toBeVisible();
      }
      await expect(answer).toHaveCount(0);
      await skip(300);
      await expect(answer).toHaveCount(0);
    });
  }
});

test('a failed sign-in link says why', async ({ fake }) => {
  const page = await fake.person();
  await page.goto('/auth/callback?error=access_denied&error_description=Email+link+has+expired');
  await expect(page.getByText('Sign-in failed')).toBeVisible();
  await expect(page.getByText('Email link has expired')).toBeVisible();
  await page.goto('/auth/callback');
  await expect(page.getByText('No code in callback URL.')).toBeVisible();
});

test('the landing page cursors fly off screen when it opens', async ({ fake }) => {
  const page = await fake.person();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const cursors = page.locator('.landing-cursor');
  await expect(cursors).toHaveCount(5);
  await page.getByRole('button', { name: 'Open JomRetro' }).click();
  const offScreen = () => cursors.evaluateAll((all) => (all as HTMLElement[]).filter((c) =>
    [c.style.left, c.style.top].some((v) => v === '-18%' || v === '118%')).length);
  await expect.poll(offScreen).toBe(5);
  // They stay away: none starts wandering again.
  await page.waitForTimeout(2500);
  expect(await offScreen()).toBe(5);
});
