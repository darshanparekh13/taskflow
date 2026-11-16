import { expect, test } from '@playwright/test';
import { loginAs } from './helpers';

test('dashboard shows KPIs and deadlines', async ({ page }) => {
  await loginAs(page, 'Member');
  await expect(page.getByText('My open tasks')).toBeVisible();
  await expect(page.getByText('Upcoming deadlines')).toBeVisible();
  await expect(page.getByRole('img', { name: /Done: \d+/ })).toBeVisible();
});

test('members see project reports only; managers also see workload & time', async ({ page }) => {
  await loginAs(page, 'Member');
  await page.goto('/reports');
  await expect(page.getByText('Burndown')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Workload & time' })).toHaveCount(0);

  await loginAs(page, 'Manager');
  await page.goto('/reports');
  await page.getByRole('button', { name: 'Workload & time' }).click();
  await expect(page).toHaveURL(/tab=team/);
  await expect(page.getByRole('img', { name: /Open tasks, estimated hours/ })).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'CSV' }).first().click();
  expect((await download).suggestedFilename()).toMatch(/^taskflow-workload-.*\.csv$/);
});

test('admin can reset demo data from Admin → System', async ({ page }) => {
  await loginAs(page, 'Admin');
  await page.goto('/admin/system');
  await expect(page.getByText('Mock (in-browser)')).toBeVisible();
  await page.getByRole('button', { name: 'Reset demo data' }).click();
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(page).toHaveURL(/\/login/);
});
