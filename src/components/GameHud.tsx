import React, { useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crosshair,
  DoorOpen,
  Eye,
  EyeOff,
  FastForward,
  LightbulbOff,
  Megaphone,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Search,
  Shield,
  Skull,
  Sparkles,
  Volume2,
  VolumeX,
  Wind,
  Wrench,
  Zap,
} from 'lucide-react';
import { ClubInfo } from '../data/clubs';
import { ROOMS, VENTS, WORLD_HEIGHT, WORLD_WIDTH } from '../game/mapData';
import { AnySubRole, EjectionResult, GhostSubRole, HudSnapshot, SabotageKind } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  ejection: EjectionResult | null;
  fellowImpostors: ClubInfo[];
  onUse: () => void;
  onReport: () => void;
  onKill: () => void;
  onVent: () => void;
  onAbility: () => void;
  onJumpVent: (ventId: string) => void;
  onSabotage: (kind: Exclude<SabotageKind, null>) => void;
  onJoystickMove: (x: number, y: number) => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onSkipReveal: () => void;
  onPlayAgain: () => void;
  onReturnToTitle: () => void;
  onToggleGhostBot: () => void;
  onSpectatePrev: () => void;
  onSpectateNext: () => void;
  onSpectateSelf: () => void;
  onCycleSimSpeed: () => void;
}

function getSubRoleLabel(subRole: AnySubRole): { name: string; desc: string } {
  switch (subRole) {
    case 'ENGINEER':
      return { name: 'Engineer', desc: 'Pode usar os dutos (Vents) da nave para se locomover.' };
    case 'SCIENTIST':
      return { name: 'Scientist', desc: 'Acesse o painel de Vitais a qualquer momento.' };
    case 'TRACKER':
      return { name: 'Tracker', desc: 'Rastreie qualquer clube no minimapa em tempo real.' };
    case 'NOISETRACKER':
      return { name: 'Noisetracker', desc: 'Dispara um alerta sonoro no mapa se for eliminado.' };
    case 'DETECTIVE':
      return { name: 'Detective', desc: 'Investigue corpos para descobrir pistas e tempo de abate.' };
    case 'JUDGE':
      return { name: 'Judge', desc: 'Possui o Veredito (Voto 2x) uma vez durante a reunião.' };
    case 'SHAPESHIFTER':
      return { name: 'Shapeshifter', desc: 'Transforme-se em outro clube para incriminá-lo.' };
    case 'PHANTOM':
      return { name: 'Phantom', desc: 'Fique invisível temporariamente para fugir ou emboscar.' };
    case 'VIPER':
      return { name: 'Viper', desc: 'Corpos eliminados por você dissolvem em ácido após 11s.' };
    default:
      return { name: 'Tripulante', desc: 'Complete todas as tasks e descubra os impostores.' };
  }
}

