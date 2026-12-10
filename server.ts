import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { CLUBS, CLUB_BY_ID } from './src/data/clubs.ts';
import { AMONG_COLORS, COLOR_BY_ID } from './src/data/colors.ts';
import {
  EMERGENCY_BUTTON,
  PLAYER_RADIUS,
  ROOMS,
  SABOTAGE_FIX_POINTS,
  TASK_STATIONS,
  VENTS,
  findWaypointPath,
  getRoomAt,
  getRoomNameAt,
  isCircleWalkable,
} from './src/game/mapData.ts';
import type {
  AnySubRole,
  AssignedTask,
  ChatMessage,
  CrewSubRole,
  EjectionResult,
  GamePhase,
  GhostSubRole,
  ImpostorSubRole,
  KillAnimKind,
  KillAnimPreference,
  NoiseAlert,
  Role,
  SabotageKind,
} from './src/game/types.ts';
import type {
  ClientToServerMsg,
  LobbyMember,
  RemoteDeadBodyState,
  RemoteMatchSnapshot,
  RemoteMeetingPayload,
  RoomPublicSummary,
  RoomStatePayload,
  ServerToClientMsg,
} from './src/multiplayer/protocol.ts';
import { isValidServerRegion, type ServerRegionId } from './src/multiplayer/regions.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CREW_SUBROLES: CrewSubRole[] = [
  'ENGINEER',
  'SCIENTIST',
  'TRACKER',
  'NOISETRACKER',
  'DETECTIVE',
  'JUDGE',
];
const IMP_SUBROLES: ImpostorSubRole[] = ['SHAPESHIFTER', 'PHANTOM', 'VIPER'];

interface ServerPlayer {
  id: string;
  ws: WebSocket | null;
  nickname: string;
  clubId: string;
  colorId: string;
  isBot: boolean;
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
  abilityCooldown: number;
  disguiseClubId: string | null;
  disguiseColorId: string | null;
  disguiseTimer: number;
  invisibleTimer: number;
  shieldTimer: number;
  trackedTimer: number;
  influenceBuffTimer: number;
  judgeUsed: boolean;
  scientistBattery: number;
  tasks: AssignedTask[];
  detectiveClues: string[];
  // Bot AI
  aiWaypoints: Array<{ x: number; y: number }>;
  aiWaitTimer: number;
  aiState: 'PATROL' | 'TASKING' | 'FIXING_SABOTAGE';
  sawKill: string[];
  sawVenting: string[];
  sawNearBody: Record<string, string>;
}

interface ServerDeadBody extends RemoteDeadBodyState {}

interface ServerMatch {
  phase: GamePhase;
  roleRevealTimer: number;
  ejectionTimer: number;
  globalTime: number;
  players: ServerPlayer[];
  deadBodies: ServerDeadBody[];
  noiseAlerts: NoiseAlert[];
  botTaskProgress: number;
  botTotalTasks: number;
  activeSabotage: SabotageKind;
  sabotageTimer: number;
  sabotageCooldown: number;
  sabotageFixesDone: string[];
  emergencyCooldown: number;
  emergencyUsesLeft: number;
  meeting: RemoteMeetingPayload | null;
  meetingBotChatQueue: Array<{ botId: string; text: string; triggerAt: number; posted: boolean }>;
  meetingBotVoteAt: Record<string, number>;
  meetingElapsed: number;
  ejection: EjectionResult | null;
  lastKillEvent: RemoteMatchSnapshot['lastKillEvent'];
  lastKillClearTimer: number;
  winner: 'CREW' | 'IMPOSTOR' | null;
  winReason: string;
}

interface RoomInstance {
  code: string;
  hostId: string;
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
  createdAt: number;
  expiresAt: number;
  members: Array<LobbyMember & { ws: WebSocket }>;
  match: ServerMatch | null;
}

const ONE_HOUR_MS = 60 * 60 * 1000;
const rooms = new Map<string, RoomInstance>();
const closedRoomCodes = new Map<string, number>();
const clientRoomMap = new Map<WebSocket, { roomCode: string; playerId: string }>();

function purgeExpiredClosedRooms() {
  const now = Date.now();
  for (const [code, until] of closedRoomCodes.entries()) {
    if (until <= now) {
      closedRoomCodes.delete(code);
    }
  }
}

function generateCode(): string {
  purgeExpiredClosedRooms();
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) || closedRoomCodes.has(code) ? generateCode() : code;
}

function closeRoomForOneHour(room: RoomInstance, reason: string) {
  for (const m of room.members) {
    clientRoomMap.delete(m.ws);
    sendMsg(m.ws, { type: 'room_closed', reason });
  }
  room.members = [];
  closedRoomCodes.set(room.code, Date.now() + ONE_HOUR_MS);
  rooms.delete(room.code);
}

function sendMsg(ws: WebSocket | null, payload: ServerToClientMsg) {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  ws.send(JSON.stringify(payload));
}

function broadcastRoomState(room: RoomInstance) {
  const serverNow = Date.now();
  for (const m of room.members) {
    const payload: RoomStatePayload = {
      code: room.code,
      hostId: room.hostId,
      youId: m.id,
      maxPlayers: room.maxPlayers,
      maxHumans: room.maxHumans,
      botCount: room.botCount,
      impostorCount: room.impostorCount,
      humanImpostorCount: room.humanImpostorCount,
      botImpostorCount: room.botImpostorCount,
      fillWithBots: room.fillWithBots,
      useColorSuit: room.useColorSuit,
      isPublic: room.isPublic,
      region: room.region,
      startCountdown: room.startCountdown !== null ? Math.ceil(room.startCountdown) : null,
      inGame: Boolean(room.match),
      expiresAt: room.expiresAt,
      serverNow,
      members: room.members.map(({ ws: _ws, ...rest }) => rest),
    };
    sendMsg(m.ws, { type: 'room_state', room: payload });
  }
}

