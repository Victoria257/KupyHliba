import React, { useState, useEffect } from 'react';
import { ShoppingBag } from 'lucide-react';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
}

export const ResilientImage: React.FC<ResilientImageProps> = ({
  src,
  alt,
  className = 'w-full h-48 object-contain rounded-xl',
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`bg-gradient-to-br from-amber-100/80 via-stone-100 to-stone-200 dark:from-stone-800 dark:via-stone-850 dark:to-stone-900 flex flex-col items-center justify-center p-4 text-center border border-stone-200/80 dark:border-stone-700/60 ${className}`}
      >
        <ShoppingBag className="w-7 h-7 text-amber-600/80 dark:text-amber-400/80 mb-1.5" />
        <span className="text-xs font-medium text-stone-600 dark:text-stone-300 line-clamp-2">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
