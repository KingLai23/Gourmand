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
      follows: {
        Row: {
          accepted_at: string | null
          created_at: string
          followee_id: string
          follower_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          followee_id: string
          follower_id?: string
          status?: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          followee_id?: string
          follower_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "follows_followee_id_fkey"
            columns: ["followee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      places_usage: {
        Row: {
          action: string
          calls: number
          day: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          calls: number
          day: string
          user_id: string
        }
        Update: {
          action?: string
          calls?: number
          day?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_choice: string | null
          avatar_url: string | null
          created_at: string
          id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          avatar_choice?: string | null
          avatar_url?: string | null
          created_at?: string
          id: string
          username: string
        }
        Update: {
          avatar_choice?: string | null
          avatar_url?: string | null
          created_at?: string
          id?: string
          username?: string
        }
        Relationships: []
      }
      restaurants: {
        Row: {
          address: string | null
          city: string | null
          created_at: string
          google_place_id: string
          id: string
          lat: number | null
          lng: number | null
          name: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          city?: string | null
          created_at?: string
          google_place_id: string
          id?: string
          lat?: number | null
          lng?: number | null
          name: string
        }
        Update: {
          address?: string | null
          city?: string | null
          created_at?: string
          google_place_id?: string
          id?: string
          lat?: number | null
          lng?: number | null
          name?: string
        }
        Relationships: []
      }
      reviews: {
        Row: {
          atmosphere: number
          body: string | null
          created_at: string
          food: number
          id: string
          overall: number
          photo_paths: string[]
          restaurant_id: string
          service: number
          updated_at: string
          user_id: string
          value: number | null
          visited_on: string
        }
        ComputedFields: never
        Insert: {
          atmosphere: number
          body?: string | null
          created_at?: string
          food: number
          id?: string
          overall: number
          photo_paths?: string[]
          restaurant_id: string
          service: number
          updated_at?: string
          user_id?: string
          value?: number | null
          visited_on?: string
        }
        Update: {
          atmosphere?: number
          body?: string | null
          created_at?: string
          food?: number
          id?: string
          overall?: number
          photo_paths?: string[]
          restaurant_id?: string
          service?: number
          updated_at?: string
          user_id?: string
          value?: number | null
          visited_on?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurant_stats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      top_rated_entries: {
        Row: {
          avg_atmosphere: number
          avg_food: number
          avg_overall: number
          avg_service: number
          avg_value: number | null
          rank: number
          restaurant_id: string
          review_count: number
          week_start: string
        }
        ComputedFields: never
        Insert: {
          avg_atmosphere: number
          avg_food: number
          avg_overall: number
          avg_service: number
          avg_value?: number | null
          rank: number
          restaurant_id: string
          review_count: number
          week_start: string
        }
        Update: {
          avg_atmosphere?: number
          avg_food?: number
          avg_overall?: number
          avg_service?: number
          avg_value?: number | null
          rank?: number
          restaurant_id?: string
          review_count?: number
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "top_rated_entries_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurant_stats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "top_rated_entries_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "top_rated_entries_week_start_fkey"
            columns: ["week_start"]
            isOneToOne: false
            referencedRelation: "top_rated_weeks"
            referencedColumns: ["week_start"]
          },
        ]
      }
      top_rated_weeks: {
        Row: {
          taken_at: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          taken_at?: string
          week_start: string
        }
        Update: {
          taken_at?: string
          week_start?: string
        }
        Relationships: []
      }
      watchlist: {
        Row: {
          created_at: string
          restaurant_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          restaurant_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          restaurant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "watchlist_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurant_stats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "watchlist_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "watchlist_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      restaurant_stats: {
        Row: {
          address: string | null
          avg_atmosphere: number | null
          avg_food: number | null
          avg_overall: number | null
          avg_service: number | null
          avg_value: number | null
          city: string | null
          cover_photo_path: string | null
          google_place_id: string | null
          id: string | null
          last_reviewed_at: string | null
          lat: number | null
          lng: number | null
          name: string | null
          review_count: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      reviewed_cities: {
        Row: {
          city: string | null
          restaurant_count: number | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      avatar_url_ok: { Args: { url: string }; Returns: boolean }
      chart_week_start: { Args: { moment: string }; Returns: string }
      follow_counts: {
        Args: { person: string }
        Returns: {
          followers: number
          following: number
        }[]
      }
      following_reviews: {
        Args: Record<PropertyKey, never>
        Returns: {
          atmosphere: number
          body: string | null
          created_at: string
          food: number
          id: string
          overall: number
          photo_paths: string[]
          restaurant_id: string
          service: number
          updated_at: string
          user_id: string
          value: number | null
          visited_on: string
        }[]
        SetofOptions: {
          from: "*"
          to: "reviews"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      review_photo_paths_ok: {
        Args: { owner: string; paths: string[] }
        Returns: boolean
      }
      save_missing_top_rated_weeks: {
        Args: { first_week: string }
        Returns: undefined
      }
      save_top_rated_week: { Args: { week: string }; Returns: undefined }
      take_places_call: {
        Args: {
          p_action: string
          p_global_actions: string[]
          p_global_limit: number
          p_user: string
          p_user_limit: number
        }
        Returns: string
      }
      watchlist_reviews: {
        Args: Record<PropertyKey, never>
        Returns: {
          atmosphere: number
          body: string | null
          created_at: string
          food: number
          id: string
          overall: number
          photo_paths: string[]
          restaurant_id: string
          service: number
          updated_at: string
          user_id: string
          value: number | null
          visited_on: string
        }[]
        SetofOptions: {
          from: "*"
          to: "reviews"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      weekly_top_rated: {
        Args: { max_rank?: number }
        Returns: {
          avg_atmosphere: number
          avg_food: number
          avg_overall: number
          avg_service: number
          avg_value: number
          city: string
          cover_photo_path: string
          has_previous_chart: boolean
          lat: number
          lng: number
          name: string
          previous_rank: number
          rank: number
          restaurant_id: string
          review_count: number
          week_start: string
          weeks_on_top: number
        }[]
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
    Enums: {},
  },
} as const
