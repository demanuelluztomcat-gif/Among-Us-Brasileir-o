import React, { useEffect, useState } from 'react';
import { Activity, X } from 'lucide-react';
import { ClubInfo } from '../data/clubs';

interface VitalsModalProps {
  battery: number;
  getVitals: () => Array<{ id: string; club: ClubInfo; status: 'ALIVE' | 'DEAD' }>;
  onConsumeBattery: (dt: number) => void;
  onClose: () => void;
}

export const VitalsModal: React.FC<VitalsModalProps> = ({
  battery,
  getVitals,
  onConsumeBattery,
  onClose,
}) => {
  const [list, setList] = useState(getVitals);

  useEffect(() => {
    const id = window.setInterval(() => {
      onConsumeBattery(0.25);
      setList(getVitals());
    }, 250);
    return () => window.clearInterval(id);
  }, [getVitals, onConsumeBattery]);

  useEffect(() => {
    if (battery <= 0) {
      onClose();
    }
  }, [battery, onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-emerald-700/60 bg-[#08131A] p-6 text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <Activity className="h-5 w-5 text-emerald-400" />
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                Painel de Vitais · Scientist
              </h2>
              <p className="font-mono-num text-xs text-emerald-300">
                Bateria restante: {battery}s (recarrega ao fazer tasks)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white"
            aria-label="Fechar vitais"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid max-h-[60vh] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
          {list.map((v) => {
            const alive = v.status === 'ALIVE';
            return (
              <div
                key={v.id}
                className={`flex items-center gap-3 rounded-xl border p-2.5 ${
                  alive
                    ? 'border-emerald-600/40 bg-emerald-950/25'
                    : 'border-red-600/50 bg-red-950/35'
                }`}
              >
                <img
                  src={v.club.spriteUrl}
                  alt={v.club.name}
                  className={`h-11 w-9 shrink-0 object-contain ${!alive ? 'opacity-45 grayscale' : ''}`}
                  referrerPolicy="no-referrer"
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-white">{v.club.name}</p>
                  <p
                    className={`font-mono-num text-xs font-extrabold ${
                      alive ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    {alive ? 'OK · VIVO' : 'MORTO'}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