function buildSnapshotForPlayer(room: RoomInstance, match: ServerMatch, viewer: ServerPlayer): RemoteMatchSnapshot {
  const isViewerImp = viewer.role === 'IMPOSTOR';
  const revealAll = match.phase === 'GAME_OVER';

  let humanDone = 0;
  let humanTotal = 0;
  for (const p of match.players) {
    if (!p.isBot && p.role === 'CREWMATE') {
      humanTotal += p.tasks.length;
      humanDone += p.tasks.filter((t) => t.completed).length;
    }
  }
  const totalNeeded = Math.max(1, humanTotal + match.botTotalTasks);
  const totalDone = humanDone + match.botTaskProgress;

  return {
    code: room.code,
    youId: viewer.id,
    phase: match.phase,
    useColorSuit: room.useColorSuit,
    yourRole: viewer.role,
    yourSubRole: viewer.subRole,
    yourGhostRole: viewer.ghostRole,
    yourTasks: viewer.tasks.map((t) => ({ ...t })),
    yourKillCooldown: Math.ceil(viewer.killCooldown),
    yourAbilityCooldown: Math.ceil(viewer.abilityCooldown),
    yourVentTimeLeft: Math.ceil(viewer.ventTimer),
    yourDisguiseTimeLeft: Math.ceil(viewer.disguiseTimer),
    yourInvisibleTimeLeft: Math.ceil(viewer.invisibleTimer),
    yourJudgeUsed: viewer.judgeUsed,
    scientistBattery: Math.ceil(viewer.scientistBattery),
    globalCrewProgress: match.activeSabotage === 'COMMS' ? 0 : Math.min(1, totalDone / totalNeeded),
    activeSabotage: match.activeSabotage,
    sabotageTimer: Math.ceil(match.sabotageTimer),
    sabotageCooldown: Math.ceil(match.sabotageCooldown),
    sabotageFixesDone: [...match.sabotageFixesDone],
    emergencyCooldown: Math.ceil(match.emergencyCooldown),
    emergencyUsesLeft: match.emergencyUsesLeft,
    detectiveClues: [...viewer.detectiveClues],
    noiseAlerts: match.noiseAlerts.map((n) => ({ ...n })),
    players: match.players.map((p) => {
      const canSeeRole =
        revealAll || p.id === viewer.id || (isViewerImp && p.role === 'IMPOSTOR');
      return {
        id: p.id,
        nickname: p.nickname,
        clubId: p.clubId,
        colorId: p.colorId,
        isBot: p.isBot,
        alive: p.alive,
        x: p.x,
        y: p.y,
        vx: p.vx,
        vy: p.vy,
        facing: p.facing,
        walkPhase: p.walkPhase,
        inVentId: p.inVentId,
        disguiseClubId: p.disguiseClubId,
        disguiseColorId: p.disguiseColorId,
        invisible: p.invisibleTimer > 0,
        shielded: p.shieldTimer > 0,
        tracked: p.trackedTimer > 0,
        influenceBuffed: p.influenceBuffTimer > 0,
        ...(canSeeRole ? { role: p.role, subRole: p.subRole, ghostRole: p.ghostRole } : {}),
      };
    }),
    deadBodies: match.deadBodies.map((b) => ({ ...b })),
    meeting: match.meeting
      ? {
          ...match.meeting,
          messages: [...match.meeting.messages],
          votes: { ...match.meeting.votes },
          voteWeights: { ...match.meeting.voteWeights },
        }
      : null,
    ejection: match.ejection,
    lastKillEvent: match.lastKillEvent,
    winner: match.winner,
    winReason: match.winReason,
    expiresAt: room.expiresAt,
    serverNow: Date.now(),
  };
}

function broadcastMatchState(room: RoomInstance) {
  if (!room.match) return;
  for (const m of room.members) {
    const viewer = room.match.players.find((p) => p.id === m.id);
    if (!viewer) continue;
    sendMsg(m.ws, {
      type: 'match_state',
      snapshot: buildSnapshotForPlayer(room, room.match, viewer),
    });
  }
}

function startMatchInRoom(room: RoomInstance) {
  room.startCountdown = null;
  // Lock/set 1-hour duration for this active multiplayer match room
  room.expiresAt = Date.now() + ONE_HOUR_MS;

  const humanMembers = room.members.slice(0, room.maxHumans);
  const humanCount = humanMembers.length;
  const targetTotal = room.fillWithBots
    ? Math.min(20, Math.max(2, room.maxHumans + room.botCount, humanCount + room.botCount))
    : Math.min(20, Math.max(2, humanCount + room.botCount));

  const usedClubIds = new Set(humanMembers.map((m) => m.clubId));
  const freeClubs = CLUBS.filter((c) => !usedClubIds.has(c.id)).sort(() => Math.random() - 0.5);

  const usedColorIds = new Set(humanMembers.map((m) => m.colorId));
  const freeColors = AMONG_COLORS.filter((c) => !usedColorIds.has(c.id)).sort(() => Math.random() - 0.5);

  const slots: Array<{
    id: string;
    ws: WebSocket | null;
    nickname: string;
    clubId: string;
    colorId: string;
    isBot: boolean;
  }> = humanMembers.map((m) => ({
    id: m.id,
    ws: m.ws,
    nickname: m.nickname,
    clubId: m.clubId,
    colorId: m.colorId,
    isBot: false,
  }));

  while (slots.length < targetTotal) {
    const club = freeClubs.shift() || CLUBS[slots.length % CLUBS.length];
    const color = freeColors.shift() || AMONG_COLORS[slots.length % AMONG_COLORS.length];
    slots.push({
      id: `bot_${club.id}_${slots.length}`,
      ws: null,
      nickname: `${club.name} (Bot)`,
      clubId: club.id,
      colorId: color.id,
      isBot: true,
    });
  }

  const totalPlayers = slots.length;
  const maxAllowedImps = Math.max(1, Math.floor((totalPlayers - 1) / 3));
  const desiredTotalImps = Math.min(room.humanImpostorCount + room.botImpostorCount, maxAllowedImps);
  const roles: Role[] = Array(totalPlayers).fill('CREWMATE');

  const humanIndices = Array.from({ length: humanCount }, (_, i) => i).sort(() => Math.random() - 0.5);
  const botIndices = Array.from({ length: totalPlayers - humanCount }, (_, i) => humanCount + i).sort(
    () => Math.random() - 0.5
  );

  // Assign human impostors (default 3 out of 15 humans)
  let targetHumanImps = 0;
  if (humanCount >= 4) {
    targetHumanImps = Math.min(room.humanImpostorCount, humanCount - 1, desiredTotalImps);
  } else if (humanCount >= 2) {
    targetHumanImps = Math.min(room.humanImpostorCount, 1, desiredTotalImps);
  } else if (humanCount === 1 && room.humanImpostorCount > 0 && Math.random() < 0.5) {
    targetHumanImps = 1;
  }

  let assignedHumanImps = 0;
  for (let i = 0; i < targetHumanImps && i < humanIndices.length; i++) {
    roles[humanIndices[i]] = 'IMPOSTOR';
    assignedHumanImps++;
  }

  // Assign bot impostors (default 1 out of 5 bots, plus remainder if fewer humans joined)
  const neededBotImps = Math.min(
    botIndices.length,
    Math.max(room.botImpostorCount, desiredTotalImps - assignedHumanImps)
  );
  for (let i = 0; i < neededBotImps; i++) {
    roles[botIndices[i]] = 'IMPOSTOR';
  }

  const shuffledCrewSub = [...CREW_SUBROLES].sort(() => Math.random() - 0.5);
  const shuffledImpSub = [...IMP_SUBROLES].sort(() => Math.random() - 0.5);

  const players: ServerPlayer[] = slots.map((slot, idx) => {
    const angle = (idx / totalPlayers) * Math.PI * 2;
    const rx = EMERGENCY_BUTTON.x + Math.cos(angle) * 94;
    const ry = EMERGENCY_BUTTON.y + Math.sin(angle) * 86;
    const role = roles[idx];
    const subRole: AnySubRole =
      role === 'IMPOSTOR'
        ? shuffledImpSub.shift() || IMP_SUBROLES[idx % IMP_SUBROLES.length]
        : shuffledCrewSub.shift() || 'CREWMATE';
    const ghostRole: GhostSubRole =
      role === 'CREWMATE' ? (idx % 2 === 0 ? 'GUARDIAN_ANGEL' : 'INFLUENCE') : 'NONE';
    const tasks =
      role === 'CREWMATE'
        ? [...TASK_STATIONS]
            .sort(() => Math.random() - 0.5)
            .slice(0, 5)
            .map((st) => ({
              stationId: st.id,
              kind: st.kind,
              label: st.label,
              roomId: st.roomId,
              completed: false,
            }))
        : [];

    return {
      id: slot.id,
      ws: slot.ws,
      nickname: slot.nickname,
      clubId: slot.clubId,
      colorId: slot.colorId,
      isBot: slot.isBot,
      role,
      subRole,
      ghostRole,
      alive: true,
      x: rx,
      y: ry,
      vx: 0,
      vy: 0,
      facing: rx < EMERGENCY_BUTTON.x ? 1 : -1,
      walkPhase: 0,
      inVentId: null,
      ventTimer: 0,
      killCooldown: role === 'IMPOSTOR' ? 12 : 0,
      abilityCooldown: 8,
      disguiseClubId: null,
      disguiseColorId: null,
      disguiseTimer: 0,
      invisibleTimer: 0,
      shieldTimer: 0,
      trackedTimer: 0,
      influenceBuffTimer: 0,
      judgeUsed: false,
      scientistBattery: 15,
      tasks,
      detectiveClues: [],
      aiWaypoints: [],
      aiWaitTimer: 0.6 + Math.random() * 1.5,
      aiState: 'PATROL',
      sawKill: [],
      sawVenting: [],
      sawNearBody: {},
    };
  });

  const crewBotCount = players.filter((p) => p.isBot && p.role === 'CREWMATE').length;
  room.match = {
    phase: 'ROLE_REVEAL',
    roleRevealTimer: 3.2,
    ejectionTimer: 0,
    globalTime: 0,
    players,
    deadBodies: [],
    noiseAlerts: [],
    botTaskProgress: 0,
    botTotalTasks: crewBotCount * 4,
    activeSabotage: null,
    sabotageTimer: 0,
    sabotageCooldown: 14,
    sabotageFixesDone: [],
    emergencyCooldown: 18,
    emergencyUsesLeft: 2,
    meeting: null,
    meetingBotChatQueue: [],
    meetingBotVoteAt: {},
    meetingElapsed: 0,
    ejection: null,
    lastKillEvent: null,
    lastKillClearTimer: 0,
    winner: null,
    winReason: '',
  };

  broadcastRoomState(room);
  broadcastMatchState(room);
}

