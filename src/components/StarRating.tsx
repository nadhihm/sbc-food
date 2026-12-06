import React from 'react';
import { Star } from 'lucide-react';

interface StarRatingProps {
  rating: number;
  size?: 'xs' | 'sm' | 'md';
  muted?: boolean;
  showText?: boolean;
  textClassName?: string;
}

export default function StarRating({
  rating,
  size = 'xs',
  muted = false,
  showText = true,
  textClassName = '',
}: StarRatingProps) {
  const iconSize =
    size === 'md' ? 'w-4 h-4' : size === 'sm' ? 'w-3.5 h-3.5' : 'w-3 h-3';

  const activeColor = muted
    ? 'fill-slate-500 text-slate-500'
    : 'fill-amber-400 text-amber-500';
  const emptyColor = muted ? 'text-slate-300' : 'text-amber-200';

  const formattedScore = Number.isInteger(rating)
    ? `${rating}/5`
    : `${rating.toFixed(1)}/5`;

  return (
    <span className="inline-flex items-center gap-1 shrink-0">
      <span className="inline-flex items-center gap-0.5" aria-label={`Rating ${formattedScore}`}>
        {[1, 2, 3, 4, 5].map((index) => {
          const fillRatio = Math.max(0, Math.min(1, rating - (index - 1)));
          if (fillRatio >= 0.75) {
            return <Star key={index} className={`${iconSize} ${activeColor}`} />;
          }
          if (fillRatio >= 0.25) {
            return (
              <span key={index} className={`relative inline-block ${iconSize}`}>
                <Star className={`${iconSize} ${emptyColor} absolute inset-0`} />
                <span className="absolute inset-0 overflow-hidden" style={{ width: '50%' }}>
                  <Star className={`${iconSize} ${activeColor}`} />
                </span>
              </span>
            );
          }
          return <Star key={index} className={`${iconSize} ${emptyColor}`} />;
        })}
      </span>
      {showText && (
        <span className={textClassName || 'text-xs font-black text-slate-800'}>
          {formattedScore}
        </span>
      )}
    </span>
  );
}
