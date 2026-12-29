import type { AppUser } from './domain/users';

export const INITIAL_USERS: AppUser[] = [
  { id: 'USR-01', name: 'Nurul Izzati', role: 'System Admin', active: true },
  { id: 'USR-02', name: 'Hafiz Rahman', role: 'Manager', active: true },
  { id: 'USR-03', name: 'Aina Sofea', role: 'Engineer', active: true },
  { id: 'USR-04', name: 'Farid Hakim', role: 'Engineer', active: true },
  { id: 'USR-05', name: 'Tan Mei Ling', role: 'Engineer', active: true },
];