function checkServerWinConditions(match: ServerMatch): boolean {
  if (match.phase === 'GAME_OVER') return true;
  const aliveCrew = match.players.filter((p) => p.alive && p.role === 'CREWMATE').length;
  const aliveImps = match.players.filter((p) => p.alive && p.role === 'IMPOSTOR').length;

  if (aliveImps === 0) {
    match.phase = 'GAME_OVER';
    match.winner = 'CREW';
    match.winReason = 'Todos os Impostores foram ejetados de The Skeld!';
    return true;
  }
  if (aliveImps >= aliveCrew) {
    match.phase = 'GAME_OVER';
    match.winner = 'IMPOSTOR';
    match.winReason = 'Os Impostores tomaram o controle da nave!';
    return true;
  }

  let humanDone = 0;
  let humanTotal = 0;
  for (const p of match.players) {
    if (!p.isBot && p.role === 'CREWMATE') {
      humanTotal += p.tasks.length;
      humanDone += p.tasks.filter((t) => t.completed).length;
    }
  }
  const totalNeeded = humanTotal + match.botTotalTasks;
  const totalDone = humanDone + match.botTaskProgress;
  if (totalNeeded > 0 && totalDone >= totalNeeded) {
    match.phase = 'GAME_OVER';
    match.winner = 'CREW';
    match.winReason = 'Todas as tasks de The Skeld foram concluídas!';
    return true;
  }
  return false;
}

function triggerServerMeeting(
  match: ServerMatch,
  caller: ServerPlayer,
  reason: 'BODY' | 'EMERGENCY',
  body: ServerDeadBody | null
) {
  if (match.phase !== 'PLAYING') return;
  if (reason === 'EMERGENCY') {
    match.emergencyUsesLeft = Math.max(0, match.emergencyUsesLeft - 1);
    match.emergencyCooldown = 18;
  }
  if (body) body.reported = true;

  const alive = match.players.filter((p) => p.alive);
  alive.forEach((p, idx) => {
    const angle = (idx / alive.length) * Math.PI * 2;
    p.x = EMERGENCY_BUTTON.x + Math.cos(angle) * 94;
    p.y = EMERGENCY_BUTTON.y + Math.sin(angle) * 86;
    p.vx = 0;
    p.vy = 0;
    p.inVentId = null;
    p.ventTimer = 0;
    p.disguiseClubId = null;
    p.disguiseColorId = null;
    p.disguiseTimer = 0;
    p.invisibleTimer = 0;
    p.aiWaypoints = [];
    if (p.role === 'IMPOSTOR') p.killCooldown = Math.max(p.killCooldown, 12);
  });

  match.deadBodies = [];
  match.noiseAlerts = [];
  match.lastKillEvent = null;
  match.lastKillClearTimer = 0;
  if (match.activeSabotage === 'REACTOR' || match.activeSabotage === 'O2') {
    match.activeSabotage = null;
    match.sabotageTimer = 0;
    match.sabotageFixesDone = [];
  }

  const callerClub = CLUB_BY_ID[caller.clubId] || CLUBS[0];
  const victimClub = body ? CLUB_BY_ID[body.clubId] || null : null;
  const locName = body ? getRoomNameAt(body.x, body.y) : 'Cafeteria';

  const initialMsg: ChatMessage = {
    id: `sys_${Date.now()}`,
    senderId: 'system',
    senderClub: null,
    text:
      reason === 'BODY' && victimClub
        ? `${callerClub.name} encontrou o corpo de ${victimClub.name} em ${locName}!`
        : `${callerClub.name} apertou o Botão de Emergência na Cafeteria!`,
    timestamp: Date.now(),
  };

  match.meeting = {
    callerClubId: caller.clubId,
    reason,
    victimClubId: body ? body.clubId : null,
    locationName: locName,
    timeRemaining: 42,
    totalDuration: 42,
    messages: [initialMsg],
    votes: {},
    voteWeights: {},
    judgeTargetId: null,
    resolved: false,
  };
  match.meetingElapsed = 0;
  match.meetingBotChatQueue = [];
  match.meetingBotVoteAt = {};

  const aliveBots = alive.filter((p) => p.isBot);
  aliveBots.forEach((bot, idx) => {
    match.meetingBotVoteAt[bot.id] = 6 + idx * 1.0;
    if (idx < 5) {
      let text = '';
      if (bot.sawKill.length > 0) {
        const sus = alive.find((p) => p.id === bot.sawKill[0]);
        if (sus) text = `VI AO VIVO! ${CLUB_BY_ID[sus.clubId]?.name || sus.nickname} eliminou na minha frente!`;
      } else if (bot.sawVenting.length > 0) {
        const sus = alive.find((p) => p.id === bot.sawVenting[0]);
        if (sus) text = `${CLUB_BY_ID[sus.clubId]?.name || sus.nickname} usou um duto agora mesmo!`;
      } else if (Object.keys(bot.sawNearBody).length > 0) {
        const [susId, rm] = Object.entries(bot.sawNearBody)[0];
        const sus = alive.find((p) => p.id === susId);
        if (sus) text = `${CLUB_BY_ID[sus.clubId]?.name || sus.nickname} estava perto de ${rm}!`;
      } else {
        const rName = ROOMS[Math.floor(Math.random() * ROOMS.length)].name;
        text =
          bot.role === 'IMPOSTOR'
            ? `Eu estava fazendo task em ${rName}, confia!`
            : `Estava em ${rName}. Alguém viu algo suspeito?`;
      }
      match.meetingBotChatQueue.push({
        botId: bot.id,
        text,
        triggerAt: 1.5 + idx * 2.0,
        posted: false,
      });
    }
  });

  match.phase = 'MEETING';
}

