import React, { useEffect, useRef, useState } from 'react';

export interface UploadedClip {
  id: string;
  name: string;
  url: string;
  kind: 'image' | 'video';
}

interface MediaBackdropProps {
  clips: UploadedClip[];
  activeIndex: number;
}

interface ActiveSlot {
  clip: UploadedClip;
  slotKey: number;
  kbVariant: number;
  fadingOut: boolean;
}

export const MediaBackdrop: React.FC<MediaBackdropProps> = ({ clips, activeIndex }) => {
  const safeIndex = clips.length > 0 ? activeIndex % clips.length : 0;
  const currentClip = clips[safeIndex];
  const counterRef = useRef(1);

  const [slots, setSlots] = useState<ActiveSlot[]>(() =>
    currentClip
      ? [{ clip: currentClip, slotKey: 0, kbVariant: 0, fadingOut: false }]
      : []
  );

  useEffect(() => {
    if (!currentClip) {
      setSlots([]);
      return;
    }

    setSlots((prev) => {
      const latest = prev[prev.length - 1];
      if (latest && latest.clip.id === currentClip.id && !latest.fadingOut) {
        return prev;
      }
      const nextKey = counterRef.current++;
      const kbVariant = nextKey % 4;
      const previousActive = latest ? [{ ...latest, fadingOut: true }] : [];
      return [
        ...previousActive,
        { clip: currentClip, slotKey: nextKey, kbVariant, fadingOut: false },
      ];
    });

    const timer = window.setTimeout(() => {
      setSlots((prev) => prev.filter((s) => !s.fadingOut));
    }, 2400);

    return () => window.clearTimeout(timer);
  }, [currentClip?.id, currentClip]);

  if (slots.length === 0) return null;

  return (
    <div className="absolute inset-0 overflow-hidden bg-[#080809]">
      {slots.map((slot) => (
        <div
          key={slot.slotKey}
          className={`absolute inset-0 transition-opacity duration-[2200ms] ease-in-out ${
            slot.fadingOut ? 'opacity-0' : 'opacity-100'
          }`}
        >
          {slot.clip.kind === 'video' ? (
            <video
              src={slot.clip.url}
              autoPlay
              muted
              loop
              playsInline
              className="w-full h-full object-cover"
            />
          ) : (
            <img
              src={slot.clip.url}
              alt={slot.clip.name}
              referrerPolicy="no-referrer"
              className={`w-full h-full object-cover will-change-transform kenburns-${slot.kbVariant}`}
            />
          )}
        </div>
      ))}
    </div>
  );
};
