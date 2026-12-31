import React, { useRef } from 'react';
import { X, Upload, Trash2, Film, Image as ImageIcon, Play } from 'lucide-react';
import { BUILT_IN_SCENES, CinemaSceneId } from '../data/facts';
import { UploadedClip } from './MediaBackdrop';

interface SceneManagerDrawerProps {
  open: boolean;
  onClose: () => void;
  clips: UploadedClip[];
  activeClipIndex: number;
  useUploadedMedia: boolean;
  activeBuiltInScene: CinemaSceneId;
  onFilesSelected: (files: FileList | File[]) => void;
  onRemoveClip: (id: string) => void;
  onClearClips: () => void;
  onSelectClip: (index: number) => void;
  onSelectBuiltInScene: (id: CinemaSceneId) => void;
  onToggleSource: (useUploaded: boolean) => void;
}

export const SceneManagerDrawer: React.FC<SceneManagerDrawerProps> = ({
  open,
  onClose,
  clips,
  activeClipIndex,
  useUploadedMedia,
  activeBuiltInScene,
  onFilesSelected,
  onRemoveClip,
  onClearClips,
  onSelectClip,
  onSelectBuiltInScene,
  onToggleSource,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onFilesSelected(e.target.files);
      e.target.value = '';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-label="Manage Movie Scenes and Clips"
    >
      <aside
        className="w-full max-w-lg h-full bg-[#080809]/95 border-l border-white/15 flex flex-col text-[#F8F7F4]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-8 py-6 border-b border-white/12">
          <div>
            <p className="text-[11px] tracking-[0.28em] text-[#F59E0B] uppercase">
              Background Engine
            </p>
            <h2 className="font-display text-2xl font-medium mt-1">
              2026 Cinema Scenes & Clips
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-white/60 hover:text-white border border-transparent hover:border-white/20 transition-colors cursor-pointer"
            aria-label="Close panel"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto editorial-scroll px-8 py-6 space-y-8">
          {/* Upload Dropzone */}
          <div>
            <input
              ref={inputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.mp4,.webm,image/jpeg,image/png,image/webp,video/mp4,video/webm"
              multiple
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="w-full py-8 px-6 border border-dashed border-white/25 hover:border-[#F59E0B] bg-white/[0.02] hover:bg-[#F59E0B]/[0.04] transition-colors flex flex-col items-center justify-center text-center cursor-pointer"
            >
              <Upload className="w-5 h-5 text-[#F59E0B] mb-3" />
              <span className="text-sm font-medium text-white">
                Add movie clips or stills from your computer
              </span>
              <span className="text-xs text-white/50 mt-1.5">
                Supports .jpg, .png, .webp, .mp4, .webm · Crossfades every 20 seconds
              </span>
            </button>
            <p className="text-[11px] text-white/45 mt-2.5 leading-relaxed">
              You can also drag and drop files directly onto the TV screen at any time. All media stays local in your browser.
            </p>
          </div>

          {/* Source Switch */}
          {clips.length > 0 && (
            <div className="flex border border-white/15">
              <button
                type="button"
                onClick={() => onToggleSource(true)}
                className={`flex-1 py-2.5 px-4 text-xs tracking-[0.14em] uppercase transition-colors cursor-pointer whitespace-nowrap ${
                  useUploadedMedia
                    ? 'bg-[#F59E0B] text-[#080809] font-medium'
                    : 'text-white/65 hover:text-white'
                }`}
              >
                Uploaded Clips ({clips.length})
              </button>
              <button
                type="button"
                onClick={() => onToggleSource(false)}
                className={`flex-1 py-2.5 px-4 text-xs tracking-[0.14em] uppercase transition-colors cursor-pointer whitespace-nowrap border-l border-white/15 ${
                  !useUploadedMedia
                    ? 'bg-[#F59E0B] text-[#080809] font-medium'
                    : 'text-white/65 hover:text-white'
                }`}
              >
                Built-In Scenes (5)
              </button>
            </div>
          )}

          {/* Uploaded Clips List */}
          {clips.length > 0 && (
            <section>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs tracking-[0.22em] text-white/60 uppercase">
                  Your Uploaded Queue
                </h3>
                <button
                  type="button"
                  onClick={onClearClips}
                  className="text-[11px] text-white/45 hover:text-[#F59E0B] tracking-[0.1em] uppercase transition-colors cursor-pointer"
                >
                  Clear All
                </button>
              </div>
              <div className="divide-y divide-white/10 border-y border-white/10">
                {clips.map((clip, idx) => {
                  const isActive = useUploadedMedia && idx === activeClipIndex % clips.length;
                  return (
                    <div
                      key={clip.id}
                      className={`flex items-center justify-between py-3 px-2 gap-3 transition-colors ${
                        isActive ? 'bg-[#F59E0B]/[0.07]' : 'hover:bg-white/[0.03]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectClip(idx)}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div className="w-12 h-7 bg-black border border-white/15 shrink-0 overflow-hidden flex items-center justify-center">
                          {clip.kind === 'video' ? (
                            <Film className="w-3.5 h-3.5 text-white/60" />
                          ) : (
                            <img
                              src={clip.url}
                              alt=""
                              className="w-full h-full object-cover"
                            />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p
                            className={`text-sm truncate ${
                              isActive ? 'text-[#F59E0B]' : 'text-white/90'
                            }`}
                          >
                            {clip.name}
                          </p>
                          <p className="text-[11px] text-white/40 uppercase tracking-[0.12em] flex items-center gap-1.5">
                            {clip.kind === 'video' ? (
                              <>
                                <Play className="w-2.5 h-2.5" /> Video Loop
                              </>
                            ) : (
                              <>
                                <ImageIcon className="w-2.5 h-2.5" /> Ken Burns Still
                              </>
                            )}
                            {isActive && <span>· On Air</span>}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveClip(clip.id)}
                        className="p-2 text-white/35 hover:text-white transition-colors cursor-pointer shrink-0"
                        aria-label={`Remove ${clip.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Built-In 2026 Cinema Scenes */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs tracking-[0.22em] text-white/60 uppercase">
                Built-In 2026 Cinema Scenes
              </h3>
              <span className="text-[11px] text-white/40">Auto-rotates 20s</span>
            </div>
            <div className="divide-y divide-white/10 border-y border-white/10">
              {BUILT_IN_SCENES.map((scene, index) => {
                const isSelected = !useUploadedMedia && activeBuiltInScene === scene.id;
                return (
                  <button
                    key={scene.id}
                    type="button"
                    onClick={() => onSelectBuiltInScene(scene.id)}
                    className={`w-full text-left py-4 px-3 transition-colors cursor-pointer flex items-start justify-between gap-4 ${
                      isSelected
                        ? 'bg-[#F59E0B]/[0.08] text-white'
                        : 'hover:bg-white/[0.03] text-white/80'
                    }`}
                  >
                    <div>
                      <p className="text-[11px] tracking-[0.2em] text-white/40 uppercase mb-1">
                        0{index + 1} · {scene.subtitle}
                      </p>
                      <p
                        className={`font-display text-lg font-medium ${
                          isSelected ? 'text-[#F59E0B]' : 'text-white'
                        }`}
                      >
                        {scene.title}
                      </p>
                      <p className="text-xs text-white/55 mt-1 leading-relaxed">
                        {scene.description}
                      </p>
                    </div>
                    {isSelected && (
                      <span className="text-[11px] tracking-[0.18em] text-[#F59E0B] uppercase whitespace-nowrap pt-1">
                        On Air
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="px-8 py-5 border-t border-white/12 flex items-center justify-between text-xs text-white/45">
          <span>Keys: 1 / 2 Mode · Space Next · M Audio</span>
          <button
            type="button"
            onClick={onClose}
            className="text-white hover:text-[#F59E0B] uppercase tracking-[0.18em] transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </aside>
    </div>
  );
};
