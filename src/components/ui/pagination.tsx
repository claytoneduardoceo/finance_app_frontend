import { Pagination as MantinePagination } from '@mantine/core'
import { cn } from '@/lib/utils'

type PaginationProps = {
  page: number
  totalPages: number
  onChange: (page: number) => void
  disabled?: boolean
  className?: string
}

export function Pagination({
  page,
  totalPages,
  onChange,
  disabled = false,
  className,
}: PaginationProps) {
  if (totalPages <= 1) {
    return null
  }

  return (
    <MantinePagination
      value={page}
      total={totalPages}
      onChange={onChange}
      disabled={disabled}
      withEdges
      radius="sm"
      className={cn('justify-center sm:justify-end', className)}
      getControlProps={(control) => ({
        'aria-label':
          control === 'first'
            ? 'Primeira página'
            : control === 'previous'
              ? 'Página anterior'
              : control === 'next'
                ? 'Próxima página'
                : 'Última página',
      })}
    />
  )
}
