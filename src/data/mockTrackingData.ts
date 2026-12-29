import { PLANTS } from './mockManufacturingData';
import type {
  AppUser,
  DeliveryStatus,
  ProductCondition,
  TrackingLocation,
  TrackingState,
} from '../types/tracking';
import {
  addProduct,
  applyProductUpdate,
  defaultLocation,
  locationName,
  updateProductAlert,
} from '../utils/productTracking';

// Sample data only. It will be replaced by the shared database.

export const INITIAL_USERS: AppUser[] = [
  { id: 'USR-01', name: 'Nurul Izzati', role: 'System Admin', active: true },
  { id: 'USR-02', name: 'Hafiz Rahman', role: 'Manager', active: true },
  { id: 'USR-03', name: 'Aina Sofea', role: 'Engineer', active: true },
  { id: 'USR-04', name: 'Farid Hakim', role: 'Engineer', active: true },
  { id: 'USR-05', name: 'Tan Mei Ling', role: 'Engineer', active: true },
];

export const INITIAL_LOCATIONS: TrackingLocation[] = [
  ...PLANTS.map((p): TrackingLocation => ({ id: p.id, name: p.name, type: 'Plant', active: true })),
  { id: 'DST-SG', name: 'Singapore', type: 'Destination', active: true },
  { id: 'DST-KL', name: 'Kuala Lumpur', type: 'Destination', active: true },
  { id: 'DST-JB', name: 'Johor Bahru', type: 'Destination', active: true },
  { id: 'DST-HK', name: 'Hong Kong', type: 'Destination', active: true },
  { id: 'DST-TK', name: 'Tokyo', type: 'Destination', active: true },
];

const PRODUCT_NAMES = [
  'WD_BLACK SN850X 2TB',
  'SanDisk Extreme PRO 4TB',
  'SanDisk Ultra NVMe 1TB',
  'SanDisk Extreme SDXC 512GB',
  'SanDisk Ultra microSD 256GB',
];
const ORIGINS = ['PLT-BK', 'PLT-PG', 'PLT-JB'];
const DESTINATIONS = ['DST-SG', 'DST-KL', 'DST-HK', 'DST-SG', 'DST-JB', 'DST-TK', 'DST-KL'];
const ENGINEERS = ['Aina Sofea', 'Farid Hakim', 'Tan Mei Ling'];
const MANAGER = 'Hafiz Rahman';

interface Step {
  /** Day in December 2026 and Malaysian time, for example "29 09:20". */
  at: string;
  status: DeliveryStatus;
  condition?: ProductCondition;
  location?: string;
  by?: string;
  note?: string;
}

const toIso = (at: string): string => {
  const [day, time] = at.split(' ');
  return new Date(`2026-12-${day}T${time}:00+08:00`).toISOString();
};

