import {
  Slider as MantineSlider,
  type SliderProps as MantineSliderProps,
} from '@mantine/core'
import { cn } from '@/lib/utils'

type SliderProps = Pick<
  MantineSliderProps,
  'value' | 'min' | 'max' | 'step' | 'onChange' | 'label' | 'disabled'
> & {
  'aria-label': string
  className?: string
  classNames?: MantineSliderProps['classNames']
}

export function Slider({
  className,
  classNames,
  'aria-label': ariaLabel,
  ...props
}: SliderProps) {
  return (
    <MantineSlider
      {...props}
      aria-label={ariaLabel}
      color="brand"
      className={cn('py-2', className)}
      classNames={classNames}
    />
  )
}
