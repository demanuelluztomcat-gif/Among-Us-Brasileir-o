import React, { useEffect, useRef, useState } from 'react';
import { Send, ShieldAlert, SkipForward, Check, Gavel, Search } from 'lucide-react';
import { AnySubRole, GhostSubRole, MeetingState, Role } from '../game/types';
import { ClubInfo } from '../data/clubs';
import { AmongColor } from '../data/colors';

interface MeetingModalProps {
  meeting: MeetingState;
  players: Array<{
    id: string;
    club: ClubInfo;
    color: AmongColor;
    alive: boolean;
    role: Role;
    subRole: AnySubRole;
    ghostRole: GhostSubRole;
    isHuman: boolean;
  }>;
  humanAlive: boolean;
  humanRole: Role;
  humanSubRole: AnySubRole;
  humanGhostRole: GhostSubRole;
  judgeUsed: boolean;
  detectiveClues: string[];
  freeChatAllowed?: boolean;
  onVote: (targetId: string | 'SKIP', useJudgeVerdict?: boolean) => void;
  onSendChat: (text: string) => void;
}

const QUICK_CHAT_PHRASES = [
  'Onde foi encontrado?',
  'Estava fazendo task!',
  'Vi alguém saindo do duto!',
  'Vamos pular o voto.',
  'Sou Tripulante inocente!',
];

const QUICK_ROOMS = ['Cafeteria', 'Admin', 'Elétrica', 'Reator', 'Enfermaria', 'Segurança'];

