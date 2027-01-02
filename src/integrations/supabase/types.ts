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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      absence_reasons: {
        Row: {
          active: boolean
          created_at: string
          description: string | null
          id: string
          is_default: boolean
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          description?: string | null
          id?: string
          is_default?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          description?: string | null
          id?: string
          is_default?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      activities: {
        Row: {
          active: boolean
          audience: string
          created_at: string
          description: string | null
          id: string
          is_object_default: boolean
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          audience?: string
          created_at?: string
          description?: string | null
          id?: string
          is_object_default?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          audience?: string
          created_at?: string
          description?: string | null
          id?: string
          is_object_default?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      activity_projects: {
        Row: {
          activity_id: string
          created_at: string
          id: string
          project_id: string
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          created_at?: string
          id?: string
          project_id: string
        }
        Update: {
          activity_id?: string
          created_at?: string
          id?: string
          project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_projects_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_projects_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "active_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_projects_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_types: {
        Row: {
          code: string
          created_at: string
          id: string
          include_in_portfolio: boolean
          is_hidden: boolean
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          include_in_portfolio?: boolean
          is_hidden?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          include_in_portfolio?: boolean
          is_hidden?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      admin_audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          actor_name: string
          changes: NonNullable<Json>
          created_at: string
          entity_id: string | null
          entity_label: string
          entity_type: string
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          actor_name: string
          changes?: NonNullable<Json>
          created_at?: string
          entity_id?: string | null
          entity_label: string
          entity_type: string
          id?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_name?: string
          changes?: NonNullable<Json>
          created_at?: string
          entity_id?: string | null
          entity_label?: string
          entity_type?: string
          id?: string
        }
        Relationships: []
      }
      approver_delegations: {
        Row: {
          created_at: string
          created_by: string | null
          delegate_id: string
          delegator_id: string
          ends_on: string
          id: string
          is_active: boolean
          starts_on: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          delegate_id: string
          delegator_id: string
          ends_on: string
          id?: string
          is_active?: boolean
          starts_on: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          delegate_id?: string
          delegator_id?: string
          ends_on?: string
          id?: string
          is_active?: boolean
          starts_on?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "approver_delegations_delegate_id_fkey"
            columns: ["delegate_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approver_delegations_delegator_id_fkey"
            columns: ["delegator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      approver_organizations: {
        Row: {
          approver_id: string
          created_at: string
          organization_id: string
        }
        ComputedFields: never
        Insert: {
          approver_id: string
          created_at?: string
          organization_id: string
        }
        Update: {
          approver_id?: string
          created_at?: string
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "approver_organizations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_exports: {
        Row: {
          created_at: string
          created_by: string | null
          csv_content: string
          filename: string
          id: string
          period_month: number
          period_year: number
          row_count: number
          total_hours: number
          xlsx_base64: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          csv_content?: string
          filename: string
          id?: string
          period_month: number
          period_year: number
          row_count?: number
          total_hours?: number
          xlsx_base64?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          csv_content?: string
          filename?: string
          id?: string
          period_month?: number
          period_year?: number
          row_count?: number
          total_hours?: number
          xlsx_base64?: string | null
        }
        Relationships: []
      }
      bridge_days: {
        Row: {
          created_at: string
          day_date: string
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day_date: string
          id?: string
          name?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          day_date?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      configuration_items: {
        Row: {
          ci_number: string | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          id: string
          is_active: boolean
          name: string
          object_number: string | null
          organization_id: string | null
          service_type: string | null
          system_administrator: string | null
          system_owner: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ci_number?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          id?: string
          is_active?: boolean
          name: string
          object_number?: string | null
          organization_id?: string | null
          service_type?: string | null
          system_administrator?: string | null
          system_owner?: string | null
          updated_at?: string
        }
        Update: {
          ci_number?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          id?: string
          is_active?: boolean
          name?: string
          object_number?: string | null
          organization_id?: string | null
          service_type?: string | null
          system_administrator?: string | null
          system_owner?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "configuration_items_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "configuration_items_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          contact_email: string | null
          contact_phone: string | null
          created_at: string
          id: string
          name: string
          notes: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          id?: string
          name: string
          notes?: string | null
          updated_at?: string
        }
        Update: {
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          id?: string
          name?: string
          notes?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      email_notifications: {
        Row: {
          attempts: number
          created_at: string
          dedupe_key: string
          id: string
          kind: string
          last_error: string | null
          processing_at: string | null
          recipient_user_id: string
          reviewer_id: string | null
          sent_at: string | null
          week_end: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          dedupe_key: string
          id?: string
          kind: string
          last_error?: string | null
          processing_at?: string | null
          recipient_user_id: string
          reviewer_id?: string | null
          sent_at?: string | null
          week_end: string
          week_start: string
        }
        Update: {
          attempts?: number
          created_at?: string
          dedupe_key?: string
          id?: string
          kind?: string
          last_error?: string | null
          processing_at?: string | null
          recipient_user_id?: string
          reviewer_id?: string | null
          sent_at?: string | null
          week_end?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_notifications_recipient_user_id_fkey"
            columns: ["recipient_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_notifications_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      email_settings: {
        Row: {
          created_at: string
          id: string
          name: string
          password_changed_at: string | null
          provider: string
          sender_address: string | null
          sender_name: string | null
          singleton: boolean
          smtp_host: string | null
          smtp_port: number | null
          smtp_security: string | null
          smtp_username: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name?: string
          password_changed_at?: string | null
          provider?: string
          sender_address?: string | null
          sender_name?: string | null
          singleton?: boolean
          smtp_host?: string | null
          smtp_port?: number | null
          smtp_security?: string | null
          smtp_username?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          password_changed_at?: string | null
          provider?: string
          sender_address?: string | null
          sender_name?: string | null
          singleton?: boolean
          smtp_host?: string | null
          smtp_port?: number | null
          smtp_security?: string | null
          smtp_username?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      email_settings_credentials: {
        Row: {
          email_settings_id: string
          password_ciphertext: string
        }
        ComputedFields: never
        Insert: {
          email_settings_id: string
          password_ciphertext: string
        }
        Update: {
          email_settings_id?: string
          password_ciphertext?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_settings_credentials_email_settings_id_fkey"
            columns: ["email_settings_id"]
            isOneToOne: true
            referencedRelation: "email_settings"
            referencedColumns: ["id"]
          },
        ]
      }
      hourly_rates: {
        Row: {
          created_at: string
          employment_type: string
          hourly_rate: number
          id: string
          name: string
          updated_at: string
          valid_from: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          employment_type: string
          hourly_rate: number
          id?: string
          name?: string
          updated_at?: string
          valid_from?: string
        }
        Update: {
          created_at?: string
          employment_type?: string
          hourly_rate?: number
          id?: string
          name?: string
          updated_at?: string
          valid_from?: string
        }
        Relationships: []
      }
      organizations: {
        Row: {
          created_at: string
          id: string
          manager_id: string | null
          name: string
          parent_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          manager_id?: string | null
          name: string
          parent_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          manager_id?: string | null
          name?: string
          parent_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organizations_manager_id_fkey"
            columns: ["manager_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organizations_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          employment_type: string
          full_name: string | null
          id: string
          must_change_password: boolean
          organization_id: string | null
          requested_organization_id: string | null
          team_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          employment_type?: string
          full_name?: string | null
          id: string
          must_change_password?: boolean
          organization_id?: string | null
          requested_organization_id?: string | null
          team_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          employment_type?: string
          full_name?: string | null
          id?: string
          must_change_password?: boolean
          organization_id?: string | null
          requested_organization_id?: string | null
          team_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_requested_organization_id_fkey"
            columns: ["requested_organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      project_managers: {
        Row: {
          created_at: string
          project_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          project_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          project_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_managers_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "active_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_managers_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_managers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      project_members: {
        Row: {
          created_at: string
          id: string
          project_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          project_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          project_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_members_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "active_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_members_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_organizations: {
        Row: {
          created_at: string
          organization_id: string
          project_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          organization_id: string
          project_id: string
        }
        Update: {
          created_at?: string
          organization_id?: string
          project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_organizations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_organizations_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "active_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_organizations_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          active: boolean
          activity_type_id: string | null
          budget_hours: number | null
          configuration_item_id: string | null
          created_at: string
          created_by: string | null
          created_by_name: string | null
          customer_id: string | null
          description: string | null
          economic_project_number: string | null
          ended_on: string | null
          id: string
          is_capex: boolean
          is_default: boolean
          is_object_project: boolean
          is_public: boolean
          linked_entity_type: string | null
          name: string
          object_number: string | null
          opex_project_number: string | null
          pob_number: string | null
          project_type: string | null
          require_time_type: boolean
          restrict_activities: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          activity_type_id?: string | null
          budget_hours?: number | null
          configuration_item_id?: string | null
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          customer_id?: string | null
          description?: string | null
          economic_project_number?: string | null
          ended_on?: string | null
          id?: string
          is_capex?: boolean
          is_default?: boolean
          is_object_project?: boolean
          is_public?: boolean
          linked_entity_type?: string | null
          name: string
          object_number?: string | null
          opex_project_number?: string | null
          pob_number?: string | null
          project_type?: string | null
          require_time_type?: boolean
          restrict_activities?: boolean
          updated_at?: string
        }
        Update: {
          active?: boolean
          activity_type_id?: string | null
          budget_hours?: number | null
          configuration_item_id?: string | null
          created_at?: string
          created_by?: string | null
          created_by_name?: string | null
          customer_id?: string | null
          description?: string | null
          economic_project_number?: string | null
          ended_on?: string | null
          id?: string
          is_capex?: boolean
          is_default?: boolean
          is_object_project?: boolean
          is_public?: boolean
          linked_entity_type?: string | null
          name?: string
          object_number?: string | null
          opex_project_number?: string | null
          pob_number?: string | null
          project_type?: string | null
          require_time_type?: boolean
          restrict_activities?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_activity_type_id_fkey"
            columns: ["activity_type_id"]
            isOneToOne: false
            referencedRelation: "activity_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_configuration_item_id_fkey"
            columns: ["configuration_item_id"]
            isOneToOne: false
            referencedRelation: "configuration_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      service_type_activity_mappings: {
        Row: {
          activity_type_id: string | null
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activity_type_id?: string | null
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          activity_type_id?: string | null
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_type_activity_mappings_activity_type_id_fkey"
            columns: ["activity_type_id"]
            isOneToOne: false
            referencedRelation: "activity_types"
            referencedColumns: ["id"]
          },
        ]
      }
      teams: {
        Row: {
          created_at: string
          id: string
          name: string
          organization_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          organization_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          organization_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teams_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      time_entries: {
        Row: {
          absence_reason_id: string | null
          activity_id: string | null
          created_at: string
          description: string | null
          end_time: string | null
          entry_date: string
          hours: number
          id: string
          is_absence: boolean
          project_id: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          start_time: string | null
          status: Database["public"]["Enums"]["entry_status"]
          time_type: Database["public"]["Enums"]["time_type"]
          time_type_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          absence_reason_id?: string | null
          activity_id?: string | null
          created_at?: string
          description?: string | null
          end_time?: string | null
          entry_date: string
          hours: number
          id?: string
          is_absence?: boolean
          project_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          start_time?: string | null
          status?: Database["public"]["Enums"]["entry_status"]
          time_type?: Database["public"]["Enums"]["time_type"]
          time_type_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          absence_reason_id?: string | null
          activity_id?: string | null
          created_at?: string
          description?: string | null
          end_time?: string | null
          entry_date?: string
          hours?: number
          id?: string
          is_absence?: boolean
          project_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          start_time?: string | null
          status?: Database["public"]["Enums"]["entry_status"]
          time_type?: Database["public"]["Enums"]["time_type"]
          time_type_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "time_entries_absence_reason_id_fkey"
            columns: ["absence_reason_id"]
            isOneToOne: false
            referencedRelation: "absence_reasons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entries_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entries_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "active_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entries_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entries_time_type_id_fkey"
            columns: ["time_type_id"]
            isOneToOne: false
            referencedRelation: "time_types"
            referencedColumns: ["id"]
          },
        ]
      }
      time_entry_history: {
        Row: {
          action: string
          changed_by: string | null
          changed_fields: string[] | null
          created_at: string
          entry_date: string | null
          entry_owner_id: string
          id: string
          new_data: Json | null
          old_data: Json | null
          time_entry_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          changed_by?: string | null
          changed_fields?: string[] | null
          created_at?: string
          entry_date?: string | null
          entry_owner_id: string
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          time_entry_id?: string | null
        }
        Update: {
          action?: string
          changed_by?: string | null
          changed_fields?: string[] | null
          created_at?: string
          entry_date?: string | null
          entry_owner_id?: string
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          time_entry_id?: string | null
        }
        Relationships: []
      }
      time_row_notes: {
        Row: {
          created_at: string
          id: string
          note: string
          row_key: string
          updated_at: string
          user_id: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          note?: string
          row_key: string
          updated_at?: string
          user_id: string
          week_start: string
        }
        Update: {
          created_at?: string
          id?: string
          note?: string
          row_key?: string
          updated_at?: string
          user_id?: string
          week_start?: string
        }
        Relationships: []
      }
      time_types: {
        Row: {
          active: boolean
          billable: boolean
          code: Database["public"]["Enums"]["time_type"]
          created_at: string
          factor: number
          id: string
          name: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          billable?: boolean
          code: Database["public"]["Enums"]["time_type"]
          created_at?: string
          factor?: number
          id?: string
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          billable?: boolean
          code?: Database["public"]["Enums"]["time_type"]
          created_at?: string
          factor?: number
          id?: string
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      timesheet_comments: {
        Row: {
          author_id: string
          comment: string
          created_at: string
          id: string
          time_entry_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          comment: string
          created_at?: string
          id?: string
          time_entry_id: string
        }
        Update: {
          author_id?: string
          comment?: string
          created_at?: string
          id?: string
          time_entry_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "timesheet_comments_time_entry_id_fkey"
            columns: ["time_entry_id"]
            isOneToOne: false
            referencedRelation: "priced_time_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheet_comments_time_entry_id_fkey"
            columns: ["time_entry_id"]
            isOneToOne: false
            referencedRelation: "time_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      timesheet_templates: {
        Row: {
          absence_reason_id: string | null
          activity_id: string | null
          created_at: string
          effective_from: string
          id: string
          is_absence: boolean
          project_id: string | null
          time_type: Database["public"]["Enums"]["time_type"]
          time_type_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          absence_reason_id?: string | null
          activity_id?: string | null
          created_at?: string
          effective_from?: string
          id?: string
          is_absence?: boolean
          project_id?: string | null
          time_type?: Database["public"]["Enums"]["time_type"]
          time_type_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          absence_reason_id?: string | null
          activity_id?: string | null
          created_at?: string
          effective_from?: string
          id?: string
          is_absence?: boolean
          project_id?: string | null
          time_type?: Database["public"]["Enums"]["time_type"]
          time_type_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "timesheet_templates_absence_reason_id_fkey"
            columns: ["absence_reason_id"]
            isOneToOne: false
            referencedRelation: "absence_reasons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheet_templates_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheet_templates_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "active_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheet_templates_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheet_templates_time_type_id_fkey"
            columns: ["time_type_id"]
            isOneToOne: false
            referencedRelation: "time_types"
            referencedColumns: ["id"]
          },
        ]
      }
      user_introductions: {
        Row: {
          completed_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_introductions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_ui_preferences: {
        Row: {
          collapsed_absences: NonNullable<Json>
          collapsed_projects: NonNullable<Json>
          totals_expanded: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          collapsed_absences?: NonNullable<Json>
          collapsed_projects?: NonNullable<Json>
          totals_expanded?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          collapsed_absences?: NonNullable<Json>
          collapsed_projects?: NonNullable<Json>
          totals_expanded?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      active_projects: {
        Row: {
          active: boolean | null
          created_at: string | null
          created_by: string | null
          created_by_name: string | null
          customer_id: string | null
          description: string | null
          economic_project_number: string | null
          ended_on: string | null
          id: string | null
          is_capex: boolean | null
          is_default: boolean | null
          is_object_project: boolean | null
          is_public: boolean | null
          linked_entity_type: string | null
          name: string | null
          object_number: string | null
          opex_project_number: string | null
          pob_number: string | null
          project_type: string | null
          require_time_type: boolean | null
          restrict_activities: boolean | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean | null
          created_at?: string | null
          created_by?: string | null
          created_by_name?: string | null
          customer_id?: string | null
          description?: string | null
          economic_project_number?: string | null
          ended_on?: string | null
          id?: string | null
          is_capex?: boolean | null
          is_default?: boolean | null
          is_object_project?: boolean | null
          is_public?: boolean | null
          linked_entity_type?: string | null
          name?: string | null
          object_number?: string | null
          opex_project_number?: string | null
          pob_number?: string | null
          project_type?: string | null
          require_time_type?: boolean | null
          restrict_activities?: boolean | null
          updated_at?: string | null
        }
        Update: {
          active?: boolean | null
          created_at?: string | null
          created_by?: string | null
          created_by_name?: string | null
          customer_id?: string | null
          description?: string | null
          economic_project_number?: string | null
          ended_on?: string | null
          id?: string | null
          is_capex?: boolean | null
          is_default?: boolean | null
          is_object_project?: boolean | null
          is_public?: boolean | null
          linked_entity_type?: string | null
          name?: string | null
          object_number?: string | null
          opex_project_number?: string | null
          pob_number?: string | null
          project_type?: string | null
          require_time_type?: boolean | null
          restrict_activities?: boolean | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "projects_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      priced_time_entries: {
        Row: {
          activity_id: string | null
          amount: number | null
          employment_type: string | null
          entry_date: string | null
          factor: number | null
          hourly_rate: number | null
          hours: number | null
          id: string | null
          project_id: string | null
          status: Database["public"]["Enums"]["entry_status"] | null
          time_type: Database["public"]["Enums"]["time_type"] | null
          time_type_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "time_entries_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entries_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "active_projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entries_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entries_time_type_id_fkey"
            columns: ["time_type_id"]
            isOneToOne: false
            referencedRelation: "time_types"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      absence_summary: {
        Args: { _from: string; _to: string; _user_id: string }
        Returns: {
          absence_reason_id: string
          approved_hours: number
          reason_name: string
          total_hours: number
        }[]
      }
      activity_allowed_for_user: {
        Args: { _activity_id: string; _user_id: string }
        Returns: boolean
      }
      admin_get_customers: {
        Args: Record<PropertyKey, never>
        Returns: {
          contact_email: string | null
          contact_phone: string | null
          created_at: string
          id: string
          name: string
          notes: string | null
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "customers"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      approver_can_access_user: {
        Args: { _approver: string; _user: string }
        Returns: boolean
      }
      assert_row_note_week_open: {
        Args: { _user_id: string; _week_start: string }
        Returns: undefined
      }
      audit_actor_id: { Args: Record<PropertyKey, never>; Returns: string }
      audit_display: { Args: { _field: string; _value: Json }; Returns: Json }
      can_assign_project: { Args: { _project_id: string }; Returns: boolean }
      can_manage_project: { Args: { _project_id: string }; Returns: boolean }
      can_manage_project_type: {
        Args: { _project_type: string }
        Returns: boolean
      }
      can_view_portfolio: { Args: { _user_id: string }; Returns: boolean }
      can_view_project: {
        Args: { _project_id: string; _user_id: string }
        Returns: boolean
      }
      claim_email_notifications: {
        Args: { _kind?: string; _limit?: number; _reviewer?: string }
        Returns: {
          attempts: number
          created_at: string
          dedupe_key: string
          id: string
          kind: string
          last_error: string | null
          processing_at: string | null
          recipient_user_id: string
          reviewer_id: string | null
          sent_at: string | null
          week_end: string
          week_start: string
        }[]
        SetofOptions: {
          from: "*"
          to: "email_notifications"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      count_pending_approval_weeks: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      deputy_candidates: {
        Args: { _managers_only?: boolean; _search: string }
        Returns: {
          email: string
          full_name: string
          id: string
        }[]
      }
      direct_approval_scope: {
        Args: { _approver: string; _user: string }
        Returns: boolean
      }
      get_customers_basic: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          name: string
        }[]
      }
      get_users_display: {
        Args: { _ids: string[] }
        Returns: {
          email: string
          full_name: string
          id: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_active_deputy: { Args: { _user_id: string }; Returns: boolean }
      is_project_manager: {
        Args: { _project_id: string; _user_id: string }
        Returns: boolean
      }
      is_project_member: {
        Args: { _project_id: string; _user_id: string }
        Returns: boolean
      }
      manager_can_adjust_user: {
        Args: { _manager: string; _user: string }
        Returns: boolean
      }
      monthly_approval_report: {
        Args: { _month: string }
        Returns: {
          email: string
          full_name: string
          organization_id: string
          organization_name: string
          total_hours: number
          user_id: string
          week_end: string
          week_start: string
          week_status: string
        }[]
      }
      monthly_week_statuses: {
        Args: { _month: string }
        Returns: {
          email: string
          full_name: string
          organization_id: string
          organization_name: string
          total_hours: number
          user_id: string
          week_end: string
          week_start: string
          week_status: string
        }[]
      }
      my_employees: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          full_name: string
          id: string
          last_sign_in_at: string
          last_time_registered_at: string
          organization_name: string
        }[]
      }
      my_employees_with_teams: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          full_name: string
          id: string
          last_sign_in_at: string
          last_time_registered_at: string
          organization_name: string
          team_name: string
        }[]
      }
      my_unsubmitted_weeks: {
        Args: Record<PropertyKey, never>
        Returns: {
          total_hours: number
          week_start: string
        }[]
      }
      object_activity_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      organization_in_subtree: {
        Args: { _org: string; _root: string }
        Returns: boolean
      }
      organization_manager_candidates: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          full_name: string
          id: string
        }[]
      }
      password_change_pending: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      portfolio_costs: {
        Args: Record<PropertyKey, never>
        Returns: {
          cost: number
          project_id: string
          unpriced_hours: number
        }[]
      }
      project_assignable_users: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          full_name: string
          id: string
        }[]
      }
      project_budget_usage: {
        Args: { _project_ids: string[] }
        Returns: {
          project_id: string
          total_hours: number
        }[]
      }
      project_configuration_items: {
        Args: Record<PropertyKey, never>
        Returns: {
          ci_number: string
          id: string
          is_active: boolean
          name: string
          object_number: string
        }[]
      }
      project_configuration_items_with_mapping: {
        Args: Record<PropertyKey, never>
        Returns: {
          activity_type_hidden: boolean
          activity_type_id: string
          ci_number: string
          id: string
          is_active: boolean
          name: string
          object_number: string
          service_type: string
        }[]
      }
      project_costs: {
        Args: {
          _from?: string
          _project_ids: string[]
          _status?: Database["public"]["Enums"]["entry_status"]
          _to?: string
        }
        Returns: {
          cost: number
          employment_type: string
          hours: number
          project_id: string
          unpriced_hours: number
        }[]
      }
      project_hours_summary: {
        Args: { _project_ids: string[] }
        Returns: {
          approved_hours: number
          draft_hours: number
          project_id: string
          returned_hours: number
          submitted_hours: number
          total_hours: number
        }[]
      }
      project_open_to_user: {
        Args: { _project_id: string; _user_id: string }
        Returns: boolean
      }
      project_portfolio: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: boolean
          budget_hours: number
          customer_name: string
          economic_project_number: string
          ended_on: string
          is_capex: boolean
          linked_entity_type: string
          manager_names: string[]
          month_hours: number
          name: string
          object_number: string
          opex_project_number: string
          pob_number: string
          project_id: string
          project_type: string
          total_hours: number
        }[]
      }
      project_portfolio_with_activity_types: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: boolean
          activity_type: string
          budget_hours: number
          customer_name: string
          economic_project_number: string
          ended_on: string
          is_capex: boolean
          linked_entity_type: string
          manager_names: string[]
          month_hours: number
          name: string
          object_number: string
          opex_project_number: string
          pob_number: string
          project_id: string
          project_type: string
          total_hours: number
        }[]
      }
      project_time_details: {
        Args: { _project_ids: string[] }
        Returns: {
          activity_type: string
          configuration_item: string
          manager_names: string[]
          project_id: string
        }[]
      }
      queue_due_weekly_email_reminders: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      queue_weekly_email_reminders: {
        Args: { _week_start: string }
        Returns: number
      }
      reviewable_time_entries: {
        Args: { _status: Database["public"]["Enums"]["entry_status"] }
        Returns: {
          absence_reason_id: string | null
          activity_id: string | null
          created_at: string
          description: string | null
          end_time: string | null
          entry_date: string
          hours: number
          id: string
          is_absence: boolean
          project_id: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          start_time: string | null
          status: Database["public"]["Enums"]["entry_status"]
          time_type: Database["public"]["Enums"]["time_type"]
          time_type_id: string | null
          updated_at: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "time_entries"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      save_email_settings: {
        Args: {
          _host?: string
          _password_ciphertext?: string
          _port?: number
          _provider: string
          _security?: string
          _sender_address?: string
          _sender_name?: string
          _username?: string
        }
        Returns: undefined
      }
      selectable_activities: {
        Args: { _user_id?: string }
        Returns: {
          active: boolean
          audience: string
          created_at: string
          description: string | null
          id: string
          is_object_default: boolean
          name: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "activities"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      sync_object_project: { Args: { _item_id: string }; Returns: undefined }
    }
    Enums: {
      app_role:
        | "admin"
        | "employee"
        | "approver"
        | "line_manager"
        | "portfolio_manager"
        | "economy"
      entry_status: "draft" | "submitted" | "approved" | "returned"
      time_type: "normal" | "overtime_simple" | "overtime_qualified"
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
      app_role: [
        "admin",
        "employee",
        "approver",
        "line_manager",
        "portfolio_manager",
        "economy",
      ],
      entry_status: ["draft", "submitted", "approved", "returned"],
      time_type: ["normal", "overtime_simple", "overtime_qualified"],
    },
  },
} as const
