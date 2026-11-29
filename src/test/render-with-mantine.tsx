import type { ReactElement } from 'react'
import {
  render,
  type RenderOptions,
} from '@testing-library/react'
import { MantineTestProvider } from '@/test/mantine-test-provider'

export function renderWithMantine(
  ui: ReactElement,
  options?: Omit<RenderOptions, 'wrapper'>,
) {
  return render(ui, { wrapper: MantineTestProvider, ...options })
}
