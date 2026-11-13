import { expect, type Page } from '@playwright/test';

export type DemoRole = 'Admin' | 'Manager' | 'Member' | 'Guest';

/** Fresh mock DB + signed-out session (realtime simulation off for determinism), then quick-login. */
export async function loginAs(page: Page, role: DemoRole) {
  await page.goto('/login');
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('taskflow.mock.config', JSON.stringify({ simulateRealtime: false }));
  });
  await page.reload();
  await page.getByRole('button', { name: role, exact: true }).click();
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
}
