import { addNote, expect, note, test } from './helpers';
import { CODE } from './fake-supabase';

test.describe('signing in', () => {
  test('the page shows the form when signed out', async ({ fake }) => {
    const page = await fake.person();
    await page.goto('/signin');
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  });

  test('a signed-in host goes to My boards, not a blank page', async ({ fake }) => {
    fake.addBoard();
    const page = await fake.person({ name: 'Maya Torres', host: true });
    await page.goto('/signin');
    await expect(page.getByRole('heading', { name: 'My boards' })).toBeVisible();
    await expect(page.getByText('Sprint 24 retro')).toBeVisible();
  });

  test('a signed-in host continues to the page they came for', async ({ fake }) => {
    const page = await fake.person({ name: 'Maya Torres', host: true });
    await page.goto(`/signin?next=${encodeURIComponent(`/join/${CODE}`)}`);
    await expect(page.getByRole('heading', { name: 'Join a retro' })).toBeVisible();
  });

  for (const next of ['//example.com', '/\\example.com', '/.//example.com', 'https://example.com', 'javascript:alert(1)', '/join/%', '//']) {
    test(`a signed-in host with a bad link (${next}) goes to My boards`, async ({ fake }) => {
      const page = await fake.person({ name: 'Maya Torres', host: true });
      for (const path of ['/signin', '/auth/callback']) {
        await page.goto(`${path}?next=${encodeURIComponent(next)}`);
        await expect(page.getByRole('heading', { name: 'My boards' })).toBeVisible();
        expect(new URL(page.url()).pathname).toBe('/');
      }
    });
  }
});

test.describe('joining', () => {
  test('an invite link asks for a name, then opens the board', async ({ fake }) => {
    fake.addCard(fake.addBoard(), { text: 'Shipped early' });
    const page = await fake.person();
    await page.goto(`/join/${CODE}`);
    await page.getByLabel('Your name').fill('Oliver Grant');
    await page.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(note(page, 'Shipped early')).toBeVisible();
  });

  test('a wrong code explains itself and keeps the name', async ({ fake }) => {
    const page = await fake.person();
    await page.goto('/join');
    await page.getByLabel('Your name').fill('Oliver Grant');
    await page.getByLabel('Room code').fill('WRONG-CODES');
    await page.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(page.getByText("We couldn't find a retro with that code")).toBeVisible();
    await expect(page.getByLabel('Your name')).toHaveValue('Oliver Grant');
  });

  test('a link to a deleted board says so', async ({ fake }) => {
    const page = await fake.person({ name: 'Oliver Grant' });
    await page.goto(`/r/${CODE}`);
    await expect(page.getByRole('heading', { name: "We couldn't find that retro" })).toBeVisible();
  });
});

test.describe('running a retro', () => {
  test('a host creates a retro and lands in the lobby', async ({ fake }) => {
    const page = await fake.person({ name: 'Maya Torres', host: true });
    await page.goto('/');
    await page.getByRole('button', { name: 'New retro' }).click();
    await expect(page.getByRole('button', { name: 'Start retro' })).toBeVisible();
    expect(fake.boards).toHaveLength(1);
  });

  test('the lobby opens the board for everyone when the host starts', async ({ fake }) => {
    const board = fake.addBoard({ started_at: null });
    const host = await fake.person({ name: 'Maya Torres', host: true });
    const guest = await fake.person({ name: 'Oliver Grant' });
    await host.goto(`/r/${CODE}`);
    await guest.goto(`/r/${CODE}`);
    await expect(host.getByText('2 people in the room')).toBeVisible();
    await expect(guest.getByText('Waiting for Maya Torres to start')).toBeVisible();
    await expect(guest.getByRole('button', { name: 'Start retro' })).toHaveCount(0);
    await host.getByRole('button', { name: 'Start retro' }).click();
    await expect(guest.getByText('Went well')).toBeVisible();
    await expect.poll(() => board.started_at).not.toBeNull();
  });

  test('notes and votes reach the other person, and are saved', async ({ fake }) => {
    fake.addBoard();
    const host = await fake.person({ name: 'Maya Torres', host: true });
    const guest = await fake.person({ name: 'Oliver Grant' });
    await host.goto(`/r/${CODE}`);
    await guest.goto(`/r/${CODE}`);
    await expect(host.locator('.topbar').getByText('OG', { exact: true })).toBeVisible();

    await addNote(host, 'Customer calls every Thursday');
    await expect(note(guest, 'Customer calls every Thursday')).toContainText('Maya Torres');
    await note(guest, 'Customer calls every Thursday').locator('.sticky-vote').click();
    await expect(note(host, 'Customer calls every Thursday').locator('.sticky-vote')).toContainText('1');

    await expect.poll(() => fake.cards.map((c) => [c.text, (c.votes as string[]).length]))
      .toEqual([['Customer calls every Thursday', 1]]);
    await guest.reload();
    await expect(note(guest, 'Customer calls every Thursday')).toBeVisible();
  });

  test('only your own notes can be edited or deleted', async ({ fake }) => {
    fake.addCard(fake.addBoard(), { text: 'From Priya' });
    const page = await fake.person({ name: 'Oliver Grant' });
    await page.goto(`/r/${CODE}`);
    await addNote(page, 'From Oliver');
    await expect(note(page, 'From Oliver').getByTitle('Delete')).toHaveCount(1);
    await expect(note(page, 'From Priya')).toBeVisible();
    await expect(note(page, 'From Priya').getByTitle('Delete')).toHaveCount(0);
  });

  test('a note that fails to save shows a warning', async ({ fake }) => {
    fake.addBoard();
    const page = await fake.person({ name: 'Oliver Grant' });
    await page.goto(`/r/${CODE}`);
    await expect(page.getByText('Went well')).toBeVisible();
    fake.failWrites = true;
    await addNote(page, 'Lost note');
    await expect(page.getByText("Your last change wasn't saved")).toBeVisible();
  });
});

test.describe('layout', () => {
  test('Sailboat notes do not cover the headings and hints', async ({ fake }) => {
    const board = fake.addBoard({ format: 'sailboat' });
    for (const col of ['destination', 'wind', 'shark', 'anchor']) {
      fake.addCard(board, { col, text: `First ${col} note, long enough to take up two lines` });
      fake.addCard(board, { col, text: `Second ${col} note` });
    }
    const page = await fake.person({ name: 'Oliver Grant' });
    for (const width of [1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/r/${CODE}`);
      await expect(page.locator('.sticky')).toHaveCount(8);
      const covered = await page.evaluate(() => {
        const notes = [...document.querySelectorAll('.sticky')].map((e) => e.getBoundingClientRect());
        const labels = [...document.querySelectorAll('[data-board-surface] .add-note-btn, [data-board-surface] section .tiny.muted')];
        return labels.filter((label) => {
          const l = label.getBoundingClientRect();
          return notes.some((n) => n.left < l.right && n.right > l.left && n.top < l.bottom && n.bottom > l.top);
        }).map((label) => label.textContent);
      });
      expect(covered, `covered at ${width}px`).toEqual([]);
    }
  });

  for (const path of ['/join', '/signin']) {
    test(`${path} fits on phones`, async ({ fake }) => {
      const page = await fake.person();
      for (const width of [320, 360, 390]) {
        await page.setViewportSize({ width, height: 740 });
        await page.goto(path);
        const form = page.locator('form');
        await expect(form).toBeVisible();
        const box = (await form.boundingBox())!;
        expect(box.x, `left edge at ${width}px`).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width, `right edge at ${width}px`).toBeLessThanOrEqual(width);
      }
    });
  }
});
