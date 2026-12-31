import { useEffect, useState } from 'react';
import { getInitials, safeImageSrc } from '../utils/whatsapp';
import type { PhotoFraming } from '../types';

interface AvatarFramedProps extends PhotoFraming {
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarFramedProps['size']>, string> = {
  xs: 'w-7 h-7 text-[11px]',
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-16 h-16 text-lg',
  xl: 'w-24 h-24 text-2xl',
};

const PALETTES = [
  'bg-[#E6F2EE] text-[#0D5C48]',
  'bg-slate-100 text-slate-700',
  'bg-[#EDF2F7] text-[#1E3A5F]',
  'bg-[#F3EFE8] text-[#5C4930]',
  'bg-[#EEF2EB] text-[#3B5232]',
];

function pickPalette(name: string): string {
  let sum = 0;
  for (let i = 0; i < name.length; i++) sum += name.charCodeAt(i);
  return PALETTES[sum % PALETTES.length];
}

export function AvatarFramed({
  name,
  photoUrl,
  photoZoom = 1,
  photoOffsetX = 0,
  photoOffsetY = 0,
  size = 'sm',
  className = '',
}: AvatarFramedProps) {
  const [imgError, setImgError] = useState(false);
  const src = safeImageSrc(photoUrl);

  useEffect(() => {
    setImgError(false);
  }, [photoUrl]);

  const showImage = Boolean(src) && !imgError;

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-xl border border-slate-200 flex items-center justify-center font-semibold select-none ${
        showImage ? 'bg-white' : pickPalette(name || '?')
      } ${SIZE_CLASSES[size]} ${className}`}
      title={name}
    >
      {showImage ? (
        <img
          src={src!}
          alt={`Foto ${name}`}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-contain pointer-events-none select-none"
          style={{
            transform: `translate(${photoOffsetX}%, ${photoOffsetY}%) scale(${photoZoom})`,
            transformOrigin: 'center center',
          }}
        />
      ) : (
        <span>{getInitials(name)}</span>
      )}
    </div>
  );
}
