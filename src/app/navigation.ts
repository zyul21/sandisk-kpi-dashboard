import { type UserRole, can } from '../users/domain/users';

export type NavTab =
  | 'tracking-kpi'
  | 'products'
  | 'dashboard'
  | 'drilldown'
  | 'ingestion'
  | 'ai-rca'
  | 'reports'
  | 'users'
  | 'architecture';

/** The first page each role sees. */
export const HOME_TAB: Record<UserRole, NavTab> = {
  'System Admin': 'users',
  Manager: 'tracking-kpi',
  Engineer: 'products',
};

export function canOpenTab(role: UserRole, tab: NavTab): boolean {
  return tab !== 'users' || can(role, 'manageUsersAndLocations');
}