function executeServerKill(
  match: ServerMatch,
  killer: ServerPlayer,
  victim: ServerPlayer,
  killAnimPref?: KillAnimPreference
) {
  if (victim.shieldTimer > 0) {
    victim.shieldTimer = 0;
    killer.killCooldown = 10;
    return;
  }
  victim.alive = false;
  victim.inVentId = null;
  killer.killCooldown = 16;
  killer.invisibleTimer = 0;
  killer.x = victim.x + (killer.x < victim.x ? -16 : 16);
  killer.y = victim.y;

  const isViper = killer.subRole === 'VIPER';
  const standardKills: KillAnimKind[] = ['ARMA', 'FACA', 'LINGUA', 'AMASSAR'];
  const kind: KillAnimKind =
    killAnimPref && killAnimPref !== 'RANDOM'
      ? killAnimPref
      : isViper
      ? 'VIBORA'
      : standardKills[Math.floor(Math.random() * standardKills.length)];

  match.lastKillEvent = {
    id: `kill_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    kind,
    killerId: killer.id,
    killerClubId: killer.disguiseClubId || killer.clubId,
    killerColorId: killer.disguiseColorId || killer.colorId,
    victimId: victim.id,
    victimClubId: victim.clubId,
    victimColorId: victim.colorId,
  };
  match.lastKillClearTimer = 2.8;

  match.deadBodies.push({
    id: `body_${victim.id}_${Date.now()}`,
    victimId: victim.id,
    clubId: victim.clubId,
    colorId: victim.colorId,
    x: victim.x,
    y: victim.y,
    roomId: getRoomAt(victim.x, victim.y)?.id || 'corredor',
    diedAt: match.globalTime,
    reported: false,
    isViperDissolving: isViper,
    dissolveRemaining: isViper ? 11 : 999,
  });

  if (victim.subRole === 'NOISETRACKER') {
    match.noiseAlerts.push({
      id: `noise_${Date.now()}`,
      x: victim.x,
      y: victim.y,
      roomName: getRoomNameAt(victim.x, victim.y),
      clubName: CLUB_BY_ID[victim.clubId]?.name || victim.nickname,
      timer: 10,
    });
  }

  const apparentKillerId = killer.disguiseClubId
    ? match.players.find((p) => p.clubId === killer.disguiseClubId)?.id || killer.id
    : killer.id;

  for (const w of match.players) {
    if (!w.alive || !w.isBot || w.id === killer.id || w.id === victim.id) continue;
    const dist = Math.hypot(w.x - victim.x, w.y - victim.y);
    if (dist < 320 && Math.random() < 0.78) {
      w.sawKill.push(apparentKillerId);
    } else if (dist < 480) {
      w.sawNearBody[apparentKillerId] = getRoomNameAt(victim.x, victim.y);
    }
  }

  checkServerWinConditions(match);
}

function resolveServerMeeting(match: ServerMatch) {
  if (!match.meeting || match.meeting.resolved) return;
  match.meeting.resolved = true;

  const tally: Record<string, number> = { SKIP: 0 };
  for (const [voterId, choice] of Object.entries(match.meeting.votes)) {
    const w = match.meeting.voteWeights[voterId] || 1;
    tally[choice] = (tally[choice] || 0) + w;
  }

  let topId: string | 'SKIP' = 'SKIP';
  let topCount = 0;
  let tie = false;
  for (const [id, count] of Object.entries(tally)) {
    if (count > topCount) {
      topCount = count;
      topId = id;
      tie = false;
    } else if (count === topCount && count > 0) {
      tie = true;
    }
  }

  let ejected: ServerPlayer | null = null;
  let reasonText = 'Ninguém foi ejetado (Empate na votação).';
  if (!tie && topId !== 'SKIP' && topCount > 0) {
    ejected = match.players.find((p) => p.id === topId) || null;
    if (ejected) {
      ejected.alive = false;
      const cName = CLUB_BY_ID[ejected.clubId]?.name || ejected.nickname;
      reasonText =
        ejected.role === 'IMPOSTOR'
          ? `${cName} ERA o Impostor (${ejected.subRole})!`
          : `${cName} NÃO era o Impostor.`;
    }
  } else if (!tie && (topId === 'SKIP' || topCount === 0)) {
    reasonText = 'Ninguém foi ejetado (Pularam o voto).';
  }

  for (const p of match.players) {
    p.sawNearBody = {};
    p.sawVenting = [];
    p.sawKill = [];
  }

  const remainingImps = match.players.filter((p) => p.alive && p.role === 'IMPOSTOR').length;
  match.ejection = {
    ejectedClub: ejected ? CLUB_BY_ID[ejected.clubId] || null : null,
    wasImpostor: ejected ? ejected.role === 'IMPOSTOR' : false,
    reasonText,
    remainingImpostors: remainingImps,
  };
  match.phase = 'EJECTION';
  match.ejectionTimer = 3.4;
}

function tickMatch(room: RoomInstance, dt: number) {
  const match = room.match;
  if (!match) return;
  match.globalTime += dt;

  if (match.phase === 'ROLE_REVEAL') {
    match.roleRevealTimer -= dt;
    if (match.roleRevealTimer <= 0) {
      match.phase = 'PLAYING';
    }
    return;
  }

  if (match.phase === 'MEETING' && match.meeting) {
    match.meetingElapsed += dt;
    match.meeting.timeRemaining = Math.max(0, match.meeting.timeRemaining - dt);

    for (const item of match.meetingBotChatQueue) {
      if (!item.posted && match.meetingElapsed >= item.triggerAt) {
        item.posted = true;
        const bot = match.players.find((p) => p.id === item.botId);
        if (bot) {
          match.meeting.messages.push({
            id: `chat_${bot.id}_${Date.now()}`,
            senderId: bot.id,
            senderClub: CLUB_BY_ID[bot.clubId] || null,
            text: item.text,
            timestamp: Date.now(),
          });
        }
      }
    }

    const alive = match.players.filter((p) => p.alive);
    for (const bot of alive.filter((p) => p.isBot)) {
      const vt = match.meetingBotVoteAt[bot.id] ?? 8;
      if (!(bot.id in match.meeting.votes) && match.meetingElapsed >= vt) {
        let target: string | 'SKIP' = 'SKIP';
        if (bot.role === 'CREWMATE') {
          const ks = bot.sawKill.find((id) => alive.some((p) => p.id === id));
          const vs = bot.sawVenting.find((id) => alive.some((p) => p.id === id));
          const ns = Object.keys(bot.sawNearBody).find((id) => alive.some((p) => p.id === id));
          if (ks) target = ks;
          else if (vs && Math.random() < 0.65) target = vs;
          else if (ns && Math.random() < 0.65) target = ns;
        } else {
          const crew = alive.filter((p) => p.role === 'CREWMATE');
          if (crew.length > 0 && Math.random() < 0.7) {
            target = crew[Math.floor(Math.random() * crew.length)].id;
          }
        }
        match.meeting.votes[bot.id] = target;
        match.meeting.voteWeights[bot.id] = 1;
      }
    }

    const votesCast = Object.keys(match.meeting.votes).filter((k) => k !== 'ghost_influence').length;
    if (votesCast >= alive.length || match.meeting.timeRemaining <= 0) {
      resolveServerMeeting(match);
    }
    return;
  }

  if (match.phase === 'EJECTION') {
    match.ejectionTimer -= dt;
    if (match.ejectionTimer <= 0) {
      match.ejection = null;
      match.meeting = null;
      if (!checkServerWinConditions(match)) {
        match.phase = 'PLAYING';
      }
    }
    return;
  }

  if (match.phase !== 'PLAYING') return;

  if (match.lastKillClearTimer > 0) {
    match.lastKillClearTimer -= dt;
    if (match.lastKillClearTimer <= 0) {
      match.lastKillClearTimer = 0;
      match.lastKillEvent = null;
    }
  }

  if (match.emergencyCooldown > 0) match.emergencyCooldown = Math.max(0, match.emergencyCooldown - dt);
  if (match.sabotageCooldown > 0) match.sabotageCooldown = Math.max(0, match.sabotageCooldown - dt);

  if (match.activeSabotage === 'REACTOR' || match.activeSabotage === 'O2') {
    match.sabotageTimer -= dt;
    if (match.sabotageTimer <= 0) {
      match.phase = 'GAME_OVER';
      match.winner = 'IMPOSTOR';
      match.winReason =
        match.activeSabotage === 'REACTOR'
          ? 'O Reator explodiu! Os Impostores sabotaram a nave!'
          : 'Acabou o Oxigênio em The Skeld!';
      return;
    }
  }

  for (let i = match.deadBodies.length - 1; i >= 0; i--) {
    const b = match.deadBodies[i];
    if (!b.reported && b.isViperDissolving) {
      b.dissolveRemaining -= dt;
      if (b.dissolveRemaining <= 0) match.deadBodies.splice(i, 1);
    }
  }

  for (let i = match.noiseAlerts.length - 1; i >= 0; i--) {
    match.noiseAlerts[i].timer -= dt;
    if (match.noiseAlerts[i].timer <= 0) match.noiseAlerts.splice(i, 1);
  }

  for (const p of match.players) {
    if (p.killCooldown > 0) p.killCooldown = Math.max(0, p.killCooldown - dt);
    if (p.abilityCooldown > 0) p.abilityCooldown = Math.max(0, p.abilityCooldown - dt);
    if (p.disguiseTimer > 0) {
      p.disguiseTimer -= dt;
      if (p.disguiseTimer <= 0) {
        p.disguiseClubId = null;
        p.disguiseColorId = null;
        p.disguiseTimer = 0;
      }
    }
    if (p.invisibleTimer > 0) p.invisibleTimer = Math.max(0, p.invisibleTimer - dt);
    if (p.shieldTimer > 0) p.shieldTimer = Math.max(0, p.shieldTimer - dt);
    if (p.trackedTimer > 0) p.trackedTimer = Math.max(0, p.trackedTimer - dt);
    if (p.influenceBuffTimer > 0) p.influenceBuffTimer = Math.max(0, p.influenceBuffTimer - dt);
    if (p.inVentId && p.subRole === 'ENGINEER') {
      p.ventTimer -= dt;
      if (p.ventTimer <= 0) {
        p.inVentId = null;
        p.ventTimer = 0;
        p.abilityCooldown = 16;
      }
    }
    p.scientistBattery = Math.min(15, p.scientistBattery + dt * 0.25);
  }

  // Bot AI tick
  for (const bot of match.players) {
    if (!bot.isBot) continue;
    if (!bot.alive) {
      bot.walkPhase += dt * 4;
      if (bot.aiWaypoints.length === 0) {
        const r = ROOMS[Math.floor(Math.random() * ROOMS.length)];
        bot.aiWaypoints = [{ x: r.x + r.w / 2, y: r.y + r.h / 2 }];
      }
      const wp = bot.aiWaypoints[0];
      const dx = wp.x - bot.x;
      const dy = wp.y - bot.y;
      const d = Math.hypot(dx, dy);
      if (d < 20) bot.aiWaypoints.shift();
      else {
        bot.x += (dx / d) * 120 * dt;
        bot.y += (dy / d) * 120 * dt;
        bot.facing = dx < 0 ? -1 : 1;
      }
      continue;
    }

    if (bot.role === 'CREWMATE') {
      const seen = match.deadBodies.find((b) => !b.reported && Math.hypot(b.x - bot.x, b.y - bot.y) < 190);
      if (seen && Math.random() < 0.06) {
        triggerServerMeeting(match, bot, 'BODY', seen);
        return;
      }
    }

    if (bot.role === 'IMPOSTOR' && bot.killCooldown <= 0) {
      const target = match.players.find(
        (t) =>
          t.alive &&
          t.role === 'CREWMATE' &&
          Math.hypot(t.x - bot.x, t.y - bot.y) < 90 &&
          match.players.filter(
            (w) => w.alive && w.id !== bot.id && w.id !== t.id && w.role === 'CREWMATE' && Math.hypot(w.x - t.x, w.y - t.y) < 280
          ).length === 0
      );
      if (target) {
        executeServerKill(match, bot, target);
        if (checkServerWinConditions(match)) return;
      }
    }

    if (bot.aiWaitTimer > 0) {
      bot.aiWaitTimer -= dt;
      bot.vx = 0;
      bot.vy = 0;
      if (bot.aiWaitTimer <= 0) {
        if (bot.aiState === 'TASKING' && bot.role === 'CREWMATE') {
          match.botTaskProgress = Math.min(match.botTotalTasks, match.botTaskProgress + 1);
          if (checkServerWinConditions(match)) return;
        }
        bot.aiState = 'PATROL';
        const st = TASK_STATIONS[Math.floor(Math.random() * TASK_STATIONS.length)];
        bot.aiWaypoints = findWaypointPath(bot.x, bot.y, st.x, st.y);
      }
      continue;
    }

    if (bot.aiWaypoints.length > 0) {
      const wp = bot.aiWaypoints[0];
      const dx = wp.x - bot.x;
      const dy = wp.y - bot.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 18) {
        bot.aiWaypoints.shift();
        if (bot.aiWaypoints.length === 0) {
          bot.aiState = 'TASKING';
          bot.aiWaitTimer = 2.0 + Math.random() * 2.0;
        }
      } else {
        const spd = bot.role === 'IMPOSTOR' ? 235 : 215;
        bot.vx = (dx / dist) * spd;
        bot.vy = (dy / dist) * spd;
        bot.facing = bot.vx < 0 ? -1 : 1;
        bot.walkPhase += dt * 12;
        const nx = bot.x + bot.vx * dt;
        const ny = bot.y + bot.vy * dt;
        if (isCircleWalkable(nx, bot.y, PLAYER_RADIUS * 0.8)) bot.x = nx;
        if (isCircleWalkable(bot.x, ny, PLAYER_RADIUS * 0.8)) bot.y = ny;
      }
    } else {
      bot.aiWaitTimer = 0.5;
    }
  }
}

function handleClientAction(ws: WebSocket, msg: ClientToServerMsg) {
  if (msg.type === 'create_room') {
    leaveCurrentRoom(ws);
    const code = generateCode();
    const playerId = `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const maxHumans = Math.min(20, Math.max(1, msg.maxHumans ?? 15));
    const botCount = Math.min(20 - maxHumans, Math.max(0, msg.botCount ?? 5));
    const humanImpostorCount = Math.min(4, Math.max(0, msg.humanImpostorCount ?? 3));
    const botImpostorCount = Math.min(4 - humanImpostorCount, Math.max(0, msg.botImpostorCount ?? 1));
    const maxPlayers = Math.min(20, Math.max(6, maxHumans + botCount));
    const impostorCount = Math.min(4, Math.max(1, humanImpostorCount + botImpostorCount));
    const now = Date.now();
    const room: RoomInstance = {
      code,
      hostId: playerId,
      maxPlayers,
      maxHumans,
      botCount,
      impostorCount,
      humanImpostorCount,
      botImpostorCount,
      fillWithBots: Boolean(msg.fillWithBots),
      useColorSuit: Boolean(msg.useColorSuit),
      isPublic: msg.isPublic !== false,
      region: isValidServerRegion(msg.region) ? msg.region : 'AMERICA_SUL',
      startCountdown: null,
      createdAt: now,
      expiresAt: now + ONE_HOUR_MS,
      members: [
        {
          id: playerId,
          ws,
          nickname: (msg.nickname || 'Jogador').slice(0, 18),
          clubId: CLUB_BY_ID[msg.clubId] ? msg.clubId : CLUBS[0].id,
          colorId: COLOR_BY_ID[msg.colorId] ? msg.colorId : AMONG_COLORS[0].id,
          isHost: true,
        },
      ],
      match: null,
    };
    rooms.set(code, room);
    clientRoomMap.set(ws, { roomCode: code, playerId });
    broadcastRoomState(room);
    return;
  }

  if (msg.type === 'join_room') {
    leaveCurrentRoom(ws);
    purgeExpiredClosedRooms();
    const code = (msg.code || '').trim().toUpperCase();
    if (closedRoomCodes.has(code)) {
      sendMsg(ws, { type: 'error', message: `A sala "${code}" foi fechada por 1 hora.` });
      return;
    }
    const room = rooms.get(code);
    if (!room) {
      sendMsg(ws, { type: 'error', message: `Sala "${code}" não encontrada.` });
      return;
    }
    if (Date.now() >= room.expiresAt) {
      closeRoomForOneHour(room, 'Esta sala expirou após 1 hora e foi fechada.');
      sendMsg(ws, { type: 'error', message: `A sala "${code}" fechou após 1 hora.` });
      return;
    }
    if (room.match) {
      sendMsg(ws, { type: 'error', message: 'A partida desta sala já começou — sala fechada.' });
      return;
    }
    if (room.members.length >= room.maxHumans) {
      sendMsg(ws, {
        type: 'error',
        message: `A sala atingiu o limite de ${room.maxHumans} jogadores humanos (${room.botCount} vagas reservadas para bots).`,
      });
      return;
    }
    const playerId = `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    room.members.push({
      id: playerId,
      ws,
      nickname: (msg.nickname || 'Jogador').slice(0, 18),
      clubId: CLUB_BY_ID[msg.clubId] ? msg.clubId : CLUBS[0].id,
      colorId: COLOR_BY_ID[msg.colorId] ? msg.colorId : AMONG_COLORS[0].id,
      isHost: false,
    });
    clientRoomMap.set(ws, { roomCode: code, playerId });
    broadcastRoomState(room);
    return;
  }

  const ref = clientRoomMap.get(ws);
  if (!ref) return;
  const room = rooms.get(ref.roomCode);
  if (!room) return;

  if (msg.type === 'leave_room') {
    leaveCurrentRoom(ws);
    return;
  }

  if (msg.type === 'close_room' && room.hostId === ref.playerId) {
    closeRoomForOneHour(room, 'O líder fechou a sala por 1 hora.');
    return;
  }

  if (msg.type === 'update_member' && !room.match) {
    const member = room.members.find((m) => m.id === ref.playerId);
    if (member) {
      if (msg.nickname) member.nickname = msg.nickname.slice(0, 18);
      if (msg.clubId && CLUB_BY_ID[msg.clubId]) member.clubId = msg.clubId;
      if (msg.colorId && COLOR_BY_ID[msg.colorId]) member.colorId = msg.colorId;
      broadcastRoomState(room);
    }
    return;
  }

  if (msg.type === 'update_room_settings' && !room.match && room.hostId === ref.playerId) {
    if (typeof msg.maxHumans === 'number') {
      room.maxHumans = Math.min(20, Math.max(1, msg.maxHumans));
    }
    if (typeof msg.botCount === 'number') {
      room.botCount = Math.min(20 - room.maxHumans, Math.max(0, msg.botCount));
    }
    if (typeof msg.humanImpostorCount === 'number') {
      room.humanImpostorCount = Math.min(4, Math.max(0, msg.humanImpostorCount));
    }
    if (typeof msg.botImpostorCount === 'number') {
      room.botImpostorCount = Math.min(4 - room.humanImpostorCount, Math.max(0, msg.botImpostorCount));
    }
    room.maxPlayers = Math.min(20, Math.max(6, room.maxHumans + room.botCount));
    room.impostorCount = Math.min(4, Math.max(1, room.humanImpostorCount + room.botImpostorCount));
    if (typeof msg.fillWithBots === 'boolean') room.fillWithBots = msg.fillWithBots;
    if (typeof msg.useColorSuit === 'boolean') room.useColorSuit = msg.useColorSuit;
    if (typeof msg.isPublic === 'boolean') room.isPublic = msg.isPublic;
    if (isValidServerRegion(msg.region)) room.region = msg.region;
    broadcastRoomState(room);
    return;
  }

  if (msg.type === 'start_match' && !room.match && room.hostId === ref.playerId) {
    if (!room.fillWithBots && room.botCount === 0 && room.members.length < 2) {
      sendMsg(ws, {
        type: 'error',
        message: 'Ative os Bots ou aguarde pelo menos 2 jogadores.',
      });
      return;
    }
    if (room.startCountdown === null) {
      room.startCountdown = 5.0;
      broadcastRoomState(room);
    }
    return;
  }

  if (msg.type === 'cancel_start' && !room.match && room.hostId === ref.playerId) {
    room.startCountdown = null;
    broadcastRoomState(room);
    return;
  }

  if (msg.type === 'return_lobby' && room.match && room.hostId === ref.playerId) {
    room.match = null;
    broadcastRoomState(room);
    return;
  }

  const match = room.match;
  if (!match) return;
  const actor = match.players.find((p) => p.id === ref.playerId);
  if (!actor) return;

  if (msg.type === 'skip_reveal' && match.phase === 'ROLE_REVEAL' && room.hostId === ref.playerId) {
    match.phase = 'PLAYING';
    broadcastMatchState(room);
    return;
  }

  if (msg.type === 'move' && match.phase === 'PLAYING' && !actor.inVentId) {
    if (!actor.alive || isCircleWalkable(msg.x, msg.y, PLAYER_RADIUS)) {
      actor.x = msg.x;
      actor.y = msg.y;
    }
    actor.vx = msg.vx;
    actor.vy = msg.vy;
    actor.facing = msg.facing;
    actor.walkPhase = msg.walkPhase;
    return;
  }

  if (msg.type === 'complete_task' && match.phase === 'PLAYING' && actor.role === 'CREWMATE') {
    const t = actor.tasks.find((item) => item.stationId === msg.stationId);
    if (t && !t.completed) {
      t.completed = true;
      actor.scientistBattery = Math.min(15, actor.scientistBattery + 5);
      checkServerWinConditions(match);
    }
    return;
  }

  if (msg.type === 'kill' && match.phase === 'PLAYING' && actor.alive && actor.role === 'IMPOSTOR') {
    if (actor.killCooldown > 0 || actor.inVentId) return;
    const target = match.players.find(
      (p) => p.id === msg.targetId && p.alive && p.role === 'CREWMATE' && !p.inVentId
    );
    if (target && Math.hypot(target.x - actor.x, target.y - actor.y) <= 130) {
      executeServerKill(match, actor, target, msg.killAnim);
    }
    return;
  }

  if (msg.type === 'vent' && match.phase === 'PLAYING' && actor.alive) {
    if (actor.role !== 'IMPOSTOR' && actor.subRole !== 'ENGINEER') return;
    if (actor.inVentId) {
      actor.inVentId = null;
      actor.ventTimer = 0;
      if (actor.subRole === 'ENGINEER') actor.abilityCooldown = 16;
      return;
    }
    if (actor.subRole === 'ENGINEER' && actor.abilityCooldown > 0) return;
    const vent = VENTS.find((v) => Math.hypot(v.x - actor.x, v.y - actor.y) <= 95);
    if (vent) {
      actor.inVentId = vent.id;
      actor.ventTimer = actor.subRole === 'ENGINEER' ? 12 : 999;
      actor.x = vent.x;
      actor.y = vent.y;
    }
    return;
  }

  if (msg.type === 'jump_vent' && match.phase === 'PLAYING' && actor.inVentId) {
    const cur = VENTS.find((v) => v.id === actor.inVentId);
    const dest = VENTS.find((v) => v.id === msg.ventId);
    if (cur && dest && cur.linkedIds.includes(dest.id)) {
      actor.inVentId = dest.id;
      actor.x = dest.x;
      actor.y = dest.y;
    }
    return;
  }

  if (msg.type === 'sabotage' && match.phase === 'PLAYING' && actor.role === 'IMPOSTOR') {
    if (match.activeSabotage || match.sabotageCooldown > 0) return;
    match.activeSabotage = msg.kind;
    match.sabotageCooldown = 24;
    match.sabotageFixesDone = [];
    match.sabotageTimer = msg.kind === 'REACTOR' || msg.kind === 'O2' ? 35 : 0;
    return;
  }

  if (msg.type === 'fix_sabotage' && match.phase === 'PLAYING' && actor.alive && match.activeSabotage) {
    const pt = SABOTAGE_FIX_POINTS.find((f) => f.id === msg.fixId && f.kind === match.activeSabotage);
    if (!pt) return;
    if (pt.kind === 'LIGHTS' || pt.kind === 'COMMS') {
      match.activeSabotage = null;
      match.sabotageTimer = 0;
    } else if (!match.sabotageFixesDone.includes(pt.id)) {
      match.sabotageFixesDone.push(pt.id);
      if (match.sabotageFixesDone.length >= 2) {
        match.activeSabotage = null;
        match.sabotageTimer = 0;
        match.sabotageFixesDone = [];
      }
    }
    return;
  }

  if (msg.type === 'report' && match.phase === 'PLAYING' && actor.alive && !actor.inVentId) {
    const body = match.deadBodies.find((b) => !b.reported && b.id === msg.bodyId);
    if (body) triggerServerMeeting(match, actor, 'BODY', body);
    return;
  }

  if (msg.type === 'emergency' && match.phase === 'PLAYING' && actor.alive) {
    if (!match.activeSabotage && match.emergencyCooldown <= 0 && match.emergencyUsesLeft > 0) {
      triggerServerMeeting(match, actor, 'EMERGENCY', null);
    }
    return;
  }

  if (msg.type === 'ability' && match.phase === 'PLAYING') {
    if (!actor.alive && actor.abilityCooldown <= 0 && msg.targetId) {
      const target = match.players.find((p) => p.id === msg.targetId && p.alive && p.role === 'CREWMATE');
      if (target) {
        if (actor.ghostRole === 'GUARDIAN_ANGEL') {
          target.shieldTimer = 10;
          actor.abilityCooldown = 22;
        } else if (actor.ghostRole === 'INFLUENCE') {
          target.influenceBuffTimer = 12;
          actor.abilityCooldown = 20;
        }
      }
    } else if (actor.alive) {
      if (actor.subRole === 'TRACKER' && actor.abilityCooldown <= 0 && msg.targetId) {
        const target = match.players.find((p) => p.id === msg.targetId && p.alive);
        if (target) {
          for (const p of match.players) p.trackedTimer = 0;
          target.trackedTimer = 22;
          actor.abilityCooldown = 24;
        }
      } else if (actor.subRole === 'DETECTIVE' && msg.targetId) {
        const body = match.deadBodies.find((b) => b.id === msg.targetId);
        if (body) {
          const sec = Math.max(1, Math.round(match.globalTime - body.diedAt));
          const rm = getRoomNameAt(body.x, body.y);
          const vName = CLUB_BY_ID[body.clubId]?.name || 'Vítima';
          actor.detectiveClues.unshift(
            body.isViperDissolving
              ? `Pista (${rm}): ${vName} morreu há ~${sec}s com ÁCIDO DE VIPER!`
              : `Pista (${rm}): ${vName} foi eliminado há ~${sec}s.`
          );
        }
      } else if (actor.subRole === 'SHAPESHIFTER') {
        if (actor.disguiseTimer > 0 && !msg.targetId) {
          actor.disguiseClubId = null;
          actor.disguiseColorId = null;
          actor.disguiseTimer = 0;
        } else if (actor.abilityCooldown <= 0 && msg.targetId) {
          const target = match.players.find((p) => p.id === msg.targetId && p.alive);
          if (target) {
            actor.disguiseClubId = target.clubId;
            actor.disguiseColorId = target.colorId;
            actor.disguiseTimer = 18;
            actor.abilityCooldown = 22;
          }
        }
      } else if (actor.subRole === 'PHANTOM') {
        if (actor.invisibleTimer > 0) {
          actor.invisibleTimer = 0;
        } else if (actor.abilityCooldown <= 0) {
          actor.invisibleTimer = 10;
          actor.abilityCooldown = 20;
        }
      }
    }
    return;
  }

  if (msg.type === 'meeting_chat' && match.phase === 'MEETING' && match.meeting && actor.alive) {
    const clean = (msg.text || '').trim().slice(0, 120);
    if (clean) {
      match.meeting.messages.push({
        id: `chat_${actor.id}_${Date.now()}`,
        senderId: actor.id,
        senderClub: CLUB_BY_ID[actor.clubId] || null,
        text: clean,
        timestamp: Date.now(),
      });
    }
    return;
  }

  if (msg.type === 'meeting_vote' && match.phase === 'MEETING' && match.meeting) {
    if (!actor.alive && actor.ghostRole === 'INFLUENCE' && !('ghost_influence' in match.meeting.votes)) {
      match.meeting.votes['ghost_influence'] = msg.targetId;
      match.meeting.voteWeights['ghost_influence'] = 1;
      return;
    }
    if (!actor.alive || actor.id in match.meeting.votes) return;
    let weight = 1;
    if (
      msg.useJudgeVerdict &&
      actor.subRole === 'JUDGE' &&
      !actor.judgeUsed &&
      msg.targetId !== 'SKIP'
    ) {
      actor.judgeUsed = true;
      weight = 2;
      match.meeting.judgeTargetId = msg.targetId;
      const target = match.players.find((p) => p.id === msg.targetId);
      const tName = target ? CLUB_BY_ID[target.clubId]?.name || target.nickname : 'Suspeito';
      const aName = CLUB_BY_ID[actor.clubId]?.name || actor.nickname;
      match.meeting.messages.push({
        id: `judge_${Date.now()}`,
        senderId: 'system',
        senderClub: null,
        text: `VEREDITO DO JUIZ (${aName}): Peso 2x aplicado contra ${tName}!`,
        timestamp: Date.now(),
      });
    }
    match.meeting.votes[actor.id] = msg.targetId;
    match.meeting.voteWeights[actor.id] = weight;
  }
}

function leaveCurrentRoom(ws: WebSocket) {
  const ref = clientRoomMap.get(ws);
  if (!ref) return;
  clientRoomMap.delete(ws);

  const room = rooms.get(ref.roomCode);
  if (!room) return;

  room.members = room.members.filter((m) => m.id !== ref.playerId);
  if (room.members.length === 0) {
    rooms.delete(room.code);
    return;
  }

  if (room.hostId === ref.playerId) {
    room.hostId = room.members[0].id;
    room.members[0].isHost = true;
  }

  if (room.match) {
    const mp = room.match.players.find((p) => p.id === ref.playerId);
    if (mp) {
      mp.ws = null;
      mp.isBot = true; // Hand disconnected player over to bot so match never soft-locks
    }
  }

  broadcastRoomState(room);
}

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const PORT = Number(process.env.PORT) || 3000;

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.get('/api/rooms', (req, res) => {
    purgeExpiredClosedRooms();
    const now = Date.now();
    const regionParam = typeof req.query.region === 'string' ? req.query.region : '';
    const regionFilter = isValidServerRegion(regionParam) ? regionParam : null;
    const openRooms: RoomPublicSummary[] = [];
    for (const r of rooms.values()) {
      if (now >= r.expiresAt) {
        closeRoomForOneHour(r, 'Esta sala expirou após 1 hora e foi fechada.');
        continue;
      }
      if (regionFilter && r.region !== regionFilter) {
        continue;
      }
      if (r.isPublic && !r.match && r.members.length < r.maxHumans) {
        const host = r.members.find((m) => m.id === r.hostId) || r.members[0];
        openRooms.push({
          code: r.code,
          hostName: host?.nickname || 'Host',
          hostClubId: host?.clubId || CLUBS[0].id,
          humanCount: r.members.length,
          maxPlayers: r.maxPlayers,
          maxHumans: r.maxHumans,
          botCount: r.botCount,
          impostorCount: r.impostorCount,
          humanImpostorCount: r.humanImpostorCount,
          botImpostorCount: r.botImpostorCount,
          fillWithBots: r.fillWithBots,
          isPublic: r.isPublic,
          region: r.region,
          inGame: false,
          expiresAt: r.expiresAt,
        });
      }
    }
    res.json({ rooms: openRooms });
  });

  const wss = new WebSocketServer({ server, path: '/ws' });
  wss.on('connection', (ws) => {
    ws.on('message', (raw) => {
      try {
        const parsed = JSON.parse(raw.toString()) as ClientToServerMsg;
        handleClientAction(ws, parsed);
      } catch {
        // Ignore malformed packets
      }
    });
    ws.on('close', () => {
      leaveCurrentRoom(ws);
    });
  });

  // Authoritative 20Hz simulation loop for active multiplayer rooms + 5s start countdown + 1h expiration check
  setInterval(() => {
    const now = Date.now();
    for (const room of Array.from(rooms.values())) {
      if (now >= room.expiresAt) {
        closeRoomForOneHour(room, 'A sala completou 1 hora e foi fechada.');
        continue;
      }
      if (!room.match && room.startCountdown !== null) {
        const prevSec = Math.ceil(room.startCountdown);
        room.startCountdown = Math.max(0, room.startCountdown - 0.05);
        const nextSec = Math.ceil(room.startCountdown);
        if (room.startCountdown <= 0) {
          startMatchInRoom(room);
        } else if (nextSec !== prevSec) {
          broadcastRoomState(room);
        }
      }
      if (room.match) {
        tickMatch(room, 0.05);
        broadcastMatchState(room);
      }
    }
  }, 50);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
