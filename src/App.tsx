import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import {
  BUILT_IN_SCENES,
  CinemaSceneId,
  FACTS_2026,
  FACTS_2027,
  createShuffledIndices,
} from './data/facts';
import { CinemaCanvas } from './components/CinemaCanvas';
import { MediaBackdrop, UploadedClip } from './components/MediaBackdrop';
import { MidnightCelebration } from './components/MidnightCelebration';
import { SceneManagerDrawer } from './components/SceneManagerDrawer';
import { BroadcastMode, ControlBar } from './components/ControlBar';
import {
  playCountdownPip,
  playMidnightChime,
  playSoftChime,
  primeBroadcastAudio,
} from './utils/audio';

const TARGET_2027_MS = new Date(2027, 0, 1, 0, 0, 0, 0).getTime();
const START_2026_MS = new Date(2026, 0, 1, 0, 0, 0, 0).getTime();
const TOTAL_2026_MS = TARGET_2027_MS - START_2026_MS;

const FACT_INTERVAL_MS = 15000;
const SCENE_INTERVAL_MS = 20000;
const IDLE_HIDE_MS = 3000;
const CELEBRATION_DURATION_MS = 11000;

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

function formatLocalDate(ms: number): string {
  return new Date(ms).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatLocalClock(ms: number): string {
  return new Date(ms).toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

function classifyMediaFile(file: File): 'image' | 'video' | null {
  const lower = file.name.toLowerCase();
  if (
    file.type.startsWith('image/') ||
    /\.(jpg|jpeg|png|webp)$/.test(lower)
  ) {
    return 'image';
  }
  if (
    file.type.startsWith('video/') ||
    /\.(mp4|webm)$/.test(lower)
  ) {
    return 'video';
  }
  return null;
}

export default function App() {
  // Real time vs midnight test simulation offset
  const [simOffsetMs, setSimOffsetMs] = useState<number | null>(null);
  const [virtualNowMs, setVirtualNowMs] = useState<number>(() => Date.now());
  const [hasCrossedMidnight, setHasCrossedMidnight] = useState<boolean>(
    () => Date.now() >= TARGET_2027_MS
  );
  const [showCelebration, setShowCelebration] = useState<boolean>(false);

  // Mode: '2026' archive before midnight, '2027' preview after midnight
  const [mode, setMode] = useState<BroadcastMode>(() =>
    Date.now() >= TARGET_2027_MS ? '2027' : '2026'
  );

  // Non-repeating shuffled fact decks for 2026 & 2027
  const deck2026Ref = useRef<number[]>(createShuffledIndices(FACTS_2026.length));
  const deck2027Ref = useRef<number[]>(createShuffledIndices(FACTS_2027.length));
  const pos2026Ref = useRef<number>(0);
  const pos2027Ref = useRef<number>(0);

  const [activeFactIndex, setActiveFactIndex] = useState<number>(() => deck2026Ref.current[0]);
  const [displayedFact, setDisplayedFact] = useState<{
    text: string;
    number: number;
    mode: BroadcastMode;
  }>(() => {
    const initialMode: BroadcastMode = Date.now() >= TARGET_2027_MS ? '2027' : '2026';
    const idx =
      initialMode === '2026'
        ? deck2026Ref.current[0]
        : deck2027Ref.current[0];
    return {
      text: initialMode === '2026' ? FACTS_2026[idx] : FACTS_2027[idx],
      number: idx + 1,
      mode: initialMode,
    };
  });
  const [factFading, setFactFading] = useState<boolean>(false);
  const factTimerRef = useRef<number | null>(null);
  const fadeTimeoutRef = useRef<number | null>(null);

  // Background cinema scene state
  const [builtInIndex, setBuiltInIndex] = useState<number>(0);
  const [clips, setClips] = useState<UploadedClip[]>([]);
  const [clipIndex, setClipIndex] = useState<number>(0);
  const [useUploadedMedia, setUseUploadedMedia] = useState<boolean>(true);
  const clipsRef = useRef<UploadedClip[]>([]);
  clipsRef.current = clips;
  const sceneTimerRef = useRef<number | null>(null);

  // UI controls / overlays
  const [controlsVisible, setControlsVisible] = useState<boolean>(true);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [audioEnabled, setAudioEnabled] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);

  const idleTimerRef = useRef<number | null>(null);
  const celebrationTimerRef = useRef<number | null>(null);
  const lastPipSecondRef = useRef<number | null>(null);
  const dragDepthRef = useRef<number>(0);
  const audioEnabledRef = useRef<boolean>(false);
  audioEnabledRef.current = audioEnabled;
  const prevReachedMidnightRef = useRef<boolean>(Date.now() >= TARGET_2027_MS);

  // Cleanup all object URLs on unmount
  useEffect(() => {
    return () => {
      clipsRef.current.forEach((c) => URL.revokeObjectURL(c.url));
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      if (fadeTimeoutRef.current) window.clearTimeout(fadeTimeoutRef.current);
      if (celebrationTimerRef.current) window.clearTimeout(celebrationTimerRef.current);
    };
  }, []);

  // Show controls on activity, auto-hide after 3s of mouse inactivity
  const revealControls = useCallback(() => {
    setControlsVisible(true);
    if (idleTimerRef.current) {
      window.clearTimeout(idleTimerRef.current);
    }
    idleTimerRef.current = window.setTimeout(() => {
      setControlsVisible(false);
    }, IDLE_HIDE_MS);
  }, []);

  useEffect(() => {
    revealControls();
    const onMove = () => revealControls();
    const onTouch = () => revealControls();
    window.addEventListener('mousemove', onMove);
    window.addEventListener('touchstart', onTouch, { passive: true });
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('touchstart', onTouch);
    };
  }, [revealControls]);

  // Crossfade helper for fact display
  const transitionToFact = useCallback((nextMode: BroadcastMode, nextIndex: number) => {
    if (fadeTimeoutRef.current) window.clearTimeout(fadeTimeoutRef.current);
    setFactFading(true);
    fadeTimeoutRef.current = window.setTimeout(() => {
      const list = nextMode === '2026' ? FACTS_2026 : FACTS_2027;
      setDisplayedFact({
        text: list[nextIndex],
        number: nextIndex + 1,
        mode: nextMode,
      });
      setActiveFactIndex(nextIndex);
      setFactFading(false);
    }, 360);
  }, []);

  const drawNextFact = useCallback(
    (targetMode: BroadcastMode) => {
      if (targetMode === '2026') {
        pos2026Ref.current += 1;
        if (pos2026Ref.current >= deck2026Ref.current.length) {
          const last = deck2026Ref.current[deck2026Ref.current.length - 1];
          deck2026Ref.current = createShuffledIndices(FACTS_2026.length, last);
          pos2026Ref.current = 0;
        }
        return deck2026Ref.current[pos2026Ref.current];
      } else {
        pos2027Ref.current += 1;
        if (pos2027Ref.current >= deck2027Ref.current.length) {
          const last = deck2027Ref.current[deck2027Ref.current.length - 1];
          deck2027Ref.current = createShuffledIndices(FACTS_2027.length, last);
          pos2027Ref.current = 0;
        }
        return deck2027Ref.current[pos2027Ref.current];
      }
    },
    []
  );

  // Schedule auto-rotation for facts every 15s
  const resetFactTimer = useCallback(
    (currentMode: BroadcastMode) => {
      if (factTimerRef.current) window.clearInterval(factTimerRef.current);
      factTimerRef.current = window.setInterval(() => {
        const nextIdx = drawNextFact(currentMode);
        transitionToFact(currentMode, nextIdx);
      }, FACT_INTERVAL_MS);
    },
    [drawNextFact, transitionToFact]
  );

  useEffect(() => {
    resetFactTimer(mode);
    return () => {
      if (factTimerRef.current) window.clearInterval(factTimerRef.current);
    };
  }, [mode, resetFactTimer]);

  const handleNextFact = useCallback(() => {
    const nextIdx = drawNextFact(mode);
    transitionToFact(mode, nextIdx);
    resetFactTimer(mode);
    if (audioEnabledRef.current) {
      playSoftChime();
    }
  }, [drawNextFact, mode, resetFactTimer, transitionToFact]);

  const handleModeChange = useCallback(
    (nextMode: BroadcastMode) => {
      if (nextMode === mode) return;
      setMode(nextMode);
      const idx =
        nextMode === '2026'
          ? deck2026Ref.current[pos2026Ref.current]
          : deck2027Ref.current[pos2027Ref.current];
      transitionToFact(nextMode, idx);
    },
    [mode, transitionToFact]
  );

  // Background scene auto-rotation every 20 seconds
  const isUsingUploaded = useUploadedMedia && clips.length > 0;

  const advanceScene = useCallback(
    (direction: 1 | -1 = 1) => {
      if (isUsingUploaded) {
        setClipIndex((prev) => (prev + direction + clips.length) % clips.length);
      } else {
        setBuiltInIndex(
          (prev) => (prev + direction + BUILT_IN_SCENES.length) % BUILT_IN_SCENES.length
        );
      }
    },
    [clips.length, isUsingUploaded]
  );

  const resetSceneTimer = useCallback(() => {
    if (sceneTimerRef.current) window.clearInterval(sceneTimerRef.current);
    sceneTimerRef.current = window.setInterval(() => {
      advanceScene(1);
    }, SCENE_INTERVAL_MS);
  }, [advanceScene]);

  useEffect(() => {
    resetSceneTimer();
    return () => {
      if (sceneTimerRef.current) window.clearInterval(sceneTimerRef.current);
    };
  }, [resetSceneTimer]);

  // Dismiss midnight celebration into 2027 preview
  const finishCelebration = useCallback(() => {
    if (celebrationTimerRef.current) {
      window.clearTimeout(celebrationTimerRef.current);
      celebrationTimerRef.current = null;
    }
    setShowCelebration(false);
    setMode('2027');
    const idx = deck2027Ref.current[pos2027Ref.current];
    transitionToFact('2027', idx);
  }, [transitionToFact]);

  // High-precision countdown tick loop (updates every 200ms)
  useEffect(() => {
    const tick = () => {
      const realNow = Date.now();
      const nowMs = simOffsetMs !== null ? realNow + simOffsetMs : realNow;
      setVirtualNowMs(nowMs);

      const remainingMs = TARGET_2027_MS - nowMs;

      // Subtle broadcast pips during final 10 seconds
      if (remainingMs > 0 && remainingMs <= 10200) {
        const wholeSec = Math.ceil(remainingMs / 1000);
        if (wholeSec >= 1 && wholeSec <= 10 && lastPipSecondRef.current !== wholeSec) {
          lastPipSecondRef.current = wholeSec;
          if (audioEnabledRef.current) {
            playCountdownPip(wholeSec);
          }
        }
      }

      // Midnight moment!
      const isNow2027 = remainingMs <= 0;
      if (isNow2027 && !prevReachedMidnightRef.current) {
        prevReachedMidnightRef.current = true;
        setHasCrossedMidnight(true);
        setShowCelebration(true);
        if (audioEnabledRef.current) {
          playMidnightChime();
        }
        if (celebrationTimerRef.current) window.clearTimeout(celebrationTimerRef.current);
        celebrationTimerRef.current = window.setTimeout(() => {
          finishCelebration();
        }, CELEBRATION_DURATION_MS);
      }
    };

    tick();
    const id = window.setInterval(tick, 180);
    return () => window.clearInterval(id);
  }, [simOffsetMs, finishCelebration]);

  // Test Midnight button: jump cleanly to 23:59:50 on Dec 31, 2026
  const handleTestMidnight = useCallback(() => {
    primeBroadcastAudio();
    const simStartMs = TARGET_2027_MS - 10150;
    const offset = simStartMs - Date.now();
    lastPipSecondRef.current = null;
    prevReachedMidnightRef.current = false;
    setHasCrossedMidnight(false);
    setShowCelebration(false);
    setMode('2026');
    const idx2026 = deck2026Ref.current[pos2026Ref.current];
    transitionToFact('2026', idx2026);
    if (celebrationTimerRef.current) {
      window.clearTimeout(celebrationTimerRef.current);
      celebrationTimerRef.current = null;
    }
    setSimOffsetMs(offset);
    setVirtualNowMs(simStartMs);
  }, [transitionToFact]);

  const handleResetLiveTime = useCallback(() => {
    if (celebrationTimerRef.current) {
      window.clearTimeout(celebrationTimerRef.current);
      celebrationTimerRef.current = null;
    }
    lastPipSecondRef.current = null;
    const realNow = Date.now();
    const reached = realNow >= TARGET_2027_MS;
    prevReachedMidnightRef.current = reached;
    setSimOffsetMs(null);
    setVirtualNowMs(realNow);
    setHasCrossedMidnight(reached);
    setShowCelebration(false);
    const nextMode: BroadcastMode = reached ? '2027' : '2026';
    setMode(nextMode);
    const idx =
      nextMode === '2026'
        ? deck2026Ref.current[pos2026Ref.current]
        : deck2027Ref.current[pos2027Ref.current];
    transitionToFact(nextMode, idx);
  }, [transitionToFact]);

  // Audio toggle
  const handleToggleAudio = useCallback(() => {
    setAudioEnabled((prev) => {
      const next = !prev;
      if (next) {
        primeBroadcastAudio();
        playSoftChime();
      }
      return next;
    });
  }, []);

  // Fullscreen toggle
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.();
    } else {
      void document.exitFullscreen?.();
    }
  }, []);

  // Handle adding local image/video files
  const handleFilesSelected = useCallback((fileList: FileList | File[]) => {
    const incoming: UploadedClip[] = [];
    Array.from(fileList).forEach((file) => {
      const kind = classifyMediaFile(file);
      if (!kind) return;
      incoming.push({
        id: `${file.name}-${file.size}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name.replace(/\.[^.]+$/, ''),
        url: URL.createObjectURL(file),
        kind,
      });
    });

    if (incoming.length === 0) {
      setUploadNotice('Unsupported file type. Use .jpg, .png, .webp, .mp4, or .webm.');
      window.setTimeout(() => setUploadNotice(null), 3500);
      return;
    }

    setClips((prev) => {
      const next = [...prev, ...incoming];
      return next;
    });
    setUseUploadedMedia(true);
    setUploadNotice(
      `Added ${incoming.length} ${incoming.length === 1 ? 'scene clip' : 'scene clips'} to broadcast rotation`
    );
    window.setTimeout(() => setUploadNotice(null), 3500);
  }, []);

  const handleRemoveClip = useCallback((id: string) => {
    setClips((prev) => {
      const target = prev.find((c) => c.id === id);
      if (target) URL.revokeObjectURL(target.url);
      const next = prev.filter((c) => c.id !== id);
      setClipIndex((curr) => (next.length > 0 ? curr % next.length : 0));
      return next;
    });
  }, []);

  const handleClearClips = useCallback(() => {
    setClips((prev) => {
      prev.forEach((c) => URL.revokeObjectURL(c.url));
      return [];
    });
    setClipIndex(0);
    setUseUploadedMedia(false);
  }, []);

  // Viewport Drag-and-Drop handlers
  useEffect(() => {
    const onDragEnter = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      dragDepthRef.current += 1;
      setIsDragging(true);
      revealControls();
    };
    const onDragOver = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
    };
    const onDragLeave = (e: DragEvent) => {
      e.preventDefault();
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) setIsDragging(false);
    };
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      dragDepthRef.current = 0;
      setIsDragging(false);
      if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
        handleFilesSelected(e.dataTransfer.files);
      }
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [handleFilesSelected, revealControls]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (showCelebration) {
          finishCelebration();
        } else {
          handleNextFact();
        }
        revealControls();
      } else if (e.key === '1') {
        handleModeChange('2026');
        revealControls();
      } else if (e.key === '2') {
        handleModeChange('2027');
        revealControls();
      } else if (e.key === 'ArrowRight') {
        advanceScene(1);
        resetSceneTimer();
        revealControls();
      } else if (e.key === 'ArrowLeft') {
        advanceScene(-1);
        resetSceneTimer();
        revealControls();
      } else if (e.key.toLowerCase() === 'm') {
        handleToggleAudio();
        revealControls();
      } else if (e.key.toLowerCase() === 'f') {
        handleToggleFullscreen();
        revealControls();
      } else if (e.key === 'Escape' && drawerOpen) {
        setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    advanceScene,
    drawerOpen,
    finishCelebration,
    handleModeChange,
    handleNextFact,
    handleToggleAudio,
    handleToggleFullscreen,
    resetSceneTimer,
    revealControls,
    showCelebration,
  ]);

  // Derived countdown figures
  const countdown = useMemo(() => {
    const remainingMs = Math.max(0, TARGET_2027_MS - virtualNowMs);
    const totalSeconds = Math.ceil(remainingMs / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const pctRemaining = Math.max(0, Math.min(100, (remainingMs / TOTAL_2026_MS) * 100));
    const isFinalTen = remainingMs > 0 && remainingMs <= 10500;
    const elapsedIn2027Ms = Math.max(0, virtualNowMs - TARGET_2027_MS);
    const eTotalSec = Math.floor(elapsedIn2027Ms / 1000);
    const eHours = Math.floor(eTotalSec / 3600);
    const eMins = Math.floor((eTotalSec % 3600) / 60);
    const eSecs = eTotalSec % 60;

    return {
      remainingMs,
      totalSeconds,
      hours,
      minutes,
      seconds,
      pctRemaining,
      isFinalTen,
      eHours,
      eMins,
      eSecs,
    };
  }, [virtualNowMs]);

  const activeBuiltInScene = BUILT_IN_SCENES[builtInIndex];
  const activeClip = clips.length > 0 ? clips[clipIndex % clips.length] : null;
  const activeSceneLabel = isUsingUploaded && activeClip
    ? activeClip.name
    : `${activeBuiltInScene.title} — ${activeBuiltInScene.subtitle}`;

  const uiActive = controlsVisible || drawerOpen || isDragging;
  const modeLabel = mode === '2026' ? '2026 Archive' : '2027 Preview';
  const showElapsed2027 = hasCrossedMidnight;

  // Format hours safely even if > 99
  const hoursStr = String(showElapsed2027 ? countdown.eHours : countdown.hours).padStart(2, '0');
  const minsStr = pad2(showElapsed2027 ? countdown.eMins : countdown.minutes);
  const secsStr = pad2(showElapsed2027 ? countdown.eSecs : countdown.seconds);

  return (
    <main
      className={`relative w-screen h-screen overflow-hidden bg-[#080809] text-[#F8F7F4] ${
        uiActive ? 'cursor-default' : 'cursor-none'
      }`}
    >
      {/* Layer 1: Background Engine (Uploaded Clips or Built-In 2026 Cinema Scenes) */}
      <CinemaCanvas sceneId={activeBuiltInScene.id} active={!isUsingUploaded} />
      {isUsingUploaded && <MediaBackdrop clips={clips} activeIndex={clipIndex} />}

      {/* Layer 2: Editorial Readability Vignette + Film Grain */}
      <div className="absolute inset-0 cinema-vignette pointer-events-none" aria-hidden="true" />
      <div className="absolute inset-0 cinema-grain pointer-events-none" aria-hidden="true" />

      {/* Layer 3: Subtle Top Broadcast Metadata Bar */}
      <header className="relative z-20 flex items-baseline justify-between gap-8 px-8 md:px-14 lg:px-20 pt-7 md:pt-10 tv-text-shadow">
        <div className="flex items-baseline gap-4 min-w-0">
          <span className="font-mono text-xs md:text-[13px] tracking-[0.24em] text-[#F59E0B] uppercase whitespace-nowrap shrink-0">
            {modeLabel}
          </span>
          <span className="text-white/25 hidden sm:inline" aria-hidden="true">
            ·
          </span>
          <span className="font-sans text-xs md:text-[13px] tracking-[0.16em] text-white/70 uppercase whitespace-nowrap hidden sm:inline">
            2026 → 2027 Broadcast
          </span>
        </div>

        <div className="flex items-baseline gap-4 min-w-0 text-right">
          <span className="font-sans text-xs md:text-[13px] tracking-[0.12em] text-white/75 truncate max-w-[38vw] md:max-w-[34vw]">
            {activeSceneLabel}
          </span>
          <span className="text-white/25 hidden lg:inline" aria-hidden="true">
            ·
          </span>
          <span className="font-mono text-xs tracking-[0.1em] text-white/50 tabular-nums whitespace-nowrap hidden lg:inline">
            {formatLocalClock(virtualNowMs)}
          </span>
        </div>
      </header>

      {/* Layer 4: Core Living Room TV Focal Composition */}
      <div
        className={`relative z-20 flex flex-col items-center justify-center h-[calc(100vh-11rem)] px-8 md:px-16 lg:px-24 text-center transition-all duration-700 ${
          showCelebration ? 'opacity-0 scale-[0.98] pointer-events-none' : 'opacity-100 scale-100'
        }`}
      >
        {/* Countdown Block */}
        <section className="flex flex-col items-center mb-8 md:mb-12 lg:mb-14">
          <p className="font-sans text-xs md:text-sm tracking-[0.34em] text-white/60 uppercase mb-4 md:mb-5 tv-text-shadow">
            {showElapsed2027
              ? 'Time Elapsed in 2027'
              : countdown.isFinalTen
                ? 'Final Countdown to 2027'
                : simOffsetMs !== null
                  ? 'Midnight Rehearsal · Dec 31, 2026'
                  : `Countdown to 2027 · ${formatLocalDate(virtualNowMs)}`}
          </p>

          <div
            className={`flex items-baseline justify-center font-mono tabular-nums leading-none tv-clock-shadow transition-colors duration-300 ${
              countdown.isFinalTen ? 'text-[#F59E0B]' : 'text-[#F8F7F4]'
            }`}
            aria-live="off"
          >
            <div className="flex flex-col items-center">
              <span
                className={`font-light tracking-[0.04em] transition-all duration-500 ${
                  countdown.isFinalTen
                    ? 'text-5xl sm:text-7xl md:text-8xl lg:text-[7.5rem]'
                    : 'text-5xl sm:text-7xl md:text-[6.25rem] lg:text-[8rem] xl:text-[9.25rem]'
                }`}
              >
                {hoursStr}
              </span>
              <span className="font-sans text-[10px] md:text-xs tracking-[0.32em] text-white/45 uppercase mt-2.5">
                Hours
              </span>
            </div>

            <span
              className={`font-light mx-3 sm:mx-5 md:mx-7 -translate-y-[0.1em] ${
                countdown.isFinalTen
                  ? 'text-4xl sm:text-6xl md:text-7xl text-[#F59E0B]/70'
                  : 'text-4xl sm:text-6xl md:text-7xl lg:text-8xl text-[#F59E0B]'
              }`}
              aria-hidden="true"
            >
              :
            </span>

            <div className="flex flex-col items-center">
              <span
                className={`font-light tracking-[0.04em] transition-all duration-500 ${
                  countdown.isFinalTen
                    ? 'text-5xl sm:text-7xl md:text-8xl lg:text-[7.5rem]'
                    : 'text-5xl sm:text-7xl md:text-[6.25rem] lg:text-[8rem] xl:text-[9.25rem]'
                }`}
              >
                {minsStr}
              </span>
              <span className="font-sans text-[10px] md:text-xs tracking-[0.32em] text-white/45 uppercase mt-2.5">
                Minutes
              </span>
            </div>

            <span
              className={`font-light mx-3 sm:mx-5 md:mx-7 -translate-y-[0.1em] ${
                countdown.isFinalTen
                  ? 'text-4xl sm:text-6xl md:text-7xl text-[#F59E0B]/70'
                  : 'text-4xl sm:text-6xl md:text-7xl lg:text-8xl text-[#F59E0B]'
              }`}
              aria-hidden="true"
            >
              :
            </span>

            <div className="flex flex-col items-center">
              <span
                key={countdown.isFinalTen ? secsStr : 'steady'}
                className={`font-light tracking-[0.04em] ${
                  countdown.isFinalTen
                    ? 'text-6xl sm:text-8xl md:text-[8.5rem] lg:text-[10.5rem] text-[#F59E0B] final-second-tick'
                    : 'text-5xl sm:text-7xl md:text-[6.25rem] lg:text-[8rem] xl:text-[9.25rem]'
                }`}
              >
                {secsStr}
              </span>
              <span className="font-sans text-[10px] md:text-xs tracking-[0.32em] text-white/45 uppercase mt-2.5">
                Seconds
              </span>
            </div>
          </div>
        </section>

        {/* Subtle Editorial Hairline Rule */}
        <div className="w-16 h-px bg-[#F59E0B] mb-7 md:mb-9 opacity-85" aria-hidden="true" />

        {/* Crossfading Fact Showcase */}
        <section
          className={`max-w-4xl lg:max-w-5xl w-full transition-opacity duration-500 ease-in-out ${
            factFading ? 'opacity-0' : 'opacity-100'
          }`}
          aria-live="polite"
        >
          <p className="font-mono text-xs md:text-[13px] tracking-[0.28em] text-[#F59E0B] uppercase mb-4 tv-text-shadow tabular-nums">
            Fact #{displayedFact.number || activeFactIndex + 1} of 50
            <span className="text-white/35 mx-2.5" aria-hidden="true">
              ·
            </span>
            <span className="text-white/60">
              {displayedFact.mode === '2026' ? 'Year 2026' : 'Looking Ahead to 2027'}
            </span>
          </p>

          <blockquote className="font-display text-2xl sm:text-3xl md:text-[2.35rem] lg:text-[2.85rem] font-normal leading-[1.28] tracking-[-0.005em] text-[#F8F7F4] tv-text-shadow text-balance">
            {displayedFact.text}
          </blockquote>
        </section>
      </div>

      {/* Layer 5: Upload Toast Notification */}
      {uploadNotice && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-40 px-5 py-2.5 bg-[#080809]/92 border border-[#F59E0B]/50 text-xs tracking-[0.14em] uppercase text-[#F8F7F4]">
          {uploadNotice}
        </div>
      )}

      {/* Layer 6: Auto-Hiding TV Broadcast Control Bar */}
      <ControlBar
        visible={uiActive && !showCelebration}
        mode={mode}
        audioEnabled={audioEnabled}
        isFullscreen={isFullscreen}
        isSimulatingMidnight={simOffsetMs !== null}
        uploadedCount={clips.length}
        activeSceneLabel={activeSceneLabel}
        onOpenMedia={() => {
          setDrawerOpen(true);
          revealControls();
        }}
        onModeChange={(nextMode) => {
          handleModeChange(nextMode);
          revealControls();
        }}
        onNextFact={() => {
          handleNextFact();
          revealControls();
        }}
        onNextScene={() => {
          advanceScene(1);
          resetSceneTimer();
          revealControls();
        }}
        onTestMidnight={() => {
          handleTestMidnight();
          revealControls();
        }}
        onResetLiveTime={() => {
          handleResetLiveTime();
          revealControls();
        }}
        onToggleAudio={() => {
          handleToggleAudio();
          revealControls();
        }}
        onToggleFullscreen={() => {
          handleToggleFullscreen();
          revealControls();
        }}
      />

      {/* Layer 7: Bottom Edge Year-Remaining Progress Bar */}
      <footer className="fixed left-0 right-0 bottom-0 z-20">
        <div className="flex items-center justify-between px-8 md:px-14 lg:px-20 pb-2 text-[11px] font-mono tracking-[0.2em] text-white/55 uppercase tv-text-shadow tabular-nums">
          <span>{showElapsed2027 ? '2026 Complete' : 'Year 2026'}</span>
          <span>
            {showElapsed2027
              ? '100% Complete · Welcome to 2027'
              : `${countdown.pctRemaining.toFixed(countdown.pctRemaining < 1 ? 4 : 3)}% of 2026 Remaining`}
          </span>
        </div>
        <div className="w-full h-[3px] bg-white/12">
          <div
            className="h-full bg-[#F59E0B] transition-[width] duration-300 ease-linear"
            style={{
              width: showElapsed2027 ? '100%' : `${Math.max(0.25, countdown.pctRemaining)}%`,
            }}
          />
        </div>
      </footer>

      {/* Layer 8: Full-Viewport Drag & Drop Invitation */}
      {isDragging && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#080809]/90 backdrop-blur-sm border-2 border-dashed border-[#F59E0B] m-6 pointer-events-none">
          <div className="text-center px-8">
            <Upload className="w-10 h-10 text-[#F59E0B] mx-auto mb-4" />
            <p className="font-display text-3xl md:text-4xl text-white">
              Drop 2026 movie stills or clips
            </p>
            <p className="font-sans text-xs tracking-[0.22em] text-white/60 uppercase mt-3">
              .jpg · .png · .webp · .mp4 · .webm
            </p>
          </div>
        </div>
      )}

      {/* Layer 9: Bold Editorial Happy New Year 2027 Midnight Celebration */}
      <MidnightCelebration visible={showCelebration} onContinue={finishCelebration} />

      {/* Layer 10: Scene & Uploaded Clips Manager Drawer */}
      <SceneManagerDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        clips={clips}
        activeClipIndex={clipIndex}
        useUploadedMedia={useUploadedMedia}
        activeBuiltInScene={activeBuiltInScene.id}
        onFilesSelected={handleFilesSelected}
        onRemoveClip={handleRemoveClip}
        onClearClips={handleClearClips}
        onSelectClip={(idx) => {
          setUseUploadedMedia(true);
          setClipIndex(idx);
          resetSceneTimer();
        }}
        onSelectBuiltInScene={(id: CinemaSceneId) => {
          const idx = BUILT_IN_SCENES.findIndex((s) => s.id === id);
          if (idx >= 0) {
            setUseUploadedMedia(false);
            setBuiltInIndex(idx);
            resetSceneTimer();
          }
        }}
        onToggleSource={(useUp) => {
          setUseUploadedMedia(useUp);
          resetSceneTimer();
        }}
      />
    </main>
  );
}
