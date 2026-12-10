import { CLUBS, CLUB_BY_ID, ClubInfo } from '../data/clubs';
import { AMONG_COLORS, AmongColor, COLOR_BY_ID } from '../data/colors';
import { soundEngine } from '../audio/soundEngine';
import {
  EMERGENCY_BUTTON,
  PLAYER_RADIUS,
  ROOMS,
  SABOTAGE_FIX_POINTS,
  SECURITY_CONSOLE,
  SKELD_MAP_URL,
  TASK_STATIONS,
  VENTS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  findWaypointPath,
  getRoomAt,
  getRoomNameAt,
  isCircleWalkable,
} from './mapData';
import {
  AnySubRole,
  AssignedTask,
  ChatMessage,
  CrewSubRole,
  DeadBody,
  EjectionResult,
  GamePhase,
  GhostSubRole,
  HudSnapshot,
  ImpostorSubRole,
  KillAnimationEvent,
  KillAnimKind,
  MatchSettings,
  MeetingState,
  NoiseAlert,
  Particle,
  PlayerEntity,
  Role,
  SabotageFixPoint,
  SabotageKind,
  VentDef,
} from './types';
import type { ClientToServerMsg, RemoteMatchSnapshot } from '../multiplayer/protocol';

const PLAYER_SPEED = 245;
const IMPOSTOR_SPEED = 260;
const GHOST_SPEED = 315;
const KILL_RANGE = 95;
const INTERACT_RANGE = 92;
const KILL_COOLDOWN_START = 16;
const SABOTAGE_COOLDOWN_START = 24;
const EMERGENCY_COOLDOWN_START = 18;
const MAX_PARTICLES = 100;

