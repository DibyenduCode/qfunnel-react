import { WorkspacePermissions } from '../types';

export function resolveWorkspacePermissions(
  role: string | null | undefined,
  isPlatformAdmin: boolean,
  serverPermissions?: Partial<WorkspacePermissions> | null
): WorkspacePermissions {
  if (isPlatformAdmin) {
    return {
      can_manage_workspace: true,
      can_manage_team: true,
      can_manage_settings: true,
      can_manage_billing: true,
      can_change_password: true,
      can_view_dashboard: true,
      can_view_funnels: true,
      can_view_templates: true,
      can_create_funnel: true,
      can_edit_funnel: true,
      can_publish_funnel: true,
      can_delete_funnel: true,
      can_view_submissions: true,
      can_edit_submissions: true,
      can_export_submissions: true,
      can_view_analytics: true,
    };
  }

  const normalizedRole = (role || '').toLowerCase();
  const isOwner = normalizedRole === 'owner';
  const isOwnerOrAdmin = isOwner || normalizedRole === 'admin';
  const isEditorOrAbove = isOwnerOrAdmin || normalizedRole === 'editor';
  const isTelecaller = normalizedRole === 'telecaller';

  return {
    can_manage_workspace: serverPermissions?.can_manage_workspace ?? isOwnerOrAdmin,
    can_manage_team: serverPermissions?.can_manage_team ?? isOwner,
    can_manage_settings: serverPermissions?.can_manage_settings ?? isOwner,
    can_manage_billing: serverPermissions?.can_manage_billing ?? isOwnerOrAdmin,
    can_change_password: serverPermissions?.can_change_password ?? isOwner,
    can_view_dashboard: serverPermissions?.can_view_dashboard ?? !isTelecaller,
    can_view_funnels: serverPermissions?.can_view_funnels ?? !isTelecaller,
    can_view_templates: serverPermissions?.can_view_templates ?? !isTelecaller,
    can_create_funnel: serverPermissions?.can_create_funnel ?? isEditorOrAbove,
    can_edit_funnel: serverPermissions?.can_edit_funnel ?? isEditorOrAbove,
    can_publish_funnel: serverPermissions?.can_publish_funnel ?? isEditorOrAbove,
    can_delete_funnel: serverPermissions?.can_delete_funnel ?? isEditorOrAbove,
    can_view_submissions: serverPermissions?.can_view_submissions ?? true,
    can_edit_submissions: serverPermissions?.can_edit_submissions ?? (isEditorOrAbove || isTelecaller),
    can_export_submissions: serverPermissions?.can_export_submissions ?? isOwnerOrAdmin,
    can_view_analytics: serverPermissions?.can_view_analytics ?? !isTelecaller,
  };
}

export function getDefaultWorkspaceHomeRoute(
  role: string | null | undefined,
  isPlatformAdmin: boolean,
  serverPermissions?: Partial<WorkspacePermissions> | null
): string {
  const perms = resolveWorkspacePermissions(role, isPlatformAdmin, serverPermissions);
  if (!perms.can_view_dashboard && perms.can_view_submissions) {
    return '/admin/submissions';
  }
  return '/admin/dashboard';
}

export function getRoleDisplayLabel(role: string | null | undefined, isPlatformAdmin?: boolean): string {
  if (isPlatformAdmin) return 'Super Admin';
  switch ((role || '').toLowerCase()) {
    case 'owner':
      return 'Owner';
    case 'admin':
      return 'Admin';
    case 'editor':
      return 'Editor';
    case 'analyst':
      return 'Analyst (Read-Only)';
    case 'telecaller':
      return 'Telecaller';
    default:
      return 'Member';
  }
}
