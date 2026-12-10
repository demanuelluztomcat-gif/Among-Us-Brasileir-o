import React from 'react';
import { Download, Globe, Play, Shield, ShieldCheck, Volume2, VolumeX } from 'lucide-react';
import { CLUBS, CLUB_BY_ID } from '../data/clubs';
import { AMONG_COLORS, COLOR_BY_ID } from '../data/colors';
import { AgeAccountProfile } from '../game/ageVerification';
import { AnySubRole, KillAnimPreference, MatchSettings, RolePreference } from '../game/types';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { SERVER_REGIONS, ServerRegionId } from '../multiplayer/regions';

interface TitleScreenProps {
  settings: MatchSettings;
  muted: boolean;
  ageProfile: AgeAccountProfile | null;
  selectedRegion: ServerRegionId;
  onChangeSettings: (next: MatchSettings) => void;
  onChangeRegion: (region: ServerRegionId) => void;
  onToggleMute: () => void;
  onStartGame: () => void;
  onOpenMultiplayer: () => void;
  onOpenExport: () => void;
  onOpenAgeVerification: () => void;
}

const SUBROLE_OPTIONS: Array<{ value: 'RANDOM' | AnySubRole; label: string }> = [
  { value: 'RANDOM', label: 'Aleatória' },
  { value: 'ENGINEER', label: 'Engineer (Duto)' },
  { value: 'SCIENTIST', label: 'Scientist (Vitais)' },
  { value: 'TRACKER', label: 'Tracker (Rastrear)' },
  { value: 'NOISETRACKER', label: 'Noisetracker (Alerta)' },
  { value: 'DETECTIVE', label: 'Detective (Pistas)' },
  { value: 'JUDGE', label: 'Judge (Veredito 2x)' },
  { value: 'SHAPESHIFTER', label: 'Shapeshifter (Impostor)' },
  { value: 'PHANTOM', label: 'Phantom (Impostor)' },
  { value: 'VIPER', label: 'Viper (Impostor)' },
];

