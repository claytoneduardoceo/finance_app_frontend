import { forwardRef, type ComponentPropsWithoutRef } from 'react'
import {
  Button as MantineButton,
  type ButtonProps as MantineButtonProps,
} from '@mantine/core'
import { cn } from '@/lib/utils'

type ButtonVariant =
  | 'default'
  | 'destructive'
  | 'outline'
  | 'secondary'
  | 'ghost'
  | 'link'
type ButtonSize = 'default' | 'sm' | 'lg' | 'icon'

type ButtonProps = Omit<
  MantineButtonProps,
  'variant' | 'size' | 'color' | 'radius'
> &
  Omit<ComponentPropsWithoutRef<'button'>, 'color' | 'size'> & {
  variant?: ButtonVariant
  size?: ButtonSize
}

const variantMap: Record<ButtonVariant, MantineButtonProps['variant']> = {
  default: 'filled',
  destructive: 'filled',
  outline: 'outline',
  secondary: 'light',
  ghost: 'subtle',
  link: 'subtle',
}

const sizeMap: Record<ButtonSize, MantineButtonProps['size']> = {
  default: 'md',
  sm: 'sm',
  lg: 'lg',
  icon: 'sm',
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      classNames,
      size = 'default',
      variant = 'default',
      ...props
    },
    ref,
  ) => {
    const baseClassNames = {
      inner: cn(
        'w-full',
        size === 'icon' ? 'justify-center' : 'justify-[inherit]',
      ),
      label:
        cn(
          'flex w-full items-center gap-2',
          size === 'icon'
            ? 'justify-center text-center'
            : 'justify-[inherit] text-left',
        ),
    }
    const resolvedClassNames: MantineButtonProps['classNames'] =
      typeof classNames === 'function'
        ? (theme, buttonProps, context) => {
            const customClassNames = classNames(theme, buttonProps, context)
            return {
              ...customClassNames,
              inner: cn(baseClassNames.inner, customClassNames?.inner),
              label: cn(baseClassNames.label, customClassNames?.label),
            }
          }
        : {
            ...classNames,
            inner: cn(baseClassNames.inner, classNames?.inner),
            label: cn(baseClassNames.label, classNames?.label),
          }

    return (
      <MantineButton
      ref={ref}
      variant={variantMap[variant]}
      size={sizeMap[size]}
      color={
        variant === 'destructive'
          ? 'danger'
          : variant === 'outline' || variant === 'ghost' || variant === 'link'
            ? 'gray'
            : 'brand'
      }
      radius="sm"
      classNames={resolvedClassNames}
      className={cn(
        size === 'icon' && 'size-10 min-w-10 justify-center p-0',
        variant === 'link' && 'text-primary underline-offset-4 hover:underline',
        className,
      )}
      {...props}
      />
    )
  },
)

Button.displayName = 'Button'
