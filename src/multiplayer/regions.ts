export type ServerRegionId =
  | 'AMERICA_SUL'
  | 'AMERICA_NORTE'
  | 'EUROPA'
  | 'ASIA'
  | 'AFRICA'
  | 'OCEANIA';

export interface ServerRegionInfo {
  id: ServerRegionId;
  name: string;
  hubCity: string;
}

export const SERVER_REGIONS: ServerRegionInfo[] = [
  { id: 'AMERICA_SUL', name: 'América do Sul', hubCity: 'São Paulo' },
  { id: 'AMERICA_NORTE', name: 'América do Norte', hubCity: 'Virgínia' },
  { id: 'EUROPA', name: 'Europa', hubCity: 'Frankfurt' },
  { id: 'ASIA', name: 'Ásia', hubCity: 'Tóquio' },
  { id: 'AFRICA', name: 'África', hubCity: 'Joanesburgo' },
  { id: 'OCEANIA', name: 'Oceânia', hubCity: 'Sydney' },
];

export const REGION_BY_ID: Record<string, ServerRegionInfo> = Object.fromEntries(
  SERVER_REGIONS.map((r) => [r.id, r])
);

const REGION_STORAGE_KEY = 'among_br_server_region_v1';

export function isValidServerRegion(id: unknown): id is ServerRegionId {
  return typeof id === 'string' && id in REGION_BY_ID;
}

export function loadSelectedRegion(): ServerRegionId {
  try {
    const raw = window.localStorage.getItem(REGION_STORAGE_KEY);
    if (isValidServerRegion(raw)) return raw;
  } catch {
    // Ignore storage errors
  }
  return 'AMERICA_SUL';
}

export function saveSelectedRegion(region: ServerRegionId): void {
  try {
    window.localStorage.setItem(REGION_STORAGE_KEY, region);
  } catch {
    // Ignore storage errors
  }
}
