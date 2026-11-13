import { expect, test } from '@playwright/test';
import { loginAs } from './helpers';

test('redirects to login and back to the requested page', async ({ page }) => {
  await page.goto('/team');
  await expect(page).toHaveURL(/\/login\?redirect=%2Fteam/);
  await page.getByLabel('Email').fill('member@taskflow.test');
  await page.getByLabel('Password').fill('Password123!');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Team' })).toBeVisible();
});

test('shows a server error for wrong credentials', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill('member@taskflow.test');
  await page.getByLabel('Password').fill('wrong-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('alert')).toContainText('Invalid email or password');
});

test('role-based menu and admin guard', async ({ page }) => {
  await loginAs(page, 'Admin');
  await expect(page.getByRole('link', { name: 'Admin' })).toBeVisible();
  await page.getByRole('link', { name: 'Admin' }).click();
  await expect(page.getByRole('heading', { name: 'Users' })).toBeVisible();
  await expect(page.getByRole('cell', { name: /^Priya Shah/ })).toBeVisible();

  await loginAs(page, 'Member');
  await expect(page.getByRole('link', { name: 'Admin' })).toHaveCount(0);
  await page.goto('/admin/users');
  await expect(page.getByText("You don't have access to this page")).toBeVisible();
});

test('manager sees roles read-only; sign out ends the session', async ({ page }) => {
  await loginAs(page, 'Manager');
  await page.getByRole('link', { name: 'Admin' }).click();
  await expect(page).toHaveURL(/\/admin\/roles/);
  await expect(page.getByRole('button', { name: 'Save permissions' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.goto('/team');
  await expect(page).toHaveURL(/\/login/);
});
