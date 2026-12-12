'use client'

/* eslint-disable @next/next/no-img-element -- Avatar URLs are arbitrary external assets. */

import { useState } from 'react'

const SIZE_STYLES = {
  sm: {
    wrapper: 'h-9 w-9',
    text: 'text-[10px]',
  },
  md: {
    wrapper: 'h-12 w-12',
    text: 'text-sm',
  },
  lg: {
    wrapper: 'h-20 w-20',
    text: 'text-2xl',
  },
} as const

function getInitials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean)

  if (words.length === 0) {
    return '?'
  }

  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase()
  }

  return `${words[0][0]}${words[1][0]}`.toUpperCase()
}

export function PlayerAvatar({
  name,
  src,
  color,
  size = 'sm',
  className = '',
}: {
  name: string
  src: string | null
  color?: string | null
  size?: keyof typeof SIZE_STYLES
  className?: string
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const showImage = Boolean(src) && failedSrc !== src
  const styles = SIZE_STYLES[size]

  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/10 bg-white/[0.04] ring-1 ring-inset ring-white/10 ${styles.wrapper} ${className}`}
      style={
        color
          ? {
              color,
              backgroundColor: `color-mix(in srgb, ${color} 16%, transparent)`,
              borderColor: `color-mix(in srgb, ${color} 42%, transparent)`,
            }
          : undefined
      }
    >
      {showImage ? (
        <img
          src={src ?? ''}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => setFailedSrc(src)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span className={`font-bold tracking-wide ${styles.text}`}>{getInitials(name)}</span>
      )}
    </span>
  )
}
