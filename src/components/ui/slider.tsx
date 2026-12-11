import {
  Slider as MantineSlider,
  type SliderProps as MantineSliderProps,
} from '@mantine/core'
import { cn } from '@/lib/utils'

type SliderProps = Pick<
  MantineSliderProps,
  'value' | 'min' | 'max' | 'step' | 'onChange' | 'label' | 'disabled'
  | 'radius'
> & {
  'aria-label': string
  className?: string
  classNames?: MantineSliderProps['classNames']
  variant?: 'default' | 'square'
}

const squareClassNames = {
  track: 'h-3 rounded-sm',
  thumb: 'size-4 rounded-sm border-2 border-card bg-primary shadow-none',
}

export function Slider({
  className,
  classNames,
  variant = 'default',
  'aria-label': ariaLabel,
  ...props
}: SliderProps) {
  return (
    <MantineSlider
      {...props}
      aria-label={ariaLabel}
      color="brand"
      className={cn('py-2', className)}
      classNames={classNames ?? (variant === 'square' ? squareClassNames : undefined)}
    />
  )
}
