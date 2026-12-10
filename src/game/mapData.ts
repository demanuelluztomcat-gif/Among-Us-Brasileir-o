import type { Rect, RoomDef, SabotageFixPoint, TaskStation, VentDef } from './types.ts';

// The Skeld image is 1200x672; we scale 2x into a 2400x1344 world
export const SKELD_MAP_URL = '/assets/aistudio/image_e80b49c9.png';
export const WORLD_WIDTH = 2400;
export const WORLD_HEIGHT = 1344;
export const PLAYER_RADIUS = 17;

export const ROOMS: RoomDef[] = [
  { id: 'cafeteria', name: 'Cafeteria', x: 904, y: 40, w: 540, h: 520 },
  { id: 'weapons', name: 'Weapons', x: 1644, y: 132, w: 264, h: 260 },
  { id: 'o2', name: 'O2', x: 1516, y: 428, w: 196, h: 148 },
  { id: 'navigation', name: 'Navigation', x: 2068, y: 428, w: 248, h: 224 },
  { id: 'shields', name: 'Shields', x: 1660, y: 812, w: 236, h: 256 },
  { id: 'comms', name: 'Communications', x: 1364, y: 996, w: 244, h: 200 },
  { id: 'admin', name: 'Admin', x: 1408, y: 636, w: 296, h: 232 },
  { id: 'storage', name: 'Storage', x: 1088, y: 808, w: 260, h: 376 },
  { id: 'electrical', name: 'Electrical', x: 788, y: 684, w: 236, h: 292 },
  { id: 'medbay', name: 'MedBay', x: 756, y: 372, w: 192, h: 284 },
  { id: 'security', name: 'Security', x: 556, y: 412, w: 140, h: 276 },
  { id: 'upper_engine', name: 'Upper Engine', x: 324, y: 148, w: 208, h: 224 },
  { id: 'lower_engine', name: 'Lower Engine', x: 324, y: 744, w: 208, h: 224 },
  { id: 'reactor', name: 'Reactor', x: 136, y: 392, w: 160, h: 332 },
];

export const HALLWAYS: Rect[] = [
  // Upper Engine <-> Cafeteria
  { x: 520, y: 218, w: 396, h: 82 },
  // MedBay North Entrance
  { x: 794, y: 290, w: 96, h: 92 },
  // Upper Engine <-> Lower Engine vertical corridor
  { x: 392, y: 364, w: 84, h: 390 },
  // Reactor Branch
  { x: 286, y: 502, w: 116, h: 100 },
  // Security Branch
  { x: 466, y: 502, w: 100, h: 100 },
  // Lower Engine -> Bottom-left turn -> Storage
  { x: 520, y: 810, w: 236, h: 86 },
  { x: 678, y: 810, w: 78, h: 274 },
  { x: 678, y: 1006, w: 420, h: 80 },
  // Electrical Entrance
  { x: 860, y: 966, w: 92, h: 52 },
  // Cafeteria <-> Storage vertical corridor
  { x: 1174, y: 550, w: 84, h: 270 },
  // Admin Branch
  { x: 1248, y: 660, w: 170, h: 80 },
  // Cafeteria <-> Weapons
  { x: 1434, y: 218, w: 220, h: 82 },
  // Weapons <-> Shields East vertical corridor
  { x: 1778, y: 382, w: 94, h: 440 },
  // O2 Branch
  { x: 1702, y: 472, w: 88, h: 86 },
  // Navigation Branch
  { x: 1862, y: 502, w: 216, h: 92 },
  // Storage <-> Shields horizontal corridor
  { x: 1338, y: 900, w: 332, h: 86 },
  // Communications Entrance
  { x: 1428, y: 976, w: 96, h: 36 },
];

export const WALKABLE_RECTS: Rect[] = [
  ...ROOMS.map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h })),
  ...HALLWAYS,
];

