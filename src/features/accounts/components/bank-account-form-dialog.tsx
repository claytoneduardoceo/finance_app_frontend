import { useEffect, useRef, useState, type Ref } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { ImagePlus, ImageOff } from 'lucide-react'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@/components/ui/button'
import { ColorInput } from '@/components/ui/color-input'
import { CurrencyInput } from '@/components/ui/currency-input'
import { DatePicker } from '@/components/ui/date-picker'
import { Dialog } from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { FormValidationSummary } from '@/components/ui/form-validation-summary'
import { Input } from '@/components/ui/input'
import { Select, type SelectOption } from '@/components/ui/select'
import { SwitchField } from '@/components/ui/switch-field'
import { Checkbox } from '@/components/ui/checkbox'
import { Tooltip } from '@/components/ui/tooltip'
import {
  bankAccountFormSchema,
  bankAccountTypes,
  type BankAccountFormValues,
} from '@/features/accounts/account-form-schemas'
import {
  bankAccountTypeLabels,
  uploadedBankLogoKey,
} from '@/features/accounts/account-utils'
import type {
  BankAccount,
  BankAccountType,
} from '@/features/accounts/accounts-service'
import {
  findBankLogoKey,
  getBankLogoAsset,
} from '@/assets/banks/catalog'
import { BankLogoPickerDialog } from '@/features/accounts/components/bank-logo-picker-dialog'
import { useBankAccountImageUrl } from '@/features/accounts/hooks/use-bank-account-image-url'

const accountTypeOptions: SelectOption[] = bankAccountTypes
  .filter((value) => value !== 'benefits')
  .map((value) => ({
    value,
    label: bankAccountTypeLabels[value],
  }))

type BankAccountFormDialogProps = {
  open: boolean
  account: BankAccount | null
  fixedAccountType?: BankAccountType
  userId: string
  isSaving: boolean
  presentation?: 'dialog' | 'embedded'
  formRef?: Ref<HTMLFormElement>
  initialValues?: Partial<BankAccountFormValues>
  onValuesChange?: (values: Partial<BankAccountFormValues>) => void
  onAdvance?: (values: BankAccountFormValues) => void | Promise<void>
  onOpenChange: (open: boolean) => void
  onSave?: (
    values: BankAccountFormValues,
    logoFile: File | null,
  ) => Promise<unknown>
}

function getLocalDate() {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10)
}

function getDefaultValues(
  account: BankAccount | null,
  fixedAccountType?: BankAccountType,
  initialValues?: Partial<BankAccountFormValues>,
): BankAccountFormValues {
  const defaults: BankAccountFormValues = {
    name: account?.name ?? '',
    bank_name: account?.bank_name ?? '',
    account_type: fixedAccountType ??
      bankAccountTypes.find((type) => type === account?.account_type) ??
      'checking',
    initial_balance: String(account?.initial_balance ?? 0),
    initial_balance_date: account?.initial_balance_date ?? getLocalDate(),
    color: account?.color ?? '#64748B',
    image_key:
      account?.image_source === 'catalog'
        ? account.image_key ?? ''
        : account?.image_source === 'upload'
          ? uploadedBankLogoKey
          : '',
    payment_methods: fixedAccountType === 'benefits'
      ? ['benefit_card']
      : account?.payment_methods.filter(
          (method) =>
            method !== 'credit' &&
            method !== 'payroll_deduction' &&
            method !== 'benefit_card',
        ) ?? [],
    is_active: account?.is_active ?? true,
  }
  return {
    ...defaults,
    ...initialValues,
    ...(fixedAccountType ? { account_type: fixedAccountType } : {}),
  }
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Não foi possível salvar a conta.'
}

