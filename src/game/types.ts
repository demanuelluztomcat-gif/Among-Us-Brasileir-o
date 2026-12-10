import { ClubInfo } from '../data/clubs';
import { AmongColor } from '../data/colors';

export type GamePhase =
  | 'TITLE_MENU'
  | 'ROLE_REVEAL'
  | 'PLAYING'
  | 'MEETING'
  | 'EJECTION'
  | 'PAUSED'
  | 'GAME_OVER';

export type Role = 'CREWMATE' | 'IMPOSTOR';
export type RolePreference = 'RANDOM' | 'CREWMATE' | 'IMPOSTOR';

export type CrewSubRole =
  | 'CREWMATE'
  | 'ENGINEER'
  | 'SCIENTIST'
  | 'TRACKER'
  | 'NOISETRACKER'
  | 'DETECTIVE'
  | 'JUDGE';

export type GhostSubRole = 'NONE' | 'GUARDIAN_ANGEL' | 'INFLUENCE';

export type ImpostorSubRole = 'IMPOSTOR' | 'SHAPESHIFTER' | 'PHANTOM' | 'VIPER';

export type AnySubRole = CrewSubRole | ImpostorSubRole;

export type TaskKind =
  | 'ADMIN_CARD_SWIPE'
  | 'FIX_WIRING'
  | 'START_REACTOR'
  | 'CLEAR_ASTEROIDS'
  | 'SUBMIT_SCAN'
  | 'CLEAN_O2_FILTER'
  | 'PRIME_SHIELDS'
  | 'DOWNLOAD_DATA';

export type SabotageKind = 'LIGHTS' | 'REACTOR' | 'O2' | 'COMMS' | null;

export type KillAnimKind = 'ARMA' | 'FACA' | 'LINGUA' | 'AMASSAR' | 'VIBORA';
export type KillAnimPreference = 'RANDOM' | KillAnimKind;

export interface KillAnimationEvent {
  id: string;
  kind: KillAnimKind;
  killerClub: ClubInfo;
  killerColor: AmongColor;
  victimClub: ClubInfo;
  victimColor: AmongColor;
  useColorSuit: boolean;
}

