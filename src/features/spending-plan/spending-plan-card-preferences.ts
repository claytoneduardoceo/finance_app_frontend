import { createSupabaseClient } from '@/lib/supabase/client'
import type { Json } from '@/lib/supabase/database.types'

function isObject(value: Json | undefined): value is { [key: string]: Json | undefined } {
  return value !== undefined && value !== null && typeof value === 'object' && !Array.isArray(value)
}

export async function getSpendingPlanCardPreferences(userId: string): Promise<string[]> {
  const { data, error } = await createSupabaseClient()
    .from('profiles')
    .select('preferences')
    .eq('id', userId)
    .single()
  if (error) throw error
  if (!isObject(data.preferences)) throw new Error('As preferências salvas para esta conta são inválidas.')
  const spendingPlan = data.preferences.spendingPlan
  if (spendingPlan === undefined) return []
  if (!isObject(spendingPlan)) throw new Error('As preferências de orçamento são inválidas.')
  const order = spendingPlan.cardOrder
  if (order === undefined) return []
  if (!Array.isArray(order) || !order.every((value): value is string => typeof value === 'string') ||
    new Set(order).size !== order.length) {
    throw new Error('A ordem de preferência dos cartões é inválida.')
  }
  return order
}

export async function saveSpendingPlanCardPreferences(order: string[]): Promise<string[]> {
  const { data, error } = await createSupabaseClient().rpc('update_spending_plan_card_order', {
    p_card_account_ids: order,
  })
  if (error) throw error
  return data
}
