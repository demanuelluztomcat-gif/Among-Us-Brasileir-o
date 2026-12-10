import { useCallback, useEffect, useRef, useState } from 'react';
import { CLUBS, ClubInfo } from './data/clubs';
import { GameEngine } from './game/engine';
import {
  AssignedTask,
  EjectionResult,
  HudSnapshot,
  KillAnimationEvent,
  MatchSettings,
  MeetingState,
} from './game/types';
import { soundEngine } from './audio/soundEngine';
import { TitleScreen } from './components/TitleScreen';
import { GameHud } from './components/GameHud';
import { TaskModal } from './components/TaskModal';
import { VarCamerasModal } from './components/VarCamerasModal';
import { MeetingModal } from './components/MeetingModal';
import { VitalsModal } from './components/VitalsModal';
import { ShapeshiftModal } from './components/ShapeshiftModal';
import { MultiplayerModal } from './components/MultiplayerModal';
import { ExportModal } from './components/ExportModal';
import { AgeVerificationModal } from './components/AgeVerificationModal';
import { KillAnimationOverlay } from './components/KillAnimationOverlay';
import {
  AgeAccountProfile,
  loadAgeProfile,
  saveAgeProfile,
} from './game/ageVerification';
import { mpClient } from './multiplayer/mpClient';
import type { RoomStatePayload } from './multiplayer/protocol';
import {
  loadSelectedRegion,
  saveSelectedRegion,
  ServerRegionId,
} from './multiplayer/regions';
import { useOnlineStatus } from './hooks/usePWAInstall';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const isOnline = useOnlineStatus();

  const [ageProfile, setAgeProfile] = useState<AgeAccountProfile | null>(() => loadAgeProfile());
  const [ageModalOpen, setAgeModalOpen] = useState<boolean>(() => loadAgeProfile() === null);
  const [selectedRegion, setSelectedRegion] = useState<ServerRegionId>(() => loadSelectedRegion());

  const handleRegionChange = useCallback((region: ServerRegionId) => {
    setSelectedRegion(region);
    saveSelectedRegion(region);
  }, []);

  const [settings, setSettings] = useState<MatchSettings>({
    selectedClubId: 'palmeiras',
    selectedColorId: 'verde',
    useColorSuit: false,
    playerCount: 20,
    impostorCount: 4,
    rolePreference: 'RANDOM',
    subRolePreference: 'RANDOM',
    ghostRolePreference: 'RANDOM',
    killAnimation: 'RANDOM',
  });

  const [muted, setMuted] = useState(false);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [activeTask, setActiveTask] = useState<AssignedTask | null>(null);
  const [camsOpen, setCamsOpen] = useState(false);
  const [vitalsOpen, setVitalsOpen] = useState(false);
  const [shapeshiftOpen, setShapeshiftOpen] = useState(false);
  const [meeting, setMeeting] = useState<MeetingState | null>(null);
  const [ejection, setEjection] = useState<EjectionResult | null>(null);
  const [killAnimEvent, setKillAnimEvent] = useState<KillAnimationEvent | null>(null);
  const [fellowImpostors, setFellowImpostors] = useState<ClubInfo[]>([]);

  const [mpOpen, setMpOpen] = useState(false);
  const [mpRoom, setMpRoom] = useState<RoomStatePayload | null>(null);
  const [mpError, setMpError] = useState<string | null>(null);
  const [initialRoomCode, setInitialRoomCode] = useState<string | undefined>(undefined);
  const [exportOpen, setExportOpen] = useState(false);

  const startMatch = useCallback(
    (customSettings?: MatchSettings) => {
      setActiveTask(null);
      setCamsOpen(false);
      setVitalsOpen(false);
      setShapeshiftOpen(false);
      setMeeting(null);
      setEjection(null);
      setKillAnimEvent(null);
      engineRef.current?.startNewMatch(customSettings || settings);
    },
    [settings]
  );

  // Check URL ?room=CODE invite link on load
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('room');
    if (code && code.trim().length >= 4) {
      setInitialRoomCode(code.trim().toUpperCase());
      setMpOpen(true);
    }
  }, []);

  // WebSocket Multiplayer listener
  useEffect(() => {
    const unsub = mpClient.onMessage((msg) => {
      if (msg.type === 'error') {
        setMpError(msg.message);
      } else if (msg.type === 'room_closed') {
        setActiveTask(null);
        setCamsOpen(false);
        setVitalsOpen(false);
        setShapeshiftOpen(false);
        setMeeting(null);
        setEjection(null);
        setKillAnimEvent(null);
        setMpRoom(null);
        engineRef.current?.returnToTitle();
        setMpError(msg.reason);
        setMpOpen(true);
      } else if (msg.type === 'room_state' || msg.type === 'returned_to_lobby') {
        setMpError(null);
        setMpRoom(msg.room);
        if (!msg.room.inGame && engineRef.current?.getPhase() !== 'TITLE_MENU') {
          setActiveTask(null);
          setCamsOpen(false);
          setVitalsOpen(false);
          setShapeshiftOpen(false);
          setMeeting(null);
          setEjection(null);
          setKillAnimEvent(null);
          engineRef.current?.returnToTitle();
          setMpOpen(true);
        }
      } else if (msg.type === 'match_state') {
        setMpOpen(false);
        engineRef.current?.applyRemoteSnapshot(msg.snapshot);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new GameEngine(canvas, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
        if (snapshot.phase !== 'MEETING') {
          setMeeting(null);
        }
      },
      onOpenTask: (task) => {
        setActiveTask(task);
      },
      onOpenSecurityCams: () => {
        setCamsOpen(true);
      },
      onOpenVitals: () => {
        setVitalsOpen(true);
      },
      onOpenShapeshift: () => {
        setShapeshiftOpen(true);
      },
      onMeetingStart: (m) => {
        setActiveTask(null);
        setCamsOpen(false);
        setVitalsOpen(false);
        setShapeshiftOpen(false);
        setKillAnimEvent(null);
        setMeeting(m);
      },
      onMeetingUpdate: (m) => {
        setMeeting(m);
      },
      onEjection: (res) => {
        setMeeting(null);
        setKillAnimEvent(null);
        setEjection(res);
      },
      onKillAnimation: (ev) => {
        setKillAnimEvent(ev);
      },
      onRoleReveal: (_role, _subRole, _ghostRole, fellows) => {
        setFellowImpostors(fellows);
      },
    });

    engineRef.current = engine;

    const handleResize = () => {
      engine.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    engine.startLoop();

    return () => {
      window.removeEventListener('resize', handleResize);
      engine.stopLoop();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;

      if (
        document.activeElement &&
        (document.activeElement.tagName === 'INPUT' ||
          document.activeElement.tagName === 'TEXTAREA' ||
          document.activeElement.tagName === 'SELECT')
      ) {
        return;
      }

      const phase = engine.getPhase();

      if (phase === 'TITLE_MENU') {
        if (!mpOpen && !exportOpen && !ageModalOpen && (e.code === 'Enter' || e.code === 'Space')) {
          e.preventDefault();
          startMatch();
        }
        return;
      }

      if (phase === 'ROLE_REVEAL' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        engine.skipRoleReveal();
        return;
      }

      if (e.code === 'Escape') {
        if (activeTask) {
          setActiveTask(null);
          return;
        }
        if (camsOpen) {
          setCamsOpen(false);
          return;
        }
        if (vitalsOpen) {
          setVitalsOpen(false);
          return;
        }
        if (shapeshiftOpen) {
          setShapeshiftOpen(false);
          return;
        }
        engine.togglePause();
        return;
      }

      if (e.code === 'KeyM') {
        setMuted(soundEngine.toggleMute());
        return;
      }

      if (phase !== 'PLAYING' || activeTask || camsOpen || vitalsOpen || shapeshiftOpen) return;

      engine.setHeldKey(e.code, true);

      if (!e.repeat) {
        if (e.code === 'KeyE' || e.code === 'Space') {
          e.preventDefault();
          engine.handleUseAction();
        } else if (e.code === 'KeyR') {
          engine.handleReportAction();
        } else if (e.code === 'KeyF') {
          engine.handleKillAction();
        } else if (e.code === 'KeyV') {
          engine.handleVentAction();
        } else if (e.code === 'KeyT' || e.code === 'KeyG') {
          engine.handleSpecialAbility();
        } else if (e.code === 'KeyQ') {
          engine.triggerSabotage('LIGHTS');
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      engineRef.current?.setHeldKey(e.code, false);
    };

    const onBlur = () => {
      engineRef.current?.clearHeldKeys();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [activeTask, camsOpen, vitalsOpen, shapeshiftOpen, mpOpen, exportOpen, ageModalOpen, startMatch]);

  const handleToggleMute = () => {
    setMuted(soundEngine.toggleMute());
  };

  const humanClub = hud?.humanClub || CLUBS[0];
  const currentPhase = hud?.phase || 'TITLE_MENU';

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#030509]">
      <canvas ref={canvasRef} className="block h-full w-full" />

      {!isOnline && (
        <div className="fixed bottom-4 left-4 z-50 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 shadow-lg">
          Modo Offline — Single-Player disponível
        </div>
      )}

      {currentPhase === 'TITLE_MENU' && (
        <TitleScreen
          settings={settings}
          muted={muted}
          ageProfile={ageProfile}
          selectedRegion={selectedRegion}
          onChangeSettings={setSettings}
          onChangeRegion={handleRegionChange}
          onToggleMute={handleToggleMute}
          onStartGame={() => {
            if (!ageProfile) {
              setAgeModalOpen(true);
              return;
            }
            startMatch();
          }}
          onOpenMultiplayer={() => {
            if (!ageProfile) {
              setAgeModalOpen(true);
              return;
            }
            setMpError(null);
            setMpOpen(true);
          }}
          onOpenExport={() => setExportOpen(true)}
          onOpenAgeVerification={() => setAgeModalOpen(true)}
        />
      )}

      {mpOpen && currentPhase === 'TITLE_MENU' && (
        <MultiplayerModal
          settings={settings}
          ageProfile={ageProfile}
          selectedRegion={selectedRegion}
          room={mpRoom}
          error={mpError}
          initialJoinCode={initialRoomCode}
          onChangeRegion={handleRegionChange}
          onCreateRoom={async (opts) => {
            setMpError(null);
            try {
              engineRef.current?.startMultiplayerSession((m) => {
                void mpClient.send(m);
              });
              await mpClient.send({
                type: 'create_room',
                nickname: opts.nickname,
                clubId: settings.selectedClubId,
                colorId: settings.selectedColorId,
                useColorSuit: settings.useColorSuit,
                maxPlayers: opts.maxPlayers,
                maxHumans: opts.maxHumans,
                botCount: opts.botCount,
                impostorCount: opts.impostorCount,
                humanImpostorCount: opts.humanImpostorCount,
                botImpostorCount: opts.botImpostorCount,
                fillWithBots: opts.fillWithBots,
                isPublic: opts.isPublic,
                region: opts.region,
              });
            } catch {
              setMpError('Não foi possível conectar ao servidor multiplayer.');
            }
          }}
          onJoinRoom={async (code, nickname) => {
            setMpError(null);
            try {
              engineRef.current?.startMultiplayerSession((m) => {
                void mpClient.send(m);
              });
              await mpClient.send({
                type: 'join_room',
                code,
                nickname,
                clubId: settings.selectedClubId,
                colorId: settings.selectedColorId,
              });
            } catch {
              setMpError('Não foi possível conectar ao servidor multiplayer.');
            }
          }}
          onUpdateMember={(patch) => {
            void mpClient.send({ type: 'update_member', ...patch });
          }}
          onUpdateRoomSettings={(patch) => {
            void mpClient.send({ type: 'update_room_settings', ...patch });
          }}
          onStartMatch={() => {
            void mpClient.send({ type: 'start_match' });
          }}
          onCancelStart={() => {
            void mpClient.send({ type: 'cancel_start' });
          }}
          onCloseRoom={() => {
            void mpClient.send({ type: 'close_room' });
            setMpRoom(null);
          }}
          onLeaveRoom={() => {
            void mpClient.send({ type: 'leave_room' });
            setMpRoom(null);
          }}
          onClose={() => setMpOpen(false)}
        />
      )}

      {exportOpen && <ExportModal onClose={() => setExportOpen(false)} />}

      {hud && currentPhase !== 'TITLE_MENU' && (
        <GameHud
          hud={hud}
          muted={muted}
          ejection={ejection}
          fellowImpostors={fellowImpostors}
          onUse={() => engineRef.current?.handleUseAction()}
          onReport={() => engineRef.current?.handleReportAction()}
          onKill={() => engineRef.current?.handleKillAction()}
          onVent={() => engineRef.current?.handleVentAction()}
          onAbility={() => engineRef.current?.handleSpecialAbility()}
          onJumpVent={(vid) => engineRef.current?.travelToLinkedVent(vid)}
          onSabotage={(kind) => engineRef.current?.triggerSabotage(kind)}
          onJoystickMove={(x, y) => engineRef.current?.setJoystick(x, y)}
          onToggleMute={handleToggleMute}
          onTogglePause={() => engineRef.current?.togglePause()}
          onSkipReveal={() => engineRef.current?.skipRoleReveal()}
          onToggleGhostBot={() => engineRef.current?.toggleGhostAutoBot()}
          onSpectatePrev={() => engineRef.current?.cycleSpectateTarget(-1)}
          onSpectateNext={() => engineRef.current?.cycleSpectateTarget(1)}
          onSpectateSelf={() => engineRef.current?.cycleSpectateTarget(0)}
          onCycleSimSpeed={() => engineRef.current?.cycleSimSpeed()}
          onPlayAgain={() => {
            if (mpRoom) {
              if (mpRoom.hostId === mpRoom.youId) {
                void mpClient.send({ type: 'return_lobby' });
              }
            } else {
              startMatch();
            }
          }}
          onReturnToTitle={() => {
            setActiveTask(null);
            setCamsOpen(false);
            setVitalsOpen(false);
            setShapeshiftOpen(false);
            setMeeting(null);
            setEjection(null);
            setKillAnimEvent(null);
            if (mpRoom) {
              void mpClient.send({ type: 'leave_room' });
              setMpRoom(null);
            }
            engineRef.current?.returnToTitle();
          }}
        />
      )}

      {activeTask && currentPhase === 'PLAYING' && (
        <TaskModal
          task={activeTask}
          playerClub={humanClub}
          onComplete={(stationId) => {
            engineRef.current?.completeHumanTask(stationId);
            setActiveTask(null);
          }}
          onClose={() => setActiveTask(null)}
        />
      )}

      {camsOpen && currentPhase === 'PLAYING' && (
        <VarCamerasModal
          getFeed={(zoneId) => engineRef.current?.getPlayersInCameraZone(zoneId) || []}
          onClose={() => setCamsOpen(false)}
        />
      )}

      {vitalsOpen && currentPhase === 'PLAYING' && hud && (
        <VitalsModal
          battery={hud.scientistBattery}
          getVitals={() => engineRef.current?.getVitalsSnapshot() || []}
          onConsumeBattery={(dt) => engineRef.current?.consumeScientistBattery(dt)}
          onClose={() => setVitalsOpen(false)}
        />
      )}

      {shapeshiftOpen && currentPhase === 'PLAYING' && (
        <ShapeshiftModal
          targets={engineRef.current?.getAliveOtherClubs() || []}
          onSelect={(id) => {
            engineRef.current?.activateShapeshift(id);
            setShapeshiftOpen(false);
          }}
          onClose={() => setShapeshiftOpen(false)}
        />
      )}

      {meeting && currentPhase === 'MEETING' && hud && (
        <MeetingModal
          meeting={meeting}
          players={hud.playersSummary}
          humanAlive={hud.humanAlive}
          humanRole={hud.humanRole}
          humanSubRole={hud.humanSubRole}
          humanGhostRole={hud.humanGhostRole}
          judgeUsed={hud.judgeUsed}
          detectiveClues={hud.detectiveClues}
          freeChatAllowed={ageProfile ? ageProfile.freeChatAllowed : true}
          onVote={(target, useVerdict) => engineRef.current?.castHumanVote(target, useVerdict)}
          onSendChat={(text) => engineRef.current?.sendHumanChat(text)}
        />
      )}

      {ageModalOpen && (
        <AgeVerificationModal
          existingProfile={ageProfile}
          canDismiss={ageProfile !== null}
          onConfirm={(profile) => {
            saveAgeProfile(profile);
            setAgeProfile(profile);
            setAgeModalOpen(false);
          }}
          onClose={() => {
            if (ageProfile !== null) {
              setAgeModalOpen(false);
            }
          }}
        />
      )}

      {killAnimEvent && (
        <KillAnimationOverlay event={killAnimEvent} onFinish={() => setKillAnimEvent(null)} />
      )}
    </div>
  );
}
