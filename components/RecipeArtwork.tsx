'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { Utensils } from 'lucide-react';
import { publicAssetPath } from '@/lib/utils';

interface RecipeArtworkProps {
  imageUrl: string | null;
  title: string;
  cuisine: string;
  calories: number;
  totalMinutes: number;
  className?: string;
}

export function RecipeArtwork({
  imageUrl,
  title,
  cuisine,
  calories,
  totalMinutes,
  className = 'aspect-[4/3]',
}: RecipeArtworkProps) {
  const [imgError, setImgError] = useState(false);

  if (imageUrl && !imgError) {
    return (
      <div className={`relative overflow-hidden bg-[#F1EDE4] dark:bg-[#23241F] ${className}`}>
        <Image
          src={publicAssetPath(imageUrl)}
          alt={title}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex flex-col justify-between overflow-hidden border-b border-[#E8E3DA] bg-[#F1EDE4] p-5 dark:border-[#2C2D27] dark:bg-[#23241F] ${className}`}
    >
      <div className="flex items-center justify-between text-xs text-[#77766F] dark:text-[#B5B2A8]">
        <span>{cuisine}</span>
        <span className="font-mono-tabular">
          {totalMinutes} min · {calories} kcal
        </span>
      </div>
      <div className="my-auto flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E8E3DA] bg-[#FAF8F3] text-[#D97757] dark:border-[#2C2D27] dark:bg-[#161714]">
          <Utensils className="h-4 w-4" />
        </div>
        <p className="font-display line-clamp-2 text-lg font-semibold leading-snug text-[#262722] dark:text-[#F4F1EA]">
          {title}
        </p>
      </div>
      <div className="h-0.5 w-12 bg-[#87916C]/50" />
    </div>
  );
}
