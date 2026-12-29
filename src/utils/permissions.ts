import type { NavTab, UserRole } from '../types/kpi';

export const USER_ROLES: UserRole[] = ['System Admin', 'Manager', 'Engineer'];

export type Permission =
  | 'updateProducts'
  | 'releaseFgUnits'
  | 'uploadFiles'
  | 'acknowledgeAlerts'
  | 'closeAlerts'
  | 'setTargets'
  | 'manageSchedules'
  | 'manageUsersAndLocations';

const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  'System Admin': ['uploadFiles', 'manageUsersAndLocations'],
  Manager: ['acknowledgeAlerts', 'closeAlerts', 'setTargets', 'manageSchedules'],
  Engineer: ['updateProducts', 'releaseFgUnits', 'uploadFiles', 'acknowledgeAlerts'],
};

/**
 * Decides what each role can do on screen. This is for the prototype only: real access
 * control also needs a login and the same checks on the server.
 */
export function can(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

/** The first page each role sees. */
export const HOME_TAB: Record<UserRole, NavTab> = {
  'System Admin': 'users',
  Manager: 'tracking-kpi',
  Engineer: 'products',
};

export function canOpenTab(role: UserRole, tab: NavTab): boolean {
  return tab !== 'users' || can(role, 'manageUsersAndLocations');
}