export const MeetingModal: React.FC<MeetingModalProps> = ({
  meeting,
  players,
  humanAlive,
  humanRole,
  humanSubRole,
  humanGhostRole,
  judgeUsed,
  detectiveClues,
  freeChatAllowed = true,
  onVote,
  onSendChat,
}) => {
  const [selectedId, setSelectedId] = useState<string | 'SKIP' | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [quickTargetId, setQuickTargetId] = useState<string>('');
  const [quickRoom, setQuickRoom] = useState<string>('');
  const [chatTab, setChatTab] = useState<'FREE' | 'QUICK'>(() =>
    freeChatAllowed ? 'FREE' : 'QUICK'
  );
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [meeting.messages.length]);

  const handleSubmitChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !humanAlive) return;
    onSendChat(chatInput);
    setChatInput('');
  };

  const canGhostInfluenceVote = !humanAlive && humanGhostRole === 'INFLUENCE' && !meeting.humanGhostVoted;
  const canCastVote = (humanAlive && !meeting.humanVoted) || canGhostInfluenceVote;
  const canUseJudge = humanAlive && humanSubRole === 'JUDGE' && !judgeUsed && !meeting.humanVoted;

  const confirmVote = (target: string | 'SKIP', useVerdict = false) => {
    if (!canCastVote) return;
    onVote(target, useVerdict);
    setSelectedId(null);
  };

  const aliveCount = players.filter((p) => p.alive).length;
  const votedCount = Object.keys(meeting.votes).filter((k) => k !== 'ghost_influence').length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6">
      <div className="flex h-full max-h-[720px] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-[#0D1522] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#111C2D] px-5 py-3.5">
          <div className="flex items-center gap-3">
            <ShieldAlert
              className={`h-6 w-6 ${
                meeting.reason === 'BODY' ? 'text-red-400' : 'text-amber-400'
              }`}
            />
            <div>
              <h2 className="font-display text-lg font-extrabold text-white sm:text-xl">
                {meeting.reason === 'BODY'
                  ? `Corpo Encontrado · ${meeting.locationName}`
                  : 'Reunião de Emergência · Cafeteria'}
              </h2>
              <p className="text-xs text-slate-400">
                Convocada por {meeting.callerClub.name}
                {meeting.victimClub ? ` · Vítima: ${meeting.victimClub.name}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-sm">
            <span className="font-mono-num text-slate-300">
              Votos: {votedCount}/{aliveCount}
            </span>
            <span className="font-mono-num rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1 font-bold text-amber-300">
              {Math.ceil(meeting.timeRemaining)}s
            </span>
          </div>
        </div>

        {/* Main 2-column body */}
        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-12">
          {/* Left: Voting Grid */}
          <div className="overflow-y-auto border-b border-slate-800 p-4 lg:col-span-7 lg:border-r lg:border-b-0">
            {/* Detective Clues Banner */}
            {humanSubRole === 'DETECTIVE' && detectiveClues.length > 0 && (
              <div className="mb-3 rounded-xl border border-amber-500/40 bg-amber-950/30 p-3 text-xs text-amber-200">
                <div className="mb-1 flex items-center gap-1.5 font-extrabold text-amber-300">
                  <Search className="h-3.5 w-3.5" />
                  CADERNO DO DETECTIVE
                </div>
                {detectiveClues.slice(0, 2).map((c, idx) => (
                  <p key={idx} className="leading-relaxed">
                    {c}
                  </p>
                ))}
              </div>
            )}

            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-400">
                {canGhostInfluenceVote
                  ? 'Função Influence: você pode lançar +1 voto fantasma secreto!'
                  : humanAlive
                  ? meeting.humanVoted
                    ? 'Seu voto foi registrado. Aguardando os demais clubes...'
                    : canUseJudge
                    ? 'Selecione um clube para votar (ou use Veredito 2x do Judge):'
                    : 'Clique em um clube para votar pela ejeção:'
                  : 'Você foi eliminado — observando a votação.'}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {players.map((p) => {
                const hasVoted = p.id in meeting.votes;
                const isSelected = selectedId === p.id;
                const isFellowImp = humanRole === 'IMPOSTOR' && p.role === 'IMPOSTOR';

                return (
                  <div
                    key={p.id}
                    onClick={() => {
                      if (p.alive && canCastVote) {
                        setSelectedId(isSelected ? null : p.id);
                      }
                    }}
                    className={`flex items-center justify-between gap-2 rounded-xl border p-2 transition ${
                      !p.alive
                        ? 'border-slate-800/70 bg-slate-900/40 opacity-45'
                        : isSelected
                        ? 'cursor-pointer border-amber-400 bg-amber-500/15'
                        : canCastVote
                        ? 'cursor-pointer border-slate-700/80 bg-slate-900/80 hover:border-slate-500'
                        : 'border-slate-800 bg-slate-900/70'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <img
                        src={p.club.spriteUrl}
                        alt={p.club.name}
                        className="h-9 w-8 shrink-0 object-contain"
                        referrerPolicy="no-referrer"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/40"
                            style={{ backgroundColor: p.color.hex }}
                          />
                          <p
                            className={`truncate text-xs font-bold ${
                              isFellowImp
                                ? 'text-red-400'
                                : p.isHuman
                                ? 'text-amber-300'
                                : 'text-white'
                            }`}
                          >
                            {p.club.name}
                          </p>
                        </div>
                        <p className="text-[10px] text-slate-400">
                          {p.color.name} · {!p.alive ? 'Eliminado' : hasVoted ? 'Já votou' : 'Analisando'}
                        </p>
                      </div>
                    </div>

                    {isSelected && canCastVote && (
                      <div className="flex shrink-0 items-center gap-1.5">
                        {canUseJudge && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              confirmVote(p.id, true);
                            }}
                            title="Veredito do Judge (Voto 2x)"
                            className="flex h-9 items-center gap-1 rounded-lg bg-amber-400 px-2.5 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
                          >
                            <Gavel className="h-3.5 w-3.5" />
                            2x
                          </button>
                        )}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            confirmVote(p.id, false);
                          }}
                          className="flex h-9 items-center gap-1 rounded-lg bg-emerald-500 px-3 text-xs font-extrabold text-slate-950 hover:bg-emerald-400"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Votar
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {canCastVote && (
              <div className="mt-4 flex justify-end">
                <button
                  onClick={() => confirmVote('SKIP', false)}
                  className="flex items-center gap-2 rounded-xl border border-slate-600 bg-slate-800 px-4 py-2.5 text-sm font-bold text-slate-200 hover:bg-slate-700"
                >
                  <SkipForward className="h-4 w-4" />
                  Pular Voto
                </button>
              </div>
            )}
          </div>

          {/* Right: Chat */}
          <div className="flex min-h-[240px] flex-col bg-[#090F1A] lg:col-span-5">
            <div className="border-b border-slate-800 px-4 py-2.5 text-xs font-bold text-slate-400">
              CHAT DA REUNIÃO · THE SKELD
            </div>

            <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
              {meeting.messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-xl border p-2.5 text-sm ${
                    m.senderClub
                      ? 'border-slate-800 bg-slate-900/90'
                      : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
                  }`}
                >
                  {m.senderClub ? (
                    <div className="flex items-start gap-2.5">
                      <img
                        src={m.senderClub.spriteUrl}
                        alt={m.senderClub.name}
                        className="h-8 w-7 shrink-0 object-contain"
                        referrerPolicy="no-referrer"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-300">{m.senderClub.name}</p>
                        <p className="text-sm text-white">{m.text}</p>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs font-semibold">{m.text}</p>
                  )}
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>

            {humanAlive && (
              <div className="border-t border-slate-800 bg-[#0B1320] p-3">
                {/* Chat Mode Switcher */}
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex rounded-lg bg-slate-950 p-0.5 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => setChatTab('QUICK')}
                      className={`rounded-md px-2.5 py-1 transition ${
                        !freeChatAllowed || chatTab === 'QUICK'
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Chat Rápido (Toda Idade)
                    </button>
                    <button
                      type="button"
                      disabled={!freeChatAllowed}
                      onClick={() => {
                        if (freeChatAllowed) setChatTab('FREE');
                      }}
                      title={
                        freeChatAllowed
                          ? 'Chat Livre liberado para 18+ anos'
                          : 'Chat Livre exclusivo para 18+ anos'
                      }
                      className={`rounded-md px-2.5 py-1 transition disabled:cursor-not-allowed disabled:opacity-45 ${
                        freeChatAllowed && chatTab === 'FREE'
                          ? 'bg-sky-500 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Chat Livre (18+)
                    </button>
                  </div>
                  {!freeChatAllowed && (
                    <span className="text-[10px] font-semibold text-amber-300">
                      Chat Livre: somente 18+ anos
                    </span>
                  )}
                </div>

                {freeChatAllowed && chatTab === 'FREE' ? (
                  <form onSubmit={handleSubmitChat} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Chat Livre (18+) · Comente na reunião..."
                      className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-500 text-slate-950 hover:bg-sky-400"
                      aria-label="Enviar mensagem"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  </form>
                ) : (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-1.5">
                      <select
                        value={quickTargetId}
                        onChange={(e) => setQuickTargetId(e.target.value)}
                        className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] font-bold text-white"
                        aria-label="Selecionar clube para citar"
                      >
                        <option value="">Clube...</option>
                        {players
                          .filter((p) => p.alive)
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.club.shortName}
                            </option>
                          ))}
                      </select>
                      <select
                        value={quickRoom}
                        onChange={(e) => setQuickRoom(e.target.value)}
                        className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] font-bold text-white"
                        aria-label="Selecionar sala da nave"
                      >
                        <option value="">Sala...</option>
                        {QUICK_ROOMS.map((rm) => (
                          <option key={rm} value={rm}>
                            {rm}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_CHAT_PHRASES.map((phrase) => (
                        <button
                          key={phrase}
                          type="button"
                          onClick={() => onSendChat(phrase)}
                          className="rounded-lg border border-slate-700 bg-slate-800/90 px-2.5 py-1.5 text-[11px] font-bold text-slate-200 transition hover:border-sky-400 hover:text-white"
                        >
                          {phrase}
                        </button>
                      ))}
                      {quickRoom && (
                        <button
                          type="button"
                          onClick={() => onSendChat(`Eu estava em ${quickRoom}.`)}
                          className="rounded-lg border border-sky-500/50 bg-sky-500/20 px-2.5 py-1.5 text-[11px] font-extrabold text-sky-200 transition hover:bg-sky-500/30"
                        >
                          Estava em {quickRoom}
                        </button>
                      )}
                      {quickTargetId && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              const target = players.find((p) => p.id === quickTargetId);
                              if (target) {
                                onSendChat(
                                  quickRoom
                                    ? `${target.club.name} é suspeito em ${quickRoom}!`
                                    : `${target.club.name} é suspeito!`
                                );
                              }
                            }}
                            className="rounded-lg border border-red-500/50 bg-red-500/20 px-2.5 py-1.5 text-[11px] font-extrabold text-red-200 transition hover:bg-red-500/30"
                          >
                            Acusar clube
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const target = players.find((p) => p.id === quickTargetId);
                              if (target) onSendChat(`Confio no ${target.club.name}.`);
                            }}
                            className="rounded-lg border border-emerald-500/50 bg-emerald-500/20 px-2.5 py-1.5 text-[11px] font-extrabold text-emerald-200 transition hover:bg-emerald-500/30"
                          >
                            Defender clube
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
