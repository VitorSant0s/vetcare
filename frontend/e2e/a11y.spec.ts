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

const vet = {
  ...admin,
  id: 2,
  nome: 'Dra. Camila',
  email: 'camila@vetcare.com',
  perfil: 'VETERINARIO',
  perfilDescricao: 'Veterinário',
  crmv: 'CRMV-BA 12345',
  especialidade: 'Clínica de pequenos animais',
}

test('horários e semana do veterinário sem violações graves de acessibilidade', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vetcare.token', 'token-de-teste'))
  await page.route('**/api/**', (route) => route.fulfill({ json: {} }))
  await page.route('**/api/alertas/nao-lidos/contagem', (route) =>
    route.fulfill({ json: { naoLidos: 0 } }),
  )
  await page.route('**/api/alertas**', (route) => route.fulfill({ json: [] }))
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: vet }))
  await page.route('**/api/veterinarios/2/horarios', (route) =>
    route.fulfill({
      json: {
        veterinarioId: 2,
        veterinarioNome: 'Dra. Camila',
        usaPadrao: true,
        janelas: [],
      },
    }),
  )
  await page.route('**/api/consultas**', (route) => route.fulfill({ json: [] }))
  await page.route('**/api/veterinarios/2/pagamento', (route) =>
    route.fulfill({
      json: {
        veterinarioId: 2,
        veterinarioNome: 'Dra. Camila',
        configurado: true,
        metodos: ['PIX', 'DINHEIRO'],
        pixAtivo: true,
        pixChave: 'camila@teste.com',
        pixNome: 'Dra. Camila',
        pixCidade: 'Salvador',
      },
    }),
  )

  await page.goto('/veterinario/horarios')
  await expect(page.getByRole('heading', { name: /meus horários/i })).toBeVisible()
  await semViolacoesGraves(page)

  await page.goto('/veterinario/semana')
  await expect(page.getByRole('heading', { name: /minha semana/i })).toBeVisible()
  await semViolacoesGraves(page)

  await page.goto('/veterinario/pagamentos')
  await expect(page.getByRole('heading', { name: /formas de pagamento/i })).toBeVisible()
  await semViolacoesGraves(page)
})

const cliente = {
  id: 1,
  nome: 'João Pereira',
  cpf: '39053344705',
  email: 'joao@teste.com',
  telefone: '(71) 99999-0000',
  endereco: 'Rua Teste, 1',
  ativo: true,
  portalConfigurado: true,
  primeiroAcesso: false,
  anonimizado: false,
  consentimentoEm: '2026-01-01T00:00:00Z',
  consentimentoVersao: '1.0',
  criadoEm: '2026-01-01T00:00:00Z',
}

test('recepção usa a árvore de rotas /recepcao', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vetcare.token', 'token-de-teste'))
  await page.route('**/api/**', (route) => route.fulfill({ json: [] }))
  await page.route('**/api/alertas/nao-lidos/contagem', (route) =>
    route.fulfill({ json: { naoLidos: 0 } }),
  )
  await page.route('**/api/alertas**', (route) => route.fulfill({ json: [] }))
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({
      json: {
        ...admin,
        id: 3,
        nome: 'Recepção',
        email: 'recepcao@vetcare.com',
        perfil: 'RECEPCIONISTA',
        perfilDescricao: 'Recepcionista',
      },
    }),
  )

  await page.goto('/recepcao')
  await expect(page).toHaveURL(/\/recepcao$/)
  await expect(page.getByRole('link', { name: 'Dia', exact: true })).toBeVisible()
  const hrefs = await page.locator('a').evaluateAll((links) =>
    links.map((link) => link.getAttribute('href')).filter((href) => href?.startsWith('/recepcao')),
  )
  expect(hrefs.length).toBeGreaterThan(0)
  expect(hrefs.every((href) => href!.startsWith('/recepcao'))).toBe(true)
})

