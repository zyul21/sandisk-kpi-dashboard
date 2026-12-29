import type { FGStatus, FGUnit } from './types';

/** Changes the status of one finished unit. A unit that passes no longer has a defect. */
export function changeFgStatus(units: FGUnit[], fgId: string, status: FGStatus): FGUnit[] {
  return units.map((u) => {
    if (u.fgId !== fgId) return u;
    if (status !== 'PASSED') return { ...u, status };
    return {
      ...u,
      status,
      defectCode: null,
      defectCategory: null,
      blockedReason: null,
      rootCauseTag: 'QA Released',
    };
  });
}
