import React from 'react';
import { Sparkles, X } from 'lucide-react';
import { ClubInfo } from '../data/clubs';

interface ShapeshiftModalProps {
  targets: Array<{ id: string; club: ClubInfo }>;
  onSelect: (targetId: string) => void;
  onClose: () => void;
}

export const ShapeshiftModal: React.FC<ShapeshiftModalProps> = ({
  targets,
  onSelect,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-purple-500/50 bg-[#120C1F] p-6 text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b border-purple-900/60 pb-3">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5 text-purple-400" />
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                Transformar · Shapeshifter
              </h2>
              <p className="text-xs text-purple-300">
                Escolha um clube vivo para assumir a camisa dele por 18 segundos.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white"
            aria-label="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid max-h-[60vh] grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
          {targets.map((t) => (
            <button
              key={t.id}
              onClick={() => onSelect(t.id)}
              className="flex flex-col items-center rounded-xl border border-purple-800/60 bg-slate-900/90 p-2.5 transition hover:border-purple-400 hover:bg-purple-950/50"
            >
              <img
                src={t.club.spriteUrl}
                alt={t.club.name}
                className="h-12 w-10 object-contain"
                referrerPolicy="no-referrer"
              />
              <span className="mt-1 w-full truncate text-center text-xs font-bold text-white">
                {t.club.name}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
