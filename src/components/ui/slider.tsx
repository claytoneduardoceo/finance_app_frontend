import {
  Slider as MantineSlider,
  type SliderProps as MantineSliderProps,
} from '@mantine/core'
import { cn } from '@/lib/utils'

type SliderProps = Pick<
  MantineSliderProps,
  'value' | 'min' | 'max' | 'step' | 'onChange' | 'label'
> & {
  'aria-label': string
  className?: string
}

export function Slider({
  className,
  'aria-label': ariaLabel,
  ...props
}: SliderProps) {
  return (
    <MantineSlider
      {...props}
      aria-label={ariaLabel}
      color="brand"
      className={cn('py-2', className)}
    />
  )
}
