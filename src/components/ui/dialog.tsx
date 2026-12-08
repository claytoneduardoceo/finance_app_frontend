import type { PropsWithChildren, ReactNode } from 'react'
import { Modal } from '@mantine/core'
import { cn } from '@/lib/utils'

type DialogProps = PropsWithChildren<{
  open: boolean
  title: string
  headerActions?: ReactNode
  onOpenChange: (open: boolean) => void
  className?: string
  contentClassName?: string
  headerClassName?: string
  titleClassName?: string
  closeClassName?: string
  fullScreen?: boolean
  size?: 'compact' | 'standard' | 'fit' | 'wide' | 'large'
  hideCloseButton?: boolean
  closeOnClickOutside?: boolean
  closeOnEscape?: boolean
}>

export function Dialog({
  open,
  title,
  headerActions,
  onOpenChange,
  className,
  contentClassName,
  headerClassName,
  titleClassName,
  closeClassName,
  fullScreen = false,
  size = 'standard',
  hideCloseButton = false,
  closeOnClickOutside = true,
  closeOnEscape = true,
  children,
}: DialogProps) {
  const desktopSizeClass = {
    compact:
      'sm:h-[min(24rem,calc(100dvh-2rem))] sm:w-[min(28rem,calc(100vw-2rem))]',
    standard:
      'sm:h-[min(34rem,calc(100dvh-2rem))] sm:w-[min(42rem,calc(100vw-2rem))]',
    fit: 'sm:h-auto sm:w-[min(42rem,calc(100vw-2rem))]',
    wide:
      'sm:h-[min(42rem,calc(100dvh-2rem))] sm:w-[min(58rem,calc(100vw-2rem))]',
    large:
      'sm:h-[min(42rem,calc(100dvh-2rem))] sm:w-[min(76rem,calc(100vw-2rem))]',
  }[size]
  const modalTitle = headerActions ? (
    <div className="grid w-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2">
      <span className="col-span-3 row-start-1 text-center md:col-span-1 md:col-start-2">
        {title}
      </span>
      <div className="col-span-3 row-start-2 flex justify-end md:col-span-1 md:col-start-3 md:row-start-1">
        {headerActions}
      </div>
    </div>
  ) : title

  return (
    <Modal
      opened={open}
      title={modalTitle}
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
        inner: 'max-sm:h-dvh max-sm:p-0',
        content: cn(
          fullScreen
            ? 'h-dvh max-h-dvh w-screen min-w-0 max-w-none rounded-none border-0 bg-card p-0 text-foreground shadow-none'
            : cn(
                'flex h-dvh max-h-dvh w-screen min-w-0 max-w-none flex-col overflow-hidden rounded-none border-0 bg-card p-0 text-foreground shadow-none sm:max-h-[calc(100dvh-2rem)] sm:max-w-none sm:rounded-lg sm:shadow-card',
                desktopSizeClass,
              ),
          className,
        ),
        header: cn(
          'mb-5 flex min-w-0 items-center justify-between gap-3 bg-card p-5 pb-0 max-sm:sticky max-sm:top-0 max-sm:z-10 sm:gap-4 sm:p-6 sm:pb-0',
          headerClassName,
        ),
        title: cn(
          'min-w-0 text-lg font-semibold tracking-tight text-foreground',
          titleClassName,
        ),
        close: cn(
          'text-muted-foreground hover:bg-muted hover:text-foreground',
          closeClassName,
        ),
        body: cn(
          'min-h-0 min-w-0 flex-1 overflow-y-auto p-5 pt-0 sm:p-6 sm:pt-0',
          contentClassName,
        ),
      }}
    >
      {children}
    </Modal>
  )
}