test('recepção exibe QR Code Pix na cobrança', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vetcare.token', 'token-de-teste'))
  await page.route('**/api/**', (route) => route.fulfill({ json: {} }))
  await page.route('**/api/alertas/nao-lidos/contagem', (route) =>
    route.fulfill({ json: { naoLidos: 0 } }),
  )
  await page.route('**/api/alertas**', (route) => route.fulfill({ json: [] }))
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({
      json: {
        ...admin,
        id: 3,
        nome: 'Recepção',
        email: 'recepcao@vetcare.com',
        perfil: 'RECEPCIONISTA',
        perfilDescricao: 'Recepcionista',
      } as never,
    }),
  )
  await page.route('**/api/tutores**', (route) =>
    route.fulfill({
      json: {
        content: [cliente],
        page: 0,
        size: 8,
        totalElements: 1,
        totalPages: 1,
      },
    }),
  )
  await page.route('**/api/consultas/por-tutor/1', (route) =>
    route.fulfill({
      json: [
        {
          id: 10,
          animalId: 1,
          animalNome: 'Rex',
          tutorId: 1,
          tutorNome: 'João Pereira',
          veterinarioId: 2,
          veterinarioNome: 'Dra. Camila',
          dataHora: '2026-12-02T10:00:00',
          status: 'AGENDADA',
        },
      ],
    }),
  )
  await page.route('**/api/pagamentos?**', (route) => route.fulfill({ json: [] }))
  await page.route('**/api/veterinarios/2/pagamento', (route) =>
    route.fulfill({
      json: {
        veterinarioId: 2,
        veterinarioNome: 'Dra. Camila',
        configurado: true,
        metodos: ['PIX', 'DINHEIRO'],
        pixAtivo: true,
        pixChave: 'camila@teste.com',
        pixNome: 'Dra. Camila',
        pixCidade: 'Salvador',
      },
    }),
  )
  await page.route('**/api/pagamentos/pix**', (route) =>
    route.fulfill({
      json: {
        consultaId: 10,
        veterinarioId: 2,
        veterinarioNome: 'Dra. Camila',
        valor: 180,
        chave: 'camila@teste.com',
        nome: 'DRA CAMILA',
        cidade: 'SALVADOR',
        txid: 'VETCARE10',
        payload: '00020126...6304ABCD',
      },
    }),
  )

  await page.goto('/recepcao/financeiro')
  await page.getByPlaceholder('Buscar tutor por nome ou CPF').fill('João')
  await page.getByRole('button', { name: /João Pereira/ }).click()
  await page.getByRole('button', { name: /Rex/ }).click()
  await page.getByPlaceholder('180,00').fill('180,00')
  await page.getByRole('button', { name: /Mostrar QR Code Pix/ }).click()

  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(dialog.getByText('Pagamento Pix')).toBeVisible()
  await expect(dialog.getByRole('img')).toBeVisible()
})

test('cliente usa a árvore de rotas /cliente', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vetcare.cliente.token', 'token-de-teste'))
  await page.route('**/api/**', (route) => route.fulfill({ json: {} }))
  await page.route('**/api/cliente/auth/me', (route) => route.fulfill({ json: cliente }))
  await page.route('**/api/cliente/pets', (route) => route.fulfill({ json: [] }))
  await page.route('**/api/cliente/solicitacoes', (route) => route.fulfill({ json: [] }))

  await page.goto('/cliente')
  await expect(page).toHaveURL(/\/cliente$/)
  const hrefs = await page.locator('a').evaluateAll((links) =>
    links.map((link) => link.getAttribute('href')).filter(Boolean),
  )
  expect(hrefs.filter((href) => href!.includes('/portal/cliente'))).toEqual([])

  await page.getByRole('link', { name: 'Meus pets' }).click()
  await expect(page).toHaveURL(/\/cliente\?aba=pets$/)
})

test('veterinário é redirecionado para a árvore /veterinario', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vetcare.token', 'token-de-teste'))
  await page.route('**/api/**', (route) => route.fulfill({ json: {} }))
  await page.route('**/api/alertas/nao-lidos/contagem', (route) =>
    route.fulfill({ json: { naoLidos: 0 } }),
  )
  await page.route('**/api/alertas**', (route) => route.fulfill({ json: [] }))
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: vet }))
  await page.route('**/api/consultas**', (route) => route.fulfill({ json: [] }))
  await page.route('**/api/veterinarios**', (route) => route.fulfill({ json: [] }))

  await page.goto('/agenda')
  await expect(page).toHaveURL(/\/veterinario\/agenda$/)
})

test('veterinário salva a disponibilidade semanal', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vetcare.token', 'token-de-teste'))
  await page.route('**/api/**', (route) => route.fulfill({ json: {} }))
  await page.route('**/api/alertas/nao-lidos/contagem', (route) =>
    route.fulfill({ json: { naoLidos: 0 } }),
  )
  await page.route('**/api/alertas**', (route) => route.fulfill({ json: [] }))
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: vet }))

  let enviado: { janelas: { diaSemana: number; inicio: string; fim: string }[] } | null = null
  await page.route('**/api/veterinarios/2/horarios', async (route) => {
    if (route.request().method() === 'PUT') {
      enviado = route.request().postDataJSON()
      await route.fulfill({
        json: {
          veterinarioId: 2,
          veterinarioNome: 'Dra. Camila',
          usaPadrao: false,
          janelas: enviado!.janelas.map((janela, indice) => ({
            id: indice + 1,
            ...janela,
            ativo: true,
          })),
        },
      })
      return
    }
    await route.fulfill({
      json: {
        veterinarioId: 2,
        veterinarioNome: 'Dra. Camila',
        usaPadrao: true,
        janelas: [],
      },
    })
  })

  await page.goto('/veterinario/horarios')
  await page.getByRole('button', { name: /^Janela$/ }).first().click()
  await page.getByRole('button', { name: /Salvar horários/ }).click()

  await expect.poll(() => enviado).not.toBeNull()
  expect(enviado!.janelas[0]).toMatchObject({
    diaSemana: 1,
    inicio: '08:00',
    fim: '12:00',
  })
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
