import { expect, test } from '@playwright/test'

test('opens the Finances Evolution welcome page', async ({ page }) => {
  await page.route('**/rest/v1/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/openapi+json',
      body: '{}',
    }),
  )

  await page.goto('/')

  await expect(
    page.getByRole('heading', { name: 'Sua vida financeira, em evolução.' }),
  ).toBeVisible()
  await expect(page.getByRole('status')).toContainText('Conectado')
  await expect(page).toHaveTitle('Finances Evolution')
})
