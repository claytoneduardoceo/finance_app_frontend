export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      bank_accounts: {
        Row: {
          account_type: string;
          bank_name: string | null;
          color: string | null;
          created_at: string;
          id: string;
          image_key: string | null;
          image_path: string | null;
          image_source: string | null;
          initial_balance: number;
          initial_balance_date: string;
          is_active: boolean;
          name: string;
          sort_order: number;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          account_type: string;
          bank_name?: string | null;
          color?: string | null;
          created_at?: string;
          id?: string;
          image_key?: string | null;
          image_path?: string | null;
          image_source?: string | null;
          initial_balance: number;
          initial_balance_date: string;
          is_active?: boolean;
          name: string;
          sort_order?: number;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          account_type?: string;
          bank_name?: string | null;
          color?: string | null;
          created_at?: string;
          id?: string;
          image_key?: string | null;
          image_path?: string | null;
          image_source?: string | null;
          initial_balance?: number;
          initial_balance_date?: string;
          is_active?: boolean;
          name?: string;
          sort_order?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      card_accounts: {
        Row: {
          bank_account_id: string;
          closing_day: number | null;
          created_at: string;
          credit_limit: number | null;
          due_day: number | null;
          id: string;
          institution_name: string;
          is_active: boolean;
          name: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          bank_account_id: string;
          closing_day?: number | null;
          created_at?: string;
          credit_limit?: number | null;
          due_day?: number | null;
          id?: string;
          institution_name: string;
          is_active?: boolean;
          name: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          bank_account_id?: string;
          closing_day?: number | null;
          created_at?: string;
          credit_limit?: number | null;
          due_day?: number | null;
          id?: string;
          institution_name?: string;
          is_active?: boolean;
          name?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "card_accounts_bank_account_same_user_fkey";
            columns: ["user_id", "bank_account_id"];
            isOneToOne: false;
            referencedRelation: "bank_accounts";
            referencedColumns: ["user_id", "id"];
          },
        ];
      };
      categories: {
        Row: {
          base_category_id: string | null;
          category_type: Database["public"]["Enums"]["category_type"];
          color: string;
          created_at: string;
          icon: string;
          id: string;
          is_active: boolean;
          name: string;
          sort_order: number;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          base_category_id?: string | null;
          category_type: Database["public"]["Enums"]["category_type"];
          color: string;
          created_at?: string;
          icon: string;
          id?: string;
          is_active?: boolean;
          name: string;
          sort_order?: number;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          base_category_id?: string | null;
          category_type?: Database["public"]["Enums"]["category_type"];
          color?: string;
          created_at?: string;
          icon?: string;
          id?: string;
          is_active?: boolean;
          name?: string;
          sort_order?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "categories_base_category_id_fkey";
            columns: ["base_category_id"];
            isOneToOne: false;
            referencedRelation: "categories_base";
            referencedColumns: ["id"];
          },
        ];
      };
      categories_base: {
        Row: {
          category_type: Database["public"]["Enums"]["category_type"];
          color: string;
          created_at: string;
          icon: string;
          id: string;
          is_active: boolean;
          name: string;
          sort_order: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          category_type: Database["public"]["Enums"]["category_type"];
          color: string;
          created_at?: string;
          icon: string;
          id?: string;
          is_active?: boolean;
          name: string;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          category_type?: Database["public"]["Enums"]["category_type"];
          color?: string;
          created_at?: string;
          icon?: string;
          id?: string;
          is_active?: boolean;
          name?: string;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      credit_cards: {
        Row: {
          card_account_id: string;
          created_at: string;
          id: string;
          is_active: boolean;
          last_four_digits: string;
          name: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          card_account_id: string;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          last_four_digits: string;
          name?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          card_account_id?: string;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          last_four_digits?: string;
          name?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "credit_cards_card_account_same_user_fkey";
            columns: ["user_id", "card_account_id"];
            isOneToOne: false;
            referencedRelation: "card_accounts";
            referencedColumns: ["user_id", "id"];
          },
        ];
      };
      holidays: {
        Row: {
          created_at: string;
          date: string;
          description: string;
          id: string;
          is_active: boolean;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          date: string;
          description: string;
          id?: string;
          is_active?: boolean;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          date?: string;
          description?: string;
          id?: string;
          is_active?: boolean;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          created_at: string;
          display_name: string | null;
          id: string;
          preferences: NonNullable<Json>;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          display_name?: string | null;
          id: string;
          preferences?: NonNullable<Json>;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          display_name?: string | null;
          id?: string;
          preferences?: NonNullable<Json>;
          updated_at?: string;
        };
        Relationships: [];
      };
      recurring_series: {
        Row: {
          amount: number | null;
          amount_rule: Database["public"]["Enums"]["transaction_amount_rule"];
          bank_account_id: string | null;
          card_account_id: string | null;
          category_id: string | null;
          created_at: string;
          description: string | null;
          destination_bank_account_id: string | null;
          direction: Database["public"]["Enums"]["transaction_direction"];
          end_date: string | null;
          frequency: Database["public"]["Enums"]["transaction_recurrence_frequency"];
          id: string;
          installment_count: number | null;
          interval_count: number;
          is_active: boolean;
          name: string;
          payment_method: Database["public"]["Enums"]["transaction_payment_method"] | null;
          recurrence_kind: Database["public"]["Enums"]["transaction_recurrence_kind"];
          series_type: Database["public"]["Enums"]["recurring_series_type"];
          start_date: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount?: number | null;
          amount_rule?: Database["public"]["Enums"]["transaction_amount_rule"];
          bank_account_id?: string | null;
          card_account_id?: string | null;
          category_id?: string | null;
          created_at?: string;
          description?: string | null;
          destination_bank_account_id?: string | null;
          direction: Database["public"]["Enums"]["transaction_direction"];
          end_date?: string | null;
          frequency: Database["public"]["Enums"]["transaction_recurrence_frequency"];
          id?: string;
          installment_count?: number | null;
          interval_count?: number;
          is_active?: boolean;
          name: string;
          payment_method?: Database["public"]["Enums"]["transaction_payment_method"] | null;
          recurrence_kind: Database["public"]["Enums"]["transaction_recurrence_kind"];
          series_type: Database["public"]["Enums"]["recurring_series_type"];
          start_date: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          amount?: number | null;
          amount_rule?: Database["public"]["Enums"]["transaction_amount_rule"];
          bank_account_id?: string | null;
          card_account_id?: string | null;
          category_id?: string | null;
          created_at?: string;
          description?: string | null;
          destination_bank_account_id?: string | null;
          direction?: Database["public"]["Enums"]["transaction_direction"];
          end_date?: string | null;
          frequency?: Database["public"]["Enums"]["transaction_recurrence_frequency"];
          id?: string;
          installment_count?: number | null;
          interval_count?: number;
          is_active?: boolean;
          name?: string;
          payment_method?: Database["public"]["Enums"]["transaction_payment_method"] | null;
          recurrence_kind?: Database["public"]["Enums"]["transaction_recurrence_kind"];
          series_type?: Database["public"]["Enums"]["recurring_series_type"];
          start_date?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "recurring_series_bank_account_same_user_fkey";
            columns: ["user_id", "bank_account_id"];
            isOneToOne: false;
            referencedRelation: "bank_accounts";
            referencedColumns: ["user_id", "id"];
          },
          {
            foreignKeyName: "recurring_series_card_account_same_user_fkey";
            columns: ["user_id", "card_account_id"];
            isOneToOne: false;
            referencedRelation: "card_accounts";
            referencedColumns: ["user_id", "id"];
          },
          {
            foreignKeyName: "recurring_series_category_same_user_fkey";
            columns: ["user_id", "category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["user_id", "id"];
          },
          {
            foreignKeyName: "recurring_series_destination_bank_account_same_user_fkey";
            columns: ["user_id", "destination_bank_account_id"];
            isOneToOne: false;
            referencedRelation: "bank_accounts";
            referencedColumns: ["user_id", "id"];
          },
        ];
      };
      transaction_settlements: {
        Row: {
          amount: number;
          bank_account_id: string | null;
          card_account_id: string | null;
          created_at: string;
          external_reference: string | null;
          id: string;
          notes: string | null;
          payment_method: Database["public"]["Enums"]["transaction_payment_method"];
          settled_at: string;
          transaction_id: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          bank_account_id?: string | null;
          card_account_id?: string | null;
          created_at?: string;
          external_reference?: string | null;
          id?: string;
          notes?: string | null;
          payment_method: Database["public"]["Enums"]["transaction_payment_method"];
          settled_at: string;
          transaction_id: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          amount?: number;
          bank_account_id?: string | null;
          card_account_id?: string | null;
          created_at?: string;
          external_reference?: string | null;
          id?: string;
          notes?: string | null;
          payment_method?: Database["public"]["Enums"]["transaction_payment_method"];
          settled_at?: string;
          transaction_id?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "transaction_settlements_bank_account_same_user_fkey";
            columns: ["user_id", "bank_account_id"];
            isOneToOne: false;
            referencedRelation: "bank_accounts";
            referencedColumns: ["user_id", "id"];
          },
          {
            foreignKeyName: "transaction_settlements_card_account_same_user_fkey";
            columns: ["user_id", "card_account_id"];
            isOneToOne: false;
            referencedRelation: "card_accounts";
            referencedColumns: ["user_id", "id"];
          },
          {
            foreignKeyName: "transaction_settlements_transaction_same_user_fkey";
            columns: ["user_id", "transaction_id"];
            isOneToOne: false;
            referencedRelation: "transactions";
            referencedColumns: ["user_id", "id"];
          },
        ];
      };
      transactions: {
        Row: {
          amount: number;
          bank_account_id: string | null;
          budget_period: string;
          card_account_id: string | null;
          category_id: string | null;
          created_at: string;
          destination_bank_account_id: string | null;
          direction: Database["public"]["Enums"]["transaction_direction"];
          due_date: string;
          id: string;
          is_exception: boolean;
          is_manual: boolean;
          name: string;
          notes: string | null;
          payment_method: Database["public"]["Enums"]["transaction_payment_method"] | null;
          recurrence_sequence: number | null;
          series_id: string | null;
          status: Database["public"]["Enums"]["transaction_status"];
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          bank_account_id?: string | null;
          budget_period: string;
          card_account_id?: string | null;
          category_id?: string | null;
          created_at?: string;
          destination_bank_account_id?: string | null;
          direction: Database["public"]["Enums"]["transaction_direction"];
          due_date: string;
          id?: string;
          is_exception?: boolean;
          is_manual?: boolean;
          name: string;
          notes?: string | null;
          payment_method?: Database["public"]["Enums"]["transaction_payment_method"] | null;
          recurrence_sequence?: number | null;
          series_id?: string | null;
          status?: Database["public"]["Enums"]["transaction_status"];
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          amount?: number;
          bank_account_id?: string | null;
          budget_period?: string;
          card_account_id?: string | null;
          category_id?: string | null;
          created_at?: string;
          destination_bank_account_id?: string | null;
          direction?: Database["public"]["Enums"]["transaction_direction"];
          due_date?: string;
          id?: string;
          is_exception?: boolean;
          is_manual?: boolean;
          name?: string;
          notes?: string | null;
          payment_method?: Database["public"]["Enums"]["transaction_payment_method"] | null;
          recurrence_sequence?: number | null;
          series_id?: string | null;
          status?: Database["public"]["Enums"]["transaction_status"];
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "transactions_bank_account_same_user_fkey";
            columns: ["user_id", "bank_account_id"];
            isOneToOne: false;
            referencedRelation: "bank_accounts";
            referencedColumns: ["user_id", "id"];
          },
          {
            foreignKeyName: "transactions_card_account_same_user_fkey";
            columns: ["user_id", "card_account_id"];
            isOneToOne: false;
            referencedRelation: "card_accounts";
            referencedColumns: ["user_id", "id"];
          },
          {
            foreignKeyName: "transactions_category_same_user_fkey";
            columns: ["user_id", "category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["user_id", "id"];
          },
          {
            foreignKeyName: "transactions_destination_bank_account_same_user_fkey";
            columns: ["user_id", "destination_bank_account_id"];
            isOneToOne: false;
            referencedRelation: "bank_accounts";
            referencedColumns: ["user_id", "id"];
          },
          {
            foreignKeyName: "transactions_series_same_user_fkey";
            columns: ["user_id", "series_id"];
            isOneToOne: false;
            referencedRelation: "recurring_series";
            referencedColumns: ["user_id", "id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      create_financial_entry: { Args: { p_input: Json }; Returns: string };
      sync_transaction_settlement_status: {
        Args: { transaction_user_uuid: string; transaction_uuid: string };
        Returns: undefined;
      };
      update_profile_appearance: { Args: { p_color_mode: string; p_theme: string }; Returns: Json };
    };
    Enums: {
      category_type: "expense" | "income";
      recurring_series_type: "bill" | "income" | "subscription" | "debt" | "installment";
      transaction_amount_rule: "fixed" | "variable";
      transaction_direction: "income" | "expense" | "transfer";
      transaction_payment_method:
        | "cash"
        | "pix"
        | "debit"
        | "credit"
        | "bank_transfer"
        | "direct_debit"
        | "payroll_deduction"
        | "benefit_card"
        | "boleto"
        | "other";
      transaction_recurrence_frequency: "daily" | "weekly" | "monthly" | "yearly";
      transaction_recurrence_kind: "recurring" | "installment";
      transaction_status: "projected" | "pending" | "partially_settled" | "settled" | "cancelled";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      category_type: ["expense", "income"],
      recurring_series_type: ["bill", "income", "subscription", "debt", "installment"],
      transaction_amount_rule: ["fixed", "variable"],
      transaction_direction: ["income", "expense", "transfer"],
      transaction_payment_method: [
        "cash",
        "pix",
        "debit",
        "credit",
        "bank_transfer",
        "direct_debit",
        "payroll_deduction",
        "benefit_card",
        "boleto",
        "other",
      ],
      transaction_recurrence_frequency: ["daily", "weekly", "monthly", "yearly"],
      transaction_recurrence_kind: ["recurring", "installment"],
      transaction_status: ["projected", "pending", "partially_settled", "settled", "cancelled"],
    },
  },
} as const;
