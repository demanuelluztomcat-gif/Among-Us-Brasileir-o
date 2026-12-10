import React from 'react';
import { Check, Languages, X } from 'lucide-react';
import {
  LANGUAGE_OPTIONS,
  LanguageId,
  LanguagePrefs,
  OTHER_SUBLANGUAGES,
  OtherSubLanguageId,
  UIStrings,
} from '../i18n/languages';

interface LanguageModalProps {
  prefs: LanguagePrefs;
  t: UIStrings;
  onChange: (next: LanguagePrefs) => void;
  onClose: () => void;
}

export const LanguageModal: React.FC<LanguageModalProps> = ({
  prefs,
  t,
  onChange,
  onClose,
}) => {
  const selectLanguage = (language: LanguageId) => {
    onChange({ ...prefs, language });
    if (language !== 'other') {
      onClose();
    }
  };

  const selectOtherSub = (otherSubLanguage: OtherSubLanguageId) => {
    onChange({ language: 'other', otherSubLanguage });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-[#0D1522] text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="lang-modal-title"
      >
        <div className="flex items-center justify-between border-b border-slate-800 bg-[#111C2D] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Languages className="h-5 w-5 text-sky-400" />
            <div>
              <h2 id="lang-modal-title" className="font-display text-lg font-extrabold text-white">
                {t.languageModalTitle}
              </h2>
              <p className="text-xs text-slate-400">{t.languageModalSubtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300 transition hover:bg-slate-700 hover:text-white"
            aria-label={t.close}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-5">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {LANGUAGE_OPTIONS.map((opt) => {
              const active = prefs.language === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => selectLanguage(opt.id)}
                  className={`flex min-h-[52px] items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left transition ${
                    active
                      ? 'border-sky-400 bg-sky-500/20 text-white'
                      : 'border-slate-800 bg-slate-900/80 text-slate-200 hover:border-slate-600 hover:bg-slate-800'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold">{opt.label}</p>
                    <p className="truncate text-[11px] text-slate-400">{opt.nativeName}</p>
                  </div>
                  {active && <Check className="h-4 w-4 shrink-0 text-sky-400" />}
                </button>
              );
            })}
          </div>

          {prefs.language === 'other' && (
            <div className="space-y-2 border-t border-slate-800 pt-4">
              <p className="text-xs font-bold text-slate-300">{t.otherLanguageLabel}</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {OTHER_SUBLANGUAGES.map((sub) => {
                  const active = prefs.otherSubLanguage === sub.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => selectOtherSub(sub.id)}
                      className={`rounded-lg border px-3 py-2 text-xs font-extrabold transition ${
                        active
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                          : 'border-slate-800 bg-slate-900/80 text-slate-300 hover:border-slate-600 hover:text-white'
                      }`}
                    >
                      {sub.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
