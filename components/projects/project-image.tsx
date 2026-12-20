'use client'

import { Globe } from 'lucide-react'
import { useImageUrl } from '@/hooks/use-data'
import { cn } from '@/lib/utils'

interface ProjectImageProps {
  imageId?: string
  previewImageUrl?: string
  alt?: string
  className?: string
}

export function ProjectImage({ imageId, previewImageUrl, alt, className }: ProjectImageProps) {
  const blobUrl = useImageUrl(imageId)
  const src = blobUrl ?? previewImageUrl ?? null

  if (!src) {
    return (
      <div
        className={cn(
          'flex items-center justify-center bg-muted text-muted-foreground/60',
          className,
        )}
      >
        <Globe aria-hidden="true" className="size-8" />
      </div>
    )
  }

  // blob: URLs are same-origin objects; remote OG URLs render directly.
  // eslint-disable-next-line @next/next/no-img-element
  return (
    <img
      src={src}
      alt={alt ?? ''}
      className={cn('object-cover', className)}
      loading="lazy"
    />
  )
}