// Solid obstacles aligned to Cafeteria tables, Storage crates, Admin table
export const OBSTACLES: Rect[] = [
  // Cafeteria Center Emergency Table
  { x: 1126, y: 256, w: 84, h: 72 },
  // Cafeteria 4 outer tables
  { x: 1006, y: 128, w: 74, h: 66 },
  { x: 1252, y: 128, w: 74, h: 66 },
  { x: 1006, y: 382, w: 74, h: 66 },
  { x: 1252, y: 382, w: 74, h: 66 },
  // Storage central crates
  { x: 1168, y: 912, w: 92, h: 112 },
  // Admin table
  { x: 1502, y: 742, w: 98, h: 52 },
];

export const EMERGENCY_BUTTON = {
  x: 1168,
  y: 292,
  radius: 75,
  roomId: 'cafeteria',
};

export const SECURITY_CONSOLE = {
  x: 632,
  y: 460,
  roomId: 'security',
};

// Authentic 3-cluster Skeld Vent Network
export const VENTS: VentDef[] = [
  // Cluster 1: MedBay <-> Security <-> Electrical
  { id: 'vent_medbay', roomId: 'medbay', x: 790, y: 590, linkedIds: ['vent_security', 'vent_electrical'] },
  { id: 'vent_security', roomId: 'security', x: 584, y: 636, linkedIds: ['vent_medbay', 'vent_electrical'] },
  { id: 'vent_electrical', roomId: 'electrical', x: 826, y: 730, linkedIds: ['vent_medbay', 'vent_security'] },

  // Cluster 2: Cafeteria <-> Admin <-> Hallway East (Weapons/Nav)
  { id: 'vent_cafeteria', roomId: 'cafeteria', x: 1384, y: 400, linkedIds: ['vent_admin', 'vent_east_hall'] },
  { id: 'vent_admin', roomId: 'admin', x: 1456, y: 822, linkedIds: ['vent_cafeteria', 'vent_east_hall'] },
  { id: 'vent_east_hall', roomId: 'o2', x: 1824, y: 448, linkedIds: ['vent_cafeteria', 'vent_admin'] },

  // Cluster 3: Upper Engine <-> Reactor Upper
  { id: 'vent_upper_engine', roomId: 'upper_engine', x: 374, y: 332, linkedIds: ['vent_reactor_up'] },
  { id: 'vent_reactor_up', roomId: 'reactor', x: 242, y: 430, linkedIds: ['vent_upper_engine', 'vent_reactor_down'] },

  // Cluster 4: Lower Engine <-> Reactor Lower
  { id: 'vent_lower_engine', roomId: 'lower_engine', x: 374, y: 786, linkedIds: ['vent_reactor_down'] },
  { id: 'vent_reactor_down', roomId: 'reactor', x: 242, y: 678, linkedIds: ['vent_lower_engine', 'vent_reactor_up'] },

  // Cluster 5: Weapons <-> Navigation Upper
  { id: 'vent_weapons', roomId: 'weapons', x: 1776, y: 170, linkedIds: ['vent_nav_up'] },
  { id: 'vent_nav_up', roomId: 'navigation', x: 2152, y: 460, linkedIds: ['vent_weapons', 'vent_nav_down'] },

  // Cluster 6: Shields <-> Navigation Lower
  { id: 'vent_shields', roomId: 'shields', x: 1694, y: 970, linkedIds: ['vent_nav_down'] },
  { id: 'vent_nav_down', roomId: 'navigation', x: 2152, y: 616, linkedIds: ['vent_shields', 'vent_nav_up'] },
];

