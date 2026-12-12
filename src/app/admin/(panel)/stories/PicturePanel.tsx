'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { PICTURE_MAX_BYTES, PICTURE_TYPES } from '@/lib/admin/uploads'
import { cx } from '@/lib/cx'
import { fieldClass, hintClass, labelClass } from '../../ui'

type Mode = 'portrait' | 'landscape'

interface PicturePanelProps {
  /** The picture saved now ('' for none). */
  imageUrl: string
  mode: Mode
}

/** The size each mode is best made at (the head's review, R6). */
const TIPS: Record<Mode, string> = {
  portrait: 'Recommended for portrait: 1080 × 1440 px (3:4, as Facebook portrait photos). A 4:5 photo, 1080 × 1350 px, works too. The story and its cards show it whole, never cut.',
  landscape: 'Recommended for landscape: 1800 × 1200 px (3:2). It fills the picture’s frame: on wide screens its top and bottom are trimmed.',
}

const fileClass =
  'mt-2 block w-full text-[14px] file:mr-3 file:rounded-[2px] file:border file:border-ink file:bg-transparent file:px-3 file:py-2 file:text-[14px] file:text-ink'

/** The longest side a rotated picture keeps, so it stays well under the upload limit. */
const ROTATED_MAX_SIDE = 2400

function Field({ id, label, hint, children }: { id: string; label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {children}
      {hint && <p className={hintClass}>{hint}</p>}
    </div>
  )
}

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    // Needed to read a picture from the storage (another address) back out of the canvas.
    image.crossOrigin = 'anonymous'
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('not loaded'))
    image.src = src
  })

const toBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality))

/** The picture turned a quarter clockwise, as a new file (JPEG; a PNG stays PNG while small enough). */
async function rotated(src: string, name: string, type: string): Promise<File> {
  const image = await loadImage(src)
  const scale = Math.min(1, ROTATED_MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight))
  const w = Math.round(image.naturalWidth * scale)
  const h = Math.round(image.naturalHeight * scale)
  const canvas = document.createElement('canvas')
  canvas.width = h
  canvas.height = w
  const context = canvas.getContext('2d')!
  context.translate(h, 0)
  context.rotate(Math.PI / 2)
  context.drawImage(image, 0, 0, w, h)
  let blob = type === 'image/png' ? await toBlob(canvas, 'image/png') : null
  if (!blob || blob.size > PICTURE_MAX_BYTES) blob = await toBlob(canvas, 'image/jpeg', 0.9)
  if (!blob) throw new Error('not made')
  const base = name.replace(/\.[^.]*$/, '').replace(/-rotated$/, '') || 'picture'
  const extension = blob.type === 'image/png' ? 'png' : 'jpg'
  return new File([blob], `${base}-rotated.${extension}`, { type: blob.type })
}

/**
 * The story's picture (the head's review, R6): an upload or an address; its photo mode, Portrait
 * (shown whole) or Landscape (fills its frame), with the size each is best made at; and Rotate 90°.
 * The preview shows it as the site will. A chosen or rotated picture sets the mode by its shape,
 * and its pixel size goes with the form.
 */
