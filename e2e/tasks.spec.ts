import { expect, test, type Page } from '@playwright/test';
import { loginAs } from './helpers';

const openProject = async (page: Page, name: string, tab: string) => {
  await page.goto('/projects');
  await page.getByRole('link', { name }).first().click();
  await page
    .getByRole('navigation', { name: 'Project sections' })
    .getByRole('link', { name: tab })
    .click();
};

const column = (page: Page, stage: string) => page.getByRole('region', { name: `${stage} column` });

test('drag a task across stages; moving into Done sets completedAt', async ({ page }) => {
  await loginAs(page, 'Manager');
  await openProject(page, 'Mobile App v2', 'Board');
  const card = column(page, 'To Do').getByRole('listitem').first();
  const label = (await card.getByRole('button').getAttribute('aria-label'))!;
  const key = label.split(' ')[0]!;

  const from = await card.boundingBox();
  const to = await column(page, 'Done').getByRole('list').boundingBox();
  await page.mouse.move(from!.x + 40, from!.y + 20);
  await page.mouse.down();
  await page.mouse.move(from!.x + 60, from!.y + 30, { steps: 5 });
  await page.mouse.move(to!.x + 60, to!.y + to!.height - 10, { steps: 20 });
  await page.mouse.up();

  const moved = column(page, 'Done').getByRole('button', { name: new RegExp(`^${key} `) });
  await expect(moved).toBeVisible();
  await moved.click();
  const drawer = page.getByRole('dialog');
  await expect(drawer.getByText('Completed', { exact: true })).toBeVisible();
  await expect(drawer.getByLabel('Stage')).toContainText('Done');
});

test('create a task, then add a subtask and a comment with a mention', async ({ page }) => {
  await loginAs(page, 'Member');
  await openProject(page, 'Website Redesign', 'Board');
  await page.getByRole('button', { name: 'New task' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Title').fill('Write release notes');
  await dialog.getByRole('button', { name: 'Create task' }).click();

  const drawer = page.getByRole('dialog');
  await expect(drawer.getByLabel('Task title')).toHaveValue('Write release notes');
  await expect(drawer.getByText('WEB-23')).toBeVisible();

  await drawer.getByRole('tab', { name: /Subtasks/ }).click();
  await drawer.getByLabel('New subtask').fill('Draft changelog');
  await drawer.getByRole('button', { name: 'Add', exact: true }).click();
  await drawer.getByRole('checkbox', { name: /Draft changelog/ }).click();
  await expect(drawer.getByRole('tab', { name: /Subtasks/ })).toContainText('1/1');

  await drawer.getByRole('tab', { name: /Comments/ }).click();
  const box = drawer.getByRole('combobox', { name: 'New comment' });
  await box.pressSequentially('Thanks @Ais');
  await page.getByRole('option', { name: /Aisha Okafor/ }).click();
  await box.pressSequentially('can you review?');
  await drawer.getByRole('button', { name: 'Comment', exact: true }).click();
  await expect(drawer.getByRole('list', { name: 'Comments' })).toContainText(
    'Thanks @Aisha Okafor can you review?',
  );
});

test('list view: bulk set priority', async ({ page }) => {
  await loginAs(page, 'Manager');
  await openProject(page, 'Website Redesign', 'List');
  await page.getByRole('checkbox', { name: 'Select WEB-1', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Select WEB-2', exact: true }).click();
  const bar = page.getByRole('toolbar', { name: 'Bulk actions' });
  await expect(bar).toContainText('2 selected');
  await bar.getByRole('combobox', { name: 'Priority…' }).click();
  await page.getByRole('option', { name: 'Urgent' }).click();
  await expect(page.getByText('2 tasks updated')).toBeVisible();
  await expect(
    page.getByRole('combobox', { name: 'Priority of WEB-1', exact: true }),
  ).toContainText('Urgent');
});

test('viewer can open tasks read-only; My Tasks groups by due date', async ({ page }) => {
  await loginAs(page, 'Guest');
  await openProject(page, 'Website Redesign', 'Board');
  await expect(page.getByRole('button', { name: 'New task' })).toHaveCount(0);
  await column(page, 'To Do').getByRole('listitem').first().getByRole('button').click();
  const drawer = page.getByRole('dialog');
  await expect(drawer.getByText('You have view-only access to this project.')).toBeVisible();
  await expect(drawer.getByLabel('Stage')).toBeDisabled();

  await loginAs(page, 'Member');
  await page.getByRole('link', { name: 'My Tasks' }).click();
  await expect(page.getByRole('heading', { name: 'My Tasks' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2 }).first()).toBeVisible();
});
