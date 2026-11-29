import type { PropsWithChildren } from 'react'
import { MantineProvider } from '@mantine/core'

export function MantineTestProvider({ children }: PropsWithChildren) {
  return (
    <MantineProvider forceColorScheme="light" env="test">
      {children}
    </MantineProvider>
  )
}