export interface MatchSettings {
  selectedClubId: string;
  selectedColorId: string;
  useColorSuit: boolean;
  playerCount: number; // 10, 14, 18, 20
  impostorCount: number; // 1, 2, 3, 4
  rolePreference: RolePreference;
  subRolePreference: 'RANDOM' | AnySubRole;
  ghostRolePreference: 'RANDOM' | 'GUARDIAN_ANGEL' | 'INFLUENCE';
  killAnimation: KillAnimPreference;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RoomDef {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface VentDef {
  id: string;
  roomId: string;
  x: number;
  y: number;
  linkedIds: string[];
}

export interface TaskStation {
  id: string;
  roomId: string;
  kind: TaskKind;
  label: string;
  x: number;
  y: number;
}

export interface SabotageFixPoint {
  id: string;
  kind: Exclude<SabotageKind, null>;
  label: string;
  roomId: string;
  x: number;
  y: number;
}

export interface PlayerEntity {
  id: string;
  club: ClubInfo;
  color: AmongColor;
  isHuman: boolean;
  role: Role;
  subRole: AnySubRole;
  ghostRole: GhostSubRole;
  alive: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  walkPhase: number;
  inVentId: string | null;
  ventTimer: number;
  killCooldown: number;
  windupTimer: number;
  windupTargetId: string | null;
  hitFlashTimer: number;
  // Sub-role active states
  disguiseClub: ClubInfo | null;
  disguiseColor: AmongColor | null;
  disguiseTimer: number;
  invisibleTimer: number;
  abilityCooldown: number;
  shieldTimer: number;
  trackedTimer: number;
  influenceBuffTimer: number;
  judgeUsed: boolean;
  // AI memory & movement
  aiTargetX: number;
  aiTargetY: number;
  aiWaypoints: Array<{ x: number; y: number }>;
  aiWaitTimer: number;
  aiState: 'PATROL' | 'TASKING' | 'HUNTING' | 'FLEEING' | 'FIXING_SABOTAGE';
  aiMemory: {
    lastRoomId: string;
    sawNearBody: Record<string, string>;
    sawVenting: string[];
    sawKill: string[];
  };
}

export interface DeadBody {
  id: string;
  victimId: string;
  club: ClubInfo;
  color: AmongColor;
  x: number;
  y: number;
  roomId: string;
  diedAt: number;
  reported: boolean;
  isViperDissolving: boolean;
  dissolveRemaining: number;
  investigated: boolean;
}

export interface NoiseAlert {
  id: string;
  x: number;
  y: number;
  roomName: string;
  clubName: string;
  timer: number;
}

export interface AssignedTask {
  stationId: string;
  kind: TaskKind;
  label: string;
  roomId: string;
  completed: boolean;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderClub: ClubInfo | null;
  text: string;
  timestamp: number;
}

export interface MeetingState {
  callerClub: ClubInfo;
  reason: 'BODY' | 'EMERGENCY';
  victimClub: ClubInfo | null;
  locationName: string;
  timeRemaining: number;
  totalDuration: number;
  messages: ChatMessage[];
  votes: Record<string, string | 'SKIP'>;
  voteWeights: Record<string, number>;
  judgeTargetId: string | null;
  humanVoted: boolean;
  humanGhostVoted: boolean;
  resolved: boolean;
}

export interface EjectionResult {
  ejectedClub: ClubInfo | null;
  wasImpostor: boolean;
  reasonText: string;
  remainingImpostors: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  humanRole: Role;
  humanSubRole: AnySubRole;
  humanGhostRole: GhostSubRole;
  humanAlive: boolean;
  humanClub: ClubInfo;
  humanColor: AmongColor;
  currentRoomName: string;
  tasksCompleted: number;
  totalTasks: number;
  globalCrewProgress: number;
  nearbyTask: AssignedTask | null;
  nearbyBody: DeadBody | null;
  nearbyEmergency: boolean;
  nearbySecurityCams: boolean;
  nearbyVent: VentDef | null;
  nearbySabotageFix: SabotageFixPoint | null;
  nearbyPlayer: { id: string; club: ClubInfo } | null;
  inVentId: string | null;
  ventTimeLeft: number;
  killTargetClub: ClubInfo | null;
  killCooldown: number;
  abilityCooldown: number;
  scientistBattery: number;
  disguisedAs: ClubInfo | null;
  disguiseTimeLeft: number;
  isInvisible: boolean;
  invisibleTimeLeft: number;
  trackedPlayer: { id: string; club: ClubInfo; normX: number; normY: number; timeLeft: number } | null;
  noiseAlerts: NoiseAlert[];
  detectiveClues: string[];
  judgeUsed: boolean;
  sabotageCooldown: number;
  activeSabotage: SabotageKind;
  sabotageTimer: number;
  sabotageFixesDone: string[];
  emergencyCooldown: number;
  emergencyUsesLeft: number;
  aliveCrewCount: number;
  aliveImpostorCount: number;
  playerNormX: number;
  playerNormY: number;
  assignedTasks: AssignedTask[];
  playersSummary: Array<{
    id: string;
    club: ClubInfo;
    color: AmongColor;
    alive: boolean;
    role: Role;
    subRole: AnySubRole;
    ghostRole: GhostSubRole;
    isHuman: boolean;
    shielded: boolean;
    tracked: boolean;
  }>;
  winner: 'CREW' | 'IMPOSTOR' | null;
  winReason: string;
  ghostAutoBot: boolean;
  spectateClubName: string | null;
  simSpeed: 1 | 2 | 3;
  isMultiplayer: boolean;
  roomExpiresInSec: number | null;
}