function getGhostRoleLabel(ghostRole: GhostSubRole): { name: string; desc: string } {
  if (ghostRole === 'GUARDIAN_ANGEL') {
    return { name: 'Guardian Angel', desc: 'Proteja um aliado vivo com escudo contra 1 eliminação.' };
  }
  if (ghostRole === 'INFLUENCE') {
    return { name: 'Influence', desc: 'Dê impulso a um aliado e lance +1 voto fantasma na reunião.' };
  }
  return { name: 'Fantasma', desc: 'Continue ajudando nas tasks.' };
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  ejection,
  fellowImpostors,
  onUse,
  onReport,
  onKill,
  onVent,
  onAbility,
  onJumpVent,
  onSabotage,
  onJoystickMove,
  onToggleMute,
  onTogglePause,
  onSkipReveal,
  onPlayAgain,
  onReturnToTitle,
  onToggleGhostBot,
  onSpectatePrev,
  onSpectateNext,
  onSpectateSelf,
  onCycleSimSpeed,
}) => {
  const [sabotageMenuOpen, setSabotageMenuOpen] = useState(false);

  // Role Reveal Screen
  if (hud.phase === 'ROLE_REVEAL') {
    const isImp = hud.humanRole === 'IMPOSTOR';
    const info = getSubRoleLabel(hud.humanSubRole);
    return (
      <div
        onClick={onSkipReveal}
        className="fixed inset-0 z-40 flex cursor-pointer flex-col items-center justify-center bg-[#060A10]/95 p-6 text-center"
      >
        <p className="mb-2 text-xs font-bold tracking-widest text-slate-400">
          FUNÇÃO DESIGNADA · THE SKELD
        </p>
        <h1
          className={`font-display text-4xl font-black tracking-tight sm:text-6xl ${
            isImp ? 'text-red-500' : 'text-sky-400'
          }`}
        >
          {info.name.toUpperCase()}
        </h1>
        <p className="mt-2 max-w-md text-sm text-slate-200">{info.desc}</p>
        {!isImp && hud.humanGhostRole !== 'NONE' && (
          <p className="mt-1 text-xs text-cyan-300">
            Se morrer: {getGhostRoleLabel(hud.humanGhostRole).name}
          </p>
        )}

        <div className="mt-8 flex max-w-2xl flex-wrap items-center justify-center gap-6">
          <div className="flex flex-col items-center">
            <img
              src={hud.humanClub.spriteUrl}
              alt={hud.humanClub.name}
              className="h-28 w-24 object-contain"
              referrerPolicy="no-referrer"
            />
            <span className="mt-2 font-bold text-white">{hud.humanClub.name}</span>
            <span className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <span
                className="h-2.5 w-2.5 rounded-full border border-black/40"
                style={{ backgroundColor: hud.humanColor.hex }}
              />
              {hud.humanColor.name}
            </span>
          </div>

          {isImp &&
            fellowImpostors.map((mate) => (
              <div key={mate.id} className="flex flex-col items-center">
                <img
                  src={mate.spriteUrl}
                  alt={mate.name}
                  className="h-24 w-20 object-contain"
                  referrerPolicy="no-referrer"
                />
                <span className="mt-2 font-bold text-red-400">{mate.name}</span>
              </div>
            ))}
        </div>

        <p className="mt-10 text-xs text-slate-500">Clique para começar</p>
      </div>
    );
  }

  // Ejection Cutscene Screen
  if (hud.phase === 'EJECTION' && ejection) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#05080D]/95 p-6 text-center">
        {ejection.ejectedClub && (
          <div className="mb-6 animate-spin">
            <img
              src={ejection.ejectedClub.spriteUrl}
              alt={ejection.ejectedClub.name}
              className="h-24 w-20 object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
        )}
        <h2 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
          {ejection.reasonText}
        </h2>
        <p className="font-mono-num mt-3 text-sm font-semibold text-slate-400">
          {ejection.remainingImpostors} Impostor{ejection.remainingImpostors === 1 ? '' : 'es'}{' '}
          restante{ejection.remainingImpostors === 1 ? '' : 's'}.
        </p>
      </div>
    );
  }

  // Pause Modal
  if (hud.phase === 'PAUSED') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
        <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-[#0F172A] p-6 text-center shadow-2xl">
          <h2 className="font-display text-2xl font-extrabold text-white">Partida Pausada</h2>
          <p className="mt-1 text-sm text-slate-400">
            {hud.humanClub.name} · {getSubRoleLabel(hud.humanSubRole).name}
          </p>
          <div className="mt-6 space-y-3">
            <button
              onClick={onTogglePause}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 font-extrabold text-slate-950 hover:bg-emerald-400"
            >
              <Play className="h-4 w-4 fill-current" />
              Continuar
            </button>
            <button
              onClick={onPlayAgain}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 py-3 font-bold text-white hover:bg-slate-700"
            >
              <RotateCcw className="h-4 w-4" />
              Reiniciar Partida
            </button>
            <button
              onClick={onReturnToTitle}
              className="w-full rounded-xl border border-slate-800 bg-slate-900 py-3 text-sm font-semibold text-slate-300 hover:bg-slate-800"
            >
              Sair para o Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Game Over Modal
  if (hud.phase === 'GAME_OVER' && hud.winner) {
    const humanWon =
      (hud.winner === 'CREW' && hud.humanRole === 'CREWMATE') ||
      (hud.winner === 'IMPOSTOR' && hud.humanRole === 'IMPOSTOR');

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#05080F]/92 p-4">
        <div className="w-full max-w-2xl rounded-2xl border border-slate-700 bg-[#0D1524] p-6 text-center shadow-2xl">
          <p
            className={`text-xs font-extrabold tracking-widest ${
              humanWon ? 'text-emerald-400' : 'text-red-400'
            }`}
          >
            {humanWon ? 'VITÓRIA' : 'DERROTA'}
          </p>
          <h2 className="font-display mt-1 text-3xl font-black text-white sm:text-4xl">
            {hud.winner === 'CREW' ? 'Tripulantes Venceram!' : 'Impostores Venceram!'}
          </h2>
          <p className="mt-2 text-sm text-slate-300">{hud.winReason}</p>

          <div className="mt-6 grid max-h-[52vh] grid-cols-2 gap-2 overflow-y-auto pr-1 text-left sm:grid-cols-4">
            {hud.playersSummary.map((p) => (
              <div
                key={p.id}
                className={`flex items-center gap-2 rounded-xl border p-2 ${
                  p.role === 'IMPOSTOR'
                    ? 'border-red-500/40 bg-red-950/25'
                    : 'border-slate-800 bg-slate-900/80'
                }`}
              >
                <img
                  src={p.club.spriteUrl}
                  alt={p.club.name}
                  className={`h-9 w-8 shrink-0 object-contain ${!p.alive ? 'opacity-45 grayscale' : ''}`}
                  referrerPolicy="no-referrer"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/40"
                      style={{ backgroundColor: p.color.hex }}
                    />
                    <p className="truncate text-xs font-bold text-white">{p.club.name}</p>
                  </div>
                  <p
                    className={`truncate text-[10px] font-semibold ${
                      p.role === 'IMPOSTOR' ? 'text-red-400' : 'text-sky-400'
                    }`}
                  >
                    {p.subRole} · {p.color.name}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={onPlayAgain}
              className="flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 font-extrabold text-slate-950 hover:bg-emerald-400"
            >
              <RotateCcw className="h-4 w-4" />
              Jogar Novamente
            </button>
            <button
              onClick={onReturnToTitle}
              className="rounded-xl border border-slate-700 bg-slate-800 px-5 py-3 text-sm font-bold text-slate-200 hover:bg-slate-700"
            >
              Escolher Outro Clube
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (hud.phase !== 'PLAYING') return null;

  const currentVent = hud.inVentId ? VENTS.find((v) => v.id === hud.inVentId) : null;
  const canUseAnything =
    Boolean(hud.inVentId) ||
    Boolean(hud.nearbySabotageFix) ||
    Boolean(hud.nearbyTask) ||
    hud.nearbySecurityCams ||
    hud.nearbyEmergency;

  const useLabel = hud.inVentId
    ? 'Sair Duto'
    : hud.nearbySabotageFix
    ? 'Consertar'
    : hud.nearbyTask
    ? 'Task'
    : hud.nearbySecurityCams
    ? 'Câmeras'
    : hud.nearbyEmergency
    ? 'Emergência'
    : 'Usar';

  const canVent = hud.humanAlive && (hud.humanRole === 'IMPOSTOR' || hud.humanSubRole === 'ENGINEER');

  // Determine active special ability button config
  let abilityBtn: { label: string; enabled: boolean; icon: React.ReactNode; sub?: string } | null =
    null;

  if (!hud.humanAlive && hud.humanRole === 'CREWMATE') {
    if (hud.humanGhostRole === 'GUARDIAN_ANGEL') {
      abilityBtn = {
        label: hud.abilityCooldown > 0 ? `${hud.abilityCooldown}s` : 'Escudo [T]',
        enabled: hud.abilityCooldown <= 0 && Boolean(hud.nearbyPlayer),
        icon: <Shield className="h-5 w-5" />,
      };
    } else if (hud.humanGhostRole === 'INFLUENCE') {
      abilityBtn = {
        label: hud.abilityCooldown > 0 ? `${hud.abilityCooldown}s` : 'Impulso [T]',
        enabled: hud.abilityCooldown <= 0 && Boolean(hud.nearbyPlayer),
        icon: <Sparkles className="h-5 w-5" />,
      };
    }
  } else if (hud.humanAlive) {
    if (hud.humanSubRole === 'SCIENTIST') {
      abilityBtn = {
        label: `Vitais [T]`,
        enabled: hud.scientistBattery > 0 && hud.activeSabotage !== 'COMMS',
        icon: <Activity className="h-5 w-5" />,
        sub: `${hud.scientistBattery}s`,
      };
    } else if (hud.humanSubRole === 'TRACKER') {
      abilityBtn = {
        label: hud.abilityCooldown > 0 ? `${hud.abilityCooldown}s` : 'Rastrear [T]',
        enabled: hud.abilityCooldown <= 0 && Boolean(hud.nearbyPlayer),
        icon: <Crosshair className="h-5 w-5" />,
      };
    } else if (hud.humanSubRole === 'DETECTIVE') {
      abilityBtn = {
        label: 'Investigar [T]',
        enabled: Boolean(hud.nearbyBody),
        icon: <Search className="h-5 w-5" />,
      };
    } else if (hud.humanSubRole === 'SHAPESHIFTER') {
      abilityBtn = {
        label:
          hud.disguiseTimeLeft > 0
            ? `Reverter (${hud.disguiseTimeLeft}s)`
            : hud.abilityCooldown > 0
            ? `${hud.abilityCooldown}s`
            : 'Disfarçar [T]',
        enabled: hud.disguiseTimeLeft > 0 || hud.abilityCooldown <= 0,
        icon: <Sparkles className="h-5 w-5" />,
      };
    } else if (hud.humanSubRole === 'PHANTOM') {
      abilityBtn = {
        label:
          hud.invisibleTimeLeft > 0
            ? `Visível (${hud.invisibleTimeLeft}s)`
            : hud.abilityCooldown > 0
            ? `${hud.abilityCooldown}s`
            : 'Sumir [T]',
        enabled: hud.invisibleTimeLeft > 0 || hud.abilityCooldown <= 0,
        icon: <EyeOff className="h-5 w-5" />,
      };
    }
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
      {/* Top Row */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left Task & Role Info */}
        <div className="max-w-xs space-y-2">
          <div className="rounded-xl border border-slate-800/90 bg-[#0A121D]/90 px-3.5 py-2.5 shadow-lg">
            <div className="flex items-center justify-between gap-4 text-xs font-bold">
              <span className={hud.humanRole === 'IMPOSTOR' ? 'text-red-400' : 'text-emerald-400'}>
                {hud.humanAlive
                  ? getSubRoleLabel(hud.humanSubRole).name.toUpperCase()
                  : getGhostRoleLabel(hud.humanGhostRole).name.toUpperCase()}
              </span>
              <span className="font-mono-num text-slate-200">
                {hud.activeSabotage === 'COMMS'
                  ? 'OFFLINE'
                  : `${Math.round(hud.globalCrewProgress * 100)}%`}
              </span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-emerald-400 transition-all duration-200"
                style={{ width: `${Math.round(hud.globalCrewProgress * 100)}%` }}
              />
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-medium text-slate-400">
              <span>{hud.currentRoomName}</span>
              <span>·</span>
              <span className="flex items-center gap-1 text-slate-300">
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: hud.humanColor.hex }}
                />
                {hud.humanColor.name}
              </span>
              {hud.disguisedAs && (
                <>
                  <span>·</span>
                  <span className="text-purple-400">Disfarce: {hud.disguisedAs.name}</span>
                </>
              )}
              {hud.trackedPlayer && (
                <>
                  <span>·</span>
                  <span className="text-emerald-400">
                    Rastreando {hud.trackedPlayer.club.shortName} ({hud.trackedPlayer.timeLeft}s)
                  </span>
                </>
              )}
              {hud.isMultiplayer && hud.roomExpiresInSec !== null && (
                <>
                  <span>·</span>
                  <span className="font-mono-num flex items-center gap-1 text-amber-300">
                    <Clock className="h-3 w-3" />
                    Sala {Math.floor(hud.roomExpiresInSec / 60)}:
                    {String(hud.roomExpiresInSec % 60).padStart(2, '0')}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Crewmate Tasks */}
          {hud.humanRole === 'CREWMATE' && hud.activeSabotage !== 'COMMS' && (
            <div className="hidden rounded-xl border border-slate-800/80 bg-[#0A121D]/85 px-3 py-2 text-xs sm:block">
              {hud.assignedTasks.map((t) => {
                const roomName = ROOMS.find((r) => r.id === t.roomId)?.name || t.roomId;
                return (
                  <div
                    key={t.stationId}
                    className={`py-0.5 ${
                      t.completed ? 'text-emerald-400 line-through opacity-65' : 'text-slate-200'
                    }`}
                  >
                    {roomName}: {t.label}
                  </div>
                );
              })}
            </div>
          )}

          {/* Active Sabotage Alert */}
          {hud.activeSabotage && (
            <div className="flex items-center gap-2 rounded-xl border border-red-500/70 bg-red-950/90 px-3.5 py-2 text-xs font-bold text-red-100 shadow-lg">
              <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
              <span>
                {hud.activeSabotage === 'LIGHTS'
                  ? 'APAGÃO! Religue as luzes em Electrical!'
                  : hud.activeSabotage === 'COMMS'
                  ? 'COMUNICAÇÕES SABOTADAS! Conserte em Comms!'
                  : hud.activeSabotage === 'REACTOR'
                  ? `REATOR CRÍTICO (${hud.sabotageTimer}s)! Resetar 2 painéis!`
                  : `OXIGÊNIO BAIXO (${hud.sabotageTimer}s)! Inserir código O2 + Admin!`}
              </span>
            </div>
          )}

          {/* Noisetracker Map Alert */}
          {hud.noiseAlerts.map((a) => (
            <div
              key={a.id}
              className="flex items-center gap-2 rounded-xl border border-amber-400/70 bg-amber-950/90 px-3.5 py-2 text-xs font-bold text-amber-200 shadow-lg"
            >
              <Radio className="h-4 w-4 shrink-0 text-amber-400" />
              <span>
                ALERTA NOISETRACKER: {a.clubName} em {a.roomName}!
              </span>
            </div>
          ))}
        </div>

        {/* Top-Right Skeld Minimap & Controls */}
        <div className="flex items-start gap-2">
          <div className="relative hidden h-28 w-48 overflow-hidden rounded-xl border border-slate-700/80 bg-[#08101A]/90 sm:block">
            {ROOMS.map((r) => (
              <div
                key={r.id}
                style={{
                  left: `${(r.x / WORLD_WIDTH) * 100}%`,
                  top: `${(r.y / WORLD_HEIGHT) * 100}%`,
                  width: `${(r.w / WORLD_WIDTH) * 100}%`,
                  height: `${(r.h / WORLD_HEIGHT) * 100}%`,
                }}
                className="absolute border border-slate-600/50 bg-slate-800/60"
              />
            ))}
            {hud.humanRole === 'CREWMATE' &&
              hud.activeSabotage !== 'COMMS' &&
              hud.assignedTasks
                .filter((t) => !t.completed)
                .map((t) => {
                  const room = ROOMS.find((r) => r.id === t.roomId);
                  if (!room) return null;
                  return (
                    <div
                      key={t.stationId}
                      style={{
                        left: `${((room.x + room.w / 2) / WORLD_WIDTH) * 100}%`,
                        top: `${((room.y + room.h / 2) / WORLD_HEIGHT) * 100}%`,
                      }}
                      className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-400"
                    />
                  );
                })}
            {/* Tracker target dot */}
            {hud.trackedPlayer && (
              <div
                style={{
                  left: `${hud.trackedPlayer.normX * 100}%`,
                  top: `${hud.trackedPlayer.normY * 100}%`,
                }}
                className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white bg-sky-400"
              />
            )}
            {/* Noisetracker alert dot */}
            {hud.noiseAlerts.map((a) => (
              <div
                key={a.id}
                style={{
                  left: `${(a.x / WORLD_WIDTH) * 100}%`,
                  top: `${(a.y / WORLD_HEIGHT) * 100}%`,
                }}
                className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-red-500 ring-2 ring-amber-300"
              />
            ))}
            {/* Player dot */}
            <div
              style={{
                left: `${hud.playerNormX * 100}%`,
                top: `${hud.playerNormY * 100}%`,
              }}
              className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white bg-emerald-400 shadow"
            />
          </div>

          <div className="pointer-events-auto flex flex-col gap-2">
            <button
              onClick={onTogglePause}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-700/90 bg-[#0B1320]/90 text-slate-200 hover:bg-slate-800 hover:text-white"
              aria-label="Pausar"
            >
              <Pause className="h-5 w-5" />
            </button>
            <button
              onClick={onToggleMute}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-700/90 bg-[#0B1320]/90 text-slate-200 hover:bg-slate-800 hover:text-white"
              aria-label={muted ? 'Ativar som' : 'Silenciar'}
            >
              {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Dead Ghost Auto-Bot & Spectator Controls */}
      {!hud.humanAlive && (
        <div className="pointer-events-auto mx-auto flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-cyan-500/40 bg-[#081321]/95 px-3 py-2 shadow-xl">
          <button
            onClick={onToggleGhostBot}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold transition ${
              hud.ghostAutoBot
                ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                : 'border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
            }`}
          >
            <Bot className="h-4 w-4" />
            {hud.ghostAutoBot ? 'Bot Andando: ON' : 'Bot Andando: OFF'}
          </button>

          <div className="flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900/90 p-1">
            <button
              onClick={onSpectatePrev}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white"
              aria-label="Bot anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              onClick={onSpectateSelf}
              className="flex items-center gap-1.5 px-2 text-xs font-bold text-cyan-200 hover:text-white"
              title="Voltar câmera para seu fantasma"
            >
              <Eye className="h-3.5 w-3.5 text-cyan-400" />
              {hud.spectateClubName ? `Seguindo: ${hud.spectateClubName}` : 'Seu Fantasma'}
            </button>
            <button
              onClick={onSpectateNext}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white"
              aria-label="Próximo bot"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {!hud.isMultiplayer && (
            <button
              onClick={onCycleSimSpeed}
              className="font-mono-num flex items-center gap-1 rounded-xl border border-amber-500/50 bg-amber-500/15 px-3 py-1.5 text-xs font-extrabold text-amber-300 hover:bg-amber-500/25"
            >
              <FastForward className="h-3.5 w-3.5" />
              {hud.simSpeed}x
            </button>
          )}
        </div>
      )}

      {/* Bottom Row */}
      <div className="flex items-end justify-between gap-4">
        <div className="pointer-events-auto">
          <VirtualJoystick onMove={onJoystickMove} />
        </div>

        {/* Linked Vent Quick-Jump Buttons */}
        {currentVent && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-slate-700 bg-[#0B1320]/95 p-2.5">
            {hud.humanSubRole === 'ENGINEER' && (
              <span className="font-mono-num px-2 text-xs font-bold text-sky-300">
                Duto: {hud.ventTimeLeft}s
              </span>
            )}
            {currentVent.linkedIds.map((lid) => {
              const dest = VENTS.find((v) => v.id === lid);
              const rName = ROOMS.find((r) => r.id === dest?.roomId)?.name || lid;
              return (
                <button
                  key={lid}
                  onClick={() => onJumpVent(lid)}
                  className="flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:bg-sky-400"
                >
                  <DoorOpen className="h-4 w-4" />
                  Ir para {rName}
                </button>
              );
            })}
          </div>
        )}

        {/* Action Cluster */}
        <div className="pointer-events-auto relative flex flex-col items-end gap-2">
          {sabotageMenuOpen && hud.humanRole === 'IMPOSTOR' && !hud.activeSabotage && (
            <div className="mb-1 grid grid-cols-2 gap-2 rounded-2xl border border-slate-700 bg-[#0D1624]/95 p-3 shadow-xl">
              <button
                disabled={hud.sabotageCooldown > 0}
                onClick={() => {
                  onSabotage('LIGHTS');
                  setSabotageMenuOpen(false);
                }}
                className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/25 disabled:opacity-45"
              >
                <LightbulbOff className="h-4 w-4" />
                Luzes
              </button>
              <button
                disabled={hud.sabotageCooldown > 0}
                onClick={() => {
                  onSabotage('REACTOR');
                  setSabotageMenuOpen(false);
                }}
                className="flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/15 px-3 py-2 text-xs font-bold text-red-200 hover:bg-red-500/25 disabled:opacity-45"
              >
                <Zap className="h-4 w-4" />
                Reator
              </button>
              <button
                disabled={hud.sabotageCooldown > 0}
                onClick={() => {
                  onSabotage('O2');
                  setSabotageMenuOpen(false);
                }}
                className="flex items-center gap-2 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3 py-2 text-xs font-bold text-sky-200 hover:bg-sky-500/25 disabled:opacity-45"
              >
                <Wind className="h-4 w-4" />
                O2
              </button>
              <button
                disabled={hud.sabotageCooldown > 0}
                onClick={() => {
                  onSabotage('COMMS');
                  setSabotageMenuOpen(false);
                }}
                className="flex items-center gap-2 rounded-xl border border-purple-500/40 bg-purple-500/15 px-3 py-2 text-xs font-bold text-purple-200 hover:bg-purple-500/25 disabled:opacity-45"
              >
                <Radio className="h-4 w-4" />
                Comms
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2">
            {/* Special Role Ability Button */}
            {abilityBtn && (
              <button
                onClick={onAbility}
                disabled={!abilityBtn.enabled}
                className="flex h-14 min-w-[74px] flex-col items-center justify-center rounded-2xl border border-cyan-400/70 bg-[#0B1E2E]/95 px-3 text-cyan-200 shadow-lg transition hover:bg-cyan-950 disabled:border-slate-700 disabled:bg-slate-900/80 disabled:text-slate-500"
              >
                {abilityBtn.icon}
                <span className="font-mono-num text-[10px] font-bold">{abilityBtn.label}</span>
              </button>
            )}

            {hud.humanRole === 'IMPOSTOR' && (
              <button
                onClick={() => setSabotageMenuOpen((v) => !v)}
                disabled={Boolean(hud.activeSabotage) || hud.sabotageCooldown > 0}
                className="flex h-14 min-w-[68px] flex-col items-center justify-center rounded-2xl border border-amber-500/50 bg-[#1A140B]/90 px-3 text-amber-300 transition hover:bg-amber-950/90 disabled:opacity-40"
              >
                <Zap className="h-5 w-5" />
                <span className="font-mono-num text-[10px] font-bold">
                  {hud.sabotageCooldown > 0 ? `${hud.sabotageCooldown}s` : 'Sabotar [Q]'}
                </span>
              </button>
            )}

            {canVent && (
              <button
                onClick={onVent}
                disabled={
                  !hud.inVentId &&
                  (!hud.nearbyVent ||
                    (hud.humanSubRole === 'ENGINEER' && hud.abilityCooldown > 0))
                }
                className="flex h-14 min-w-[64px] flex-col items-center justify-center rounded-2xl border border-sky-500/50 bg-[#0B1726]/90 px-3 text-sky-300 transition hover:bg-sky-950 disabled:opacity-35"
              >
                <DoorOpen className="h-5 w-5" />
                <span className="font-mono-num text-[10px] font-bold">
                  {hud.inVentId
                    ? 'Sair [V]'
                    : hud.humanSubRole === 'ENGINEER' && hud.abilityCooldown > 0
                    ? `${hud.abilityCooldown}s`
                    : 'Duto [V]'}
                </span>
              </button>
            )}

            {hud.humanAlive && hud.humanRole === 'IMPOSTOR' && (
              <button
                onClick={onKill}
                disabled={!hud.killTargetClub || hud.killCooldown > 0}
                className="flex h-16 min-w-[74px] flex-col items-center justify-center rounded-2xl border-2 border-red-500 bg-red-600/90 px-3 text-white shadow-lg transition hover:bg-red-500 disabled:border-slate-700 disabled:bg-slate-900/80 disabled:text-slate-500"
              >
                <Skull className="h-6 w-6" />
                <span className="font-mono-num text-[11px] font-extrabold">
                  {hud.killCooldown > 0 ? `${hud.killCooldown}s` : 'Matar [F]'}
                </span>
              </button>
            )}

            {hud.humanAlive && (
              <button
                onClick={onReport}
                disabled={!hud.nearbyBody}
                className="flex h-16 min-w-[74px] flex-col items-center justify-center rounded-2xl border-2 border-amber-400 bg-amber-500/90 px-3 text-slate-950 shadow-lg transition hover:bg-amber-400 disabled:border-slate-700 disabled:bg-slate-900/80 disabled:text-slate-500"
              >
                <Megaphone className="h-6 w-6" />
                <span className="text-[11px] font-extrabold">Reportar [R]</span>
              </button>
            )}

            <button
              onClick={onUse}
              disabled={!canUseAnything}
              className="flex h-16 min-w-[74px] flex-col items-center justify-center rounded-2xl border-2 border-emerald-400 bg-emerald-500/95 px-3 text-slate-950 shadow-lg transition hover:bg-emerald-400 disabled:border-slate-700 disabled:bg-slate-900/80 disabled:text-slate-500"
            >
              <Wrench className="h-6 w-6" />
              <span className="text-[11px] font-extrabold">{useLabel} [E]</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const VirtualJoystick: React.FC<{ onMove: (x: number, y: number) => void }> = ({ onMove }) => {
  const baseRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const activePointer = useRef<number | null>(null);

  const updateStick = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 0 ? Math.cos(angle) * clamped : 0;
    const ky = dist > 0 ? Math.sin(angle) * clamped : 0;
    setKnob({ x: kx, y: ky });
    onMove(kx / maxR, ky / maxR);
  };

  return (
    <div
      ref={baseRef}
      onPointerDown={(e) => {
        activePointer.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        updateStick(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (activePointer.current === e.pointerId) {
          updateStick(e.clientX, e.clientY);
        }
      }}
      onPointerUp={(e) => {
        if (activePointer.current === e.pointerId) {
          activePointer.current = null;
          setKnob({ x: 0, y: 0 });
          onMove(0, 0);
        }
      }}
      onPointerCancel={() => {
        activePointer.current = null;
        setKnob({ x: 0, y: 0 });
        onMove(0, 0);
      }}
      className="relative flex h-24 w-24 touch-none items-center justify-center rounded-full border-2 border-slate-600/60 bg-slate-900/55 sm:h-28 sm:w-28"
    >
      <div
        className="h-10 w-10 rounded-full border border-white/40 bg-slate-200/80 shadow"
        style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
      />
    </div>
  );
};
