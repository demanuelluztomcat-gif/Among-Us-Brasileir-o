import React, { useEffect, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Crown,
  Globe,
  Lock,
  Play,
  RefreshCw,
  Timer,
  Users,
  X,
} from 'lucide-react';
import { CLUBS, CLUB_BY_ID } from '../data/clubs';
import { AMONG_COLORS, COLOR_BY_ID } from '../data/colors';
import { AgeAccountProfile } from '../game/ageVerification';
import { MatchSettings } from '../game/types';
import { RoomPublicSummary, RoomStatePayload } from '../multiplayer/protocol';
import { REGION_BY_ID, SERVER_REGIONS, ServerRegionId } from '../multiplayer/regions';

interface MultiplayerModalProps {
  settings: MatchSettings;
  ageProfile: AgeAccountProfile | null;
  selectedRegion: ServerRegionId;
  room: RoomStatePayload | null;
  error: string | null;
  initialJoinCode?: string;
  onChangeRegion: (region: ServerRegionId) => void;
  onCreateRoom: (opts: {
    nickname: string;
    maxPlayers: number;
    maxHumans: number;
    botCount: number;
    impostorCount: number;
    humanImpostorCount: number;
    botImpostorCount: number;
    fillWithBots: boolean;
    isPublic: boolean;
    region: ServerRegionId;
  }) => void;
  onJoinRoom: (code: string, nickname: string) => void;
  onUpdateMember: (patch: { nickname?: string; clubId?: string; colorId?: string }) => void;
  onUpdateRoomSettings: (patch: {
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
  }) => void;
  onStartMatch: () => void;
  onCancelStart: () => void;
  onCloseRoom: () => void;
  onLeaveRoom: () => void;
  onClose: () => void;
}

