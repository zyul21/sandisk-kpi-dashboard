import { type Result, accept, refuse } from '../../shared/result';
import { simplifyName } from '../../shared/text';

export type UserRole = 'System Admin' | 'Manager' | 'Engineer';

export interface AppUser {
  id: string;
  name: string;
  role: UserRole;
  active: boolean;
}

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

/** Returns the reason a role cannot do something, or null when it can. */
export function checkPermission(role: UserRole, permission: Permission): string | null {
  return can(role, permission) ? null : `Your role (${role}) cannot do this.`;
}

/** Adds a user, or refuses a name that is empty or already used. */
export function addUser(users: AppUser[], name: string, role: UserRole): Result<AppUser[]> {
  const newName = name.trim();
  if (!newName) return refuse('Enter a name.');
  if (users.some((u) => simplifyName(u.name) === simplifyName(newName))) {
    return refuse(`${newName} is already in the list.`);
  }
  const id = `USR-${String(users.length + 1).padStart(2, '0')}`;
  return accept([...users, { id, name: newName, role, active: true }]);
}

/** Changes a role or switches a user on or off. Nobody can do this to themselves. */
export function changeUser(
  users: AppUser[],
  changedById: string,
  userId: string,
  patch: Partial<Pick<AppUser, 'role' | 'active'>>
): Result<AppUser[]> {
  if (userId === changedById) {
    return refuse('You cannot change your own role or switch yourself off.');
  }
  return accept(users.map((u) => (u.id === userId ? { ...u, ...patch } : u)));
}
