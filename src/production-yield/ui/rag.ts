import type { RagStatus } from '../domain/types';

export function ragBadgeClasses(rag: RagStatus): string {
  switch (rag) {
    case 'GREEN':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'AMBER':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'RED':
      return 'bg-red-50 text-red-700 border-red-200';
  }
}

export function ragLabel(rag: RagStatus): string {
  switch (rag) {
    case 'GREEN':
      return 'On Target';
    case 'AMBER':
      return 'Watchlist';
    case 'RED':
      return 'Breach';
  }
}
