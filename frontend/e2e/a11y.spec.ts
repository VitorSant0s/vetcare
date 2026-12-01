import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

async function semViolacoesGraves(page: Page) {
  const resultado = await new AxeBuilder({ page }).withTags(WCAG).analyze()
  const graves = resultado.violations.filter((violacao) =>
    ['critical', 'serious'].includes(violacao.impact ?? ''),
  )
  expect(graves, JSON.stringify(graves, null, 2)).toEqual([])
}

const admin = {
  id: 1,
  nome: 'Administrador',
  email: 'admin@vetcare.com',
  perfil: 'ADMINISTRADOR',
  perfilDescricao: 'Administrador',
  ativo: true,
  criadoEm: '2026-01-01T00:00:00Z',
}

test('login interno sem violações graves de acessibilidade', async ({ page }) => {
  await page.goto('/login')
  await expect(page.getByRole('heading', { name: /acesse a clínica/i })).toBeVisible()
  await semViolacoesGraves(page)
})

test('login do cliente sem violações graves de acessibilidade', async ({ page }) => {
  await page.goto('/cliente/login')
  await expect(page.getByRole('heading', { name: /portal do cliente/i })).toBeVisible()
  await semViolacoesGraves(page)
})

test('login da recepção sem violações graves de acessibilidade', async ({ page }) => {
  await page.goto('/recepcao/login')
  await expect(page.getByRole('heading', { name: /recepção da clínica/i })).toBeVisible()
  await semViolacoesGraves(page)
})

test('login do veterinário sem violações graves de acessibilidade', async ({ page }) => {
  await page.goto('/veterinario/login')
  await expect(page.getByRole('heading', { name: /portal do veterinário/i })).toBeVisible()
  await semViolacoesGraves(page)
})

test('política de privacidade sem violações graves de acessibilidade', async ({ page }) => {
  await page.goto('/privacidade')
  await expect(page.getByRole('heading', { name: /política de privacidade e lgpd/i })).toBeVisible()
  await semViolacoesGraves(page)
})

test('modal de usuário prende o foco, fecha com Escape e passa no axe', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vetcare.token', 'token-de-teste'))
  // Qualquer chamada não mockada cairia na API real com um token inválido,
  // receberia 401 e o interceptor redirecionaria para o login no meio do teste.
  await page.route('**/api/**', (route) => route.fulfill({ json: {} }))
  await page.route('**/api/alertas/nao-lidos/contagem', (route) =>
    route.fulfill({ json: { naoLidos: 0 } }),
  )
  await page.route('**/api/alertas**', (route) => route.fulfill({ json: [] }))
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: admin }))
  await page.route('**/api/usuarios**', (route) =>
    route.fulfill({
      json: { content: [], page: 0, size: 10, totalElements: 0, totalPages: 0 },
    }),
  )

  await page.goto('/usuarios')
  await page.getByRole('button', { name: /novo usuário/i }).click()

  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect
    .poll(() =>
      page.evaluate(() => {
        const elemento = document.querySelector('[role="dialog"]')
        return !!elemento && elemento.contains(document.activeElement)
      }),
    )
    .toBe(true)

  await semViolacoesGraves(page)

  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('button', { name: /novo usuário/i })).toBeFocused()
})
