import type { ComponentProps, Ref } from 'react'
import { Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

type Props = Omit<ComponentProps<typeof Input>, 'className' | 'onChange' | 'value'> & {
  className?: string
  containerClassName?: string
  inputRef?: Ref<HTMLInputElement>
  value: string
  onValueChange: (value: string) => void
}

export function SearchInput({
  className,
  containerClassName,
  inputRef,
  onValueChange,
  value,
  ...inputProps
}: Props) {
  return (
    <div className={cn('relative min-w-0 flex-1', containerClassName)}>
      <Input
        {...inputProps}
        ref={inputRef}
        leftSection={<Search size={16} aria-hidden="true" />}
        className={cn('w-full', className)}
        value={value}
        onChange={(event) => onValueChange(event.currentTarget.value)}
      />
    </div>
  )
}
