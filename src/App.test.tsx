import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppProviders } from '@/app/providers'
import { useAuth } from '@/features/auth/use-auth'
import {
  createCategory,
  getBaseCategories,
  getUserCategories,
  reorderCategories,
  restoreBaseCategory,
  updateCategory,
  type BaseCategory,
  type Category,
} from '@/features/categories/category-service'
import {
  getUserPreferences,
  saveUserPreferences,
} from '@/features/settings/settings-service'
import App from './App'

vi.mock('@/features/settings/settings-service', () => ({
  getUserPreferences: vi.fn(),
  saveUserPreferences: vi.fn(),
}))

vi.mock('@/features/categories/category-service', () => ({
  createCategory: vi.fn(),
  getBaseCategories: vi.fn(),
  getUserCategories: vi.fn(),
  reorderCategories: vi.fn(),
  restoreBaseCategory: vi.fn(),
  updateCategory: vi.fn(),
}))

vi.mock('@/features/accounts/components/accounts-manager', () => ({
  AccountsManager: () => null,
}))

vi.mock('@/features/automation/hooks/use-automation-review-count', () => ({
  useAutomationReviewCount: () => ({ data: 0, isError: false }),
}))

vi.mock('@/features/benefits/components/benefits-manager', () => ({
  BenefitsManager: () => null,
}))

vi.mock('@/features/auth/use-auth', () => ({
  useAuth: vi.fn(),
}))

const mockGetUserPreferences = vi.mocked(getUserPreferences)
const mockSaveUserPreferences = vi.mocked(saveUserPreferences)
const mockUseAuth = vi.mocked(useAuth)
const mockCreateCategory = vi.mocked(createCategory)
const mockGetBaseCategories = vi.mocked(getBaseCategories)
const mockGetUserCategories = vi.mocked(getUserCategories)
const mockReorderCategories = vi.mocked(reorderCategories)
const mockRestoreBaseCategory = vi.mocked(restoreBaseCategory)
const mockUpdateCategory = vi.mocked(updateCategory)

const categoryFixture: Category = {
  id: 'category-food',
  user_id: 'user-1',
  base_category_id: 'base-food',
  category_type: 'expense',
  name: 'Alimentação',
  icon: 'Utensils',
  color: '#D97706',
  sort_order: 20,
  is_active: true,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
}

const secondCategoryFixture: Category = {
  ...categoryFixture,
  id: 'category-transport',
  base_category_id: 'base-transport',
  name: 'Transporte',
  icon: 'Car',
  sort_order: 30,
}

const baseCategoryFixture: BaseCategory = {
  id: 'base-food',
  category_type: 'expense',
  name: 'Alimentação',
  icon: 'Utensils',
  color: '#D97706',
  sort_order: 20,
  is_active: true,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
}

async function openCategoriesSettings() {
  fireEvent.click(screen.getAllByRole('button', { name: 'Configurações' })[0])
  await screen.findByRole('dialog', { name: 'Finanças' })

  const sections = screen.getByRole('navigation', {
    name: 'Seções de finanças',
  })
  const categoriesButton = within(sections).getByRole('button', {
    name: 'Categorias',
  })

  if (categoriesButton.getAttribute('aria-current') !== 'page') {
    fireEvent.click(categoriesButton)
  }

  await screen.findByRole('tablist', { name: 'Tipo de categoria' })
}

