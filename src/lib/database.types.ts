// Generated from the Supabase schema - do not edit by hand.
// Regenerate after a migration: npm run gen:types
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
      allowed_emails: {
        Row: {
          added_at: string
          added_by: string | null
          email: string
          note: string | null
        }
        Insert: {
          added_at?: string
          added_by?: string | null
          email: string
          note?: string | null
        }
        Update: {
          added_at?: string
          added_by?: string | null
          email?: string
          note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "allowed_emails_added_by_fkey"
            columns: ["added_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      answers: {
        Row: {
          answered_at: string
          chosen: string[]
          flagged: boolean
          id: number
          is_correct: boolean
          question_id: string
          session_id: string
          user_id: string
        }
        Insert: {
          answered_at?: string
          chosen: string[]
          flagged?: boolean
          id?: never
          is_correct: boolean
          question_id: string
          session_id: string
          user_id?: string
        }
        Update: {
          answered_at?: string
          chosen?: string[]
          flagged?: boolean
          id?: never
          is_correct?: boolean
          question_id?: string
          session_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "answers_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "questions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "answers_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "answers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      exams: {
        Row: {
          id: string
          imported_at: string
          kind: string | null
          name: string
          question_count: number
          source_url: string | null
          subject_code: string
          term: string | null
        }
        Insert: {
          id: string
          imported_at?: string
          kind?: string | null
          name: string
          question_count?: number
          source_url?: string | null
          subject_code: string
          term?: string | null
        }
        Update: {
          id?: string
          imported_at?: string
          kind?: string | null
          name?: string
          question_count?: number
          source_url?: string | null
          subject_code?: string
          term?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "exams_subject_code_fkey"
            columns: ["subject_code"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["code"]
          },
        ]
      }
      options: {
        Row: {
          is_correct: boolean
          key: string
          position: number
          question_id: string
          text: string
        }
        Insert: {
          is_correct?: boolean
          key: string
          position: number
          question_id: string
          text: string
        }
        Update: {
          is_correct?: boolean
          key?: string
          position?: number
          question_id?: string
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "options_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "questions"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          avatar_url: string | null
          created_at: string
          display_name: string | null
          email: string
          id: string
          role: Database["public"]["Enums"]["member_role"]
          status: Database["public"]["Enums"]["member_status"]
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          email: string
          id: string
          role?: Database["public"]["Enums"]["member_role"]
          status?: Database["public"]["Enums"]["member_status"]
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          email?: string
          id?: string
          role?: Database["public"]["Enums"]["member_role"]
          status?: Database["public"]["Enums"]["member_status"]
        }
        Relationships: [
          {
            foreignKeyName: "profiles_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      questions: {
        Row: {
          answer_from: string | null
          choose: number
          exam_id: string
          explain: Json | null
          explanation: string | null
          figure_path: string | null
          id: string
          needs_review: boolean
          notes: string[]
          number: number
          qhash: string
          source_image_path: string | null
          status: Database["public"]["Enums"]["question_status"]
          subject_code: string
          text: string
          updated_at: string
          updated_by: string | null
          verification: Json | null
        }
        Insert: {
          answer_from?: string | null
          choose?: number
          exam_id: string
          explain?: Json | null
          explanation?: string | null
          figure_path?: string | null
          id: string
          needs_review?: boolean
          notes?: string[]
          number: number
          qhash: string
          source_image_path?: string | null
          status?: Database["public"]["Enums"]["question_status"]
          subject_code: string
          text: string
          updated_at?: string
          updated_by?: string | null
          verification?: Json | null
        }
        Update: {
          answer_from?: string | null
          choose?: number
          exam_id?: string
          explain?: Json | null
          explanation?: string | null
          figure_path?: string | null
          id?: string
          needs_review?: boolean
          notes?: string[]
          number?: number
          qhash?: string
          source_image_path?: string | null
          status?: Database["public"]["Enums"]["question_status"]
          subject_code?: string
          text?: string
          updated_at?: string
          updated_by?: string | null
          verification?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "questions_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "questions_subject_code_fkey"
            columns: ["subject_code"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "questions_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          created_at: string
          id: number
          message: string
          question_id: string
          resolved_at: string | null
          resolved_by: string | null
          status: Database["public"]["Enums"]["report_status"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: never
          message: string
          question_id: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: Database["public"]["Enums"]["report_status"]
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: never
          message?: string
          question_id?: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: Database["public"]["Enums"]["report_status"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "questions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      sessions: {
        Row: {
          active_seconds: number
          correct_count: number | null
          exam_id: string | null
          finished_at: string | null
          id: string
          mode: Database["public"]["Enums"]["session_mode"]
          question_ids: string[]
          source: Database["public"]["Enums"]["session_source"]
          started_at: string
          subject_code: string
          time_limit_seconds: number | null
          total: number
          user_id: string
        }
        Insert: {
          active_seconds?: number
          correct_count?: number | null
          exam_id?: string | null
          finished_at?: string | null
          id?: string
          mode: Database["public"]["Enums"]["session_mode"]
          question_ids: string[]
          source: Database["public"]["Enums"]["session_source"]
          started_at?: string
          subject_code: string
          time_limit_seconds?: number | null
          total: number
          user_id?: string
        }
        Update: {
          active_seconds?: number
          correct_count?: number | null
          exam_id?: string | null
          finished_at?: string | null
          id?: string
          mode?: Database["public"]["Enums"]["session_mode"]
          question_ids?: string[]
          source?: Database["public"]["Enums"]["session_source"]
          started_at?: string
          subject_code?: string
          time_limit_seconds?: number | null
          total?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sessions_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_subject_code_fkey"
            columns: ["subject_code"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      subjects: {
        Row: {
          category: string | null
          code: string
          created_at: string
          description: string | null
          is_published: boolean
          name: string
          sort_order: number
        }
        Insert: {
          category?: string | null
          code: string
          created_at?: string
          description?: string | null
          is_published?: boolean
          name: string
          sort_order?: number
        }
        Update: {
          category?: string | null
          code?: string
          created_at?: string
          description?: string | null
          is_published?: boolean
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      user_subjects: {
        Row: {
          pinned_at: string
          subject_code: string
          user_id: string
        }
        Insert: {
          pinned_at?: string
          subject_code: string
          user_id?: string
        }
        Update: {
          pinned_at?: string
          subject_code?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_subjects_subject_code_fkey"
            columns: ["subject_code"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "user_subjects_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      my_question_stats: {
        Row: {
          attempts: number | null
          correct: number | null
          last_answered_at: string | null
          last_correct: boolean | null
          qhash: string | null
          subject_code: string | null
        }
        Relationships: []
      }
      my_study_time: {
        Row: {
          day: string | null
          seconds: number | null
          sessions: number | null
          subject_code: string | null
        }
        Relationships: []
      }
      question_bank: {
        Row: {
          answer_from: string | null
          choose: number | null
          exam_id: string | null
          explain: Json | null
          explanation: string | null
          figure_path: string | null
          id: string | null
          needs_review: boolean | null
          notes: string[] | null
          number: number | null
          qhash: string | null
          source_image_path: string | null
          status: Database["public"]["Enums"]["question_status"] | null
          subject_code: string | null
          text: string | null
          updated_at: string | null
          updated_by: string | null
          verification: Json | null
        }
        Relationships: []
      }
      subject_summary: {
        Row: {
          bank_count: number | null
          category: string | null
          code: string | null
          description: string | null
          exam_count: number | null
          is_published: boolean | null
          missing_answer_count: number | null
          name: string | null
          sort_order: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      admin_save_question: {
        Args: {
          p_choose: number
          p_explanation?: string
          p_id: string
          p_keep_figure?: boolean
          p_options: Json
          p_text: string
          p_verify: boolean
        }
        Returns: undefined
      }
      admin_set_member_role: {
        Args: {
          p_role: Database["public"]["Enums"]["member_role"]
          p_user: string
        }
        Returns: undefined
      }
      admin_set_member_status: {
        Args: {
          p_add_to_allowlist?: boolean
          p_status: Database["public"]["Enums"]["member_status"]
          p_user: string
        }
        Returns: undefined
      }
      admin_verify_clean: { Args: { p_exam_id: string }; Returns: number }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_member: { Args: Record<PropertyKey, never>; Returns: boolean }
    }
    Enums: {
      member_role: "member" | "admin"
      member_status: "pending" | "approved" | "rejected" | "revoked"
      question_status: "draft" | "verified"
      report_status: "open" | "fixed" | "rejected"
      session_mode: "practice" | "mock"
      session_source: "exam" | "bank" | "wrong" | "new" | "mock"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type PublicSchema = Database["public"]

/** Row type of a table or view: Tables<'profiles'> */
export type Tables<T extends keyof (PublicSchema["Tables"] & PublicSchema["Views"])> =
  (PublicSchema["Tables"] & PublicSchema["Views"])[T] extends { Row: infer R } ? R : never

export type TablesInsert<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Insert"]

export type TablesUpdate<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Update"]

export type Enums<T extends keyof PublicSchema["Enums"]> = PublicSchema["Enums"][T]

export const Constants = {
  public: {
    Enums: {
      member_role: ["member", "admin"],
      member_status: ["pending", "approved", "rejected", "revoked"],
      question_status: ["draft", "verified"],
      report_status: ["open", "fixed", "rejected"],
      session_mode: ["practice", "mock"],
      session_source: ["exam", "bank", "wrong", "new", "mock"],
    },
  },
} as const
