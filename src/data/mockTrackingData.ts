import { PLANTS } from './mockManufacturingData';
import type { AppUser, TrackingLocation, TrackingState } from '../types/tracking';

// Sample users and places. They will come from the shared database later.

export const INITIAL_USERS: AppUser[] = [
  { id: 'USR-01', name: 'Nurul Izzati', role: 'System Admin', active: true },
  { id: 'USR-02', name: 'Hafiz Rahman', role: 'Manager', active: true },
  { id: 'USR-03', name: 'Aina Sofea', role: 'Engineer', active: true },
  { id: 'USR-04', name: 'Farid Hakim', role: 'Engineer', active: true },
  { id: 'USR-05', name: 'Tan Mei Ling', role: 'Engineer', active: true },
];

/** The normal delivery days are suggested values. A Manager can change them on the KPI Dashboard. */
export const INITIAL_LOCATIONS: TrackingLocation[] = [
  ...PLANTS.map(
    (p): TrackingLocation => ({
      id: p.id,
      name: p.name,
      type: 'Plant',
      active: true,
      normalDays: null,
    })
  ),
  { id: 'DST-SG', name: 'Singapore', type: 'Destination', active: true, normalDays: 3 },
  { id: 'DST-KL', name: 'Kuala Lumpur', type: 'Destination', active: true, normalDays: 2 },
  { id: 'DST-JB', name: 'Johor Bahru', type: 'Destination', active: true, normalDays: 2 },
  { id: 'DST-HK', name: 'Hong Kong', type: 'Destination', active: true, normalDays: 4 },
  { id: 'DST-TK', name: 'Tokyo', type: 'Destination', active: true, normalDays: 5 },
];

/** Products come only from an upload or the Add product form. */
export const NO_TRACKING: TrackingState = { products: [], alerts: [] };