const CREW_SUBROLES: CrewSubRole[] = [
  'ENGINEER',
  'SCIENTIST',
  'TRACKER',
  'NOISETRACKER',
  'DETECTIVE',
  'JUDGE',
];
const IMP_SUBROLES: ImpostorSubRole[] = ['SHAPESHIFTER', 'PHANTOM', 'VIPER'];

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onOpenTask: (task: AssignedTask) => void;
  onOpenSecurityCams: () => void;
  onOpenVitals: () => void;
  onOpenShapeshift: () => void;
  onMeetingStart: (meeting: MeetingState) => void;
  onMeetingUpdate: (meeting: MeetingState) => void;
  onEjection: (result: EjectionResult) => void;
  onKillAnimation?: (event: KillAnimationEvent) => void;
  onRoleReveal: (
    role: Role,
    subRole: AnySubRole,
    ghostRole: GhostSubRole,
    fellowImpostors: ClubInfo[]
  ) => void;
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;

  private phase: GamePhase = 'TITLE_MENU';
  private settings: MatchSettings = {
    selectedClubId: 'palmeiras',
    selectedColorId: 'verde',
    useColorSuit: false,
    playerCount: 20,
    impostorCount: 4,
    rolePreference: 'RANDOM',
    subRolePreference: 'RANDOM',
    ghostRolePreference: 'RANDOM',
    killAnimation: 'RANDOM',
  };

  private mapImage: HTMLImageElement | null = null;
  private sprites = new Map<string, HTMLImageElement>();
  private players: PlayerEntity[] = [];
  private deadBodies: DeadBody[] = [];
  private noiseAlerts: NoiseAlert[] = [];
  private detectiveClues: string[] = [];

  private humanTasks: AssignedTask[] = [];
  private botTaskProgress = 0;
  private botTotalTasks = 1;
  private scientistBattery = 15;

  private activeSabotage: SabotageKind = null;
  private sabotageTimer = 0;
  private sabotageCooldown = 12;
  private sabotageFixesDone: string[] = [];
  private emergencyCooldown = EMERGENCY_COOLDOWN_START;
  private emergencyUsesLeft = 2;

  private meeting: MeetingState | null = null;
  private ejectionTimer = 0;
  private roleRevealTimer = 0;
  private winner: 'CREW' | 'IMPOSTOR' | null = null;
  private winReason = '';

  private camX = EMERGENCY_BUTTON.x;
  private camY = EMERGENCY_BUTTON.y;
  private titlePanAngle = 0;
  private shakeIntensity = 0;
  private hitstopTimer = 0;
  private stepSoundTimer = 0;
  private globalTime = 0;
  private hudSyncTimer = 0;

  private heldKeys = new Set<string>();
  private joyX = 0;
  private joyY = 0;

  // Remote Multiplayer Mode
  private remoteMode = false;
  private remoteSend: ((msg: ClientToServerMsg) => void) | null = null;
  private remoteGlobalProgress = 0;
  private remoteMoveTimer = 0;
  private remoteVentTimeLeft = 0;
  private remoteDisguiseTimeLeft = 0;
  private remoteInvisibleTimeLeft = 0;
  private remoteAbilityCooldown = 0;
  private remoteKillCooldown = 0;
  private lastRemoteKillId: string | null = null;
  private remoteExpiresAt: number | null = null;
  private remoteServerOffsetMs = 0;

  // Dead Ghost Auto-Bot & Spectator Mode
  private ghostAutoBot = false;
  private ghostAutoTaskTimer = 0;
  private spectateTargetId: string | null = null;
  private simSpeed: 1 | 2 | 3 = 1;

  private particles: Particle[] = Array.from({ length: MAX_PARTICLES }, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    life: 0,
    maxLife: 1,
    size: 4,
    color: '#ffffff',
  }));

  private rafId: number | null = null;
  private lastTimestamp = 0;

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D context unavailable');
    this.ctx = context;
    this.callbacks = callbacks;

    this.preloadAssets();
    this.setupTitleAttractWorld();
  }

  private preloadAssets() {
    const skeldImg = new Image();
    skeldImg.src = SKELD_MAP_URL;
    this.mapImage = skeldImg;

    for (const club of CLUBS) {
      const img = new Image();
      img.src = club.spriteUrl;
      this.sprites.set(club.id, img);
    }
  }

  public startLoop() {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public stopLoop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public resize(width: number, height: number, dpr = window.devicePixelRatio || 1) {
    const safeDpr = Math.min(dpr, 2);
    this.canvas.width = Math.max(1, Math.floor(width * safeDpr));
    this.canvas.height = Math.max(1, Math.floor(height * safeDpr));
    this.ctx.setTransform(safeDpr, 0, 0, safeDpr, 0, 0);
  }

  public setHeldKey(code: string, held: boolean) {
    if (held) this.heldKeys.add(code);
    else this.heldKeys.delete(code);
  }

  public clearHeldKeys() {
    this.heldKeys.clear();
    this.joyX = 0;
    this.joyY = 0;
  }

  public setJoystick(x: number, y: number) {
    this.joyX = x;
    this.joyY = y;
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  public setupTitleAttractWorld() {
    this.remoteMode = false;
    this.remoteSend = null;
    this.lastRemoteKillId = null;
    this.remoteExpiresAt = null;
    this.ghostAutoBot = false;
    this.ghostAutoTaskTimer = 0;
    this.spectateTargetId = null;
    this.simSpeed = 1;
    this.phase = 'TITLE_MENU';
    this.deadBodies = [];
    this.noiseAlerts = [];
    this.activeSabotage = null;
    this.players = [];
    const sample = [...CLUBS].slice(0, 16);
    sample.forEach((club, idx) => {
      const angle = (idx / sample.length) * Math.PI * 2;
      const sx = EMERGENCY_BUTTON.x + Math.cos(angle) * 94;
      const sy = EMERGENCY_BUTTON.y + Math.sin(angle) * 86;
      const color = AMONG_COLORS[idx % AMONG_COLORS.length];
      this.players.push({
        id: `attract_${club.id}`,
        club,
        color,
        isHuman: false,
        role: 'CREWMATE',
        subRole: 'CREWMATE',
        ghostRole: 'NONE',
        alive: true,
        x: sx,
        y: sy,
        vx: 0,
        vy: 0,
        facing: idx % 2 === 0 ? 1 : -1,
        walkPhase: Math.random() * 10,
        inVentId: null,
        ventTimer: 0,
        killCooldown: 0,
        windupTimer: 0,
        windupTargetId: null,
        hitFlashTimer: 0,
        disguiseClub: null,
        disguiseColor: null,
        disguiseTimer: 0,
        invisibleTimer: 0,
        abilityCooldown: 0,
        shieldTimer: 0,
        trackedTimer: 0,
        influenceBuffTimer: 0,
        judgeUsed: false,
        aiTargetX: sx,
        aiTargetY: sy,
        aiWaypoints: [],
        aiWaitTimer: Math.random() * 2,
        aiState: 'PATROL',
        aiMemory: { lastRoomId: 'cafeteria', sawNearBody: {}, sawVenting: [], sawKill: [] },
      });
    });
    this.emitHud();
  }

  public startMultiplayerSession(sendFn: (msg: ClientToServerMsg) => void) {
    this.remoteMode = true;
    this.remoteSend = sendFn;
    this.lastRemoteKillId = null;
    this.remoteExpiresAt = null;
    this.ghostAutoBot = false;
    this.ghostAutoTaskTimer = 0;
    this.spectateTargetId = null;
    this.simSpeed = 1;
    this.deadBodies = [];
    this.noiseAlerts = [];
    this.players = [];
    this.clearHeldKeys();
  }

  public toggleGhostAutoBot() {
    const human = this.getHuman();
    if (!human || human.alive) return;
    this.ghostAutoBot = !this.ghostAutoBot;
    this.ghostAutoTaskTimer = 0;
    this.emitHud();
  }

  public cycleSpectateTarget(dir: 1 | -1 | 0) {
    const human = this.getHuman();
    if (!human || human.alive) return;
    if (dir === 0) {
      this.spectateTargetId = null;
      this.emitHud();
      return;
    }
    const aliveOthers = this.players.filter((p) => p.alive && !p.isHuman);
    if (aliveOthers.length === 0) {
      this.spectateTargetId = null;
      this.emitHud();
      return;
    }
    const curIdx = aliveOthers.findIndex((p) => p.id === this.spectateTargetId);
    const nextIdx =
      curIdx === -1
        ? dir > 0
          ? 0
          : aliveOthers.length - 1
        : (curIdx + dir + aliveOthers.length) % aliveOthers.length;
    this.spectateTargetId = aliveOthers[nextIdx].id;
    this.emitHud();
  }

  public cycleSimSpeed() {
    if (this.remoteMode) return;
    const human = this.getHuman();
    if (!human || human.alive) return;
    this.simSpeed = this.simSpeed === 1 ? 2 : this.simSpeed === 2 ? 3 : 1;
    this.emitHud();
  }

  public applyRemoteSnapshot(snap: RemoteMatchSnapshot) {
    const prevPhase = this.phase;
    const prevHumanAlive = this.getHuman()?.alive ?? true;
    const prevBodiesCount = this.deadBodies.length;
    const prevSabotage = this.activeSabotage;

    this.remoteMode = true;
    this.remoteExpiresAt = snap.expiresAt;
    this.remoteServerOffsetMs = snap.serverNow - Date.now();
    this.phase = snap.phase;
    this.settings.useColorSuit = snap.useColorSuit;
    this.activeSabotage = snap.activeSabotage;
    this.sabotageTimer = snap.sabotageTimer;
    this.sabotageCooldown = snap.sabotageCooldown;
    this.sabotageFixesDone = [...snap.sabotageFixesDone];
    this.emergencyCooldown = snap.emergencyCooldown;
    this.emergencyUsesLeft = snap.emergencyUsesLeft;
    this.detectiveClues = [...snap.detectiveClues];
    this.noiseAlerts = snap.noiseAlerts.map((n) => ({ ...n }));
    this.humanTasks = snap.yourTasks.map((t) => ({ ...t }));
    this.scientistBattery = snap.scientistBattery;
    this.remoteGlobalProgress = snap.globalCrewProgress;
    this.remoteKillCooldown = snap.yourKillCooldown;
    this.remoteAbilityCooldown = snap.yourAbilityCooldown;
    this.remoteVentTimeLeft = snap.yourVentTimeLeft;
    this.remoteDisguiseTimeLeft = snap.yourDisguiseTimeLeft;
    this.remoteInvisibleTimeLeft = snap.yourInvisibleTimeLeft;
    this.winner = snap.winner;
    this.winReason = snap.winReason;

    if (!prevSabotage && snap.activeSabotage) {
      soundEngine.playSabotageAlarm();
      this.shakeIntensity = 6;
    }

    const prevMap = new Map(this.players.map((p) => [p.id, p]));
    const teleportReset =
      prevPhase !== snap.phase &&
      (snap.phase === 'ROLE_REVEAL' || snap.phase === 'MEETING' || snap.phase === 'PLAYING');

    this.players = snap.players.map((rp) => {
      const existing = prevMap.get(rp.id);
      const isHuman = rp.id === snap.youId;
      const club = CLUB_BY_ID[rp.clubId] || CLUBS[0];
      const color = COLOR_BY_ID[rp.colorId] || AMONG_COLORS[0];
      const disguiseClub = rp.disguiseClubId ? CLUB_BY_ID[rp.disguiseClubId] || null : null;
      const disguiseColor = rp.disguiseColorId ? COLOR_BY_ID[rp.disguiseColorId] || null : null;

      let px = rp.x;
      let py = rp.y;
      if (existing) {
        if (isHuman) {
          const dist = Math.hypot(rp.x - existing.x, rp.y - existing.y);
          // Keep local predicted position unless server teleported us (meeting/vent/spawn)
          if (!teleportReset && dist < 170 && snap.phase === 'PLAYING' && !rp.inVentId) {
            px = existing.x;
            py = existing.y;
          }
        } else if (!teleportReset && Math.hypot(rp.x - existing.x, rp.y - existing.y) < 350) {
          px = existing.x;
          py = existing.y;
        }
      }

      return {
        id: rp.id,
        club,
        color,
        isHuman,
        role: isHuman ? snap.yourRole : rp.role || 'CREWMATE',
        subRole: isHuman ? snap.yourSubRole : rp.subRole || 'CREWMATE',
        ghostRole: isHuman ? snap.yourGhostRole : rp.ghostRole || 'NONE',
        alive: rp.alive,
        x: px,
        y: py,
        vx: rp.vx,
        vy: rp.vy,
        facing: rp.facing,
        walkPhase: rp.walkPhase,
        inVentId: rp.inVentId,
        ventTimer: isHuman ? snap.yourVentTimeLeft : 0,
        killCooldown: isHuman ? snap.yourKillCooldown : 0,
        windupTimer: 0,
        windupTargetId: null,
        hitFlashTimer: 0,
        disguiseClub,
        disguiseColor,
        disguiseTimer: isHuman ? snap.yourDisguiseTimeLeft : 0,
        invisibleTimer: rp.invisible ? Math.max(1, snap.yourInvisibleTimeLeft) : 0,
        abilityCooldown: isHuman ? snap.yourAbilityCooldown : 0,
        shieldTimer: rp.shielded ? 1 : 0,
        trackedTimer: rp.tracked ? 1 : 0,
        influenceBuffTimer: rp.influenceBuffed ? 1 : 0,
        judgeUsed: isHuman ? snap.yourJudgeUsed : false,
        aiTargetX: rp.x,
        aiTargetY: rp.y,
        aiWaypoints: [],
        aiWaitTimer: 0,
        aiState: 'PATROL',
        aiMemory: { lastRoomId: 'cafeteria', sawNearBody: {}, sawVenting: [], sawKill: [] },
      };
    });

    this.deadBodies = snap.deadBodies.map((b) => ({
      id: b.id,
      victimId: b.victimId,
      club: CLUB_BY_ID[b.clubId] || CLUBS[0],
      color: COLOR_BY_ID[b.colorId] || AMONG_COLORS[0],
      x: b.x,
      y: b.y,
      roomId: b.roomId,
      diedAt: b.diedAt,
      reported: b.reported,
      isViperDissolving: b.isViperDissolving,
      dissolveRemaining: b.dissolveRemaining,
      investigated: false,
    }));

    const newHuman = this.getHuman();
    if (prevHumanAlive && newHuman && !newHuman.alive && snap.phase === 'PLAYING') {
      this.ghostAutoBot = true;
      this.ghostAutoTaskTimer = 0;
    }

    if (snap.lastKillEvent && snap.lastKillEvent.id !== this.lastRemoteKillId) {
      this.lastRemoteKillId = snap.lastKillEvent.id;
      const ev = snap.lastKillEvent;
      if (ev.killerId === snap.youId || ev.victimId === snap.youId) {
        soundEngine.playKillByKind(ev.kind);
        this.shakeIntensity = 15;
        this.callbacks.onKillAnimation?.({
          id: ev.id,
          kind: ev.kind,
          killerClub: CLUB_BY_ID[ev.killerClubId] || CLUBS[0],
          killerColor: COLOR_BY_ID[ev.killerColorId] || AMONG_COLORS[0],
          victimClub: CLUB_BY_ID[ev.victimClubId] || CLUBS[0],
          victimColor: COLOR_BY_ID[ev.victimColorId] || AMONG_COLORS[0],
          useColorSuit: snap.useColorSuit,
        });
      }
    }

    if (this.deadBodies.length > prevBodiesCount && snap.phase === 'PLAYING') {
      const human = this.getHuman();
      const newest = this.deadBodies[this.deadBodies.length - 1];
      if (human && newest && Math.hypot(newest.x - human.x, newest.y - human.y) < 500) {
        if (!snap.lastKillEvent || (snap.lastKillEvent.killerId !== snap.youId && snap.lastKillEvent.victimId !== snap.youId)) {
          soundEngine.playKill();
          this.shakeIntensity = 10;
        }
      }
    }

    if (snap.phase === 'ROLE_REVEAL' && prevPhase !== 'ROLE_REVEAL') {
      const fellows =
        snap.yourRole === 'IMPOSTOR'
          ? this.players
              .filter((p) => !p.isHuman && p.role === 'IMPOSTOR')
              .map((p) => p.club)
          : [];
      const human = this.getHuman();
      if (human) {
        this.camX = human.x;
        this.camY = human.y;
      }
      this.callbacks.onRoleReveal(snap.yourRole, snap.yourSubRole, snap.yourGhostRole, fellows);
      soundEngine.playClick();
    }

    if (snap.meeting) {
      const human = this.getHuman();
      const callerClub = CLUB_BY_ID[snap.meeting.callerClubId] || CLUBS[0];
      const victimClub = snap.meeting.victimClubId ? CLUB_BY_ID[snap.meeting.victimClubId] || null : null;
      const mappedMeeting: MeetingState = {
        callerClub,
        reason: snap.meeting.reason,
        victimClub,
        locationName: snap.meeting.locationName,
        timeRemaining: snap.meeting.timeRemaining,
        totalDuration: snap.meeting.totalDuration,
        messages: snap.meeting.messages,
        votes: snap.meeting.votes,
        voteWeights: snap.meeting.voteWeights,
        judgeTargetId: snap.meeting.judgeTargetId,
        humanVoted: !human?.alive || snap.youId in snap.meeting.votes,
        humanGhostVoted:
          Boolean(human?.alive) ||
          snap.yourGhostRole !== 'INFLUENCE' ||
          'ghost_influence' in snap.meeting.votes,
        resolved: snap.meeting.resolved,
      };
      this.meeting = mappedMeeting;
      if (prevPhase !== 'MEETING') {
        soundEngine.playWhistleMeeting();
        this.clearHeldKeys();
        this.callbacks.onMeetingStart(mappedMeeting);
      } else {
        this.callbacks.onMeetingUpdate(mappedMeeting);
      }
    } else {
      this.meeting = null;
    }

    if (snap.phase === 'EJECTION' && prevPhase !== 'EJECTION' && snap.ejection) {
      soundEngine.playEject();
      this.callbacks.onEjection(snap.ejection);
    }

    if (snap.phase === 'GAME_OVER' && prevPhase !== 'GAME_OVER' && snap.winner) {
      const won =
        (snap.winner === 'CREW' && snap.yourRole === 'CREWMATE') ||
        (snap.winner === 'IMPOSTOR' && snap.yourRole === 'IMPOSTOR');
      soundEngine.playVictory(won);
    }

    this.emitHud();
  }

  public startNewMatch(settings: MatchSettings) {
    this.remoteMode = false;
    this.remoteSend = null;
    this.lastRemoteKillId = null;
    this.remoteExpiresAt = null;
    this.ghostAutoBot = false;
    this.ghostAutoTaskTimer = 0;
    this.spectateTargetId = null;
    this.simSpeed = 1;
    this.settings = { ...settings };
    this.deadBodies = [];
    this.noiseAlerts = [];
    this.detectiveClues = [];
    this.scientistBattery = 15;
    this.activeSabotage = null;
    this.sabotageTimer = 0;
    this.sabotageCooldown = 14;
    this.sabotageFixesDone = [];
    this.emergencyCooldown = EMERGENCY_COOLDOWN_START;
    this.emergencyUsesLeft = 2;
    this.winner = null;
    this.winReason = '';
    this.meeting = null;
    this.clearHeldKeys();

    const humanClub = CLUB_BY_ID[settings.selectedClubId] || CLUBS[0];
    const otherClubs = CLUBS.filter((c) => c.id !== humanClub.id);
    for (let i = otherClubs.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [otherClubs[i], otherClubs[j]] = [otherClubs[j], otherClubs[i]];
    }

    const totalPlayers = Math.min(Math.max(settings.playerCount, 6), 20);
    const chosenClubs = [humanClub, ...otherClubs.slice(0, totalPlayers - 1)];

    const humanColor = COLOR_BY_ID[settings.selectedColorId] || AMONG_COLORS[0];
    const otherColors = AMONG_COLORS.filter((c) => c.id !== humanColor.id);
    for (let i = otherColors.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [otherColors[i], otherColors[j]] = [otherColors[j], otherColors[i]];
    }
    const chosenColors: AmongColor[] = [humanColor];
    for (let i = 1; i < totalPlayers; i++) {
      chosenColors.push(otherColors[(i - 1) % otherColors.length]);
    }

    const impCount = Math.min(
      settings.impostorCount,
      Math.max(1, Math.floor((totalPlayers - 1) / 3))
    );
    const roles: Role[] = Array(totalPlayers).fill('CREWMATE');

    let effPref = settings.rolePreference;
    if (
      settings.subRolePreference !== 'RANDOM' &&
      IMP_SUBROLES.includes(settings.subRolePreference as ImpostorSubRole)
    ) {
      effPref = 'IMPOSTOR';
    } else if (
      settings.subRolePreference !== 'RANDOM' &&
      CREW_SUBROLES.includes(settings.subRolePreference as CrewSubRole)
    ) {
      effPref = 'CREWMATE';
    }

    if (effPref === 'IMPOSTOR') {
      roles[0] = 'IMPOSTOR';
      let placed = 1;
      while (placed < impCount) {
        const idx = 1 + Math.floor(Math.random() * (totalPlayers - 1));
        if (roles[idx] === 'CREWMATE') {
          roles[idx] = 'IMPOSTOR';
          placed++;
        }
      }
    } else if (effPref === 'CREWMATE') {
      let placed = 0;
      while (placed < impCount) {
        const idx = 1 + Math.floor(Math.random() * (totalPlayers - 1));
        if (roles[idx] === 'CREWMATE') {
          roles[idx] = 'IMPOSTOR';
          placed++;
        }
      }
    } else {
      let placed = 0;
      while (placed < impCount) {
        const idx = Math.floor(Math.random() * totalPlayers);
        if (roles[idx] === 'CREWMATE') {
          roles[idx] = 'IMPOSTOR';
          placed++;
        }
      }
    }

    const shuffledCrewSub = [...CREW_SUBROLES].sort(() => Math.random() - 0.5);
    const shuffledImpSub = [...IMP_SUBROLES].sort(() => Math.random() - 0.5);

    this.players = chosenClubs.map((club, idx) => {
      const angle = (idx / totalPlayers) * Math.PI * 2;
      const rx = EMERGENCY_BUTTON.x + Math.cos(angle) * 94;
      const ry = EMERGENCY_BUTTON.y + Math.sin(angle) * 86;
      const r = roles[idx];

      let subRole: AnySubRole = r === 'IMPOSTOR' ? 'IMPOSTOR' : 'CREWMATE';
      if (idx === 0 && settings.subRolePreference !== 'RANDOM') {
        if (r === 'IMPOSTOR' && IMP_SUBROLES.includes(settings.subRolePreference as ImpostorSubRole)) {
          subRole = settings.subRolePreference;
        } else if (
          r === 'CREWMATE' &&
          CREW_SUBROLES.includes(settings.subRolePreference as CrewSubRole)
        ) {
          subRole = settings.subRolePreference;
        } else {
          subRole =
            r === 'IMPOSTOR'
              ? shuffledImpSub.shift() || 'SHAPESHIFTER'
              : shuffledCrewSub.shift() || 'CREWMATE';
        }
      } else {
        if (r === 'IMPOSTOR') {
          subRole = shuffledImpSub.shift() || IMP_SUBROLES[idx % IMP_SUBROLES.length];
        } else {
          subRole = shuffledCrewSub.shift() || 'CREWMATE';
        }
      }

      const ghostRole: GhostSubRole =
        r === 'CREWMATE'
          ? idx === 0 && settings.ghostRolePreference !== 'RANDOM'
            ? settings.ghostRolePreference
            : idx % 2 === 0
            ? 'GUARDIAN_ANGEL'
            : 'INFLUENCE'
          : 'NONE';

      return {
        id: idx === 0 ? 'human' : `bot_${club.id}`,
        club,
        color: chosenColors[idx],
        isHuman: idx === 0,
        role: r,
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
        killCooldown: r === 'IMPOSTOR' ? 11 : 0,
        windupTimer: 0,
        windupTargetId: null,
        hitFlashTimer: 0,
        disguiseClub: null,
        disguiseColor: null,
        disguiseTimer: 0,
        invisibleTimer: 0,
        abilityCooldown: 8,
        shieldTimer: 0,
        trackedTimer: 0,
        influenceBuffTimer: 0,
        judgeUsed: false,
        aiTargetX: rx,
        aiTargetY: ry,
        aiWaypoints: [],
        aiWaitTimer: 0.5 + Math.random() * 1.6,
        aiState: 'PATROL',
        aiMemory: {
          lastRoomId: 'cafeteria',
          sawNearBody: {},
          sawVenting: [],
          sawKill: [],
        },
      };
    });

    const shuffledStations = [...TASK_STATIONS].sort(() => Math.random() - 0.5);
    this.humanTasks = shuffledStations.slice(0, 5).map((st) => ({
      stationId: st.id,
      kind: st.kind,
      label: st.label,
      roomId: st.roomId,
      completed: false,
    }));

    const crewBots = this.players.filter((p) => !p.isHuman && p.role === 'CREWMATE').length;
    this.botTaskProgress = 0;
    this.botTotalTasks = Math.max(1, crewBots * 4);

    const human = this.getHuman();
    this.camX = human.x;
    this.camY = human.y;

    this.phase = 'ROLE_REVEAL';
    this.roleRevealTimer = 3.5;

    const fellowImpostors =
      human.role === 'IMPOSTOR'
        ? this.players.filter((p) => p.role === 'IMPOSTOR' && !p.isHuman).map((p) => p.club)
        : [];
    this.callbacks.onRoleReveal(human.role, human.subRole, human.ghostRole, fellowImpostors);
    soundEngine.playClick();
    this.emitHud();
  }

  public skipRoleReveal() {
    if (this.remoteMode) {
      this.remoteSend?.({ type: 'skip_reveal' });
      return;
    }
    if (this.phase === 'ROLE_REVEAL') {
      this.phase = 'PLAYING';
      this.emitHud();
    }
  }

  public togglePause() {
    if (this.remoteMode) return; // Don't freeze multiplayer matches on pause
    if (this.phase === 'PLAYING') {
      this.phase = 'PAUSED';
      this.clearHeldKeys();
      this.emitHud();
    } else if (this.phase === 'PAUSED') {
      this.phase = 'PLAYING';
      this.emitHud();
    }
  }

  public returnToTitle() {
    this.setupTitleAttractWorld();
  }

  public getHuman(): PlayerEntity {
    return this.players.find((p) => p.isHuman) || this.players[0];
  }

  public getPlayersInCameraZone(
    zoneId: string
  ): Array<{ club: ClubInfo; alive: boolean; x: number; y: number }> {
    const zoneMap: Record<string, { x: number; y: number; w: number; h: number }> = {
      cam_medbay: { x: 640, y: 180, w: 380, h: 360 },
      cam_security: { x: 200, y: 380, w: 460, h: 360 },
      cam_admin: { x: 1120, y: 560, w: 480, h: 320 },
      cam_nav: { x: 1700, y: 380, w: 540, h: 340 },
    };
    const rect = zoneMap[zoneId];
    if (!rect) return [];
    const res: Array<{ club: ClubInfo; alive: boolean; x: number; y: number }> = [];
    for (const p of this.players) {
      if (!p.alive || p.inVentId || p.invisibleTimer > 0) continue;
      if (p.x >= rect.x && p.x <= rect.x + rect.w && p.y >= rect.y && p.y <= rect.y + rect.h) {
        res.push({
          club: p.disguiseClub || p.club,
          alive: true,
          x: (p.x - rect.x) / rect.w,
          y: (p.y - rect.y) / rect.h,
        });
      }
    }
    for (const b of this.deadBodies) {
      if (b.reported) continue;
      if (b.x >= rect.x && b.x <= rect.x + rect.w && b.y >= rect.y && b.y <= rect.y + rect.h) {
        res.push({
          club: b.club,
          alive: false,
          x: (b.x - rect.x) / rect.w,
          y: (b.y - rect.y) / rect.h,
        });
      }
    }
    return res;
  }

  public getVitalsSnapshot(): Array<{
    id: string;
    club: ClubInfo;
    status: 'ALIVE' | 'DEAD';
  }> {
    return this.players.map((p) => ({
      id: p.id,
      club: p.club,
      status: p.alive ? 'ALIVE' : 'DEAD',
    }));
  }

  public consumeScientistBattery(dt: number) {
    this.scientistBattery = Math.max(0, this.scientistBattery - dt);
  }

  public getAliveOtherClubs(): Array<{ id: string; club: ClubInfo }> {
    const human = this.getHuman();
    return this.players
      .filter((p) => p.alive && p.id !== human.id)
      .map((p) => ({ id: p.id, club: p.club }));
  }

  public activateShapeshift(targetPlayerId: string | null) {
    const human = this.getHuman();
    if (!human || human.subRole !== 'SHAPESHIFTER') return;
    if (this.remoteMode) {
      soundEngine.playAbility();
      this.remoteSend?.({
        type: 'ability',
        kind: 'SHAPESHIFT',
        targetId: targetPlayerId || undefined,
      });
      return;
    }
    if (targetPlayerId === null) {
      human.disguiseClub = null;
      human.disguiseColor = null;
      human.disguiseTimer = 0;
      soundEngine.playAbility();
      this.spawnParticles(human.x, human.y, '#A855F7', 16);
      this.emitHud();
      return;
    }
    const target = this.players.find((p) => p.id === targetPlayerId && p.alive);
    if (!target) return;
    human.disguiseClub = target.club;
    human.disguiseColor = target.color;
    human.disguiseTimer = 18;
    human.abilityCooldown = 22;
    soundEngine.playAbility();
    this.spawnParticles(human.x, human.y, '#A855F7', 20);
    this.emitHud();
  }

  // ==================== HUMAN ACTIONS ====================
  public handleUseAction() {
    if (this.phase !== 'PLAYING') return;
    const human = this.getHuman();
    if (!human) return;

    if (human.inVentId) {
      if (this.remoteMode) {
        soundEngine.playVent();
        this.remoteSend?.({ type: 'vent' });
      } else {
        this.exitVent(human);
      }
      return;
    }

    if (human.alive) {
      const fixPt = this.getNearbySabotageFix(human);
      if (fixPt) {
        if (this.remoteMode) {
          soundEngine.playTaskComplete();
          this.remoteSend?.({ type: 'fix_sabotage', fixId: fixPt.id });
        } else {
          this.resolveSabotageFix(fixPt);
        }
        return;
      }
    }

    const task = this.getNearbyTask(human);
    if (task && human.role === 'CREWMATE') {
      soundEngine.playClick();
      this.clearHeldKeys();
      this.callbacks.onOpenTask(task);
      return;
    }

    const distSec = Math.hypot(human.x - SECURITY_CONSOLE.x, human.y - SECURITY_CONSOLE.y);
    if (distSec <= INTERACT_RANGE && human.alive && this.activeSabotage !== 'COMMS') {
      soundEngine.playClick();
      this.clearHeldKeys();
      this.callbacks.onOpenSecurityCams();
      return;
    }

    if (this.canUseEmergency(human)) {
      if (this.remoteMode) {
        this.remoteSend?.({ type: 'emergency' });
      } else {
        this.triggerMeeting(human, 'EMERGENCY', null);
      }
      return;
    }
  }

  public handleReportAction() {
    if (this.phase !== 'PLAYING') return;
    const human = this.getHuman();
    if (!human || !human.alive || human.inVentId) return;
    const body = this.getNearbyBody(human);
    if (body) {
      if (this.remoteMode) {
        this.remoteSend?.({ type: 'report', bodyId: body.id });
      } else {
        this.triggerMeeting(human, 'BODY', body);
      }
    }
  }

  public handleKillAction() {
    if (this.phase !== 'PLAYING') return;
    const human = this.getHuman();
    if (!human || !human.alive || human.role !== 'IMPOSTOR' || human.inVentId) return;
    if (human.killCooldown > 0) return;

    const target = this.getKillTarget(human);
    if (!target) return;

    if (this.remoteMode) {
      this.shakeIntensity = 12;
      this.remoteSend?.({
        type: 'kill',
        targetId: target.id,
        killAnim: this.settings.killAnimation,
      });
      return;
    }

    // Phantom breaks invisibility on kill
    if (human.invisibleTimer > 0) {
      human.invisibleTimer = 0;
    }

    this.executeKill(human, target);
  }

  public handleVentAction() {
    if (this.phase !== 'PLAYING') return;
    const human = this.getHuman();
    if (!human || !human.alive) return;
    const canVent = human.role === 'IMPOSTOR' || human.subRole === 'ENGINEER';
    if (!canVent) return;

    if (this.remoteMode) {
      if (human.inVentId || (this.getNearbyVent(human) && (human.role === 'IMPOSTOR' || human.abilityCooldown <= 0))) {
        soundEngine.playVent();
        this.remoteSend?.({ type: 'vent' });
      }
      return;
    }

    if (human.inVentId) {
      this.exitVent(human);
      return;
    }

    if (human.subRole === 'ENGINEER' && human.abilityCooldown > 0) return;

    const vent = this.getNearbyVent(human);
    if (vent) {
      human.inVentId = vent.id;
      human.ventTimer = human.subRole === 'ENGINEER' ? 12 : 999;
      human.x = vent.x;
      human.y = vent.y;
      soundEngine.playVent();
      this.spawnParticles(vent.x, vent.y, '#94a3b8', 12);
      this.emitHud();
    }
  }

  private exitVent(p: PlayerEntity) {
    p.inVentId = null;
    p.ventTimer = 0;
    if (p.subRole === 'ENGINEER') {
      p.abilityCooldown = 16;
    }
    soundEngine.playVent();
    this.spawnParticles(p.x, p.y, '#94a3b8', 10);
    this.emitHud();
  }

  public travelToLinkedVent(ventId: string) {
    if (this.phase !== 'PLAYING') return;
    const human = this.getHuman();
    if (!human || !human.inVentId) return;
    const curVent = VENTS.find((v) => v.id === human.inVentId);
    const targetVent = VENTS.find((v) => v.id === ventId);
    if (!curVent || !targetVent || !curVent.linkedIds.includes(ventId)) return;

    if (this.remoteMode) {
      soundEngine.playVent();
      this.remoteSend?.({ type: 'jump_vent', ventId });
      return;
    }

    human.inVentId = targetVent.id;
    human.x = targetVent.x;
    human.y = targetVent.y;
    soundEngine.playVent();
    this.emitHud();
  }

  // Special Role Active Ability [T] or Ghost Ability [G]
  public handleSpecialAbility() {
    if (this.phase !== 'PLAYING') return;
    const human = this.getHuman();
    if (!human) return;

    // Ghost Abilities when dead
    if (!human.alive) {
      if (human.abilityCooldown > 0) return;
      const nearby = this.getNearbyAliveCrewmate(human);
      if (!nearby) return;

      if (this.remoteMode) {
        soundEngine.playAbility();
        this.remoteSend?.({ type: 'ability', kind: human.ghostRole, targetId: nearby.id });
        return;
      }

      if (human.ghostRole === 'GUARDIAN_ANGEL') {
        nearby.shieldTimer = 10;
        human.abilityCooldown = 22;
        soundEngine.playAbility();
        this.spawnParticles(nearby.x, nearby.y, '#38BDF8', 20);
        this.emitHud();
      } else if (human.ghostRole === 'INFLUENCE') {
        nearby.influenceBuffTimer = 12;
        human.abilityCooldown = 20;
        soundEngine.playAbility();
        this.spawnParticles(nearby.x, nearby.y, '#FACC15', 20);
        this.emitHud();
      }
      return;
    }

    // Living Sub-role abilities
    switch (human.subRole) {
      case 'SCIENTIST': {
        if (this.scientistBattery <= 0 || this.activeSabotage === 'COMMS') return;
        soundEngine.playClick();
        this.clearHeldKeys();
        this.callbacks.onOpenVitals();
        break;
      }
      case 'TRACKER': {
        if (human.abilityCooldown > 0) return;
        const target = this.getNearbyAnyPlayer(human);
        if (!target) return;
        if (this.remoteMode) {
          soundEngine.playAbility();
          this.remoteSend?.({ type: 'ability', kind: 'TRACKER', targetId: target.id });
          return;
        }
        for (const p of this.players) p.trackedTimer = 0;
        target.trackedTimer = 22;
        human.abilityCooldown = 24;
        soundEngine.playAbility();
        this.spawnParticles(target.x, target.y, '#22C55E', 14);
        this.emitHud();
        break;
      }
      case 'DETECTIVE': {
        const body = this.getNearbyBody(human);
        if (!body) return;
        if (this.remoteMode) {
          soundEngine.playTaskComplete();
          this.remoteSend?.({ type: 'ability', kind: 'DETECTIVE', targetId: body.id });
          return;
        }
        const elapsedSec = Math.max(1, Math.round(this.globalTime - body.diedAt));
        const roomName = getRoomNameAt(body.x, body.y);
        const nearbySuspects = this.players
          .filter(
            (p) =>
              p.alive &&
              p.id !== human.id &&
              Math.hypot(p.x - body.x, p.y - body.y) < 420
          )
          .slice(0, 2)
          .map((p) => (p.disguiseClub || p.club).name);
        const clue = body.isViperDissolving
          ? `Pista (${roomName}): ${body.club.name} morreu há ~${elapsedSec}s com ÁCIDO DE VIPER!${
              nearbySuspects.length ? ` Perto: ${nearbySuspects.join(', ')}.` : ''
            }`
          : `Pista (${roomName}): ${body.club.name} foi eliminado há ~${elapsedSec}s.${
              nearbySuspects.length
                ? ` Suspeitos na área: ${nearbySuspects.join(', ')}.`
                : ' Nenhum suspeito próximo no momento.'
            }`;
        if (!body.investigated) {
          body.investigated = true;
          this.detectiveClues.unshift(clue);
        }
        soundEngine.playTaskComplete();
        this.spawnParticles(body.x, body.y, '#F59E0B', 16);
        this.emitHud();
        break;
      }
      case 'SHAPESHIFTER': {
        if (human.disguiseTimer > 0) {
          this.activateShapeshift(null);
          return;
        }
        if (human.abilityCooldown > 0) return;
        soundEngine.playClick();
        this.clearHeldKeys();
        this.callbacks.onOpenShapeshift();
        break;
      }
      case 'PHANTOM': {
        if (this.remoteMode) {
          if (human.invisibleTimer > 0 || human.abilityCooldown <= 0) {
            soundEngine.playAbility();
            this.remoteSend?.({ type: 'ability', kind: 'PHANTOM' });
          }
          return;
        }
        if (human.invisibleTimer > 0) {
          human.invisibleTimer = 0;
          soundEngine.playAbility();
          this.emitHud();
          return;
        }
        if (human.abilityCooldown > 0) return;
        human.invisibleTimer = 10;
        human.abilityCooldown = 20;
        soundEngine.playAbility();
        this.spawnParticles(human.x, human.y, '#94A3B8', 18);
        this.emitHud();
        break;
      }
      default:
        break;
    }
  }

  public triggerSabotage(kind: Exclude<SabotageKind, null>) {
    if (this.phase !== 'PLAYING') return;
    const human = this.getHuman();
    if (!human || human.role !== 'IMPOSTOR' || this.activeSabotage || this.sabotageCooldown > 0) {
      return;
    }
    if (this.remoteMode) {
      this.remoteSend?.({ type: 'sabotage', kind });
      return;
    }
    this.startSabotage(kind);
  }

  private startSabotage(kind: Exclude<SabotageKind, null>) {
    this.activeSabotage = kind;
    this.sabotageCooldown = SABOTAGE_COOLDOWN_START;
    this.sabotageFixesDone = [];
    this.sabotageTimer = kind === 'REACTOR' || kind === 'O2' ? 35 : 0;
    soundEngine.playSabotageAlarm();
    this.shakeIntensity = 6;
    this.emitHud();
  }

  private resolveSabotageFix(fixPt: SabotageFixPoint) {
    if (!this.activeSabotage) return;
    if (
      (this.activeSabotage === 'LIGHTS' && fixPt.kind === 'LIGHTS') ||
      (this.activeSabotage === 'COMMS' && fixPt.kind === 'COMMS')
    ) {
      this.activeSabotage = null;
      soundEngine.playTaskComplete();
      this.spawnParticles(fixPt.x, fixPt.y, '#FACC15', 16);
    } else if (
      (this.activeSabotage === 'REACTOR' && fixPt.kind === 'REACTOR') ||
      (this.activeSabotage === 'O2' && fixPt.kind === 'O2')
    ) {
      if (!this.sabotageFixesDone.includes(fixPt.id)) {
        this.sabotageFixesDone.push(fixPt.id);
        soundEngine.playClick();
        this.spawnParticles(fixPt.x, fixPt.y, '#38BDF8', 12);
      }
      if (this.sabotageFixesDone.length >= 2) {
        this.activeSabotage = null;
        this.sabotageTimer = 0;
        this.sabotageFixesDone = [];
        soundEngine.playTaskComplete();
      }
    }
    this.emitHud();
  }

  public completeHumanTask(stationId: string) {
    const task = this.humanTasks.find((t) => t.stationId === stationId);
    if (task && !task.completed) {
      task.completed = true;
      this.scientistBattery = Math.min(15, this.scientistBattery + 5);
      soundEngine.playTaskComplete();
      const station = TASK_STATIONS.find((s) => s.id === stationId);
      if (station) {
        this.spawnParticles(station.x, station.y, '#10B981', 22);
      }
      if (this.remoteMode) {
        this.remoteSend?.({ type: 'complete_task', stationId });
        this.emitHud();
        return;
      }
      this.checkWinConditions();
      this.emitHud();
    }
  }

  private resolveKillAnimKind(killer: PlayerEntity): KillAnimKind {
    if (killer.isHuman && this.settings.killAnimation !== 'RANDOM') {
      return this.settings.killAnimation;
    }
    if (killer.subRole === 'VIPER') {
      return 'VIBORA';
    }
    const standard: KillAnimKind[] = ['ARMA', 'FACA', 'LINGUA', 'AMASSAR'];
    return standard[Math.floor(Math.random() * standard.length)];
  }

  private executeKill(killer: PlayerEntity, victim: PlayerEntity) {
    // Guardian Angel Shield blocks the kill!
    if (victim.shieldTimer > 0) {
      victim.shieldTimer = 0;
      killer.killCooldown = 10;
      soundEngine.playShieldBlock();
      this.spawnParticles(victim.x, victim.y, '#38BDF8', 26);
      this.shakeIntensity = 7;
      this.emitHud();
      return;
    }

    victim.alive = false;
    victim.inVentId = null;
    victim.hitFlashTimer = 0.25;
    if (victim.isHuman) {
      this.ghostAutoBot = true;
      this.ghostAutoTaskTimer = 0;
    }
    killer.killCooldown = KILL_COOLDOWN_START;
    killer.x = victim.x + (killer.x < victim.x ? -16 : 16);
    killer.y = victim.y;

    const killKind = this.resolveKillAnimKind(killer);
    const isViper = killer.subRole === 'VIPER';
    this.deadBodies.push({
      id: `body_${victim.id}_${Date.now()}`,
      victimId: victim.id,
      club: victim.club,
      color: victim.color,
      x: victim.x,
      y: victim.y,
      roomId: getRoomAt(victim.x, victim.y)?.id || 'corredor',
      diedAt: this.globalTime,
      reported: false,
      isViperDissolving: isViper,
      dissolveRemaining: isViper ? 11 : 999,
      investigated: false,
    });

    // Noisetracker triggers a map-wide siren alert!
    if (victim.subRole === 'NOISETRACKER') {
      this.noiseAlerts.push({
        id: `noise_${Date.now()}`,
        x: victim.x,
        y: victim.y,
        roomName: getRoomNameAt(victim.x, victim.y),
        clubName: victim.club.name,
        timer: 10,
      });
      soundEngine.playNoiseAlert();
    }

    // Witnesses see killer's current appearance (disguise if Shapeshifter!)
    const apparentKillerId = killer.disguiseClub
      ? this.players.find((p) => p.club.id === killer.disguiseClub?.id)?.id || killer.id
      : killer.id;

    for (const witness of this.players) {
      if (!witness.alive || witness.id === killer.id || witness.id === victim.id || witness.isHuman) {
        continue;
      }
      const dist = Math.hypot(witness.x - victim.x, witness.y - victim.y);
      if (dist < 320 && Math.random() < 0.78) {
        witness.aiMemory.sawKill.push(apparentKillerId);
      } else if (dist < 480) {
        witness.aiMemory.sawNearBody[apparentKillerId] = getRoomNameAt(victim.x, victim.y);
      }
    }

    if (killer.isHuman || victim.isHuman) {
      soundEngine.playKillByKind(killKind);
      this.hitstopTimer = 0.055;
      this.shakeIntensity = 15;
      this.callbacks.onKillAnimation?.({
        id: `kill_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        kind: killKind,
        killerClub: killer.disguiseClub || killer.club,
        killerColor: killer.disguiseColor || killer.color,
        victimClub: victim.club,
        victimColor: victim.color,
        useColorSuit: this.settings.useColorSuit,
      });
    } else if (Math.hypot(killer.x - this.camX, killer.y - this.camY) < 600) {
      soundEngine.playKillByKind(killKind);
      this.hitstopTimer = 0.055;
      this.shakeIntensity = 15;
    }

    this.spawnParticles(victim.x, victim.y, isViper ? '#84CC16' : '#EF4444', 24);
    this.checkWinConditions();
    this.emitHud();
  }

  private triggerMeeting(caller: PlayerEntity, reason: 'BODY' | 'EMERGENCY', body: DeadBody | null) {
    if (this.phase !== 'PLAYING') return;
    if (reason === 'EMERGENCY') {
      this.emergencyUsesLeft = Math.max(0, this.emergencyUsesLeft - 1);
      this.emergencyCooldown = EMERGENCY_COOLDOWN_START;
    }
    if (body) body.reported = true;

    const alivePlayers = this.players.filter((p) => p.alive);
    alivePlayers.forEach((p, idx) => {
      const angle = (idx / alivePlayers.length) * Math.PI * 2;
      p.x = EMERGENCY_BUTTON.x + Math.cos(angle) * 94;
      p.y = EMERGENCY_BUTTON.y + Math.sin(angle) * 86;
      p.vx = 0;
      p.vy = 0;
      p.inVentId = null;
      p.ventTimer = 0;
      p.disguiseClub = null;
      p.disguiseColor = null;
      p.disguiseTimer = 0;
      p.invisibleTimer = 0;
      p.windupTimer = 0;
      p.windupTargetId = null;
      p.aiWaypoints = [];
      if (p.role === 'IMPOSTOR') {
        p.killCooldown = Math.max(p.killCooldown, 12);
      }
    });

    this.deadBodies = [];
    this.noiseAlerts = [];
    if (this.activeSabotage === 'REACTOR' || this.activeSabotage === 'O2') {
      this.activeSabotage = null;
      this.sabotageTimer = 0;
      this.sabotageFixesDone = [];
    }

    const locName = body ? getRoomNameAt(body.x, body.y) : 'Cafeteria';
    const initialMsg: ChatMessage = {
      id: `sys_${Date.now()}`,
      senderId: 'system',
      senderClub: null,
      text:
        reason === 'BODY' && body
          ? `${caller.club.name} encontrou o corpo de ${body.club.name} em ${locName}!`
          : `${caller.club.name} apertou o Botão de Emergência na Cafeteria!`,
      timestamp: Date.now(),
    };

    const human = this.getHuman();
    this.meeting = {
      callerClub: caller.club,
      reason,
      victimClub: body ? body.club : null,
      locationName: locName,
      timeRemaining: 42,
      totalDuration: 42,
      messages: [initialMsg],
      votes: {},
      voteWeights: {},
      judgeTargetId: null,
      humanVoted: !human.alive,
      humanGhostVoted: human.alive || human.ghostRole !== 'INFLUENCE',
      resolved: false,
    };

    this.scheduleAiMeetingBehavior(caller, body);

    this.phase = 'MEETING';
    this.clearHeldKeys();
    soundEngine.playWhistleMeeting();
    this.callbacks.onMeetingStart({ ...this.meeting, messages: [...this.meeting.messages] });
    this.emitHud();
  }

  private scheduleAiMeetingBehavior(caller: PlayerEntity, body: DeadBody | null) {
    if (!this.meeting) return;
    const aliveBots = this.players.filter((p) => p.alive && !p.isHuman);
    const aliveAll = this.players.filter((p) => p.alive);

    const clueMessages: Array<{ bot: PlayerEntity; text: string; delay: number }> = [];
    aliveBots.forEach((bot, i) => {
      let text = '';
      if (bot.aiMemory.sawKill.length > 0) {
        const suspect = this.players.find((p) => p.id === bot.aiMemory.sawKill[0] && p.alive);
        if (suspect) text = `VI AO VIVO! ${suspect.club.name} eliminou na minha frente!`;
      } else if (bot.aiMemory.sawVenting.length > 0) {
        const suspect = this.players.find((p) => p.id === bot.aiMemory.sawVenting[0] && p.alive);
        if (suspect) {
          text =
            suspect.subRole === 'ENGINEER'
              ? `${suspect.club.name} entrou no duto — pode ser Engineer ou Impostor!`
              : `${suspect.club.name} saiu do duto agora mesmo!`;
        }
      } else if (Object.keys(bot.aiMemory.sawNearBody).length > 0) {
        const [susId, roomN] = Object.entries(bot.aiMemory.sawNearBody)[0];
        const suspect = this.players.find((p) => p.id === susId && p.alive);
        if (suspect) text = `${suspect.club.name} estava perto de ${roomN}... suspeito!`;
      }

      if (!text) {
        const rName = ROOMS[Math.floor(Math.random() * ROOMS.length)].name;
        if (bot.role === 'IMPOSTOR') {
          const innocent = aliveAll.find((p) => p.role === 'CREWMATE' && p.id !== bot.id);
          const deflects = [
            `Eu tava fazendo task em ${rName}, confia!`,
            `Vi ${innocent ? innocent.club.name : caller.club.name} muito quieto perto de Electrical...`,
            `Não fui eu! ${bot.club.chant}`,
          ];
          text = deflects[i % deflects.length];
        } else {
          const lines = [
            `Eu tava em ${rName} fazendo minhas tasks.`,
            body ? `Alguém passou por ${getRoomNameAt(body.x, body.y)}?` : `O que o Detective descobriu?`,
            `Sem certeza ainda, melhor pular ou ouvir o Judge.`,
          ];
          text = lines[i % lines.length];
        }
      }
      if (i < 6) clueMessages.push({ bot, text, delay: 1.2 + i * 2.0 });
    });

    let elapsed = 0;
    const posted = new Set<number>();
    const botsVoted = new Set<string>();

    const interval = window.setInterval(() => {
      if (this.phase !== 'MEETING' || !this.meeting) {
        window.clearInterval(interval);
        return;
      }
      elapsed += 0.25;

      clueMessages.forEach((item, idx) => {
        if (!posted.has(idx) && elapsed >= item.delay) {
          posted.add(idx);
          this.meeting!.messages.push({
            id: `chat_${item.bot.id}_${Date.now()}_${idx}`,
            senderId: item.bot.id,
            senderClub: item.bot.club,
            text: item.text,
            timestamp: Date.now(),
          });
          soundEngine.playClick();
          this.callbacks.onMeetingUpdate({
            ...this.meeting!,
            messages: [...this.meeting!.messages],
            votes: { ...this.meeting!.votes },
          });
        }
      });

      aliveBots.forEach((bot, idx) => {
        const voteTime = 5 + idx * 1.1;
        if (!botsVoted.has(bot.id) && elapsed >= voteTime) {
          botsVoted.add(bot.id);
          let target: string | 'SKIP' = 'SKIP';
          if (bot.role === 'CREWMATE') {
            const killSus = bot.aiMemory.sawKill.find((id) => aliveAll.some((p) => p.id === id));
            const ventSus = bot.aiMemory.sawVenting.find((id) => aliveAll.some((p) => p.id === id));
            const nearSus = Object.keys(bot.aiMemory.sawNearBody).find((id) =>
              aliveAll.some((p) => p.id === id)
            );
            if (killSus) target = killSus;
            else if (ventSus && Math.random() < 0.65) target = ventSus;
            else if (nearSus && Math.random() < 0.65) target = nearSus;
            else if (Math.random() < 0.3) {
              const candidates = aliveAll.filter((p) => p.id !== bot.id);
              if (candidates.length > 0) {
                target = candidates[Math.floor(Math.random() * candidates.length)].id;
              }
            }
          } else {
            const crewTargets = aliveAll.filter((p) => p.role === 'CREWMATE');
            if (crewTargets.length > 0 && Math.random() < 0.75) {
              target = crewTargets[Math.floor(Math.random() * crewTargets.length)].id;
            }
          }
          this.meeting!.votes[bot.id] = target;
          this.meeting!.voteWeights[bot.id] = 1;
          soundEngine.playVote();
          this.callbacks.onMeetingUpdate({
            ...this.meeting!,
            messages: [...this.meeting!.messages],
            votes: { ...this.meeting!.votes },
          });
        }
      });
    }, 250);
  }

  public sendHumanChat(text: string) {
    if (this.phase !== 'MEETING' || !this.meeting) return;
    const human = this.getHuman();
    if (!human.alive || !text.trim()) return;
    if (this.remoteMode) {
      soundEngine.playClick();
      this.remoteSend?.({ type: 'meeting_chat', text: text.trim().slice(0, 120) });
      return;
    }
    this.meeting.messages.push({
      id: `human_${Date.now()}`,
      senderId: human.id,
      senderClub: human.club,
      text: text.trim().slice(0, 120),
      timestamp: Date.now(),
    });
    soundEngine.playClick();
    this.callbacks.onMeetingUpdate({
      ...this.meeting,
      messages: [...this.meeting.messages],
      votes: { ...this.meeting.votes },
    });
  }

  public castHumanVote(targetId: string | 'SKIP', useJudgeVerdict = false) {
    if (this.phase !== 'MEETING' || !this.meeting) return;
    const human = this.getHuman();
    if (this.remoteMode) {
      soundEngine.playVote();
      this.remoteSend?.({ type: 'meeting_vote', targetId, useJudgeVerdict });
      return;
    }

    // Influence Ghost Vote when dead
    if (!human.alive && human.ghostRole === 'INFLUENCE' && !this.meeting.humanGhostVoted) {
      this.meeting.votes['ghost_influence'] = targetId;
      this.meeting.voteWeights['ghost_influence'] = 1;
      this.meeting.humanGhostVoted = true;
      soundEngine.playVote();
      this.callbacks.onMeetingUpdate({
        ...this.meeting,
        messages: [...this.meeting.messages],
        votes: { ...this.meeting.votes },
      });
      return;
    }

    if (!human.alive || this.meeting.humanVoted) return;

    let weight = 1;
    if (useJudgeVerdict && human.subRole === 'JUDGE' && !human.judgeUsed && targetId !== 'SKIP') {
      human.judgeUsed = true;
      weight = 2;
      this.meeting.judgeTargetId = targetId;
      const tClub = this.players.find((p) => p.id === targetId)?.club.name || 'Suspeito';
      this.meeting.messages.push({
        id: `judge_${Date.now()}`,
        senderId: 'system',
        senderClub: null,
        text: `VEREDITO DO JUIZ (${human.club.name}): Peso 2x aplicado contra ${tClub}!`,
        timestamp: Date.now(),
      });
    }

    this.meeting.votes[human.id] = targetId;
    this.meeting.voteWeights[human.id] = weight;
    this.meeting.humanVoted = true;
    soundEngine.playVote();
    this.callbacks.onMeetingUpdate({
      ...this.meeting,
      messages: [...this.meeting.messages],
      votes: { ...this.meeting.votes },
    });
  }

  private resolveMeetingVotes() {
    if (!this.meeting || this.meeting.resolved) return;
    this.meeting.resolved = true;

    const tally: Record<string, number> = { SKIP: 0 };
    for (const [voterId, choice] of Object.entries(this.meeting.votes)) {
      const w = this.meeting.voteWeights[voterId] || 1;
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

    let ejectedPlayer: PlayerEntity | null = null;
    let reasonText = 'Ninguém foi ejetado (Empate).';

    if (tie) {
      reasonText = 'Ninguém foi ejetado (Empate na votação).';
    } else if (topId === 'SKIP' || topCount === 0) {
      reasonText = 'Ninguém foi ejetado (Pularam o voto).';
    } else {
      ejectedPlayer = this.players.find((p) => p.id === topId) || null;
      if (ejectedPlayer) {
        ejectedPlayer.alive = false;
        reasonText =
          ejectedPlayer.role === 'IMPOSTOR'
            ? `${ejectedPlayer.club.name} ERA o Impostor (${ejectedPlayer.subRole})!`
            : `${ejectedPlayer.club.name} NÃO era o Impostor.`;
      }
    }

    for (const p of this.players) {
      p.aiMemory.sawNearBody = {};
      p.aiMemory.sawVenting = [];
      p.aiMemory.sawKill = [];
    }

    const remainingImpostors = this.players.filter((p) => p.alive && p.role === 'IMPOSTOR').length;

    this.phase = 'EJECTION';
    this.ejectionTimer = 3.4;
    soundEngine.playEject();
    this.callbacks.onEjection({
      ejectedClub: ejectedPlayer ? ejectedPlayer.club : null,
      wasImpostor: ejectedPlayer ? ejectedPlayer.role === 'IMPOSTOR' : false,
      reasonText,
      remainingImpostors,
    });
    this.emitHud();
  }

  private checkWinConditions(): boolean {
    if (this.phase === 'GAME_OVER' || this.phase === 'TITLE_MENU') return false;

    const aliveCrew = this.players.filter((p) => p.alive && p.role === 'CREWMATE').length;
    const aliveImps = this.players.filter((p) => p.alive && p.role === 'IMPOSTOR').length;

    if (aliveImps === 0) {
      this.endMatch('CREW', 'Todos os Impostores foram ejetados de The Skeld!');
      return true;
    }

    if (aliveImps >= aliveCrew) {
      this.endMatch('IMPOSTOR', 'Os Impostores tomaram o controle da nave!');
      return true;
    }

    const human = this.getHuman();
    const humanDone = this.humanTasks.filter((t) => t.completed).length;
    const humanTotal = human.role === 'CREWMATE' ? this.humanTasks.length : 0;
    const totalNeeded = humanTotal + this.botTotalTasks;
    const totalDone = (human.role === 'CREWMATE' ? humanDone : 0) + this.botTaskProgress;

    if (totalNeeded > 0 && totalDone >= totalNeeded) {
      this.endMatch('CREW', 'Todas as tasks de The Skeld foram concluídas!');
      return true;
    }

    return false;
  }

  private endMatch(winner: 'CREW' | 'IMPOSTOR', reason: string) {
    this.winner = winner;
    this.winReason = reason;
    this.phase = 'GAME_OVER';
    this.clearHeldKeys();
    const human = this.getHuman();
    const humanWon =
      (winner === 'CREW' && human.role === 'CREWMATE') ||
      (winner === 'IMPOSTOR' && human.role === 'IMPOSTOR');
    soundEngine.playVictory(humanWon);
    this.emitHud();
  }

  private update(dt: number) {
    this.globalTime += dt;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateParticles(dt * 0.2);
      return;
    }

    if (this.shakeIntensity > 0) {
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 36);
    }

    this.updateParticles(dt);

    if (this.phase === 'TITLE_MENU') {
      this.titlePanAngle += dt * 0.17;
      this.camX = 1200 + Math.cos(this.titlePanAngle) * 560;
      this.camY = 672 + Math.sin(this.titlePanAngle * 0.85) * 280;
      this.updateAttractBots(dt);
      return;
    }

    if (this.remoteMode) {
      if (this.phase === 'PLAYING') {
        this.updateHumanPlayer(dt);
        const human = this.getHuman();
        if (human) {
          const spectated =
            !human.alive && this.spectateTargetId
              ? this.players.find((p) => p.id === this.spectateTargetId && p.alive) || null
              : null;
          if (this.spectateTargetId && !spectated) {
            this.spectateTargetId = null;
          }
          const camTarget = spectated || human;
          const lerpCam = 1 - Math.pow(0.001, dt);
          this.camX += (camTarget.x - this.camX) * lerpCam;
          this.camY += (camTarget.y - this.camY) * lerpCam;

          this.remoteMoveTimer += dt;
          if (this.remoteMoveTimer >= 0.05) {
            this.remoteMoveTimer = 0;
            this.remoteSend?.({
              type: 'move',
              x: human.x,
              y: human.y,
              vx: human.vx,
              vy: human.vy,
              facing: human.facing,
              walkPhase: human.walkPhase,
            });
          }
        }

        // Smoothly interpolate all remote players/bots toward server position
        const remoteLerp = Math.min(1, dt * 16);
        for (const p of this.players) {
          if (p.isHuman) continue;
          p.x += (p.aiTargetX - p.x) * remoteLerp;
          p.y += (p.aiTargetY - p.y) * remoteLerp;
        }

        this.hudSyncTimer += dt;
        if (this.hudSyncTimer >= 0.1) {
          this.hudSyncTimer = 0;
          this.emitHud();
        }
      }
      return;
    }

    if (this.phase === 'ROLE_REVEAL') {
      this.roleRevealTimer -= dt;
      if (this.roleRevealTimer <= 0) {
        this.phase = 'PLAYING';
        this.emitHud();
      }
      return;
    }

    if (this.phase === 'MEETING' && this.meeting) {
      if (!this.meeting.resolved) {
        const aliveCount = this.players.filter((p) => p.alive).length;
        const votesCast = Object.keys(this.meeting.votes).filter((k) => k !== 'ghost_influence').length;
        this.meeting.timeRemaining = Math.max(0, this.meeting.timeRemaining - dt);
        if (votesCast >= aliveCount || this.meeting.timeRemaining <= 0) {
          this.resolveMeetingVotes();
        }
      }
      return;
    }

    if (this.phase === 'EJECTION') {
      this.ejectionTimer -= dt;
      if (this.ejectionTimer <= 0) {
        if (!this.checkWinConditions()) {
          this.phase = 'PLAYING';
          this.emitHud();
        }
      }
      return;
    }

    if (this.phase !== 'PLAYING') return;

    const humanPre = this.getHuman();
    const stepCount = humanPre && !humanPre.alive ? this.simSpeed : 1;

    for (let s = 0; s < stepCount; s++) {
      if (this.phase !== 'PLAYING') break;
      this.stepSinglePlayerPlaying(dt);
    }

    const human = this.getHuman();
    if (human) {
      const spectated =
        !human.alive && this.spectateTargetId
          ? this.players.find((p) => p.id === this.spectateTargetId && p.alive) || null
          : null;
      if (this.spectateTargetId && !spectated) {
        this.spectateTargetId = null;
      }
      const camTarget = spectated || human;
      const lerp = 1 - Math.pow(0.001, dt);
      this.camX += (camTarget.x - this.camX) * lerp;
      this.camY += (camTarget.y - this.camY) * lerp;
    }

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.1) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  private stepSinglePlayerPlaying(dt: number) {
    if (this.emergencyCooldown > 0) this.emergencyCooldown = Math.max(0, this.emergencyCooldown - dt);
    if (this.sabotageCooldown > 0) this.sabotageCooldown = Math.max(0, this.sabotageCooldown - dt);
    this.scientistBattery = Math.min(15, this.scientistBattery + dt * 0.25);

    if (this.activeSabotage === 'REACTOR' || this.activeSabotage === 'O2') {
      this.sabotageTimer -= dt;
      if (this.sabotageTimer <= 0) {
        this.endMatch(
          'IMPOSTOR',
          this.activeSabotage === 'REACTOR'
            ? 'O Reator explodiu! Os Impostores sabotaram a nave!'
            : 'Acabou o Oxigênio em The Skeld!'
        );
        return;
      }
    }

    // Update Viper dissolving bodies & Noisetracker alerts
    for (let i = this.deadBodies.length - 1; i >= 0; i--) {
      const b = this.deadBodies[i];
      if (!b.reported && b.isViperDissolving) {
        b.dissolveRemaining -= dt;
        if (Math.random() < 0.35) {
          this.spawnParticles(b.x, b.y, '#84CC16', 1);
        }
        if (b.dissolveRemaining <= 0) {
          this.deadBodies.splice(i, 1);
        }
      }
    }

    for (let i = this.noiseAlerts.length - 1; i >= 0; i--) {
      this.noiseAlerts[i].timer -= dt;
      if (this.noiseAlerts[i].timer <= 0) {
        this.noiseAlerts.splice(i, 1);
      }
    }

    // Tick sub-role timers on all players
    for (const p of this.players) {
      if (p.abilityCooldown > 0) p.abilityCooldown = Math.max(0, p.abilityCooldown - dt);
      if (p.disguiseTimer > 0) {
        p.disguiseTimer -= dt;
        if (p.disguiseTimer <= 0) {
          p.disguiseClub = null;
          p.disguiseTimer = 0;
        }
      }
      if (p.invisibleTimer > 0) p.invisibleTimer = Math.max(0, p.invisibleTimer - dt);
      if (p.shieldTimer > 0) p.shieldTimer = Math.max(0, p.shieldTimer - dt);
      if (p.trackedTimer > 0) p.trackedTimer = Math.max(0, p.trackedTimer - dt);
      if (p.influenceBuffTimer > 0) p.influenceBuffTimer = Math.max(0, p.influenceBuffTimer - dt);
    }

    this.updateHumanPlayer(dt);
    this.updateAiBots(dt);
  }

  private updateAttractBots(dt: number) {
    for (const bot of this.players) {
      if (bot.aiWaitTimer > 0) {
        bot.aiWaitTimer -= dt;
        bot.vx = 0;
        bot.vy = 0;
        if (bot.aiWaitTimer <= 0) {
          const dest = ROOMS[Math.floor(Math.random() * ROOMS.length)];
          const tx = dest.x + 50 + Math.random() * (dest.w - 100);
          const ty = dest.y + 50 + Math.random() * (dest.h - 100);
          bot.aiWaypoints = findWaypointPath(bot.x, bot.y, tx, ty);
        }
        continue;
      }
      this.moveBotAlongPath(bot, 175, dt);
      if (bot.aiWaypoints.length === 0) {
        bot.aiWaitTimer = 1 + Math.random() * 2.5;
      }
    }
  }

  private updateHumanPlayer(dt: number) {
    const human = this.getHuman();
    if (!human) return;
    if (human.killCooldown > 0) human.killCooldown = Math.max(0, human.killCooldown - dt);
    if (human.hitFlashTimer > 0) human.hitFlashTimer = Math.max(0, human.hitFlashTimer - dt);

    if (human.inVentId) {
      human.vx = 0;
      human.vy = 0;
      if (human.subRole === 'ENGINEER') {
        human.ventTimer -= dt;
        if (human.ventTimer <= 0) {
          this.exitVent(human);
        }
      }
      return;
    }

    let ix = this.joyX;
    let iy = this.joyY;
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) iy -= 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) iy += 1;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) ix -= 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) ix += 1;

    const len = Math.hypot(ix, iy);
    if (!human.alive && this.ghostAutoBot && len < 0.05) {
      this.updateGhostAutoBot(human, dt);
      return;
    }

    if (len > 1) {
      ix /= len;
      iy /= len;
    }

    let speed = !human.alive ? GHOST_SPEED : human.role === 'IMPOSTOR' ? IMPOSTOR_SPEED : PLAYER_SPEED;
    if (human.influenceBuffTimer > 0) speed *= 1.25;

    human.vx = ix * speed;
    human.vy = iy * speed;

    if (Math.abs(ix) > 0.05) human.facing = ix < 0 ? -1 : 1;

    if (len > 0.05) {
      human.walkPhase += dt * 14;
      this.stepSoundTimer += dt;
      if (human.alive && this.stepSoundTimer >= 0.28) {
        this.stepSoundTimer = 0;
        soundEngine.playStep();
      }
    } else {
      human.walkPhase = 0;
    }

    const nx = human.x + human.vx * dt;
    const ny = human.y + human.vy * dt;

    if (!human.alive) {
      human.x = Math.min(WORLD_WIDTH - 80, Math.max(80, nx));
      human.y = Math.min(WORLD_HEIGHT - 80, Math.max(80, ny));
    } else {
      if (isCircleWalkable(nx, human.y, PLAYER_RADIUS)) human.x = nx;
      if (isCircleWalkable(human.x, ny, PLAYER_RADIUS)) human.y = ny;
    }
  }

  private updateGhostAutoBot(human: PlayerEntity, dt: number) {
    // 1. Prioritize incomplete Crewmate tasks
    if (human.role === 'CREWMATE') {
      const nextTask = this.humanTasks.find((t) => !t.completed);
      if (nextTask) {
        const station = TASK_STATIONS.find((s) => s.id === nextTask.stationId);
        if (station) {
          const dx = station.x - human.x;
          const dy = station.y - human.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 22) {
            const spd = GHOST_SPEED * 0.86;
            human.vx = (dx / dist) * spd;
            human.vy = (dy / dist) * spd;
            human.facing = human.vx < 0 ? -1 : 1;
            human.walkPhase += dt * 6;
            human.x = Math.min(WORLD_WIDTH - 80, Math.max(80, human.x + human.vx * dt));
            human.y = Math.min(WORLD_HEIGHT - 80, Math.max(80, human.y + human.vy * dt));
            this.ghostAutoTaskTimer = 0;
          } else {
            human.vx = 0;
            human.vy = 0;
            human.walkPhase += dt * 3;
            this.ghostAutoTaskTimer += dt;
            if (this.ghostAutoTaskTimer >= 1.35) {
              this.ghostAutoTaskTimer = 0;
              this.completeHumanTask(nextTask.stationId);
            }
          }
          return;
        }
      }

      // 2. If Guardian Angel or Influence cooldown ready, fly to nearest alive crewmate and use ability
      const abilityReady = (this.remoteMode ? this.remoteAbilityCooldown : human.abilityCooldown) <= 0;
      if ((human.ghostRole === 'GUARDIAN_ANGEL' || human.ghostRole === 'INFLUENCE') && abilityReady) {
        const ally = this.players.find((p) => p.alive && p.role === 'CREWMATE' && !p.isHuman);
        if (ally) {
          const dx = ally.x - human.x;
          const dy = ally.y - human.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 60) {
            const spd = GHOST_SPEED * 0.86;
            human.vx = (dx / dist) * spd;
            human.vy = (dy / dist) * spd;
            human.facing = human.vx < 0 ? -1 : 1;
            human.walkPhase += dt * 6;
            human.x = Math.min(WORLD_WIDTH - 80, Math.max(80, human.x + human.vx * dt));
            human.y = Math.min(WORLD_HEIGHT - 80, Math.max(80, human.y + human.vy * dt));
          } else {
            this.handleSpecialAbility();
          }
          return;
        }
      }
    }

    // 3. Patrol freely across The Skeld rooms as an active ghost bot
    if (human.aiWaypoints.length === 0) {
      const r = ROOMS[Math.floor(Math.random() * ROOMS.length)];
      human.aiWaypoints = [{ x: r.x + r.w / 2, y: r.y + r.h / 2 }];
    }
    const wp = human.aiWaypoints[0];
    const dx = wp.x - human.x;
    const dy = wp.y - human.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 24) {
      human.aiWaypoints.shift();
      human.vx = 0;
      human.vy = 0;
    } else {
      const spd = GHOST_SPEED * 0.72;
      human.vx = (dx / dist) * spd;
      human.vy = (dy / dist) * spd;
      human.facing = human.vx < 0 ? -1 : 1;
      human.walkPhase += dt * 5;
      human.x = Math.min(WORLD_WIDTH - 80, Math.max(80, human.x + human.vx * dt));
      human.y = Math.min(WORLD_HEIGHT - 80, Math.max(80, human.y + human.vy * dt));
    }
  }

  private updateAiBots(dt: number) {
    for (const bot of this.players) {
      if (bot.isHuman) continue;
      if (bot.hitFlashTimer > 0) bot.hitFlashTimer = Math.max(0, bot.hitFlashTimer - dt);

      if (!bot.alive) {
        bot.walkPhase += dt * 4;
        if (bot.aiWaypoints.length === 0) {
          const r = ROOMS[Math.floor(Math.random() * ROOMS.length)];
          bot.aiWaypoints = [{ x: r.x + r.w / 2, y: r.y + r.h / 2 }];
        }
        const wp = bot.aiWaypoints[0];
        const dx = wp.x - bot.x;
        const dy = wp.y - bot.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 20) bot.aiWaypoints.shift();
        else {
          bot.x += (dx / dist) * 120 * dt;
          bot.y += (dy / dist) * 120 * dt;
          bot.facing = dx < 0 ? -1 : 1;
        }
        continue;
      }

      if (bot.killCooldown > 0) bot.killCooldown = Math.max(0, bot.killCooldown - dt);

      if (bot.inVentId) {
        bot.aiWaitTimer -= dt;
        if (bot.aiWaitTimer <= 0) {
          const curVent = VENTS.find((v) => v.id === bot.inVentId);
          if (curVent) {
            const nextId = curVent.linkedIds[Math.floor(Math.random() * curVent.linkedIds.length)];
            const destVent = VENTS.find((v) => v.id === nextId);
            if (destVent) {
              bot.x = destVent.x;
              bot.y = destVent.y;
            }
          }
          bot.inVentId = null;
          bot.aiWaypoints = [];
          bot.aiWaitTimer = 0.5;
        }
        continue;
      }

      // Witness venting
      for (const other of this.players) {
        if (other.id !== bot.id && other.inVentId && bot.role === 'CREWMATE') {
          if (Math.hypot(other.x - bot.x, other.y - bot.y) < 310) {
            const apparentId = other.disguiseClub
              ? this.players.find((p) => p.club.id === other.disguiseClub?.id)?.id || other.id
              : other.id;
            if (!bot.aiMemory.sawVenting.includes(apparentId)) {
              bot.aiMemory.sawVenting.push(apparentId);
            }
          }
        }
      }

      if (bot.role === 'CREWMATE') {
        const seenBody = this.deadBodies.find(
          (b) => !b.reported && Math.hypot(b.x - bot.x, b.y - bot.y) < 210
        );
        if (seenBody && Math.random() < 0.08) {
          this.triggerMeeting(bot, 'BODY', seenBody);
          return;
        }
      }

      if (bot.role === 'IMPOSTOR' && bot.windupTimer > 0) {
        bot.windupTimer -= dt;
        bot.vx = 0;
        bot.vy = 0;
        if (bot.windupTimer <= 0) {
          const target = this.players.find((p) => p.id === bot.windupTargetId && p.alive);
          bot.windupTargetId = null;
          if (target && Math.hypot(target.x - bot.x, target.y - bot.y) <= KILL_RANGE + 35) {
            this.executeKill(bot, target);
            if (bot.subRole === 'PHANTOM' && bot.abilityCooldown <= 0) {
              bot.invisibleTimer = 6;
              bot.abilityCooldown = 20;
            } else {
              const nearVent = this.getNearbyVent(bot);
              if (nearVent && Math.random() < 0.7) {
                bot.inVentId = nearVent.id;
                bot.x = nearVent.x;
                bot.y = nearVent.y;
                bot.aiWaitTimer = 1.4;
              }
            }
          }
        }
        continue;
      }

      if (bot.role === 'IMPOSTOR') {
        if (!this.activeSabotage && this.sabotageCooldown <= 0 && Math.random() < 0.004) {
          const sabs: Array<Exclude<SabotageKind, null>> = ['LIGHTS', 'REACTOR', 'O2', 'COMMS'];
          this.startSabotage(sabs[Math.floor(Math.random() * sabs.length)]);
        }

        if (bot.subRole === 'SHAPESHIFTER' && bot.abilityCooldown <= 0 && Math.random() < 0.004) {
          const crewPool = this.players.filter((p) => p.alive && p.role === 'CREWMATE');
          if (crewPool.length > 0) {
            bot.disguiseClub = crewPool[Math.floor(Math.random() * crewPool.length)].club;
            bot.disguiseTimer = 16;
            bot.abilityCooldown = 24;
          }
        }

        if (bot.killCooldown <= 0) {
          const potentialTargets = this.players.filter(
            (p) => p.alive && p.role === 'CREWMATE' && Math.hypot(p.x - bot.x, p.y - bot.y) < 280
          );
          for (const target of potentialTargets) {
            const witnesses = this.players.filter(
              (w) =>
                w.alive &&
                w.id !== bot.id &&
                w.id !== target.id &&
                w.role === 'CREWMATE' &&
                Math.hypot(w.x - target.x, w.y - target.y) < 290
            );
            if (witnesses.length === 0) {
              const dist = Math.hypot(target.x - bot.x, target.y - bot.y);
              if (dist <= KILL_RANGE - 10) {
                bot.windupTimer = target.isHuman ? 0.42 : 0.25;
                bot.windupTargetId = target.id;
                break;
              } else {
                bot.aiWaypoints = [{ x: target.x, y: target.y }];
              }
            }
          }
        }
      }

      if (
        bot.role === 'CREWMATE' &&
        this.activeSabotage &&
        bot.aiState !== 'FIXING_SABOTAGE' &&
        Math.random() < 0.04
      ) {
        const fixOpts = SABOTAGE_FIX_POINTS.filter(
          (f) => f.kind === this.activeSabotage && !this.sabotageFixesDone.includes(f.id)
        );
        if (fixOpts.length > 0) {
          const pick = fixOpts[Math.floor(Math.random() * fixOpts.length)];
          bot.aiState = 'FIXING_SABOTAGE';
          bot.aiWaypoints = findWaypointPath(bot.x, bot.y, pick.x, pick.y);
          bot.aiWaitTimer = 0;
        }
      }

      if (bot.aiWaitTimer > 0) {
        bot.aiWaitTimer -= dt;
        bot.vx = 0;
        bot.vy = 0;
        if (bot.aiWaitTimer <= 0) {
          if (bot.aiState === 'TASKING' && bot.role === 'CREWMATE') {
            this.botTaskProgress = Math.min(this.botTotalTasks, this.botTaskProgress + 1);
            this.checkWinConditions();
          } else if (bot.aiState === 'FIXING_SABOTAGE' && this.activeSabotage) {
            const nearFix = this.getNearbySabotageFix(bot);
            if (nearFix) this.resolveSabotageFix(nearFix);
          }

          bot.aiState = 'PATROL';
          const station = TASK_STATIONS[Math.floor(Math.random() * TASK_STATIONS.length)];
          const jitterX = (Math.random() - 0.5) * 24;
          const jitterY = (Math.random() - 0.5) * 24;
          bot.aiWaypoints = findWaypointPath(bot.x, bot.y, station.x + jitterX, station.y + jitterY);
        }
        continue;
      }

      const spd =
        (bot.role === 'IMPOSTOR' ? IMPOSTOR_SPEED * 0.92 : PLAYER_SPEED * 0.88) *
        (bot.influenceBuffTimer > 0 ? 1.25 : 1);
      this.moveBotAlongPath(bot, spd, dt);
      if (bot.aiWaypoints.length === 0) {
        if (bot.aiState === 'FIXING_SABOTAGE') {
          bot.aiWaitTimer = 1.1;
        } else {
          bot.aiState = 'TASKING';
          bot.aiWaitTimer = 1.8 + Math.random() * 2.2;
        }
      }
    }
  }

  private moveBotAlongPath(bot: PlayerEntity, speed: number, dt: number) {
    if (bot.aiWaypoints.length === 0) {
      bot.vx = 0;
      bot.vy = 0;
      bot.walkPhase = 0;
      return;
    }

    const wp = bot.aiWaypoints[0];
    const dx = wp.x - bot.x;
    const dy = wp.y - bot.y;
    const dist = Math.hypot(dx, dy);

    if (dist < 18) {
      bot.aiWaypoints.shift();
      return;
    }

    const vx = (dx / dist) * speed;
    const vy = (dy / dist) * speed;
    bot.vx = vx;
    bot.vy = vy;
    if (Math.abs(vx) > 5) bot.facing = vx < 0 ? -1 : 1;
    bot.walkPhase += dt * 12;

    const nx = bot.x + vx * dt;
    const ny = bot.y + vy * dt;

    let moved = false;
    if (isCircleWalkable(nx, bot.y, PLAYER_RADIUS * 0.8)) {
      bot.x = nx;
      moved = true;
    }
    if (isCircleWalkable(bot.x, ny, PLAYER_RADIUS * 0.8)) {
      bot.y = ny;
      moved = true;
    }
    if (!moved) {
      bot.aiWaypoints = [];
      bot.aiWaitTimer = 0.35;
    }
  }

  private spawnParticles(x: number, y: number, color: string, count: number) {
    let spawned = 0;
    for (const p of this.particles) {
      if (!p.active) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 45 + Math.random() * 140;
        p.active = true;
        p.x = x;
        p.y = y;
        p.vx = Math.cos(ang) * spd;
        p.vy = Math.sin(ang) * spd;
        p.life = 0.35 + Math.random() * 0.35;
        p.maxLife = p.life;
        p.size = 3 + Math.random() * 4;
        p.color = color;
        spawned++;
        if (spawned >= count) break;
      }
    }
  }

  private updateParticles(dt: number) {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.92;
      p.vy *= 0.92;
    }
  }

  // Proximity helpers
  private getNearbyTask(p: PlayerEntity): AssignedTask | null {
    for (const t of this.humanTasks) {
      if (t.completed) continue;
      const st = TASK_STATIONS.find((s) => s.id === t.stationId);
      if (st && Math.hypot(p.x - st.x, p.y - st.y) <= INTERACT_RANGE) return t;
    }
    return null;
  }

  private getNearbyBody(p: PlayerEntity): DeadBody | null {
    for (const b of this.deadBodies) {
      if (!b.reported && Math.hypot(p.x - b.x, p.y - b.y) <= INTERACT_RANGE + 25) return b;
    }
    return null;
  }

  private getNearbyVent(p: PlayerEntity): VentDef | null {
    for (const v of VENTS) {
      if (Math.hypot(p.x - v.x, p.y - v.y) <= INTERACT_RANGE - 10) return v;
    }
    return null;
  }

  private getNearbySabotageFix(p: PlayerEntity): SabotageFixPoint | null {
    if (!this.activeSabotage) return null;
    for (const f of SABOTAGE_FIX_POINTS) {
      if (f.kind !== this.activeSabotage) continue;
      if ((f.kind === 'REACTOR' || f.kind === 'O2') && this.sabotageFixesDone.includes(f.id)) {
        continue;
      }
      if (Math.hypot(p.x - f.x, p.y - f.y) <= INTERACT_RANGE + 12) return f;
    }
    return null;
  }

  private getNearbyAliveCrewmate(p: PlayerEntity): PlayerEntity | null {
    let best: PlayerEntity | null = null;
    let bestD = 120;
    for (const o of this.players) {
      if (!o.alive || o.id === p.id || o.role !== 'CREWMATE') continue;
      const d = Math.hypot(o.x - p.x, o.y - p.y);
      if (d <= bestD) {
        bestD = d;
        best = o;
      }
    }
    return best;
  }

  private getNearbyAnyPlayer(p: PlayerEntity): PlayerEntity | null {
    let best: PlayerEntity | null = null;
    let bestD = 120;
    for (const o of this.players) {
      if (!o.alive || o.id === p.id || o.invisibleTimer > 0) continue;
      const d = Math.hypot(o.x - p.x, o.y - p.y);
      if (d <= bestD) {
        bestD = d;
        best = o;
      }
    }
    return best;
  }

  private canUseEmergency(p: PlayerEntity): boolean {
    if (!p.alive || this.activeSabotage || this.emergencyCooldown > 0 || this.emergencyUsesLeft <= 0) {
      return false;
    }
    return Math.hypot(p.x - EMERGENCY_BUTTON.x, p.y - EMERGENCY_BUTTON.y) <= EMERGENCY_BUTTON.radius + 35;
  }

  private getKillTarget(killer: PlayerEntity): PlayerEntity | null {
    let best: PlayerEntity | null = null;
    let bestDist = KILL_RANGE;
    for (const p of this.players) {
      if (!p.alive || p.id === killer.id || p.role === 'IMPOSTOR' || p.inVentId) continue;
      const d = Math.hypot(p.x - killer.x, p.y - killer.y);
      if (d <= bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  private emitHud() {
    const human = this.getHuman();
    if (!human) return;
    const tasksDone = this.humanTasks.filter((t) => t.completed).length;
    const humanTotal = human.role === 'CREWMATE' ? this.humanTasks.length : 0;
    const totalDone = (human.role === 'CREWMATE' ? tasksDone : 0) + this.botTaskProgress;
    const totalNeeded = Math.max(1, humanTotal + this.botTotalTasks);

    const distSec = Math.hypot(human.x - SECURITY_CONSOLE.x, human.y - SECURITY_CONSOLE.y);
    const trackedEntity = this.players.find((p) => p.alive && p.trackedTimer > 0);
    const nearbyTarget = !human.alive
      ? this.getNearbyAliveCrewmate(human)
      : this.getNearbyAnyPlayer(human);

    this.callbacks.onHudUpdate({
      phase: this.phase,
      humanRole: human.role,
      humanSubRole: human.subRole,
      humanGhostRole: human.ghostRole,
      humanAlive: human.alive,
      humanClub: human.club,
      humanColor: human.color,
      currentRoomName: getRoomNameAt(human.x, human.y),
      tasksCompleted: tasksDone,
      totalTasks: this.humanTasks.length,
      globalCrewProgress:
        this.activeSabotage === 'COMMS'
          ? 0
          : this.remoteMode
          ? this.remoteGlobalProgress
          : Math.min(1, totalDone / totalNeeded),
      nearbyTask: human.role === 'CREWMATE' ? this.getNearbyTask(human) : null,
      nearbyBody: this.getNearbyBody(human),
      nearbyEmergency: this.canUseEmergency(human),
      nearbySecurityCams: human.alive && distSec <= INTERACT_RANGE && this.activeSabotage !== 'COMMS',
      nearbyVent:
        human.alive && (human.role === 'IMPOSTOR' || human.subRole === 'ENGINEER')
          ? this.getNearbyVent(human)
          : null,
      nearbySabotageFix: human.alive ? this.getNearbySabotageFix(human) : null,
      nearbyPlayer: nearbyTarget ? { id: nearbyTarget.id, club: nearbyTarget.club } : null,
      inVentId: human.inVentId,
      ventTimeLeft: Math.ceil(this.remoteMode ? this.remoteVentTimeLeft : human.ventTimer),
      killTargetClub:
        human.alive && human.role === 'IMPOSTOR' ? this.getKillTarget(human)?.club || null : null,
      killCooldown: Math.ceil(this.remoteMode ? this.remoteKillCooldown : human.killCooldown),
      abilityCooldown: Math.ceil(this.remoteMode ? this.remoteAbilityCooldown : human.abilityCooldown),
      scientistBattery: Math.ceil(this.scientistBattery),
      disguisedAs: human.disguiseClub,
      disguiseTimeLeft: Math.ceil(this.remoteMode ? this.remoteDisguiseTimeLeft : human.disguiseTimer),
      isInvisible: human.invisibleTimer > 0,
      invisibleTimeLeft: Math.ceil(this.remoteMode ? this.remoteInvisibleTimeLeft : human.invisibleTimer),
      trackedPlayer:
        trackedEntity && this.activeSabotage !== 'COMMS'
          ? {
              id: trackedEntity.id,
              club: trackedEntity.disguiseClub || trackedEntity.club,
              normX: trackedEntity.x / WORLD_WIDTH,
              normY: trackedEntity.y / WORLD_HEIGHT,
              timeLeft: Math.ceil(trackedEntity.trackedTimer),
            }
          : null,
      noiseAlerts: this.noiseAlerts.map((n) => ({ ...n })),
      detectiveClues: [...this.detectiveClues],
      judgeUsed: human.judgeUsed,
      sabotageCooldown: Math.ceil(this.sabotageCooldown),
      activeSabotage: this.activeSabotage,
      sabotageTimer: Math.ceil(this.sabotageTimer),
      sabotageFixesDone: [...this.sabotageFixesDone],
      emergencyCooldown: Math.ceil(this.emergencyCooldown),
      emergencyUsesLeft: this.emergencyUsesLeft,
      aliveCrewCount: this.players.filter((p) => p.alive && p.role === 'CREWMATE').length,
      aliveImpostorCount: this.players.filter((p) => p.alive && p.role === 'IMPOSTOR').length,
      playerNormX: human.x / WORLD_WIDTH,
      playerNormY: human.y / WORLD_HEIGHT,
      assignedTasks: this.humanTasks.map((t) => ({ ...t })),
      playersSummary: this.players.map((p) => ({
        id: p.id,
        club: p.club,
        color: p.color,
        alive: p.alive,
        role: p.role,
        subRole: p.subRole,
        ghostRole: p.ghostRole,
        isHuman: p.isHuman,
        shielded: p.shieldTimer > 0,
        tracked: p.trackedTimer > 0,
      })),
      winner: this.winner,
      winReason: this.winReason,
      ghostAutoBot: this.ghostAutoBot,
      spectateClubName: (() => {
        const sp =
          !human.alive && this.spectateTargetId
            ? this.players.find((p) => p.id === this.spectateTargetId && p.alive)
            : null;
        return sp ? (sp.disguiseClub || sp.club).name : null;
      })(),
      simSpeed: this.simSpeed,
      isMultiplayer: this.remoteMode,
      roomExpiresInSec:
        this.remoteMode && this.remoteExpiresAt
          ? Math.max(
              0,
              Math.ceil((this.remoteExpiresAt - (Date.now() + this.remoteServerOffsetMs)) / 1000)
            )
          : null,
    });
  }

  // ==================== RENDERING ====================
  private render() {
    const ctx = this.ctx;
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;

    // Deep space background with subtle stars
    ctx.fillStyle = '#030509';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    const shakeX = this.shakeIntensity > 0 ? (Math.random() - 0.5) * this.shakeIntensity : 0;
    const shakeY = this.shakeIntensity > 0 ? (Math.random() - 0.5) * this.shakeIntensity : 0;

    const offsetX = Math.round(w / 2 - this.camX + shakeX);
    const offsetY = Math.round(h / 2 - this.camY + shakeY);
    ctx.translate(offsetX, offsetY);

    // Draw The Skeld spaceship map image at 2400x1344
    if (this.mapImage && this.mapImage.complete && this.mapImage.naturalWidth > 0) {
      ctx.drawImage(this.mapImage, 0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    } else {
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    }

    this.renderInteractiveSpots(ctx);
    this.renderDeadBodies(ctx);
    this.renderPlayers(ctx);
    this.renderNoiseAlerts(ctx);
    this.renderParticles(ctx);

    ctx.restore();

    const human = this.getHuman();
    if (this.phase === 'PLAYING' && human) {
      if (human.alive && !human.inVentId) {
        this.renderVisionMask(ctx, w, h, human);
      } else if (!human.alive) {
        ctx.fillStyle = 'rgba(14, 116, 144, 0.14)';
        ctx.fillRect(0, 0, w, h);
      }

      if (this.activeSabotage === 'REACTOR' || this.activeSabotage === 'O2') {
        const pulse = 0.14 + Math.sin(this.globalTime * 7) * 0.1;
        ctx.fillStyle = `rgba(220, 38, 38, ${pulse})`;
        ctx.fillRect(0, 0, w, h);
      }
    }
  }

  private renderInteractiveSpots(ctx: CanvasRenderingContext2D) {
    const human = this.getHuman();
    const pulse = 0.55 + Math.sin(this.globalTime * 5) * 0.35;

    // Vents indicator ring for Engineer & Impostor
    if (human && (human.role === 'IMPOSTOR' || human.subRole === 'ENGINEER')) {
      for (const vent of VENTS) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
        ctx.lineWidth = 2;
        ctx.strokeRect(vent.x - 20, vent.y - 14, 40, 28);
      }
    }

    // Task stations glow
    if (this.activeSabotage !== 'COMMS') {
      for (const st of TASK_STATIONS) {
        const assigned =
          human?.role === 'CREWMATE' &&
          this.humanTasks.find((t) => t.stationId === st.id && !t.completed);
        if (!assigned) continue;

        ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
        ctx.beginPath();
        ctx.arc(st.x, st.y, 20, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.arc(st.x, st.y, 28 + Math.sin(this.globalTime * 5) * 5, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(250, 204, 21, ${pulse})`;
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }

    // Active sabotage fix beacons
    if (this.activeSabotage) {
      for (const f of SABOTAGE_FIX_POINTS) {
        if (f.kind !== this.activeSabotage) continue;
        if ((f.kind === 'REACTOR' || f.kind === 'O2') && this.sabotageFixesDone.includes(f.id)) {
          continue;
        }
        ctx.beginPath();
        ctx.arc(f.x, f.y, 28 + Math.sin(this.globalTime * 9) * 6, 0, Math.PI * 2);
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 4;
        ctx.stroke();

        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(f.x, f.y, 12, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private renderDeadBodies(ctx: CanvasRenderingContext2D) {
    const human = this.getHuman();
    for (const b of this.deadBodies) {
      if (b.reported) continue;
      if (this.phase === 'PLAYING' && human && human.alive) {
        const vision = this.getVisionRadius(human);
        if (Math.hypot(b.x - human.x, b.y - human.y) > vision + 45) continue;
      }

      ctx.save();
      ctx.translate(b.x, b.y);

      // Viper dissolve shrink
      const dissolveScale = b.isViperDissolving
        ? Math.max(0.25, b.dissolveRemaining / 11)
        : 1;
      ctx.scale(dissolveScale, dissolveScale);

      // Blood or Viper acid puddle
      ctx.fillStyle = b.isViperDissolving ? 'rgba(132, 204, 22, 0.55)' : 'rgba(185, 28, 28, 0.55)';
      ctx.beginPath();
      ctx.ellipse(2, 12, 28, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      // Halved lower body (corte no meio)
      ctx.fillStyle = this.settings.useColorSuit ? b.color.hex : b.club.primaryColor;
      ctx.strokeStyle = '#0F0F12';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(-18, -2, 34, 21, 7);
      ctx.fill();
      ctx.stroke();

      // Secondary stripe or shadow
      ctx.fillStyle = this.settings.useColorSuit ? b.color.shadowHex : b.club.secondaryColor;
      ctx.fillRect(-15, 5, 28, 6);

      // Cut-in-half red meat cross section on top edge
      ctx.fillStyle = b.isViperDissolving ? '#65A30D' : '#DC2626';
      ctx.beginPath();
      ctx.ellipse(-1, -2, 15, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Cartoon white bone sticking out from center cut!
      ctx.fillStyle = '#F8FAFC';
      ctx.strokeStyle = '#0F0F12';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-4, -19, 8, 18, 3);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-4.5, -19, 4.5, 0, Math.PI * 2);
      ctx.arc(4.5, -19, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }
  }

  private renderPlayers(ctx: CanvasRenderingContext2D) {
    const human = this.getHuman();
    const sorted = [...this.players].sort((a, b) => a.y - b.y);
    const vision = human ? this.getVisionRadius(human) : 1000;

    for (const p of sorted) {
      if (p.inVentId) continue;

      if (!p.alive && human && human.alive && this.phase === 'PLAYING') {
        continue;
      }

      if (p.invisibleTimer > 0 && !p.isHuman) {
        continue;
      }

      if (this.phase === 'PLAYING' && human && human.alive && !p.isHuman) {
        if (Math.hypot(p.x - human.x, p.y - human.y) > vision + 30) continue;
      }

      ctx.save();
      ctx.translate(p.x, p.y);

      if (!p.alive) {
        ctx.globalAlpha = 0.48;
      } else if (p.invisibleTimer > 0 && p.isHuman) {
        ctx.globalAlpha = 0.32;
      }

      const shownClub = p.disguiseClub || p.club;
      const shownColor = p.disguiseColor || p.color;

      // Color ring under feet showing the player's Among Us color
      ctx.strokeStyle = shownColor.hex;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 22, 22, 9, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Guardian Angel Shield Halo
      if (p.shieldTimer > 0) {
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, -4, 38 + Math.sin(this.globalTime * 8) * 3, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Influence Speed Halo
      if (p.influenceBuffTimer > 0) {
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(0, 25, 27, 11, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Windup telegraph
      if (p.windupTimer > 0) {
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 36 + Math.sin(this.globalTime * 30) * 4, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Kill target ring for human impostor
      if (
        this.phase === 'PLAYING' &&
        human &&
        human.isHuman &&
        human.alive &&
        human.role === 'IMPOSTOR' &&
        human.killCooldown <= 0 &&
        p.id !== human.id &&
        p.role === 'CREWMATE' &&
        p.alive &&
        Math.hypot(p.x - human.x, p.y - human.y) <= KILL_RANGE
      ) {
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, 22, 26, 11, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      const moving = Math.hypot(p.vx, p.vy) > 10;
      const hop = moving ? Math.abs(Math.sin(p.walkPhase)) * 5 : 0;
      const stretchY = moving ? 1 + Math.sin(p.walkPhase * 2) * 0.05 : 1;
      const stretchX = moving ? 1 - Math.sin(p.walkPhase * 2) * 0.04 : 1;

      ctx.save();
      ctx.translate(0, -hop);
      ctx.scale(p.facing * stretchX, stretchY);

      if (this.settings.useColorSuit) {
        // Draw crisp vector Among Us crewmate in exact 18-color hex + shadow
        ctx.fillStyle = shownColor.shadowHex;
        ctx.strokeStyle = '#0B0C10';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.roundRect(-24, -10, 12, 28, 5);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = shownColor.hex;
        ctx.beginPath();
        ctx.roundRect(-16, -26, 32, 44, 15);
        ctx.fill();
        ctx.stroke();

        // Visor
        ctx.fillStyle = '#93C5FD';
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(-2, -20, 20, 13, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.ellipse(10, -16, 4, 2, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const sprite = this.sprites.get(shownClub.id);
        const drawW = 50;
        const drawH = 60;
        if (sprite && sprite.complete && sprite.naturalWidth > 0) {
          ctx.drawImage(sprite, -drawW / 2, -drawH / 2 - 4, drawW, drawH);
        } else {
          ctx.fillStyle = shownColor.hex;
          ctx.beginPath();
          ctx.roundRect(-18, -24, 36, 48, 14);
          ctx.fill();
        }
      }

      if (p.hitFlashTimer > 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      const isFellowImp = human && human.role === 'IMPOSTOR' && p.role === 'IMPOSTOR';
      const labelText = this.settings.useColorSuit
        ? `${shownColor.name} · ${shownClub.shortName}`
        : shownClub.name;
      ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(9, 17, 25, 0.9)';
      ctx.strokeText(labelText, 0, -40);
      ctx.fillStyle = isFellowImp ? '#F87171' : p.isHuman ? '#FACC15' : '#F8FAFC';
      ctx.fillText(labelText, 0, -40);

      ctx.restore();
    }
  }

  private renderNoiseAlerts(ctx: CanvasRenderingContext2D) {
    for (const alert of this.noiseAlerts) {
      const wave = (this.globalTime * 2) % 1;
      ctx.save();
      ctx.strokeStyle = `rgba(251, 191, 36, ${1 - wave})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(alert.x, alert.y, 24 + wave * 90, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#FBBF24';
      ctx.font = '800 13px "Archivo", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`ALERTA: ${alert.clubName}`, alert.x, alert.y - 34);
      ctx.restore();
    }
  }

  private renderParticles(ctx: CanvasRenderingContext2D) {
    for (const p of this.particles) {
      if (!p.active) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private getVisionRadius(human: PlayerEntity): number {
    if (this.activeSabotage === 'LIGHTS' && human.role === 'CREWMATE') {
      return 190;
    }
    return human.role === 'IMPOSTOR' ? 495 : 390;
  }

  private renderVisionMask(ctx: CanvasRenderingContext2D, w: number, h: number, human: PlayerEntity) {
    const cx = w / 2;
    const cy = h / 2;
    const radius = this.getVisionRadius(human);

    const grad = ctx.createRadialGradient(cx, cy, radius * 0.45, cx, cy, radius);
    grad.addColorStop(0, 'rgba(3, 5, 9, 0)');
    grad.addColorStop(0.7, 'rgba(3, 5, 9, 0.52)');
    grad.addColorStop(1, 'rgba(3, 5, 9, 0.95)');

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }
}