/** Products with a history worth showing. All the others follow a normal delivery. */
const SPECIAL_ROUTES: Record<number, { originId: string; destinationId: string; steps: Step[] }> = {
  1: {
    originId: 'PLT-BK',
    destinationId: 'DST-SG',
    steps: [
      { at: '26 08:30', status: 'Packed', by: 'Aina Sofea' },
      { at: '27 10:15', status: 'In Transit', by: 'Aina Sofea' },
      { at: '29 09:20', status: 'Delivered', by: 'Aina Sofea' },
    ],
  },
  2: {
    originId: 'PLT-PG',
    destinationId: 'DST-JB',
    steps: [
      { at: '27 09:00', status: 'Packed', by: 'Farid Hakim' },
      { at: '28 11:40', status: 'In Transit', by: 'Farid Hakim' },
      {
        at: '29 08:45',
        status: 'In Transit',
        condition: 'Damaged',
        location: 'Seremban rest stop',
        by: 'Farid Hakim',
        note: 'Outer box is crushed and the seal is broken.',
      },
    ],
  },
  3: {
    originId: 'PLT-JB',
    destinationId: 'DST-KL',
    steps: [
      { at: '26 14:10', status: 'Packed', by: 'Tan Mei Ling' },
      { at: '27 08:20', status: 'In Transit', by: 'Tan Mei Ling' },
      {
        at: '28 17:30',
        status: 'In Transit',
        condition: 'Missing',
        location: 'Kuala Lumpur unloading bay',
        by: 'Tan Mei Ling',
        note: 'Not found when the truck was unloaded.',
      },
    ],
  },
  9: {
    originId: 'PLT-JB',
    destinationId: 'DST-HK',
    steps: [
      { at: '20 09:30', status: 'Packed', by: 'Tan Mei Ling' },
      { at: '21 10:00', status: 'In Transit', by: 'Tan Mei Ling' },
      {
        at: '22 15:10',
        status: 'In Transit',
        condition: 'Damaged',
        location: 'Senai Airport cargo area',
        by: 'Farid Hakim',
        note: 'Outer carton is wet. The product inside needs checking.',
      },
      {
        at: '23 09:45',
        status: 'In Transit',
        condition: 'Good',
        location: 'Senai Airport cargo area',
        by: 'Farid Hakim',
        note: 'Product inside is dry and works. Packed again in a new carton.',
      },
      { at: '25 13:00', status: 'Delivered', by: 'Aina Sofea' },
    ],
  },
  14: {
    originId: 'PLT-PG',
    destinationId: 'DST-TK',
    steps: [
      { at: '20 11:00', status: 'Packed', by: 'Farid Hakim' },
      { at: '21 12:30', status: 'In Transit', by: 'Farid Hakim' },
      {
        at: '24 10:20',
        status: 'Delivered',
        condition: 'Damaged',
        by: 'Aina Sofea',
        note: 'Corner of the case is dented and the label is torn.',
      },
    ],
  },
  27: {
    originId: 'PLT-BK',
    destinationId: 'DST-HK',
    steps: [
      { at: '24 08:50', status: 'Packed', by: 'Aina Sofea' },
      { at: '25 09:35', status: 'In Transit', by: 'Aina Sofea' },
      {
        at: '28 11:15',
        status: 'In Transit',
        condition: 'Missing',
        location: 'Hong Kong customs',
        by: 'Tan Mei Ling',
        note: 'One carton short when the shipment was counted.',
      },
    ],
  },
};

const PRODUCT_COUNT = 48;

/** Lower numbers were packed first, so they are delivered. The newest ones are still packed. */
function normalSteps(n: number): Step[] {
  const packedDay = 18 + Math.floor((n - 1) / 4.6);
  const at = (day: number, hour: number) =>
    `${day} ${String(hour).padStart(2, '0')}:${String((n * 7) % 60).padStart(2, '0')}`;
  const steps: Step[] = [{ at: at(packedDay, 8 + (n % 7)), status: 'Packed' }];
  if (n <= 42) steps.push({ at: at(packedDay + 1, 9 + (n % 5)), status: 'In Transit' });
  if (n <= 30) steps.push({ at: at(packedDay + 3, 10 + (n % 6)), status: 'Delivered' });
  return steps;
}

function buildInitialTracking(): TrackingState {
  let state: TrackingState = { products: [], alerts: [] };

  for (let n = PRODUCT_COUNT; n >= 1; n -= 1) {
    const route = SPECIAL_ROUTES[n] ?? {
      originId: ORIGINS[n % ORIGINS.length],
      destinationId: DESTINATIONS[n % DESTINATIONS.length],
      steps: normalSteps(n),
    };
    const id = `PRD-${String(n).padStart(4, '0')}`;
    const [first, ...rest] = route.steps.map((step, i) => ({
      at: toIso(step.at),
      status: step.status,
      condition: step.condition ?? 'Good',
      location:
        step.location ??
        defaultLocation(
          step.status,
          locationName(INITIAL_LOCATIONS, route.originId),
          locationName(INITIAL_LOCATIONS, route.destinationId)
        ),
      by: step.by ?? ENGINEERS[(n + i) % ENGINEERS.length],
      source: 'Web' as const,
      note: step.note ?? '',
    }));

    state = addProduct(state, {
      id,
      name: PRODUCT_NAMES[n % PRODUCT_NAMES.length],
      originId: route.originId,
      destinationId: route.destinationId,
      ...first,
    });
    for (const step of rest) state = applyProductUpdate(state, { productId: id, ...step });
  }

  const alertIdFor = (productId: string) =>
    state.alerts.find((a) => a.productId === productId)?.id ?? '';
  state = updateProductAlert(state, alertIdFor('PRD-0009'), 'CLOSED', {
    at: toIso('23 11:30'),
    by: MANAGER,
    note: 'Product is fine after packing again.',
  });
  state = updateProductAlert(state, alertIdFor('PRD-0014'), 'ACKNOWLEDGED', {
    at: toIso('24 14:00'),
    by: MANAGER,
    note: 'Asked the Tokyo team for photos of the damage.',
  });
  return state;
}

export const INITIAL_TRACKING: TrackingState = buildInitialTracking();