describe('application shell', () => {
  afterEach(() => {
    cleanup()
    window.localStorage.clear()
    delete document.documentElement.dataset.theme
    delete document.documentElement.dataset.colorMode
    delete document.documentElement.dataset.effectiveColorScheme
  })

  beforeEach(() => {
    mockGetUserPreferences.mockReset()
    mockGetUserPreferences.mockResolvedValue({
      theme: 'arctic',
      colorMode: 'system',
    })
    mockSaveUserPreferences.mockReset()
    mockSaveUserPreferences.mockImplementation(async (preferences) => preferences)
    mockGetUserCategories.mockReset().mockResolvedValue([categoryFixture])
    mockGetBaseCategories.mockReset().mockResolvedValue([baseCategoryFixture])
    mockCreateCategory.mockReset().mockResolvedValue(categoryFixture)
    mockUpdateCategory.mockReset().mockResolvedValue(categoryFixture)
    mockReorderCategories.mockReset().mockResolvedValue([])
    mockRestoreBaseCategory.mockReset().mockResolvedValue(categoryFixture)
    mockUseAuth.mockReturnValue({
      user: {
        id: 'user-1',
        email: 'alex@example.com',
        displayName: 'Alex Example',
      },
      isLoading: false,
      authError: null,
      signOut: vi.fn(async () => {}),
    })
  })

  it('keeps the home area empty and removes reports and help navigation', async () => {
    render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    expect(screen.queryAllByRole('dialog', { hidden: true })).toHaveLength(0)

    const profileButton = await screen.findByRole('button', {
      name: 'Abrir menu do perfil',
    })
    expect(profileButton).toBeVisible()
    expect(profileButton.closest('header')).toHaveClass('justify-end')
    expect(profileButton).not.toHaveTextContent('Perfil')
    const navigation = screen.getByRole('navigation', {
      name: 'Navegação principal',
    })
    expect(
      within(navigation).getByRole('button', { name: 'Visão geral' }),
    ).toBeVisible()
    expect(screen.queryByText('Workspace')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Relatórios' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Ajuda' })).not.toBeInTheDocument()
    expect(screen.queryByText('Conexão com Supabase')).not.toBeInTheDocument()
    expect(screen.queryByText('Sua vida financeira, em evolução.')).not.toBeInTheDocument()
  })

  it('separates main navigation from financial settings at the sidebar bottom', async () => {
    render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    const navigation = screen.getByRole('navigation', {
      name: 'Navegação principal',
    })
    const settingsButton = within(navigation).getByRole('button', {
      name: 'Configurações',
    })
    const separators = within(navigation).getAllByRole('separator')
    const panelsSection = within(navigation).getByRole('region', {
      name: 'Painéis',
    })
    expect(separators).toHaveLength(2)
    expect(separators[0]).toBe(navigation.firstElementChild)
    expect(separators[0].nextElementSibling).toBe(panelsSection)
    expect(separators[1].nextElementSibling).toBe(settingsButton)
    expect(navigation.lastElementChild).toContainElement(settingsButton)
    separators.forEach((separator) =>
      expect(separator).toHaveClass('h-px', 'bg-border'),
    )
    const settingsIcon = settingsButton.querySelector('svg')
    expect(settingsIcon).toBeInTheDocument()
    expect(settingsIcon).toHaveClass('text-primary')
    expect(
      within(navigation).getByRole('region', { name: 'Lançamentos' }),
    ).toBeVisible()
    expect(
      within(navigation).getByRole('button', { name: 'Parcelamentos' }),
    ).toBeVisible()
    expect(
      within(navigation).queryByRole('button', { name: 'Lançamentos' }),
    ).not.toBeInTheDocument()
  })

  it('opens profile settings and saves theme changes immediately', async () => {
    render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    fireEvent.click(
      await screen.findByRole('button', { name: 'Abrir menu do perfil' }),
    )
    expect(screen.getByText('Alex Example')).toBeVisible()
    const profileMenu = screen.getByLabelText('Menu do perfil')
    fireEvent.click(
      within(profileMenu).getByRole('button', { name: 'Configurações' }),
    )

    const settingsDialog = await screen.findByRole('dialog', {
      name: 'Configurações',
    })
    expect(settingsDialog).toHaveClass(
      'h-[min(42rem,calc(100dvh-2rem))]',
    )
    const colorModeDropdown = within(settingsDialog).getByRole('textbox', {
      name: 'Modo de cor',
    })
    expect(colorModeDropdown).toHaveAttribute('aria-label', 'Modo de cor')
    expect(colorModeDropdown).toHaveValue('Usar Sistema')
    fireEvent.click(colorModeDropdown)
    const colorModeListbox = screen.getByRole('listbox', {
      hidden: true,
    })
    expect(colorModeListbox).toBeInTheDocument()
    expect(
      screen.getByRole('navigation', { name: 'Seções de configurações' }),
    ).toBeVisible()
    expect(screen.getByRole('button', { name: 'Tema' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.queryByRole('button', { name: 'Conexão' })).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Tema' })).toBeVisible()
    expect(
      screen.getByRole('navigation', { name: 'Seções de configurações' }),
    ).toHaveClass('bg-muted/40', 'sm:flex-col')
    expect(screen.getByRole('button', { name: /Arctic Fintech/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: /Evergreen Ledger/ })).toBeVisible()
    expect(screen.getByRole('button', { name: /Copper Horizon/ })).toBeVisible()

    fireEvent.click(screen.getByRole('button', { name: /Evergreen Ledger/ }))

    await waitFor(() => {
      expect(mockSaveUserPreferences).toHaveBeenCalledWith({
        theme: 'evergreen',
        colorMode: 'system',
      })
    })
    expect(document.documentElement.dataset.theme).toBe('evergreen')

    fireEvent.click(
      screen.getByRole('button', { name: /Arctic Fintech Cinza/ }),
    )

    await waitFor(() => {
      expect(mockSaveUserPreferences).toHaveBeenCalledWith({
        theme: 'midnight',
        colorMode: 'system',
      })
    })
    expect(screen.queryByText('Preferências salvas.')).not.toBeInTheDocument()
    expect(document.documentElement.dataset.theme).toBe('midnight')

    fireEvent.click(
      within(colorModeListbox).getByRole('option', {
        name: 'Escuro',
        hidden: true,
      }),
    )

    await waitFor(() => {
      expect(mockSaveUserPreferences).toHaveBeenLastCalledWith({
        theme: 'midnight',
        colorMode: 'dark',
      })
      expect(document.documentElement.dataset.colorMode).toBe('dark')
    })
  })

  it('opens financial settings and lists the user categories', async () => {
    render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    fireEvent.click(
      screen.getAllByRole('button', { name: 'Configurações' })[0],
    )

    await waitFor(() => {
      expect(
        screen.getByRole('dialog', { name: 'Finanças' }),
      ).toBeVisible()
    })
    const financialSections = screen.getByRole('navigation', {
      name: 'Seções de finanças',
    })
    expect(financialSections).toHaveClass('bg-muted/40', 'sm:flex-col')
    expect(
      within(financialSections)
        .getAllByRole('button')
        .map((button) => button.textContent?.trim()),
    ).toEqual(['Contas', 'Benefícios', 'Categorias', 'Feriados'])
    expect(
      within(financialSections).getByRole('button', { name: 'Contas' }),
    ).toHaveAttribute('aria-current', 'page')
    fireEvent.click(
      within(financialSections).getByRole('button', { name: 'Categorias' }),
    )
    expect(await screen.findByText('Alimentação')).toBeVisible()
    const foodCategory = screen.getByRole('button', { name: /Alimentação/ })
    expect(foodCategory).toHaveTextContent('Ativo')
    expect(foodCategory.style.backgroundImage).toContain('linear-gradient')
    expect(foodCategory.firstElementChild).not.toHaveClass('bg-muted')
    expect(screen.getByRole('tablist').parentElement?.parentElement).toHaveClass(
      'h-16',
    )
    expect(screen.getByRole('tab', { name: 'Despesas' })).toHaveClass(
      'h-full',
    )
    expect(
      screen.queryByRole('heading', { name: 'Categorias' }),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Despesas' })).toBeVisible()
    expect(screen.getByRole('tabpanel')).toHaveClass(
      'min-h-0',
      'flex-1',
      'overflow-hidden',
    )
    expect(
      screen.getByRole('region', { name: 'Lista de categorias' }),
    ).toHaveClass('overflow-y-auto')
    expect(
      screen.getByRole('navigation', {
        name: 'Seções de finanças',
      }),
    ).toBeVisible()
    expect(mockGetUserCategories).toHaveBeenCalledWith('user-1')
    expect(mockGetBaseCategories).toHaveBeenCalledOnce()

    const newCategoryButton = screen.getByRole('button', {
      name: 'Nova categoria',
    })
    expect(
      screen.getByRole('group', { name: 'Ações de categorias' }),
    ).toBeVisible()
    expect(
      within(screen.getByRole('group', { name: 'Ações de categorias' })).queryByRole(
        'button',
        { name: 'Nova categoria' },
      ),
    ).not.toBeInTheDocument()
    expect(
      within(screen.getByRole('region', { name: 'Lista de categorias' })).getByRole(
        'button',
        { name: 'Nova categoria' },
      ),
    ).toBeVisible()
    expect(newCategoryButton).not.toHaveTextContent('Nova categoria')
    const informationButton = within(
      screen.getByRole('group', { name: 'Ações de categorias' }),
    ).getByRole('button', { name: 'Informações' })
    fireEvent.mouseEnter(informationButton)
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'Categorias arquivadas ficam no final.',
    )
    fireEvent.keyDown(informationButton, { key: 'Escape' })
    await waitFor(() => {
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    })
  })

  it('reopens financial settings on the first menu option', async () => {
    render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    fireEvent.click(
      screen.getAllByRole('button', { name: 'Configurações' })[0],
    )
    const dialog = await screen.findByRole('dialog', { name: 'Finanças' })
    const sections = within(dialog).getByRole('navigation', {
      name: 'Seções de finanças',
    })
    fireEvent.click(within(sections).getByRole('button', { name: 'Categorias' }))
    expect(
      within(sections).getByRole('button', { name: 'Categorias' }),
    ).toHaveAttribute('aria-current', 'page')

    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Fechar janela' }),
    )
    fireEvent.click(
      screen.getAllByRole('button', { name: 'Configurações' })[0],
    )

    await waitFor(() => {
      expect(
        within(sections).getByRole('button', { name: 'Contas' }),
      ).toHaveAttribute('aria-current', 'page')
    })
  })

  it('shows inactive categories with an inactive status badge', async () => {
    mockGetUserCategories.mockResolvedValueOnce([
      { ...categoryFixture, is_active: false },
    ])

    render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    await openCategoriesSettings()

    const inactiveCategory = await screen.findByRole('button', {
      name: /Alimentação/,
    })
    expect(inactiveCategory).toHaveTextContent('Inativo')
  })

  it('creates a category using the validated form', async () => {
    render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    await openCategoriesSettings()
    fireEvent.click(await screen.findByRole('button', { name: 'Nova categoria' }))
    expect(screen.queryByLabelText('Ordem de exibição')).not.toBeInTheDocument()
    const createButton = screen.getByRole('button', { name: 'Criar categoria' })
    expect(createButton).toBeDisabled()
    fireEvent.change(await screen.findByLabelText('Nome'), {
      target: { value: 'Internet' },
    })
    await waitFor(() => expect(createButton).toBeEnabled())
    fireEvent.click(createButton)

    await waitFor(() => {
      expect(mockCreateCategory).toHaveBeenCalledWith({
        name: 'Internet',
        category_type: 'expense',
        icon: 'Ellipsis',
        color: '#64748B',
        sort_order: 30,
        is_active: true,
      })
    })
  })

  it('selects a category icon from the icon grid', async () => {
    render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    await openCategoriesSettings()
    fireEvent.click(await screen.findByRole('button', { name: 'Nova categoria' }))

    const iconPicker = await screen.findByRole('radiogroup', { name: 'Ícone' })
    expect(within(iconPicker).getByRole('radio', { name: 'Casa' })).toHaveAttribute(
      'aria-checked',
      'false',
    )
    const marketIcon = within(iconPicker).getByRole('radio', {
      name: 'Mercado',
    })
    fireEvent.click(marketIcon)
    expect(marketIcon).toHaveAttribute('aria-checked', 'true')
  })

  it('starts a new category with the selected type tab', async () => {
    render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    await openCategoriesSettings()
    const incomeTab = await screen.findByRole('tab', { name: /Receitas/ })
    fireEvent.click(incomeTab)
    expect(incomeTab).toHaveAttribute('aria-selected', 'true')
    expect(incomeTab).not.toHaveTextContent(/\d/)

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Clique para adicionar a primeira categoria',
      }),
    )
    expect(
      await screen.findByRole('dialog', { name: 'Nova categoria' }),
    ).toBeVisible()
    const categoryDialog = screen.getByRole('dialog', {
      name: 'Nova categoria',
    })
    const typeSelect = within(categoryDialog).getByRole('textbox', {
      name: 'Tipo',
    })
    expect(typeSelect).toHaveAttribute('aria-label', 'Tipo')
    expect(typeSelect).toHaveValue('Receita')
  })

  it('reorders categories with the keyboard and persists their positions', async () => {
    mockGetUserCategories.mockResolvedValueOnce([
      categoryFixture,
      secondCategoryFixture,
    ])

    render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    await openCategoriesSettings()
    fireEvent.keyDown(
      await screen.findByRole('button', { name: /Alimentação/ }),
      { key: 'ArrowDown', altKey: true },
    )

    await waitFor(() => {
      expect(mockReorderCategories).toHaveBeenCalledWith('user-1', [
        { id: 'category-transport', sort_order: 10 },
      ])
    })
  })

  it('reorders categories by dragging within the selected tab', async () => {
    mockGetUserCategories.mockResolvedValueOnce([
      categoryFixture,
      secondCategoryFixture,
    ])

    render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    await openCategoriesSettings()
    const firstCategory = await screen.findByRole('button', {
      name: /Alimentação/,
    })
    const secondCategory = screen.getByRole('button', { name: /Transporte/ })
    const dataTransfer = {
      effectAllowed: 'none',
      dropEffect: 'none',
      setData: vi.fn(),
    }

    fireEvent.dragStart(firstCategory, { dataTransfer })
    fireEvent.dragOver(secondCategory, { dataTransfer })
    fireEvent.drop(secondCategory, { dataTransfer })

    await waitFor(() => {
      expect(mockReorderCategories).toHaveBeenCalledWith('user-1', [
        { id: 'category-transport', sort_order: 10 },
      ])
    })
  })

  it('can restore a removed default category to the account', async () => {
    mockGetUserCategories.mockResolvedValueOnce([])

    render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    await openCategoriesSettings()
    await waitFor(() => {
      expect(
        screen.getByRole('button', {
          name: 'Clique para adicionar a primeira categoria',
        }),
      ).toBeVisible()
    })
    expect(
      screen.queryByRole('button', { name: 'Nova categoria' }),
    ).not.toBeInTheDocument()
    fireEvent.click(
      await screen.findByRole('button', { name: 'Adicionar novamente' }),
    )

    await waitFor(() => {
      expect(mockRestoreBaseCategory).toHaveBeenCalledWith(baseCategoryFixture)
    })
  })

  it('edits and archives a category from its edit form', async () => {
    render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    await openCategoriesSettings()
    fireEvent.click(
      await screen.findByRole('button', { name: /Alimentação/ }),
    )
    expect(screen.queryByLabelText('Ordem de exibição')).not.toBeInTheDocument()
    const nameInput = await screen.findByLabelText('Nome')
    const saveButton = screen.getByRole('button', {
      name: 'Salvar alterações',
    })
    await waitFor(() => expect(saveButton).toBeEnabled())
    fireEvent.change(nameInput, { target: { value: '' } })
    await waitFor(() => expect(saveButton).toBeDisabled())
    fireEvent.change(nameInput, {
      target: { value: 'Mercado' },
    })
    await waitFor(() => expect(saveButton).toBeEnabled())
    fireEvent.click(
      screen.getByRole('switch', { name: 'Categoria ativa' }),
    )
    fireEvent.click(saveButton)

    await waitFor(() => {
      expect(mockUpdateCategory).toHaveBeenCalledWith(
        'user-1',
        'category-food',
        {
          name: 'Mercado',
          category_type: 'expense',
          icon: 'Utensils',
          color: '#D97706',
          sort_order: 20,
          is_active: false,
        },
      )
    })
    expect(
      screen.queryByRole('button', { name: /Excluir/ }),
    ).not.toBeInTheDocument()
  })
})