export const TASK_STATIONS: TaskStation[] = [
  { id: 'skeld_medbay_scan', roomId: 'medbay', kind: 'SUBMIT_SCAN', label: 'Submeter Escâner (MedBay)', x: 890, y: 604 },
  { id: 'skeld_elec_wires', roomId: 'electrical', kind: 'FIX_WIRING', label: 'Consertar Fiação (Electrical)', x: 938, y: 740 },
  { id: 'skeld_nav_calib', roomId: 'navigation', kind: 'DOWNLOAD_DATA', label: 'Baixar Dados (Navigation)', x: 2248, y: 540 },
  { id: 'skeld_weapons_shoot', roomId: 'weapons', kind: 'CLEAR_ASTEROIDS', label: 'Destruir Asteroides (Weapons)', x: 1776, y: 274 },
  { id: 'skeld_admin_card', roomId: 'admin', kind: 'ADMIN_CARD_SWIPE', label: 'Passar Cartão (Admin)', x: 1640, y: 710 },
  { id: 'skeld_o2_filter', roomId: 'o2', kind: 'CLEAN_O2_FILTER', label: 'Limpar Filtro O2', x: 1580, y: 494 },
  { id: 'skeld_shields_prime', roomId: 'shields', kind: 'PRIME_SHIELDS', label: 'Ativar Escudos (Shields)', x: 1802, y: 940 },
  { id: 'skeld_comms_audio', roomId: 'comms', kind: 'DOWNLOAD_DATA', label: 'Baixar Dados (Comms)', x: 1522, y: 1126 },
  { id: 'skeld_storage_fuel', roomId: 'storage', kind: 'FIX_WIRING', label: 'Consertar Fiação (Storage)', x: 1130, y: 1110 },
  { id: 'skeld_reactor_simon', roomId: 'reactor', kind: 'START_REACTOR', label: 'Iniciar Reator (Reactor)', x: 192, y: 556 },
  { id: 'skeld_cafeteria_trash', roomId: 'cafeteria', kind: 'CLEAN_O2_FILTER', label: 'Esvaziar Lixo (Cafeteria)', x: 1368, y: 112 },
];

export const SABOTAGE_FIX_POINTS: SabotageFixPoint[] = [
  { id: 'fix_lights', kind: 'LIGHTS', label: 'Religar Luzes (Electrical)', roomId: 'electrical', x: 874, y: 740 },
  { id: 'fix_reactor_top', kind: 'REACTOR', label: 'Resetar Reator Superior', roomId: 'reactor', x: 190, y: 452 },
  { id: 'fix_reactor_bot', kind: 'REACTOR', label: 'Resetar Reator Inferior', roomId: 'reactor', x: 190, y: 658 },
  { id: 'fix_o2_room', kind: 'O2', label: 'Código O2 (O2)', roomId: 'o2', x: 1630, y: 472 },
  { id: 'fix_o2_admin', kind: 'O2', label: 'Código O2 (Admin)', roomId: 'admin', x: 1644, y: 688 },
  { id: 'fix_comms', kind: 'COMMS', label: 'Restaurar Comunicações', roomId: 'comms', x: 1478, y: 1138 },
];

export const SECURITY_CAMERA_ZONES = [
  { id: 'cam_medbay', name: 'CÂM 01 · MedBay / Corredor', x: 640, y: 180, w: 380, h: 360 },
  { id: 'cam_security', name: 'CÂM 02 · Ala Oeste / Reactor', x: 200, y: 380, w: 460, h: 360 },
  { id: 'cam_admin', name: 'CÂM 03 · Admin / Corredor Central', x: 1120, y: 560, w: 480, h: 320 },
  { id: 'cam_nav', name: 'CÂM 04 · Ala Leste / Navigation', x: 1700, y: 380, w: 540, h: 340 },
];

export interface NavNode {
  id: string;
  x: number;
  y: number;
  neighbors: string[];
}

