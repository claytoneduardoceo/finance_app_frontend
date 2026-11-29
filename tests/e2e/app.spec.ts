import { expect, test } from '@playwright/test'

test('shows email authentication before a session exists', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible()
  await expect(page.getByRole('group', { name: 'Tema visual' })).toHaveCount(0)
  await expect(page.getByLabel('Email')).toBeVisible()
  await expect(page.getByPlaceholder('voce@email.com')).toBeVisible()
  await expect(page.getByPlaceholder('Sua senha')).toBeVisible()
  await page.getByRole('button', { name: 'Mostrar senha' }).click()
  await expect(page.getByRole('textbox', { name: 'Senha' })).toHaveAttribute('type', 'text')
  await page.getByRole('button', { name: 'Criar conta' }).click()
  await expect(page.getByRole('heading', { name: 'Criar conta' })).toBeVisible()
  await expect(page.getByPlaceholder('Seu nome')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toBeVisible()
  await expect(page).toHaveTitle('Finances Evolution')
})