export function PicturePanel({ imageUrl, mode: initialMode }: PicturePanelProps) {
  const fileInput = useRef<HTMLInputElement>(null)
  const shown = useRef<HTMLImageElement>(null)
  const [file, setFile] = useState<{ file: File; url: string } | null>(null)
  const [address, setAddress] = useState(imageUrl)
  const [mode, setMode] = useState<Mode>(initialMode)
  // The mode follows the picture's shape until it is chosen by hand.
  const [modeChosen, setModeChosen] = useState(Boolean(imageUrl))
  const [size, setSize] = useState<{ width: number; height: number } | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [turning, setTurning] = useState(false)

  useEffect(() => () => (file ? URL.revokeObjectURL(file.url) : undefined), [file])

  const source = file?.url ?? address.trim()
  const tall = size ? size.height > size.width * 1.05 : null

  /** Takes the picture's pixel size, and unless chosen by hand, the mode its shape asks for. */
  const measure = (image: HTMLImageElement) => {
    const { naturalWidth: width, naturalHeight: height } = image
    if (!width || !height) return
    setSize((now) => (now?.width === width && now.height === height ? now : { width, height }))
    if (!modeChosen) setMode(height > width * 1.05 ? 'portrait' : 'landscape')
  }
  // A picture already saved may load before the page is ready for its onLoad: measure it then.
  useEffect(() => {
    if (shown.current?.complete) measure(shown.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source])

  /** Puts a file in the upload box, as if it had been chosen there. */
  const choose = (chosen: File | null) => {
    setProblem(null)
    setSize(null)
    setModeChosen(false)
    if (!chosen) return setFile(null)
    if (!PICTURE_TYPES[chosen.type]) {
      if (fileInput.current) fileInput.current.value = ''
      setFile(null)
      return setProblem('The picture must be a JPEG, PNG, WebP or GIF file.')
    }
    if (chosen.size > PICTURE_MAX_BYTES) {
      if (fileInput.current) fileInput.current.value = ''
      setFile(null)
      return setProblem('The picture is larger than 4 MB: make it smaller and try again.')
    }
    setFile({ file: chosen, url: URL.createObjectURL(chosen) })
  }

  const rotate = async () => {
    if (!source) return
    setTurning(true)
    setProblem(null)
    try {
      const turned = await rotated(source, file?.file.name ?? source.split('/').pop() ?? 'picture', file?.file.type ?? '')
      const list = new DataTransfer()
      list.items.add(turned)
      if (fileInput.current) fileInput.current.files = list.files
      choose(turned)
    } catch {
      setProblem('This picture cannot be turned here: its site does not allow it. Download it, then upload it here and turn it.')
    } finally {
      setTurning(false)
    }
  }

  return (
    <>
      <input type="hidden" name="imageWidth" value={size?.width ?? ''} />
      <input type="hidden" name="imageHeight" value={size?.height ?? ''} />

      {source && (
        <div className={cx('relative overflow-hidden rounded-[2px] bg-night', mode === 'portrait' ? 'mx-auto aspect-[3/4] max-h-[420px]' : 'aspect-[3/2]')}>
          {mode === 'portrait' && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={source} alt="" aria-hidden="true" className="absolute inset-0 size-full scale-110 object-cover opacity-70 blur-xl" />
          )}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={shown}
            key={source}
            src={source}
            alt="The picture as the site shows it"
            onLoad={(event) => measure(event.currentTarget)}
            onError={() => setSize(null)}
            className={cx('absolute inset-0 size-full', mode === 'portrait' ? 'object-contain' : 'object-cover')}
          />
        </div>
      )}

      <fieldset>
        <legend className={labelClass}>Photo mode</legend>
        <div className="mt-2 inline-flex rounded-[2px] border border-ink" role="presentation">
          {(['portrait', 'landscape'] as const).map((value) => (
            <label
              key={value}
              className={cx(
                'flex h-10 cursor-pointer items-center px-4 text-[15px] transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink',
                mode === value ? 'bg-ink text-white' : 'bg-paper-raised text-ink hover:bg-rule',
              )}
            >
              <input
                type="radio"
                name="imageMode"
                value={value}
                checked={mode === value}
                onChange={() => {
                  setMode(value)
                  setModeChosen(true)
                }}
                aria-describedby="imageMode-tip"
                className="sr-only"
              />
              {value === 'portrait' ? 'Portrait 3:4' : 'Landscape 3:2'}
            </label>
          ))}
        </div>
        <p id="imageMode-tip" role="note" className="mt-2 rounded-[2px] bg-ink px-3 py-2 text-[13.5px] leading-snug text-white">
          {TIPS[mode]}
        </p>
        {tall !== null && (mode === 'portrait') !== tall && (
          <p className={hintClass}>
            {tall
              ? 'This picture is taller than it is wide: as Landscape, its top and bottom are cut. Portrait shows it whole.'
              : 'This picture is wider than it is tall: Landscape suits it. If it is on its side, turn it with Rotate 90°.'}
          </p>
        )}
      </fieldset>

      <button
        type="button"
        onClick={() => void rotate()}
        disabled={!source || turning}
        className="h-11 rounded-[2px] border border-ink px-4 text-[15px] transition-colors hover:bg-ink hover:text-white disabled:opacity-50 disabled:hover:bg-transparent disabled:hover:text-ink"
      >
        {turning ? 'Turning…' : 'Rotate 90°'}
      </button>
      {problem && (
        <p role="alert" className="text-[14px] leading-snug text-rbac-red-deep">
          {problem}
        </p>
      )}

      <Field
        id="imageFile"
        label={imageUrl ? 'Replace the picture' : 'Upload a picture'}
        hint={file ? `${file.file.name}: it is uploaded when you save.` : 'JPEG, PNG, WebP or GIF, up to 4 MB.'}
      >
        <input
          ref={fileInput}
          id="imageFile"
          name="imageFile"
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          onChange={(event) => choose(event.target.files?.[0] ?? null)}
          className={fileClass}
        />
      </Field>
      <Field id="imageUrl" label="…or its address" hint={imageUrl ? 'The current picture. An upload replaces it.' : 'No picture: the RBAC News logo is shown.'}>
        <input
          id="imageUrl"
          name="imageUrl"
          value={address}
          onChange={(event) => {
            setAddress(event.target.value)
            setModeChosen(false)
          }}
          placeholder="https://…"
          spellCheck={false}
          className={cx(fieldClass, 'h-11 text-[14px]')}
        />
      </Field>
    </>
  )
}
