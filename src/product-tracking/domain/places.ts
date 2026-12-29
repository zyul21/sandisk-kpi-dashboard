import { type Result, accept, refuse } from '../../shared/result';
import { simplifyName } from '../../shared/text';
import type { DeliveryStatus, TrackingLocation } from './types';

export function locationName(locations: TrackingLocation[], id: string): string {
  return locations.find((l) => l.id === id)?.name ?? id;
}

/** The place to suggest when a status is chosen, before the user types a more exact one. */
export function defaultLocation(
  status: DeliveryStatus,
  originName: string,
  destinationName: string
): string {
  if (status === 'Packed') return originName;
  if (status === 'Delivered') return destinationName;
  return `On the way to ${destinationName}`;
}

/** Adds a plant or a destination, or refuses a name that is empty or already used. */
export function addPlace(
  locations: TrackingLocation[],
  name: string,
  type: TrackingLocation['type']
): Result<TrackingLocation[]> {
  const newName = name.trim();
  if (!newName) return refuse('Enter a name.');
  const taken = locations.some(
    (l) => l.type === type && simplifyName(l.name) === simplifyName(newName)
  );
  if (taken) return refuse(`${newName} is already in the list.`);
  const id = `${type === 'Plant' ? 'PLT' : 'DST'}-${locations.length + 1}`;
  return accept([...locations, { id, name: newName, type, active: true, normalDays: null }]);
}