const KILL_ANIM_OPTIONS: Array<{ value: KillAnimPreference; label: string }> = [
  { value: 'RANDOM', label: 'Aleatória' },
  { value: 'ARMA', label: 'Arma' },
  { value: 'FACA', label: 'Faca' },
  { value: 'LINGUA', label: 'Língua' },
  { value: 'AMASSAR', label: 'Amassar' },
  { value: 'VIBORA', label: 'Víbora' },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  settings,
  muted,
  ageProfile,
  selectedRegion,
  onChangeSettings,
  onChangeRegion,
  onToggleMute,
  onStartGame,
  onOpenMultiplayer,
  onOpenExport,
  onOpenAgeVerification,
}) => {
  const selectedClub = CLUB_BY_ID[settings.selectedClubId] || CLUBS[0];
  const selectedColor = COLOR_BY_ID[settings.selectedColorId] || AMONG_COLORS[0];
  const { isInstallable, isInstalled, install } = usePWAInstall();

  const isParental = ageProfile?.tier === 'PARENTAL';

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between overflow-y-auto bg-gradient-to-r from-[#05080F]/95 via-[#05080F]/84 to-[#05080F]/35 p-4 sm:p-6 lg:p-8">
      {/* Top Bar Info, Account, Region, Export & Sound */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 text-xs font-semibold text-slate-400">
          <span>The Skeld</span>
          <span aria-hidden="true">·</span>
          <span>20 Jogadores</span>
          <span aria-hidden="true">·</span>
          <span>4 Impostores</span>
          <span aria-hidden="true">·</span>
          <span>18 Cores</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex h-10 items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/90 px-2.5 text-xs font-bold text-slate-200">
            <Globe className="h-3.5 w-3.5 shrink-0 text-sky-400" />
            <span className="text-slate-400">Servidor:</span>
            <select
              value={selectedRegion}
              onChange={(e) => onChangeRegion(e.target.value as ServerRegionId)}
              aria-label="Selecionar servidor"
              className="bg-transparent text-xs font-extrabold text-white focus:outline-none"
            >
              {SERVER_REGIONS.map((reg) => (
                <option key={reg.id} value={reg.id} className="bg-slate-900 text-white">
                  {reg.name}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={onOpenAgeVerification}
            className={`flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold whitespace-nowrap transition ${
              ageProfile
                ? isParental
                  ? 'border-amber-500/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                  : 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                : 'border-red-500/50 bg-red-500/15 text-red-200 hover:bg-red-500/25'
            }`}
          >
            {isParental ? (
              <Shield className="h-4 w-4 text-amber-300" />
            ) : (
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
            )}
            {ageProfile
              ? isParental
                ? `Conta dos Pais (${ageProfile.age} anos)`
                : `Conta Adulto (${ageProfile.age} anos)`
              : 'Verificar Idade'}
          </button>

          {!isInstalled && isInstallable && (
            <button
              onClick={install}
              className="flex h-10 items-center gap-1.5 rounded-xl border border-emerald-500/50 bg-emerald-500/15 px-3 text-xs font-extrabold whitespace-nowrap text-emerald-300 transition hover:bg-emerald-500/25"
            >
              <Download className="h-4 w-4" />
              Instalar App
            </button>
          )}
          <button
            onClick={onOpenExport}
            className="flex h-10 items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/90 px-3 text-xs font-extrabold whitespace-nowrap text-slate-200 transition hover:border-slate-500 hover:text-white"
          >
            <Download className="h-4 w-4 text-emerald-400" />
            Exportar (.APK / .EXE / .DMG / .IPA / .ZIP)
          </button>
          <button
            onClick={onToggleMute}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-900/90 text-slate-200 transition hover:border-slate-500 hover:text-white"
            aria-label={muted ? 'Ativar som' : 'Silenciar som'}
          >
            {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="my-auto max-w-4xl space-y-3 py-2">
        {/* Bespoke SVG Title Lockup */}
        <div>
          <svg
            viewBox="0 0 560 112"
            className="h-auto w-full max-w-[400px] drop-shadow-[0_6px_24px_rgba(0,0,0,0.65)]"
            role="img"
            aria-label="Among Us Brasileirão · The Skeld"
          >
            <defs>
              <linearGradient id="goldGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FDE047" />
                <stop offset="50%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#D97706" />
              </linearGradient>
              <linearGradient id="turfGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#10B981" />
                <stop offset="100%" stopColor="#38BDF8" />
              </linearGradient>
            </defs>
            <path
              d="M28 18 L66 10 L104 18 L104 54 C104 78 66 98 66 98 C66 98 28 78 28 54 Z"
              fill="#0F172A"
              stroke="url(#goldGrad)"
              strokeWidth="4"
            />
            <circle cx="66" cy="48" r="17" fill="#166534" stroke="#FACC15" strokeWidth="2.5" />
            <polygon
              points="66,34 70,44 80,44 72,50 75,60 66,54 57,60 60,50 52,44 62,44"
              fill="url(#goldGrad)"
            />
            <text
              x="126"
              y="47"
              fill="#F8FAFC"
              fontFamily="Archivo, sans-serif"
              fontWeight="900"
              fontSize="36"
              letterSpacing="1"
            >
              AMONG US
            </text>
            <text
              x="126"
              y="90"
              fill="url(#goldGrad)"
              fontFamily="Archivo, sans-serif"
              fontWeight="900"
              fontSize="44"
              letterSpacing="1.5"
            >
              BRASILEIRÃO
            </text>
            <rect x="126" y="98" width="230" height="4" rx="2" fill="url(#turfGrad)" />
          </svg>
        </div>

        {/* Setup Panel */}
        <div className="rounded-2xl border border-slate-800/90 bg-[#0A111D]/92 p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className="flex h-12 w-12 items-center justify-center rounded-xl border-2"
                style={{ borderColor: selectedColor.hex, backgroundColor: `${selectedColor.hex}22` }}
              >
                <img
                  src={selectedClub.spriteUrl}
                  alt={selectedClub.name}
                  className="h-10 w-9 object-contain"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div>
                <p className="text-xs font-semibold text-emerald-400">
                  {selectedClub.name} · Cor {selectedColor.name}
                </p>
                <h2 className="font-display text-lg font-extrabold text-white">
                  Escolha seu Clube e sua Cor ({settings.playerCount} Jogadores ·{' '}
                  {settings.impostorCount} Impostor{settings.impostorCount > 1 ? 'es' : ''})
                </h2>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={onStartGame}
                className="flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-extrabold text-slate-950 shadow-lg transition hover:bg-emerald-400 active:scale-[0.98]"
              >
                <Play className="h-4 w-4 fill-current" />
                Single-Player
              </button>
              <button
                onClick={onOpenMultiplayer}
                className="flex items-center gap-2 rounded-xl border border-sky-400/60 bg-sky-500/20 px-5 py-3 text-sm font-extrabold text-sky-200 shadow-lg transition hover:bg-sky-500/30 active:scale-[0.98]"
              >
                <Globe className="h-4 w-4" />
                MultiPlayer
              </button>
            </div>
          </div>

          {/* 20 Clubs Grid */}
          <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
            {CLUBS.map((club) => {
              const active = club.id === settings.selectedClubId;
              return (
                <button
                  key={club.id}
                  onClick={() => onChangeSettings({ ...settings, selectedClubId: club.id })}
                  title={club.name}
                  className={`flex flex-col items-center justify-center rounded-xl border p-1.5 transition ${
                    active
                      ? 'border-amber-400 bg-amber-500/20 ring-1 ring-amber-400'
                      : 'border-slate-800 bg-slate-900/80 hover:border-slate-600 hover:bg-slate-800/90'
                  }`}
                >
                  <img
                    src={club.spriteUrl}
                    alt={club.name}
                    className="h-8 w-7 object-contain"
                    referrerPolicy="no-referrer"
                  />
                  <span className="mt-0.5 w-full truncate text-center text-[10px] font-bold text-slate-200">
                    {club.shortName}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 18 Colors Selector + Visual Style Toggle */}
          <div className="mt-3.5 border-t border-slate-800/90 pt-3.5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-400">
                18 Cores: <span className="text-white">{selectedColor.name}</span>
              </p>
              <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-1">
                <button
                  onClick={() => onChangeSettings({ ...settings, useColorSuit: false })}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                    !settings.useColorSuit
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Camisa do Clube
                </button>
                <button
                  onClick={() => onChangeSettings({ ...settings, useColorSuit: true })}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                    settings.useColorSuit
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Traje da Cor
                </button>
              </div>
            </div>

            <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-9">
              {AMONG_COLORS.map((c) => {
                const active = c.id === settings.selectedColorId;
                return (
                  <button
                    key={c.id}
                    onClick={() => onChangeSettings({ ...settings, selectedColorId: c.id })}
                    title={c.name}
                    className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left transition ${
                      active
                        ? 'border-white bg-slate-800 text-white'
                        : 'border-slate-800 bg-slate-900/75 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/40"
                      style={{ backgroundColor: c.hex }}
                    />
                    <span className="truncate text-[10px] font-bold">{c.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Match Rules & Role Selectors */}
          <div className="mt-3.5 grid grid-cols-1 gap-3 border-t border-slate-800/90 pt-3.5 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <p className="mb-1.5 text-xs font-semibold text-slate-400">Papel Base</p>
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-900 p-1">
                {(['RANDOM', 'CREWMATE', 'IMPOSTOR'] as RolePreference[]).map((rp) => (
                  <button
                    key={rp}
                    onClick={() => onChangeSettings({ ...settings, rolePreference: rp })}
                    className={`rounded-md py-1.5 text-[11px] font-bold transition ${
                      settings.rolePreference === rp
                        ? 'bg-slate-700 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {rp === 'RANDOM' ? 'Aleatório' : rp === 'CREWMATE' ? 'Tripulante' : 'Impostor'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-xs font-semibold text-slate-400">Função Especial</p>
              <select
                value={settings.subRolePreference}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    subRolePreference: e.target.value as 'RANDOM' | AnySubRole,
                  })
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs font-bold text-white focus:border-sky-400 focus:outline-none"
              >
                {SUBROLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <p className="mb-1.5 text-xs font-semibold text-slate-400">Jogadores</p>
              <div className="grid grid-cols-4 gap-1 rounded-lg bg-slate-900 p-1">
                {[10, 14, 18, 20].map((count) => (
                  <button
                    key={count}
                    onClick={() => onChangeSettings({ ...settings, playerCount: count })}
                    className={`font-mono-num rounded-md py-1.5 text-xs font-bold transition ${
                      settings.playerCount === count
                        ? 'bg-slate-700 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {count}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-xs font-semibold text-slate-400">Impostores</p>
              <div className="grid grid-cols-4 gap-1 rounded-lg bg-slate-900 p-1">
                {[1, 2, 3, 4].map((imp) => (
                  <button
                    key={imp}
                    onClick={() => onChangeSettings({ ...settings, impostorCount: imp })}
                    className={`font-mono-num rounded-md py-1.5 text-xs font-bold transition ${
                      settings.impostorCount === imp
                        ? 'bg-red-500/85 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {imp}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-xs font-semibold text-slate-400">Animação de Kill</p>
              <select
                value={settings.killAnimation}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    killAnimation: e.target.value as KillAnimPreference,
                  })
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs font-bold text-white focus:border-red-400 focus:outline-none"
              >
                {KILL_ANIM_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Control hints */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-slate-400">
        <span>
          WASD / Setas Mover · E Task / Usar · R Reportar · F Matar · V Duto · T Habilidade · Q Sabotar · Esc Pausar
        </span>
        <span>Enter ou Espaço para iniciar</span>
      </div>
    </div>
  );
};
