import type {
  AnySubRole,
  AssignedTask,
  ChatMessage,
  EjectionResult,
  GamePhase,
  GhostSubRole,
  KillAnimKind,
  KillAnimPreference,
  NoiseAlert,
  Role,
  SabotageKind,
} from '../game/types.ts';
import type { ServerRegionId } from './regions.ts';

export interface LobbyMember {
  id: string;
  nickname: string;
  clubId: string;
  colorId: string;
  isHost: boolean;
}

export interface RoomPublicSummary {
  code: string;
  hostName: string;
  hostClubId: string;
  humanCount: number;
  maxPlayers: number;
  maxHumans: number;
  botCount: number;
  impostorCount: number;
  humanImpostorCount: number;
  botImpostorCount: number;
  fillWithBots: boolean;
  isPublic: boolean;
  region: ServerRegionId;
  inGame: boolean;
  expiresAt: number;
}

export interface RoomStatePayload {
  code: string;
  hostId: string;
  youId: string;
  maxPlayers: number;
  maxHumans: number;
  botCount: number;
  impostorCount: number;
  humanImpostorCount: number;
  botImpostorCount: number;
  fillWithBots: boolean;
  useColorSuit: boolean;
  isPublic: boolean;
  region: ServerRegionId;
  startCountdown: number | null;
  inGame: boolean;
  expiresAt: number;
  serverNow: number;
  members: LobbyMember[];
}

export interface RemotePlayerState {
  id: string;
  nickname: string;
  clubId: string;
  colorId: string;
  isBot: boolean;
  alive: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  walkPhase: number;
  inVentId: string | null;
  disguiseClubId: string | null;
  disguiseColorId: string | null;
  invisible: boolean;
  shielded: boolean;
  tracked: boolean;
  influenceBuffed: boolean;
  // Role is visible if self, fellow impostor, or GAME_OVER
  role?: Role;
  subRole?: AnySubRole;
  ghostRole?: GhostSubRole;
}

export interface RemoteDeadBodyState {
  id: string;
  victimId: string;
  clubId: string;
  colorId: string;
  x: number;
  y: number;
  roomId: string;
  diedAt: number;
  reported: boolean;
  isViperDissolving: boolean;
  dissolveRemaining: number;
}

export interface RemoteMeetingPayload {
  callerClubId: string;
  reason: 'BODY' | 'EMERGENCY';
  victimClubId: string | null;
  locationName: string;
  timeRemaining: number;
  totalDuration: number;
  messages: ChatMessage[];
  votes: Record<string, string | 'SKIP'>;
  voteWeights: Record<string, number>;
  judgeTargetId: string | null;
  resolved: boolean;
}

export interface RemoteMatchSnapshot {
  code: string;
  youId: string;
  phase: GamePhase;
  useColorSuit: boolean;
  yourRole: Role;
  yourSubRole: AnySubRole;
  yourGhostRole: GhostSubRole;
  yourTasks: AssignedTask[];
  yourKillCooldown: number;
  yourAbilityCooldown: number;
  yourVentTimeLeft: number;
  yourDisguiseTimeLeft: number;
  yourInvisibleTimeLeft: number;
  yourJudgeUsed: boolean;
  scientistBattery: number;
  globalCrewProgress: number;
  activeSabotage: SabotageKind;
  sabotageTimer: number;
  sabotageCooldown: number;
  sabotageFixesDone: string[];
  emergencyCooldown: number;
  emergencyUsesLeft: number;
  detectiveClues: string[];
  noiseAlerts: NoiseAlert[];
  players: RemotePlayerState[];
  deadBodies: RemoteDeadBodyState[];
  meeting: RemoteMeetingPayload | null;
  ejection: EjectionResult | null;
  lastKillEvent: {
    id: string;
    kind: KillAnimKind;
    killerId: string;
    killerClubId: string;
    killerColorId: string;
    victimId: string;
    victimClubId: string;
    victimColorId: string;
  } | null;
  winner: 'CREW' | 'IMPOSTOR' | null;
  winReason: string;
  expiresAt: number;
  serverNow: number;
}

export type ClientToServerMsg =
  | {
      type: 'create_room';
      nickname: string;
      clubId: string;
      colorId: string;
      useColorSuit: boolean;
      maxPlayers: number;
      maxHumans?: number;
      botCount?: number;
      impostorCount: number;
      humanImpostorCount?: number;
      botImpostorCount?: number;
      fillWithBots: boolean;
      isPublic?: boolean;
      region?: ServerRegionId;
    }
  | {
      type: 'join_room';
      code: string;
      nickname: string;
      clubId: string;
      colorId: string;
    }
  | {
      type: 'update_member';
      nickname?: string;
      clubId?: string;
      colorId?: string;
    }
  | {
      type: 'update_room_settings';
      maxPlayers?: number;
      maxHumans?: number;
      botCount?: number;
      impostorCount?: number;
      humanImpostorCount?: number;
      botImpostorCount?: number;
      fillWithBots?: boolean;
      useColorSuit?: boolean;
      isPublic?: boolean;
      region?: ServerRegionId;
    }
  | { type: 'leave_room' }
  | { type: 'close_room' }
  | { type: 'start_match' }
  | { type: 'cancel_start' }
  | { type: 'return_lobby' }
  | { type: 'skip_reveal' }
  | { type: 'move'; x: number; y: number; vx: number; vy: number; facing: 1 | -1; walkPhase: number }
  | { type: 'complete_task'; stationId: string }
  | { type: 'kill'; targetId: string; killAnim?: KillAnimPreference }
  | { type: 'vent' }
  | { type: 'jump_vent'; ventId: string }
  | { type: 'sabotage'; kind: Exclude<SabotageKind, null> }
  | { type: 'fix_sabotage'; fixId: string }
  | { type: 'report'; bodyId: string }
  | { type: 'emergency' }
  | { type: 'ability'; kind: string; targetId?: string }
  | { type: 'meeting_chat'; text: string }
  | { type: 'meeting_vote'; targetId: string | 'SKIP'; useJudgeVerdict?: boolean };

export type ServerToClientMsg =
  | { type: 'error'; message: string }
  | { type: 'room_closed'; reason: string }
  | { type: 'room_state'; room: RoomStatePayload }
  | { type: 'match_state'; snapshot: RemoteMatchSnapshot }
  | { type: 'returned_to_lobby'; room: RoomStatePayload };
