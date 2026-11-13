import { expect, test, type Page } from '@playwright/test';
import { loginAs } from './helpers';

/** Project tab link (scoped: the sidebar also has a "Settings" link). */
const tab = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Project sections' }).getByRole('link', { name });

test('create a project, then manage its stages', async ({ page }) => {
  await loginAs(page, 'Member');
  await page.goto('/projects');
  await expect(page.getByRole('link', { name: 'Website Redesign' }).first()).toBeVisible();

  await page.getByRole('button', { name: 'New project' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Name').pressSequentially('Docs Hub');
  await expect(dialog.getByLabel('Key')).toHaveValue('DH'); // suggested from the name's initials
  await dialog.getByRole('button', { name: 'Create project' }).click();

  await expect(page.getByRole('heading', { name: 'Docs Hub' })).toBeVisible();
  await tab(page, 'Settings').click();
  const stages = page.getByRole('list', { name: 'Stages in board order' });
  await expect(stages.getByRole('listitem')).toHaveCount(4);

  await page.getByRole('button', { name: 'Add stage' }).click();
  await dialog.getByLabel('Name').fill('Blocked');
  await dialog.getByLabel('WIP limit').fill('2');
  await dialog.getByRole('button', { name: 'Add stage' }).click();
  await expect(stages.getByRole('listitem')).toHaveCount(5);
  await expect(stages.getByRole('listitem').last()).toContainText('WIP 2');

  // keyboard reorder: move "Blocked" up one slot
  await page.getByRole('button', { name: 'Reorder Blocked' }).focus();
  // dnd-kit's keyboard sensor needs a moment between key presses (as a real user has)
  for (const key of ['Space', 'ArrowUp', 'Space']) {
    await page.keyboard.press(key);
    await page.waitForTimeout(150);
  }
  await expect(stages.getByRole('listitem').nth(3)).toContainText('Blocked');
  // The UI updates optimistically; the in-page mock saves after its simulated latency, and a
  // reload would abort that request – wait until the new order is persisted first.
  await expect
    .poll(() =>
      page.evaluate(() => {
        const db = JSON.parse(localStorage.getItem('taskflow.mock.db') ?? '{}') as {
          stages?: { name: string; order: number; deletedAt: string | null }[];
        };
        return db.stages?.find((s) => s.name === 'Blocked' && !s.deletedAt)?.order;
      }),
    )
    .toBe(3);
  await page.reload();
  await expect(stages.getByRole('listitem').nth(3)).toContainText('Blocked');
});

test('deleting a stage with tasks asks where to move them', async ({ page }) => {
  await loginAs(page, 'Manager');
  await page.goto('/projects');
  await page.getByRole('link', { name: 'Mobile App v2' }).first().click();
  await tab(page, 'Settings').click();
  await page.getByRole('button', { name: 'Delete Code Review' }).click();
  const confirm = page.getByRole('alertdialog');
  await expect(confirm).toContainText('Choose where to move them');
  await confirm.getByRole('button', { name: 'Delete stage' }).click();
  await expect(page.getByRole('button', { name: 'Delete Code Review' })).toHaveCount(0);
  await expect(
    page.getByRole('list', { name: 'Stages in board order' }).getByRole('listitem'),
  ).toHaveCount(3);
});

test('members: add and remove a person', async ({ page }) => {
  await loginAs(page, 'Manager');
  await page.goto('/projects');
  await page.getByRole('link', { name: 'Website Redesign' }).first().click();
  await tab(page, 'Members').click();
  await page.getByRole('button', { name: 'Add member' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Person').click();
  await page.getByRole('option', { name: /Hana Suzuki/ }).click();
  await dialog.getByRole('button', { name: 'Add member' }).click();
  await expect(page.getByRole('cell', { name: /^Hana Suzuki/ })).toBeVisible();
  await page.getByRole('button', { name: 'Remove Hana Suzuki' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByRole('cell', { name: /^Hana Suzuki/ })).toHaveCount(0);
});

test('viewer sees projects read-only and favorites show in the sidebar', async ({ page }) => {
  await loginAs(page, 'Guest');
  await page.goto('/projects');
  await expect(page.getByRole('button', { name: 'New project' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Website Redesign' }).first().click();
  await expect(page.getByRole('button', { name: 'Project actions' })).toHaveCount(0);
  await tab(page, 'Settings').click();
  await expect(page.getByRole('button', { name: 'Add stage' })).toHaveCount(0);
  await expect(page.getByText('Danger zone')).toHaveCount(0);

  await page.getByRole('button', { name: 'Add Website Redesign to favorites' }).click();
  await expect(page.getByRole('list', { name: 'Favorite projects' })).toContainText(
    'Website Redesign',
  );
});
