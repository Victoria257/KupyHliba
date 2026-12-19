import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, ZoomIn, ZoomOut } from 'lucide-react';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';

interface PhotoLightboxModalProps {
  src: string | null;
  alt: string;
  subtitle?: string;
  onClose: () => void;
}

export const PhotoLightboxModal: React.FC<PhotoLightboxModalProps> = ({
  src,
  alt,
  subtitle,
  onClose,
}) => {
  const [zoomedIn, setZoomedIn] = useState(false);

  useBodyScrollLock(Boolean(src));

  useEffect(() => {
    setZoomedIn(false);
  }, [src]);

  useEffect(() => {
    if (!src) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [src, onClose]);

  if (!src || typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={alt || 'Збільшене фото'}
      className="fixed inset-0 z-[80] bg-black/90 backdrop-blur-sm flex flex-col overscroll-contain"
      onClick={onClose}
    >
      {/* Top Bar */}
      <div
        className="flex items-center justify-between gap-3 px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-3 text-white shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0 flex-1">
          {subtitle && (
            <p className="text-xs text-stone-300 truncate">{subtitle}</p>
          )}
          <h3 className="text-sm sm:text-base font-bold text-white truncate">
            {alt}
          </h3>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setZoomedIn((prev) => !prev)}
            aria-label={zoomedIn ? 'Зменшити фото' : 'Збільшити фото ще більше'}
            className="min-w-[44px] min-h-[44px] px-3 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            {zoomedIn ? (
              <>
                <ZoomOut className="w-4 h-4" />
                <span>1x</span>
              </>
            ) : (
              <>
                <ZoomIn className="w-4 h-4" />
                <span>2x</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити фото"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Photo Viewport */}
      <div
        className={`flex-1 flex p-3 sm:p-6 pb-[calc(1rem+env(safe-area-inset-bottom))] ${
          zoomedIn
            ? 'overflow-auto items-start justify-start'
            : 'overflow-hidden items-center justify-center'
        }`}
        onClick={onClose}
      >
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onClick={(e) => {
            e.stopPropagation();
            setZoomedIn((prev) => !prev);
          }}
          className={`rounded-2xl shadow-2xl transition-all duration-200 select-none cursor-pointer ${
            zoomedIn
              ? 'w-[175vw] sm:w-[140vw] max-w-none h-auto object-contain m-auto'
              : 'max-w-full max-h-full w-auto h-auto object-contain'
          }`}
        />
      </div>
    </div>,
    document.body
  );
};