function formatMinSec(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const MultiplayerModal: React.FC<MultiplayerModalProps> = ({
  settings,
  ageProfile,
  selectedRegion,
  room,
  error,
  initialJoinCode,
  onChangeRegion,
  onCreateRoom,
  onJoinRoom,
  onUpdateMember,
  onUpdateRoomSettings,
  onStartMatch,
  onCancelStart,
  onCloseRoom,
  onLeaveRoom,
  onClose,
}) => {
  const publicAllowed = ageProfile ? ageProfile.publicRoomsAllowed : true;
  const [nickname, setNickname] = useState(
    () => CLUB_BY_ID[settings.selectedClubId]?.name || 'Torcedor'
  );
  const [joinCode, setJoinCode] = useState(initialJoinCode || '');
  const [fillWithBots, setFillWithBots] = useState(true);
  const [isPublic, setIsPublic] = useState(() => publicAllowed);
  const [openRooms, setOpenRooms] = useState<RoomPublicSummary[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [copied, setCopied] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());

  useEffect(() => {
    const t = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const fetchRooms = async () => {
    setLoadingRooms(true);
    try {
      const res = await fetch(`/api/rooms?region=${encodeURIComponent(selectedRegion)}`);
      if (res.ok) {
        const data = (await res.json()) as { rooms: RoomPublicSummary[] };
        setOpenRooms(data.rooms || []);
      }
    } catch {
      // Ignore network errors
    } finally {
      setLoadingRooms(false);
    }
  };

  useEffect(() => {
    if (!room) {
      fetchRooms();
      const id = window.setInterval(fetchRooms, 4000);
      return () => window.clearInterval(id);
    }
  }, [room, selectedRegion]);

  const copyInviteLink = async () => {
    if (!room) return;
    const url = `${window.location.origin}/?room=${room.code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const isHost = room ? room.hostId === room.youId : false;
  const roomRemainingSec = room
    ? Math.max(0, Math.ceil((room.expiresAt - nowTick) / 1000))
    : 3600;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      onClick={room ? undefined : onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-[#0D1522] text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-[#111C2D] px-5 py-4">
          <div className="flex items-center gap-2.5">
            {room && !room.isPublic ? (
              <Lock className="h-5 w-5 text-amber-400" />
            ) : (
              <Globe className="h-5 w-5 text-sky-400" />
            )}
            <div>
              <h2 className="font-display text-lg font-extrabold text-white">
                {room
                  ? `Sala ${room.isPublic ? 'Pública' : 'Privada'} · ${room.code}`
                  : 'MultiPlayer Online · The Skeld'}
              </h2>
              <p className="text-xs text-slate-400">
                {room
                  ? `${REGION_BY_ID[room.region]?.name || 'América do Sul'} · ${room.members.length}/${room.maxHumans} jog. + ${room.botCount} bots · ${room.humanImpostorCount}+${room.botImpostorCount} imp.`
                  : `${REGION_BY_ID[selectedRegion]?.name || 'América do Sul'} · 15+5 Jogadores · ${
                      ageProfile?.tier === 'PARENTAL'
                        ? 'Conta dos Pais (0–17)'
                        : 'Conta Adulto (18–99)'
                    }`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {room && (
              <span className="font-mono-num flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-xs font-bold text-amber-300">
                <Clock className="h-3.5 w-3.5" />
                {formatMinSec(roomRemainingSec)}
              </span>
            )}
            <button
              onClick={() => {
                if (room) onLeaveRoom();
                onClose();
              }}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white"
              aria-label="Fechar multiplayer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-5">
          {error && (
            <div className="mb-4 rounded-xl border border-red-500/50 bg-red-950/50 px-3.5 py-2.5 text-xs font-bold text-red-200">
              {error}
            </div>
          )}

          {!room ? (
            <div className="space-y-5">
              {/* Nickname & Server Region */}
              <div className="space-y-3">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-400">
                    Seu Apelido na Partida
                  </label>
                  <input
                    type="text"
                    maxLength={18}
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder="Digite seu apelido..."
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm font-bold text-white focus:border-sky-400 focus:outline-none"
                  />
                </div>

                <div>
                  <p className="mb-1.5 text-xs font-bold text-slate-400">
                    Servidor ({REGION_BY_ID[selectedRegion]?.hubCity})
                  </p>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {SERVER_REGIONS.map((reg) => {
                      const active = reg.id === selectedRegion;
                      return (
                        <button
                          key={reg.id}
                          type="button"
                          onClick={() => onChangeRegion(reg.id)}
                          className={`rounded-lg border px-2.5 py-2 text-xs font-extrabold whitespace-nowrap transition ${
                            active
                              ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                              : 'border-slate-800 bg-slate-900/80 text-slate-400 hover:border-slate-600 hover:text-white'
                          }`}
                        >
                          {reg.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Create vs Join grid */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-base font-extrabold text-white">
                      Criar Nova Sala
                    </h3>
                    {publicAllowed ? (
                      <div className="flex rounded-lg bg-slate-950 p-0.5 text-[11px] font-bold">
                        <button
                          type="button"
                          onClick={() => setIsPublic(true)}
                          className={`flex items-center gap-1 rounded-md px-2 py-1 transition ${
                            isPublic ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          <Globe className="h-3 w-3" />
                          Pública
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsPublic(false)}
                          className={`flex items-center gap-1 rounded-md px-2 py-1 transition ${
                            !isPublic ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          <Lock className="h-3 w-3" />
                          Privada
                        </button>
                      </div>
                    ) : (
                      <span className="flex items-center gap-1 text-[11px] font-bold text-amber-300">
                        <Lock className="h-3 w-3" />
                        Só Privada
                      </span>
                    )}
                  </div>

                  <p className="mt-1.5 text-xs text-slate-400">
                    Padrão: <span className="font-bold text-white">15 Jogadores + 5 Bots</span> ·{' '}
                    <span className="font-bold text-red-400">3 Imp. Jogadores + 1 Imp. Bot</span>.
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Sala fecha automaticamente após 1 hora.
                  </p>

                  <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-300">
                    <input
                      type="checkbox"
                      checked={fillWithBots}
                      onChange={(e) => setFillWithBots(e.target.checked)}
                      className="h-4 w-4 rounded accent-emerald-500"
                    />
                    Completar vagas abertas com Bots até 20
                  </label>

                  <button
                    onClick={() =>
                      onCreateRoom({
                        nickname: nickname.trim() || 'Jogador',
                        maxPlayers: 20,
                        maxHumans: 15,
                        botCount: 5,
                        impostorCount: 4,
                        humanImpostorCount: 3,
                        botImpostorCount: 1,
                        fillWithBots,
                        isPublic: publicAllowed ? isPublic : false,
                        region: selectedRegion,
                      })
                    }
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-extrabold text-slate-950 hover:bg-emerald-400"
                  >
                    <Users className="h-4 w-4" />
                    Criar Sala {publicAllowed && isPublic ? 'Pública' : 'Privada'}
                  </button>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
                  <h3 className="font-display text-base font-extrabold text-white">Entrar por Código</h3>
                  <p className="mt-1 text-xs text-slate-400">
                    Funciona para salas Públicas e Privadas usando o código de 6 dígitos.
                  </p>
                  <input
                    type="text"
                    maxLength={6}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="EX: SKELD7"
                    className="font-mono-num mt-3 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-center text-base font-extrabold tracking-widest text-white uppercase focus:border-sky-400 focus:outline-none"
                  />
                  <button
                    disabled={joinCode.trim().length < 4}
                    onClick={() =>
                      onJoinRoom(joinCode.trim().toUpperCase(), nickname.trim() || 'Jogador')
                    }
                    className="mt-3 w-full rounded-xl bg-sky-500 py-3 text-sm font-extrabold text-slate-950 hover:bg-sky-400 disabled:opacity-45"
                  >
                    Entrar na Sala
                  </button>
                </div>
              </div>

              {/* Open Public Rooms */}
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-xs font-extrabold tracking-wider text-slate-400 uppercase">
                    Salas Públicas · {REGION_BY_ID[selectedRegion]?.name}
                  </h3>
                  <button
                    onClick={fetchRooms}
                    className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-bold text-slate-300 hover:text-white"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loadingRooms ? 'animate-spin' : ''}`} />
                    Atualizar
                  </button>
                </div>

                {!publicAllowed ? (
                  <p className="py-3 text-center text-xs font-semibold text-amber-300">
                    Conta dos Pais (0–17 anos): configurada apenas para Salas Privadas por código.
                  </p>
                ) : openRooms.length === 0 ? (
                  <p className="py-3 text-center text-xs text-slate-500">
                    Nenhuma sala pública aberta no momento. Crie uma nova sala acima!
                  </p>
                ) : (
                  <div className="space-y-2">
                    {openRooms.map((r) => {
                      const hostClub = CLUB_BY_ID[r.hostClubId] || CLUBS[0];
                      return (
                        <div
                          key={r.code}
                          className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 p-2.5"
                        >
                          <div className="flex items-center gap-2.5">
                            <img
                              src={hostClub.spriteUrl}
                              alt={hostClub.name}
                              className="h-9 w-8 object-contain"
                              referrerPolicy="no-referrer"
                            />
                            <div>
                              <p className="text-xs font-extrabold text-white">
                                {r.hostName} · <span className="font-mono-num text-sky-400">{r.code}</span>
                              </p>
                              <p className="text-[11px] text-slate-400">
                                {r.humanCount}/{r.maxHumans} jog. + {r.botCount} bots ·{' '}
                                {r.humanImpostorCount}+{r.botImpostorCount} imp.
                              </p>
                            </div>
                          </div>
                          <button
                            onClick={() => onJoinRoom(r.code, nickname.trim() || 'Jogador')}
                            className="rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-sky-400"
                          >
                            Entrar
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Room Code & Countdown Banner */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-500/40 bg-sky-950/25 p-3.5">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-[11px] font-bold text-sky-300 uppercase">Código da Sala</p>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-extrabold ${
                        room.isPublic
                          ? 'bg-sky-500/20 text-sky-300'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {room.isPublic ? 'PÚBLICA' : 'PRIVADA'}
                    </span>
                  </div>
                  <p className="font-mono-num text-2xl font-black tracking-widest text-white">
                    {room.code}
                  </p>
                </div>
                <button
                  onClick={copyInviteLink}
                  className="flex items-center gap-2 rounded-xl border border-sky-400/50 bg-sky-500/20 px-4 py-2 text-xs font-extrabold text-sky-200 hover:bg-sky-500/30"
                >
                  {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                  {copied ? 'Link Copiado!' : 'Copiar Link de Convite'}
                </button>
              </div>

              {/* 5-Second Start Countdown Banner */}
              {room.startCountdown !== null && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-400/70 bg-emerald-950/60 px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <Timer className="h-5 w-5 text-emerald-400" />
                    <span className="font-display text-sm font-black text-white">
                      INICIANDO PARTIDA EM{' '}
                      <span className="font-mono-num text-lg text-emerald-400">
                        {room.startCountdown}s
                      </span>
                    </span>
                  </div>
                  {isHost && (
                    <button
                      onClick={onCancelStart}
                      className="rounded-lg border border-red-500/60 bg-red-500/20 px-3 py-1.5 text-xs font-extrabold text-red-200 hover:bg-red-500/35"
                    >
                      Cancelar
                    </button>
                  )}
                </div>
              )}

              {/* Members List */}
              <div className="grid max-h-48 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
                {room.members.map((m) => {
                  const club = CLUB_BY_ID[m.clubId] || CLUBS[0];
                  const color = COLOR_BY_ID[m.colorId] || AMONG_COLORS[0];
                  return (
                    <div
                      key={m.id}
                      className={`flex items-center gap-2 rounded-xl border p-2 ${
                        m.id === room.youId
                          ? 'border-amber-400/60 bg-amber-950/20'
                          : 'border-slate-800 bg-slate-900/80'
                      }`}
                    >
                      <img
                        src={club.spriteUrl}
                        alt={club.name}
                        className="h-9 w-8 shrink-0 object-contain"
                        referrerPolicy="no-referrer"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1">
                          {m.isHost && <Crown className="h-3 w-3 shrink-0 text-amber-400" />}
                          <p className="truncate text-xs font-bold text-white">{m.nickname}</p>
                        </div>
                        <p className="flex items-center gap-1 truncate text-[10px] text-slate-400">
                          <span
                            className="inline-block h-2 w-2 rounded-full"
                            style={{ backgroundColor: color.hex }}
                          />
                          {club.shortName} · {color.name}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Quick Club/Color Switch in Lobby */}
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-400">
                    Trocar Clube na Sala
                  </label>
                  <select
                    value={room.members.find((m) => m.id === room.youId)?.clubId || settings.selectedClubId}
                    onChange={(e) => onUpdateMember({ clubId: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs font-bold text-white"
                  >
                    {CLUBS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-slate-400">
                    Trocar Cor (18 Cores)
                  </label>
                  <select
                    value={room.members.find((m) => m.id === room.youId)?.colorId || settings.selectedColorId}
                    onChange={(e) => onUpdateMember({ colorId: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs font-bold text-white"
                  >
                    {AMONG_COLORS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Host Settings */}
              {isHost ? (
                <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/90 p-3.5">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="mb-1 text-[11px] font-bold text-slate-400">
                        Jogadores Humanos ({room.maxHumans})
                      </p>
                      <div className="grid grid-cols-4 gap-1">
                        {[10, 12, 15, 16].map((cnt) => (
                          <button
                            key={cnt}
                            onClick={() =>
                              onUpdateRoomSettings({
                                maxHumans: cnt,
                                botCount: Math.min(room.botCount, 20 - cnt),
                              })
                            }
                            className={`font-mono-num rounded py-1 text-xs font-bold ${
                              room.maxHumans === cnt
                                ? 'bg-slate-700 text-white'
                                : 'bg-slate-950 text-slate-400'
                            }`}
                          >
                            {cnt}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="mb-1 text-[11px] font-bold text-slate-400">
                        Bots na Sala ({room.botCount})
                      </p>
                      <div className="grid grid-cols-4 gap-1">
                        {[0, 2, 5, 8].map((bots) => {
                          const clamped = Math.min(bots, 20 - room.maxHumans);
                          const active = room.botCount === bots;
                          return (
                            <button
                              key={bots}
                              disabled={bots > 20 - room.maxHumans}
                              onClick={() => onUpdateRoomSettings({ botCount: clamped })}
                              className={`font-mono-num rounded py-1 text-xs font-bold disabled:opacity-30 ${
                                active ? 'bg-sky-500 text-slate-950' : 'bg-slate-950 text-slate-400'
                              }`}
                            >
                              {bots}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div>
                      <p className="mb-1 text-[11px] font-bold text-slate-400">
                        Impostores Jogadores ({room.humanImpostorCount})
                      </p>
                      <div className="grid grid-cols-4 gap-1">
                        {[1, 2, 3, 4].map((imp) => (
                          <button
                            key={imp}
                            onClick={() =>
                              onUpdateRoomSettings({
                                humanImpostorCount: imp,
                                botImpostorCount: Math.min(room.botImpostorCount, 4 - imp),
                              })
                            }
                            className={`font-mono-num rounded py-1 text-xs font-bold ${
                              room.humanImpostorCount === imp
                                ? 'bg-red-500 text-white'
                                : 'bg-slate-950 text-slate-400'
                            }`}
                          >
                            {imp}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="mb-1 text-[11px] font-bold text-slate-400">
                        Impostor Bot ({room.botImpostorCount})
                      </p>
                      <div className="grid grid-cols-3 gap-1">
                        {[0, 1, 2].map((bimp) => (
                          <button
                            key={bimp}
                            disabled={bimp > 4 - room.humanImpostorCount}
                            onClick={() => onUpdateRoomSettings({ botImpostorCount: bimp })}
                            className={`font-mono-num rounded py-1 text-xs font-bold disabled:opacity-30 ${
                              room.botImpostorCount === bimp
                                ? 'bg-red-500 text-white'
                                : 'bg-slate-950 text-slate-400'
                            }`}
                          >
                            {bimp}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-300">
                        <input
                          type="checkbox"
                          checked={room.fillWithBots}
                          onChange={(e) => onUpdateRoomSettings({ fillWithBots: e.target.checked })}
                          className="h-4 w-4 rounded accent-emerald-500"
                        />
                        Completar com Bots
                      </label>
                      <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-300">
                        <input
                          type="checkbox"
                          checked={room.useColorSuit}
                          onChange={(e) => onUpdateRoomSettings({ useColorSuit: e.target.checked })}
                          className="h-4 w-4 rounded accent-sky-500"
                        />
                        Traje da Cor
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={room.region}
                        onChange={(e) =>
                          onUpdateRoomSettings({ region: e.target.value as ServerRegionId })
                        }
                        aria-label="Servidor da sala"
                        className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-bold text-white"
                      >
                        {SERVER_REGIONS.map((reg) => (
                          <option key={reg.id} value={reg.id}>
                            {reg.name}
                          </option>
                        ))}
                      </select>

                      <div className="flex rounded-lg bg-slate-950 p-0.5 text-[11px] font-bold">
                        <button
                          type="button"
                          onClick={() => onUpdateRoomSettings({ isPublic: true })}
                          className={`flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
                            room.isPublic
                              ? 'bg-sky-500 text-slate-950'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          <Globe className="h-3 w-3" />
                          Pública
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateRoomSettings({ isPublic: false })}
                          className={`flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
                            !room.isPublic
                              ? 'bg-amber-400 text-slate-950'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          <Lock className="h-3 w-3" />
                          Privada
                        </button>
                      </div>
                    </div>
                  </div>

                  {room.startCountdown === null ? (
                    <button
                      onClick={onStartMatch}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-extrabold text-slate-950 hover:bg-emerald-400"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      Iniciar Partida (5s)
                    </button>
                  ) : (
                    <button
                      onClick={onCancelStart}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-500/60 bg-red-600/25 py-3 text-sm font-extrabold text-red-200 hover:bg-red-600/35"
                    >
                      Cancelar Início ({room.startCountdown}s)
                    </button>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-center text-xs font-semibold text-slate-400">
                  {room.startCountdown !== null
                    ? `O líder iniciou a contagem: ${room.startCountdown}s...`
                    : 'Aguardando o líder da sala iniciar a partida...'}
                </div>
              )}

              <div className="flex gap-2">
                {isHost && (
                  <button
                    onClick={onCloseRoom}
                    className="flex-1 rounded-xl border border-red-500/50 bg-red-950/40 py-2.5 text-xs font-extrabold text-red-200 hover:bg-red-900/50"
                  >
                    Fechar Sala (1h)
                  </button>
                )}
                <button
                  onClick={onLeaveRoom}
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-800 py-2.5 text-xs font-bold text-slate-300 hover:bg-slate-700"
                >
                  Sair da Sala
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
