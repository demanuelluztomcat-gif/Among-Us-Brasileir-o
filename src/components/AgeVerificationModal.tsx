import React, { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Lock, Shield, ShieldCheck, UserCheck, X } from 'lucide-react';
import {
  AgeAccountProfile,
  evaluateBirthDate,
  formatDdMmYyyyInput,
} from '../game/ageVerification';

interface AgeVerificationModalProps {
  existingProfile: AgeAccountProfile | null;
  canDismiss: boolean;
  onConfirm: (profile: AgeAccountProfile) => void;
  onClose?: () => void;
}

export const AgeVerificationModal: React.FC<AgeVerificationModalProps> = ({
  existingProfile,
  canDismiss,
  onConfirm,
  onClose,
}) => {
  const [birthDate, setBirthDate] = useState(existingProfile?.birthDate || '');
  const [parentEmail, setParentEmail] = useState(existingProfile?.parentEmail || '');
  const [publicRoomsAllowed, setPublicRoomsAllowed] = useState(
    existingProfile ? existingProfile.publicRoomsAllowed : true
  );
  const [submittedError, setSubmittedError] = useState<string | null>(null);

  const liveCheck = useMemo(() => {
    if (birthDate.length < 10) return null;
    return evaluateBirthDate(birthDate);
  }, [birthDate]);

  const handleDateChange = (raw: string) => {
    const formatted = formatDdMmYyyyInput(raw);
    setBirthDate(formatted);
    setSubmittedError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = evaluateBirthDate(birthDate);
    if (!res.valid || res.age === null || !res.tier) {
      setSubmittedError(res.error || 'Data de nascimento inválida.');
      return;
    }

    const isParental = res.tier === 'PARENTAL';
    if (isParental && parentEmail.trim().length > 0 && !parentEmail.includes('@')) {
      setSubmittedError('Informe um e-mail dos pais válido ou deixe o campo em branco.');
      return;
    }

    onConfirm({
      birthDate: res.birthDate,
      age: res.age,
      tier: res.tier,
      parentEmail: isParental ? parentEmail.trim() : '',
      freeChatAllowed: !isParental,
      publicRoomsAllowed: isParental ? publicRoomsAllowed : true,
      verifiedAt: Date.now(),
    });
  };

  const isParentalPreview = liveCheck?.valid && liveCheck.tier === 'PARENTAL';
  const isAdultPreview = liveCheck?.valid && liveCheck.tier === 'ADULT';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
      onClick={canDismiss && onClose ? onClose : undefined}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-700 bg-[#0D1522] text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="age-gate-title"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-[#111C2D] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15 text-amber-300">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h2 id="age-gate-title" className="font-display text-lg font-extrabold text-white">
                Verificação da Idade
              </h2>
              <p className="text-xs text-slate-400">
                Among Us Brasileirão · Sem verificação da imagem
              </p>
            </div>
          </div>

          {canDismiss && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300 transition hover:bg-slate-700 hover:text-white"
              aria-label="Fechar verificação da idade"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="space-y-4 overflow-y-auto p-5">
          {/* Rules summary */}
          <div className="space-y-1.5 border-b border-slate-800 pb-4 text-xs text-slate-300">
            <p className="font-semibold text-slate-200">
              Informe apenas sua data de nascimento no formato{' '}
              <span className="font-mono-num font-bold text-amber-300">dd/mm/aaaa</span>:
            </p>
            <p className="text-slate-400">
              <span className="font-bold text-amber-300">0 a 17 anos:</span> Conta dos Pais · Chat
              Rápido (toda idade)
            </p>
            <p className="text-slate-400">
              <span className="font-bold text-emerald-300">18 a 99 anos:</span> Conta Adulto · Chat
              Livre (18 anos) e Chat Rápido
            </p>
            <p className="text-slate-400">
              <span className="font-bold text-sky-300">Sem verificação da imagem:</span> não pede
              câmera, foto ou documento.
            </p>
          </div>

          {/* DD/MM/AAAA Input */}
          <div>
            <label
              htmlFor="birthdate-input"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-300"
            >
              <Calendar className="h-3.5 w-3.5 text-sky-400" />
              Data de Nascimento (dd/mm/aaaa)
            </label>
            <input
              id="birthdate-input"
              type="text"
              inputMode="numeric"
              autoComplete="bday"
              maxLength={10}
              value={birthDate}
              onChange={(e) => handleDateChange(e.target.value)}
              placeholder="DD/MM/AAAA (ex: 15/08/2012)"
              className="font-mono-num h-12 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 text-center text-lg font-extrabold tracking-widest text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>

          {/* Validation error */}
          {(submittedError || (liveCheck && !liveCheck.valid)) && (
            <div className="rounded-xl border border-red-500/50 bg-red-950/50 px-3.5 py-2.5 text-xs font-bold text-red-200">
              {submittedError || liveCheck?.error}
            </div>
          )}

          {/* Account Classification Preview */}
          {isParentalPreview && liveCheck && (
            <div className="space-y-3 rounded-xl border border-amber-500/40 bg-amber-950/25 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Lock className="h-4 w-4 shrink-0 text-amber-300" />
                  <span className="font-display text-sm font-extrabold text-amber-200">
                    Conta dos Pais (0 a 17 anos)
                  </span>
                </div>
                <span className="font-mono-num text-xs font-bold text-amber-300">
                  {liveCheck.age} anos
                </span>
              </div>

              <p className="text-xs text-slate-300">
                Chat Rápido (toda idade) ativado. Chat Livre é exclusivo para contas de 18+ anos.
              </p>

              <div>
                <label
                  htmlFor="parent-email-input"
                  className="mb-1 block text-[11px] font-bold text-slate-300"
                >
                  E-mail dos Pais / Responsável (opcional)
                </label>
                <input
                  id="parent-email-input"
                  type="email"
                  value={parentEmail}
                  onChange={(e) => {
                    setParentEmail(e.target.value);
                    setSubmittedError(null);
                  }}
                  placeholder="pais@exemplo.com"
                  className="h-10 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-xs font-semibold text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 pt-1 text-xs font-semibold text-slate-200">
                <input
                  type="checkbox"
                  checked={publicRoomsAllowed}
                  onChange={(e) => setPublicRoomsAllowed(e.target.checked)}
                  className="h-4 w-4 rounded accent-amber-400"
                />
                Permitir salas Públicas no MultiPlayer (desmarque para só Privadas)
              </label>
            </div>
          )}

          {isAdultPreview && liveCheck && (
            <div className="space-y-2 rounded-xl border border-emerald-500/40 bg-emerald-950/25 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
                  <span className="font-display text-sm font-extrabold text-emerald-200">
                    Conta Adulto (18 a 99 anos)
                  </span>
                </div>
                <span className="font-mono-num text-xs font-bold text-emerald-300">
                  {liveCheck.age} anos
                </span>
              </div>
              <p className="text-xs text-slate-300">
                Chat Livre (18 anos) e Chat Rápido (toda idade) liberados, além de salas Públicas,
                Privadas e Exportação sem verificação de imagem.
              </p>
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {canDismiss && onClose && (
              <button
                type="button"
                onClick={onClose}
                className="h-11 flex-1 rounded-xl border border-slate-700 bg-slate-800 px-4 text-xs font-bold whitespace-nowrap text-slate-200 transition hover:bg-slate-700"
              >
                Cancelar
              </button>
            )}
            <button
              type="submit"
              className="flex h-11 flex-[2] items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 text-sm font-extrabold whitespace-nowrap text-slate-950 shadow-lg transition hover:bg-emerald-400"
            >
              {isAdultPreview ? (
                <UserCheck className="h-4 w-4" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              {existingProfile ? 'Salvar Conta' : 'Confirmar Idade e Entrar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
