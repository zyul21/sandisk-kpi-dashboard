import { useState } from 'react';
import {
  type AppUser,
  type UserRole,
  addUser,
  changeUser,
  checkPermission,
} from './domain/users';
import { INITIAL_USERS } from './sampleUsers';

/** Until there is a login page, the app opens as the sample Manager. */
const FIRST_USER = INITIAL_USERS.find((u) => u.role === 'Manager') ?? INITIAL_USERS[0];

/** Holds the users and who is using the app now. The login will be connected here. */
export function useUsers() {
  const [users, setUsers] = useState<AppUser[]>(INITIAL_USERS);
  const [currentUserId, setCurrentUserId] = useState(FIRST_USER.id);
  const currentUser = users.find((u) => u.id === currentUserId) ?? FIRST_USER;

  const refused = () => checkPermission(currentUser.role, 'manageUsersAndLocations');

  return {
    users,
    currentUser,
    switchUser: setCurrentUserId,

    addUser: (name: string, role: UserRole): string | null => {
      const result = addUser(users, name, role);
      const problem = refused() ?? (result.ok ? null : result.problem);
      if (result.ok && !problem) setUsers(result.value);
      return problem;
    },

    changeUser: (
      userId: string,
      patch: Partial<Pick<AppUser, 'role' | 'active'>>
    ): string | null => {
      const result = changeUser(users, currentUser.id, userId, patch);
      const problem = refused() ?? (result.ok ? null : result.problem);
      if (result.ok && !problem) setUsers(result.value);
      return problem;
    },
  };
}
