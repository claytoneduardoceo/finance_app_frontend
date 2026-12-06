import {
  Select as MantineSelect,
  type SelectProps as MantineSelectProps,
} from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { ChevronDown, ListFilter, Search } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

export type SelectOption = {
  value: string
  label: string
  disabled?: boolean
}

type SelectProps = {
  id?: string
  value: string
  options: SelectOption[]
  disabled?: boolean
  searchable?: boolean
  className?: string
  'aria-label'?: string
  'aria-labelledby'?: string
  'aria-invalid'?: boolean
  'aria-describedby'?: string
  renderOption?: MantineSelectProps['renderOption']
  leftSection?: ReactNode
  onValueChange: (value: string) => void
}

const emptyOptionValue = '__mantine_empty_option__'

function normalizeSearch(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR')
}

export function Select({
  id,
  value,
  options,
  disabled = false,
  searchable = false,
  className,
  onValueChange,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy,
  renderOption,
  leftSection,
}: SelectProps) {
  const isMobile = useMediaQuery('(max-width: 639px)')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [mobileSearch, setMobileSearch] = useState('')
  const hasEmptyOption = options.some((option) => option.value === '')
  const data: MantineSelectProps['data'] = options.map((option) => ({
    ...option,
    value:
      hasEmptyOption && option.value === ''
        ? emptyOptionValue
        : option.value,
  }))
  const selectedOption = options.find((option) => option.value === value)
  const visibleOptions = useMemo(() => {
    if (!searchable || !mobileSearch.trim()) return options
    const query = normalizeSearch(mobileSearch.trim())
    return options.filter((option) =>
      normalizeSearch(option.label).includes(query),
    )
  }, [mobileSearch, options, searchable])

  if (isMobile) {
    return (
      <>
        <Button
          id={id}
          type="button"
          variant="outline"
          disabled={disabled}
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
          aria-invalid={ariaInvalid}
          aria-describedby={ariaDescribedBy}
          aria-haspopup="dialog"
          className={cn(
            'h-11 min-w-0 w-full justify-start whitespace-normal border-0 bg-muted/60 px-3 text-base font-normal text-foreground hover:bg-muted/70',
            className,
          )}
          classNames={{ label: 'min-w-0 flex-1 truncate' }}
          onClick={() => {
            setMobileSearch('')
            setMobileOpen(true)
          }}
        >
          {leftSection ?? (
            <ListFilter
              size={16}
              aria-hidden="true"
              className="shrink-0 text-muted-foreground"
            />
          )}
          <span className="min-w-0 flex-1 truncate">
            {selectedOption?.label ?? options[0]?.label ?? 'Selecionar'}
          </span>
          <ChevronDown
            size={17}
            aria-hidden="true"
            className="shrink-0 text-muted-foreground"
          />
        </Button>
        <Dialog
          open={mobileOpen}
          title={ariaLabel ?? 'Selecionar opção'}
          onOpenChange={setMobileOpen}
          contentClassName="flex min-h-0 flex-1 flex-col gap-3"
        >
          {searchable && (
            <div>
              <Input
                type="search"
                value={mobileSearch}
                leftSection={<Search size={16} aria-hidden="true" />}
                autoFocus
                aria-label={`Buscar em ${ariaLabel ?? 'opções'}`}
                placeholder="Buscar..."
                className="h-11"
                onChange={(event) =>
                  setMobileSearch(event.currentTarget.value)
                }
              />
            </div>
          )}
          <div className="min-h-0 flex-1 space-y-1 overflow-y-auto pb-2">
            {visibleOptions.length > 0 ? (
              visibleOptions.map((option) => {
                const checked = option.value === value
                return (
                  <Button
                    key={option.value}
                    type="button"
                    variant="ghost"
                    disabled={option.disabled}
                    aria-pressed={checked}
                    className={cn(
                      'h-auto min-h-12 w-full justify-start whitespace-normal px-3 py-3 text-base',
                      checked
                        ? 'bg-primary/10 text-primary hover:bg-primary/10'
                        : 'text-foreground',
                    )}
                    classNames={{ label: 'min-w-0 w-full' }}
                    onClick={() => {
                      setMobileOpen(false)
                      onValueChange(option.value)
                    }}
                  >
                    {renderOption
                      ? renderOption({ option, checked })
                      : option.label}
                  </Button>
                )
              })
            ) : (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Nenhuma opção encontrada.
              </p>
            )}
          </div>
        </Dialog>
      </>
    )
  }

  return (
    <MantineSelect
      id={id}
      label={ariaLabel}
      value={hasEmptyOption && value === '' ? emptyOptionValue : value}
      data={data}
      disabled={disabled}
      allowDeselect={false}
      searchable={searchable}
      clearable={false}
      maxDropdownHeight={240}
      renderOption={renderOption}
      leftSection={
        leftSection ?? (
          <ListFilter
            size={16}
            aria-hidden="true"
            className="text-muted-foreground"
          />
        )
      }
      leftSectionWidth={38}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      aria-invalid={ariaInvalid}
      aria-describedby={ariaDescribedBy}
      comboboxProps={{ withinPortal: true, zIndex: 2400 }}
      classNames={{
        root: 'w-full min-w-0',
        label: 'sr-only',
        input: cn(
          'h-11 min-w-0 rounded-md border-0 bg-muted/60 py-2 text-base text-foreground outline-none transition-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:cursor-not-allowed disabled:opacity-50 sm:h-10 sm:text-sm',
          className,
        ),
        dropdown: 'rounded-md border-border bg-card text-foreground shadow-xl',
        option:
          'min-h-10 rounded-sm text-sm data-[combobox-selected]:bg-primary/10 data-[combobox-selected]:text-foreground',
      }}
      onChange={(nextValue) => {
        onValueChange(
          nextValue === emptyOptionValue ? '' : (nextValue ?? ''),
        )
      }}
    />
  )
}
