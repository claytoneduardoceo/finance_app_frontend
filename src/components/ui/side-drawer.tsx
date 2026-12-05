import type { PropsWithChildren } from 'react'
import { Drawer as MantineDrawer } from '@mantine/core'
import { cn } from '@/lib/utils'

type SideDrawerProps = PropsWithChildren<{
  open: boolean
  title: string
  onOpenChange: (open: boolean) => void
  className?: string
  contentClassName?: string
}>

export function SideDrawer({
  open,
  title,
  onOpenChange,
  className,
  contentClassName,
  children,
}: SideDrawerProps) {
  return (
    <MantineDrawer
      opened={open}
      title={title}
      onClose={() => onOpenChange(false)}
      position="left"
      size="min(20rem, 85vw)"
      padding={0}
      radius={0}
      overlayProps={{ backgroundOpacity: 0.6 }}
      closeButtonProps={{ 'aria-label': 'Fechar menu' }}
      classNames={{
        content: cn(
          'h-dvh max-w-[85vw] rounded-r-lg border-0 bg-card text-foreground shadow-card lg:hidden',
          className,
        ),
        header: 'border-b border-border bg-card px-4 py-4',
        title: 'text-base font-semibold text-foreground',
        close: 'text-muted-foreground hover:bg-muted hover:text-foreground',
        body: cn('min-h-0 flex-1 overflow-y-auto p-4', contentClassName),
      }}
    >
      {children}
    </MantineDrawer>
  )
}
