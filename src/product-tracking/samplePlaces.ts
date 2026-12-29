import { PLANTS } from '../shared/plants';
import type { TrackingLocation } from './domain/types';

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
