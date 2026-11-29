import { useQuery } from '@tanstack/react-query'
import { CircleCheck, CircleX, LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function SupabaseConnectionStatus() {
  const connectionQuery = useQuery({
    queryKey: ['supabase', 'connection'],
    queryFn: async ({ signal }) => {
      const { checkSupabaseConnection } = await import('@/lib/supabase/client')
      await checkSupabaseConnection(signal)
      return true
    },
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
    retry: 0,
  })

  const Icon = connectionQuery.isPending
    ? LoaderCircle
    : connectionQuery.isError
      ? CircleX
      : CircleCheck
  const statusLabel = connectionQuery.isPending
    ? 'Verificando conexão...'
    : connectionQuery.isError
      ? 'Sem conexão'
      : 'Conectado'
  const statusColor = connectionQuery.isPending
    ? 'text-muted-foreground'
    : connectionQuery.isError
      ? 'text-red-600 dark:text-red-400'
      : 'text-emerald-700 dark:text-emerald-400'

  return (
    <section
      aria-label="Status de conexão do Supabase"
      className="mx-auto mb-2 flex w-full max-w-3xl flex-col gap-3 rounded-xl border border-border bg-card p-4 text-left shadow-sm sm:flex-row sm:items-center sm:justify-between"
    >
      <div role="status" aria-live="polite" className={`flex items-center gap-3 ${statusColor}`}>
        <Icon
          size={20}
          aria-hidden="true"
          className={connectionQuery.isPending ? 'animate-spin' : undefined}
        />
        <div>
          <p className="text-sm font-medium">Conexão com Supabase</p>
          <p className="text-sm">{statusLabel}</p>
        </div>
      </div>

      <div className="flex flex-col items-start gap-1 sm:items-end">
        {connectionQuery.isError && (
          <p role="alert" className="max-w-md text-xs text-muted-foreground">
            {connectionQuery.error.message}
          </p>
        )}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => void connectionQuery.refetch()}
          disabled={connectionQuery.isFetching}
        >
          {connectionQuery.isFetching ? 'Verificando...' : 'Verificar novamente'}
        </Button>
      </div>
    </section>
  )
}
