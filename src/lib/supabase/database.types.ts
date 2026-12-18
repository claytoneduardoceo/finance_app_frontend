
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "account_onboarding_drafts": {
                  Row: {
                    "account_form_values": NonNullable<Json>,"completed_at": string | null,"conversation_state": NonNullable<Json>,"created_at": string,"created_bank_account_id": string | null,"credit_onboarding_data": Json | null,"current_step": number,"extracted_text": string,"id": string,"source_file_name": string,"source_file_type": string,"statement_period_end": string,"statement_period_start": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_form_values": NonNullable<Json>,"completed_at"?: string | null,"conversation_state"?: NonNullable<Json>,"created_at"?: string,"created_bank_account_id"?: string | null,"credit_onboarding_data"?: Json | null,"current_step"?: number,"extracted_text": string,"id"?: string,"source_file_name": string,"source_file_type": string,"statement_period_end": string,"statement_period_start": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "account_form_values"?: NonNullable<Json>,"completed_at"?: string | null,"conversation_state"?: NonNullable<Json>,"created_at"?: string,"created_bank_account_id"?: string | null,"credit_onboarding_data"?: Json | null,"current_step"?: number,"extracted_text"?: string,"id"?: string,"source_file_name"?: string,"source_file_type"?: string,"statement_period_end"?: string,"statement_period_start"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "account_onboarding_drafts_created_bank_account_id_fkey"
      columns: ["created_bank_account_id"]
isOneToOne: false
      referencedRelation: "bank_accounts"
      referencedColumns: ["id"]
    }
                  ]
                },"account_onboarding_items": {
                  Row: {
                    "created_at": string,"data": NonNullable<Json>,"draft_id": string,"group_key": string | null,"id": string,"review_status": string,"source_key": string,"stage": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"data": NonNullable<Json>,"draft_id": string,"group_key"?: string | null,"id"?: string,"review_status": string,"source_key": string,"stage": number,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"data"?: NonNullable<Json>,"draft_id"?: string,"group_key"?: string | null,"id"?: string,"review_status"?: string,"source_key"?: string,"stage"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "account_onboarding_items_draft_same_user_fkey"
      columns: ["user_id","draft_id"]
isOneToOne: false
      referencedRelation: "account_onboarding_drafts"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"automation_candidates": {
                  Row: {
                    "candidate_number": number,"candidate_type": string | null,"created_at": string,"credit_card_invoice_id": string | null,"extracted_data": NonNullable<Json>,"extraction_confidence": number | null,"id": string,"ingestion_event_id": string,"mapping_confidence": number | null,"missing_fields": (string)[],"read_at": string | null,"status": string,"transaction_id": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "candidate_number": number,"candidate_type"?: string | null,"created_at"?: string,"credit_card_invoice_id"?: string | null,"extracted_data"?: NonNullable<Json>,"extraction_confidence"?: number | null,"id"?: string,"ingestion_event_id": string,"mapping_confidence"?: number | null,"missing_fields"?: (string)[],"read_at"?: string | null,"status"?: string,"transaction_id"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "candidate_number"?: number,"candidate_type"?: string | null,"created_at"?: string,"credit_card_invoice_id"?: string | null,"extracted_data"?: NonNullable<Json>,"extraction_confidence"?: number | null,"id"?: string,"ingestion_event_id"?: string,"mapping_confidence"?: number | null,"missing_fields"?: (string)[],"read_at"?: string | null,"status"?: string,"transaction_id"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "automation_candidates_event_same_user_fkey"
      columns: ["user_id","ingestion_event_id"]
isOneToOne: false
      referencedRelation: "automation_ingestion_events"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "automation_candidates_transaction_same_user_fkey"
      columns: ["user_id","transaction_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "automation_candidates_invoice_same_user_fkey"
      columns: ["user_id","credit_card_invoice_id"]
isOneToOne: false
      referencedRelation: "credit_card_invoices"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"automation_exception_rule_targets": {
                  Row: {
                    "auto_settle_confidence_threshold": number | null,"bank_account_id": string | null,"bank_card_id": string | null,"card_account_id": string | null,"category_id": string | null,"created_at": string,"description_value": string | null,"id": string,"payment_method": Database["public"]['Enums']["transaction_payment_method"] | null,"recurring_series_id": string | null,"rule_id": string,"target_type": string,"transaction_direction": Database["public"]['Enums']["transaction_direction"] | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auto_settle_confidence_threshold"?: number | null,"bank_account_id"?: string | null,"bank_card_id"?: string | null,"card_account_id"?: string | null,"category_id"?: string | null,"created_at"?: string,"description_value"?: string | null,"id"?: string,"payment_method"?: Database["public"]['Enums']["transaction_payment_method"] | null,"recurring_series_id"?: string | null,"rule_id": string,"target_type": string,"transaction_direction"?: Database["public"]['Enums']["transaction_direction"] | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "auto_settle_confidence_threshold"?: number | null,"bank_account_id"?: string | null,"bank_card_id"?: string | null,"card_account_id"?: string | null,"category_id"?: string | null,"created_at"?: string,"description_value"?: string | null,"id"?: string,"payment_method"?: Database["public"]['Enums']["transaction_payment_method"] | null,"recurring_series_id"?: string | null,"rule_id"?: string,"target_type"?: string,"transaction_direction"?: Database["public"]['Enums']["transaction_direction"] | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "automation_exception_rule_targets_bank_account_same_user_fkey"
      columns: ["user_id","bank_account_id"]
isOneToOne: false
      referencedRelation: "bank_accounts"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "automation_exception_rule_targets_bank_card_same_account_fkey"
      columns: ["user_id","bank_account_id","bank_card_id"]
isOneToOne: false
      referencedRelation: "bank_cards"
      referencedColumns: ["user_id","bank_account_id","id"]
    },{
      foreignKeyName: "automation_exception_rule_targets_card_account_same_user_fkey"
      columns: ["user_id","card_account_id"]
isOneToOne: false
      referencedRelation: "card_accounts"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "automation_exception_rule_targets_category_same_user_fkey"
      columns: ["user_id","category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "automation_exception_rule_targets_commitment_same_user_fkey"
      columns: ["user_id","recurring_series_id"]
isOneToOne: false
      referencedRelation: "recurring_series"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "automation_exception_rule_targets_rule_same_user_fkey"
      columns: ["user_id","rule_id"]
isOneToOne: false
      referencedRelation: "automation_exception_rules"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"automation_exception_rules": {
                  Row: {
                    "created_at": string,"enabled": boolean,"id": string,"match_mode": string,"match_value": string,"priority": number,"source": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"enabled"?: boolean,"id"?: string,"match_mode"?: string,"match_value": string,"priority"?: number,"source"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"enabled"?: boolean,"id"?: string,"match_mode"?: string,"match_value"?: string,"priority"?: number,"source"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"automation_ingestion_events": {
                  Row: {
                    "created_at": string,"id": string,"idempotency_key": string,"payload_hash": string,"processed_at": string | null,"processing_claim_id": string | null,"processing_result": Json | null,"processing_status": string,"source": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"idempotency_key": string,"payload_hash": string,"processed_at"?: string | null,"processing_claim_id"?: string | null,"processing_result"?: Json | null,"processing_status"?: string,"source": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"idempotency_key"?: string,"payload_hash"?: string,"processed_at"?: string | null,"processing_claim_id"?: string | null,"processing_result"?: Json | null,"processing_status"?: string,"source"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"automation_ingestion_logs": {
                  Row: {
                    reprocessing_history: NonNullable<Json>
                    "error_code": string | null,"id": string,"ingestion_event_id": string,"outcome": string,"payload_hash": string,"raw_request": string | null,"raw_request_expires_at": string,"received_at": string,"request_origin": string,"source": string,"token_id": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    reprocessing_history?: NonNullable<Json>
                    "error_code"?: string | null,"id"?: string,"ingestion_event_id": string,"outcome": string,"payload_hash": string,"raw_request"?: string | null,"raw_request_expires_at"?: string,"received_at"?: string,"request_origin"?: string,"source": string,"token_id"?: string | null,"user_id": string
                  }
                  Update: {
                    reprocessing_history?: NonNullable<Json>
                    "error_code"?: string | null,"id"?: string,"ingestion_event_id"?: string,"outcome"?: string,"payload_hash"?: string,"raw_request"?: string | null,"raw_request_expires_at"?: string,"received_at"?: string,"request_origin"?: string,"source"?: string,"token_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "automation_ingestion_logs_event_same_user_fkey"
      columns: ["user_id","ingestion_event_id"]
isOneToOne: false
      referencedRelation: "automation_ingestion_events"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "automation_ingestion_logs_token_same_user_fkey"
      columns: ["user_id","token_id"]
isOneToOne: false
      referencedRelation: "automation_ingestion_tokens"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"automation_ingestion_tokens": {
                  Row: {
                    "created_at": string,"id": string,"label": string,"last_used_at": string | null,"rate_limit_window_started_at": string | null,"requests_in_window": number,"revoked_at": string | null,"token_hash": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"label": string,"last_used_at"?: string | null,"rate_limit_window_started_at"?: string | null,"requests_in_window"?: number,"revoked_at"?: string | null,"token_hash": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"label"?: string,"last_used_at"?: string | null,"rate_limit_window_started_at"?: string | null,"requests_in_window"?: number,"revoked_at"?: string | null,"token_hash"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"automation_source_contexts": {
                  Row: {
                    "base_context": string,"created_at": string,"enabled": boolean,"id": string,"key_mappings": NonNullable<Json>,"source": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "base_context"?: string,"created_at"?: string,"enabled"?: boolean,"id"?: string,"key_mappings"?: NonNullable<Json>,"source": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "base_context"?: string,"created_at"?: string,"enabled"?: boolean,"id"?: string,"key_mappings"?: NonNullable<Json>,"source"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"bank_accounts": {
                  Row: {
                    "account_type": string,"bank_name": string | null,"color": string | null,"created_at": string,"id": string,"image_key": string | null,"image_path": string | null,"image_source": string | null,"initial_balance": number,"initial_balance_date": string,"is_active": boolean,"name": string,"payment_methods": (Database["public"]['Enums']["transaction_payment_method"])[],"sort_order": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_type": string,"bank_name"?: string | null,"color"?: string | null,"created_at"?: string,"id"?: string,"image_key"?: string | null,"image_path"?: string | null,"image_source"?: string | null,"initial_balance": number,"initial_balance_date": string,"is_active"?: boolean,"name": string,"payment_methods"?: (Database["public"]['Enums']["transaction_payment_method"])[],"sort_order"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "account_type"?: string,"bank_name"?: string | null,"color"?: string | null,"created_at"?: string,"id"?: string,"image_key"?: string | null,"image_path"?: string | null,"image_source"?: string | null,"initial_balance"?: number,"initial_balance_date"?: string,"is_active"?: boolean,"name"?: string,"payment_methods"?: (Database["public"]['Enums']["transaction_payment_method"])[],"sort_order"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"bank_cards": {
                  Row: {
                    "bank_account_id": string,"created_at": string,"id": string,"is_active": boolean,"last_four_digits": string,"name": string | null,"payment_methods": (Database["public"]['Enums']["transaction_payment_method"])[],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bank_account_id": string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"last_four_digits": string,"name"?: string | null,"payment_methods"?: (Database["public"]['Enums']["transaction_payment_method"])[],"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "bank_account_id"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"last_four_digits"?: string,"name"?: string | null,"payment_methods"?: (Database["public"]['Enums']["transaction_payment_method"])[],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "bank_cards_bank_account_same_user_fkey"
      columns: ["user_id","bank_account_id"]
isOneToOne: false
      referencedRelation: "bank_accounts"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"benefit_budgets": {
                  Row: {
                    "amount": number,"bank_account_id": string,"created_at": string,"end_date": string,"id": string,"start_date": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"bank_account_id": string,"created_at"?: string,"end_date": string,"id"?: string,"start_date": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "amount"?: number,"bank_account_id"?: string,"created_at"?: string,"end_date"?: string,"id"?: string,"start_date"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "benefit_budgets_account_same_user_fkey"
      columns: ["user_id","bank_account_id"]
isOneToOne: false
      referencedRelation: "bank_accounts"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"card_accounts": {
                  Row: {
                    "bank_account_id": string | null,"closing_day": number | null,"created_at": string,"credit_limit": number | null,"current_limit": number | null,"due_date_rule": Json | null,"due_day": number | null,"id": string,"institution_name": string,"is_active": boolean,"name": string,"settings": NonNullable<Json>,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bank_account_id"?: string | null,"closing_day"?: number | null,"created_at"?: string,"credit_limit"?: number | null,"current_limit"?: number | null,"due_date_rule"?: Json | null,"due_day"?: number | null,"id"?: string,"institution_name": string,"is_active"?: boolean,"name": string,"settings"?: NonNullable<Json>,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "bank_account_id"?: string | null,"closing_day"?: number | null,"created_at"?: string,"credit_limit"?: number | null,"current_limit"?: number | null,"due_date_rule"?: Json | null,"due_day"?: number | null,"id"?: string,"institution_name"?: string,"is_active"?: boolean,"name"?: string,"settings"?: NonNullable<Json>,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "card_accounts_bank_account_same_user_fkey"
      columns: ["user_id","bank_account_id"]
isOneToOne: false
      referencedRelation: "bank_accounts"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"categories": {
                  Row: {
                    "base_category_id": string | null,"category_type": Database["public"]['Enums']["category_type"],"color": string,"created_at": string,"icon": string,"id": string,"is_active": boolean,"name": string,"sort_order": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "base_category_id"?: string | null,"category_type": Database["public"]['Enums']["category_type"],"color": string,"created_at"?: string,"icon": string,"id"?: string,"is_active"?: boolean,"name": string,"sort_order"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "base_category_id"?: string | null,"category_type"?: Database["public"]['Enums']["category_type"],"color"?: string,"created_at"?: string,"icon"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"sort_order"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "categories_base_category_id_fkey"
      columns: ["base_category_id"]
isOneToOne: false
      referencedRelation: "categories_base"
      referencedColumns: ["id"]
    }
                  ]
                },"categories_base": {
                  Row: {
                    "category_type": Database["public"]['Enums']["category_type"],"color": string,"created_at": string,"icon": string,"id": string,"is_active": boolean,"name": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_type": Database["public"]['Enums']["category_type"],"color": string,"created_at"?: string,"icon": string,"id"?: string,"is_active"?: boolean,"name": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "category_type"?: Database["public"]['Enums']["category_type"],"color"?: string,"created_at"?: string,"icon"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"competence_spending_plans": {
                  Row: {
                    "month_start": string,"release_windows": NonNullable<Json>,"reserve_amount": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "month_start": string,"release_windows"?: NonNullable<Json>,"reserve_amount"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "month_start"?: string,"release_windows"?: NonNullable<Json>,"reserve_amount"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"credit_card_invoice_payments": {
                  Row: {
                    "amount": number,"bank_account_id": string,"created_at": string,"id": string,"invoice_id": string,"notes": string | null,"paid_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"bank_account_id": string,"created_at"?: string,"id"?: string,"invoice_id": string,"notes"?: string | null,"paid_at": string,"user_id"?: string
                  }
                  Update: {
                    "amount"?: number,"bank_account_id"?: string,"created_at"?: string,"id"?: string,"invoice_id"?: string,"notes"?: string | null,"paid_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "credit_card_invoice_payments_bank_same_user_fkey"
      columns: ["user_id","bank_account_id"]
isOneToOne: false
      referencedRelation: "bank_accounts"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "credit_card_invoice_payments_invoice_same_user_fkey"
      columns: ["user_id","invoice_id"]
isOneToOne: false
      referencedRelation: "credit_card_invoices"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"credit_card_invoices": {
                  Row: {
                    "archived_at": string | null,"card_account_id": string,"closing_date": string,"closing_day": number,"created_at": string,"due_date": string,"due_date_override": string | null,"due_date_rule": NonNullable<Json>,"due_day": number,"id": string,"period_start": string,"reference_month": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"card_account_id": string,"closing_date": string,"closing_day": number,"created_at"?: string,"due_date": string,"due_date_override"?: string | null,"due_date_rule": NonNullable<Json>,"due_day": number,"id"?: string,"period_start": string,"reference_month": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"card_account_id"?: string,"closing_date"?: string,"closing_day"?: number,"created_at"?: string,"due_date"?: string,"due_date_override"?: string | null,"due_date_rule"?: NonNullable<Json>,"due_day"?: number,"id"?: string,"period_start"?: string,"reference_month"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "credit_card_invoices_card_same_user_fkey"
      columns: ["user_id","card_account_id"]
isOneToOne: false
      referencedRelation: "card_accounts"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"financial_entry_corrections": {
          Row: {
            id: string
            user_id: string
            transaction_id: string
            reason: string
            original_status: Database["public"]["Enums"]["transaction_status"]
            removed_updated_at: string
            restored_at: string | null
            created_at: string
            updated_at: string
          }
          Insert: {
            id?: string
            user_id: string
            transaction_id: string
            reason: string
            original_status: Database["public"]["Enums"]["transaction_status"]
            removed_updated_at: string
            restored_at?: string | null
            created_at?: string
            updated_at?: string
          }
          Update: {
            id?: string
            user_id?: string
            transaction_id?: string
            reason?: string
            original_status?: Database["public"]["Enums"]["transaction_status"]
            removed_updated_at?: string
            restored_at?: string | null
            created_at?: string
            updated_at?: string
          }
          Relationships: [{
            foreignKeyName: "financial_entry_corrections_transaction_fkey"
            columns: ["user_id", "transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["user_id", "id"]
          }]
                },"financial_import_batch_items": {
                  Row: {
                    "batch_id": string,"created_at": string,"id": string,"series_id": string | null,"snapshot": NonNullable<Json>,"transaction_id": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "batch_id": string,"created_at"?: string,"id"?: string,"series_id"?: string | null,"snapshot"?: NonNullable<Json>,"transaction_id"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "batch_id"?: string,"created_at"?: string,"id"?: string,"series_id"?: string | null,"snapshot"?: NonNullable<Json>,"transaction_id"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "financial_import_batch_items_user_id_batch_id_fkey"
      columns: ["user_id","batch_id"]
isOneToOne: false
      referencedRelation: "financial_import_batches"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "financial_import_batch_items_user_id_series_id_fkey"
      columns: ["user_id","series_id"]
isOneToOne: false
      referencedRelation: "recurring_series"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "financial_import_batch_items_user_id_transaction_id_fkey"
      columns: ["user_id","transaction_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"financial_import_batches": {
                  Row: {
                    "bank_account_id": string,"card_account_id": string | null,"created_at": string,"id": string,"item_count": number,"last_reverted_at": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bank_account_id": string,"card_account_id"?: string | null,"created_at"?: string,"id"?: string,"item_count"?: number,"last_reverted_at"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "bank_account_id"?: string,"card_account_id"?: string | null,"created_at"?: string,"id"?: string,"item_count"?: number,"last_reverted_at"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "financial_import_batches_user_id_bank_account_id_fkey"
      columns: ["user_id","bank_account_id"]
isOneToOne: false
      referencedRelation: "bank_accounts"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "financial_import_batches_user_id_card_account_id_fkey"
      columns: ["user_id","card_account_id"]
isOneToOne: false
      referencedRelation: "card_accounts"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"financial_series_generation_state": {
                  Row: {
                    "adjusted_amount": number | null,"adjusted_sequence": number | null,"anchor_date": string | null,"anchor_sequence": number | null,"original_prior_amount": number | null,"series_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "adjusted_amount"?: number | null,"adjusted_sequence"?: number | null,"anchor_date"?: string | null,"anchor_sequence"?: number | null,"original_prior_amount"?: number | null,"series_id": string,"user_id": string
                  }
                  Update: {
                    "adjusted_amount"?: number | null,"adjusted_sequence"?: number | null,"anchor_date"?: string | null,"anchor_sequence"?: number | null,"original_prior_amount"?: number | null,"series_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "financial_series_generation_state_user_id_series_id_fkey"
      columns: ["user_id","series_id"]
isOneToOne: false
      referencedRelation: "recurring_series"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"holidays": {
                  Row: {
                    "created_at": string,"date": string,"description": string,"id": string,"is_active": boolean,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"date": string,"description": string,"id"?: string,"is_active"?: boolean,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"date"?: string,"description"?: string,"id"?: string,"is_active"?: boolean,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"payroll_deduction_plans": {
                  Row: {
                    "first_income_sequence": number,"first_installment": number,"income_series_id": string,"series_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "first_income_sequence": number,"first_installment": number,"income_series_id": string,"series_id": string,"user_id": string
                  }
                  Update: {
                    "first_income_sequence"?: number,"first_installment"?: number,"income_series_id"?: string,"series_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payroll_deduction_plans_user_id_income_series_id_fkey"
      columns: ["user_id","income_series_id"]
isOneToOne: false
      referencedRelation: "recurring_series"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "payroll_deduction_plans_user_id_series_id_fkey"
      columns: ["user_id","series_id"]
isOneToOne: false
      referencedRelation: "recurring_series"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"display_name": string | null,"financial_tracking_start_month": string | null,"id": string,"preferences": NonNullable<Json>,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name"?: string | null,"financial_tracking_start_month"?: string | null,"id": string,"preferences"?: NonNullable<Json>,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string | null,"financial_tracking_start_month"?: string | null,"id"?: string,"preferences"?: NonNullable<Json>,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"recurring_series": {
                  Row: {
                    "amount": number | null,"amount_rule": Database["public"]['Enums']["transaction_amount_rule"],"auto_settle_from": string | null,"auto_settle_on_due_date": boolean,"bank_account_id": string | null,"bank_card_id": string | null,"budget_month_offset": number,"card_account_id": string | null,"category_id": string | null,"created_at": string,"deleted_at": string | null,"description": string | null,"destination_bank_account_id": string | null,"direction": Database["public"]['Enums']["transaction_direction"],"end_date": string | null,"frequency": Database["public"]['Enums']["transaction_recurrence_frequency"],"id": string,"installment_count": number | null,"installment_total": number | null,"interval_count": number,"is_active": boolean,"name": string,"payment_method": Database["public"]['Enums']["transaction_payment_method"] | null,"recurrence_kind": Database["public"]['Enums']["transaction_recurrence_kind"],"schedule_rule": NonNullable<Json>,"series_type": Database["public"]['Enums']["recurring_series_type"],"start_date": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount"?: number | null,"amount_rule"?: Database["public"]['Enums']["transaction_amount_rule"],"auto_settle_from"?: string | null,"auto_settle_on_due_date"?: boolean,"bank_account_id"?: string | null,"bank_card_id"?: string | null,"budget_month_offset"?: number,"card_account_id"?: string | null,"category_id"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"description"?: string | null,"destination_bank_account_id"?: string | null,"direction": Database["public"]['Enums']["transaction_direction"],"end_date"?: string | null,"frequency": Database["public"]['Enums']["transaction_recurrence_frequency"],"id"?: string,"installment_count"?: number | null,"installment_total"?: number | null,"interval_count"?: number,"is_active"?: boolean,"name": string,"payment_method"?: Database["public"]['Enums']["transaction_payment_method"] | null,"recurrence_kind": Database["public"]['Enums']["transaction_recurrence_kind"],"schedule_rule"?: NonNullable<Json>,"series_type": Database["public"]['Enums']["recurring_series_type"],"start_date": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "amount"?: number | null,"amount_rule"?: Database["public"]['Enums']["transaction_amount_rule"],"auto_settle_from"?: string | null,"auto_settle_on_due_date"?: boolean,"bank_account_id"?: string | null,"bank_card_id"?: string | null,"budget_month_offset"?: number,"card_account_id"?: string | null,"category_id"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"description"?: string | null,"destination_bank_account_id"?: string | null,"direction"?: Database["public"]['Enums']["transaction_direction"],"end_date"?: string | null,"frequency"?: Database["public"]['Enums']["transaction_recurrence_frequency"],"id"?: string,"installment_count"?: number | null,"installment_total"?: number | null,"interval_count"?: number,"is_active"?: boolean,"name"?: string,"payment_method"?: Database["public"]['Enums']["transaction_payment_method"] | null,"recurrence_kind"?: Database["public"]['Enums']["transaction_recurrence_kind"],"schedule_rule"?: NonNullable<Json>,"series_type"?: Database["public"]['Enums']["recurring_series_type"],"start_date"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "recurring_series_bank_account_same_user_fkey"
      columns: ["user_id","bank_account_id"]
isOneToOne: false
      referencedRelation: "bank_accounts"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "recurring_series_bank_card_same_account_fkey"
      columns: ["user_id","bank_account_id","bank_card_id"]
isOneToOne: false
      referencedRelation: "bank_cards"
      referencedColumns: ["user_id","bank_account_id","id"]
    },{
      foreignKeyName: "recurring_series_card_account_same_user_fkey"
      columns: ["user_id","card_account_id"]
isOneToOne: false
      referencedRelation: "card_accounts"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "recurring_series_category_same_user_fkey"
      columns: ["user_id","category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "recurring_series_destination_bank_account_same_user_fkey"
      columns: ["user_id","destination_bank_account_id"]
isOneToOne: false
      referencedRelation: "bank_accounts"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"spending_budget_allocations": {
                  Row: {
                    "amount": number,"budget_id": string,"card_account_id": string | null,"competence_month": string,"created_at": string,"end_date": string,"id": string,"source_kind": string,"start_date": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"budget_id": string,"card_account_id"?: string | null,"competence_month": string,"created_at"?: string,"end_date": string,"id"?: string,"source_kind": string,"start_date": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "amount"?: number,"budget_id"?: string,"card_account_id"?: string | null,"competence_month"?: string,"created_at"?: string,"end_date"?: string,"id"?: string,"source_kind"?: string,"start_date"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "spending_budget_allocations_budget_same_user_fkey"
      columns: ["user_id","budget_id"]
isOneToOne: false
      referencedRelation: "spending_budgets"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "spending_budget_allocations_card_same_user_fkey"
      columns: ["user_id","card_account_id"]
isOneToOne: false
      referencedRelation: "card_accounts"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"spending_budgets": {
                  Row: {
                    "base_amount": number,"created_at": string,"end_date": string,"excess_amount": number,"id": string,"month_start": string,"prefer_next_competence": boolean,"start_date": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "base_amount": number,"created_at"?: string,"end_date": string,"excess_amount": number,"id"?: string,"month_start": string,"prefer_next_competence"?: boolean,"start_date": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "base_amount"?: number,"created_at"?: string,"end_date"?: string,"excess_amount"?: number,"id"?: string,"month_start"?: string,"prefer_next_competence"?: boolean,"start_date"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"transaction_relationships": {
                  Row: {
                    "amount": number,"created_at": string,"id": string,"is_active": boolean,"relationship_type": Database["public"]['Enums']["transaction_relationship_type"],"source_transaction_id": string,"target_transaction_id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"id"?: string,"is_active"?: boolean,"relationship_type"?: Database["public"]['Enums']["transaction_relationship_type"],"source_transaction_id": string,"target_transaction_id": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"id"?: string,"is_active"?: boolean,"relationship_type"?: Database["public"]['Enums']["transaction_relationship_type"],"source_transaction_id"?: string,"target_transaction_id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "transaction_relationships_source_same_user_fkey"
      columns: ["user_id","source_transaction_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "transaction_relationships_target_same_user_fkey"
      columns: ["user_id","target_transaction_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"transaction_settlements": {
                  Row: {
                    "amount": number,"bank_account_id": string | null,"card_account_id": string | null,"created_at": string,"credit_card_invoice_payment_id": string | null,"external_reference": string | null,"id": string,"impacts_balance": boolean,"is_automatic": boolean,"is_record_only": boolean,"notes": string | null,"payment_method": Database["public"]['Enums']["transaction_payment_method"],"settled_at": string,"transaction_id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"bank_account_id"?: string | null,"card_account_id"?: string | null,"created_at"?: string,"credit_card_invoice_payment_id"?: string | null,"external_reference"?: string | null,"id"?: string,"impacts_balance"?: boolean,"is_automatic"?: boolean,"is_record_only"?: boolean,"notes"?: string | null,"payment_method": Database["public"]['Enums']["transaction_payment_method"],"settled_at": string,"transaction_id": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "amount"?: number,"bank_account_id"?: string | null,"card_account_id"?: string | null,"created_at"?: string,"credit_card_invoice_payment_id"?: string | null,"external_reference"?: string | null,"id"?: string,"impacts_balance"?: boolean,"is_automatic"?: boolean,"is_record_only"?: boolean,"notes"?: string | null,"payment_method"?: Database["public"]['Enums']["transaction_payment_method"],"settled_at"?: string,"transaction_id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "transaction_settlements_bank_account_same_user_fkey"
      columns: ["user_id","bank_account_id"]
isOneToOne: false
      referencedRelation: "bank_accounts"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "transaction_settlements_card_account_same_user_fkey"
      columns: ["user_id","card_account_id"]
isOneToOne: false
      referencedRelation: "card_accounts"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "transaction_settlements_invoice_payment_same_user_fkey"
      columns: ["user_id","credit_card_invoice_payment_id"]
isOneToOne: false
      referencedRelation: "credit_card_invoice_payments"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "transaction_settlements_transaction_same_user_fkey"
      columns: ["user_id","transaction_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"transactions": {
                  Row: {
                    credit_charge_confirmed_at: string | null
                    credit_charge_confirmation_source: string | null
                    "amount": number,"auto_settle_on_due_date": boolean,"bank_account_id": string | null,"bank_card_id": string | null,"budget_period": string,"card_account_id": string | null,"category_id": string | null,"charge_date": string | null,"created_at": string,"credit_card_invoice_assignment_override": boolean,"credit_card_invoice_assignment_override_reason": string | null,"credit_card_invoice_id": string | null,"deleted_at": string | null,"destination_bank_account_id": string | null,"direction": Database["public"]['Enums']["transaction_direction"],"due_date": string,"id": string,"is_exception": boolean,"is_historical_import": boolean,"is_manual": boolean,"name": string,"notes": string | null,"payment_method": Database["public"]['Enums']["transaction_payment_method"] | null,"payroll_payment_date": string | null,"recurrence_sequence": number | null,"series_id": string | null,"status": Database["public"]['Enums']["transaction_status"],"status_before_cancel": Database["public"]['Enums']["transaction_status"] | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    credit_charge_confirmed_at?: string | null
                    credit_charge_confirmation_source?: string | null
                    "amount": number,"auto_settle_on_due_date"?: boolean,"bank_account_id"?: string | null,"bank_card_id"?: string | null,"budget_period": string,"card_account_id"?: string | null,"category_id"?: string | null,"charge_date"?: string | null,"created_at"?: string,"credit_card_invoice_assignment_override"?: boolean,"credit_card_invoice_assignment_override_reason"?: string | null,"credit_card_invoice_id"?: string | null,"deleted_at"?: string | null,"destination_bank_account_id"?: string | null,"direction": Database["public"]['Enums']["transaction_direction"],"due_date": string,"id"?: string,"is_exception"?: boolean,"is_historical_import"?: boolean,"is_manual"?: boolean,"name": string,"notes"?: string | null,"payment_method"?: Database["public"]['Enums']["transaction_payment_method"] | null,"payroll_payment_date"?: string | null,"recurrence_sequence"?: number | null,"series_id"?: string | null,"status"?: Database["public"]['Enums']["transaction_status"],"status_before_cancel"?: Database["public"]['Enums']["transaction_status"] | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    credit_charge_confirmed_at?: string | null
                    credit_charge_confirmation_source?: string | null
                    "amount"?: number,"auto_settle_on_due_date"?: boolean,"bank_account_id"?: string | null,"bank_card_id"?: string | null,"budget_period"?: string,"card_account_id"?: string | null,"category_id"?: string | null,"charge_date"?: string | null,"created_at"?: string,"credit_card_invoice_assignment_override"?: boolean,"credit_card_invoice_assignment_override_reason"?: string | null,"credit_card_invoice_id"?: string | null,"deleted_at"?: string | null,"destination_bank_account_id"?: string | null,"direction"?: Database["public"]['Enums']["transaction_direction"],"due_date"?: string,"id"?: string,"is_exception"?: boolean,"is_historical_import"?: boolean,"is_manual"?: boolean,"name"?: string,"notes"?: string | null,"payment_method"?: Database["public"]['Enums']["transaction_payment_method"] | null,"payroll_payment_date"?: string | null,"recurrence_sequence"?: number | null,"series_id"?: string | null,"status"?: Database["public"]['Enums']["transaction_status"],"status_before_cancel"?: Database["public"]['Enums']["transaction_status"] | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "transactions_bank_account_same_user_fkey"
      columns: ["user_id","bank_account_id"]
isOneToOne: false
      referencedRelation: "bank_accounts"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "transactions_bank_card_same_account_fkey"
      columns: ["user_id","bank_account_id","bank_card_id"]
isOneToOne: false
      referencedRelation: "bank_cards"
      referencedColumns: ["user_id","bank_account_id","id"]
    },{
      foreignKeyName: "transactions_card_account_same_user_fkey"
      columns: ["user_id","card_account_id"]
isOneToOne: false
      referencedRelation: "card_accounts"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "transactions_category_same_user_fkey"
      columns: ["user_id","category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "transactions_credit_card_invoice_same_user_fkey"
      columns: ["user_id","credit_card_invoice_id"]
isOneToOne: false
      referencedRelation: "credit_card_invoices"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "transactions_destination_bank_account_same_user_fkey"
      columns: ["user_id","destination_bank_account_id"]
isOneToOne: false
      referencedRelation: "bank_accounts"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "transactions_series_same_user_fkey"
      columns: ["user_id","series_id"]
isOneToOne: false
      referencedRelation: "recurring_series"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"widget_snapshots": {
                  Row: {
                    "created_at": string,"generated_at": string,"id": string,"payload": NonNullable<Json>,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"generated_at"?: string,"id"?: string,"payload": NonNullable<Json>,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"generated_at"?: string,"id"?: string,"payload"?: NonNullable<Json>,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"widget_tokens": {
                  Row: {
                    "created_at": string,"id": string,"label": string,"last_used_at": string | null,"rate_limit_window_started_at": string | null,"requests_in_window": number,"revoked_at": string | null,"token_hash": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"label": string,"last_used_at"?: string | null,"rate_limit_window_started_at"?: string | null,"requests_in_window"?: number,"revoked_at"?: string | null,"token_hash": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"label"?: string,"last_used_at"?: string | null,"rate_limit_window_started_at"?: string | null,"requests_in_window"?: number,"revoked_at"?: string | null,"token_hash"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            automation_log_entries: {
              Row: {
                id: string
                user_id: string
                ingestion_event_id: string
                source: string
                outcome: string
                error_code: string | null
                payload_hash: string
                raw_request: string | null
                request_origin: string
                raw_request_expires_at: string
                received_at: string
                reprocessing_history: Json
                processing_result: Json | null
                candidate_extracted_data: Json | null
                missing_fields: string[]
                processing_status: string
              }
              Relationships: []
            }
          }
          Functions: {
            preview_incorrect_invoice_entry_removal: {
              Args: { p_transaction_id: string }
              Returns: {
                transaction_name: string
                amount: number
                historical_paid: number
                blocked_reason: string | null
                version: string
              }[]
            }
            remove_incorrect_invoice_entry: {
              Args: {
                p_transaction_id: string
                p_reason: string
                p_expected_version: string
                p_expected_paid: number
              }
              Returns: undefined
            }
            restore_incorrect_invoice_entry: {
              Args: { p_correction_id: string }
              Returns: undefined
            }
"archive_financial_selection":
{ Args: { "p_series_ids": string[],"p_transaction_ids": string[],"p_transaction_versions": Json,"p_series_versions": Json }; Returns: Json
                           },
"archive_financial_selection_impl":
{ Args: { "p_series_ids": (string)[],"p_transaction_ids": (string)[] }; Returns: Json
                           },
"authenticate_automation_ingestion_token":
{ Args: { "p_token_hash": string }; Returns: {
              "is_rate_limited": boolean,"token_id": string,"user_id": string
            }[]
                           },
"authenticate_widget_token":
{ Args: { "p_token_hash": string }; Returns: {
              "is_rate_limited": boolean,"token_id": string,"user_id": string
            }[]
                           },
"cancel_financial_entry":
{ Args: { "p_transaction_id": string }; Returns: undefined
                           },
"cancel_financial_series":
{ Args: { "p_series_id": string }; Returns: undefined
                           },
"claim_automation_processing":
{ Args: { "p_event_id": string,"p_user_id": string }; Returns: {
              "claim_id": string,"is_claimed": boolean
            }[]
                           },
"create_bank_account_for_credit_import":
{ Args: { "p_bank_account_input": Json,"p_user_id": string }; Returns: string
                           },
"create_credit_onboarding_data":
{ Args: { "p_bank_account_id": string,"p_credit_data": Json,"p_user_id": string }; Returns: string
                           },
"create_financial_entry":
{ Args: { "p_input": Json }; Returns: string
                           } |
{ Args: { "p_bank_card_id": string | null,"p_input": Json }; Returns: string
                           },
"create_financial_entry_base":
{ Args: { "p_input": Json }; Returns: string
                           },
"create_financial_entry_with_budget_offset":
{ Args: { "p_bank_card_id": string | null,"p_budget_month_offset": number,"p_input": Json }; Returns: string
                           },
"create_payroll_deduction_plan":
{ Args: { "p_input": Json }; Returns: string
                           },
"create_widget_token":
{ Args: { "p_label": string }; Returns: string
                           },
"credit_card_installment_due_date":
{ Args: { "p_closing_day": number,"p_installment_number": number,"p_purchase_date": string,"p_schedule_rule": Json,"p_user_id": string }; Returns: string
                           },
"credit_card_invoice_due_date":
{ Args: { "p_closing_date": string,"p_schedule_rule": Json,"p_user_id": string }; Returns: string
                           },
"credit_card_invoice_reference_month":
{ Args: { "p_closing_date": string,"p_schedule_rule": Json,"p_user_id": string }; Returns: string
                           },
"credit_installment_due_date":
{ Args: { "p_closing_day": number,"p_due_day": number,"p_installment_number": number,"p_purchase_date": string }; Returns: string
                           },
"delete_spending_budget":
{ Args: { "p_budget_id": string }; Returns: undefined
                           },
"fail_automation_processing":
{ Args: { "p_claim_id": string,"p_error_code": string,"p_event_id": string,"p_request_log_id": string,"p_user_id": string }; Returns: undefined
                           } |
{ Args: { "p_claim_id": string,"p_error_code": string,"p_error_detail"?: string,"p_event_id": string,"p_request_log_id": string,"p_user_id": string }; Returns: undefined
                           },
"finalize_account_onboarding_draft":
{ Args: { "p_draft_id": string }; Returns: string
                           },
"finalize_account_onboarding_draft_with_credit":
{ Args: { "p_draft_id": string }; Returns: string
                           },
"finalize_automation_ignored_processing":
{ Args: { "p_bank_account_id": string,"p_bank_card_id": string,"p_claim_id": string,"p_event_id": string,"p_expected_amount": number,"p_expected_date": string,"p_matched_transaction_id": string,"p_reason": string,"p_request_log_id": string,"p_user_id": string }; Returns: undefined
                           },
"finalize_automation_non_financial_processing":
{ Args: { "p_claim_id": string,"p_event_id": string,"p_request_log_id": string,"p_user_id": string }; Returns: undefined
                           },
"finalize_automation_processing":
{ Args: { "p_bank_card_id": string,"p_candidate_type": string,"p_claim_id": string,"p_event_id": string,"p_extracted_data": Json,"p_missing_fields": (string)[],"p_processing_status": string,"p_request_log_id": string,"p_transaction_input": Json,"p_user_id": string }; Returns: {
              "candidate_id": string,"transaction_id": string
            }[]
                           },
"get_bank_account_balances":
{ Args: Record<PropertyKey, never>; Returns: {
              "bank_account_id": string,"current_balance": number
            }[]
                           },
"get_benefit_account_balances":
{ Args: Record<PropertyKey, never>; Returns: {
              "bank_account_id": string,"current_balance": number
            }[]
                           },
"get_benefit_budget_timeline":
{ Args: { "p_end_date": string,"p_start_date": string }; Returns: {
              "bank_account_id": string,"day": string,"expected_credit": number,"projected_balance": number,"spent": number
            }[]
                           },
"get_competence_monthly_summary":
{ Args: { "p_first_month": string,"p_months": number }; Returns: {
              "competence_balance": number,"expense": number,"income": number,"month_start": string
            }[]
                           } |
{ Args: { "p_exclude_benefits": boolean,"p_first_month": string,"p_months": number }; Returns: {
              "competence_balance": number,"expense": number,"income": number,"month_start": string
            }[]
                           },
"get_competence_statement_entries":
{ Args: { "p_month_start": string }; Returns: {
              "id": string,"name": string,"direction": string,"amount": number,"due_date": string,
              "series_id": string | null,"credit_card_invoice_id": string | null,"card_name": string | null
            }[]
                           },
"get_competence_spending_activity":
{ Args: { "p_first_month": string,"p_end_month": string }; Returns: {
              "id": string,"name": string,"bank_account_id": string | null,"amount": number,
              "budget_period": string,"payment_method": string | null,"card_account_id": string | null,
              "charge_date": string | null,"due_date": string,"created_at": string,
              "category_id": string | null,"recurrence_kind": string | null
            }[]
                           },
"save_competence_opening":
{ Args: { "p_month_start": string,"p_opening_balance": number }; Returns: undefined
                           },
"get_competence_spending_plans":
{ Args: { "p_first_month": string,"p_months": number }; Returns: {
              "month_start": string,"release_windows": Json,"reserve_amount": number
            }[]
                           },
"get_credit_series_charge_date":
{ Args: { "p_sequence": number,"p_series_id": string }; Returns: string
                           },
"get_early_payment_month_shift":
{ Args: { "p_due_date": string,"p_transaction_id": string,"p_user_id": string }; Returns: number
                           },
"get_monthly_competence_breakdown":
{ Args: { "p_month_start": string }; Returns: Json
                           },
"get_monthly_financial_timeline":
{ Args: { "p_month_start": string }; Returns: {
              "account_balance": number,"competence_balance": number,"expense": number,"income": number,"projected_cash_balance": number,"timeline_date": string
            }[]
                           },
"import_bulk_financial_items":
{ Args: { "p_bank_account_id": string | null,"p_credit_account_id": string | null,"p_items": Json }; Returns: number
                           },
"import_bulk_financial_items_untracked":
{ Args: { "p_bank_account_id": string,"p_credit_account_id": string,"p_items": Json }; Returns: number
                           },
"import_credit_onboarding_draft_for_bank_account":
{ Args: { "p_bank_account_id": string | null,"p_draft_id": string }; Returns: string
                           },
"import_credit_onboarding_draft_with_new_bank_account":
{ Args: { "p_draft_id": string }; Returns: Json
                           },
"import_credit_onboarding_for_bank_account":
{ Args: { "p_bank_account_id": string | null,"p_credit_data": Json }; Returns: string
                           },
"import_credit_onboarding_with_new_bank_account":
{ Args: { "p_bank_account_input": Json,"p_credit_data": Json }; Returns: Json
                           },
"import_financial_data_backup":
{ Args: { "p_data": Json,"p_user_id": string }; Returns: Json
                           },
"import_financial_data_backup_invoice_reconciler":
{ Args: { "p_data": Json,"p_user_id": string }; Returns: Json
                           },
"import_financial_data_backup_legacy":
{ Args: { "p_data": Json,"p_user_id": string }; Returns: Json
                           },
"is_business_day":
{ Args: { "p_date": string,"p_user_id": string }; Returns: boolean
                           },
"is_valid_transaction_schedule_rule":
{ Args: { "rule": Json }; Returns: boolean
                           },
"link_payroll_deduction":
{ Args: { "p_source_transaction_id": string,"p_target_transaction_id": string }; Returns: string
                           },
"manage_automation_candidate":
{ Args: { "p_action": string,"p_bank_card_id": string | null,"p_candidate_id": string,"p_extracted_data": Json | null,"p_missing_fields": (string)[] | null,"p_transaction_input": Json | null }; Returns: undefined
                           },
"mark_automation_candidate_read":
{ Args: { "p_candidate_id": string }; Returns: undefined
                           },
"mark_changelog_release_read":
{ Args: { "p_sequence": number }; Returns: number
                           },
"materialize_payroll_income":
{ Args: { "p_income_id": string }; Returns: undefined
                           },
"materialize_recurring_series":
{ Args: { "p_first_pending_installment"?: number,"p_series_id": string }; Returns: number
                           },
"materialize_recurring_series_base":
{ Args: { "p_first_pending_installment"?: number,"p_series_id": string }; Returns: number
                           },
"materialize_recurring_series_unchecked":
{ Args: { "p_first_pending_installment"?: number,"p_series_id": string }; Returns: number
                           },
"materialize_series_through":
{ Args: { "p_series_id": string,"p_through_date": string }; Returns: undefined
                           },
"merge_financial_backup_table":
{ Args: { "p_rows": Json,"p_table_name": string,"p_user_id": string }; Returns: number
                           },
"move_credit_card_transaction_to_invoice":
{ Args: { "p_reason": string,"p_target_invoice_id": string,"p_transaction_id": string }; Returns: string
                           },
"next_series_cycle_date":
{ Args: { "p_date": string,"p_frequency": Database["public"]['Enums']["transaction_recurrence_frequency"],"p_interval": number }; Returns: string
                           },
"pay_credit_card_invoice":
{ Args: { "p_amount": number,"p_bank_account_id": string,"p_invoice_id": string,"p_notes"?: string,"p_paid_at": string }; Returns: string
                           },
"prepare_monthly_commitments":
{ Args: { "p_through_date": string }; Returns: undefined
                           },
"process_due_automatic_settlements":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"process_due_benefit_credits":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"set_credit_commitment_confirmation":
{ Args: { "p_transaction_id": string,"p_confirmed": boolean }; Returns: undefined
                           },
"prune_future_series_occurrences":
{ Args: { "p_after"?: string,"p_from": string,"p_series_id": string,"p_user_id": string }; Returns: undefined
                           },
"purge_expired_automation_ingestion_request_bodies":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"reactivate_financial_entry":
{ Args: { "p_transaction_id": string }; Returns: undefined
                           },
"reactivate_financial_series":
{ Args: { "p_series_id": string }; Returns: undefined
                           },
"record_automation_ingestion_request":
{ Args: { "p_idempotency_key": string,"p_payload_hash": string,"p_raw_request": string,"p_source": string,"p_token_id": string,"p_user_id": string }; Returns: {
              "event_id": string,"idempotency_conflict": boolean,"is_duplicate": boolean,"request_log_id": string
            }[]
                           },
"record_automation_simulation_request":
{ Args: { "p_idempotency_key": string,"p_payload_hash": string,"p_raw_request": string,"p_source": string,"p_user_id": string }; Returns: {
              "event_id": string,"request_log_id": string
            }[]
                           },
"refresh_payroll_income_occurrences":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"refresh_payroll_payment_date":
{ Args: { "source_id": string,"source_user": string }; Returns: undefined
                           },
"reset_user_financial_data":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"resolve_transaction_due_date":
{ Args: { "p_cycle_date": string,"p_schedule_rule": Json,"p_user_id": string }; Returns: string
                           },
"revert_financial_import_batch":
{ Args: { "p_batch_id": string }; Returns: Json
                           },
"revoke_widget_token":
{ Args: { "p_token_id": string }; Returns: undefined
                           },
"save_automation_exception_rule":
{ Args: { "p_enabled": boolean,"p_match_mode": string,"p_match_value": string,"p_priority": number,"p_rule_id": string | null,"p_source": string | null,"p_targets": Json }; Returns: string
                           },
"save_benefit_budget":
{ Args: { "p_amount": number,"p_bank_account_id": string,"p_budget_id": string | null,"p_end_date": string,"p_start_date": string }; Returns: string
                           },
"save_competence_spending_plan":
{ Args: { "p_month_start": string,"p_release_windows": Json,"p_reserve_amount": number }; Returns: undefined
                           },
"save_payroll_deduction":
{ Args: { "p_input": Json,"p_transaction_id"?: string }; Returns: string
                           },
"save_spending_budget":
{ Args: { "p_allocations": Json,"p_base_amount": number,"p_budget_id": string | null,"p_end_date": string,"p_excess_amount": number,"p_start_date": string }; Returns: string
                           },
"save_spending_budget_with_preference":
{ Args: { "p_allocations": Json,"p_base_amount": number,"p_budget_id": string | null,"p_end_date": string,"p_excess_amount": number,"p_prefer_next_competence": boolean,"p_start_date": string }; Returns: string
                           },
"set_credit_card_invoice_archived":
{ Args: { "p_invoice_id": string,"p_is_archived": boolean }; Returns: undefined
                           },
"set_credit_card_invoice_due_date":
{ Args: { "p_due_date": string | null,"p_invoice_id": string }; Returns: string
                           },
"soft_delete_financial_entry":
{ Args: { "p_transaction_id": string }; Returns: undefined
                           },
"soft_delete_financial_entry_impl":
{ Args: { "p_transaction_id": string }; Returns: undefined
                           },
"soft_delete_financial_series":
{ Args: { "p_series_id": string }; Returns: undefined
                           },
"soft_delete_financial_series_impl":
{ Args: { "p_series_id": string }; Returns: undefined
                           },
"sync_transaction_settlement_status":
{ Args: { "transaction_user_uuid": string,"transaction_uuid": string }; Returns: undefined
                           },
"unlink_payroll_deduction":
{ Args: { "p_target_transaction_id": string }; Returns: undefined
                           },
"update_financial_entry":
{ Args: { "p_input": Json,"p_transaction_id": string }; Returns: string
                           } |
{ Args: { "p_bank_card_id": string | null,"p_input": Json,"p_transaction_id": string }; Returns: string
                           },
"update_financial_entry_record_only":
{ Args: { "p_bank_card_id"?: string | null,"p_input": Json,"p_transaction_id": string }; Returns: string
                           },
"update_financial_series":
{ Args: { "p_input": Json,"p_series_id": string }; Returns: undefined
                           },
"update_financial_series_with_budget_offset":
{ Args: { "p_budget_month_offset": number,"p_input": Json,"p_series_id": string }; Returns: undefined
                           },
"update_profile_appearance":
{ Args: { "p_color_mode": string,"p_theme": string }; Returns: Json
                           },
"update_spending_plan_card_order":
{ Args: { "p_card_account_ids": string[] }; Returns: string[]
                           }
          }
          Enums: {
            "category_type": "expense"|"income","recurring_series_type": "bill"|"income"|"subscription"|"debt"|"installment"|"transfer","transaction_amount_rule": "fixed"|"variable","transaction_direction": "income"|"expense"|"transfer","transaction_payment_method": "cash"|"pix"|"debit"|"credit"|"bank_transfer"|"direct_debit"|"payroll_deduction"|"benefit_card"|"boleto"|"other","transaction_recurrence_frequency": "daily"|"weekly"|"monthly"|"yearly","transaction_recurrence_kind": "recurring"|"installment","transaction_relationship_type": "payroll_deduction","transaction_status": "projected"|"pending"|"partially_settled"|"settled"|"cancelled"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "category_type": ["expense", "income"],"recurring_series_type": ["bill", "income", "subscription", "debt", "installment", "transfer"],"transaction_amount_rule": ["fixed", "variable"],"transaction_direction": ["income", "expense", "transfer"],"transaction_payment_method": ["cash", "pix", "debit", "credit", "bank_transfer", "direct_debit", "payroll_deduction", "benefit_card", "boleto", "other"],"transaction_recurrence_frequency": ["daily", "weekly", "monthly", "yearly"],"transaction_recurrence_kind": ["recurring", "installment"],"transaction_relationship_type": ["payroll_deduction"],"transaction_status": ["projected", "pending", "partially_settled", "settled", "cancelled"]
          }
        }
} as const
