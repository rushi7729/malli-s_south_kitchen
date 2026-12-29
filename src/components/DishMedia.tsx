import { useEffect, useState } from 'react';
import { Coffee, Flame, UtensilsCrossed } from 'lucide-react';
import { MenuCategory } from '../types';

interface DishMediaProps {
  imageKey: string;
  name: string;
  category: MenuCategory;
  className?: string;
}

export function VegIndicator({ isVeg }: { isVeg: boolean }) {
  return (
    <span
      title={isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
      aria-label={isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
      className={`inline-flex items-center justify-center w-4 h-4 rounded-[3px] border shrink-0 ${
        isVeg ? 'border-[#16A34A]' : 'border-[#DC2626]'
      }`}
    >
      {isVeg ? (
        <span className="w-2 h-2 rounded-full bg-[#16A34A]" />
      ) : (
        <span
          className="w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-b-[7px] border-b-[#DC2626]"
        />
      )}
    </span>
  );
}

function SvgDishArtwork({
  imageKey,
  category,
  name,
}: {
  imageKey: string;
  category: MenuCategory;
  name: string;
}) {
  if (imageKey === 'svg:kesari') {
    return (
      <div className="w-full h-full bg-gradient-to-br from-[#2B1508] via-[#4A2108] to-[#1A0D05] flex flex-col items-center justify-center p-5 text-center select-none relative overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute w-40 h-40 rounded-full bg-[#F59E0B]/25 blur-2xl"
        />
        <svg
          viewBox="0 0 120 90"
          className="w-28 h-20 relative z-10 drop-shadow-md"
          aria-hidden="true"
        >
          {/* Steam curls */}
          <path d="M46 28 C42 20, 50 15, 46 8" stroke="#FDE68A" strokeWidth="2.5" strokeLinecap="round" fill="none" opacity="0.7" />
          <path d="M60 25 C56 17, 64 11, 60 4" stroke="#FCD34D" strokeWidth="2.5" strokeLinecap="round" fill="none" opacity="0.85" />
          <path d="M74 28 C70 20, 78 15, 74 8" stroke="#FDE68A" strokeWidth="2.5" strokeLinecap="round" fill="none" opacity="0.7" />
          {/* Saffron Kesari mound */}
          <path d="M24 48 Q60 18 96 48 Z" fill="#F59E0B" />
          <path d="M32 46 Q60 24 88 46 Z" fill="#FBBF24" />
          {/* Cashews & raisins */}
          <ellipse cx="48" cy="39" rx="5" ry="2.6" transform="rotate(-18 48 39)" fill="#FEF3C7" />
          <ellipse cx="69" cy="37" rx="5" ry="2.6" transform="rotate(14 69 37)" fill="#FEF3C7" />
          <circle cx="59" cy="33" r="2.2" fill="#92400E" />
          <circle cx="77" cy="43" r="2" fill="#B45309" />
          {/* Brass katori bowl */}
          <path d="M18 48 H102 L92 72 Q60 84 28 72 Z" fill="#B45309" />
          <path d="M20 48 H100 L96 54 H24 Z" fill="#FDE68A" opacity="0.85" />
          <path d="M28 66 Q60 76 92 66" stroke="#FCD34D" strokeWidth="1.5" fill="none" opacity="0.6" />
        </svg>
        <p className="relative z-10 font-bubbly text-sm text-[#FEF3C7] mt-2 line-clamp-1">
          {name}
        </p>
        <p className="relative z-10 text-[11px] text-[#FCD34D]/80 mt-0.5">
          Ghee · Cardamom · Saffron
        </p>
      </div>
    );
  }

  const palette =
    category === 'Dosas & Tiffins'
      ? { bg: 'bg-[#FAF6F0]', ink: 'text-[#8C5A2B]' }
      : category === 'Rice & Biryanis'
        ? { bg: 'bg-[#FBF5F3]', ink: 'text-[#9A3412]' }
        : category === 'Curries & Parotta'
          ? { bg: 'bg-[#F7F6F2]', ink: 'text-[#713F12]' }
          : { bg: 'bg-[#FAF7F2]', ink: 'text-[#78350F]' };

  return (
    <div
      className={`w-full h-full ${palette.bg} flex flex-col items-center justify-center p-4 text-center select-none`}
    >
      <div className="w-12 h-12 rounded-full bg-white/90 border border-black/5 flex items-center justify-center mb-2.5 shadow-xs">
        {imageKey === 'svg:sweet' || category === 'Filter Coffee & Sweets' ? (
          <Coffee className={`w-5 h-5 ${palette.ink}`} strokeWidth={1.75} />
        ) : category === 'Rice & Biryanis' ? (
          <Flame className={`w-5 h-5 ${palette.ink}`} strokeWidth={1.75} />
        ) : (
          <UtensilsCrossed className={`w-5 h-5 ${palette.ink}`} strokeWidth={1.75} />
        )}
      </div>
      <p className="text-xs font-semibold text-[#1C1C1C] line-clamp-1 max-w-[180px]">
        {name}
      </p>
      <p className="text-[11px] text-[#696969] mt-0.5">{category}</p>
    </div>
  );
}

export function DishMedia({ imageKey, name, category, className = '' }: DishMediaProps) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setFailed(false);
    setLoaded(false);
  }, [imageKey]);

  const isImageUrl = Boolean(imageKey && !imageKey.startsWith('svg:') && !failed);

  return (
    <div className={`relative overflow-hidden bg-[#ECEEF1] ${className}`}>
      {isImageUrl ? (
        <>
          {!loaded && (
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-[#ECEEF1] animate-pulse"
            />
          )}
          <img
            src={imageKey}
            alt={`${name} — ${category} from Malli's South Kitchen`}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
            className={`w-full h-full object-cover transition-all duration-300 group-hover:scale-[1.03] ${
              loaded ? 'opacity-100' : 'opacity-0'
            }`}
          />
        </>
      ) : (
        <SvgDishArtwork imageKey={imageKey} category={category} name={name} />
      )}
    </div>
  );
}
