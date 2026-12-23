export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "17.2";
  };
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: Database["public"]["Enums"]["audit_action"];
          actor_id: string | null;
          created_at: string;
          details: NonNullable<Json>;
          id: string;
          target_user_id: string | null;
          ticket_id: string | null;
        };
        Insert: {
          action: Database["public"]["Enums"]["audit_action"];
          actor_id?: string | null;
          created_at?: string;
          details?: NonNullable<Json>;
          id?: string;
          target_user_id?: string | null;
          ticket_id?: string | null;
        };
        Update: {
          action?: Database["public"]["Enums"]["audit_action"];
          actor_id?: string | null;
          created_at?: string;
          details?: NonNullable<Json>;
          id?: string;
          target_user_id?: string | null;
          ticket_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "user_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "audit_logs_target_user_id_fkey";
            columns: ["target_user_id"];
            isOneToOne: false;
            referencedRelation: "user_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "audit_logs_ticket_id_fkey";
            columns: ["ticket_id"];
            isOneToOne: false;
            referencedRelation: "tickets";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          body: string;
          created_at: string;
          id: string;
          is_read: boolean;
          kind:
            | "nuevo_ticket"
            | "cambio_estado"
            | "asignacion"
            | "respuesta"
            | "cierre";
          ticket_id: string | null;
          title: string;
          user_id: string;
        };
        Insert: {
          body?: string;
          created_at?: string;
          id?: string;
          is_read?: boolean;
          kind:
            | "nuevo_ticket"
            | "cambio_estado"
            | "asignacion"
            | "respuesta"
            | "cierre";
          ticket_id?: string | null;
          title: string;
          user_id: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          id?: string;
          is_read?: boolean;
          kind?:
            | "nuevo_ticket"
            | "cambio_estado"
            | "asignacion"
            | "respuesta"
            | "cierre";
          ticket_id?: string | null;
          title?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_ticket_id_fkey";
            columns: ["ticket_id"];
            isOneToOne: false;
            referencedRelation: "tickets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "user_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      response_templates: {
        Row: {
          body: string;
          created_at: string;
          created_by: string | null;
          id: string;
          shortcut: string;
          team_id: string | null;
          title: string;
          updated_at: string;
        };
        Insert: {
          body: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          shortcut: string;
          team_id?: string | null;
          title: string;
          updated_at?: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          shortcut?: string;
          team_id?: string | null;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "response_templates_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "user_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "response_templates_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
        ];
      };
      teams: {
        Row: {
          created_at: string;
          description: string;
          id: string;
          name: string;
          slug: string;
        };
        Insert: {
          created_at?: string;
          description?: string;
          id?: string;
          name: string;
          slug: string;
        };
        Update: {
          created_at?: string;
          description?: string;
          id?: string;
          name?: string;
          slug?: string;
        };
        Relationships: [];
      };
      ticket_attachments: {
        Row: {
          byte_size: number;
          comment_id: string | null;
          created_at: string;
          file_name: string;
          id: string;
          mime_type: string;
          sha256_hex: string;
          storage_path: string;
          ticket_id: string;
          uploaded_by: string;
        };
        Insert: {
          byte_size: number;
          comment_id?: string | null;
          created_at?: string;
          file_name: string;
          id?: string;
          mime_type: string;
          sha256_hex: string;
          storage_path: string;
          ticket_id: string;
          uploaded_by: string;
        };
        Update: {
          byte_size?: number;
          comment_id?: string | null;
          created_at?: string;
          file_name?: string;
          id?: string;
          mime_type?: string;
          sha256_hex?: string;
          storage_path?: string;
          ticket_id?: string;
          uploaded_by?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ticket_attachments_comment_id_fkey";
            columns: ["comment_id"];
            isOneToOne: false;
            referencedRelation: "ticket_comments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ticket_attachments_ticket_id_fkey";
            columns: ["ticket_id"];
            isOneToOne: false;
            referencedRelation: "tickets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ticket_attachments_uploaded_by_fkey";
            columns: ["uploaded_by"];
            isOneToOne: false;
            referencedRelation: "user_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      ticket_authorizations: {
        Row: {
          agent_id: string;
          created_at: string;
          granted_by: string;
          ticket_id: string;
        };
        Insert: {
          agent_id: string;
          created_at?: string;
          granted_by: string;
          ticket_id: string;
        };
        Update: {
          agent_id?: string;
          created_at?: string;
          granted_by?: string;
          ticket_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ticket_authorizations_agent_id_fkey";
            columns: ["agent_id"];
            isOneToOne: false;
            referencedRelation: "user_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ticket_authorizations_granted_by_fkey";
            columns: ["granted_by"];
            isOneToOne: false;
            referencedRelation: "user_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ticket_authorizations_ticket_id_fkey";
            columns: ["ticket_id"];
            isOneToOne: false;
            referencedRelation: "tickets";
            referencedColumns: ["id"];
          },
        ];
      };
      ticket_comments: {
        Row: {
          author_id: string;
          body: string;
          created_at: string;
          id: string;
          is_internal: boolean;
          ticket_id: string;
        };
        Insert: {
          author_id: string;
          body: string;
          created_at?: string;
          id?: string;
          is_internal?: boolean;
          ticket_id: string;
        };
        Update: {
          author_id?: string;
          body?: string;
          created_at?: string;
          id?: string;
          is_internal?: boolean;
          ticket_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ticket_comments_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "user_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ticket_comments_ticket_id_fkey";
            columns: ["ticket_id"];
            isOneToOne: false;
            referencedRelation: "tickets";
            referencedColumns: ["id"];
          },
        ];
      };
      tickets: {
        Row: {
          assigned_to: string | null;
          category: string;
          completed_at: string | null;
          created_at: string;
          created_by: string;
          description: string;
          id: string;
          priority: Database["public"]["Enums"]["ticket_priority"];
          sla_due_at: string;
          status: Database["public"]["Enums"]["ticket_status"];
          team_id: string;
          ticket_number: number;
          title: string;
          updated_at: string;
        };
        Insert: {
          assigned_to?: string | null;
          category?: string;
          completed_at?: string | null;
          created_at?: string;
          created_by: string;
          description: string;
          id?: string;
          priority?: Database["public"]["Enums"]["ticket_priority"];
          sla_due_at?: string;
          status?: Database["public"]["Enums"]["ticket_status"];
          team_id: string;
          ticket_number?: never;
          title: string;
          updated_at?: string;
        };
        Update: {
          assigned_to?: string | null;
          category?: string;
          completed_at?: string | null;
          created_at?: string;
          created_by?: string;
          description?: string;
          id?: string;
          priority?: Database["public"]["Enums"]["ticket_priority"];
          sla_due_at?: string;
          status?: Database["public"]["Enums"]["ticket_status"];
          team_id?: string;
          ticket_number?: never;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tickets_assigned_to_fkey";
            columns: ["assigned_to"];
            isOneToOne: false;
            referencedRelation: "user_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tickets_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "user_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tickets_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
        ];
      };
      user_profiles: {
        Row: {
          created_at: string;
          email: string;
          email_notifications_enabled: boolean;
          full_name: string;
          id: string;
          is_active: boolean;
          require_mfa: boolean;
          role: Database["public"]["Enums"]["app_role"];
          team_id: string | null;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          email: string;
          email_notifications_enabled?: boolean;
          full_name?: string;
          id: string;
          is_active?: boolean;
          require_mfa?: boolean;
          role?: Database["public"]["Enums"]["app_role"];
          team_id?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          email?: string;
          email_notifications_enabled?: boolean;
          full_name?: string;
          id?: string;
          is_active?: boolean;
          require_mfa?: boolean;
          role?: Database["public"]["Enums"]["app_role"];
          team_id?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_profiles_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      consume_rate_limit: {
        Args: {
          p_action_key: string;
          p_max_count: number;
          p_window_seconds: number;
        };
        Returns: {
          allowed: boolean;
          retry_after_seconds: number;
        }[];
      };
    };
    Enums: {
      app_role: "cliente" | "agente" | "supervisor" | "administrador";
      audit_action:
        | "creacion_ticket"
        | "modificacion"
        | "cambio_estado"
        | "asignacion"
        | "respuesta"
        | "cierre"
        | "cambio_permisos";
      ticket_priority: "baja" | "media" | "alta" | "critica";
      ticket_status: "pendiente" | "en_revision" | "completado";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

export type AppRole = Database["public"]["Enums"]["app_role"];
export type TicketStatus = Database["public"]["Enums"]["ticket_status"];
export type TicketPriority = Database["public"]["Enums"]["ticket_priority"];
export type AuditAction = Database["public"]["Enums"]["audit_action"];

export type TeamRow = Database["public"]["Tables"]["teams"]["Row"];
export type UserProfileRow = Database["public"]["Tables"]["user_profiles"]["Row"];
export type TicketRow = Database["public"]["Tables"]["tickets"]["Row"];
export type TicketCommentRow = Database["public"]["Tables"]["ticket_comments"]["Row"];
export type TicketAttachmentRow = Database["public"]["Tables"]["ticket_attachments"]["Row"];
export type TicketAuthorizationRow = Database["public"]["Tables"]["ticket_authorizations"]["Row"];
export type AuditLogRow = Database["public"]["Tables"]["audit_logs"]["Row"];
export type NotificationRow =
  Database["public"]["Tables"]["notifications"]["Row"];
export type NotificationKind = NotificationRow["kind"];
export type ResponseTemplateRow =
  Database["public"]["Tables"]["response_templates"]["Row"];