export function BankAccountFormDialog({
  open,
  account,
  fixedAccountType,
  userId,
  isSaving,
  presentation = 'dialog',
  formRef,
  initialValues,
  onValuesChange,
  onAdvance,
  onOpenChange,
  onSave,
}: BankAccountFormDialogProps) {
  const [saveError, setSaveError] = useState<string | null>(null)
  const [isLogoPickerOpen, setIsLogoPickerOpen] = useState(false)
  const [selectedLogoFile, setSelectedLogoFile] = useState<File | null>(null)
  const [localLogoUrl, setLocalLogoUrl] = useState<string | null>(null)
  const manualLogoSelection = useRef(Boolean(account?.image_source))
  const form = useForm<BankAccountFormValues>({
    resolver: zodResolver(bankAccountFormSchema),
    mode: 'onChange',
    defaultValues: getDefaultValues(account, fixedAccountType, initialValues),
  })

  useEffect(() => {
    form.reset(getDefaultValues(account, fixedAccountType, initialValues))
    if (account?.image_source) {
      manualLogoSelection.current = true
    }
  }, [account, fixedAccountType, form, initialValues])

  useEffect(() => {
    if (!onValuesChange) return
    onValuesChange(form.getValues())
    const subscription = form.watch((values) => onValuesChange(values))
    return () => subscription.unsubscribe()
  }, [form, onValuesChange])

  const imageKey =
    useWatch({ control: form.control, name: 'image_key' }) ?? ''
  const accountName = useWatch({ control: form.control, name: 'name' }) ?? ''
  const bankName = useWatch({ control: form.control, name: 'bank_name' }) ?? ''
  const accountType = useWatch({ control: form.control, name: 'account_type' })
  const isActive = useWatch({ control: form.control, name: 'is_active' })
  const color = useWatch({ control: form.control, name: 'color' })
  const selectedLogo = getBankLogoAsset(imageKey)
  const existingImageQuery = useBankAccountImageUrl(
    userId,
    account?.image_source === 'upload' ? account.image_path : null,
  )
  const errors = form.formState.errors
  const hasUploadedLogo =
    selectedLogoFile !== null ||
    (imageKey === uploadedBankLogoKey &&
      account?.image_source === 'upload')

  useEffect(
    () => () => {
      if (localLogoUrl) {
        URL.revokeObjectURL(localLogoUrl)
      }
    },
    [localLogoUrl],
  )

  useEffect(() => {
    if (manualLogoSelection.current) {
      return
    }

    const matchingLogoKey =
      findBankLogoKey(bankName) ?? findBankLogoKey(accountName)
    if (!matchingLogoKey) {
      return
    }

    const matchingLogo = getBankLogoAsset(matchingLogoKey)
    if (!matchingLogo) {
      return
    }

    form.setValue('image_key', matchingLogoKey, {
      shouldDirty: true,
      shouldValidate: true,
    })
    form.setValue('color', matchingLogo.backgroundColor, {
      shouldDirty: true,
      shouldValidate: true,
    })
  }, [accountName, bankName, form])

  async function submit(values: BankAccountFormValues) {
    setSaveError(null)

    try {
      if (presentation === 'embedded') {
        if (!onAdvance) {
          throw new Error('A ação para avançar não foi configurada.')
        }
        await onAdvance(values)
        return
      }
      if (!onSave) {
        throw new Error('A ação para salvar a conta não foi configurada.')
      }
      await onSave(values, selectedLogoFile)
      onOpenChange(false)
    } catch (error) {
      setSaveError(getErrorMessage(error))
    }
  }

  function selectCatalogLogo(imageKey: string) {
    manualLogoSelection.current = true
    setSelectedLogoFile(null)
    setLocalLogoUrl(null)
    form.setValue('image_key', imageKey, {
      shouldDirty: true,
      shouldValidate: true,
    })
    const logo = getBankLogoAsset(imageKey)
    if (logo) {
      form.setValue('color', logo.backgroundColor, {
        shouldDirty: true,
        shouldValidate: true,
      })
    }
    setIsLogoPickerOpen(false)
  }

  function selectUploadedLogo(file: File) {
    manualLogoSelection.current = true
    setSelectedLogoFile(file)
    if (typeof URL.createObjectURL === 'function') {
      setLocalLogoUrl(URL.createObjectURL(file))
    } else {
      setLocalLogoUrl(null)
    }
    form.setValue('image_key', uploadedBankLogoKey, {
      shouldDirty: true,
      shouldValidate: true,
    })
  }

  function removeLogo() {
    manualLogoSelection.current = true
    setSelectedLogoFile(null)
    setLocalLogoUrl(null)
    form.setValue('image_key', '', {
      shouldDirty: true,
      shouldValidate: true,
    })
    setIsLogoPickerOpen(false)
  }

  const logoPreviewUrl =
    localLogoUrl ??
    (imageKey === uploadedBankLogoKey ? existingImageQuery.data : undefined)

  const formContent = (
    <form
      ref={presentation === 'embedded' ? formRef : undefined}
      className="space-y-4"
      noValidate
      onSubmit={form.handleSubmit(submit)}
    >
          <div className="flex items-start gap-3">
            <Button
              type="button"
              variant="outline"
              aria-label="Selecionar logo da conta"
              disabled={isSaving}
              className="size-16 shrink-0 border-2 bg-card p-2"
              style={{
                borderColor: color || undefined,
              }}
              onClick={() => setIsLogoPickerOpen(true)}
            >
              {selectedLogo ? (
                <img
                  src={selectedLogo.src}
                  alt=""
                  className="max-h-full max-w-full object-contain"
                />
              ) : logoPreviewUrl ? (
                <img
                  src={logoPreviewUrl}
                  alt=""
                  className="max-h-full max-w-full object-contain"
                />
              ) : imageKey === uploadedBankLogoKey &&
                existingImageQuery.isError ? (
                <ImageOff
                  size={20}
                  aria-hidden="true"
                  className="text-muted-foreground"
                />
              ) : (
                <span className="flex flex-col items-center gap-1 text-[10px] text-muted-foreground">
                  <ImagePlus size={19} aria-hidden="true" />
                  Logo
                </span>
              )}
            </Button>

            <div className="grid min-w-0 flex-1 gap-4 sm:grid-cols-2">
              <FormField
                id="bank-account-name"
                label="Nome"
                error={errors.name?.message}
              >
                <Input
                  id="bank-account-name"
                  autoFocus
                  maxLength={80}
                  placeholder="Ex.: Conta principal"
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={
                    errors.name ? 'bank-account-name-error' : undefined
                  }
                  {...form.register('name')}
                />
              </FormField>

              <FormField
                id="bank-account-bank-name"
                label="Instituição (opcional)"
                error={errors.bank_name?.message}
              >
                <Input
                  id="bank-account-bank-name"
                  maxLength={100}
                  placeholder="Ex.: Itaú"
                  aria-invalid={Boolean(errors.bank_name)}
                  aria-describedby={
                    errors.bank_name
                      ? 'bank-account-bank-name-error'
                      : undefined
                  }
                  {...form.register('bank_name')}
                />
              </FormField>
            </div>
          </div>

          {existingImageQuery.isError && !localLogoUrl && (
            <p role="alert" className="text-xs text-destructive">
              Não foi possível carregar a logo enviada. Você pode selecionar
              outra imagem.
            </p>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {!fixedAccountType && (
              <FormField
                id="bank-account-type"
                label="Tipo de conta"
                error={errors.account_type?.message}
              >
                <Select
                  id="bank-account-type"
                  value={accountType}
                  options={accountTypeOptions}
                  aria-label="Tipo de conta"
                  aria-invalid={Boolean(errors.account_type)}
                  onValueChange={(value) => {
                    const selectedType = bankAccountTypes.find(
                      (type) => type === value,
                    )
                    if (selectedType) {
                      form.setValue('account_type', selectedType, {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                    }
                  }}
                />
              </FormField>
            )}
            <FormField
              id="bank-account-color"
              label="Cor da conta"
              error={errors.color?.message}
              labelAction={
                <Tooltip
                  type="Information"
                  content="A cor identifica visualmente a conta e é usada apenas em efeitos de destaque da interface."
                  className="[&>button]:size-6"
                />
              }
            >
              <Controller
                control={form.control}
                name="color"
                render={({ field }) => (
                  <ColorInput
                    id="bank-account-color"
                    value={field.value}
                    onValueChange={field.onChange}
                    ref={field.ref}
                    aria-invalid={Boolean(errors.color)}
                    aria-describedby={
                      errors.color ? 'bank-account-color-error' : undefined
                    }
                  />
                )}
              />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              id="bank-account-initial-balance"
              label="Saldo inicial"
              error={errors.initial_balance?.message}
            >
              <Controller
                control={form.control}
                name="initial_balance"
                render={({ field }) => (
                  <CurrencyInput
                    id="bank-account-initial-balance"
                    value={field.value}
                    onValueChange={field.onChange}
                    onBlur={field.onBlur}
                    ref={field.ref}
                    aria-invalid={Boolean(errors.initial_balance)}
                    aria-describedby={
                      errors.initial_balance
                        ? 'bank-account-initial-balance-error'
                        : undefined
                    }
                  />
                )}
              />
            </FormField>

            <FormField
              id="bank-account-initial-balance-date"
              label="Data de referência"
              error={errors.initial_balance_date?.message}
            >
              <Controller
                control={form.control}
                name="initial_balance_date"
                render={({ field }) => (
                  <DatePicker
                    id="bank-account-initial-balance-date"
                    value={field.value}
                    onValueChange={field.onChange}
                    onBlur={field.onBlur}
                    ref={field.ref}
                    aria-invalid={Boolean(errors.initial_balance_date)}
                    aria-describedby={
                      errors.initial_balance_date
                        ? 'bank-account-initial-balance-date-error'
                        : undefined
                    }
                  />
                )}
              />
              <p className="text-xs text-muted-foreground">
                Movimentações liquidadas nesta data também entram no cálculo
                do saldo.
              </p>
            </FormField>
          </div>

          {account && (
            <SwitchField
              id="bank-account-active"
              label={isActive ? 'Conta ativa' : 'Conta arquivada'}
              description="Contas arquivadas continuam preservadas."
              checked={isActive}
              disabled={isSaving}
              onCheckedChange={(checked) =>
                form.setValue('is_active', checked, {
                  shouldDirty: true,
                  shouldValidate: true,
                })
              }
            />
          )}

          {fixedAccountType === 'benefits' ? (
            <p className="text-xs text-muted-foreground">
              As movimentações desta conta usam cartão de benefícios.
            </p>
          ) : (
            <section className="space-y-3">
              <div>
                <h3 className="text-sm font-medium">
                  Formas de pagamento habilitadas
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Crédito é habilitado separadamente quando a conta possui uma
                  conta de crédito vinculada.
                </p>
              </div>
              <Controller
                control={form.control}
                name="payment_methods"
                render={({ field }) => (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {[
                      ['pix', 'Pix'],
                      ['debit', 'Cartão de débito'],
                      ['bank_transfer', 'Transferência bancária'],
                      ['direct_debit', 'Débito automático'],
                      ['boleto', 'Boleto'],
                      ['cash', 'Dinheiro'],
                      ['other', 'Outro'],
                    ].map(([value, label]) => (
                      <Checkbox
                        key={value}
                        label={label}
                        checked={field.value.includes(
                          value as BankAccountFormValues['payment_methods'][number],
                        )}
                        onChange={(event) => {
                          const selectedValue =
                            value as BankAccountFormValues['payment_methods'][number]
                          field.onChange(
                            event.currentTarget.checked
                              ? [...field.value, selectedValue]
                              : field.value.filter(
                                  (method) => method !== selectedValue,
                                ),
                          )
                        }}
                      />
                    ))}
                  </div>
                )}
              />
            </section>
          )}

          <FormValidationSummary errors={errors} submitted={form.formState.submitCount > 0} />
          {saveError && (
            <p role="alert" className="text-sm text-destructive">
              {saveError}
            </p>
          )}

          {presentation === 'dialog' && (
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                disabled={isSaving}
                onClick={() => onOpenChange(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving
                  ? 'Salvando...'
                  : account
                    ? 'Salvar alterações'
                    : 'Criar conta'}
              </Button>
            </div>
          )}
    </form>
  )

  return (
    <>
      {presentation === 'embedded' ? (
        formContent
      ) : (
        <Dialog
          open={open}
          title={
            fixedAccountType === 'benefits'
              ? account
                ? 'Editar conta de benefícios'
                : 'Nova conta de benefícios'
              : account
                ? 'Editar conta bancária'
                : 'Nova conta bancária'
          }
          onOpenChange={onOpenChange}
          className="max-w-xl"
        >
          {formContent}
        </Dialog>
      )}

      <BankLogoPickerDialog
        open={isLogoPickerOpen}
        selectedLogoKey={imageKey}
        hasUploadedLogo={hasUploadedLogo}
        onOpenChange={setIsLogoPickerOpen}
        onSelectCatalogLogo={selectCatalogLogo}
        onSelectUpload={selectUploadedLogo}
        onRemoveLogo={removeLogo}
      />
    </>
  )
}
