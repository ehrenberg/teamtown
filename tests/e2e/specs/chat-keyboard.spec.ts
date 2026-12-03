import { expect, test, type Page } from '@playwright/test';
import { signIn } from './support/session.ts';

/** Audit docs/quality/2026-12-a11y-i18n-audit.md: B1 (message actions) and M5 (focus after closing the chat). */

const channels = (page: Page) => page.getByRole('region', { name: 'Channels' });
const chat = (page: Page) => page.getByRole('complementary', { name: 'Chat' });
const composer = (page: Page) => chat(page).getByRole('combobox', { name: /^Message to/ });

test('the message actions and the chat panel work with the keyboard alone', async ({ browser }) => {
  const page = (await signIn(browser, 'demo', 'demo')).page;
  const text = `Typed, not clicked ${String(Date.now())}`;

  const general = channels(page).getByRole('button', { name: /^#general/ });
  await general.focus();
  await page.keyboard.press('Enter');
  await composer(page).fill(text);
  await composer(page).press('Enter');

  // Tab from the message lands on its toolbar, which shows while it has the focus.
  const message = chat(page).getByRole('article').filter({ hasText: text }).first();
  const toolbar = message.getByRole('toolbar', { name: 'Message actions' });
  await message.focus();
  await page.keyboard.press('Tab');
  await expect(toolbar.getByRole('button', { name: 'React with 👍' })).toBeFocused();
  await expect(toolbar).toHaveCSS('opacity', '1');

  // Enter reacts; the arrow keys move along the toolbar.
  await page.keyboard.press('Enter');
  await expect(message.getByRole('button', { name: /^👍 from Demo User/ })).toBeVisible();
  await page.keyboard.press('End');
  await expect(toolbar.getByRole('button', { name: 'Delete message' })).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(toolbar.getByRole('button', { name: 'Edit message' })).toBeFocused();
  await page.keyboard.press('Enter');
  const editor = chat(page).getByRole('combobox', { name: 'Edit your message' });
  await expect(editor).toBeFocused();
  await editor.fill(`${text} (edited by keyboard)`);
  await editor.press('Enter');
  await expect(chat(page).getByRole('log')).toContainText(`${text} (edited by keyboard)`);

  // The toolbar is a single tab stop: after the reaction chip and one action, Tab leaves the message.
  await message.focus();
  await page.keyboard.press('Tab');
  await expect(message.getByRole('button', { name: /^👍 from Demo User/ })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(toolbar.getByRole('button', { name: 'React with 👍' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(toolbar.locator(':focus')).toHaveCount(0);

  // Escape closes the panel and the focus goes back to the channel that opened it.
  await composer(page).focus();
  await page.keyboard.press('Escape');
  await expect(chat(page)).toBeHidden();
  await expect(general).toBeFocused();

  await page.context().close();
});
