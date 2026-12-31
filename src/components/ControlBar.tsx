import React from 'react';
import {
  Plus,
  SkipForward,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Clock,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';

export type BroadcastMode = '2026' | '2027';

interface ControlBarProps {
  visible: boolean;
  mode: BroadcastMode;
  audioEnabled: boolean;
  isFullscreen: boolean;
  isSimulatingMidnight: boolean;
  uploadedCount: number;
  activeSceneLabel: string;
  onOpenMedia: () => void;
  onModeChange: (mode: BroadcastMode) => void;
  onNextFact: () => void;
  onNextScene: () => void;
  onTestMidnight: () => void;
  onResetLiveTime: () => void;
  onToggleAudio: () => void;
  onToggleFullscreen: () => void;
}

export const ControlBar: React.FC<ControlBarProps> = ({
  visible,
  mode,
  audioEnabled,
  isFullscreen,
  isSimulatingMidnight,
  uploadedCount,
  activeSceneLabel,
  onOpenMedia,
  onModeChange,
  onNextFact,
  onNextScene,
  onTestMidnight,
  onResetLiveTime,
  onToggleAudio,
  onToggleFullscreen,
}) => {
  return (
    <div
      className={`fixed left-0 right-0 bottom-8 z-30 flex justify-center px-6 transition-opacity duration-500 ${
        visible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
    >
      <div
        className="flex flex-wrap items-center justify-center bg-[#080809]/88 backdrop-blur-md border border-white/15 divide-x divide-white/12 max-w-full"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Add Movie Scenes / Clips */}
        <button
          type="button"
          onClick={onOpenMedia}
          className="flex items-center gap-2 px-4 py-3 text-xs tracking-[0.14em] uppercase text-white hover:text-[#F59E0B] hover:bg-white/[0.04] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5 text-[#F59E0B]" />
          <span>
            Add Movie Scenes / Clips
            {uploadedCount > 0 ? ` (${uploadedCount})` : ''}
          </span>
        </button>

        {/* Mode Toggle (Keys 1 & 2) */}
        <div className="flex items-center">
          <button
            type="button"
            onClick={() => onModeChange('2026')}
            className={`px-4 py-3 text-xs tracking-[0.14em] uppercase transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === '2026'
                ? 'bg-[#F59E0B] text-[#080809] font-medium'
                : 'text-white/70 hover:text-white hover:bg-white/[0.04]'
            }`}
          >
            2026 Facts
          </button>
          <button
            type="button"
            onClick={() => onModeChange('2027')}
            className={`px-4 py-3 text-xs tracking-[0.14em] uppercase transition-colors whitespace-nowrap shrink-0 border-l border-white/12 cursor-pointer ${
              mode === '2027'
                ? 'bg-[#F59E0B] text-[#080809] font-medium'
                : 'text-white/70 hover:text-white hover:bg-white/[0.04]'
            }`}
          >
            2027 Facts
          </button>
        </div>

        {/* Next Fact (Spacebar) */}
        <button
          type="button"
          onClick={onNextFact}
          className="flex items-center gap-2 px-4 py-3 text-xs tracking-[0.14em] uppercase text-white/85 hover:text-white hover:bg-white/[0.04] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <SkipForward className="w-3.5 h-3.5" />
          <span>Next Fact</span>
        </button>

        {/* Switch Scene */}
        <button
          type="button"
          onClick={onNextScene}
          className="flex items-center gap-1.5 px-4 py-3 text-xs tracking-[0.14em] uppercase text-white/75 hover:text-white hover:bg-white/[0.04] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          title={`Active: ${activeSceneLabel}`}
        >
          <span>Next Scene</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>

        {/* Test Midnight (or Reset to Live Time) */}
        {isSimulatingMidnight ? (
          <button
            type="button"
            onClick={onResetLiveTime}
            className="flex items-center gap-2 px-4 py-3 text-xs tracking-[0.14em] uppercase text-[#F59E0B] hover:bg-[#F59E0B]/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Live Time</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onTestMidnight}
            className="flex items-center gap-2 px-4 py-3 text-xs tracking-[0.14em] uppercase text-[#F59E0B] hover:bg-[#F59E0B]/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Test Midnight</span>
          </button>
        )}

        {/* Audio Toggle */}
        <button
          type="button"
          onClick={onToggleAudio}
          className={`flex items-center gap-2 px-4 py-3 text-xs tracking-[0.14em] uppercase transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            audioEnabled
              ? 'text-[#F59E0B] bg-[#F59E0B]/[0.06]'
              : 'text-white/60 hover:text-white hover:bg-white/[0.04]'
          }`}
          aria-label={audioEnabled ? 'Mute broadcast chimes' : 'Enable broadcast chimes'}
        >
          {audioEnabled ? (
            <Volume2 className="w-3.5 h-3.5" />
          ) : (
            <VolumeX className="w-3.5 h-3.5" />
          )}
          <span className="hidden sm:inline">{audioEnabled ? 'Chimes On' : 'Muted'}</span>
        </button>

        {/* Fullscreen */}
        <button
          type="button"
          onClick={onToggleFullscreen}
          className="flex items-center justify-center px-3.5 py-3 text-white/65 hover:text-white hover:bg-white/[0.04] transition-colors shrink-0 cursor-pointer"
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          title={isFullscreen ? 'Exit fullscreen (F)' : 'Enter fullscreen (F)'}
        >
          {isFullscreen ? (
            <Minimize2 className="w-3.5 h-3.5" />
          ) : (
            <Maximize2 className="w-3.5 h-3.5" />
          )}
        </button>
      </div>
    </div>
  );
};
