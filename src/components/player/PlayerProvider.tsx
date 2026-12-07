'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { trackEvent } from '@/lib/analytics'
import type { ImageRef } from '@/lib/content/types'

export interface Track {
  id: string
  title: string
  subtitle?: string
  art?: ImageRef | null
  src: string
  /** "live" streams loop; "episode" shows elapsed and total time. */
  kind: 'live' | 'episode' | 'clip'
  href?: string
}

interface PlayerState {
  track: Track | null
  playing: boolean
  loading: boolean
  error: boolean
  volume: number
  currentTime: number
  duration: number
}

interface PlayerContextValue extends PlayerState {
  play: (track: Track) => void
  toggle: () => void
  pause: () => void
  close: () => void
  setVolume: (volume: number) => void
  seek: (seconds: number) => void
  isCurrent: (id: string) => boolean
}

const PlayerContext = createContext<PlayerContextValue | null>(null)
const VOLUME_KEY = 'rbac:volume'

/** One <audio> element for the whole visit, so playback survives page changes. */
export function PlayerProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [state, setState] = useState<PlayerState>({ track: null, playing: false, loading: false, error: false, volume: 0.8, currentTime: 0, duration: 0 })

  useEffect(() => {
    const audio = new Audio()
    audio.preload = 'none'
    try {
      const stored = localStorage.getItem(VOLUME_KEY)
      const volume = Number(stored)
      if (stored !== null && volume >= 0 && volume <= 1 && !Number.isNaN(volume)) {
        audio.volume = volume
        setState((s) => ({ ...s, volume }))
      } else {
        audio.volume = 0.8
      }
    } catch {
      audio.volume = 0.8
    }
    const on = (event: string, handler: () => void) => audio.addEventListener(event, handler)
    on('playing', () => setState((s) => ({ ...s, playing: true, loading: false, error: false })))
    on('pause', () => setState((s) => ({ ...s, playing: false })))
    on('waiting', () => setState((s) => ({ ...s, loading: true })))
    on('error', () => setState((s) => ({ ...s, playing: false, loading: false, error: true })))
    on('ended', () => setState((s) => ({ ...s, playing: false })))
    on('timeupdate', () => setState((s) => ({ ...s, currentTime: audio.currentTime, duration: Number.isFinite(audio.duration) ? audio.duration : 0 })))
    audioRef.current = audio
    return () => {
      audio.pause()
      audio.src = ''
      audioRef.current = null
    }
  }, [])

  const play = useCallback((track: Track) => {
    const audio = audioRef.current
    if (!audio) return
    setState((s) => ({ ...s, track, loading: true, error: false }))
    if (audio.src !== new URL(track.src, window.location.href).href) {
      audio.src = track.src
      audio.loop = track.kind === 'live'
    }
    audio.play().catch(() => setState((s) => ({ ...s, playing: false, loading: false, error: true })))
    trackEvent('player_play', { track: track.title, kind: track.kind })
  }, [])

  const pause = useCallback(() => audioRef.current?.pause(), [])

  const toggle = useCallback(() => {
    const audio = audioRef.current
    if (!audio || !state.track) return
    if (audio.paused) audio.play().catch(() => setState((s) => ({ ...s, error: true })))
    else audio.pause()
  }, [state.track])

  const close = useCallback(() => {
    audioRef.current?.pause()
    setState((s) => ({ ...s, track: null, playing: false, currentTime: 0, duration: 0 }))
  }, [])

  const setVolume = useCallback((value: number) => {
    const volume = Math.min(1, Math.max(0, value))
    if (audioRef.current) audioRef.current.volume = volume
    setState((s) => ({ ...s, volume }))
    try {
      localStorage.setItem(VOLUME_KEY, String(volume))
    } catch {
      // Private browsing: the volume just is not remembered.
    }
  }, [])

  const seek = useCallback((seconds: number) => {
    if (audioRef.current) audioRef.current.currentTime = seconds
  }, [])

  const isCurrent = useCallback((id: string) => state.track?.id === id, [state.track])

  const value = useMemo(
    () => ({ ...state, play, toggle, pause, close, setVolume, seek, isCurrent }),
    [state, play, toggle, pause, close, setVolume, seek, isCurrent],
  )
  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>
}

export function usePlayer(): PlayerContextValue {
  const ctx = useContext(PlayerContext)
  if (!ctx) throw new Error('usePlayer must be used inside <PlayerProvider>')
  return ctx
}
