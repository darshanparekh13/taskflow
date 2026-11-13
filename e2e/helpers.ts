import { expect, type Page } from '@playwright/test';

export type DemoRole = 'Admin' | 'Manager' | 'Member' | 'Guest';

/** Fresh mock DB + signed-out session, then quick-login as a demo user. */
export async function loginAs(page: Page, role: DemoRole) {
  await page.goto('/login');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole('button', { name: role, exact: true }).click();
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
}
