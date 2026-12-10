import React, { useState } from 'react';
import {
  Apple,
  Check,
  Copy,
  Download,
  Laptop,
  Monitor,
  Smartphone,
  Terminal,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface ExportModalProps {
  onClose: () => void;
}

type ExportTargetId = 'mac' | 'windows' | 'android' | 'ios' | 'linux';

interface ExportTargetDef {
  id: ExportTargetId;
  label: string;
  ext: string;
  title: string;
  desc: string;
  cmd: string;
  accent: string;
  configFilename: string;
  configContent: string;
}

const ELECTRON_BUILDER_JSON = JSON.stringify(
  {
    appId: 'com.amongus.brasileirao',
    productName: 'Among Us Brasileirao',
    directories: { output: 'release' },
    files: ['dist/**/*', 'electron/main.cjs', 'package.json'],
    extraMetadata: { main: 'electron/main.cjs' },
    mac: { target: ['dmg'], category: 'public.app-category.games' },
    win: { target: ['nsis'] },
    linux: { target: ['zip'], category: 'Game' },
  },
  null,
  2
);

const CAPACITOR_JSON = JSON.stringify(
  {
    appId: 'com.amongus.brasileirao',
    appName: 'Among Us Brasileirão',
    webDir: 'dist',
    bundledWebRuntime: false,
    server: { androidScheme: 'https' },
  },
  null,
  2
);

const EXPORT_TARGETS: ExportTargetDef[] = [
  {
    id: 'mac',
    label: 'Mac.dmg',
    ext: '.dmg',
    title: 'Exportar Mac.dmg (macOS)',
    desc: 'Gera o instalador nativo Among Us Brasileirao.dmg via Electron Builder no macOS.',
    cmd: 'npm install -D electron electron-builder && npm run build && npx electron-builder --mac dmg --config electron-builder.json',
    accent: 'text-slate-200',
    configFilename: 'electron-builder.json',
    configContent: ELECTRON_BUILDER_JSON,
  },
  {
    id: 'windows',
    label: 'Windows.exe',
    ext: '.exe',
    title: 'Exportar Windows.exe (PC)',
    desc: 'Gera o instalador executável Windows (.exe NSIS) pronto para rodar offline.',
    cmd: 'npm install -D electron electron-builder && npm run build && npx electron-builder --win nsis --config electron-builder.json',
    accent: 'text-sky-400',
    configFilename: 'electron-builder.json',
    configContent: ELECTRON_BUILDER_JSON,
  },
  {
    id: 'android',
    label: 'Android.apk',
    ext: '.apk',
    title: 'Exportar Android.apk (Celular)',
    desc: 'Empacota o projeto com Capacitor e compila o arquivo Android.apk via Gradle.',
    cmd: 'npm install @capacitor/core @capacitor/cli @capacitor/android && npm run build && npx cap add android && npx cap sync android && cd android && ./gradlew assembleDebug',
    accent: 'text-emerald-400',
    configFilename: 'capacitor.config.json',
    configContent: CAPACITOR_JSON,
  },
  {
    id: 'ios',
    label: 'iOS.ipa',
    ext: '.ipa',
    title: 'Exportar iOS.ipa (iPhone / iPad)',
    desc: 'Prepara o projeto Capacitor para iOS e exporta o arquivo .ipa via Xcode no macOS.',
    cmd: 'npm install @capacitor/core @capacitor/cli @capacitor/ios && npm run build && npx cap add ios && npx cap sync ios && xcodebuild -workspace ios/App/App.xcworkspace -scheme App -archivePath build/AmongUsBrasileirao.xcarchive archive',
    accent: 'text-amber-300',
    configFilename: 'capacitor.config.json',
    configContent: CAPACITOR_JSON,
  },
  {
    id: 'linux',
    label: 'Linux.zip',
    ext: '.zip',
    title: 'Exportar Linux.zip (Desktop)',
    desc: 'Gera o pacote portátil Linux (.zip) via Electron Builder.',
    cmd: 'npm install -D electron electron-builder && npm run build && npx electron-builder --linux zip --config electron-builder.json',
    accent: 'text-orange-400',
    configFilename: 'electron-builder.json',
    configContent: ELECTRON_BUILDER_JSON,
  },
];

function downloadTextFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const ExportModal: React.FC<ExportModalProps> = ({ onClose }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [selectedId, setSelectedId] = useState<ExportTargetId>('android');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const activeTarget = EXPORT_TARGETS.find((t) => t.id === selectedId) || EXPORT_TARGETS[0];

  const renderTargetIcon = (id: ExportTargetId) => {
    if (id === 'mac') return <Laptop className="h-4 w-4" />;
    if (id === 'windows') return <Monitor className="h-4 w-4" />;
    if (id === 'android' || id === 'ios') return <Smartphone className="h-4 w-4" />;
    return <Terminal className="h-4 w-4" />;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-[#0D1522] text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 bg-[#111C2D] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Download className="h-5 w-5 text-emerald-400" />
            <div>
              <h2 className="font-display text-lg font-extrabold text-white">
                Exportar Among Us Brasileirão
              </h2>
              <p className="text-xs text-slate-400">
                Mac.dmg · Windows.exe · Android.apk · iOS.ipa · Linux.zip
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white"
            aria-label="Fechar exportação"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-5">
          {/* Instant PWA Install */}
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/20 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-extrabold text-white">
                  Instalação Rápida (App Offline)
                </h3>
                <p className="mt-1 text-xs text-slate-300">
                  Instala direto no Android, iPhone, Windows, Mac ou Linux sem precisar compilar.
                </p>
              </div>
              {isInstalled ? (
                <span className="rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-extrabold text-emerald-300">
                  App já instalado!
                </span>
              ) : isInstallable ? (
                <button
                  onClick={install}
                  className="flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-emerald-400"
                >
                  <Download className="h-4 w-4" />
                  Instalar App Agora
                </button>
              ) : (
                <span className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-slate-300">
                  {isIOS
                    ? 'iOS: Compartilhar → Adicionar à Tela de Início'
                    : 'Chrome / Edge / Safari: Instalar na barra do navegador'}
                </span>
              )}
            </div>
          </div>

          {/* 5 Export Targets Tabs */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {EXPORT_TARGETS.map((t) => {
              const active = t.id === selectedId;
              return (
                <button
                  key={t.id}
                  onClick={() => setSelectedId(t.id)}
                  className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-extrabold transition ${
                    active
                      ? 'border-emerald-400 bg-emerald-500/20 text-white'
                      : 'border-slate-800 bg-slate-900/80 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                  }`}
                >
                  <span className={active ? t.accent : 'text-slate-400'}>
                    {renderTargetIcon(t.id)}
                  </span>
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* Active Platform Details */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/85 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {activeTarget.id === 'mac' ? (
                  <Apple className="h-5 w-5 text-slate-200" />
                ) : (
                  <span className={activeTarget.accent}>{renderTargetIcon(activeTarget.id)}</span>
                )}
                <h3 className="font-display text-base font-extrabold text-white">
                  {activeTarget.title}
                </h3>
              </div>
              <button
                onClick={() =>
                  downloadTextFile(activeTarget.configFilename, activeTarget.configContent)
                }
                className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-700"
              >
                <Download className="h-3.5 w-3.5" />
                Baixar {activeTarget.configFilename}
              </button>
            </div>

            <p className="mt-2 text-xs text-slate-400">{activeTarget.desc}</p>

            <div className="mt-3 flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950 p-2.5">
              <code className={`font-mono-num flex-1 overflow-x-auto text-[11px] ${activeTarget.accent}`}>
                {activeTarget.cmd}
              </code>
              <button
                onClick={() => copyText(activeTarget.id, activeTarget.cmd)}
                className="shrink-0 rounded-md bg-slate-800 p-2 text-slate-300 hover:text-white"
                aria-label={`Copiar comando ${activeTarget.label}`}
              >
                {copiedId === activeTarget.id ? (
                  <Check className="h-4 w-4 text-emerald-400" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
