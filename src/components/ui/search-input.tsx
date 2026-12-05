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
      <Search
        size={16}
        className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        {...inputProps}
        ref={inputRef}
        className={cn('w-full pl-10', className)}
        value={value}
        onChange={(event) => onValueChange(event.currentTarget.value)}
      />
    </div>
  )
}
