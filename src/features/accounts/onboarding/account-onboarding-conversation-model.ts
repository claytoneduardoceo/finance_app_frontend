import { z } from 'zod'

const conversationMessageSchema = z.object({
  id: z.string(),
  role: z.enum(['assistant', 'user']),
  content: z.string(),
  item_ids: z.array(z.string()),
  created_at: z.string(),
  kind: z.enum(['question', 'response', 'user']).optional(),
  quick_replies: z.array(z.string()).optional(),
  context_key: z.string().optional(),
})

const conversationUpdatesSchema = z.object({
  direction: z.enum(['income', 'expense', 'transfer']).nullable().optional(),
  category_id: z.string().nullable().optional(),
  payment_method: z.enum([
    'cash',
    'pix',
    'debit',
    'credit',
    'bank_transfer',
    'direct_debit',
    'payroll_deduction',
    'benefit_card',
    'boleto',
    'other',
  ]).nullable().optional(),
  name: z.string().trim().min(1).max(100).optional(),
})

export const pendingConversationDecisionSchema = z.object({
  item_ids: z.array(z.string()).min(1),
  intent: z.enum(['apply', 'ignore']),
  summary: z.string().trim().min(1).max(500),
  updates: conversationUpdatesSchema,
})

export const accountOnboardingConversationStateSchema = z.object({
  messages: z.array(conversationMessageSchema).max(100),
  pending_decision: pendingConversationDecisionSchema.nullable(),
})

export type AccountOnboardingConversationMessage = z.infer<
  typeof conversationMessageSchema
>
export type AccountOnboardingConversationState = z.infer<
  typeof accountOnboardingConversationStateSchema
>
export type PendingConversationDecision = z.infer<
  typeof pendingConversationDecisionSchema
>

export const emptyAccountOnboardingConversationState:
  AccountOnboardingConversationState = {
    messages: [],
    pending_decision: null,
  }
