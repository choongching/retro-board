import { test as base } from '@playwright/test';
import type { Page } from '@playwright/test';
import { FakeSupabase } from './fake-supabase';

export { expect } from '@playwright/test';

export const test = base.extend<{ fake: FakeSupabase }>({
  fake: async ({ browser }, provide) => {
    await provide(new FakeSupabase(browser));
  },
});

export const note = (page: Page, text: string) => page.locator('.sticky', { hasText: text });

export async function addNote(page: Page, text: string) {
  await page.getByRole('button', { name: 'Add a new note to this column' }).first().click();
  await page.locator('.composer textarea').fill(text);
  await page.keyboard.press('ControlOrMeta+Enter');
}