export const NAV_NODES: NavNode[] = [
  { id: 'caf_c', x: 1168, y: 206, neighbors: ['caf_w', 'caf_e', 'caf_s'] },
  { id: 'caf_w', x: 928, y: 256, neighbors: ['caf_c', 'hall_nw'] },
  { id: 'caf_e', x: 1420, y: 256, neighbors: ['caf_c', 'weap_c'] },
  { id: 'caf_s', x: 1216, y: 530, neighbors: ['caf_c', 'hall_cs'] },

  { id: 'hall_nw', x: 840, y: 256, neighbors: ['caf_w', 'med_c', 'up_eng'] },
  { id: 'med_c', x: 842, y: 490, neighbors: ['hall_nw'] },
  { id: 'up_eng', x: 434, y: 256, neighbors: ['hall_nw', 'west_mid'] },

  { id: 'west_mid', x: 434, y: 552, neighbors: ['up_eng', 'low_eng', 'react_c', 'sec_c'] },
  { id: 'react_c', x: 224, y: 552, neighbors: ['west_mid'] },
  { id: 'sec_c', x: 620, y: 552, neighbors: ['west_mid'] },

  { id: 'low_eng', x: 434, y: 852, neighbors: ['west_mid', 'hall_sw'] },
  { id: 'hall_sw', x: 716, y: 852, neighbors: ['low_eng', 'hall_bot'] },
  { id: 'hall_bot', x: 904, y: 1042, neighbors: ['hall_sw', 'elec_c', 'stor_c'] },
  { id: 'elec_c', x: 906, y: 830, neighbors: ['hall_bot'] },

  { id: 'hall_cs', x: 1216, y: 700, neighbors: ['caf_s', 'admin_c', 'stor_c'] },
  { id: 'admin_c', x: 1550, y: 700, neighbors: ['hall_cs'] },
  { id: 'stor_c', x: 1130, y: 950, neighbors: ['hall_cs', 'hall_bot', 'hall_se'] },

  { id: 'hall_se', x: 1476, y: 942, neighbors: ['stor_c', 'comms_c', 'shld_c'] },
  { id: 'comms_c', x: 1476, y: 1080, neighbors: ['hall_se'] },
  { id: 'shld_c', x: 1824, y: 942, neighbors: ['hall_se', 'east_mid'] },

  { id: 'weap_c', x: 1824, y: 256, neighbors: ['caf_e', 'east_mid'] },
  { id: 'east_mid', x: 1824, y: 546, neighbors: ['weap_c', 'shld_c', 'o2_c', 'nav_c'] },
  { id: 'o2_c', x: 1620, y: 512, neighbors: ['east_mid'] },
  { id: 'nav_c', x: 2180, y: 546, neighbors: ['east_mid'] },
];

export function isCircleWalkable(cx: number, cy: number, radius: number): boolean {
  const pts = [
    { x: cx, y: cy },
    { x: cx - radius, y: cy },
    { x: cx + radius, y: cy },
    { x: cx, y: cy - radius },
    { x: cx, y: cy + radius },
    { x: cx - radius * 0.7, y: cy - radius * 0.7 },
    { x: cx + radius * 0.7, y: cy - radius * 0.7 },
    { x: cx - radius * 0.7, y: cy + radius * 0.7 },
    { x: cx + radius * 0.7, y: cy + radius * 0.7 },
  ];

  for (const p of pts) {
    let insideWalkable = false;
    for (const r of WALKABLE_RECTS) {
      if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) {
        insideWalkable = true;
        break;
      }
    }
    if (!insideWalkable) return false;

    for (const obs of OBSTACLES) {
      if (p.x >= obs.x && p.x <= obs.x + obs.w && p.y >= obs.y && p.y <= obs.y + obs.h) {
        return false;
      }
    }
  }
  return true;
}

export function getRoomAt(x: number, y: number): RoomDef | null {
  for (const r of ROOMS) {
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
      return r;
    }
  }
  return null;
}

export function getRoomNameAt(x: number, y: number): string {
  const room = getRoomAt(x, y);
  return room ? room.name : 'Corredor da Nave';
}

export function findWaypointPath(sx: number, sy: number, tx: number, ty: number): Array<{ x: number; y: number }> {
  const nearestNode = (px: number, py: number): NavNode => {
    let best = NAV_NODES[0];
    let bestD = Infinity;
    for (const n of NAV_NODES) {
      const d = (n.x - px) ** 2 + (n.y - py) ** 2;
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best;
  };

  const start = nearestNode(sx, sy);
  const goal = nearestNode(tx, ty);
  if (start.id === goal.id) {
    return [{ x: tx, y: ty }];
  }

  const queue: string[] = [start.id];
  const cameFrom: Record<string, string | null> = { [start.id]: null };
  const nodeMap = Object.fromEntries(NAV_NODES.map((n) => [n.id, n]));

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur === goal.id) break;
    for (const next of nodeMap[cur].neighbors) {
      if (!(next in cameFrom)) {
        cameFrom[next] = cur;
        queue.push(next);
      }
    }
  }

  const path: Array<{ x: number; y: number }> = [];
  let trace: string | null = goal.id;
  while (trace && trace in cameFrom) {
    path.unshift({ x: nodeMap[trace].x, y: nodeMap[trace].y });
    trace = cameFrom[trace];
  }
  path.push({ x: tx, y: ty });
  return path;
}
