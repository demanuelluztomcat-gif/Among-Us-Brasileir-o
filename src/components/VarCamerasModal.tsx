import React, { useEffect, useState } from 'react';
import { X, Video } from 'lucide-react';
import { ClubInfo } from '../data/clubs';
import { SECURITY_CAMERA_ZONES } from '../game/mapData';

interface VarCamerasModalProps {
  getFeed: (zoneId: string) => Array<{ club: ClubInfo; alive: boolean; x: number; y: number }>;
  onClose: () => void;
}

export const VarCamerasModal: React.FC<VarCamerasModalProps> = ({ getFeed, onClose }) => {
  const [feeds, setFeeds] = useState<
    Record<string, Array<{ club: ClubInfo; alive: boolean; x: number; y: number }>>
  >({});

  useEffect(() => {
    const refresh = () => {
      const next: Record<string, Array<{ club: ClubInfo; alive: boolean; x: number; y: number }>> =
        {};
      for (const z of SECURITY_CAMERA_ZONES) {
        next[z.id] = getFeed(z.id);
      }
      setFeeds(next);
    };
    refresh();
    const id = window.setInterval(refresh, 150);
    return () => window.clearInterval(id);
  }, [getFeed]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl rounded-2xl border border-slate-700 bg-[#0B1220] p-6 text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <Video className="h-5 w-5 text-sky-400" />
            <h2 className="font-display text-xl font-bold text-white">
              Câmeras de Segurança · The Skeld
            </h2>
          </div>
          <button
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white"
            aria-label="Fechar câmeras"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {SECURITY_CAMERA_ZONES.map((z) => {
            const list = feeds[z.id] || [];
            return (
              <div
                key={z.id}
                className="relative h-44 overflow-hidden rounded-xl border border-slate-700 bg-[#060C14] p-3"
              >
                <div className="mb-2 flex items-center justify-between text-xs font-semibold text-sky-300">
                  <span>{z.name}</span>
                  <span className="font-mono-num text-slate-400">{list.length} no setor</span>
                </div>
                <div className="relative h-32 rounded-lg border border-slate-800/80 bg-[#0D1A2B]">
                  {list.map((item, idx) => (
                    <div
                      key={`${item.club.id}_${idx}`}
                      style={{
                        left: `${Math.min(90, Math.max(10, item.x * 100))}%`,
                        top: `${Math.min(82, Math.max(18, item.y * 100))}%`,
                      }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 text-center"
                    >
                      {item.alive ? (
                        <img
                          src={item.club.spriteUrl}
                          alt={item.club.name}
                          className="mx-auto h-10 w-10 object-contain"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="mx-auto rounded bg-red-600/80 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          CORPO
                        </div>
                      )}
                      <span className="block text-[10px] font-bold text-slate-200">
                        {item.club.shortName}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
