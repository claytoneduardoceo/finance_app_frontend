import type { PropsWithChildren } from 'react'
import { Modal } from '@mantine/core'
import { cn } from '@/lib/utils'

type DialogProps = PropsWithChildren<{
  open: boolean
  title: string
  onOpenChange: (open: boolean) => void
  className?: string
  contentClassName?: string
  fullScreen?: boolean
  hideCloseButton?: boolean
  closeOnClickOutside?: boolean
  closeOnEscape?: boolean
}>

export function Dialog({
  open,
  title,
  onOpenChange,
  className,
  contentClassName,
  fullScreen = false,
  hideCloseButton = false,
  closeOnClickOutside = true,
  closeOnEscape = true,
  children,
}: DialogProps) {
  return (
    <Modal
      opened={open}
      title={title}
      onClose={() => onOpenChange(false)}
      centered={!fullScreen}
      fullScreen={fullScreen}
      size={fullScreen ? undefined : 'auto'}
      padding={0}
      radius="sm"
      withCloseButton={!hideCloseButton}
      closeOnClickOutside={closeOnClickOutside}
      closeOnEscape={closeOnEscape}
      closeButtonProps={{ 'aria-label': 'Fechar janela' }}
      overlayProps={{ backgroundOpacity: 0.6 }}
      classNames={{
        content: cn(
          fullScreen
            ? 'h-dvh max-h-dvh w-screen max-w-none rounded-none border-0 bg-card p-0 text-foreground shadow-none'
            : 'max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-2xl overflow-y-auto rounded-lg border-0 bg-card p-0 text-foreground shadow-card',
          className,
        ),
        header:
          'mb-5 flex items-center justify-between gap-4 bg-card p-5 pb-0 sm:p-6 sm:pb-0',
        title: 'text-lg font-semibold tracking-tight text-foreground',
        close: 'text-muted-foreground hover:bg-muted hover:text-foreground',
        body: cn('p-5 pt-0 sm:p-6 sm:pt-0', contentClassName),
      }}
    >
      {children}
    </Modal>
  )
}
