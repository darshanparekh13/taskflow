import { expect, test } from '@playwright/test';
import { loginAs } from './helpers';

test('send a chat message, react, reply, edit and delete it', async ({ page }) => {
  await loginAs(page, 'Member');
  await page.getByRole('link', { name: /^Messages/ }).click();
  await page
    .getByRole('navigation', { name: 'Conversations' })
    .getByRole('link', { name: 'Engineering' })
    .click();
  const log = page.getByRole('log', { name: 'Messages' });
  await expect(log).toBeVisible();

  const box = page.getByRole('combobox', { name: 'Message #Engineering' });
  await box.fill('Hello from the E2E suite');
  await box.press('Enter');
  const mine = log.getByText('Hello from the E2E suite');
  await expect(mine).toBeVisible();
  await expect(box).toHaveValue('');

  // the reply quotes this text too, so exclude it
  const row = log
    .getByRole('article')
    .filter({ hasText: 'Hello from the E2E suite' })
    .filter({ hasNotText: 'A threaded reply' });
  await row.hover();
  await row.getByRole('button', { name: 'React with 👍' }).click();
  await expect(row.getByRole('button', { name: /👍 1 reaction, including you/ })).toBeVisible();

  await row.hover();
  await row.getByRole('button', { name: 'Reply' }).click();
  await expect(page.getByText(/Replying to/)).toBeVisible();
  await box.fill('A threaded reply');
  await box.press('Enter');
  await expect(log.getByText('A threaded reply')).toBeVisible();

  await row.hover();
  await row.getByRole('button', { name: 'Edit message' }).click();
  await log.getByRole('textbox', { name: 'Edit message' }).fill('Hello, edited');
  await log.getByRole('textbox', { name: 'Edit message' }).press('Enter');
  const edited = log
    .getByRole('article')
    .filter({ hasText: 'Hello, edited' })
    .filter({ hasNotText: 'A threaded reply' });
  await expect(edited).toBeVisible();
  await expect(edited.getByText('(edited)')).toBeVisible();

  await edited.hover();
  await edited.getByRole('button', { name: 'Delete message' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await expect(log.getByText('This message was deleted.')).toBeVisible();
});

test('start a direct message; project chat tab shows the project channel', async ({ page }) => {
  await loginAs(page, 'Member');
  await page.goto('/messages');
  await page.getByRole('button', { name: 'New conversation' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Person').click();
  await page.getByRole('option', { name: /Noah Becker/ }).click();
  await dialog.getByRole('button', { name: 'Open conversation' }).click();
  await expect(page.getByRole('heading', { name: 'Noah Becker' })).toBeVisible();
  await page.getByRole('combobox', { name: 'Message Noah Becker' }).fill('Hi Noah 👋');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByRole('log', { name: 'Messages' }).getByText('Hi Noah 👋')).toBeVisible();

  await page.goto('/projects');
  await page.getByRole('link', { name: 'Website Redesign' }).first().click();
  await page
    .getByRole('navigation', { name: 'Project sections' })
    .getByRole('link', { name: 'Chat' })
    .click();
  await expect(page.getByRole('region', { name: 'Conversation: Website Redesign' })).toBeVisible();
});

test('guests read messages but cannot send', async ({ page }) => {
  await loginAs(page, 'Guest');
  await page.goto('/messages');
  await page
    .getByRole('navigation', { name: 'Conversations' })
    .getByRole('link', { name: 'Priya Shah' })
    .click();
  await expect(page.getByRole('log', { name: 'Messages' })).toBeVisible();
  await expect(page.getByText('You have read-only access to messages.')).toBeVisible();
});
