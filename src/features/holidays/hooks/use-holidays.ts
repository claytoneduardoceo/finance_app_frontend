import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createHoliday,
  getHolidays,
  updateHoliday,
  type Holiday,
  type HolidayInput,
} from '@/features/holidays/holiday-service'

export function useHolidays(userId: string) {
  const queryClient = useQueryClient()
  const queryKey = ['holidays', userId]
  const query = useQuery({
    queryKey,
    queryFn: () => getHolidays(userId),
  })
  const mutation = useMutation({
    mutationFn: (input:
      | { kind: 'create'; values: HolidayInput }
      | { kind: 'update'; id: string; values: Partial<HolidayInput> },
    ): Promise<Holiday> =>
      input.kind === 'create'
        ? createHoliday(input.values)
        : updateHoliday(userId, input.id, input.values),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey })
    },
  })

  return {
    ...query,
    createHoliday: (values: HolidayInput) =>
      mutation.mutateAsync({ kind: 'create', values }),
    updateHoliday: (id: string, values: Partial<HolidayInput>) =>
      mutation.mutateAsync({ kind: 'update', id, values }),
    isSaving: mutation.isPending,
  }
}
