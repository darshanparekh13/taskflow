import { expect, test } from '@playwright/test';
import { loginAs } from './helpers';

test('admin creates, edits and deletes a user by typing into the dialog', async ({ page }) => {
  await loginAs(page, 'Admin');
  await page.goto('/admin/users');
  await page.getByRole('button', { name: 'Add user' }).click();

  const dialog = page.getByRole('dialog');
  // Typed key by key: regression for the form resetting on the first keystroke.
  await dialog.getByLabel('Name').pressSequentially('Riley Quinn');
  await dialog.getByLabel('Email').pressSequentially('riley.quinn@taskflow.test');
  await dialog.getByLabel('Job title').pressSequentially('Support Engineer');
  await expect(dialog.getByLabel('Name')).toHaveValue('Riley Quinn');
  await dialog.getByRole('button', { name: 'Add user' }).click();

  await expect(page.getByText('User created')).toBeVisible();
  await page.getByLabel('Search people').fill('riley');
  await expect(page).toHaveURL(/q=riley/); // search is debounced; let it settle before using the row
  const row = page.getByRole('row', { name: /Riley Quinn/ });
  await expect(row).toBeVisible();
  await expect(row).toContainText('Support Engineer'); // saved by the server

  await row.getByRole('button', { name: 'Actions for Riley Quinn' }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  await expect(dialog.getByLabel('Job title')).toHaveValue('Support Engineer'); // form prefilled
  // fill (not caret + type): Radix's open-focus can land late and select text under the caret
  await dialog.getByLabel('Job title').fill('Support Engineer II');
  await expect(dialog.getByLabel('Job title')).toHaveValue('Support Engineer II');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(row.getByText('Support Engineer II')).toBeVisible();

  await row.getByRole('button', { name: 'Actions for Riley Quinn' }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await page.getByRole('button', { name: 'Delete user' }).click();
  await expect(row).toHaveCount(0);
});

test('shows a field error when the email is already taken', async ({ page }) => {
  await loginAs(page, 'Admin');
  await page.goto('/admin/users');
  await page.getByRole('button', { name: 'Add user' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Name').fill('Dup');
  await dialog.getByLabel('Email').fill('manager@taskflow.test');
  await dialog.getByRole('button', { name: 'Add user' }).click();
  await expect(dialog.getByText('Email already in use')).toBeVisible();
});
