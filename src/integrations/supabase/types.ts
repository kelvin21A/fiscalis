export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      access_grants: {
        Row: {
          created_at: string
          expires_at: string | null
          grantee_tenant_id: string
          id: string
          organization_id: string
          permission: string
          revoked_at: string | null
          tenant_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string | null
          grantee_tenant_id: string
          id?: string
          organization_id: string
          permission?: string
          revoked_at?: string | null
          tenant_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          grantee_tenant_id?: string
          id?: string
          organization_id?: string
          permission?: string
          revoked_at?: string | null
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "access_grants_grantee_tenant_id_user_id_fkey"
            columns: ["grantee_tenant_id", "user_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["tenant_id", "user_id"]
          },
          {
            foreignKeyName: "access_grants_tenant_id_organization_id_fkey"
            columns: ["tenant_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "client_organizations"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      analysis_history: {
        Row: {
          created_at: string
          document_id: string
          engine_version: string | null
          findings: NonNullable<Json>
          id: string
          organization_id: string
          status: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          document_id: string
          engine_version?: string | null
          findings?: NonNullable<Json>
          id?: string
          organization_id: string
          status?: string
          tenant_id: string
        }
        Update: {
          created_at?: string
          document_id?: string
          engine_version?: string | null
          findings?: NonNullable<Json>
          id?: string
          organization_id?: string
          status?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "analysis_history_tenant_id_organization_id_document_id_fkey"
            columns: ["tenant_id", "organization_id", "document_id"]
            isOneToOne: false
            referencedRelation: "fiscal_documents"
            referencedColumns: ["tenant_id", "organization_id", "id"]
          },
        ]
      }
      audit_events: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
          organization_id: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
          organization_id?: string | null
          tenant_id: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          organization_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_events_tenant_id_organization_id_fkey"
            columns: ["tenant_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "client_organizations"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      client_organizations: {
        Row: {
          created_at: string
          id: string
          legal_name: string
          status: string
          tenant_id: string
          trade_name: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          legal_name: string
          status?: string
          tenant_id: string
          trade_name?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          legal_name?: string
          status?: string
          tenant_id?: string
          trade_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_organizations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      establishment_fiscal_profiles: {
        Row: {
          cnae: string
          created_at: string
          effective_from: string
          establishment_id: string
          id: string
          municipality_code: string
          organization_id: string
          regime: string
          source: string
          state_code: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          cnae: string
          created_at?: string
          effective_from: string
          establishment_id: string
          id?: string
          municipality_code: string
          organization_id: string
          regime: string
          source: string
          state_code: string
          tenant_id: string
        }
        Update: {
          cnae?: string
          created_at?: string
          effective_from?: string
          establishment_id?: string
          id?: string
          municipality_code?: string
          organization_id?: string
          regime?: string
          source?: string
          state_code?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "establishment_fiscal_profiles_tenant_id_organization_id_es_fkey"
            columns: ["tenant_id", "organization_id", "establishment_id"]
            isOneToOne: false
            referencedRelation: "establishments"
            referencedColumns: ["tenant_id", "organization_id", "id"]
          },
        ]
      }
      establishments: {
        Row: {
          certificate_fingerprint: string | null
          certificate_issuer_common_name: string | null
          certificate_status: string | null
          certificate_subject_cnpj: string | null
          certificate_subject_common_name: string | null
          certificate_valid_from: string | null
          certificate_valid_to: string | null
          cnpj: string
          created_at: string
          id: string
          municipality_code: string | null
          name: string
          organization_id: string
          state_code: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          certificate_fingerprint?: string | null
          certificate_issuer_common_name?: string | null
          certificate_status?: string | null
          certificate_subject_cnpj?: string | null
          certificate_subject_common_name?: string | null
          certificate_valid_from?: string | null
          certificate_valid_to?: string | null
          cnpj: string
          created_at?: string
          id?: string
          municipality_code?: string | null
          name: string
          organization_id: string
          state_code?: string | null
          tenant_id: string
        }
        Update: {
          certificate_fingerprint?: string | null
          certificate_issuer_common_name?: string | null
          certificate_status?: string | null
          certificate_subject_cnpj?: string | null
          certificate_subject_common_name?: string | null
          certificate_valid_from?: string | null
          certificate_valid_to?: string | null
          cnpj?: string
          created_at?: string
          id?: string
          municipality_code?: string | null
          name?: string
          organization_id?: string
          state_code?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "establishments_tenant_id_organization_id_fkey"
            columns: ["tenant_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "client_organizations"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      fiscal_document_items: {
        Row: {
          cest: string | null
          cfop: string
          created_at: string
          description: string
          discount_amount: number
          document_id: string
          establishment_id: string | null
          freight_amount: number
          gross_amount: number
          id: string
          insurance_amount: number
          item_number: number
          ncm: string | null
          organization_id: string
          other_expenses_amount: number
          product_code: string
          quantity: number
          tenant_id: string
          unit: string | null
        }
        ComputedFields: never
        Insert: {
          cest?: string | null
          cfop: string
          created_at?: string
          description: string
          discount_amount?: number
          document_id: string
          establishment_id?: string | null
          freight_amount?: number
          gross_amount?: number
          id?: string
          insurance_amount?: number
          item_number: number
          ncm?: string | null
          organization_id: string
          other_expenses_amount?: number
          product_code: string
          quantity: number
          tenant_id: string
          unit?: string | null
        }
        Update: {
          cest?: string | null
          cfop?: string
          created_at?: string
          description?: string
          discount_amount?: number
          document_id?: string
          establishment_id?: string | null
          freight_amount?: number
          gross_amount?: number
          id?: string
          insurance_amount?: number
          item_number?: number
          ncm?: string | null
          organization_id?: string
          other_expenses_amount?: number
          product_code?: string
          quantity?: number
          tenant_id?: string
          unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fiscal_document_items_tenant_id_organization_id_document_i_fkey"
            columns: ["tenant_id", "organization_id", "document_id"]
            isOneToOne: false
            referencedRelation: "fiscal_documents"
            referencedColumns: ["tenant_id", "organization_id", "id"]
          },
          {
            foreignKeyName: "fiscal_document_items_tenant_id_organization_id_fkey"
            columns: ["tenant_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "client_organizations"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      fiscal_document_taxes: {
        Row: {
          created_at: string
          cst_csosn: string | null
          document_id: string
          establishment_id: string | null
          id: string
          item_id: string
          organization_id: string
          origin: string | null
          rate_percent: number
          tax_amount: number
          tax_base: number
          tax_code: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cst_csosn?: string | null
          document_id: string
          establishment_id?: string | null
          id?: string
          item_id: string
          organization_id: string
          origin?: string | null
          rate_percent?: number
          tax_amount?: number
          tax_base?: number
          tax_code: string
          tenant_id: string
        }
        Update: {
          created_at?: string
          cst_csosn?: string | null
          document_id?: string
          establishment_id?: string | null
          id?: string
          item_id?: string
          organization_id?: string
          origin?: string | null
          rate_percent?: number
          tax_amount?: number
          tax_base?: number
          tax_code?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fiscal_document_taxes_tenant_id_organization_id_document__fkey1"
            columns: ["tenant_id", "organization_id", "document_id", "item_id"]
            isOneToOne: false
            referencedRelation: "fiscal_document_items"
            referencedColumns: [
              "tenant_id",
              "organization_id",
              "document_id",
              "id",
            ]
          },
          {
            foreignKeyName: "fiscal_document_taxes_tenant_id_organization_id_document_i_fkey"
            columns: ["tenant_id", "organization_id", "document_id"]
            isOneToOne: false
            referencedRelation: "fiscal_documents"
            referencedColumns: ["tenant_id", "organization_id", "id"]
          },
          {
            foreignKeyName: "fiscal_document_taxes_tenant_id_organization_id_fkey"
            columns: ["tenant_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "client_organizations"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      fiscal_documents: {
        Row: {
          access_key: string | null
          consistency: Json | null
          created_at: string
          document_number: string | null
          document_type: string
          establishment_id: string | null
          id: string
          issued_at: string | null
          issuer_document: string | null
          issuer_name: string | null
          model: string | null
          nature_of_operation: string | null
          operation_type: string | null
          organization_id: string
          original_filename: string
          parsed_at: string | null
          parser_version: string | null
          protocol_number: string | null
          recipient_document: string | null
          recipient_name: string | null
          series: string | null
          sha256: string | null
          status: string
          storage_path: string
          tenant_id: string
          total_cofins: number | null
          total_discount: number | null
          total_freight: number | null
          total_icms: number | null
          total_icms_base: number | null
          total_icms_st: number | null
          total_icms_st_base: number | null
          total_insurance: number | null
          total_invoice: number | null
          total_ipi: number | null
          total_issqn: number | null
          total_other_expenses: number | null
          total_pis: number | null
          total_products: number | null
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          access_key?: string | null
          consistency?: Json | null
          created_at?: string
          document_number?: string | null
          document_type: string
          establishment_id?: string | null
          id?: string
          issued_at?: string | null
          issuer_document?: string | null
          issuer_name?: string | null
          model?: string | null
          nature_of_operation?: string | null
          operation_type?: string | null
          organization_id: string
          original_filename: string
          parsed_at?: string | null
          parser_version?: string | null
          protocol_number?: string | null
          recipient_document?: string | null
          recipient_name?: string | null
          series?: string | null
          sha256?: string | null
          status?: string
          storage_path: string
          tenant_id: string
          total_cofins?: number | null
          total_discount?: number | null
          total_freight?: number | null
          total_icms?: number | null
          total_icms_base?: number | null
          total_icms_st?: number | null
          total_icms_st_base?: number | null
          total_insurance?: number | null
          total_invoice?: number | null
          total_ipi?: number | null
          total_issqn?: number | null
          total_other_expenses?: number | null
          total_pis?: number | null
          total_products?: number | null
          uploaded_by?: string
        }
        Update: {
          access_key?: string | null
          consistency?: Json | null
          created_at?: string
          document_number?: string | null
          document_type?: string
          establishment_id?: string | null
          id?: string
          issued_at?: string | null
          issuer_document?: string | null
          issuer_name?: string | null
          model?: string | null
          nature_of_operation?: string | null
          operation_type?: string | null
          organization_id?: string
          original_filename?: string
          parsed_at?: string | null
          parser_version?: string | null
          protocol_number?: string | null
          recipient_document?: string | null
          recipient_name?: string | null
          series?: string | null
          sha256?: string | null
          status?: string
          storage_path?: string
          tenant_id?: string
          total_cofins?: number | null
          total_discount?: number | null
          total_freight?: number | null
          total_icms?: number | null
          total_icms_base?: number | null
          total_icms_st?: number | null
          total_icms_st_base?: number | null
          total_insurance?: number | null
          total_invoice?: number | null
          total_ipi?: number | null
          total_issqn?: number | null
          total_other_expenses?: number | null
          total_pis?: number | null
          total_products?: number | null
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "fiscal_documents_tenant_id_organization_id_establishment_i_fkey"
            columns: ["tenant_id", "organization_id", "establishment_id"]
            isOneToOne: false
            referencedRelation: "establishments"
            referencedColumns: ["tenant_id", "organization_id", "id"]
          },
          {
            foreignKeyName: "fiscal_documents_tenant_id_organization_id_fkey"
            columns: ["tenant_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "client_organizations"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      memberships: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["membership_role"]
          tenant_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["membership_role"]
          tenant_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["membership_role"]
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "memberships_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      processing_tasks: {
        Row: {
          attempts: number
          available_at: string
          created_at: string
          document_id: string | null
          id: string
          idempotency_key: string | null
          last_error: string | null
          locked_at: string | null
          organization_id: string
          payload: NonNullable<Json>
          status: string
          task_type: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          available_at?: string
          created_at?: string
          document_id?: string | null
          id?: string
          idempotency_key?: string | null
          last_error?: string | null
          locked_at?: string | null
          organization_id: string
          payload?: NonNullable<Json>
          status?: string
          task_type: string
          tenant_id: string
        }
        Update: {
          attempts?: number
          available_at?: string
          created_at?: string
          document_id?: string | null
          id?: string
          idempotency_key?: string | null
          last_error?: string | null
          locked_at?: string | null
          organization_id?: string
          payload?: NonNullable<Json>
          status?: string
          task_type?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "processing_tasks_tenant_id_organization_id_document_id_fkey"
            columns: ["tenant_id", "organization_id", "document_id"]
            isOneToOne: false
            referencedRelation: "fiscal_documents"
            referencedColumns: ["tenant_id", "organization_id", "id"]
          },
          {
            foreignKeyName: "processing_tasks_tenant_id_organization_id_fkey"
            columns: ["tenant_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "client_organizations"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      products: {
        Row: {
          cest: string | null
          created_at: string
          description: string
          gtin: string | null
          id: string
          internal_code: string | null
          ncm: string | null
          organization_id: string
          tenant_id: string
          unit: string | null
        }
        ComputedFields: never
        Insert: {
          cest?: string | null
          created_at?: string
          description: string
          gtin?: string | null
          id?: string
          internal_code?: string | null
          ncm?: string | null
          organization_id: string
          tenant_id: string
          unit?: string | null
        }
        Update: {
          cest?: string | null
          created_at?: string
          description?: string
          gtin?: string | null
          id?: string
          internal_code?: string | null
          ncm?: string | null
          organization_id?: string
          tenant_id?: string
          unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "products_tenant_id_organization_id_fkey"
            columns: ["tenant_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "client_organizations"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string
          id: string
          preferences: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string
          id: string
          preferences?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_name?: string
          id?: string
          preferences?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      services: {
        Row: {
          created_at: string
          description: string
          id: string
          internal_code: string | null
          nbs: string | null
          organization_id: string
          reference_municipality: string | null
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description: string
          id?: string
          internal_code?: string | null
          nbs?: string | null
          organization_id: string
          reference_municipality?: string | null
          tenant_id: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          internal_code?: string | null
          nbs?: string | null
          organization_id?: string
          reference_municipality?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "services_tenant_id_organization_id_fkey"
            columns: ["tenant_id", "organization_id"]
            isOneToOne: false
            referencedRelation: "client_organizations"
            referencedColumns: ["tenant_id", "id"]
          },
        ]
      }
      tax_calculations: {
        Row: {
          amount_due: number
          annex: string | null
          bracket: number | null
          calculation_base: number
          calculation_kind: string
          created_at: string
          created_by: string
          credits: number
          deduction: number | null
          engine_version: string
          establishment_id: string
          exclusions: number
          factor_r_applied: boolean | null
          gross_tax: number
          id: string
          nominal_percent: number | null
          organization_id: string
          payroll12: number | null
          period: string
          profile_id: string
          profile_snapshot: NonNullable<Json>
          rate_percent: number
          rbt12: number | null
          reduction_percent: number
          revenue: number
          source: string
          tax_name: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          amount_due: number
          annex?: string | null
          bracket?: number | null
          calculation_base: number
          calculation_kind?: string
          created_at?: string
          created_by: string
          credits: number
          deduction?: number | null
          engine_version?: string
          establishment_id: string
          exclusions: number
          factor_r_applied?: boolean | null
          gross_tax: number
          id?: string
          nominal_percent?: number | null
          organization_id: string
          payroll12?: number | null
          period: string
          profile_id: string
          profile_snapshot: NonNullable<Json>
          rate_percent: number
          rbt12?: number | null
          reduction_percent: number
          revenue: number
          source: string
          tax_name: string
          tenant_id: string
        }
        Update: {
          amount_due?: number
          annex?: string | null
          bracket?: number | null
          calculation_base?: number
          calculation_kind?: string
          created_at?: string
          created_by?: string
          credits?: number
          deduction?: number | null
          engine_version?: string
          establishment_id?: string
          exclusions?: number
          factor_r_applied?: boolean | null
          gross_tax?: number
          id?: string
          nominal_percent?: number | null
          organization_id?: string
          payroll12?: number | null
          period?: string
          profile_id?: string
          profile_snapshot?: NonNullable<Json>
          rate_percent?: number
          rbt12?: number | null
          reduction_percent?: number
          revenue?: number
          source?: string
          tax_name?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tax_calculations_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "establishment_fiscal_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tax_calculations_tenant_id_organization_id_establishment_i_fkey"
            columns: ["tenant_id", "organization_id", "establishment_id"]
            isOneToOne: false
            referencedRelation: "establishments"
            referencedColumns: ["tenant_id", "organization_id", "id"]
          },
        ]
      }
      tenants: {
        Row: {
          created_at: string
          created_by: string
          id: string
          kind: Database["public"]["Enums"]["workspace_kind"]
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          kind: Database["public"]["Enums"]["workspace_kind"]
          name: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          kind?: Database["public"]["Enums"]["workspace_kind"]
          name?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_access_fiscal_path: {
        Args: { path: string; writing?: boolean }
        Returns: boolean
      }
      can_access_organization: {
        Args: { o: string; t: string; writing?: boolean }
        Returns: boolean
      }
      create_workspace: {
        Args: {
          workspace_name: string
          workspace_type: Database["public"]["Enums"]["workspace_kind"]
        }
        Returns: string
      }
      is_workspace_member: {
        Args: { management?: boolean; t: string }
        Returns: boolean
      }
      register_company_with_cnpj: {
        Args: {
          cnpj: string
          legal_name: string
          t: string
          trade_name: string
        }
        Returns: string
      }
      simulate_simples: {
        Args: {
          calculation_period: string
          e: string
          exclusions_value: number
          o: string
          ordinary_case: boolean
          payroll_value: number
          rbt_value: number
          requested_annex: string
          revenue_value: number
          t: string
          use_factor_r: boolean
        }
        Returns: string
      }
      simulate_tax: {
        Args: {
          calculation_period: string
          credit_value: number
          e: string
          exclusions_value: number
          o: string
          rate: number
          reduction: number
          reference_source: string
          revenue_value: number
          t: string
          tax: string
        }
        Returns: string
      }
      store_fiscal_document: {
        Args: { p_document: Json; p_items: Json }
        Returns: string
      }
      valid_cnpj: { Args: { value: string }; Returns: boolean }
    }
    Enums: {
      membership_role: "owner" | "admin" | "analyst" | "client"
      workspace_kind: "accounting_office" | "company"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      membership_role: ["owner", "admin", "analyst", "client"],
      workspace_kind: ["accounting_office", "company"],
    },
  },
} as const
