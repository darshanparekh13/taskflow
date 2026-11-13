import { expect, test, type Page } from '@playwright/test';
import { loginAs } from './helpers';

const openTab = async (page: Page, project: string, tab: string) => {
  await page.goto('/projects');
  await page.getByRole('link', { name: project }).first().click();
  await page
    .getByRole('navigation', { name: 'Project sections' })
    .getByRole('link', { name: tab })
    .click();
};

test('start and stop a timer; the entry shows on the timesheet', async ({ page }) => {
  await loginAs(page, 'Member');
  await openTab(page, 'Website Redesign', 'Board');
  await page
    .getByRole('region', { name: 'In Progress column' })
    .getByRole('listitem')
    .first()
    .getByRole('button')
    .click();
  const drawer = page.getByRole('dialog');
  const key = (await drawer.locator('header .font-mono').first().textContent())!.trim();
  await drawer.getByRole('tab', { name: /Time/ }).click();
  await drawer.getByRole('button', { name: 'Start timer' }).click();
  await expect(drawer.getByRole('button', { name: /^Stop/ })).toBeVisible();
  await page.keyboard.press('Escape'); // the modal drawer hides the top bar from assistive tech

  const indicator = page.getByRole('status', { name: new RegExp(`Timer running on ${key}`) });
  await expect(indicator).toBeVisible();
  await page.reload(); // server-side timer survives a refresh
  await expect(indicator).toBeVisible();
  await page.getByRole('button', { name: 'Stop timer' }).click();
  await expect(page.getByText('Time logged')).toBeVisible();
  await expect(indicator).toHaveCount(0);

  await page.goto('/time');
  await expect(page.getByRole('table')).toContainText(key);
  await expect(page.getByRole('list', { name: 'Time entries' })).toContainText(key);
});

test('log time manually and toggle billable', async ({ page }) => {
  await loginAs(page, 'Member');
  await page.goto('/time');
  await page.getByRole('button', { name: 'Log time' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('combobox').first().click();
  await page.getByRole('option', { name: 'Website Redesign' }).click();
  await dialog.getByRole('combobox').nth(1).click();
  await page.getByRole('option', { name: /^WEB-1 / }).click();
  await dialog.getByLabel('Hours').fill('2');
  await dialog.getByLabel('Minutes').fill('30');
  await dialog.getByLabel('Description').fill('Lighthouse audit');
  await dialog.getByRole('button', { name: 'Log time' }).click();
  const list = page.getByRole('list', { name: 'Time entries' });
  const row = list.getByRole('listitem').filter({ hasText: 'Lighthouse audit' });
  await expect(row).toContainText('2h 30m');
  const billable = row.getByRole('switch');
  await expect(billable).toHaveAttribute('aria-checked', 'true');
  await billable.click();
  await expect(billable).toHaveAttribute('aria-checked', 'false');
});

test('project files: upload, preview, rename, delete; oversized files are rejected', async ({
  page,
}) => {
  await loginAs(page, 'Member');
  await openTab(page, 'Website Redesign', 'Files');
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({
      name: 'release-notes.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Release 2.0 notes'),
    });
  const files = page.getByRole('list', { name: 'Files' });
  await expect(files).toContainText('release-notes.txt');

  await files.getByRole('button', { name: 'release-notes.txt' }).first().click();
  const preview = page.getByRole('dialog');
  await expect(preview.locator('pre')).toHaveText('Release 2.0 notes');
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Actions for release-notes.txt' }).click();
  await page.getByRole('menuitem', { name: 'Rename' }).click();
  await page.getByRole('dialog').getByLabel('File name').fill('Release notes 2.0.txt');
  await page.getByRole('dialog').getByRole('button', { name: 'Rename' }).click();
  await expect(files).toContainText('Release notes 2.0.txt');

  await page.getByRole('button', { name: 'Actions for Release notes 2.0.txt' }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await expect(files).not.toContainText('Release notes 2.0.txt');

  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({
      name: 'huge.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.alloc(25 * 1024 * 1024 + 1),
    });
  await expect(page.getByText(/huge\.pdf: Files must be 25 MB or smaller/)).toBeVisible();
});

test('send a chat message with an attachment', async ({ page }) => {
  await loginAs(page, 'Member');
  await page.goto('/messages');
  await page
    .getByRole('navigation', { name: 'Conversations' })
    .getByRole('link', { name: 'Engineering' })
    .click();
  await page
    .locator('input[type=file]')
    .setInputFiles({
      name: 'diagram.svg',
      mimeType: 'image/svg+xml',
      buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>'),
    });
  await expect(page.getByRole('list', { name: 'Attachments to send' })).toContainText(
    'diagram.svg',
  );
  await page.getByRole('combobox', { name: 'Message #Engineering' }).fill('Latest diagram');
  await page.getByRole('button', { name: 'Send message' }).click();
  const msg = page
    .getByRole('log', { name: 'Messages' })
    .getByRole('article')
    .filter({ hasText: 'Latest diagram' });
  await expect(msg.getByRole('img', { name: 'diagram.svg' })).toBeVisible();
});
