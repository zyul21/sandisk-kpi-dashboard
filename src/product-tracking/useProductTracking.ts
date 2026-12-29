import { useMemo, useRef, useState } from 'react';
import type { AlertStep } from '../shared/alertSteps';
import { malaysianDate } from '../shared/dates';
import type { Result } from '../shared/result';
import { type AppUser, type Permission, checkPermission } from '../users/domain/users';
import { moveAlert } from './domain/alerts';
import { computeTrackingKpis } from './domain/kpis';
import { addPlace } from './domain/places';
import { NO_TRACKING, recordUpdate, registerProduct } from './domain/product';
import {
  DEFAULT_TARGETS,
  type NormalDays,
  checkTargets,
  checkTargetValues,
} from './domain/targets';
import type {
  NewProduct,
  ProductUpdate,
  TrackingLocation,
  TrackingState,
  TrackingTargets,
} from './domain/types';
import { type ProductImportResult, importProducts } from './import/importProducts';
import { readProductFile } from './import/productFile';
import { INITIAL_LOCATIONS } from './samplePlaces';

/** What a form gives. Who, when and where from are added here. */
export type ProductUpdateInput = Omit<ProductUpdate, 'by' | 'at' | 'source'>;
export type NewProductInput = Omit<NewProduct, 'by' | 'at' | 'source'>;

/**
 * Holds the product tracking data and everything a user can do with it. Each action returns the
 * reason it was refused, or null when it was saved. The database will be connected here.
 */
export function useProductTracking(user: AppUser, onSaved: () => void) {
  const [state, setState] = useState<TrackingState>(NO_TRACKING);
  const [locations, setLocations] = useState<TrackingLocation[]>(INITIAL_LOCATIONS);
  const [targets, setTargets] = useState<TrackingTargets>(DEFAULT_TARGETS);
  const [lastUpload, setLastUpload] = useState<ProductImportResult | null>(null);

  // An upload waits for the file to be read, so it needs the newest data when it finishes.
  const latest = useRef(state);

  const today = malaysianDate();
  const kpis = useMemo(
    () => computeTrackingKpis(state.products, locations, today),
    [state.products, locations, today]
  );
  const targetChecks = useMemo(() => checkTargets(kpis, targets), [kpis, targets]);

  const save = (next: TrackingState) => {
    latest.current = next;
    setState(next);
    onSaved();
  };
  const submit = (
    permission: Permission,
    change: (current: TrackingState) => Result<TrackingState>
  ): string | null => {
    const refused = checkPermission(user.role, permission);
    if (refused) return refused;
    const result = change(latest.current);
    if (!result.ok) return result.problem;
    save(result.value);
    return null;
  };
  const stamp = () => ({ at: new Date().toISOString(), by: user.name });

  return {
    products: state.products,
    alerts: state.alerts,
    locations,
    targets,
    today,
    kpis,
    targetChecks,
    lastUpload,

    // The mobile app and the AI can use recordUpdate in the same way, with their own source.
    updateProduct: (input: ProductUpdateInput) =>
      submit('updateProducts', (current) =>
        recordUpdate(current, { ...input, ...stamp(), source: 'Web' })
      ),

    addProduct: (input: NewProductInput) =>
      submit('updateProducts', (current) =>
        registerProduct(current, locations, { ...input, ...stamp(), source: 'Web' })
      ),

    moveAlert: (alertId: string, next: AlertStep, note: string) =>
      submit(next === 'CLOSED' ? 'closeAlerts' : 'acknowledgeAlerts', (current) =>
        moveAlert(current, alertId, next, { ...stamp(), note })
      ),

    uploadFile: async (file: File) => {
      const nothing: ProductImportResult = {
        fileName: file.name,
        added: 0,
        updated: 0,
        unchanged: 0,
        rejected: [],
        ignoredColumns: [],
        fileError: checkPermission(user.role, 'uploadFiles'),
      };
      if (nothing.fileError) return setLastUpload(nothing);
      try {
        const productFile = await readProductFile(file);
        const { state: next, result } = importProducts(latest.current, productFile, locations, {
          ...stamp(),
          fileName: file.name,
        });
        if (result.added + result.updated > 0) save(next);
        setLastUpload(result);
      } catch (error) {
        setLastUpload({
          ...nothing,
          fileError: error instanceof Error ? error.message : 'The file could not be read.',
        });
      }
    },

    saveTargets: (next: TrackingTargets, normalDays: NormalDays): string | null => {
      const problem =
        checkPermission(user.role, 'setTargets') ?? checkTargetValues(next, normalDays);
      if (problem) return problem;
      setTargets(next);
      setLocations((prev) =>
        prev.map((l) => (l.id in normalDays ? { ...l, normalDays: normalDays[l.id] } : l))
      );
      return null;
    },

    addPlace: (name: string, type: TrackingLocation['type']): string | null => {
      const refused = checkPermission(user.role, 'manageUsersAndLocations');
      if (refused) return refused;
      const result = addPlace(locations, name, type);
      if (!result.ok) return result.problem;
      setLocations(result.value);
      return null;
    },

    togglePlace: (id: string): string | null => {
      const refused = checkPermission(user.role, 'manageUsersAndLocations');
      if (refused) return refused;
      setLocations((prev) => prev.map((l) => (l.id === id ? { ...l, active: !l.active } : l)));
      return null;
    },
  };
}
