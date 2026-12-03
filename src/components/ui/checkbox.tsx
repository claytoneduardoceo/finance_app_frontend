import {
  Checkbox as MantineCheckbox,
  type CheckboxProps as MantineCheckboxProps,
} from '@mantine/core'

type CheckboxProps = Pick<
  MantineCheckboxProps,
  'id' | 'label' | 'checked' | 'disabled' | 'onChange'
>

export function Checkbox(props: CheckboxProps) {
  return <MantineCheckbox {...props} color="brand" radius="sm" />
}
