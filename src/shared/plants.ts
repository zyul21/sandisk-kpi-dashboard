export interface Plant {
  id: string;
  name: string;
  location: string;
  erpCode: string;
  mesSystem: string;
  shiftCount: number;
}

export const PLANTS: Plant[] = [
  {
    id: 'PLT-BK',
    name: 'Batu Kawan Fab 1',
    location: 'Penang, Malaysia',
    erpCode: 'SAP-MY01',
    mesSystem: 'Camstar-FAB1',
    shiftCount: 3,
  },
  {
    id: 'PLT-PG',
    name: 'Penang Assembly & Test',
    location: 'Bayan Lepas, Malaysia',
    erpCode: 'SAP-MY02',
    mesSystem: 'eMES-AT2',
    shiftCount: 3,
  },
  {
    id: 'PLT-JB',
    name: 'Johor Packaging Plant',
    location: 'Senai, Malaysia',
    erpCode: 'SAP-MY03',
    mesSystem: 'PackTrack-JB',
    shiftCount: 3,
  },
];
