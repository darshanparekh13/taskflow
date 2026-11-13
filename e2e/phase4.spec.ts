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

test('post a status update: header health changes, react and comment', async ({ page }) => {
  await loginAs(page, 'Manager');
  await openTab(page, 'Mobile App v2', 'Status updates');
  await expect(page.locator('header').getByText('On track')).toBeVisible();

  await page.getByRole('button', { name: 'New update' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('radio', { name: /Off track/ }).click();
  await dialog.getByLabel('Title').fill('Release slips a week');
  await dialog
    .getByRole('textbox', { name: 'Summary' })
    .fill('App Store review **rejected** the build.');
  await dialog.getByLabel('Blockers').fill('Apple review\nCrash on iOS 17');
  await dialog.getByRole('button', { name: 'Post update' }).click();

  const card = page.getByRole('list', { name: 'Status updates' }).getByRole('listitem').first();
  await expect(card).toContainText('Release slips a week');
  await expect(card).toContainText('Crash on iOS 17');
  await expect(page.locator('header').getByText('Off track').first()).toBeVisible();

  await card.getByRole('button', { name: 'Add reaction' }).click();
  await page.getByRole('button', { name: 'React with 🚀' }).click();
  await expect(card.getByRole('button', { name: /🚀 1 reaction, including you/ })).toBeVisible();

  await card.getByRole('button', { name: /comment/ }).click();
  await card.getByLabel('Comment on this update').fill('Escalating with Apple');
  await card.getByRole('button', { name: 'Send' }).click();
  await expect(card.getByRole('list', { name: 'Update comments' })).toContainText(
    'Escalating with Apple',
  );
});

test('notifications: bell badge, open item, mark all read, preferences', async ({ page }) => {
  await loginAs(page, 'Member');
  const bell = page.getByRole('button', { name: /^Notifications, \d+ unread$/ });
  await expect(bell).toBeVisible();
  await bell.click();
  await expect(
    page.getByRole('list', { name: 'Latest notifications' }).getByRole('listitem').first(),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Mark all read' }).click();
  await expect(page.getByRole('button', { name: 'Notifications', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');

  await page.goto('/notifications');
  await page.getByRole('button', { name: 'Unread' }).click();
  await expect(page.getByText('No unread notifications')).toBeVisible();
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await page
    .getByRole('list', { name: 'Notifications' })
    .getByRole('listitem')
    .first()
    .getByRole('button')
    .first()
    .click();
  await expect(page).toHaveURL(/\/projects\//);

  await page.goto('/settings/notifications');
  await page.getByRole('switch', { name: 'Due soon – Email' }).click();
  await page.getByRole('button', { name: 'Save preferences' }).click();
  await expect(page.getByText('Preferences saved')).toBeVisible();
});

test('activity tab filters and renders change diffs', async ({ page }) => {
  await loginAs(page, 'Manager');
  await openTab(page, 'Website Redesign', 'Activity');
  const feed = page.getByRole('list', { name: 'Activity' });
  await expect(feed.getByRole('listitem').first()).toBeVisible();
  await page.getByRole('combobox', { name: 'Actions' }).click();
  await page.getByRole('option', { name: 'Moved' }).click();
  await expect(page).toHaveURL(/action=MOVED/);
  await expect(feed.getByRole('listitem').first()).toContainText('moved');
  await expect(feed.getByRole('listitem').first()).toContainText('stage:');
});

test('Ctrl+K command palette searches and navigates', async ({ page }) => {
  await loginAs(page, 'Member');
  await page.keyboard.press('Control+k');
  const palette = page.getByRole('dialog');
  await palette.getByPlaceholder('Search projects, tasks, people…').fill('Website');
  await expect(palette.getByRole('option', { name: /Website Redesign/ })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Website Redesign' })).toBeVisible();
});
