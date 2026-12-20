export interface User {
  id: number;
  name: string;
  email: string;
  avatar_url?: string | null;
  is_platform_admin: number | boolean;
  status: 'active' | 'disabled';
  email_verified_at?: string | null;
  last_login_at?: string;
  created_at?: string;
}

export interface SmtpSettings {
  enabled: boolean;
  host: string;
  port: number;
  encryption: 'tls' | 'ssl' | 'none';
  username: string;
  password?: string;
  has_password?: boolean;
  from_email: string;
  from_name: string;
  reply_to: string;
}

export interface EmailTemplate {
  id: number;
  template_key: string;
  name: string;
  description: string;
  subject: string;
  preheader: string;
  body_html: string;
  body_text: string;
  available_tags: string[];
  is_active: number | boolean;
  updated_at?: string;
}

export interface EmailLog {
  id: number;
  recipient_email: string;
  recipient_name?: string;
  template_key?: string;
  template_name?: string;
  subject: string;
  status: 'sent' | 'failed' | 'simulated';
  error_message?: string;
  sent_at: string;
}

export interface Tenant {
  id: number;
  name: string;
  slug: string;
  logo_url?: string | null;
  status: 'active' | 'suspended' | 'deleted' | 'terminated';
  created_at?: string;
}

export interface TenantMembership {
  id: number;
  tenant_id: number;
  user_id: number;
  role: 'owner' | 'admin' | 'editor' | 'analyst' | 'telecaller';
  tenant_name?: string;
  tenant_slug?: string;
  tenant_logo_url?: string | null;
  tenant_status?: string;
}

export interface WorkspacePermissions {
  can_manage_workspace: boolean;
  can_manage_team: boolean;
  can_manage_settings: boolean;
  can_manage_billing: boolean;
  can_change_password: boolean;
  can_view_dashboard: boolean;
  can_view_funnels: boolean;
  can_view_templates: boolean;
  can_create_funnel: boolean;
  can_edit_funnel: boolean;
  can_publish_funnel: boolean;
  can_delete_funnel: boolean;
  can_view_submissions: boolean;
  can_edit_submissions: boolean;
  can_export_submissions: boolean;
  can_view_analytics: boolean;
}

export interface PlanLimits {
  max_funnels: number;
  max_submissions_per_month: number;
  max_team_members: number;
  plan_name?: string;
  plan_slug?: string;
  status?: string;
  current_funnels?: number;
  current_team_members?: number;
  current_submissions_this_month?: number;
}

export interface PlanFeatures {
  visual_builder?: boolean;
  conditional_logic?: boolean;
  lead_capture_forms?: boolean;
  dynamic_scoring?: boolean;
  funnel_cloning?: boolean;
  calculator_mode?: boolean;
  custom_branding?: boolean;
  white_label?: boolean;
  custom_trust_badges?: boolean;
  custom_footer?: boolean;
  embed_widgets?: boolean;
  auto_redirect?: boolean;
  back_navigation?: boolean;
  analytics?: boolean;
  step_dropoff_analytics?: boolean;
  funnel_insights_analytics?: boolean;
  custom_tracking_pixels?: boolean;
  csv_export?: boolean;
  journey_inspector?: boolean;
  webhooks?: boolean;
  api_access?: boolean;
  team_collaboration?: boolean;
  audit_logs?: boolean;
}

export interface Funnel {
  id: number;
  tenant_id: number;
  name: string;
  slug: string;
  description?: string;
  status: 'draft' | 'published' | 'archived';
  funnel_mode: 'quiz' | 'calculator';
  current_published_version_id?: number | null;
  settings_json?: string;
  created_at: string;
  updated_at: string;
  has_unpublished_changes?: boolean;
  submissions_count?: number;
}

export interface FunnelSettings {
  theme?: 'light' | 'dark';
  accent_color?: string;
  company_name?: string;
  logo_url?: string;
  logo_position?: 'left' | 'center' | 'right';
  logo_height?: number;
  trust_badge_text?: string;
  footer_text?: string;
  privacy_policy_url?: string;
  terms_url?: string;
  white_label?: boolean;
  card_radius?: string;
  show_progress_bar?: boolean;
  button_radius?: string;
  button_style?: 'solid' | 'glow' | 'outline';
  cta_button_text?: string;
  font_family?: 'sans' | 'serif' | 'geometric' | 'system';
  background_style?: 'default' | 'dots' | 'warm' | 'dark';
  card_elevation?: 'flat' | 'soft' | 'floating';
  social_proof_badge?: string;
  fb_pixel_id?: string;
  google_tag_id?: string;
  tiktok_pixel_id?: string;
  meta_title?: string;
  meta_description?: string;
}

export interface LeadStage {
  id: number;
  tenant_id: number;
  name: string;
  slug: string;
  color: string;
  display_order: number;
  is_system: number;
}

export interface Submission {
  id: number;
  tenant_id: number;
  funnel_id: number;
  funnel_name: string;
  session_token: string;
  status: 'started' | 'in_progress' | 'completed' | 'abandoned' | 'form_pending_video_gate' | string;
  lead_status: string;
  lead_name?: string;
  lead_email?: string;
  lead_phone?: string;
  lead_company?: string;
  destination_name?: string;
  destination_url?: string;
  started_at?: string;
  created_at?: string;
  completed_at?: string;
  calculated_value?: number | null;
  formatted_quote?: string;
  form_values?: Record<string, string>;
  answers?: Array<{ question: string; answer: string; type?: string }>;
}

export interface Plan {
  id: number;
  name: string;
  slug: string;
  price: number | string;
  billing_interval: 'monthly' | 'quarterly' | 'semi_annual' | 'yearly' | 'lifetime';
  description?: string;
  limits_json: string | PlanLimits;
  features_json: string | PlanFeatures;
  is_active: number | boolean;
  is_visible?: number | boolean;
}

