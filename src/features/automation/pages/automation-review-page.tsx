import { AutomationInbox } from '@/features/automation/components/automation-inbox'

type AutomationReviewPageProps = {
  userId: string
}

export function AutomationReviewPage({ userId }: AutomationReviewPageProps) {
  return (
    <section
      aria-labelledby="automation-review-heading"
      className="flex min-h-[calc(100dvh-7rem)] flex-col pb-8 lg:min-h-[calc(100dvh-6rem)]"
    >
      <div className="mb-5">
        <p className="text-sm font-medium text-primary">Central de mensagens</p>
        <h1
          id="automation-review-heading"
          className="text-2xl font-semibold tracking-tight"
        >
          Notificações
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Notificações inseridas e itens que aguardam contexto, exceto os arquivados.
        </p>
      </div>

      <AutomationInbox userId={userId} />
    </section>
  )
}
