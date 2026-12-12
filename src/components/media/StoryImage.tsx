import Image, { type ImageProps } from 'next/image'
import type { ImageRef } from '@/lib/content/types'
import { cx } from '@/lib/cx'
import { isPortrait, objectPosition } from '@/lib/image-loader'

interface StoryImageProps extends Omit<ImageProps, 'src' | 'alt' | 'fill'> {
  image: ImageRef
  /** Default: the picture's own description. */
  alt?: string
  /** Classes of the picture itself, such as a hover filter. */
  className?: string
  /** Classes of a portrait picture only, such as where it sits in a wide frame. */
  wholeClassName?: string
}

/**
 * A story's picture filling its frame (a positioned box). A portrait picture (the head's review,
 * R6) is shown whole over a blurred copy of itself, never cropped; a landscape one fills the frame,
 * around its hotspot when it has one.
 */
export function StoryImage({ image, alt = image.alt, className, wholeClassName, style, sizes, quality, ...props }: StoryImageProps) {
  if (isPortrait(image)) {
    return (
      <>
        <Image src={image.url} alt="" aria-hidden="true" fill sizes={sizes} quality={quality} className="scale-110 object-cover opacity-70 blur-2xl" />
        <Image src={image.url} alt={alt} fill sizes={sizes} quality={quality} className={cx('object-contain', className, wholeClassName)} style={style} {...props} />
      </>
    )
  }
  return (
    <Image
      src={image.url}
      alt={alt}
      fill
      sizes={sizes}
      quality={quality}
      className={cx('object-cover', className)}
      style={{ objectPosition: objectPosition(image as { hotspot?: { x: number; y: number } }), ...style }}
      {...props}
    />
  )
}
