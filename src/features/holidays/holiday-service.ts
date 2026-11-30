import { createSupabaseClient } from '@/lib/supabase/client'
import type {
  Tables,
  TablesInsert,
} from '@/lib/supabase/database.types'

export type Holiday = Tables<'holidays'>
export type HolidayInput = Pick<
  TablesInsert<'holidays'>,
  'date' | 'description' | 'is_active'
>

export async function getHolidays(userId: string): Promise<Holiday[]> {
  const { data, error } = await createSupabaseClient()
    .from('holidays')
    .select('*')
    .eq('user_id', userId)
    .order('date')

  if (error) {
    throw error
  }

  return data
}

export async function createHoliday(input: HolidayInput): Promise<Holiday> {
  const { data, error } = await createSupabaseClient()
    .from('holidays')
    .insert(input)
    .select('*')
    .single()

  if (error) {
    throw error
  }

  return data
}

export async function updateHoliday(
  userId: string,
  holidayId: string,
  changes: Partial<HolidayInput>,
): Promise<Holiday> {
  const { data, error } = await createSupabaseClient()
    .from('holidays')
    .update(changes)
    .eq('user_id', userId)
    .eq('id', holidayId)
    .select('*')
    .single()

  if (error) {
    throw error
  }

  return data
}
