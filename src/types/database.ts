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
      booking_guests: {
        Row: {
          address: string | null
          age: number | null
          booking_id: string
          created_at: string
          full_name: string
          gender: string | null
          guest_type: string
          id: string
          id_number: string | null
          id_purged_at: string | null
          id_storage_path: string | null
          id_type: string | null
          id_verified: boolean
          is_primary: boolean
          nationality: string | null
          phone: string | null
          property_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          age?: number | null
          booking_id: string
          created_at?: string
          full_name: string
          gender?: string | null
          guest_type?: string
          id?: string
          id_number?: string | null
          id_purged_at?: string | null
          id_storage_path?: string | null
          id_type?: string | null
          id_verified?: boolean
          is_primary?: boolean
          nationality?: string | null
          phone?: string | null
          property_id: string
        }
        Update: {
          address?: string | null
          age?: number | null
          booking_id?: string
          created_at?: string
          full_name?: string
          gender?: string | null
          guest_type?: string
          id?: string
          id_number?: string | null
          id_purged_at?: string | null
          id_storage_path?: string | null
          id_type?: string | null
          id_verified?: boolean
          is_primary?: boolean
          nationality?: string | null
          phone?: string | null
          property_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_guests_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_guests_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_rooms: {
        Row: {
          booking_id: string
          nightly_rate: number
          property_id: string
          room_id: string
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          nightly_rate?: number
          property_id: string
          room_id: string
        }
        Update: {
          booking_id?: string
          nightly_rate?: number
          property_id?: string
          room_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_rooms_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_rooms_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_rooms_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      bookings: {
        Row: {
          actual_checkin_at: string | null
          actual_checkout_at: string | null
          balance_amount: number
          booking_code: string
          booking_source: string
          caretaker_note: string | null
          checkin_datetime: string
          checkout_datetime: string
          checkout_notified: boolean
          created_at: string
          deposit_amount: number
          deposit_verified_at: string | null
          deposit_verified_by: string | null
          expected_arrival_time: string | null
          id: string
          num_adults: number
          num_children: number
          payment_method: string
          payment_status: string
          post_checkout_thanked: boolean
          primary_guest_address: string | null
          primary_guest_city: string | null
          primary_guest_email: string | null
          primary_guest_name: string
          primary_guest_phone: string
          property_id: string
          razorpay_order_id: string | null
          razorpay_payment_id: string | null
          status: string
          total_amount: number
          updated_at: string
          upi_transaction_ref: string | null
          walkin_verified: boolean
          walkin_verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          actual_checkin_at?: string | null
          actual_checkout_at?: string | null
          balance_amount?: number
          booking_code: string
          booking_source: string
          caretaker_note?: string | null
          checkin_datetime: string
          checkout_datetime: string
          checkout_notified?: boolean
          created_at?: string
          deposit_amount?: number
          deposit_verified_at?: string | null
          deposit_verified_by?: string | null
          expected_arrival_time?: string | null
          id?: string
          num_adults?: number
          num_children?: number
          payment_method?: string
          payment_status?: string
          post_checkout_thanked?: boolean
          primary_guest_address?: string | null
          primary_guest_city?: string | null
          primary_guest_email?: string | null
          primary_guest_name: string
          primary_guest_phone: string
          property_id: string
          razorpay_order_id?: string | null
          razorpay_payment_id?: string | null
          status?: string
          total_amount?: number
          updated_at?: string
          upi_transaction_ref?: string | null
          walkin_verified?: boolean
          walkin_verified_at?: string | null
        }
        Update: {
          actual_checkin_at?: string | null
          actual_checkout_at?: string | null
          balance_amount?: number
          booking_code?: string
          booking_source?: string
          caretaker_note?: string | null
          checkin_datetime?: string
          checkout_datetime?: string
          checkout_notified?: boolean
          created_at?: string
          deposit_amount?: number
          deposit_verified_at?: string | null
          deposit_verified_by?: string | null
          expected_arrival_time?: string | null
          id?: string
          num_adults?: number
          num_children?: number
          payment_method?: string
          payment_status?: string
          post_checkout_thanked?: boolean
          primary_guest_address?: string | null
          primary_guest_city?: string | null
          primary_guest_email?: string | null
          primary_guest_name?: string
          primary_guest_phone?: string
          property_id?: string
          razorpay_order_id?: string | null
          razorpay_payment_id?: string | null
          status?: string
          total_amount?: number
          updated_at?: string
          upi_transaction_ref?: string | null
          walkin_verified?: boolean
          walkin_verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bookings_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_logs: {
        Row: {
          booking_id: string | null
          channel: string
          created_at: string
          event_type: string
          id: string
          message_body: string
          property_id: string
          provider_response: Json | null
          recipient_phone: string
          recipient_role: string
          status: string
        }
        ComputedFields: never
        Insert: {
          booking_id?: string | null
          channel?: string
          created_at?: string
          event_type: string
          id?: string
          message_body: string
          property_id: string
          provider_response?: Json | null
          recipient_phone: string
          recipient_role: string
          status?: string
        }
        Update: {
          booking_id?: string | null
          channel?: string
          created_at?: string
          event_type?: string
          id?: string
          message_body?: string
          property_id?: string
          provider_response?: Json | null
          recipient_phone?: string
          recipient_role?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_logs_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_logs_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_admins: {
        Row: {
          created_at: string
          email: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string | null
          user_id?: string
        }
        Relationships: []
      }
      properties: {
        Row: {
          address: string | null
          amenities: NonNullable<Json>
          booking_mode: string
          created_at: string
          custom_domain: string | null
          default_checkin_time: string
          default_checkout_time: string
          deposit_percent: number
          description: string | null
          domain_verified: boolean
          domain_verified_at: string | null
          google_maps_url: string | null
          google_review_url: string | null
          ical_export_token: string
          id: string
          id_retention_days: number
          is_active: boolean
          location_label: string | null
          logo_url: string | null
          name: string
          owner_email: string | null
          owner_id: string | null
          payment_mode: string
          phone: string | null
          photos: NonNullable<Json>
          primary_color: string
          require_id_online: boolean
          slug: string
          subscription_plan: string
          support_email: string | null
          tagline: string | null
          updated_at: string
          upi_id: string | null
          upi_payee_name: string | null
          villa_base_price: number
          villa_max_guests: number
          whatsapp_number: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          amenities?: NonNullable<Json>
          booking_mode?: string
          created_at?: string
          custom_domain?: string | null
          default_checkin_time?: string
          default_checkout_time?: string
          deposit_percent?: number
          description?: string | null
          domain_verified?: boolean
          domain_verified_at?: string | null
          google_maps_url?: string | null
          google_review_url?: string | null
          ical_export_token?: string
          id?: string
          id_retention_days?: number
          is_active?: boolean
          location_label?: string | null
          logo_url?: string | null
          name: string
          owner_email?: string | null
          owner_id?: string | null
          payment_mode?: string
          phone?: string | null
          photos?: NonNullable<Json>
          primary_color?: string
          require_id_online?: boolean
          slug: string
          subscription_plan?: string
          support_email?: string | null
          tagline?: string | null
          updated_at?: string
          upi_id?: string | null
          upi_payee_name?: string | null
          villa_base_price?: number
          villa_max_guests?: number
          whatsapp_number?: string | null
        }
        Update: {
          address?: string | null
          amenities?: NonNullable<Json>
          booking_mode?: string
          created_at?: string
          custom_domain?: string | null
          default_checkin_time?: string
          default_checkout_time?: string
          deposit_percent?: number
          description?: string | null
          domain_verified?: boolean
          domain_verified_at?: string | null
          google_maps_url?: string | null
          google_review_url?: string | null
          ical_export_token?: string
          id?: string
          id_retention_days?: number
          is_active?: boolean
          location_label?: string | null
          logo_url?: string | null
          name?: string
          owner_email?: string | null
          owner_id?: string | null
          payment_mode?: string
          phone?: string | null
          photos?: NonNullable<Json>
          primary_color?: string
          require_id_online?: boolean
          slug?: string
          subscription_plan?: string
          support_email?: string | null
          tagline?: string | null
          updated_at?: string
          upi_id?: string | null
          upi_payee_name?: string | null
          villa_base_price?: number
          villa_max_guests?: number
          whatsapp_number?: string | null
        }
        Relationships: []
      }
      property_staff: {
        Row: {
          created_at: string
          email: string | null
          full_name: string
          id: string
          is_active: boolean
          phone: string | null
          property_id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          is_active?: boolean
          phone?: string | null
          property_id: string
          role: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          is_active?: boolean
          phone?: string | null
          property_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "property_staff_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      room_blocks: {
        Row: {
          created_at: string
          end_date: string
          external_uid: string | null
          id: string
          property_id: string
          room_id: string
          source: string
          start_date: string
          summary: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          end_date: string
          external_uid?: string | null
          id?: string
          property_id: string
          room_id: string
          source?: string
          start_date: string
          summary?: string | null
        }
        Update: {
          created_at?: string
          end_date?: string
          external_uid?: string | null
          id?: string
          property_id?: string
          room_id?: string
          source?: string
          start_date?: string
          summary?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "room_blocks_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "room_blocks_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      room_holds: {
        Row: {
          checkin_datetime: string
          checkout_datetime: string
          created_at: string
          expires_at: string
          hold_token: string
          id: string
          property_id: string
          room_id: string
        }
        ComputedFields: never
        Insert: {
          checkin_datetime: string
          checkout_datetime: string
          created_at?: string
          expires_at?: string
          hold_token: string
          id?: string
          property_id: string
          room_id: string
        }
        Update: {
          checkin_datetime?: string
          checkout_datetime?: string
          created_at?: string
          expires_at?: string
          hold_token?: string
          id?: string
          property_id?: string
          room_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "room_holds_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "room_holds_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      rooms: {
        Row: {
          amenities: NonNullable<Json>
          base_price: number
          bed_type: string | null
          created_at: string
          description: string | null
          ical_export_token: string
          ical_import_url: string | null
          ical_last_synced_at: string | null
          id: string
          max_guests: number
          name: string
          photos: NonNullable<Json>
          property_id: string
          room_number: string | null
          sort_order: number
          status: string
          view_type: string | null
        }
        ComputedFields: never
        Insert: {
          amenities?: NonNullable<Json>
          base_price?: number
          bed_type?: string | null
          created_at?: string
          description?: string | null
          ical_export_token?: string
          ical_import_url?: string | null
          ical_last_synced_at?: string | null
          id?: string
          max_guests?: number
          name: string
          photos?: NonNullable<Json>
          property_id: string
          room_number?: string | null
          sort_order?: number
          status?: string
          view_type?: string | null
        }
        Update: {
          amenities?: NonNullable<Json>
          base_price?: number
          bed_type?: string | null
          created_at?: string
          description?: string | null
          ical_export_token?: string
          ical_import_url?: string | null
          ical_last_synced_at?: string | null
          id?: string
          max_guests?: number
          name?: string
          photos?: NonNullable<Json>
          property_id?: string
          room_number?: string | null
          sort_order?: number
          status?: string
          view_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rooms_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      acquire_room_hold: {
        Args: {
          p_checkin: string
          p_checkout: string
          p_hold_token: string
          p_property_id: string
          p_room_ids: string[]
        }
        Returns: string
      }
      check_room_availability: {
        Args: {
          p_checkin: string
          p_checkout: string
          p_exclude_hold_token?: string
          p_property_id: string
        }
        Returns: {
          is_available: boolean
          room_id: string
          unavailable_reason: string
        }[]
      }
      create_booking_atomic: {
        Args: {
          p_balance_amount: number
          p_booking_source: string
          p_caretaker_note: string
          p_checkin: string
          p_checkout: string
          p_deposit_amount: number
          p_expected_arrival_time: string
          p_guests: Json
          p_hold_token: string
          p_num_adults: number
          p_num_children: number
          p_payment_method: string
          p_payment_status: string
          p_primary_guest_address: string
          p_primary_guest_city: string
          p_primary_guest_email: string
          p_primary_guest_name: string
          p_primary_guest_phone: string
          p_property_id: string
          p_room_ids: string[]
          p_status: string
          p_total_amount: number
          p_upi_transaction_ref: string
        }
        Returns: {
          booking_code: string
          booking_id: string
        }[]
      }
      create_property_with_owner: {
        Args: {
          p_booking_mode?: string
          p_custom_domain?: string
          p_description?: string
          p_location_label?: string
          p_logo_url?: string
          p_name: string
          p_owner_email: string
          p_owner_id: string
          p_phone?: string
          p_primary_color?: string
          p_rooms?: Json
          p_slug: string
          p_support_email?: string
          p_upi_id?: string
          p_upi_payee_name?: string
          p_villa_base_price?: number
          p_villa_max_guests?: number
          p_whatsapp_number?: string
        }
        Returns: {
          custom_domain: string
          property_id: string
          slug: string
        }[]
      }
      extend_booking_checkout: {
        Args: { p_booking_id: string; p_new_checkout: string }
        Returns: undefined
      }
      is_platform_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_property_owner: { Args: { p_property_id: string }; Returns: boolean }
      is_property_staff: { Args: { p_property_id: string }; Returns: boolean }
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

