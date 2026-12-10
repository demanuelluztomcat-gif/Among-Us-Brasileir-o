import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, CreditCard, FolderDown, Shield, X } from 'lucide-react';
import { AssignedTask } from '../game/types';
import { ClubInfo } from '../data/clubs';
import { soundEngine } from '../audio/soundEngine';

interface TaskModalProps {
  task: AssignedTask;
  playerClub: ClubInfo;
  onComplete: (stationId: string) => void;
  onClose: () => void;
}

export const TaskModal: React.FC<TaskModalProps> = ({
  task,
  playerClub,
  onComplete,
  onClose,
}) => {
  const [done, setDone] = useState(false);

  const finish = () => {
    if (done) return;
    setDone(true);
    setTimeout(() => {
      onComplete(task.stationId);
    }, 450);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-700 bg-[#111824] p-6 text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <p className="text-xs font-extrabold tracking-wider text-amber-400">
              TASK INNERSLOTH · THE SKELD
            </p>
            <h2 className="font-display text-xl font-bold text-white">{task.label}</h2>
          </div>
          <button
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white"
            aria-label="Fechar task"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {done ? (
          <div className="flex flex-col items-center justify-center py-12 text-emerald-400">
            <CheckCircle2 className="mb-3 h-14 w-14" />
            <p className="font-display text-2xl font-extrabold text-white">Task Completa!</p>
          </div>
        ) : (
          <>
            {task.kind === 'ADMIN_CARD_SWIPE' && (
              <AdminCardSwipeTask club={playerClub} onSuccess={finish} />
            )}
            {task.kind === 'FIX_WIRING' && <FixWiringTask onSuccess={finish} />}
            {task.kind === 'START_REACTOR' && <StartReactorTask onSuccess={finish} />}
            {task.kind === 'CLEAR_ASTEROIDS' && <ClearAsteroidsTask onSuccess={finish} />}
            {task.kind === 'SUBMIT_SCAN' && (
              <SubmitScanTask club={playerClub} onSuccess={finish} />
            )}
            {task.kind === 'CLEAN_O2_FILTER' && <CleanO2FilterTask onSuccess={finish} />}
            {task.kind === 'PRIME_SHIELDS' && <PrimeShieldsTask onSuccess={finish} />}
            {task.kind === 'DOWNLOAD_DATA' && <DownloadDataTask onSuccess={finish} />}
          </>
        )}
      </div>
    </div>
  );
};

// 1. Admin: Passar Cartão (Card Swipe)
const AdminCardSwipeTask: React.FC<{ club: ClubInfo; onSuccess: () => void }> = ({
  club,
  onSuccess,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const [posPct, setPosPct] = useState(0);
  const [status, setStatus] = useState('PASSE O CARTÃO PELA LEITORA');
  const [statusColor, setStatusColor] = useState('text-emerald-300');
  const startTimeRef = useRef<number>(0);

  const handleStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    setPosPct(0);
    startTimeRef.current = performance.now();
    setStatus('DESLIZANDO...');
    setStatusColor('text-amber-300');
  };

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const raw = ((e.clientX - rect.left) / Math.max(1, rect.width - 96)) * 100;
    setPosPct(Math.max(0, Math.min(100, raw)));
  };

  const handleEnd = () => {
    if (!dragging) return;
    setDragging(false);
    const elapsed = (performance.now() - startTimeRef.current) / 1000;
    if (posPct < 88) {
      soundEngine.playSabotageAlarm();
      setStatus('LEITURA RUIM. TENTE DE NOVO.');
      setStatusColor('text-red-400');
      setPosPct(0);
    } else if (elapsed < 0.25) {
      soundEngine.playSabotageAlarm();
      setStatus('MUITO RÁPIDO! TENTE DE NOVO.');
      setStatusColor('text-red-400');
      setPosPct(0);
    } else if (elapsed > 1.35) {
      soundEngine.playSabotageAlarm();
      setStatus('MUITO DEVAGAR! TENTE DE NOVO.');
      setStatusColor('text-red-400');
      setPosPct(0);
    } else {
      soundEngine.playClick();
      setStatus('ACEITO! OBRIGADO.');
      setStatusColor('text-emerald-400');
      onSuccess();
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-300">
        Arraste seu crachá de membro da esquerda até a direita em velocidade média (nem rápido nem devagar).
      </p>

      <div className="rounded-xl border-2 border-slate-600 bg-slate-900 p-4">
        <div className="mb-4 rounded-lg border border-emerald-500/40 bg-[#051F14] px-3 py-2 text-center">
          <span className={`font-mono-num text-xs font-extrabold ${statusColor}`}>{status}</span>
        </div>

        <div
          ref={trackRef}
          onPointerMove={handleMove}
          onPointerUp={handleEnd}
          onPointerCancel={handleEnd}
          className="relative h-24 touch-none rounded-xl border border-slate-700 bg-slate-950 p-2"
        >
          <div className="absolute inset-x-3 top-1/2 h-2 -translate-y-1/2 rounded-full bg-slate-800" />
          <div
            onPointerDown={handleStart}
            style={{ left: `calc(${posPct}% * 0.72 + 8px)` }}
            className="absolute top-2 flex h-20 w-28 cursor-grab items-center gap-2 rounded-lg border-2 border-sky-300 bg-gradient-to-br from-slate-100 to-slate-300 p-2 text-slate-900 shadow-lg active:cursor-grabbing"
          >
            <img
              src={club.spriteUrl}
              alt={club.name}
              className="h-12 w-10 shrink-0 object-contain"
              referrerPolicy="no-referrer"
            />
            <div className="min-w-0">
              <CreditCard className="h-4 w-4 text-sky-700" />
              <p className="truncate text-[10px] font-black uppercase">{club.shortName}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// 2. Electrical / Storage: Consertar Fiação (Fix Wiring)
const WIRES = [
  { id: 'red', label: 'Vermelho', hex: '#EF4444' },
  { id: 'blue', label: 'Azul', hex: '#3B82F6' },
  { id: 'yellow', label: 'Amarelo', hex: '#FACC15' },
  { id: 'pink', label: 'Rosa', hex: '#EC4899' },
];

const FixWiringTask: React.FC<{ onSuccess: () => void }> = ({ onSuccess }) => {
  const [rightOrder] = useState(() => [...WIRES].sort(() => Math.random() - 0.5));
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [matched, setMatched] = useState<string[]>([]);

  const handleRightClick = (id: string) => {
    if (!selectedLeft) return;
    if (selectedLeft === id && !matched.includes(id)) {
      soundEngine.playClick();
      const next = [...matched, id];
      setMatched(next);
      setSelectedLeft(null);
      if (next.length === WIRES.length) {
        onSuccess();
      }
    } else {
      soundEngine.playSabotageAlarm();
      setSelectedLeft(null);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-300">
        Conecte cada fio da esquerda ao terminal da mesma cor à direita ({matched.length}/4).
      </p>
      <div className="grid grid-cols-2 gap-8 rounded-xl border border-slate-700 bg-slate-950 p-4">
        <div className="space-y-3">
          {WIRES.map((w) => {
            const isMatched = matched.includes(w.id);
            const isSelected = selectedLeft === w.id;
            return (
              <button
                key={w.id}
                disabled={isMatched}
                onClick={() => {
                  soundEngine.playClick();
                  setSelectedLeft(w.id);
                }}
                className={`flex w-full items-center justify-between rounded-lg border px-3 py-2.5 text-sm font-bold transition ${
                  isMatched
                    ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-300 opacity-60'
                    : isSelected
                    ? 'border-white bg-slate-800 text-white'
                    : 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <span>{w.label}</span>
                <span className="h-4 w-8 rounded" style={{ backgroundColor: w.hex }} />
              </button>
            );
          })}
        </div>
        <div className="space-y-3">
          {rightOrder.map((w) => {
            const isMatched = matched.includes(w.id);
            return (
              <button
                key={w.id}
                disabled={isMatched}
                onClick={() => handleRightClick(w.id)}
                className={`flex w-full items-center justify-between rounded-lg border px-3 py-2.5 text-sm font-bold transition ${
                  isMatched
                    ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-300 opacity-60'
                    : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500'
                }`}
              >
                <span className="h-4 w-8 rounded" style={{ backgroundColor: w.hex }} />
                <span>{isMatched ? 'Ligado' : w.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// 3. Reactor: Iniciar Reator (Simon Says 3x3 Keypad)
const StartReactorTask: React.FC<{ onSuccess: () => void }> = ({ onSuccess }) => {
  const [sequence] = useState<number[]>(() =>
    Array.from({ length: 5 }, () => Math.floor(Math.random() * 9))
  );
  const [round, setRound] = useState(1);
  const [litCell, setLitCell] = useState<number | null>(null);
  const [showing, setShowing] = useState(true);
  const [inputIdx, setInputIdx] = useState(0);

  useEffect(() => {
    setShowing(true);
    setInputIdx(0);
    const timers: number[] = [];
    for (let i = 0; i < round; i++) {
      timers.push(
        window.setTimeout(() => {
          setLitCell(sequence[i]);
          soundEngine.playClick();
        }, i * 520 + 250)
      );
      timers.push(
        window.setTimeout(() => {
          setLitCell(null);
        }, i * 520 + 550)
      );
    }
    timers.push(
      window.setTimeout(() => {
        setShowing(false);
      }, round * 520 + 350)
    );
    return () => timers.forEach(clearTimeout);
  }, [round, sequence]);

  const handlePress = (idx: number) => {
    if (showing) return;
    setLitCell(idx);
    window.setTimeout(() => setLitCell(null), 160);
    if (idx === sequence[inputIdx]) {
      soundEngine.playClick();
      const nextIdx = inputIdx + 1;
      if (nextIdx >= round) {
        if (round >= 5) {
          onSuccess();
        } else {
          setRound((r) => r + 1);
        }
      } else {
        setInputIdx(nextIdx);
      }
    } else {
      soundEngine.playSabotageAlarm();
      setRound(1);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-300">
          {showing ? 'Observe a sequência azul do reator...' : 'Repita a sequência no painel!'}
        </p>
        <span className="font-mono-num rounded bg-slate-800 px-2.5 py-1 text-xs font-bold text-sky-400">
          Etapa {round}/5
        </span>
      </div>
      <div className="mx-auto grid w-64 grid-cols-3 gap-2.5 rounded-2xl border-2 border-slate-700 bg-slate-950 p-4">
        {Array.from({ length: 9 }, (_, idx) => {
          const isLit = litCell === idx;
          return (
            <button
              key={idx}
              disabled={showing}
              onClick={() => handlePress(idx)}
              className={`h-16 rounded-lg border-2 transition ${
                isLit
                  ? 'border-cyan-200 bg-cyan-400 shadow-[0_0_16px_#22d3ee]'
                  : 'border-slate-700 bg-slate-800 hover:bg-slate-700'
              }`}
              aria-label={`Botão ${idx + 1}`}
            />
          );
        })}
      </div>
    </div>
  );
};

// 4. Weapons: Destruir Asteroides (Clear Asteroids)
const ClearAsteroidsTask: React.FC<{ onSuccess: () => void }> = ({ onSuccess }) => {
  const [hits, setHits] = useState(0);
  const [asteroids, setAsteroids] = useState(() =>
    Array.from({ length: 4 }, (_, i) => ({
      id: i + 1,
      x: 15 + ((i * 23) % 70),
      y: 18 + ((i * 19) % 62),
      vx: (i % 2 === 0 ? 1 : -1) * (0.45 + Math.random() * 0.4),
      vy: (i % 2 === 0 ? -1 : 1) * (0.35 + Math.random() * 0.35),
    }))
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      setAsteroids((prev) =>
        prev.map((a) => {
          let nx = a.x + a.vx;
          let ny = a.y + a.vy;
          let vx = a.vx;
          let vy = a.vy;
          if (nx < 10 || nx > 90) vx = -vx;
          if (ny < 14 || ny > 86) vy = -vy;
          return { ...a, x: Math.max(10, Math.min(90, nx)), y: Math.max(14, Math.min(86, ny)), vx, vy };
        })
      );
    }, 35);
    return () => window.clearInterval(id);
  }, []);

  const shootAsteroid = (aid: number) => {
    soundEngine.playClick();
    const nextHits = hits + 1;
    setHits(nextHits);
    if (nextHits >= 8) {
      onSuccess();
      return;
    }
    setAsteroids((prev) =>
      prev.map((a) =>
        a.id === aid
          ? {
              ...a,
              x: 15 + Math.random() * 70,
              y: 18 + Math.random() * 64,
            }
          : a
      )
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-300">Clique nos asteroides no radar para destruí-los.</p>
        <span className="font-mono-num text-xs font-extrabold text-emerald-400">
          Destruídos: {hits}/8
        </span>
      </div>
      <div className="relative h-56 overflow-hidden rounded-xl border-2 border-emerald-700/60 bg-[#051B14]">
        <div className="pointer-events-none absolute inset-0 opacity-25 [background-image:radial-gradient(#34d399_1px,transparent_1px)] [background-size:20px_20px]" />
        {asteroids.map((a) => (
          <button
            key={a.id}
            onClick={() => shootAsteroid(a.id)}
            style={{ left: `${a.x}%`, top: `${a.y}%` }}
            className="absolute h-11 w-11 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-emerald-300/80 bg-emerald-800/85 text-xs font-black text-emerald-100 shadow-lg hover:scale-110 active:scale-95"
            aria-label="Asteroide"
          >
            ✦
          </button>
        ))}
      </div>
    </div>
  );
};

// 5. MedBay: Submeter Escâner (Submit Scan)
const SubmitScanTask: React.FC<{ club: ClubInfo; onSuccess: () => void }> = ({
  club,
  onSuccess,
}) => {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setProgress((prev) => {
        const next = Math.min(100, prev + 2.5);
        if (next >= 100) {
          window.clearInterval(id);
          soundEngine.playClick();
          onSuccess();
        }
        return next;
      });
    }, 90);
    return () => window.clearInterval(id);
  }, [onSuccess]);

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-300">
        Escâner MedBay em andamento para confirmar sua identidade como Tripulante.
      </p>
      <div className="relative flex items-center gap-5 overflow-hidden rounded-xl border border-emerald-600/50 bg-[#041D1B] p-4">
        <div className="relative flex h-36 w-28 shrink-0 items-center justify-center rounded-lg border border-emerald-500/40 bg-black/40">
          <img
            src={club.spriteUrl}
            alt={club.name}
            className="h-24 w-20 object-contain"
            referrerPolicy="no-referrer"
          />
          <div
            className="pointer-events-none absolute right-0 left-0 h-1 bg-emerald-400 shadow-[0_0_12px_#34d399]"
            style={{ top: `${10 + (progress / 100) * 80}%` }}
          />
        </div>

        <div className="font-mono-num space-y-1.5 text-xs text-emerald-300">
          <p>CLUBE: {club.name.toUpperCase()}</p>
          <p>ID: BR-{club.shortName}01</p>
          <p>ALTURA: 1,07m · PESO: 42kg</p>
          <p>STATUS: ESCANEANDO ({Math.round(progress)}%)</p>
          <div className="mt-2 h-2.5 w-48 overflow-hidden rounded-full bg-slate-800">
            <div className="h-full bg-emerald-400" style={{ width: `${progress}%` }} />
          </div>
        </div>
      </div>
    </div>
  );
};

// 6. O2 / Cafeteria: Limpar Filtro O2 / Esvaziar Lixo
const CleanO2FilterTask: React.FC<{ onSuccess: () => void }> = ({ onSuccess }) => {
  const [leaves, setLeaves] = useState(() =>
    Array.from({ length: 6 }, (_, i) => ({
      id: i + 1,
      x: 34 + ((i * 17) % 54),
      y: 16 + ((i * 21) % 68),
      cleared: false,
    }))
  );

  const clearLeaf = (id: number) => {
    soundEngine.playClick();
    const next = leaves.map((l) => (l.id === id ? { ...l, cleared: true } : l));
    setLeaves(next);
    if (next.every((l) => l.cleared)) {
      onSuccess();
    }
  };

  const remaining = leaves.filter((l) => !l.cleared).length;

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-300">
        Clique em todas as folhas e detritos para puxá-los para o duto de sucção ({remaining} restantes).
      </p>
      <div className="relative h-52 overflow-hidden rounded-xl border border-slate-700 bg-slate-950">
        <div className="absolute top-0 bottom-0 left-0 flex w-20 flex-col items-center justify-center border-r-2 border-slate-700 bg-slate-900">
          <span className="text-[10px] font-black tracking-widest text-sky-400">SUCÇÃO</span>
          <span className="mt-1 text-lg text-sky-400">←</span>
        </div>
        {leaves.map((l) =>
          l.cleared ? null : (
            <button
              key={l.id}
              onClick={() => clearLeaf(l.id)}
              style={{ left: `${l.x}%`, top: `${l.y}%` }}
              className="absolute flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-xl border border-emerald-500/60 bg-emerald-900/80 text-lg shadow-md hover:scale-110"
              aria-label="Limpar folha"
            >
              🍃
            </button>
          )
        )}
      </div>
    </div>
  );
};

// 7. Shields: Ativar Escudos (Prime Shields 7-hex grid)
const PrimeShieldsTask: React.FC<{ onSuccess: () => void }> = ({ onSuccess }) => {
  const [hexes, setHexes] = useState([true, false, true, true, false, true, false]);

  const toggleHex = (idx: number) => {
    soundEngine.playClick();
    const next = hexes.map((isRed, i) => (i === idx ? !isRed : isRed));
    setHexes(next);
    if (next.every((isRed) => !isRed)) {
      onSuccess();
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-300">
        Clique em todos os hexágonos vermelhos para deixá-los brancos e ativar os escudos.
      </p>
      <div className="mx-auto grid w-64 grid-cols-3 gap-3 rounded-2xl border border-slate-700 bg-slate-950 p-5">
        {hexes.map((isRed, idx) => (
          <button
            key={idx}
            onClick={() => toggleHex(idx)}
            className={`flex h-16 items-center justify-center rounded-2xl border-2 transition ${
              idx === 6 ? 'col-start-2' : ''
            } ${
              isRed
                ? 'border-red-300 bg-red-500 text-white hover:bg-red-400'
                : 'border-slate-300 bg-slate-100 text-slate-900'
            }`}
          >
            <Shield className="h-6 w-6" />
          </button>
        ))}
      </div>
    </div>
  );
};

// 8. Comms / Nav: Baixar Dados (Download Data)
const DownloadDataTask: React.FC<{ onSuccess: () => void }> = ({ onSuccess }) => {
  const [started, setStarted] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!started) return;
    const id = window.setInterval(() => {
      setProgress((prev) => {
        const next = Math.min(100, prev + 3.5);
        if (next >= 100) {
          window.clearInterval(id);
          soundEngine.playClick();
          onSuccess();
        }
        return next;
      });
    }, 80);
    return () => window.clearInterval(id);
  }, [started, onSuccess]);

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-300">
        Clique em Baixar Dados e aguarde a transferência completa para o servidor da nave.
      </p>
      <div className="rounded-xl border border-slate-700 bg-slate-950 p-5 text-center">
        <div className="mb-4 flex items-center justify-between px-4 text-sky-400">
          <FolderDown className="h-10 w-10" />
          <span className="font-mono-num text-xs font-bold text-slate-400">
            {started ? `TRANSFERINDO... ${Math.round(progress)}%` : 'PRONTO PARA BAIXAR'}
          </span>
          <FolderDown className="h-10 w-10 text-emerald-400" />
        </div>
        <div className="h-4 w-full overflow-hidden rounded-full bg-slate-800">
          <div className="h-full bg-sky-400 transition-all" style={{ width: `${progress}%` }} />
        </div>
        {!started && (
          <button
            onClick={() => {
              soundEngine.playClick();
              setStarted(true);
            }}
            className="mt-5 rounded-xl bg-sky-500 px-6 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-sky-400"
          >
            Download
          </button>
        )}
      </div>
    </div>
  );
};
