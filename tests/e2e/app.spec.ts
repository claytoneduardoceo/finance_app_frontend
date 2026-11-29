import { expect, test } from '@playwright/test'

test('shows email authentication before a session exists', async ({ page }) => {
  await page.goto('/')

  await expect(
    page.getByRole('heading', { name: 'Organize suas finanças com clareza.' }),
  ).toBeVisible()
  await expect(page.getByLabel('Email')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toBeVisible()
  await expect(page).toHaveTitle('Finances Evolution')
})
