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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      appointments: {
        Row: {
          appointment_at: string
          created_at: string
          id: string
          location: string | null
          notes: string | null
          owner_id: string
          provider_name: string
        }
        Insert: {
          appointment_at: string
          created_at?: string
          id?: string
          location?: string | null
          notes?: string | null
          owner_id?: string
          provider_name: string
        }
        Update: {
          appointment_at?: string
          created_at?: string
          id?: string
          location?: string | null
          notes?: string | null
          owner_id?: string
          provider_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointments_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bond_onboarding: {
        Row: {
          completed_at: string | null
          couple_id: string
          creator_confirmed: boolean
          creator_pet: string | null
          draft_name: string | null
          partner_confirmed: boolean
          partner_pet: string | null
        }
        Insert: {
          completed_at?: string | null
          couple_id: string
          creator_confirmed?: boolean
          creator_pet?: string | null
          draft_name?: string | null
          partner_confirmed?: boolean
          partner_pet?: string | null
        }
        Update: {
          completed_at?: string | null
          couple_id?: string
          creator_confirmed?: boolean
          creator_pet?: string | null
          draft_name?: string | null
          partner_confirmed?: boolean
          partner_pet?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bond_onboarding_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: true
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      bond_score_history: {
        Row: {
          couple_id: string
          delta: number
          id: string
          reason: string
          recorded_at: string
          score: number
        }
        Insert: {
          couple_id: string
          delta?: number
          id?: string
          reason: string
          recorded_at?: string
          score: number
        }
        Update: {
          couple_id?: string
          delta?: number
          id?: string
          reason?: string
          recorded_at?: string
          score?: number
        }
        Relationships: [
          {
            foreignKeyName: "bond_score_history_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      bond_worlds: {
        Row: {
          bond_score: number
          couple_id: string
          in_conflict: boolean
          pet_mood: string
          pet_name: string
          pet_type: string
          recovery_ends_at: string | null
          tree_stage: string
          updated_at: string
        }
        Insert: {
          bond_score?: number
          couple_id: string
          in_conflict?: boolean
          pet_mood?: string
          pet_name?: string
          pet_type?: string
          recovery_ends_at?: string | null
          tree_stage?: string
          updated_at?: string
        }
        Update: {
          bond_score?: number
          couple_id?: string
          in_conflict?: boolean
          pet_mood?: string
          pet_name?: string
          pet_type?: string
          recovery_ends_at?: string | null
          tree_stage?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bond_worlds_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: true
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      completed_dates: {
        Row: {
          completed_at: string
          couple_id: string
          id: string
          idea_id: string
          reflection: string | null
        }
        Insert: {
          completed_at?: string
          couple_id: string
          id?: string
          idea_id: string
          reflection?: string | null
        }
        Update: {
          completed_at?: string
          couple_id?: string
          id?: string
          idea_id?: string
          reflection?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "completed_dates_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "completed_dates_idea_id_fkey"
            columns: ["idea_id"]
            isOneToOne: false
            referencedRelation: "date_ideas"
            referencedColumns: ["id"]
          },
        ]
      }
      conflict_responses: {
        Row: {
          couple_id: string
          created_at: string
          feel_text: string
          id: string
          my_part_text: string
          need_text: string
          session_id: string
          user_id: string
        }
        Insert: {
          couple_id: string
          created_at?: string
          feel_text: string
          id?: string
          my_part_text: string
          need_text: string
          session_id: string
          user_id?: string
        }
        Update: {
          couple_id?: string
          created_at?: string
          feel_text?: string
          id?: string
          my_part_text?: string
          need_text?: string
          session_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conflict_responses_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conflict_responses_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "conflict_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conflict_responses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      conflict_sessions: {
        Row: {
          cooldown_ends_at: string | null
          couple_id: string
          created_at: string
          creator_ready: boolean
          id: string
          initiated_by: string
          partner_ready: boolean
          resolution_notes: string | null
          resolved_at: string | null
          status: string
          topic: string | null
        }
        Insert: {
          cooldown_ends_at?: string | null
          couple_id: string
          created_at?: string
          creator_ready?: boolean
          id?: string
          initiated_by?: string
          partner_ready?: boolean
          resolution_notes?: string | null
          resolved_at?: string | null
          status?: string
          topic?: string | null
        }
        Update: {
          cooldown_ends_at?: string | null
          couple_id?: string
          created_at?: string
          creator_ready?: boolean
          id?: string
          initiated_by?: string
          partner_ready?: boolean
          resolution_notes?: string | null
          resolved_at?: string | null
          status?: string
          topic?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conflict_sessions_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conflict_sessions_initiated_by_fkey"
            columns: ["initiated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      couple_challenges: {
        Row: {
          challenge_id: string
          completed_at: string | null
          couple_id: string
          id: string
          reflection: string | null
          started_at: string
          status: string
        }
        Insert: {
          challenge_id: string
          completed_at?: string | null
          couple_id: string
          id?: string
          reflection?: string | null
          started_at?: string
          status?: string
        }
        Update: {
          challenge_id?: string
          completed_at?: string | null
          couple_id?: string
          id?: string
          reflection?: string | null
          started_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "couple_challenges_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "spark_challenges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "couple_challenges_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      couple_members: {
        Row: {
          couple_id: string
          joined_at: string
          role: string
          user_id: string
        }
        Insert: {
          couple_id: string
          joined_at?: string
          role?: string
          user_id: string
        }
        Update: {
          couple_id?: string
          joined_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "couple_members_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "couple_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      couples: {
        Row: {
          anniversary_date: string | null
          created_at: string
          currency_code: string
          id: string
          is_long_distance: boolean
          name: string | null
        }
        Insert: {
          anniversary_date?: string | null
          created_at?: string
          currency_code?: string
          id?: string
          is_long_distance?: boolean
          name?: string | null
        }
        Update: {
          anniversary_date?: string | null
          created_at?: string
          currency_code?: string
          id?: string
          is_long_distance?: boolean
          name?: string | null
        }
        Relationships: []
      }
      cycle_logs: {
        Row: {
          couple_id: string | null
          created_at: string
          energy: number | null
          flow: string | null
          id: string
          is_period: boolean
          log_date: string
          mood: string | null
          notes: string | null
          symptoms: string[]
          user_id: string
        }
        Insert: {
          couple_id?: string | null
          created_at?: string
          energy?: number | null
          flow?: string | null
          id?: string
          is_period?: boolean
          log_date?: string
          mood?: string | null
          notes?: string | null
          symptoms?: string[]
          user_id?: string
        }
        Update: {
          couple_id?: string | null
          created_at?: string
          energy?: number | null
          flow?: string | null
          id?: string
          is_period?: boolean
          log_date?: string
          mood?: string | null
          notes?: string | null
          symptoms?: string[]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cycle_logs_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cycle_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cycle_settings: {
        Row: {
          avg_cycle_length: number
          avg_period_length: number
          couple_id: string | null
          share_fertility: boolean
          share_phase: boolean
          share_symptoms: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          avg_cycle_length?: number
          avg_period_length?: number
          couple_id?: string | null
          share_fertility?: boolean
          share_phase?: boolean
          share_symptoms?: boolean
          updated_at?: string
          user_id?: string
        }
        Update: {
          avg_cycle_length?: number
          avg_period_length?: number
          couple_id?: string | null
          share_fertility?: boolean
          share_phase?: boolean
          share_symptoms?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cycle_settings_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cycle_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_questions: {
        Row: {
          couple_id: string
          created_at: string
          id: string
          question_date: string
          question_id: string
        }
        Insert: {
          couple_id: string
          created_at?: string
          id?: string
          question_date?: string
          question_id: string
        }
        Update: {
          couple_id?: string
          created_at?: string
          id?: string
          question_date?: string
          question_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_questions_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_questions_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "questions"
            referencedColumns: ["id"]
          },
        ]
      }
      date_ideas: {
        Row: {
          budget: string
          description: string
          duration_mins: number
          id: string
          ldr_friendly: boolean
          mood: string
          title: string
        }
        Insert: {
          budget: string
          description: string
          duration_mins?: number
          id?: string
          ldr_friendly?: boolean
          mood: string
          title: string
        }
        Update: {
          budget?: string
          description?: string
          duration_mins?: number
          id?: string
          ldr_friendly?: boolean
          mood?: string
          title?: string
        }
        Relationships: []
      }
      emergency_card_tokens: {
        Row: {
          failed_attempts: number
          locked_until: string | null
          owner_id: string
          token: string
          updated_at: string
        }
        Insert: {
          failed_attempts?: number
          locked_until?: string | null
          owner_id?: string
          token?: string
          updated_at?: string
        }
        Update: {
          failed_attempts?: number
          locked_until?: string | null
          owner_id?: string
          token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "emergency_card_tokens_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      emergency_cards: {
        Row: {
          allergies_summary: string | null
          blood_type: string | null
          emergency_contact: string | null
          gp_contact: string | null
          meds_summary: string | null
          owner_id: string
          pin_code: string | null
          updated_at: string
        }
        Insert: {
          allergies_summary?: string | null
          blood_type?: string | null
          emergency_contact?: string | null
          gp_contact?: string | null
          meds_summary?: string | null
          owner_id?: string
          pin_code?: string | null
          updated_at?: string
        }
        Update: {
          allergies_summary?: string | null
          blood_type?: string | null
          emergency_contact?: string | null
          gp_contact?: string | null
          meds_summary?: string | null
          owner_id?: string
          pin_code?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "emergency_cards_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          all_day: boolean
          color: string
          couple_id: string
          created_at: string
          created_by: string
          description: string | null
          event_date: string
          event_type: string
          id: string
          location: string | null
          start_time: string | null
          title: string
        }
        Insert: {
          all_day?: boolean
          color?: string
          couple_id: string
          created_at?: string
          created_by?: string
          description?: string | null
          event_date: string
          event_type?: string
          id?: string
          location?: string | null
          start_time?: string | null
          title: string
        }
        Update: {
          all_day?: boolean
          color?: string
          couple_id?: string
          created_at?: string
          created_by?: string
          description?: string | null
          event_date?: string
          event_type?: string
          id?: string
          location?: string | null
          start_time?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          amount: number
          category_id: string | null
          couple_id: string
          created_at: string
          currency: string
          expense_date: string
          id: string
          notes: string | null
          paid_by: string
          receipt_path: string | null
          split_ratio: number
          split_type: string
          title: string
        }
        Insert: {
          amount: number
          category_id?: string | null
          couple_id: string
          created_at?: string
          currency?: string
          expense_date?: string
          id?: string
          notes?: string | null
          paid_by?: string
          receipt_path?: string | null
          split_ratio?: number
          split_type?: string
          title: string
        }
        Update: {
          amount?: number
          category_id?: string | null
          couple_id?: string
          created_at?: string
          currency?: string
          expense_date?: string
          id?: string
          notes?: string | null
          paid_by?: string
          receipt_path?: string | null
          split_ratio?: number
          split_type?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "expenses_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "finance_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_paid_by_fkey"
            columns: ["paid_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_categories: {
        Row: {
          budget_amount: number | null
          budget_period: string
          color: string
          couple_id: string
          created_at: string
          icon: string
          id: string
          name: string
        }
        Insert: {
          budget_amount?: number | null
          budget_period?: string
          color: string
          couple_id: string
          created_at?: string
          icon: string
          id?: string
          name: string
        }
        Update: {
          budget_amount?: number | null
          budget_period?: string
          color?: string
          couple_id?: string
          created_at?: string
          icon?: string
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_categories_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      health_item_permissions: {
        Row: {
          id: string
          item_id: string
          item_table: string
          level: number
          owner_id: string
          partner_id: string
          section_key: string
          updated_at: string
        }
        Insert: {
          id?: string
          item_id: string
          item_table: string
          level: number
          owner_id: string
          partner_id: string
          section_key: string
          updated_at?: string
        }
        Update: {
          id?: string
          item_id?: string
          item_table?: string
          level?: number
          owner_id?: string
          partner_id?: string
          section_key?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "health_item_permissions_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "health_item_permissions_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      health_items: {
        Row: {
          created_at: string
          details: string | null
          id: string
          item_date: string | null
          owner_id: string
          section_key: string
          suggested_by: string | null
          title: string
        }
        Insert: {
          created_at?: string
          details?: string | null
          id?: string
          item_date?: string | null
          owner_id?: string
          section_key: string
          suggested_by?: string | null
          title: string
        }
        Update: {
          created_at?: string
          details?: string | null
          id?: string
          item_date?: string | null
          owner_id?: string
          section_key?: string
          suggested_by?: string | null
          title: string
        }
        Relationships: [
          {
            foreignKeyName: "health_items_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "health_items_suggested_by_fkey"
            columns: ["suggested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      health_section_permissions: {
        Row: {
          id: string
          level: number
          owner_id: string
          partner_id: string
          section_key: string
          suggestions_enabled: boolean
          updated_at: string
        }
        Insert: {
          id?: string
          level: number
          owner_id: string
          partner_id: string
          section_key: string
          suggestions_enabled?: boolean
          updated_at?: string
        }
        Update: {
          id?: string
          level?: number
          owner_id?: string
          partner_id?: string
          section_key?: string
          suggestions_enabled?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "health_section_permissions_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "health_section_permissions_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      health_suggestions: {
        Row: {
          created_at: string
          id: string
          note: string | null
          owner_id: string
          owner_note: string | null
          partner_id: string
          resulting_item_id: string | null
          reviewed_at: string | null
          section_key: string
          status: string
          suggestion_data: Json
        }
        Insert: {
          created_at?: string
          id?: string
          note?: string | null
          owner_id: string
          owner_note?: string | null
          partner_id: string
          resulting_item_id?: string | null
          reviewed_at?: string | null
          section_key: string
          status?: string
          suggestion_data: Json
        }
        Update: {
          created_at?: string
          id?: string
          note?: string | null
          owner_id?: string
          owner_note?: string | null
          partner_id?: string
          resulting_item_id?: string | null
          reviewed_at?: string | null
          section_key?: string
          status?: string
          suggestion_data: Json
        }
        Relationships: [
          {
            foreignKeyName: "health_suggestions_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "health_suggestions_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      invites: {
        Row: {
          code: string
          couple_id: string | null
          created_at: string
          creator_id: string
          expires_at: string
          id: string
          redeemed_at: string | null
          redeemed_by: string | null
        }
        Insert: {
          code: string
          couple_id?: string | null
          created_at?: string
          creator_id: string
          expires_at?: string
          id?: string
          redeemed_at?: string | null
          redeemed_by?: string | null
        }
        Update: {
          code?: string
          couple_id?: string | null
          created_at?: string
          creator_id?: string
          expires_at?: string
          id?: string
          redeemed_at?: string | null
          redeemed_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invites_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invites_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invites_redeemed_by_fkey"
            columns: ["redeemed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_entries: {
        Row: {
          author_id: string
          body: string
          couple_id: string
          created_at: string
          id: string
          is_private: boolean
          mood: string
          published_at: string | null
          title: string | null
          updated_at: string
        }
        Insert: {
          author_id?: string
          body: string
          couple_id: string
          created_at?: string
          id?: string
          is_private?: boolean
          mood: string
          published_at?: string | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string
          couple_id?: string
          created_at?: string
          id?: string
          is_private?: boolean
          mood?: string
          published_at?: string | null
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_entries_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_entries_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_media: {
        Row: {
          caption: string | null
          couple_id: string
          created_at: string
          entry_id: string | null
          id: string
          storage_path: string
          uploaded_by: string
        }
        Insert: {
          caption?: string | null
          couple_id: string
          created_at?: string
          entry_id?: string | null
          id?: string
          storage_path: string
          uploaded_by?: string
        }
        Update: {
          caption?: string | null
          couple_id?: string
          created_at?: string
          entry_id?: string | null
          id?: string
          storage_path?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_media_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_media_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "journal_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_media_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ldr_config: {
        Row: {
          couple_id: string
          distance_km: number | null
          next_meetup_at: string | null
          partner_a_timezone: string
          partner_b_timezone: string
          updated_at: string
        }
        Insert: {
          couple_id: string
          distance_km?: number | null
          next_meetup_at?: string | null
          partner_a_timezone?: string
          partner_b_timezone?: string
          updated_at?: string
        }
        Update: {
          couple_id?: string
          distance_km?: number | null
          next_meetup_at?: string | null
          partner_a_timezone?: string
          partner_b_timezone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ldr_config_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: true
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      love_notes: {
        Row: {
          couple_id: string
          created_at: string
          from_user: string
          id: string
          is_read: boolean
          message: string
          read_at: string | null
          to_user: string
        }
        Insert: {
          couple_id: string
          created_at?: string
          from_user?: string
          id?: string
          is_read?: boolean
          message: string
          read_at?: string | null
          to_user: string
        }
        Update: {
          couple_id?: string
          created_at?: string
          from_user?: string
          id?: string
          is_read?: boolean
          message?: string
          read_at?: string | null
          to_user?: string
        }
        Relationships: [
          {
            foreignKeyName: "love_notes_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "love_notes_from_user_fkey"
            columns: ["from_user"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "love_notes_to_user_fkey"
            columns: ["to_user"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      medications: {
        Row: {
          created_at: string
          dose: string
          frequency: string
          id: string
          last_taken_at: string | null
          name: string
          owner_id: string
        }
        Insert: {
          created_at?: string
          dose: string
          frequency: string
          id?: string
          last_taken_at?: string | null
          name: string
          owner_id?: string
        }
        Update: {
          created_at?: string
          dose?: string
          frequency?: string
          id?: string
          last_taken_at?: string | null
          name?: string
          owner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "medications_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      milestones: {
        Row: {
          couple_id: string
          created_at: string
          icon_name: string
          id: string
          milestone_date: string
          title: string
        }
        Insert: {
          couple_id: string
          created_at?: string
          icon_name?: string
          id?: string
          milestone_date: string
          title: string
        }
        Update: {
          couple_id?: string
          created_at?: string
          icon_name?: string
          id?: string
          milestone_date?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "milestones_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      pet_interactions: {
        Row: {
          action: string
          couple_id: string
          created_at: string
          id: string
          interaction_date: string
          user_id: string
        }
        Insert: {
          action: string
          couple_id: string
          created_at?: string
          id?: string
          interaction_date?: string
          user_id?: string
        }
        Update: {
          action?: string
          couple_id?: string
          created_at?: string
          id?: string
          interaction_date?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pet_interactions_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pet_interactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          id: string
          push_token: string | null
          timezone: string
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          push_token?: string | null
          timezone?: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          push_token?: string | null
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      question_answers: {
        Row: {
          answer: string
          answered_at: string
          couple_id: string
          daily_question_id: string
          id: string
          reaction: string | null
          user_id: string
        }
        Insert: {
          answer: string
          answered_at?: string
          couple_id: string
          daily_question_id: string
          id?: string
          reaction?: string | null
          user_id: string
        }
        Update: {
          answer?: string
          answered_at?: string
          couple_id?: string
          daily_question_id?: string
          id?: string
          reaction?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "question_answers_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "question_answers_daily_question_id_fkey"
            columns: ["daily_question_id"]
            isOneToOne: false
            referencedRelation: "daily_questions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "question_answers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      questions: {
        Row: {
          category: string
          created_at: string
          difficulty: string
          id: string
          is_active: boolean
          text: string
        }
        Insert: {
          category: string
          created_at?: string
          difficulty?: string
          id?: string
          is_active?: boolean
          text: string
        }
        Update: {
          category?: string
          created_at?: string
          difficulty?: string
          id?: string
          is_active?: boolean
          text?: string
        }
        Relationships: []
      }
      savings_goals: {
        Row: {
          couple_id: string
          created_at: string
          currency: string
          current_amount: number
          icon: string
          id: string
          target_amount: number
          target_date: string | null
          title: string
        }
        Insert: {
          couple_id: string
          created_at?: string
          currency?: string
          current_amount?: number
          icon?: string
          id?: string
          target_amount: number
          target_date?: string | null
          title: string
        }
        Update: {
          couple_id?: string
          created_at?: string
          currency?: string
          current_amount?: number
          icon?: string
          id?: string
          target_amount?: number
          target_date?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "savings_goals_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      settlements: {
        Row: {
          amount: number
          couple_id: string
          created_at: string
          id: string
          note: string | null
          paid_by: string
          received_by: string
        }
        Insert: {
          amount: number
          couple_id: string
          created_at?: string
          id?: string
          note?: string | null
          paid_by: string
          received_by: string
        }
        Update: {
          amount?: number
          couple_id?: string
          created_at?: string
          id?: string
          note?: string | null
          paid_by?: string
          received_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "settlements_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "settlements_paid_by_fkey"
            columns: ["paid_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "settlements_received_by_fkey"
            columns: ["received_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      spark_challenges: {
        Row: {
          category: string
          description: string
          difficulty: string
          id: string
          ldr_friendly: boolean
          title: string
        }
        Insert: {
          category: string
          description: string
          difficulty?: string
          id?: string
          ldr_friendly?: boolean
          title: string
        }
        Update: {
          category?: string
          description?: string
          difficulty?: string
          id?: string
          ldr_friendly?: boolean
          title?: string
        }
        Relationships: []
      }
      streaks: {
        Row: {
          couple_id: string
          current_streak: number
          last_answered: string | null
          longest_streak: number
        }
        Insert: {
          couple_id: string
          current_streak?: number
          last_answered?: string | null
          longest_streak?: number
        }
        Update: {
          couple_id?: string
          current_streak?: number
          last_answered?: string | null
          longest_streak?: number
        }
        Relationships: [
          {
            foreignKeyName: "streaks_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: true
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      vaccinations: {
        Row: {
          administered_date: string
          created_at: string
          dose_number: string | null
          id: string
          name: string
          owner_id: string
          provider: string | null
        }
        Insert: {
          administered_date: string
          created_at?: string
          dose_number?: string | null
          id?: string
          name: string
          owner_id?: string
          provider?: string | null
        }
        Update: {
          administered_date?: string
          created_at?: string
          dose_number?: string | null
          id?: string
          name?: string
          owner_id?: string
          provider?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vaccinations_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      vital_logs: {
        Row: {
          id: string
          logged_at: string
          metric_type: string
          notes: string | null
          owner_id: string
          unit: string
          value_primary: number
          value_secondary: number | null
        }
        Insert: {
          id?: string
          logged_at?: string
          metric_type: string
          notes?: string | null
          owner_id?: string
          unit: string
          value_primary: number
          value_secondary?: number | null
        }
        Update: {
          id?: string
          logged_at?: string
          metric_type?: string
          notes?: string | null
          owner_id?: string
          unit?: string
          value_primary?: number
          value_secondary?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "vital_logs_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      wishes: {
        Row: {
          couple_id: string
          created_at: string
          id: string
          is_matched: boolean
          notes: string | null
          title: string
          user_id: string
        }
        Insert: {
          couple_id: string
          created_at?: string
          id?: string
          is_matched?: boolean
          notes?: string | null
          title: string
          user_id?: string
        }
        Update: {
          couple_id?: string
          created_at?: string
          id?: string
          is_matched?: boolean
          notes?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wishes_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wishes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      assign_daily_question: { Args: never; Returns: string }
      both_conflict_responded: { Args: { sess_id: string }; Returns: boolean }
      both_partners_answered: { Args: { dq_id: string }; Returns: boolean }
      can_read_partner_cycle: {
        Args: { target_owner_id: string }
        Returns: boolean
      }
      contribute_savings_goal: {
        Args: { delta_amount: number; goal_id: string }
        Returns: number
      }
      create_partner_invite: { Args: never; Returns: Json }
      get_health_item_permission: {
        Args: {
          target_item_id: string
          target_owner_id: string
          target_section: string
        }
        Returns: number
      }
      get_my_couple_id: { Args: never; Returns: string }
      initiate_conflict_session: {
        Args: { start_mode: string; topic_text: string }
        Returns: string
      }
      interact_with_pet: { Args: { action_name: string }; Returns: Json }
      match_couple_wishes: { Args: never; Returns: number }
      redeem_partner_invite: { Args: { invite_code: string }; Returns: Json }
      requesting_user_id: { Args: never; Returns: string }
      resolve_conflict_session: {
        Args: { notes_text: string; sess_id: string }
        Returns: undefined
      }
      review_health_suggestion: {
        Args: {
          decision: string
          edited_details: string
          edited_title: string
          note_text: string
          suggestion_id: string
        }
        Returns: string
      }
      rotate_emergency_token: { Args: never; Returns: string }
      seed_finance_categories: {
        Args: { target_couple_id: string }
        Returns: undefined
      }
      seed_health_permissions: {
        Args: { target_owner_id: string; target_partner_id: string }
        Returns: undefined
      }
      submit_daily_answer: {
        Args: { answer_text: string; dq_id: string }
        Returns: Json
      }
      submit_health_suggestion: {
        Args: {
          note_text: string
          payload: Json
          target_owner_id: string
          target_section: string
        }
        Returns: string
      }
    }
    Enums: {
      [_ in never]: never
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
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"])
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
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"])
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
    ? keyof (DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"])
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
    ? keyof (DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"])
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
    Enums: {},
  },
} as const
