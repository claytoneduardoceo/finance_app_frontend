import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

type Props = {
  children: ReactNode
  className?: string
}

export function Watermark({ children, className }: Props) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute right-0 top-0 -z-10 size-40 -translate-x-[10%] overflow-hidden sm:size-56 lg:size-64',
        className,
      )}
    >
      <div className="absolute -right-6 top-0 grid size-full rotate-[-14deg] place-items-center grayscale opacity-[0.1] sm:-right-8 lg:-right-9">
        {children}
      </div>
    </div>
  )
}
