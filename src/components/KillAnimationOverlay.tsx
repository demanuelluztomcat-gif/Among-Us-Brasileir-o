import React, { useEffect, useRef } from 'react';
import { KillAnimationEvent, KillAnimKind } from '../game/types';

interface KillAnimationOverlayProps {
  event: KillAnimationEvent;
  onFinish: () => void;
}

const KILL_TITLES: Record<KillAnimKind, { title: string; accent: string }> = {
  ARMA: { title: 'ARMA · TIRO FATAL', accent: 'text-amber-400' },
  FACA: { title: 'FACA · GOLPE RELÂMPAGO', accent: 'text-red-400' },
  LINGUA: { title: 'LÍNGUA · ATAQUE ALIENÍGENA', accent: 'text-rose-400' },
  AMASSAR: { title: 'AMASSAR · ESMAGAMENTO', accent: 'text-orange-400' },
  VIBORA: { title: 'VÍBORA · VENENO ÁCIDO', accent: 'text-lime-400' },
};

export const KillAnimationOverlay: React.FC<KillAnimationOverlayProps> = ({ event, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(onFinish, 1750);
    return () => window.clearTimeout(timer);
  }, [event.id, onFinish]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const killerImg = new Image();
    killerImg.src = event.killerClub.spriteUrl;
    const victimImg = new Image();
    victimImg.src = event.victimClub.spriteUrl;

    let rafId = 0;
    const start = performance.now();
    const DURATION = 1650;

    const drawCharacter = (
      x: number,
      y: number,
      facing: 1 | -1,
      img: HTMLImageElement,
      hex: string,
      shadowHex: string,
      halved: boolean,
      acidPuddle: boolean,
      scaleX = 1,
      scaleY = 1,
      jawOpen = 0
    ) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(facing * scaleX, scaleY);

      if (halved) {
        // Puddle
        ctx.fillStyle = acidPuddle ? 'rgba(132, 204, 22, 0.7)' : 'rgba(220, 38, 38, 0.72)';
        ctx.beginPath();
        ctx.ellipse(0, 36, 52, 16, 0, 0, Math.PI * 2);
        ctx.fill();

        // Lower halved body
        ctx.fillStyle = event.useColorSuit ? hex : event.victimClub.primaryColor;
        ctx.strokeStyle = '#09090B';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.roundRect(-28, 6, 56, 32, 10);
        ctx.fill();
        ctx.stroke();

        // Cross-section meat
        ctx.fillStyle = acidPuddle ? '#65A30D' : '#DC2626';
        ctx.beginPath();
        ctx.ellipse(0, 6, 25, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Sticking out white bone
        ctx.fillStyle = '#F8FAFC';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(-6, -24, 12, 30, 4);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-6, -24, 7, 0, Math.PI * 2);
        ctx.arc(6, -24, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.restore();
        return;
      }

      if (event.useColorSuit || !img.complete || img.naturalWidth === 0) {
        // Backpack
        ctx.fillStyle = shadowHex;
        ctx.strokeStyle = '#09090B';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.roundRect(-40, -14, 18, 46, 8);
        ctx.fill();
        ctx.stroke();

        // Suit body
        ctx.fillStyle = hex;
        ctx.beginPath();
        ctx.roundRect(-26, -42, 54, 76, 24);
        ctx.fill();
        ctx.stroke();

        // Visor
        ctx.fillStyle = '#93C5FD';
        ctx.beginPath();
        ctx.roundRect(-2, -32, 34, 22, 10);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.ellipse(18, -25, 7, 3.5, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.drawImage(img, -42, -52, 84, 102);
      }

      // Alien Mouth Opening for Lingua
      if (jawOpen > 0.05) {
        ctx.fillStyle = '#450A0A';
        ctx.strokeStyle = '#09090B';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(18, 4, 16 * jawOpen, 18 * jawOpen, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Sharp white teeth
        ctx.fillStyle = '#F8FAFC';
        for (let t = -2; t <= 2; t++) {
          ctx.beginPath();
          ctx.moveTo(10 + t * 5, -8 * jawOpen);
          ctx.lineTo(13 + t * 5, -2 * jawOpen);
          ctx.lineTo(16 + t * 5, -8 * jawOpen);
          ctx.fill();
        }
      }

      ctx.restore();
    };

    const drawFrame = (now: number) => {
      const elapsed = now - start;
      const p = Math.min(1, elapsed / DURATION);

      const W = canvas.width;
      const H = canvas.height;
      ctx.clearRect(0, 0, W, H);

      // Cinematic dark theater & red Among Us slash band
      ctx.fillStyle = '#05070D';
      ctx.fillRect(0, 0, W, H);

      const bandColor = event.kind === 'VIBORA' ? '#1A2E05' : '#450A0A';
      const bandAccent = event.kind === 'VIBORA' ? '#84CC16' : '#EF4444';
      ctx.fillStyle = bandColor;
      ctx.fillRect(0, H * 0.24, W, H * 0.52);
      ctx.fillStyle = bandAccent;
      ctx.fillRect(0, H * 0.24, W, 4);
      ctx.fillRect(0, H * 0.76 - 4, W, 4);

      // Subtle radial spotlight
      const grad = ctx.createRadialGradient(W * 0.5, H * 0.5, 40, W * 0.5, H * 0.5, 290);
      grad.addColorStop(0, event.kind === 'VIBORA' ? 'rgba(132, 204, 22, 0.25)' : 'rgba(239, 68, 68, 0.26)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      const hitMoment = 0.44;
      const isHit = p >= hitMoment;
      const shake = p >= hitMoment && p < hitMoment + 0.16 ? (Math.random() - 0.5) * 14 : 0;

      ctx.save();
      ctx.translate(shake, shake * 0.6);

      const cy = H * 0.54;
      let kx = W * 0.28;
      let vx = W * 0.72;
      let vScaleX = 1;
      let vScaleY = 1;
      let jawOpen = 0;

      if (event.kind === 'ARMA') {
        // Killer stands left, aims gun, fires bullet at 0.44
        const recoil = p >= hitMoment && p < hitMoment + 0.12 ? -10 : 0;
        kx = W * 0.26 + recoil;
        vx = isHit ? W * 0.75 : W * 0.72;

        drawCharacter(
          kx,
          cy,
          1,
          killerImg,
          event.killerColor.hex,
          event.killerColor.shadowHex,
          false,
          false
        );

        // Pistol in hand
        ctx.save();
        ctx.translate(kx + 42, cy - 6);
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = '#09090B';
        ctx.lineWidth = 3;
        ctx.fillRect(0, -6, 34, 11);
        ctx.strokeRect(0, -6, 34, 11);
        ctx.fillRect(0, 3, 11, 16);
        ctx.strokeRect(0, 3, 11, 16);

        // Muzzle flash & bullet
        if (p >= hitMoment - 0.08 && p < hitMoment + 0.12) {
          ctx.fillStyle = '#FDE047';
          ctx.beginPath();
          ctx.arc(42, -1, 16, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        if (p >= hitMoment - 0.08 && p <= hitMoment + 0.06) {
          const bt = (p - (hitMoment - 0.08)) / 0.14;
          const bx = kx + 76 + bt * (vx - (kx + 76));
          ctx.fillStyle = '#FACC15';
          ctx.fillRect(bx - 16, cy - 8, 28, 5);
        }

        drawCharacter(
          vx,
          cy,
          -1,
          victimImg,
          event.victimColor.hex,
          event.victimColor.shadowHex,
          isHit,
          false
        );
      } else if (event.kind === 'FACA') {
        // Killer lunges right across victim
        const dash = p < 0.3 ? 0 : Math.min(1, (p - 0.3) / 0.15);
        kx = W * 0.25 + dash * W * 0.34;
        drawCharacter(
          vx,
          cy,
          -1,
          victimImg,
          event.victimColor.hex,
          event.victimColor.shadowHex,
          isHit,
          false
        );
        drawCharacter(
          kx,
          cy,
          1,
          killerImg,
          event.killerColor.hex,
          event.killerColor.shadowHex,
          false,
          false
        );

        // Knife blade
        ctx.save();
        ctx.translate(kx + 38, cy - 10);
        ctx.rotate(p >= hitMoment ? 0.55 : -0.8);
        ctx.fillStyle = '#E2E8F0';
        ctx.strokeStyle = '#09090B';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.lineTo(42, -2);
        ctx.lineTo(0, 7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#78350F';
        ctx.fillRect(-14, -4, 15, 8);
        ctx.restore();

        // Crimson X slash arcs
        if (p >= hitMoment - 0.04 && p < hitMoment + 0.28) {
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.moveTo(vx - 46, cy - 48);
          ctx.lineTo(vx + 46, cy + 44);
          ctx.moveTo(vx + 46, cy - 48);
          ctx.lineTo(vx - 46, cy + 44);
          ctx.stroke();
          ctx.strokeStyle = '#EF4444';
          ctx.lineWidth = 3;
          ctx.stroke();
        }
      } else if (event.kind === 'LINGUA') {
        // Alien Tongue shoots out from open jaw
        jawOpen = p > 0.18 && p < 0.72 ? Math.min(1, (p - 0.18) * 5) : 0;
        const tongueReach =
          p < 0.28
            ? 0
            : p < hitMoment
            ? (p - 0.28) / (hitMoment - 0.28)
            : p < 0.72
            ? 1 - (p - hitMoment) / 0.28
            : 0;

        drawCharacter(
          vx,
          cy,
          -1,
          victimImg,
          event.victimColor.hex,
          event.victimColor.shadowHex,
          isHit,
          false
        );
        drawCharacter(
          kx,
          cy,
          1,
          killerImg,
          event.killerColor.hex,
          event.killerColor.shadowHex,
          false,
          false,
          1,
          1,
          jawOpen
        );

        if (tongueReach > 0.02) {
          const tipX = kx + 28 + tongueReach * (vx - kx - 10);
          ctx.strokeStyle = '#09090B';
          ctx.lineWidth = 14;
          ctx.beginPath();
          ctx.moveTo(kx + 24, cy + 4);
          ctx.lineTo(tipX, cy - 2);
          ctx.stroke();

          ctx.strokeStyle = '#FB7185';
          ctx.lineWidth = 8;
          ctx.beginPath();
          ctx.moveTo(kx + 24, cy + 4);
          ctx.lineTo(tipX, cy - 2);
          ctx.stroke();

          // Sharp tongue tip
          ctx.fillStyle = '#F43F5E';
          ctx.beginPath();
          ctx.moveTo(tipX + 16, cy - 2);
          ctx.lineTo(tipX - 8, cy - 12);
          ctx.lineTo(tipX - 8, cy + 8);
          ctx.closePath();
          ctx.fill();
        }
      } else if (event.kind === 'AMASSAR') {
        // Killer dashes in, crushes/squashes victim vertically
        const lunge = p < 0.25 ? 0 : Math.min(1, (p - 0.25) / 0.16);
        kx = W * 0.25 + lunge * W * 0.37;
        if (p >= 0.38 && p < hitMoment) {
          vScaleX = 1.35;
          vScaleY = 0.55;
        }
        drawCharacter(
          vx,
          cy,
          -1,
          victimImg,
          event.victimColor.hex,
          event.victimColor.shadowHex,
          isHit,
          false,
          vScaleX,
          vScaleY
        );
        drawCharacter(
          kx,
          cy - (p >= 0.34 && p < hitMoment ? 16 : 0),
          1,
          killerImg,
          event.killerColor.hex,
          event.killerColor.shadowHex,
          false,
          false
        );

        if (p >= hitMoment && p < hitMoment + 0.28) {
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(vx, cy, 24 + (p - hitMoment) * 260, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = '#FFFFFF';
          ctx.font = '900 22px "Archivo", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('CRACK!', vx, cy - 68);
        }
      } else {
        // VIBORA: toxic green fangs + acid venom burst
        const lunge = p < 0.25 ? 0 : Math.min(1, (p - 0.25) / 0.16);
        kx = W * 0.25 + lunge * W * 0.36;

        drawCharacter(
          vx,
          cy,
          -1,
          victimImg,
          event.victimColor.hex,
          event.victimColor.shadowHex,
          isHit,
          true
        );
        drawCharacter(
          kx,
          cy,
          1,
          killerImg,
          event.killerColor.hex,
          event.killerColor.shadowHex,
          false,
          false
        );

        // Glowing toxic fangs
        if (p > 0.15 && p < 0.7) {
          ctx.fillStyle = '#A3E635';
          ctx.strokeStyle = '#09090B';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(kx + 24, cy - 4);
          ctx.lineTo(kx + 34, cy + 16);
          ctx.lineTo(kx + 40, cy - 4);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }

        // Acid splash droplets
        if (isHit) {
          for (let i = 0; i < 8; i++) {
            const ang = (i / 8) * Math.PI * 2;
            const r = 20 + (p - hitMoment) * 140;
            ctx.fillStyle = '#84CC16';
            ctx.beginPath();
            ctx.arc(vx + Math.cos(ang) * r, cy + Math.sin(ang) * r * 0.6, 6, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      ctx.restore();

      if (p < 1) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, [event]);

  const meta = KILL_TITLES[event.kind];

  return (
    <div
      onClick={onFinish}
      className="fixed inset-0 z-[60] flex cursor-pointer flex-col items-center justify-center bg-black/90 p-4"
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border-2 border-red-600/70 bg-[#05070D] shadow-[0_0_60px_rgba(220,38,38,0.45)]">
        <canvas ref={canvasRef} width={640} height={300} className="block h-auto w-full" />
        <div className="flex items-center justify-between border-t border-slate-800 bg-[#0A0F1A] px-5 py-3">
          <span className={`font-display text-sm font-black tracking-wider ${meta.accent}`}>
            {meta.title}
          </span>
          <span className="text-xs font-bold text-slate-300">
            {event.killerClub.name} eliminou {event.victimClub.name}
          </span>
        </div>
      </div>
    </div>
  );
};
